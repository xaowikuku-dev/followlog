"""FollowLog (antes IG Tracker) - app de escritorio para seguir tus seguidores de Instagram.

Dos formas de hacer un track:
  * Automatica: abre Instagram dentro de la app, inicias sesion tu mismo y la app
    lee quien te sigue y a quien sigues (foto, nombre, @ e ID). Cooldown de 7 dias.
  * Respaldo: arrastrar la exportacion oficial de Instagram (.zip / carpeta / json).
Cada track se guarda como .txt en datos/ y se compara con el anterior:
  seguidores_FECHA.txt  -> quien te sigue
  seguidos_FECHA.txt    -> a quien sigues
"""
import base64
import json
import os
import random
import re
import shutil
import sys
import threading
import time
import traceback
import urllib.request
import uuid
import webbrowser
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta

import webview
from webview.dom import DOMEventHandler

FROZEN = getattr(sys, "frozen", False)                      # True en la version instalada (IGTracker.exe)
BASE = os.path.dirname(os.path.abspath(sys.argv[0] if FROZEN else __file__))
RES_DIR = getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__)))   # interfaz e iconos
# Datos en la carpeta del usuario (fuera de OneDrive y de la carpeta de la app):
# asi la app se puede instalar, actualizar o desinstalar sin tocar los tracks ni la sesion.
DATA_DIR = os.environ.get("IGTRACKER_DATA") or os.path.join(os.path.expanduser("~"), "IG Tracker")
LEGACY_DATA_DIRS = [os.path.join(BASE, "datos"), r"C:\ClaudeCode\_Apps\IGTracker\datos"]
UI_FILE = os.path.join(RES_DIR, "ui", "index.html")

APP_VERSION = "1.1.10"
UPDATE_REPO = "xaowikuku-dev/followlog"  # repositorio de GitHub donde se publican las versiones (releases)
# nombres del repositorio (el antiguo y el nuevo): GitHub redirige el viejo al renombrarlo, y las descargas
# pueden llegar con cualquiera de los dos
UPDATE_REPOS_OK = ("xaowikuku-dev/ig-tracker", "xaowikuku-dev/followlog")
# contador online de "Trackeos totales en la App" (Cloudflare Worker, carpeta contador/).
# Sin URL (o si el usuario lo desactiva en Ajustes) se muestran solo los tracks de este PC.
COUNTER_URL = os.environ.get("IGTRACKER_COUNTER") or "https://ig-tracker-contador.willig.workers.dev"
WINDOW_SIZE = (1311, 784)   # tamaño fijo de la ventana principal (px a escala 100 % de Windows)
COOLDOWN_DAYS = 3
# ritmo de las peticiones: pausado y variable, como alguien que baja por la lista sin prisa
# El ritmo depende del tamaño de la cuenta (seguidores + seguidos): cuentas grandes van mas despacio
# (menos riesgo de que Instagram se queje) y cuentas pequeñas algo mas rapido.
#   (hasta N personas, segundos entre paginas, pausa larga, cada cuantas paginas, descanso entre listas)
PACE_TIERS = [
    (300,   (2.5, 5.0),  (8.0, 15.0),  (6, 9), (15.0, 30.0)),
    (1500,  (4.0, 8.0),  (15.0, 30.0), (5, 8), (30.0, 60.0)),
    (5000,  (5.0, 10.0), (25.0, 45.0), (4, 7), (45.0, 90.0)),
    (None,  (7.0, 13.0), (40.0, 75.0), (4, 6), (60.0, 120.0)),
]
PER_PAGE = {"followers": 18, "following": 25}   # personas que devuelve Instagram por pagina (medido)
# Que se puede trackear en cada track (el usuario elige al pulsar Track)
PARTS = ("own_f", "own_g", "x_f", "x_g")   # mis seguidores, mis seguidos, seguidores de X, seguidos de X
# Espera hasta el siguiente track segun cuantas personas se leyeron: (hasta N personas, dias)
COOLDOWN_TIERS = [(250, 1), (600, 2), (1000, 3), (1300, 4), (None, 5)]
COOLDOWN_SMALL = [(20, 60), (50, 120), (100, 300), (150, 480)]   # (personas, minutos): con pocas personas la espera es de horas, no de dias
TRACK_LIMIT = 1500   # maximo de personas por track; una lista mas grande se lee por partes en varios tracks
WARN_FROM = 1000     # a partir de aqui, aviso fuerte antes de empezar
X_CAP = 3000         # por seguridad, no se leen listas de otra persona de mas de 3.000 personas
AUTO_ORIGIN = "Track automático"
# dejar de seguir en lote (lo unico que cambia tu cuenta): despacio y con tope diario
UNFOLLOW_DAY_CAP = 100      # maximo en 24 horas
UNFOLLOW_BATCH = (10, 15)   # personas por tanda
UNFOLLOW_GAP = (8, 15)      # segundos entre una persona y la siguiente
UNFOLLOW_REST = (30, 90)    # segundos de descanso entre tandas
IG_APP_ID = "936619743392459"  # id publico que usa la web de Instagram
PAGE_SIZE = 50
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/130.0 Safari/537.36")

FOLLOWERS_RE = re.compile(r"(^|/)followers(_\d+)?\.(json|html)$", re.I)
FOLLOWING_RE = re.compile(r"(^|/)following(_\d+)?\.(json|html)$", re.I)
SNAP_RE = re.compile(r"^(seguidores|seguidos)_(\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2})\.txt$")
PREFIX = {"followers": "seguidores", "following": "seguidos"}
TITLE = {"followers": "seguidores", "following": "seguidos (a quién sigues)"}


def log(msg):
    """Anota en datos/registro.txt lo que pasa en cada track (para revisar errores)."""
    try:
        os.makedirs(DATA_DIR, exist_ok=True)
        with open(os.path.join(DATA_DIR, "registro.txt"), "a", encoding="utf-8") as fh:
            fh.write(f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] {msg}\n")
    except OSError:
        pass


def trash_dir():
    return os.path.join(DATA_DIR, "papelera")


def photos_dir():
    return os.path.join(DATA_DIR, "fotos")


def clean(s):
    return re.sub(r"[\t\r\n]+", " ", str(s or "")).strip()


def num_es(n):
    return f"{n:,}".replace(",", ".")


def ui_lang():
    """Idioma elegido en Ajustes: "es" (por defecto) o "en". Los textos de la interfaz se traducen en ui/i18n.js;
    aqui solo lo que no pasa por la interfaz (ventanas de Windows, archivos exportados)."""
    return "en" if (load_config().get("ui") or {}).get("lang") == "en" else "es"


def _l(es, en):
    return en if ui_lang() == "en" else es


def ts_of(fname):
    m = SNAP_RE.match(fname)
    return m.group(2) if m else ""


# ================================================================ export oficial (.zip)
def _username_from_href(href):
    path = re.sub(r"^https?://(www\.)?instagram\.com/", "", href or "").strip("/")
    parts = [p for p in path.split("/") if p and p != "_u"]
    return parts[0] if parts else ""


def _parse_json(raw):
    data = json.loads(raw)
    if isinstance(data, dict):
        lists = [v for v in data.values() if isinstance(v, list)]
        data = lists[0] if lists else []
    out = []
    for item in data:
        if not isinstance(item, dict):
            continue
        sd = (item.get("string_list_data") or [{}])[0] or {}
        href = sd.get("href", "")
        user = sd.get("value") or item.get("title") or _username_from_href(href)
        if user:
            user = user.strip().lstrip("@")
            out.append({"id": "", "u": user, "name": "", "t": int(sd.get("timestamp") or 0),
                        "href": f"https://www.instagram.com/{user}"})
    return out


def _parse_html(raw):
    return [{"id": "", "u": u, "name": "", "t": 0, "href": f"https://www.instagram.com/{u}"}
            for u in re.findall(r'href="https?://(?:www\.)?instagram\.com/(?:_u/)?([A-Za-z0-9._]+)/?"', raw)]


def _is_threads(path):
    """Los exports completos traen tambien listas de Threads: no son de Instagram."""
    return "threads" in re.split(r"[\\/]", path.lower())


def _collect(path, regex):
    found = []
    if os.path.isdir(path):
        for root, _, files in os.walk(path):
            for f in files:
                full = os.path.join(root, f)
                if regex.search(f) and not _is_threads(os.path.relpath(full, path)):
                    with open(full, "rb") as fh:
                        found.append((f, fh.read()))
    elif path.lower().endswith(".zip"):
        with zipfile.ZipFile(path) as z:
            for name in z.namelist():
                if regex.search(name) and "pending" not in name.lower() and not _is_threads(name):
                    found.append((name, z.read(name)))
    elif path.lower().endswith((".json", ".html")) and regex.search(os.path.basename(path)):
        with open(path, "rb") as fh:
            found.append((os.path.basename(path), fh.read()))
    return found


def _parse_found(found):
    if any(n.lower().endswith(".json") for n, _ in found):
        found = [(n, r) for n, r in found if n.lower().endswith(".json")]
    seen, people = set(), []
    for name, raw in found:
        text = raw.decode("utf-8", errors="replace")
        for f in (_parse_json(text) if name.lower().endswith(".json") else _parse_html(text)):
            if f["u"].lower() not in seen:
                seen.add(f["u"].lower())
                people.append(f)
    return sorted(people, key=lambda x: -x["t"])


CLOSE_RE = re.compile(r"(^|/)close_friends\.json$", re.I)
USER_LABELS = ("nombre de usuario", "username", "usuario", "user name", "nom d'utilisateur", "nome utente")


def _users_from_labelled(raw):
    """Lee listas del formato nuevo de Meta: [{label_values: [{label: "Nombre de usuario", value: "..."}]}].
    Las etiquetas vienen traducidas al idioma de la cuenta, asi que se buscan varias; si no, se usa la URL."""
    data = json.loads(raw)
    if isinstance(data, dict):
        lists = [v for v in data.values() if isinstance(v, list)]
        data = lists[0] if lists else [data]
    users = []
    for it in data:
        if not isinstance(it, dict):
            continue
        u = ""
        for lv in it.get("label_values") or []:
            if str(lv.get("label", "")).strip().lower() in USER_LABELS and lv.get("value"):
                u = lv["value"]
        if not u:
            for lv in it.get("label_values") or []:
                if "instagram.com/" in str(lv.get("value", "")):
                    u = _username_from_href(lv["value"])
        if not u:  # formato antiguo (string_list_data)
            sd = (it.get("string_list_data") or [{}])[0] or {}
            u = sd.get("value") or it.get("title") or _username_from_href(sd.get("href", ""))
        if u:
            users.append(u.strip().lstrip("@").lower())
    return users


def read_close_friends(path):
    """Lista de @ de "Amigos cercanos" de un export, o None si el export no la trae."""
    found = _collect(path, CLOSE_RE)
    if not found:
        return None
    users = []
    for _, raw in found:
        users += _users_from_labelled(raw.decode("utf-8", errors="replace"))
    return sorted(set(users))


def apply_close_friends(users):
    """Sincroniza la etiqueta "Circulo intimo" con la lista de Amigos cercanos:
    la pone a quien esta (si no tiene otra etiqueta puesta a mano) y la quita a quien ya no esta."""
    known = {}
    for kind in ("followers", "following"):
        snaps = list_snapshots(kind)
        if snaps:
            for p in load_snapshot(snaps[-1])[1]:
                known.setdefault(p["u"].lower(), p)
    key_of = lambda u: f"id:{known[u]['id']}" if u in known and known[u].get("id") else f"u:{u}"
    wanted = {key_of(u) for u in users if re.match(r"^[a-z0-9._]+$", u)}
    d = load_labels()
    added = removed = kept = 0
    for k in wanted:
        cur = d["tags"].get(k)
        if cur == CLOSE_ID:
            continue
        if cur:                      # tiene otra etiqueta puesta a mano: se respeta
            kept += 1
            continue
        d["tags"][k] = CLOSE_ID
        added += 1
    for k in [k for k, v in d["tags"].items() if v == CLOSE_ID and k not in wanted]:
        del d["tags"][k]
        removed += 1
    save_labels(d)
    log(f"Círculo íntimo sincronizado: {len(wanted)} en la lista (+{added} −{removed}, {kept} con otra etiqueta)")
    return {"total": len(wanted), "added": added, "removed": removed, "kept": kept}


def read_export(path):
    """Devuelve (seguidores, seguidos). Seguidos puede venir vacio si el export no lo trae."""
    found = _collect(path, FOLLOWERS_RE)
    if not found and path.lower().endswith((".json", ".html")):  # archivo suelto con otro nombre
        with open(path, "rb") as fh:
            found = [(os.path.basename(path), fh.read())]
    if not found:
        raise ValueError("No encontré la lista de seguidores (followers_1.json) en ese archivo. "
                         "Si el export vino en varias partes, prueba con otra parte.")
    followers = _parse_found(found)
    if not followers:
        raise ValueError("El archivo de seguidores está vacío o tiene un formato que no reconozco.")
    following = _parse_found(_collect(path, FOLLOWING_RE))
    return followers, following


# ================================================================ respaldos .txt
def save_snapshot(people, origin, kind="followers", now=None, base=None):
    base = base or DATA_DIR
    os.makedirs(base, exist_ok=True)
    now = now or datetime.now()
    fname = f"{PREFIX[kind]}_{now.strftime('%Y-%m-%d_%H-%M-%S')}.txt"
    lines = [
        f"# FollowLog - respaldo de {TITLE[kind]}",
        "# formato: 3",
        f"# fecha: {now.strftime('%Y-%m-%d %H:%M:%S')}",
        f"# origen: {clean(origin)}",
        f"# total: {len(people)}",
        "# id\tusuario\tnombre\tdesde(unix)\tenlace\tverificado",
    ]
    for f in people:  # se respeta el orden: el primero es el mas reciente
        lines.append("\t".join([clean(f.get("id")), clean(f["u"]), clean(f.get("name")),
                                str(int(f.get("t") or 0)), clean(f["href"]), "1" if f.get("v") else ""]))
    with open(os.path.join(base, fname), "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")
    return fname


def load_snapshot(fname, base=None):
    meta, people, fmt = {"file": fname, "ts": ts_of(fname)}, [], 1
    with open(os.path.join(base or DATA_DIR, fname), encoding="utf-8") as fh:
        for line in fh:
            line = line.rstrip("\n")
            if not line:
                continue
            if line.startswith("#"):
                m = re.match(r"#\s*(fecha|origen|formato):\s*(.*)", line)
                if m:
                    if m.group(1) == "formato":
                        fmt = int(m.group(2) or 1)
                    else:
                        meta[m.group(1)] = m.group(2)
                continue
            p = line.split("\t")
            if fmt >= 2:  # formato 3 añade la columna "verificado"; el 2 no la tiene
                p += [""] * (6 - len(p))
                f = {"id": p[0], "u": p[1], "name": p[2], "t": int(p[3]) if p[3].isdigit() else 0, "href": p[4],
                     "v": p[5] == "1"}
            else:
                f = {"id": "", "u": p[0], "name": "", "t": int(p[1]) if len(p) > 1 and p[1].isdigit() else 0,
                     "href": p[2] if len(p) > 2 else "", "v": False}
            f["href"] = f["href"] or f"https://www.instagram.com/{f['u']}"
            people.append(f)
    if "fecha" not in meta:
        meta["fecha"] = datetime.strptime(meta["ts"], "%Y-%m-%d_%H-%M-%S").strftime("%Y-%m-%d %H:%M:%S")
    meta["total"] = len(people)
    return meta, people


def list_snapshots(kind="followers", base=None):
    base = base or DATA_DIR
    if not os.path.isdir(base):
        return []
    return sorted(f for f in os.listdir(base) if SNAP_RE.match(f) and f.startswith(PREFIX[kind] + "_"))


def diff(old, new):
    """Compara dos listas. Por ID cuando ambos lo tienen; si no, por @."""
    used_old, used_new, renamed = set(), set(), []
    old_by_id = {f["id"]: i for i, f in enumerate(old) if f.get("id")}
    for j, f in enumerate(new):
        i = old_by_id.get(f.get("id")) if f.get("id") else None
        if i is not None:
            used_old.add(i)
            used_new.add(j)
            if old[i]["u"].lower() != f["u"].lower():
                renamed.append({**f, "old": old[i]["u"], "new": f["u"]})

    # por @ solo si a alguno de los dos le falta el ID (tracks hechos con zip)
    old_by_u = {f["u"].lower(): i for i, f in enumerate(old) if i not in used_old}
    for j, f in enumerate(new):
        if j in used_new:
            continue
        i = old_by_u.get(f["u"].lower())
        if i is not None and i not in used_old and not (old[i].get("id") and f.get("id")):
            used_old.add(i)
            used_new.add(j)

    added = [f for j, f in enumerate(new) if j not in used_new]
    removed = [f for i, f in enumerate(old) if i not in used_old]

    # export sin ID: misma fecha exacta => misma persona con otro @
    by_t = {}
    for a in added:
        if a.get("t"):
            by_t.setdefault(a["t"], []).append(a)
    for r in list(removed):
        cands = by_t.get(r["t"]) if r.get("t") else None
        if cands and len(cands) == 1:
            a = cands.pop()
            renamed.append({**a, "old": r["u"], "new": a["u"]})
            removed.remove(r)
            added.remove(a)
    return {"added": added, "removed": removed, "renamed": renamed}


def relations(followers, following):
    """Cruza quien te sigue con a quien sigues."""
    f_ids = {f["id"] for f in followers if f.get("id")}
    f_users = {f["u"].lower(): f for f in followers}
    g_ids = {g["id"] for g in following if g.get("id")}
    g_users = {g["u"].lower(): g for g in following}

    def in_followers(g):
        if g.get("id") and g["id"] in f_ids:
            return True
        f = f_users.get(g["u"].lower())
        return bool(f) and not (f.get("id") and g.get("id"))  # mismo @ pero IDs distintos = otra persona

    def in_following(f):
        if f.get("id") and f["id"] in g_ids:
            return True
        g = g_users.get(f["u"].lower())
        return bool(g) and not (g.get("id") and f.get("id"))

    return {
        "mutual": [g for g in following if in_followers(g)],
        "notBack": [g for g in following if not in_followers(g)],   # sigues y no te siguen
        "fans": [f for f in followers if not in_following(f)],      # te siguen y no los sigues
    }


def load_dates():
    """Fechas de 'te sigue desde' / 'sigues desde' sacadas de exports de Instagram (por @)."""
    try:
        with open(os.path.join(DATA_DIR, "fechas.json"), encoding="utf-8") as fh:
            d = json.load(fh)
            return {"followers": d.get("followers", {}), "following": d.get("following", {})}
    except (OSError, ValueError):
        return {"followers": {}, "following": {}}


def save_dates(followers, following):
    """Guarda (sin tocar los tracks) las fechas que trae un export. Devuelve cuantas hay."""
    d = load_dates()
    for kind, people in (("followers", followers), ("following", following)):
        d[kind].update({p["u"].lower(): int(p["t"]) for p in people if p.get("t")})
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(os.path.join(DATA_DIR, "fechas.json"), "w", encoding="utf-8") as fh:
        json.dump(d, fh, ensure_ascii=False)
    return d


def _fill(people, known):
    """Completa ID, nombre y fecha de una lista usando datos ya conocidos de las mismas personas (por @)."""
    for p in people:
        k = known.get(p["u"].lower())
        if k:
            p["id"] = p.get("id") or k.get("id", "")
            p["name"] = p.get("name") or k.get("name", "")
            p["t"] = p.get("t") or k.get("t", 0)
            p["v"] = p.get("v") or k.get("v", False)
    return people


# ================================================================ fijados y etiquetas
# Se guardan aparte (datos/etiquetas.json) y por ID, asi sobreviven a los cambios de @.
# Clave de cada persona: "id:<ID>" o, si no hay ID (tracks por zip), "u:<@ en minusculas>".
CLOSE_ID = "close"   # "Circulo intimo": se sincroniza solo con la lista de Amigos cercanos del zip de Instagram
DEFAULT_CATEGORIES = [
    {"id": CLOSE_ID, "name": "Círculo íntimo", "color": "#2fb35e", "builtin": True, "sync": "close_friends"},
    {"id": "family", "name": "Familia", "color": "#4a9eff", "builtin": True},
    {"id": "partner", "name": "Pareja", "color": "#e0607e", "builtin": True},
]
OLD_BUILTINS = {"best": CLOSE_ID, "love": "partner"}   # etiquetas de versiones anteriores -> nuevas
KEY_RE = re.compile(r"^(id:\d+|u:[a-z0-9._]+)$")
COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


def labels_path():
    return os.path.join(DATA_DIR, "etiquetas.json")


def load_labels():
    try:
        with open(labels_path(), encoding="utf-8") as fh:
            d = json.load(fh)
    except (OSError, ValueError):
        d = {}
    # predeterminadas siempre primero y actualizadas; las antiguas ("Mejor amigo", "Amor") pasan a las nuevas
    custom = [c for c in (d.get("categories") or []) if not c.get("builtin") and c.get("id") not in OLD_BUILTINS]
    cats = [dict(c) for c in DEFAULT_CATEGORIES] + custom
    ids = {c["id"] for c in cats}
    tags = {k: OLD_BUILTINS.get(v, v) for k, v in (d.get("tags") or {}).items()}
    return {"pins": [k for k in d.get("pins", []) if KEY_RE.match(k)],
            "categories": cats,
            "tags": {k: v for k, v in tags.items() if KEY_RE.match(k) and v in ids}}


def save_labels(d):
    os.makedirs(DATA_DIR, exist_ok=True)
    tmp = labels_path() + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(d, fh, ensure_ascii=False, indent=1)
    os.replace(tmp, labels_path())  # escritura atomica: nunca queda un archivo a medias
    return d


def photo_uri(fid):
    if not fid:
        return None
    p = os.path.join(photos_dir(), f"{fid}.jpg")
    if not os.path.exists(p):
        return None
    with open(p, "rb") as fh:
        return "data:image/jpeg;base64," + base64.b64encode(fh.read()).decode()


def load_config():
    try:
        with open(os.path.join(DATA_DIR, "config.json"), encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return {}


def save_config(**kw):
    cfg = load_config()
    cfg.update(kw)
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(os.path.join(DATA_DIR, "config.json"), "w", encoding="utf-8") as fh:
        json.dump(cfg, fh, ensure_ascii=False, indent=1)


def _series(kind, base=None):
    """Historial y cambios de una lista (seguidores o seguidos), del mas antiguo al mas nuevo."""
    loaded = [load_snapshot(s, base) for s in list_snapshots(kind, base)]
    dates = load_dates()[kind] if not base else {}
    if dates:  # el track automatico no sabe desde cuando te sigue alguien: se completa con los exports
        for _, people in loaded:
            for p in people:
                if not p.get("t"):
                    p["t"] = dates.get(p["u"].lower(), 0)
    history, diffs = [], []
    for i, (meta, people) in enumerate(loaded):
        entry = {"file": meta["file"], "ts": meta["ts"], "fecha": meta["fecha"],
                 "origen": meta.get("origen", ""), "total": meta["total"], "delta": None}
        if i > 0:
            d = diff(loaded[i - 1][1], people)
            d.update({"from": loaded[i - 1][0]["fecha"], "to": meta["fecha"], "file": meta["file"], "ts": meta["ts"]})
            diffs.append(d)
            entry["delta"] = {k: len(d[k]) for k in ("added", "removed", "renamed")}
        history.append(entry)
    return loaded, history, diffs


# ================================================================ seguir a una persona (@X)
USERNAME_RE = re.compile(r"^[a-z0-9._]{1,30}$")
TARGET_LIST_CAP = 20000      # tope por lista de la otra persona (cuentas enormes)
TARGET_PHOTO_CAP = 3000      # fotos de perfil que se bajan por lista de la otra persona


def targets_dir():
    return os.path.join(DATA_DIR, "seguimiento")


def target_dir(tid):
    return os.path.join(targets_dir(), re.sub(r"\D", "", str(tid)) or "x")


MAX_TARGETS = 3   # personas en la lista de Seguimiento (cada track lee solo a la elegida)


def target_cfg():
    """La persona elegida para trackear ahora: {"u": usuario, "id": id de Instagram o None}."""
    t = load_config().get("target") or {}
    return t if t.get("u") else None


def target_list():
    """Las personas de la lista de Seguimiento (hasta MAX_TARGETS), con la elegida incluida."""
    cfg = load_config()
    out, seen = [], set()
    for t in list(cfg.get("targets") or []) + [cfg.get("target") or {}]:
        u = str((t or {}).get("u") or "").lower()
        if u and u not in seen:
            seen.add(u)
            out.append({"u": u, "id": t.get("id")})
    return out[:MAX_TARGETS]


def load_profile(tid):
    try:
        with open(os.path.join(target_dir(tid), "perfil.json"), encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return {"id": str(tid), "history": []}


def save_profile(tid, prof):
    os.makedirs(target_dir(tid), exist_ok=True)
    with open(os.path.join(target_dir(tid), "perfil.json"), "w", encoding="utf-8") as fh:
        json.dump(prof, fh, ensure_ascii=False, indent=1)


def pic_key(url):
    """Identifica una foto de perfil por el nombre del archivo en Instagram (cambia solo si cambia la foto)."""
    name = (url or "").split("?")[0].rstrip("/").split("/")[-1]
    return re.sub(r"[^A-Za-z0-9_.-]", "", name)[:80] or None


def profile_pic_uri(tid, key):
    p = os.path.join(target_dir(tid), "fotos_perfil", f"{key}.jpg") if key else ""
    if not key or not os.path.exists(p):
        return None
    with open(p, "rb") as fh:
        return "data:image/jpeg;base64," + base64.b64encode(fh.read()).decode()


def target_state(full=False):
    """Lo guardado de la persona que sigues. full=True: con sus listas, cambios y fotos (para su pestaña)."""
    cfg = target_cfg()
    if not cfg:
        return None
    tid = cfg.get("id")
    out = {"u": cfg["u"], "id": tid, "history": [], "profile": None, "lastFecha": None}
    if not tid:
        return out
    hist = load_profile(tid).get("history") or []
    out.update(history=hist, profile=hist[-1] if hist else None, lastFecha=hist[-1]["fecha"] if hist else None)
    if full:
        base = target_dir(tid)
        f_loaded, f_hist, f_diffs = _series("followers", base)
        g_loaded, g_hist, g_diffs = _series("following", base)
        followers = f_loaded[-1][1] if f_loaded else []
        following = g_loaded[-1][1] if g_loaded else []
        ids = {f["id"] for f in followers + following if f.get("id")}
        for d in f_diffs + g_diffs:
            for k in ("added", "removed", "renamed"):
                ids.update(f["id"] for f in d[k] if f.get("id"))
        out.update(followers=followers, following=following,
                   diffs=list(reversed(f_diffs)), followingDiffs=list(reversed(g_diffs)),
                   listHistory=list(reversed(f_hist)), followingHistory=list(reversed(g_hist)),
                   photos={i: uri for i in ids if (uri := photo_uri(i))},
                   pics={h["pic"]: profile_pic_uri(tid, h["pic"]) for h in hist if h.get("pic")})
    return out


def build_state():
    f_loaded, history, diffs = _series("followers")
    g_loaded, g_history, g_diffs = _series("following")
    current = f_loaded[-1][1] if f_loaded else []
    following = g_loaded[-1][1] if g_loaded else []

    # a cada track de seguidores se le pega el dato de seguidos hecho en el mismo momento
    g_by_ts = {h["ts"]: h for h in g_history}
    for h in history:
        g = g_by_ts.get(h["ts"])
        h["following"] = g["total"] if g else None
        h["fdelta"] = g["delta"] if g else None

    rel = None
    if g_loaded and f_loaded:
        rel = relations(current, following)
        unf = load_unfollowed()
        g_date = g_loaded[-1][0]["fecha"]
        if unf:
            rel["notBack"] = [g for g in rel["notBack"] if not (g.get("id") in unf and unf[g["id"]]["t"] > g_date)
                              and not any(v["u"] == g["u"] and v["t"] > g_date for v in unf.values())]
        rel.update({"followersDate": f_loaded[-1][0]["fecha"], "followingDate": g_loaded[-1][0]["fecha"],
                    "following": len(following)})

    # cooldown: desde el ultimo track automatico guardado
    last_auto = next((h["fecha"] for h in reversed(history) if h["origen"].startswith(AUTO_ORIGIN)), None)
    tgt = target_state()
    if tgt and tgt["lastFecha"] and (not last_auto or tgt["lastFecha"] > last_auto):
        last_auto = tgt["lastFecha"]   # el track de la otra persona tambien gasta el cooldown
    next_auto = None
    cfg0 = load_config()
    if cfg0.get("cooldownUntil"):   # desde la v1.1.1: la espera depende de cuantas personas se leyeron
        if cfg0["cooldownUntil"] > datetime.now().strftime("%Y-%m-%dT%H:%M:%S"):
            next_auto = cfg0["cooldownUntil"]
    elif last_auto:
        nxt = datetime.strptime(last_auto, "%Y-%m-%d %H:%M:%S") + timedelta(days=COOLDOWN_DAYS)
        if nxt > datetime.now():
            next_auto = nxt.strftime("%Y-%m-%dT%H:%M:%S")

    ids = {f["id"] for f in current + following if f.get("id")}
    for d in diffs + g_diffs:
        for k in ("added", "removed", "renamed"):
            ids.update(f["id"] for f in d[k] if f.get("id"))
    photos = {i: uri for i in ids if (uri := photo_uri(i))}

    cfg = load_config()
    # hay sesion guardada si se dijo explicitamente o si ya hubo un track automatico (y no se cerro sesion)
    logged = cfg["logged"] if "logged" in cfg else bool(
        cfg.get("account") or any(h["origen"].startswith(AUTO_ORIGIN) for h in history))
    return {"history": list(reversed(history)), "diffs": list(reversed(diffs)), "current": current,
            "followingDiffs": list(reversed(g_diffs)), "relations": rel,
            "trackEstimate": estimate_track(len(current), len(following)) if current else None,
            "trackOptions": track_options(*_option_counts(current, following), tgt),
            "trackLimit": TRACK_LIMIT, "xCap": X_CAP,
            "unfollow": {"left": unfollow_left(), "cap": UNFOLLOW_DAY_CAP, "batch": list(UNFOLLOW_BATCH),
                         "gap": list(UNFOLLOW_GAP), "rest": list(UNFOLLOW_REST)}, "reminder": reminder_on(),
            "target": tgt, "targets": target_list(), "maxTargets": MAX_TARGETS,
            "canReadFollowing": bool(f_loaded) and not g_loaded,
            "photos": photos, "nextAuto": next_auto, "cooldownDays": cfg0.get("lastCooldownDays") or COOLDOWN_DAYS,
            "cooldownMins": cfg0.get("lastCooldownMins") or (cfg0.get("lastCooldownDays") or COOLDOWN_DAYS) * 1440,
            "account": cfg.get("account"), "logged": bool(logged), "labels": load_labels(),
            "version": APP_VERSION, "updatesConfigured": bool(UPDATE_REPO),
            "tutorialDone": bool(cfg.get("tutorialDone")), "ui": cfg.get("ui") or {},
            "fit": cfg.get("fit") or 1, "baseSize": list(WINDOW_SIZE),
            "dataDir": DATA_DIR}


def unfollowed_path():
    return os.path.join(DATA_DIR, "dejados.json")


def load_unfollowed():
    """{id: {"u": @, "t": fecha}} de a quien dejaste de seguir desde FollowLog."""
    try:
        with open(unfollowed_path(), encoding="utf-8") as fh:
            d = json.load(fh)
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError):
        return {}


def save_unfollowed(p):
    d = load_unfollowed()
    d[p["id"]] = {"u": p["u"], "t": datetime.now().strftime("%Y-%m-%d %H:%M:%S")}
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(unfollowed_path(), "w", encoding="utf-8") as fh:
        json.dump(d, fh, ensure_ascii=False, indent=1)


def unfollow_left():
    """Cuantas personas se pueden dejar de seguir todavia en las ultimas 24 horas."""
    since = (datetime.now() - timedelta(hours=24)).strftime("%Y-%m-%d %H:%M:%S")
    used = sum(1 for v in load_unfollowed().values() if v.get("t", "") > since)
    return max(0, UNFOLLOW_DAY_CAP - used)


def _progress_path(part):
    return os.path.join(DATA_DIR, "progreso", f"{part}.json")


def load_progress(part, owner):
    """Lectura por partes a medias: personas ya leidas y por donde seguir. Solo si es de la misma cuenta."""
    try:
        with open(_progress_path(part), encoding="utf-8") as fh:
            prog = json.load(fh)
        return prog if str(prog.get("owner")) == str(owner) and prog.get("cursor") else None
    except (OSError, ValueError):
        return None


def progress_count(part, owner):
    prog = load_progress(part, owner)
    return len(prog["people"]) if prog else 0


def save_progress(part, owner, people, cursor):
    os.makedirs(os.path.dirname(_progress_path(part)), exist_ok=True)
    with open(_progress_path(part), "w", encoding="utf-8") as fh:
        json.dump({"owner": str(owner), "cursor": cursor, "people": people,
                   "updated": datetime.now().strftime("%Y-%m-%d %H:%M:%S")}, fh, ensure_ascii=False)


def clear_progress(part):
    try:
        os.remove(_progress_path(part))
    except OSError:
        pass


def save_target(tprof, info, now):
    """Guarda el track de la otra persona: sus listas (si se leyeron) y una entrada en el historial de su perfil."""
    xid = tprof["id"]
    base = target_dir(xid)
    origin = f"Seguimiento de @{tprof['u']}"
    if info.get("followers") is not None:
        save_snapshot(info["followers"], origin, "followers", now, base)
    if info.get("following") is not None:
        save_snapshot(info["following"], origin, "following", now, base)
    prof = load_profile(xid)
    prof["id"] = xid
    prof.setdefault("history", []).append({
        "fecha": now.strftime("%Y-%m-%d %H:%M:%S"), "u": tprof["u"], "name": tprof.get("name", ""),
        "pic": tprof.get("pic"), "followers": tprof.get("followers"), "following": tprof.get("following"),
        "private": tprof.get("private"), "verified": tprof.get("verified"), "read": bool(tprof.get("read")),
        "canF": bool(tprof.get("canF")), "canG": bool(tprof.get("canG")),
        "nf": len(info["followers"]) if info.get("followers") is not None else None,
        "ng": len(info["following"]) if info.get("following") is not None else None})
    save_profile(xid, prof)
    cfg = target_cfg() or {}
    u = tprof["u"].lower()
    lst = [dict(t, id=xid) if t["u"] == u else t for t in target_list()]   # recuerda su ID en la lista
    extra = {"targets": lst}
    if cfg.get("u", "").lower() in ("", u):
        extra["target"] = {"u": u, "id": xid}
    save_config(**extra)
    log(f"Seguimiento de @{tprof['u']} guardado"
        + ("" if tprof.get("read") else " (perfil privado: solo foto y números)"))


def own_counts():
    """Cuantos seguidores y seguidos tenias en tus ultimos tracks (para estimar el siguiente)."""
    f = list_snapshots("followers")
    g = list_snapshots("following")
    return (load_snapshot(f[-1])[0]["total"] if f else 0, load_snapshot(g[-1])[0]["total"] if g else 0)


def _option_counts(current, following):
    """Cuantos seguidores y seguidos tienes, para el menu (lo mas grande entre el ultimo track y lo leido a medias)."""
    return max(len(current), progress_any("own_f")[0]), max(len(following), progress_any("own_g")[0])


def progress_any(part):
    """Personas ya leidas de una lectura por partes a medias (sin mirar de que cuenta es)."""
    try:
        with open(_progress_path(part), encoding="utf-8") as fh:
            prog = json.load(fh)
        return len(prog.get("people") or []), str(prog.get("owner") or "")
    except (OSError, ValueError):
        return 0, ""


def track_options(nf, ng, tgt):
    """Opciones del menu de Track: que se lee, cuantas personas, cuanto tarda, cuantos dias de espera deja,
    y si esta bloqueada (por seguridad: mas de TRACK_LIMIT personas juntas, o listas de X de mas de X_CAP)."""
    prof = (tgt or {}).get("profile") or {}
    known = bool(prof)
    u = tgt["u"] if tgt else None
    xf, xg = (prof.get("followers") or 0, prof.get("following") or 0) if known else (0, 0)
    readable = prof.get("read", True)
    can = {"own_f": True, "own_g": True,
           "x_f": readable and (not known or xf <= X_CAP), "x_g": readable and (not known or xg <= X_CAP)}
    size = {"own_f": ("followers", nf), "own_g": ("following", ng), "x_f": ("followers", xf), "x_g": ("following", xg)}

    def left(part):
        done, owner = progress_any(part)
        if part.startswith("x_") and owner != str((tgt or {}).get("id") or ""):
            done = 0
        return max(0, size[part][1] - done), done

    defs = [("all", "Trackear todo", ["own_f", "own_g"] + ([p for p in ("x_f", "x_g") if can[p]] if tgt else [])),
            ("own_f", "Solo mis seguidores", ["own_f"]),
            ("own_g", "Solo mis seguidos", ["own_g"])]
    if tgt:
        defs += [("x_f", f"Solo los seguidores de @{u}", ["x_f"]), ("x_g", f"Solo los seguidos de @{u}", ["x_g"])]
    out = []
    for key, label, parts in defs:
        lists, people, total_left, done_any = [], 0, 0, 0
        for p in parts:
            rest, done = left(p)
            rest = rest or size[p][1]
            total_left += rest
            done_any += done
            n = min(rest, TRACK_LIMIT)
            lists.append((size[p][0], n))
            people += n
        est = estimate_lists(lists)
        disabled = None
        if key in ("x_f", "x_g") and known and not readable:
            disabled = f"El perfil de @{u} es privado y no lo sigues"
        elif key in ("x_f", "x_g") and known and not can[key]:
            disabled = f"@{u} tiene más de {X_CAP:,} {'seguidores' if key == 'x_f' else 'seguidos'}".replace(",", ".") + \
                       ": por seguridad no se trackea"
        elif len(parts) > 1 and total_left > TRACK_LIMIT:
            disabled = f"Son {total_left:,} personas juntas".replace(",", ".") + \
                       f": por seguridad el máximo es {TRACK_LIMIT:,} por track. Elige una parte".replace(",", ".")
        chunks = -(-total_left // TRACK_LIMIT) if total_left else 1
        out.append({"key": key, "label": label, "parts": parts, "people": people, "lo": est["lo"], "hi": est["hi"],
                    "days": cooldown_days(people), "mins": cooldown_minutes(people), "unknown": any(p.startswith("x_") for p in parts) and not known,
                    "disabled": disabled, "chunks": chunks if len(parts) == 1 else 1, "resumed": done_any,
                    "warn": people > WARN_FROM})
    return out


def record_open():
    """Suma una apertura de la app al contador de hoy (en este PC)."""
    today = datetime.now().strftime("%Y-%m-%d")
    opens = load_config().get("opens") or {}
    n = opens.get("count", 0) + 1 if opens.get("date") == today else 1
    save_config(opens={"date": today, "count": n})
    return n


def opens_today():
    opens = load_config().get("opens") or {}
    return opens.get("count", 0) if opens.get("date") == datetime.now().strftime("%Y-%m-%d") else 0


def counter_enabled():
    """El contador online esta activo salvo que el usuario lo apague en Ajustes."""
    return bool(COUNTER_URL) and (load_config().get("ui") or {}).get("onlineCounter") is not False


def anon_id():
    """Numero al azar que identifica esta instalacion en el contador (nada de la cuenta ni del PC)."""
    cfg = load_config()
    if not cfg.get("anonId"):
        cfg["anonId"] = str(uuid.uuid4())
        save_config(anonId=cfg["anonId"])
    return cfg["anonId"]


def counter_call(path, body=None):
    """Llama al contador online. Devuelve {"total", "people"} o None si falla (sin internet...)."""
    try:
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(COUNTER_URL.rstrip("/") + path, data=data, method="POST" if data else "GET",
                                     headers={"Content-Type": "application/json", "User-Agent": f"FollowLog/{APP_VERSION}"})
        with urllib.request.urlopen(req, timeout=6) as r:
            res = json.loads(r.read().decode())
        if not isinstance(res.get("total"), int):
            return None
        return {k: max(0, int(res.get(k) or 0)) for k in ("total", "people")}
    except Exception as e:  # noqa: BLE001 - el contador nunca debe molestar
        log(f"Contador online no disponible: {e}")
        return None


_counter_lock = threading.Lock()


def counter_flush():
    """Envia al contador los tracks pendientes (si no habia internet, se guardan y se envian la proxima vez)."""
    with _counter_lock:
        cfg = load_config()
        pending = int(cfg.get("pendingTracks") or 0)
        if pending <= 0 or not counter_enabled():
            return None
        res = counter_call("/track", {"id": anon_id(), "v": APP_VERSION, "n": pending,
                                      "people": int(cfg.get("pendingPeople") or 0)})
        if res is not None:
            save_config(pendingTracks=0, pendingPeople=0)
        return res


def counter_add_track(people=0):
    """Suma un track hecho en este PC (y cuantas personas leyo) al contador online, en segundo plano.
    Apagado en Ajustes: no envia nada."""
    if not counter_enabled():
        return
    with _counter_lock:
        cfg = load_config()
        save_config(pendingTracks=min(3, int(cfg.get("pendingTracks") or 0) + 1),
                    pendingPeople=int(cfg.get("pendingPeople") or 0) + max(0, int(people or 0)))
    threading.Thread(target=counter_flush, daemon=True).start()


def import_result(fname):
    state = build_state()
    last = state["diffs"][0] if state["diffs"] and state["diffs"][0]["file"] == fname else None
    ts = ts_of(fname)
    fdiff = next((d for d in state["followingDiffs"] if d["ts"] == ts), None)
    return {"ok": True, "state": state, "diff": last, "fdiff": fdiff, "first": len(state["history"]) == 1}


# ================================================================ track automatico
class TrackError(Exception):
    pass


class _BadStatus(TrackError):
    """Instagram contestó algo inesperado (otro código, o una página en vez de datos)."""

    def __init__(self, status):
        super().__init__(f"Instagram respondió algo inesperado (código {status}).")
        self.status = status


class _NotFound(TrackError):
    """La cuenta no existe (o cambió de @)."""

    def __init__(self, username):
        super().__init__(f"No encontré la cuenta @{username}. Revisa el @ en la pestaña Seguimiento.")


class _Unreadable(TrackError):
    """No se pudo leer el perfil: no dice nada sobre si el @ está bien."""

    def __init__(self, username, reason):
        super().__init__(f"Instagram no dejó leer el perfil de @{username}. "
                         "No significa que el @ esté mal; inténtalo más tarde.")
        log(f"No se pudo leer el perfil de @{username}: {reason}")


class _PageLost(Exception):
    """La pagina de Instagram cambio o no responde; se puede reintentar."""


def _check_status(status, data):
    """Avisos de Instagram que detienen todo: espera, limite, verificacion o sesion caducada."""
    msg = str(data.get("message", "")).lower()
    if status == 429 or "wait a few minutes" in msg:
        raise TrackError("Instagram pidió esperar un rato. No se gastó el cooldown; prueba más tarde.")
    if data.get("spam") or "feedback_required" in msg or "try again later" in msg:
        raise TrackError("Instagram limitó esta acción por ahora. FollowLog se detuvo para cuidar tu cuenta: "
                         "espera al menos un día antes de volver a intentarlo.")
    if "checkpoint" in msg or "challenge" in msg:
        raise _verify_error()
    if status in (401, 403) or "login_required" in msg:
        raise _session_error()


def _verify_error():
    return TrackError("Instagram quiere verificar tu cuenta. Ábrela en la app o web de Instagram, "
                      "confirma que eres tú y vuelve a intentarlo.")


def _session_error():
    return TrackError("La sesión de Instagram no es válida. Vuelve a pulsar Track e inicia sesión.")


def _count(v):
    return v if type(v) is int and v >= 0 else None


def _flag(d, key):
    """True/False si Instagram lo dice; None si no viene (no se sabe)."""
    return d[key] if isinstance(d.get(key), bool) else None


# Lee el perfil con el propio cliente web de Instagram: se le pide que navegue a /usuario/ (sin recargar) y se
# mira solo la respuesta de SU consulta del perfil. No se guarda ni se devuelve nada de la peticion.
# Cada respuesta queda en window.__igr[clave_N]; las funciones originales se restauran al terminar.
PROFILE_JS = r"""(function (key, user, maxMs) {
    var challenge = /^\/(challenge|checkpoint)(\/|$)/, login = /^\/accounts\/login(\/|$)/;
    function blocked() {
        if (challenge.test(location.pathname)) return 'challenge';
        if (login.test(location.pathname) || document.querySelector(
                'form[action*="/accounts/login"], input[autocomplete="current-password"], input[name="password"]'))
            return 'login';
        return '';
    }
    if (blocked()) return blocked();
    window.__igr = window.__igr || {};
    window.__igrStop = window.__igrStop || {};
    var n = 0, live = true;
    window.__igr[key + '_0'] = null;
    function put(value) {
        if (!live) return;
        window.__igr[key + '_' + n++] = value;
        window.__igr[key + '_' + n] = null;
    }
    function isGraphql(url) {
        try {
            var x = new URL(url, location.href);
            return x.origin === location.origin && /^\/(api\/graphql|graphql\/query)\/?$/.test(x.pathname);
        } catch (e) { return false; }
    }
    function isProfileForm(body) {
        try {
            var form = typeof body === 'string' ? new URLSearchParams(body) : body;
            if (form.get('fb_api_req_friendly_name') !== 'PolarisProfilePageContentQuery') return false;
            var vars = JSON.parse(form.get('variables') || '{}');
            var name = vars.username || (vars.data && vars.data.username);
            return !name || String(name).toLowerCase() === user;
        } catch (e) { return false; }
    }
    var proto = XMLHttpRequest.prototype, open = proto.open, send = proto.send, fetch0 = window.fetch;
    var watched = new WeakMap();
    function myOpen(method, url) {
        watched.set(this, String(method).toUpperCase() === 'POST' && isGraphql(url));
        return open.apply(this, arguments);
    }
    function mySend(body) {
        if (live && watched.get(this) && isProfileForm(body)) {
            this.addEventListener('load', function () {
                try {
                    var type = this.responseType;
                    if (type !== '' && type !== 'text' && type !== 'json') return;
                    put({s: this.status, t: type === 'json' ? JSON.stringify(this.response) : this.responseText,
                         r: type === 'json'});
                } catch (e) { /* no es la respuesta que se busca */ }
            }, {once: true});
        }
        return send.apply(this, arguments);
    }
    function myFetch(input, init) {
        var match = null;
        try {
            var req = input instanceof Request ? input : null;
            var method = (init && init.method) || (req && req.method) || 'GET';
            if (live && String(method).toUpperCase() === 'POST' && isGraphql(req ? req.url : input)) {
                if (init && init.body != null) match = Promise.resolve(isProfileForm(init.body));
                else if (req) match = req.clone().formData().then(isProfileForm, function () { return false; });
            }
        } catch (e) { match = null; }
        var response = fetch0.apply(this, arguments);
        if (match) {
            response.then(function (r) {
                var copy = r.clone();
                return match.then(function (ok) {
                    if (ok) return copy.text().then(function (t) { put({s: copy.status, t: t}); });
                });
            }).catch(function () { /* la pagina gestiona sus propios errores */ });
        }
        return response;
    }
    var watcher, timer;
    function stop() {
        live = false;
        clearInterval(watcher);
        clearTimeout(timer);
        if (proto.open === myOpen) proto.open = open;
        if (proto.send === mySend) proto.send = send;
        if (window.fetch === myFetch) window.fetch = fetch0;
        delete window.__igrStop[key];
    }
    window.__igrStop[key] = stop;
    proto.open = myOpen;
    proto.send = mySend;
    window.fetch = myFetch;
    watcher = setInterval(function () { if (blocked()) put({blocked: blocked()}); }, 250);
    timer = setTimeout(stop, maxMs);   // por si la app no llega a restaurarlas
    history.pushState({}, '', '/' + user + '/');
    window.dispatchEvent(new PopStateEvent('popstate', {state: {}}));
    return 'ok';
})(%s, %s, %d)"""
PROFILE_WAIT = 20   # segundos de espera a que la web de Instagram cargue el perfil


class InstagramSession:
    """Ventana de Instagram dentro de la app. Tu inicias sesion; la app solo lee tus listas."""

    def __init__(self, push):
        self.push = push
        self.win = None
        self.loaded = threading.Event()
        self.closed = False
        self._counts = None
        self._pace = track_pace(500)
        self._skip_profile_api = False   # True cuando web_profile_info falla y la pagina si funciona

    # ---- ventana
    def _ensure_window(self):
        if self.win is not None and not self.closed:
            return
        self.closed = False
        self.loaded.clear()
        self.win = webview.create_window(_l("Instagram · inicia sesión", "Instagram · sign in"), "https://www.instagram.com/",
                                         width=460, height=760, hidden=True, background_color="#000000")
        self.win.events.loaded += self.loaded.set
        self.win.events.closed += self._on_closed

    def _on_closed(self):
        self.closed = True
        self.win = None

    def _sleep(self, seconds):
        """Espera en trozos cortos para poder parar si se cierra la ventana de Instagram."""
        end = time.time() + seconds
        while time.time() < end:
            if self.closed:
                raise TrackError("Se cerró la ventana de Instagram.")
            time.sleep(min(0.5, end - time.time()))

    def _go(self, url, timeout=30):
        """Carga una pagina. Se usa solo como plan B: la portada de Instagram es la que mejor carga."""
        for attempt in (1, 2):
            self.loaded.clear()
            self.win.load_url(url)
            if self.loaded.wait(timeout):
                time.sleep(1.5)
                return
            log(f"La página {url} no terminó de cargar (intento {attempt})")
        raise TrackError("La página de Instagram se quedó cargando. Cierra FollowLog, vuelve a abrirlo "
                         "y pulsa Track otra vez.")

    def _user_id(self):
        try:
            for c in self.win.get_cookies():
                for name, morsel in c.items():
                    if name == "ds_user_id" and morsel.value:
                        return morsel.value
                    if name == "sessionid" and morsel.value:
                        return morsel.value.split("%3A")[0].split(":")[0]
        except Exception:  # noqa: BLE001
            pass
        return None

    # ---- peticiones (las hace la propia pagina de Instagram, con tu sesion)
    def _get(self, url, post=None):
        """Peticion con reintentos: si la pagina cambio o se recargo, vuelve a la portada y repite.
        post: campos del formulario para una peticion POST (solo para dejar de seguir)."""
        for attempt in range(3):
            try:
                return self._get_once(url, post)
            except _PageLost as e:
                log(f"Página de Instagram no disponible ({e}); reintento {attempt + 1}")
                if self.closed:
                    raise TrackError("Se cerró la ventana de Instagram.") from None
                self._go("https://www.instagram.com/")
        raise TrackError("No pude comunicarme con la página de Instagram. Vuelve a intentarlo.")

    def _get_once(self, url, post=None):
        key = uuid.uuid4().hex
        # mismas cabeceras que manda la web de Instagram al abrir tus listas
        js = """
            window.__igr = window.__igr || {}; window.__igr['%(k)s'] = null;
            var ck = (document.cookie.match(/(?:^|; )csrftoken=([^;]+)/) || [])[1] || '';
            var claim = ''; try { claim = sessionStorage.getItem('www-claim-v2') || '0'; } catch (e) { claim = '0'; }
            var hd = {'X-IG-App-ID': '%(app)s', 'X-ASBD-ID': '129477', 'X-IG-WWW-Claim': claim,
                'X-CSRFToken': ck, 'X-Requested-With': 'XMLHttpRequest', 'Accept': '*/*'};
            var post = %(p)s, opt = {credentials: 'include', headers: hd};
            if (post) { opt.method = 'POST'; hd['Content-Type'] = 'application/x-www-form-urlencoded';
                        opt.body = new URLSearchParams(post).toString(); }
            fetch(%(u)s, opt)
              .then(r => r.text().then(t => { window.__igr['%(k)s'] = {s: r.status, t: t}; }))
              .catch(e => { window.__igr['%(k)s'] = {s: 0, t: String(e)}; });
            1""" % {"k": key, "u": json.dumps(url), "app": IG_APP_ID, "p": json.dumps(post)}
        try:
            self.win.evaluate_js(js)
        except Exception as e:  # noqa: BLE001
            raise _PageLost(f"no acepta órdenes: {e}") from None
        res = self._poll(key, 120)[0]
        if res is None:
            raise TrackError("Instagram tardó demasiado en responder. Inténtalo más tarde.")

        status, text = res["s"], res["t"]
        try:
            data = json.loads(text)
        except ValueError:
            data = {}
        if status != 200:
            log(f"Respuesta {status} de {url.split('?')[0]}: {text[:300]!r}")
        _check_status(status, data)
        if status != 200 or not data:
            raise _BadStatus(status)
        return data

    def _poll(self, key, ticks):
        """Espera (un cuarto de segundo por tick) a que la pagina deje algo en window.__igr[key].
        Devuelve (resultado o None si se agoto el tiempo, ticks que quedan)."""
        while ticks > 0:
            ticks -= 1
            time.sleep(0.25)
            if self.closed:
                raise TrackError("Se cerró la ventana de Instagram.")
            try:
                raw = self.win.evaluate_js(
                    "(window.__igr&&('%s' in window.__igr))?(window.__igr['%s']?JSON.stringify(window.__igr['%s']):'')"
                    ":'gone'" % (key, key, key))
            except Exception as e:  # noqa: BLE001
                raise _PageLost(f"dejó de responder: {e}") from None
            if raw == "gone":
                raise _PageLost("la página se recargó")
            if raw:
                return json.loads(raw), ticks
        return None, 0

    # ---- perfil de una cuenta
    def _profile(self, username):
        """Perfil de @username en un formato unico. Primero la peticion directa; si Instagram la contesta mal,
        se lee con la propia web de Instagram. None en followedByMe/followsMe/followers/following = no se sabe."""
        if not self._skip_profile_api:
            try:
                data = self._get(f"https://www.instagram.com/api/v1/users/web_profile_info/?username={username}")
            except _BadStatus as e:
                log(f"web_profile_info falló (código {e.status}); se lee el perfil desde la página")
            else:
                u = ((data or {}).get("data") or {}).get("user") or {}
                if u.get("id"):
                    return {"id": str(u["id"]), "u": u.get("username") or username, "name": u.get("full_name") or "",
                            "private": bool(u.get("is_private")), "verified": bool(u.get("is_verified")),
                            "followedByMe": _flag(u, "followed_by_viewer"), "followsMe": _flag(u, "follows_viewer"),
                            "followers": _count((u.get("edge_followed_by") or {}).get("count")),
                            "following": _count((u.get("edge_follow") or {}).get("count")),
                            "picUrl": u.get("profile_pic_url_hd") or u.get("profile_pic_url") or ""}
                log(f"web_profile_info no trajo a @{username}; se lee el perfil desde la página")
        profile = self._profile_from_page(username)
        self._skip_profile_api = True
        return profile

    def _profile_from_page(self, username):
        """Navega dentro de la web de Instagram a /username/ y lee la respuesta de su consulta del perfil."""
        name = username.lower()
        if not USERNAME_RE.match(name) or not name.strip("."):
            raise _NotFound(username)
        for attempt in (1, 2):
            if attempt == 1 and self._on_instagram():
                pass   # la pagina ya esta abierta: recargarla a veces no termina de cargar
            else:
                self._go("https://www.instagram.com/")
            key = uuid.uuid4().hex
            try:
                return self._watch_profile(key, username)
            except _PageLost as e:
                log(f"La página se perdió leyendo el perfil de @{username} ({e}); intento {attempt}")
            finally:
                try:
                    self.win.evaluate_js("window.__igrStop&&window.__igrStop['%s']&&window.__igrStop['%s']()" % (key, key))
                except Exception:  # noqa: BLE001
                    pass
        raise _Unreadable(username, "la página de Instagram no responde")

    def _on_instagram(self):
        """True si la ventana ya esta en instagram.com. La deja en la portada (sin recargar) para que la
        siguiente busqueda de perfil sea una navegacion nueva."""
        try:
            path = self.win.evaluate_js("location.origin==='https://www.instagram.com'?location.pathname:''")
            if not path or path.startswith(("/accounts/login", "/challenge", "/checkpoint")):
                return False
            if path != "/":
                self.win.evaluate_js("history.pushState({}, '', '/');"
                                     "window.dispatchEvent(new PopStateEvent('popstate', {state: {}})); 1")
                time.sleep(1.5)
            return True
        except Exception:  # noqa: BLE001
            return False

    def _watch_profile(self, key, username):
        js = PROFILE_JS % (json.dumps(key), json.dumps(username.lower()), (PROFILE_WAIT + 5) * 1000)
        try:
            state = self.win.evaluate_js(js)
        except Exception as e:  # noqa: BLE001
            raise _PageLost(f"no acepta órdenes: {e}") from None
        ticks, n = PROFILE_WAIT * 4, 0
        while True:
            if state == "login":
                raise _session_error()
            if state == "challenge":
                raise _verify_error()
            if state != "ok":
                raise _Unreadable(username, "no se pudo preparar la página")
            res, ticks = self._poll(f"{key}_{n}", ticks)
            n += 1
            if res is None:
                raise _Unreadable(username, "la web de Instagram no pidió el perfil a tiempo")
            if res.get("blocked"):
                state = res["blocked"]
                continue
            u = self._parse_profile(username, res)
            if u:
                return self._normalize_page_user(u)

    def _parse_profile(self, username, res):
        """Devuelve data.user de la respuesta, o None si es de otra cuenta (se sigue esperando)."""
        status, text = res["s"], res["t"].strip()
        if text.startswith("for (;;);"):
            text = text[len("for (;;);"):]
        try:
            docs = [json.loads(text)]
        except ValueError:
            try:
                docs = [json.loads(line) for line in text.splitlines() if line.strip()]
            except ValueError:
                docs = []
        docs = [d for d in docs if isinstance(d, dict)]
        errors = []
        for d in docs:
            msgs = [d.get("message"), d.get("error_type")]
            msgs += [e.get("message") for e in d.get("errors") or [] if isinstance(e, dict)]
            msg = " ".join(str(m) for m in msgs if m).lower()
            if "rate limit" in msg or "rate_limit" in msg:
                msg += " wait a few minutes"
            if d.get("challenge"):
                msg += " challenge"
            _check_status(status, {"message": msg, "spam": d.get("spam")})
            if d.get("errors") or d.get("status") == "fail":
                errors.append(msg or "error")
        _check_status(status, {})
        if status != 200:
            raise _Unreadable(username, f"código {status}")
        if text.lstrip().startswith("<"):
            if "/accounts/login" in text:
                raise _session_error()
            raise _Unreadable(username, "respondió una página en vez de datos")
        data = next((d["data"] for d in docs if isinstance(d.get("data"), dict) and "user" in d["data"]), None)
        u = data["user"] if data else None
        if isinstance(u, dict):
            if str(u.get("username", "")).lower() != username.lower():
                return None
            # si el navegador ya habia convertido el JSON, un numero enorme puede venir redondeado
            ids = [v for v in (u.get("pk"), u.get("id"))
                   if isinstance(v, str) or (type(v) is int and (not res.get("r") or v < 2 ** 53))]
            uid = str(next((v for v in ids if v), ""))
            if not uid.isdigit():
                raise _Unreadable(username, "la respuesta no trae el ID")
            return dict(u, id=uid)
        if data and u is None and not errors:
            raise _NotFound(username)
        raise _Unreadable(username, errors[0] if errors else "respuesta ilegible")

    def _normalize_page_user(self, u):
        fs = u.get("friendship_status") or {}
        followed_by_me, follows_me = _flag(fs, "following"), _flag(fs, "followed_by")
        if followed_by_me is None or follows_me is None:
            try:
                extra = self._get(f"https://www.instagram.com/api/v1/friendships/show/{u['id']}/")
                followed_by_me, follows_me = _flag(extra, "following"), _flag(extra, "followed_by")
            except _BadStatus as e:
                log(f"No se pudo comprobar la relación con @{u['username']} (código {e.status})")
        return {"id": u["id"], "u": u["username"], "name": u.get("full_name") or "",
                "private": bool(u.get("is_private")), "verified": bool(u.get("is_verified")),
                "followedByMe": followed_by_me, "followsMe": follows_me,
                "followers": _count(u.get("follower_count")), "following": _count(u.get("following_count")),
                "picUrl": (u.get("hd_profile_pic_url_info") or {}).get("url") or u.get("profile_pic_url") or ""}

    def _fetch_list(self, uid, kind, expected=None, label=None, cap=None, start=None, done_before=0):
        """Lee una lista (followers o following) pagina a pagina, con calma.
        expected: cuantas personas tiene (para el tope de paginas). cap: maximo de personas a leer en este track.
        start: por donde seguir (lectura por partes). Al terminar, self._cursor queda con por donde seguir
        la proxima vez, o None si la lista se leyo hasta el final."""
        people, seen, max_id, pages = [], set(), start, 0
        pace = self._pace
        expected = expected if expected is not None else ((self._counts or {}).get(kind) or 0)
        max_pages = max(120, expected // 10 + 30)   # tope de seguridad, segun el tamaño de la lista
        next_long = random.randint(*pace["every"])
        label = label or ("seguidores" if kind == "followers" else "a quién sigues")
        while True:
            url = f"https://www.instagram.com/api/v1/friendships/{uid}/{kind}/?count={PAGE_SIZE}"
            if kind == "followers":
                url += "&search_surface=follow_list_page"
            if max_id:
                url += f"&max_id={max_id}"
            if pages and pages == next_long:  # de vez en cuando, una pausa larga
                self.push("pause", {"text": f"Pausa breve para no ir rápido… ({num_es(len(people))} {label} leídos)"})
                self._sleep(random.uniform(*pace["long"]))
                next_long += random.randint(*pace["every"])
            self._sleep(random.uniform(*pace["page"]))
            data = self._get(url)
            for u in data.get("users", []):
                fid = str(u.get("pk_id") or u.get("pk") or u.get("id") or "")
                if fid and fid not in seen:
                    seen.add(fid)
                    people.append({"id": fid, "u": u.get("username", ""), "name": u.get("full_name", ""),
                                   "t": 0, "href": f"https://www.instagram.com/{u.get('username', '')}",
                                   "v": bool(u.get("is_verified")), "pic": u.get("profile_pic_url", "")})
            pages += 1
            max_id = data.get("next_max_id")
            self.push("progress", {"kind": kind, "done": done_before + len(people), "more": bool(max_id), "label": label,
                                   "total": expected or None})
            if cap and len(people) >= cap and max_id:
                log(f"Lista {kind}: {len(people)} personas en este track (tope {cap}); sigue en el próximo")
                break
            if not max_id or pages >= max_pages:
                max_id = None
                break
        self._cursor = max_id
        log(f"Lista {kind} leída: {len(people)} personas en {pages} páginas" + (" (por partes)" if max_id else ""))
        return people

    def _read_part(self, part, uid, kind, expected, label):
        """Lee una lista respetando el limite por track. Si es mas grande, guarda lo leido y por donde iba,
        y el siguiente track sigue desde ahi. Devuelve (personas, completa)."""
        prog = load_progress(part, uid)
        before = prog["people"] if prog else []
        try:
            got = self._fetch_list(uid, kind, expected, label, TRACK_LIMIT, prog["cursor"] if prog else None, len(before))
        except TrackError:
            if prog:   # el punto donde iba ya no vale: se empieza de nuevo la proxima vez
                clear_progress(part)
            raise
        if got:
            self.push("status", {"text": "Descargando fotos de perfil…"})
            download_photos(got[:TARGET_PHOTO_CAP], lambda n: self.push("photos", {"done": n, "total": min(len(got), TARGET_PHOTO_CAP)}))
        for p in got:
            p.pop("pic", None)
        ids = {p["id"] for p in got}
        people = [p for p in before if p["id"] not in ids] + got
        if self._cursor:
            save_progress(part, uid, people, self._cursor)
            self._partial[part] = {"read": len(people), "total": expected, "label": label}
            return people, False
        clear_progress(part)
        return people, True

    def _target_profile(self, username):
        """Perfil publico de @username: id, nombre, foto, privada o no, y cuantos seguidores y seguidos tiene."""
        p = self._profile(username)
        # sin los numeros no se puede aplicar el tope de seguridad (X_CAP) ni guardar un 0 falso en el historial
        if p["followers"] is None or p["following"] is None:
            raise _Unreadable(username, "no dio el número de seguidores o seguidos; sus listas no se leen")
        followed = p["followedByMe"]
        if followed is None:   # si es privada, se mira en tu ultima lista de seguidos
            followed = False
            snaps = list_snapshots("following") if p["private"] else []
            if snaps:
                followed = any(f.get("id") == p["id"] for f in load_snapshot(snaps[-1])[1])
        out = {k: p[k] for k in ("id", "u", "name", "private", "verified", "followers", "following", "picUrl")}
        out["followedByMe"] = followed
        return out

    def _plan(self, uid, parts, tprof=None):
        """Mira cuantas personas hay que leer, elige el ritmo y avisa del tiempo aproximado."""
        nf = ng = 0
        if parts & {"own_f", "own_g"}:
            nf = ng = None
            try:
                user = (self._get(f"https://www.instagram.com/api/v1/users/{uid}/info/") or {}).get("user") or {}
                nf, ng = user.get("follower_count"), user.get("following_count")
            except TrackError as e:
                log(f"No se pudo leer el número de seguidores ({e}); se usa el último track")
            if not isinstance(nf, int) or not isinstance(ng, int):
                last = own_counts()
                nf, ng = last[0] or 500, last[1] or 100
        self._counts = {"followers": nf, "following": ng}
        lists = []
        def add(part, kind, n, owner):
            left = max(0, n - progress_count(part, owner))
            lists.append((kind, min(left or n, TRACK_LIMIT)))
        if "own_f" in parts:
            add("own_f", "followers", nf, uid)
        if "own_g" in parts:
            add("own_g", "following", ng, uid)
        if tprof:
            if "x_f" in parts and tprof["canF"]:
                add("x_f", "followers", tprof["followers"], tprof["id"])
            if "x_g" in parts and tprof["canG"]:
                add("x_g", "following", tprof["following"], tprof["id"])
        total = sum(n for _, n in lists)
        self._pace = track_pace(total)
        est = estimate_lists(lists)
        est.update({"people": total, "days": cooldown_days(total), "mins": cooldown_minutes(total)})
        self._planned = total
        log(f"Track de {', '.join(sorted(parts))}: {total} personas; estimado {est['lo'] // 60}-{-(-est['hi'] // 60)} min")
        self.push("eta", est)

    # ---- flujo completo
    def run(self, mode="all", parts=None):
        """mode='all': seguidores + seguidos. mode='following': solo seguidos."""
        uid = self._open_session()
        log(f"Sesión de la cuenta con ID {uid} (modo {mode})")
        return self._run_lists(uid, mode, parts)

    def _open_session(self, status=None):
        """Abre Instagram (oculto) y espera a que haya sesion; si no la hay, muestra la ventana para iniciarla.
        Devuelve el ID de la cuenta."""
        status = status or (lambda text, login=False: self.push("status", {"text": text, "login": login} if login
                                                                  else {"text": text}))
        status("Abriendo Instagram…")
        self._ensure_window()
        t0 = time.time()
        if not self.loaded.wait(45):
            try:
                self.win.destroy()
            except Exception:  # noqa: BLE001
                pass
            self.win, self.closed = None, True
            raise TrackError("La ventana de Instagram no llegó a abrirse (no es tu internet). "
                             "Cierra FollowLog por completo, vuelve a abrirlo y pulsa Track otra vez.")
        log(f"Instagram cargó en {time.time() - t0:.1f} s")
        time.sleep(1.5)

        uid = self._user_id()
        if not uid:
            # sin navegar: la portada de Instagram ya muestra el formulario cuando no hay sesion
            self.win.show()
            log("Ventana de inicio de sesión mostrada")
            status("Inicia sesión en la ventana de Instagram…", True)
            limit = time.time() + 600
            while not uid:
                if self.closed:
                    raise TrackError("Cerraste la ventana de Instagram antes de iniciar sesión.")
                if time.time() > limit:
                    raise TrackError("Pasaron 10 minutos sin iniciar sesión. Vuelve a pulsar Track.")
                time.sleep(1.5)
                uid = self._user_id()
            status("Sesión iniciada ✓")
            time.sleep(5)  # deja que Instagram termine de redirigir

        self.win.hide()
        return uid

    def _run_lists(self, uid, mode, parts):
        parts = set(parts or ("own_f", "own_g") if mode == "all" else {"own_g"})
        tgt = target_cfg() if parts & {"x_f", "x_g"} else None
        if parts & {"x_f", "x_g"} and not tgt:
            raise TrackError("Elige primero a una persona en la pestaña Seguimiento.")
        tprof = None
        if tgt:
            self.push("status", {"text": f"Buscando a @{tgt['u']}…"})
            tprof = self._target_profile(tgt["u"])
            tprof["read"] = (not tprof["private"]) or tprof["followedByMe"] or tprof["id"] == str(uid)
            tprof["canF"] = tprof["read"] and tprof["followers"] <= X_CAP
            tprof["canG"] = tprof["read"] and tprof["following"] <= X_CAP
        self._partial = {}
        self._plan(uid, parts, tprof)

        followers, following, f_ok, g_ok = self._own_lists(uid, "own_f" in parts, "own_g" in parts)
        did_own = bool(parts & {"own_f", "own_g"})
        target_info = self._track_target(tprof, "x_f" in parts, "x_g" in parts, after_own=did_own) if tprof else None
        save_config(logged=True)

        now = datetime.now()
        f_name = None
        if "own_f" in parts and followers and f_ok:
            f_name = save_snapshot(followers, AUTO_ORIGIN, "followers", now)
        if "own_g" in parts and g_ok:
            save_snapshot(following, AUTO_ORIGIN if mode == "all" else "Solo seguidos", "following", now)
        if tprof:
            save_target(tprof, target_info, now)
        if mode == "all":   # espera hasta el siguiente track, segun cuantas personas se leyeron
            read = self._read_count
            people = max(read, getattr(self, "_planned", 0))   # lo anunciado al empezar, o lo leido si fue mas
            mins = cooldown_minutes(people)
            until = now + timedelta(minutes=mins)
            save_config(cooldownUntil=until.strftime("%Y-%m-%dT%H:%M:%S"), lastCooldownMins=mins,
                        lastCooldownDays=max(1, -(-mins // 1440)))
            log(f"{people} personas leídas: siguiente track en " + (f"{mins} min" if mins < 1440 else f"{mins // 1440} día(s)"))
        return f_name, tprof

    def _own_lists(self, uid, want_f, want_g):
        """Tus seguidores y/o a quien sigues (por partes si pasan del limite), con sus fotos."""
        followers, following, f_ok, g_ok = [], [], True, True
        self._read_count = 0
        if want_f:
            self.push("status", {"text": "Leyendo seguidores…"})
            n0 = progress_count("own_f", uid)
            followers, f_ok = self._read_part("own_f", uid, "followers", self._counts.get("followers"), "seguidores")
            self._read_count += len(followers) - n0
            if not followers:
                raise TrackError("Instagram devolvió la lista de seguidores vacía. Inténtalo más tarde.")
        if want_g:
            if want_f:
                self.push("pause", {"text": f"Seguidores listos ({num_es(len(followers))}). Descanso antes de leer a quién sigues…"})
                self._sleep(random.uniform(*self._pace["between"]))
            self.push("status", {"text": "Leyendo a quién sigues…"})
            n0 = progress_count("own_g", uid)
            following, g_ok = self._read_part("own_g", uid, "following", self._counts.get("following"), "a quién sigues")
            self._read_count += len(following) - n0
        return followers, following, f_ok, g_ok

    def _track_target(self, tprof, want_f=True, want_g=True, after_own=False):
        """Lee los seguidores y seguidos de la otra persona (si su perfil se puede ver) y su foto de perfil."""
        u, xid = tprof["u"], tprof["id"]
        info = {"followers": None, "following": None}
        if not hasattr(self, "_read_count"):
            self._read_count = 0
        too_big = [k for k, ok in (("seguidores", want_f and not tprof["canF"]), ("seguidos", want_g and not tprof["canG"])) if ok]
        if tprof["read"] and too_big:
            log(f"@{u}: {' y '.join(too_big)} con más de {X_CAP} personas; por seguridad no se leen")
            self.push("status", {"text": f"@{u} tiene más de {num_es(X_CAP)} {' y '.join(too_big)}: por seguridad no se leen"})
        want_f, want_g = want_f and tprof["canF"], want_g and tprof["canG"]
        if not tprof["read"]:
            log(f"@{u} tiene el perfil privado y no la sigues: solo se guarda su perfil")
            self.push("status", {"text": f"@{u} tiene el perfil privado: solo se guarda su foto y sus números"})
        else:
            if after_own and (want_f or want_g):
                self.push("pause", {"text": f"Tus listas están listas. Descanso antes de leer a @{u}…"})
                self._sleep(random.uniform(*self._pace["between"]))
            xf = xg = None
            if want_f:
                self.push("status", {"text": f"Leyendo los seguidores de @{u}…"})
                n0 = progress_count("x_f", xid)
                xf, ok = self._read_part("x_f", xid, "followers", tprof["followers"], f"seguidores de @{u}")
                self._read_count += len(xf) - n0
                xf = xf if ok else None
            if want_g:
                if want_f:
                    self.push("pause", {"text": f"Descanso antes de leer a quién sigue @{u}…"})
                    self._sleep(random.uniform(*self._pace["between"]))
                self.push("status", {"text": f"Leyendo a quién sigue @{u}…"})
                n0 = progress_count("x_g", xid)
                xg, ok = self._read_part("x_g", xid, "following", tprof["following"], f"seguidos de @{u}")
                self._read_count += len(xg) - n0
                xg = xg if ok else None
            info = {"followers": xf, "following": xg}
        key = pic_key(tprof.get("picUrl"))
        if key:   # foto de perfil: se guarda una vez por foto distinta
            path = os.path.join(target_dir(xid), "fotos_perfil", f"{key}.jpg")
            if not os.path.exists(path):
                try:
                    req = urllib.request.Request(tprof["picUrl"], headers={"User-Agent": UA})
                    with urllib.request.urlopen(req, timeout=20) as r:
                        data = r.read()
                    os.makedirs(os.path.dirname(path), exist_ok=True)
                    with open(path, "wb") as fh:
                        fh.write(data)
                except Exception as e:  # noqa: BLE001
                    log(f"No se pudo guardar la foto de perfil de @{u}: {e}")
                    key = None
        tprof["pic"] = key
        return info

    # ---- dejar de seguir en lote (la unica accion que cambia tu cuenta)
    def _wait(self, seconds, cancel):
        """Pausa que se corta al cancelar (devuelve True) o falla si se cierra la ventana."""
        end = time.time() + seconds
        while time.time() < end:
            if cancel.is_set():
                return True
            if self.closed:
                raise TrackError("Se cerró la ventana de Instagram.")
            time.sleep(min(0.5, end - time.time()))
        return cancel.is_set()

    def unfollow(self, people, cancel, allow_verified=False):
        """Deja de seguir a `people` de uno en uno, despacio: tandas de 10-15 con descansos de 30-90 s.
        Antes de cada una comprueba su perfil: si ya te sigue, si ya no la sigues o si es verificada
        (y no lo permitiste), se salta. Para al primer aviso de Instagram. Devuelve (hechos, saltados)."""
        def st(text, login=False):
            self.push("unf", {"text": text, "login": login})
        self._unf_done = []
        uid = self._open_session(st)
        log(f"Dejar de seguir: {len(people)} personas (cuenta {uid})")
        done, skipped = [], []
        self._unf_done = done   # para saber cuantos se hicieron si algo falla a mitad
        left = random.randint(*UNFOLLOW_BATCH)
        for i, p in enumerate(people):
            if i:
                if left <= 0:
                    rest = random.uniform(*UNFOLLOW_REST)
                    self.push("unf", {"done": len(done), "total": len(people), "rest": round(rest)})
                    if self._wait(rest, cancel):
                        break
                    left = random.randint(*UNFOLLOW_BATCH)
                elif self._wait(random.uniform(*UNFOLLOW_GAP), cancel):
                    break
            if cancel.is_set():
                break
            try:
                u = self._profile(p["u"])
            except _NotFound:   # cuenta borrada o cambio de @
                u = None
            why = ("no encontrada" if u is None else
                   "ya no la sigues" if u["followedByMe"] is False else
                   "ahora te sigue" if u["followsMe"] is True else
                   "no se pudo comprobar" if u["followedByMe"] is not True or u["followsMe"] is not False else
                   "verificada" if u["verified"] and not allow_verified else "")
            if why or (p.get("id") and u["id"] != p["id"]):
                log(f"Saltado @{p['u']}: {why or 'otro ID'}")
                skipped.append(p)
                self.push("unf", {"done": len(done), "total": len(people), "skip": p["u"]})
                continue
            self._wait(random.uniform(2, 4), cancel)   # como una persona que mira el perfil antes de pulsar
            fid = u["id"]
            res = self._get(f"https://www.instagram.com/api/v1/friendships/destroy/{fid}/", post={"user_id": fid})
            if res.get("status") != "ok":
                raise TrackError("Instagram no confirmó el cambio. Se detuvo por seguridad; inténtalo más tarde.")
            p = dict(p, id=fid)
            save_unfollowed(p)
            done.append(p)
            left -= 1
            self.push("unf", {"done": len(done), "total": len(people), "u": p["u"]})
        log(f"Dejar de seguir: {len(done)} hechos, {len(skipped)} saltados" + (" (cancelado)" if cancel.is_set() else ""))
        return done, skipped

    def logout(self):
        if self.win is None or self.closed:
            self._ensure_window()
            self.loaded.wait(45)
        self.win.clear_cookies()


def download_photos(people, progress):
    os.makedirs(photos_dir(), exist_ok=True)
    done = [0]
    lock = threading.Lock()

    def one(f):
        if f.get("pic"):
            try:
                req = urllib.request.Request(f["pic"], headers={"User-Agent": UA})
                with urllib.request.urlopen(req, timeout=20) as r:
                    data = r.read()
                with open(os.path.join(photos_dir(), f"{f['id']}.jpg"), "wb") as fh:
                    fh.write(data)
            except Exception:  # noqa: BLE001  (si falla una foto, se queda la anterior)
                pass
        with lock:
            done[0] += 1
            if done[0] % 25 == 0 or done[0] == len(people):
                progress(done[0])

    with ThreadPoolExecutor(6) as ex:
        list(ex.map(one, people))


# ================================================================ puente con la interfaz
class Api:
    def __init__(self):
        self._window = None
        self._busy = False
        self._unf = None   # threading.Event para cancelar mientras se deja de seguir
        self._ig = InstagramSession(self._push)

    def _push(self, kind, payload):
        if kind == "status":
            log(payload.get("text", ""))
        if self._window:
            self._window.evaluate_js(f"window.onTrackEvent({json.dumps(kind)}, {json.dumps(payload)})")

    def get_state(self):
        return build_state()

    # ---- track automatico
    def track_auto(self, parts=None):
        if self._unf:
            return {"ok": False, "error": "Espera a que termine de dejar de seguir."}
        if self._busy:
            return {"ok": False, "error": "Ya hay un track en marcha."}
        nxt = build_state()["nextAuto"]
        if nxt:
            return {"ok": False, "error": "Todavía estás en cooldown.", "nextAuto": nxt}
        parts = [p for p in (parts or ["own_f", "own_g"]) if p in PARTS]
        if not parts:
            return {"ok": False, "error": "Elige qué quieres trackear."}
        if any(p.startswith("x_") for p in parts) and not target_cfg():
            return {"ok": False, "error": "Elige primero a una persona en la pestaña Seguimiento."}
        self._busy = True
        threading.Thread(target=self._run, args=("all", parts), daemon=True).start()
        return {"ok": True}

    def track_following(self):
        """Lectura unica de a quien sigues, para quien todavia no tiene ese dato."""
        if self._unf:
            return {"ok": False, "error": "Espera a que termine de dejar de seguir."}
        if self._busy:
            return {"ok": False, "error": "Ya hay un track en marcha."}
        if list_snapshots("following"):
            return {"ok": False, "error": "Ya tienes la lista de seguidos; se actualiza en cada track."}
        self._busy = True
        threading.Thread(target=self._run, args=("following",), daemon=True).start()
        return {"ok": True}

    def _run(self, mode, parts=None):
        result = {"ok": False, "error": "El track se interrumpió."}
        try:
            fname, tprof = self._ig.run(mode, parts)
            if mode == "all" and fname:
                result = import_result(fname)
            elif mode == "all":
                result = {"ok": True, "targetOnly": bool(tprof), "followingOnly": not tprof, "state": build_state()}
            else:
                result = {"ok": True, "followingOnly": True, "state": build_state()}
            if tprof:
                result["target"] = {"u": tprof["u"], "read": bool(tprof.get("read")), "private": tprof.get("private")}
            result["partial"] = list((getattr(self._ig, "_partial", None) or {}).values())
            if result["partial"] and not fname:
                result.update(followingOnly=False, targetOnly=False, partialOnly=True, state=build_state())
            log(f"Track OK (modo {mode})")
            if mode == "all":
                counter_add_track(getattr(self._ig, "_read_count", 0))
                if reminder_on():
                    schedule_reminder(load_config().get("cooldownUntil"))
                elif not load_config().get("reminderAsked"):
                    result["askReminder"] = True
        except TrackError as e:
            result = {"ok": False, "error": str(e)}
            log(f"ERROR: {e}")
        except Exception as e:  # noqa: BLE001
            result = {"ok": False, "error": f"Error inesperado: {e}"}
            log(f"ERROR inesperado: {e}\n{traceback.format_exc()}")
        finally:
            self._busy = False
            try:
                if self._ig.win and not self._ig.closed:
                    if result.get("ok"):
                        self._ig.win.hide()
                    else:  # tras un fallo se cierra: el siguiente intento empieza limpio (la sesion se conserva)
                        self._ig.win.destroy()
            except Exception:  # noqa: BLE001
                pass
        self._push("done", result)

    # ---- dejar de seguir en lote a quien no te sigue de vuelta
    def unfollow_start(self, keys, allow_verified=False):
        """keys: 'id:123' o 'u:usuario' de la lista "No te siguen de vuelta". Solo se acepta gente de esa lista."""
        if self._busy or self._unf:
            return {"ok": False, "error": "Ya hay algo en marcha. Espera a que termine."}
        rel = build_state()["relations"]
        if not rel:
            return {"ok": False, "error": "Primero haz un track que lea a quién sigues."}
        by_key = {}
        for g in rel["notBack"]:
            by_key["id:" + g["id"] if g.get("id") else "u:" + g["u"].lower()] = g
        people = [by_key[k] for k in dict.fromkeys(keys or []) if k in by_key]
        if not allow_verified:
            people = [g for g in people if not g.get("v")]
        if not people:
            return {"ok": False, "error": "No hay nadie seleccionado."}
        left = unfollow_left()
        if not left:
            return {"ok": False, "error": f"Ya llegaste al máximo de {UNFOLLOW_DAY_CAP} en 24 horas. Vuelve mañana."}
        people = people[:left]
        self._busy, self._unf = True, threading.Event()
        threading.Thread(target=self._run_unfollow, args=(people, self._unf, bool(allow_verified)), daemon=True).start()
        return {"ok": True, "total": len(people)}

    def unfollow_cancel(self):
        if self._unf:
            self._unf.set()
        return {"ok": True}

    def _run_unfollow(self, people, cancel, allow_verified):
        result = {"ok": False, "done": 0}
        try:
            done, skipped = self._ig.unfollow(people, cancel, allow_verified)
            result = {"ok": True, "done": len(done), "skipped": len(skipped), "total": len(people),
                      "cancelled": cancel.is_set()}
        except TrackError as e:
            result = {"ok": False, "error": str(e)}
            log(f"ERROR al dejar de seguir: {e}")
        except Exception as e:  # noqa: BLE001
            result = {"ok": False, "error": f"Error inesperado: {e}"}
            log(f"ERROR inesperado al dejar de seguir: {e}\n{traceback.format_exc()}")
        finally:
            self._busy, self._unf = False, None
            try:
                if self._ig.win and not self._ig.closed:
                    self._ig.win.hide()
            except Exception:  # noqa: BLE001
                pass
        if not result["ok"]:
            result["done"] = len(getattr(self._ig, "_unf_done", []) or [])
        result["state"] = build_state()
        self._push("unfDone", result)

    # ---- seguir a una persona (@X)
    def get_target(self):
        """Todo lo guardado de la persona que sigues, para su pestaña."""
        return target_state(full=True)

    def set_target(self, username):
        """Elige a la persona a trackear (solo una). Lo guardado de otras personas no se borra."""
        if self._busy:
            return {"ok": False, "error": "Espera a que termine el track."}
        u = str(username or "").strip().lstrip("@").lower()
        u = re.sub(r"^https?://(www\.)?instagram\.com/", "", u).strip("/").split("/")[0].split("?")[0]
        if not USERNAME_RE.match(u):
            return {"ok": False, "error": "Ese @ no es válido. Usa solo letras, números, puntos y guiones bajos."}
        cur = target_cfg() or {}
        if cur.get("u") == u:
            return {"ok": True, "state": build_state()}
        lst = target_list()
        mine = next((t for t in lst if t["u"] == u), None)
        if not mine and len(lst) >= MAX_TARGETS:
            return {"ok": False, "error": f"Ya tienes a {MAX_TARGETS} personas en la lista. Quita a una para añadir otra."}
        known = mine["id"] if mine else None   # si ya la seguiste antes, se recupera su historial
        if not known and os.path.isdir(targets_dir()):
            for d in os.listdir(targets_dir()):
                h = load_profile(d).get("history") or []
                if h and h[-1].get("u", "").lower() == u:
                    known = d
        if not mine:
            lst.append({"u": u, "id": known})
        save_config(target={"u": u, "id": known}, targets=lst)
        log(f"Seguimiento: ahora se sigue a @{u} ({len(lst)} en la lista)")
        return {"ok": True, "state": build_state()}

    def clear_target(self):
        if self._busy:
            return {"ok": False, "error": "Espera a que termine el track."}
        cur = target_cfg() or {}
        rest = [t for t in target_list() if t["u"] != cur.get("u")]
        save_config(target=rest[-1] if rest else None, targets=rest)
        return {"ok": True, "state": build_state()}

    def logout(self):
        if self._busy:
            return {"ok": False, "error": "Espera a que termine el track."}
        try:
            self._ig.logout()
            save_config(account=None, logged=False)
            return {"ok": True, "state": build_state()}
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "error": str(e)}

    # ---- respaldo: export oficial
    def import_path(self, path):
        try:
            followers, following = read_export(path)
            save_dates(followers, following)

            prev_f = list_snapshots("followers")
            prev_g = list_snapshots("following")
            known_f = {p["u"].lower(): p for p in load_snapshot(prev_f[-1])[1]} if prev_f else {}
            known_g = {p["u"].lower(): p for p in load_snapshot(prev_g[-1])[1]} if prev_g else {}

            # export con intervalo de fechas limitado: le faltan tus seguidores mas antiguos.
            # Guardarlo como track diria que todos ellos "te dejaron de seguir", asi que solo se usan sus fechas.
            in_zip = {p["u"].lower() for p in followers}
            missing = [u for u in known_f if u not in in_zip]
            close = read_close_friends(path)   # Amigos cercanos -> etiqueta "Circulo intimo"

            if known_f and len(missing) >= max(10, 0.1 * len(known_f)):
                dated = sum(1 for p in followers if p.get("t") and p["u"].lower() in known_f)
                since = min((p["t"] for p in followers if p.get("t")), default=0)
                log(f"Export incompleto ({os.path.basename(path)}): {len(followers)} seguidores, faltan {len(missing)} "
                    f"del último track. Solo se usaron las fechas ({dated}).")
                close_info = apply_close_friends(close) if close is not None else None
                return {"ok": True, "datesOnly": True, "state": build_state(), "close": close_info,
                        "info": {"inZip": len(followers), "missing": len(missing), "dated": dated,
                                 "since": since, "lastTotal": len(known_f)}}

            now, origin = datetime.now(), os.path.basename(path)
            fname = save_snapshot(_fill(followers, known_f), origin, "followers", now)
            if following:
                save_snapshot(_fill(following, known_g), origin, "following", now)
            log(f"Zip importado como track ({origin}): {len(followers)} seguidores, {len(following)} seguidos")
            counter_add_track(len(followers) + len(following))
            close_info = apply_close_friends(close) if close is not None else None
            result = import_result(fname)
            result["close"] = close_info
            return result
        except zipfile.BadZipFile:
            return {"ok": False, "error": "Ese .zip está dañado o no es un zip válido."}
        except Exception as e:  # noqa: BLE001
            return {"ok": False, "error": str(e)}

    def pick_file(self):
        res = self._window.create_file_dialog(
            webview.FileDialog.OPEN,
            file_types=(_l("Export de Instagram", "Instagram export") + " (*.zip;*.json;*.html)",
                        _l("Todos los archivos", "All files") + " (*.*)"))
        return self.import_path(res[0]) if res else None

    # ---- recordatorio de track (lo activa el usuario; viene apagado)
    def set_reminder(self, on):
        cur = load_config().get("ui") or {}
        cur["reminder"] = bool(on)
        save_config(ui=cur, reminderAsked=True)
        if on:
            nxt = build_state().get("nextAuto")
            if nxt:
                schedule_reminder(nxt)
        else:
            cancel_reminder()
        return {"ok": True, "on": bool(on)}

    # ---- exportar listas a Excel (.xlsx) o CSV
    def export_list(self, kind, fmt="xlsx"):
        """Guarda una lista (seguidores, seguidos, mutuos, no te siguen, no sigues) como Excel o CSV."""
        st = build_state()
        rel = st.get("relations") or {}
        g_snaps = list_snapshots("following")
        following = load_snapshot(g_snaps[-1])[1] if g_snaps else []
        lists = {"followers": (_l("Seguidores", "Followers"), st["current"]), "following": (_l("Seguidos", "Following"), following),
                 "mutual": (_l("Mutuos", "Mutuals"), rel.get("mutual") or []),
                 "notBack": (_l("No te siguen de vuelta", "Not following you back"), rel.get("notBack") or []),
                 "fans": (_l("No sigues de vuelta", "You don't follow back"), rel.get("fans") or [])}
        if kind not in lists:
            return {"ok": False, "error": "Lista desconocida."}
        title, people = lists[kind]
        if not people:
            return {"ok": False, "error": f"La lista «{title}» está vacía."}
        fmt = "csv" if fmt == "csv" else "xlsx"
        name = f"FollowLog - {title} - {datetime.now().strftime('%Y-%m-%d')}.{fmt}"
        res = self._window.create_file_dialog(webview.FileDialog.SAVE, directory=os.path.expanduser("~/Documents"),
                                              save_filename=name,
                                              file_types=(("Excel (*.xlsx)",) if fmt == "xlsx" else ("CSV (*.csv)",)))
        if not res:
            return {"ok": False, "cancelled": True}
        path = res if isinstance(res, str) else res[0]
        try:
            export_people(people, path, fmt, title)
        except OSError as e:
            return {"ok": False, "error": f"No se pudo guardar: {e}"}
        log(f"Exportado {title} ({len(people)}) a {os.path.basename(path)}")
        return {"ok": True, "path": path, "count": len(people)}

    def open_path(self, path):
        """Abre el archivo exportado (o su carpeta) con el programa de Windows."""
        try:
            os.startfile(path)
            return True
        except OSError:
            return False

    # ---- tutorial de bienvenida (se muestra solo la primera vez; se puede repetir con el boton "?")
    def set_tutorial_done(self, done=True):
        save_config(tutorialDone=bool(done))
        return True

    # ---- ajustes de la interfaz (tamaño, tema, animaciones...)
    def set_ui(self, ui):
        allowed = {"scale": {"0.9", "1", "1.12", "1.25"}, "theme": {"gray", "oled", "slate", "warm"},
                   "motion": {"full", "reduced"}, "accent": {"gray", "blue", "lilac", "mint"}, "confirmOpen": {True, False}, "reminder": {True, False}, "capture": {True, False},
                   "onlineCounter": {True, False}, "lang": {"es", "en"}}
        cur = load_config().get("ui") or {}
        for k, ok in allowed.items():
            if k in (ui or {}) and ui[k] in ok:
                cur[k] = ui[k]
        save_config(ui=cur)
        return cur

    # ---- ventana adaptada a pantallas pequeñas
    def fit_window(self, factor, area=None):
        """Encoge la ventana (y la interfaz, que la escala la propia pagina) si no cabe en la pantalla.
        factor: 1 = tamaño normal. area: espacio libre de la pantalla en pixeles logicos, para centrarla."""
        try:
            f = max(0.45, min(1.0, float(factor)))
        except (TypeError, ValueError):
            return {"ok": False}
        w, h = round(WINDOW_SIZE[0] * f), round(WINDOW_SIZE[1] * f)
        self._window.resize(w, h)
        if area:
            x = int(area.get("left", 0) + (area.get("width", w) - w) / 2)
            y = int(area.get("top", 0) + (area.get("height", h) - h) / 2)
            self._window.move(max(0, x), max(0, y))
        save_config(fit=f)
        log(f"Ventana adaptada a la pantalla: {w}x{h} ({round(f * 100)} %)")
        return {"ok": True, "fit": f, "size": [w, h]}

    # ---- indicador de aperturas de hoy
    def get_live_count(self):
        """Trackeos totales en la App (online) o, sin contador, tracks guardados en este PC.
        Antes de consultar, envia los tracks que quedaron pendientes por falta de internet."""
        if counter_enabled():
            res = counter_flush() or counter_call("/count")
            if res is not None:
                return {"online": True, "count": res["total"], "people": res["people"]}
        return {"online": False, "count": len(list_snapshots("followers")), "available": bool(COUNTER_URL)}

    # ---- actualizaciones
    def check_update(self):
        """Consulta la ultima release publicada en GitHub (UPDATE_REPO). Sin repositorio o sin internet: "al dia"."""
        res = {"ok": True, "configured": bool(UPDATE_REPO), "current": APP_VERSION, "latest": None, "canInstall": FROZEN}
        if not UPDATE_REPO:
            return res
        try:
            req = urllib.request.Request(f"https://api.github.com/repos/{UPDATE_REPO}/releases/latest",
                                         headers={"Accept": "application/vnd.github+json", "User-Agent": "FollowLog"})
            with urllib.request.urlopen(req, timeout=6) as r:
                rel = json.load(r)
        except Exception as e:  # noqa: BLE001  (sin internet, limite de GitHub...)
            log(f"No se pudo buscar actualizaciones: {e}")
            res["ok"] = False
            return res
        latest = str(rel.get("tag_name", "")).lstrip("vV")
        asset = next((a for a in rel.get("assets") or []
                      if a.get("name", "").lower().endswith(".exe") and "setup" in a.get("name", "").lower()), None)
        if not asset or _ver(latest) <= _ver(APP_VERSION):
            return res
        notes = release_notes(rel)
        res["latest"] = {"version": latest, "notes": notes[:8] or ["Mejoras y correcciones"], "notesEn": release_notes_en(rel),
                         "sizeMB": round(asset.get("size", 0) / 1e6, 1), "url": asset.get("browser_download_url"),
                         "size": asset.get("size", 0), "digest": asset.get("digest") or ""}
        self._update = res["latest"]
        return res

    def get_release_history(self):
        """Versiones publicadas (la mas nueva primero), para el historial de "Estas al dia": version, fecha y notas."""
        if not UPDATE_REPO:
            return {"ok": False, "releases": []}
        try:
            req = urllib.request.Request(f"https://api.github.com/repos/{UPDATE_REPO}/releases?per_page=30",
                                         headers={"Accept": "application/vnd.github+json", "User-Agent": "FollowLog"})
            with urllib.request.urlopen(req, timeout=6) as r:
                rels = json.load(r)
        except Exception as e:  # noqa: BLE001
            log(f"No se pudo leer el historial de versiones: {e}")
            return {"ok": False, "releases": []}
        out = []
        for rel in rels:
            if rel.get("draft") or rel.get("prerelease"):
                continue
            out.append({"version": str(rel.get("tag_name", "")).lstrip("vV"),
                        "date": rel.get("published_at") or rel.get("created_at") or "",
                        "notes": release_notes(rel), "notesEn": release_notes_en(rel)})
        out.sort(key=lambda x: _ver(x["version"]), reverse=True)
        return {"ok": True, "releases": out, "current": APP_VERSION}

    def start_update(self):
        """Descarga el instalador de la ultima version, lo comprueba y lo ejecuta en silencio.
        El instalador cierra la app, la actualiza y la vuelve a abrir. Los datos no se tocan."""
        info = getattr(self, "_update", None)
        if not FROZEN:
            return {"ok": False, "error": "Esta copia es la de desarrollo: solo la versión instalada se actualiza sola."}
        url = str((info or {}).get("url", ""))
        if not info or not any(url.startswith(f"https://github.com/{r}/releases/download/") for r in UPDATE_REPOS_OK):
            return {"ok": False, "error": "No hay ninguna actualización preparada."}
        if self._busy:
            return {"ok": False, "error": "Hay un track en marcha: actualiza cuando termine."}
        threading.Thread(target=self._download_and_install, args=(info,), daemon=True).start()
        return {"ok": True}

    def _update_event(self, kind, payload):
        if self._window:
            self._window.evaluate_js(f"window.onUpdateEvent && window.onUpdateEvent({json.dumps(kind)}, {json.dumps(payload)})")

    def _download_and_install(self, info):
        import hashlib
        import subprocess
        import tempfile
        dest = os.path.join(tempfile.gettempdir(), f"FollowLog-Setup-{info['version']}.exe")
        try:
            h, got, last = hashlib.sha256(), 0, 0
            req = urllib.request.Request(info["url"], headers={"User-Agent": "FollowLog"})
            with urllib.request.urlopen(req, timeout=30) as r, open(dest, "wb") as fh:
                total = int(r.headers.get("Content-Length") or info.get("size") or 0)
                while True:
                    chunk = r.read(256 * 1024)
                    if not chunk:
                        break
                    fh.write(chunk)
                    h.update(chunk)
                    got += len(chunk)
                    if time.time() - last > 0.15:
                        last = time.time()
                        self._update_event("progress", {"got": got, "total": total})
            self._update_event("progress", {"got": got, "total": total})
            if info.get("size") and got != info["size"]:
                raise TrackError("La descarga llegó incompleta.")
            digest = str(info.get("digest", ""))
            if digest.startswith("sha256:") and h.hexdigest() != digest.split(":", 1)[1].lower():
                raise TrackError("El archivo descargado no coincide con el publicado.")
            log(f"Actualización v{info['version']} descargada y comprobada; instalando…")
            self._update_event("installing", {})
            time.sleep(1.2)
            release_app_mutex()   # el instalador espera a que la app suelte este aviso de "estoy abierta"
            subprocess.Popen([dest, "/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART", "/CLOSEAPPLICATIONS"],
                             close_fds=True, creationflags=0x00000008)   # DETACHED_PROCESS
            time.sleep(0.8)
            threading.Timer(4.0, lambda: os._exit(0)).start()   # por si el visor tarda en cerrarse
            if self._window:
                self._window.destroy()
        except Exception as e:  # noqa: BLE001
            log(f"Falló la actualización: {e}")
            self._update_event("error", {"error": str(e) if isinstance(e, TrackError) else "No se pudo descargar la actualización. Revisa tu conexión."})

    # ---- fijados y etiquetas
    def set_pin(self, key, on):
        d = load_labels()
        if KEY_RE.match(key or ""):
            d["pins"] = [k for k in d["pins"] if k != key] + ([key] if on else [])
            save_labels(d)
        return d

    def set_tag(self, key, cat_id):
        d = load_labels()
        if KEY_RE.match(key or ""):
            if cat_id and any(c["id"] == cat_id for c in d["categories"]):
                d["tags"][key] = cat_id
            else:
                d["tags"].pop(key, None)
            save_labels(d)
        return d

    def add_category(self, name, color):
        d = load_labels()
        name = clean(name)[:24]
        if not name:
            return {"ok": False, "error": "Escribe un nombre para la categoría.", "labels": d}
        if any(c["name"].lower() == name.lower() for c in d["categories"]):
            return {"ok": False, "error": f"Ya existe la categoría \"{name}\".", "labels": d}
        cid = "c" + uuid.uuid4().hex[:8]
        d["categories"].append({"id": cid, "name": name, "color": color if COLOR_RE.match(color or "") else "#8c8c95"})
        save_labels(d)
        return {"ok": True, "id": cid, "labels": d}

    def delete_category(self, cat_id):
        d = load_labels()
        if any(c["id"] == cat_id and not c.get("builtin") for c in d["categories"]):
            d["categories"] = [c for c in d["categories"] if c["id"] != cat_id]
            d["tags"] = {k: v for k, v in d["tags"].items() if v != cat_id}
            save_labels(d)
        return d

    # ---- varios
    def delete_snapshot(self, fname):
        """Mueve a la papelera el track y su lista de seguidos del mismo momento."""
        ts = ts_of(fname)
        if ts:
            os.makedirs(trash_dir(), exist_ok=True)
            for prefix in PREFIX.values():
                name = f"{prefix}_{ts}.txt"
                src = os.path.join(DATA_DIR, name)
                if os.path.exists(src):
                    shutil.move(src, os.path.join(trash_dir(), name))
        return build_state()

    # enlaces que la interfaz puede abrir en el navegador (perfiles de Instagram y el link de donaciones)
    OPEN_URL_OK = (r"^https://(www\.)?instagram\.com/", r"^https://link\.mercadopago\.com\.pe/followlog/?$",
                   r"^https://claude-presence\.willig\.workers\.dev/?$")

    def open_url(self, url):
        if any(re.match(p, str(url or "")) for p in self.OPEN_URL_OK):
            webbrowser.open(url)
            return True
        log(f"Enlace no permitido: {str(url)[:80]}")
        return False

    def data_summary(self):
        """Que hay guardado y cuanto ocupa, para la pantalla de borrar datos."""
        items = []
        for key, label in DATA_ITEMS.items():
            paths = [p for p in _item_paths(key) if os.path.exists(p)]
            items.append({"key": key, "label": label, "size": sum(_size(p) for p in paths), "exists": bool(paths)})
        return {"items": items, "dataDir": DATA_DIR, "canUninstall": bool(uninstaller_path()),
                "followers": len(build_state()["current"])}

    def delete_data(self, items, uninstall=False):
        """Borra lo marcado. La sesion se borra al cerrar (el visor la tiene abierta).
        Con uninstall: todo se hace al cerrar la ventana, y despues se lanza el desinstalador."""
        items = {i for i in (items or []) if i in DATA_ITEMS}
        if self._busy:
            return {"ok": False, "error": "Hay un track en marcha: espera a que termine."}
        if uninstall and not uninstaller_path():
            return {"ok": False, "error": "Esta copia no está instalada (es la de desarrollo): no se puede desinstalar desde aquí."}
        log(f"{'Desinstalación' if uninstall else 'Borrado de datos'}: {', '.join(sorted(items)) or 'ningún dato'}")
        if uninstall:
            PENDING_REMOVAL.update(items=items, uninstall=True)
            return {"ok": True}
        for it in items - {"session"}:
            for p in _item_paths(it):
                _remove(p)
        if "session" in items:
            try:
                self._ig.logout()
            except Exception:  # noqa: BLE001
                pass
            PENDING_REMOVAL["items"].add("session")
        return {"ok": True, "state": build_state()}

    def cancel_uninstall(self):
        PENDING_REMOVAL.update(items=set(), uninstall=False)
        log("Desinstalación cancelada")
        return True

    def close_app(self):
        if self._window:
            self._window.destroy()

    def open_data_folder(self):
        os.makedirs(DATA_DIR, exist_ok=True)
        os.startfile(DATA_DIR)


def on_drop(api, e):
    files = (e.get("dataTransfer") or {}).get("files") or []
    if not files:
        return
    path = files[0].get("pywebviewFullPath")
    result = api.import_path(path) if path else {
        "ok": False, "error": "No pude leer la ruta del archivo. Usa 'elegir archivo'."}
    api._window.evaluate_js(f"window.onImportResult({json.dumps(result)})")


def bind(window, api):
    window.dom.document.events.drop += DOMEventHandler(lambda e: on_drop(api, e), True, True)
    window.dom.document.events.dragover += DOMEventHandler(lambda e: None, True, True)


def release_app_mutex():
    """Suelta el aviso "IG Tracker esta abierto" que mira el instalador, justo antes de actualizar o desinstalar."""
    h = getattr(main, "_app_mutex", None)
    if h and os.name == "nt":
        import ctypes
        ctypes.windll.kernel32.CloseHandle(h)
        main._app_mutex = None


def already_running():
    """True si ya hay otra copia de IG Tracker abierta (comparten la carpeta de sesion)."""
    if os.name != "nt":
        return False
    import ctypes
    k32 = ctypes.windll.kernel32
    name = "IGTracker_" + re.sub(r"[^A-Za-z0-9]", "_", DATA_DIR)[-180:]
    main._mutex = k32.CreateMutexW(None, False, name)  # se guarda para que no se libere
    exists = k32.GetLastError() == 183  # ERROR_ALREADY_EXISTS
    main._app_mutex = k32.CreateMutexW(None, False, "IGTrackerAppMutex")  # el instalador lo usa para saber si esta abierta
    return exists


# ================================================================ borrar datos y desinstalar
DATA_ITEMS = {   # que se puede borrar, desde Ajustes
    "tracks":   "Tracks y respaldos (.txt) y la papelera",
    "photos":   "Fotos de perfil",
    "labels":   "Fijados, etiquetas y categorías",
    "dates":    "Fechas de «te sigue desde»",
    "log":      "Registro de actividad y errores",
    "session":  "Sesión de Instagram guardada",
    "settings": "Ajustes, tutorial y contador",
}
PENDING_REMOVAL = {"items": set(), "uninstall": False}


def _item_paths(item):
    d = DATA_DIR
    if item == "tracks":
        snaps = [os.path.join(d, f) for f in os.listdir(d) if SNAP_RE.match(f)] if os.path.isdir(d) else []
        return snaps + [os.path.join(d, "papelera"), os.path.join(d, "seguimiento"), os.path.join(d, "progreso")]
    return [os.path.join(d, n) for n in {"photos": ["fotos"], "labels": ["etiquetas.json"], "dates": ["fechas.json"],
                                        "log": ["registro.txt"], "session": ["sesion"], "settings": ["config.json"]}[item]]


def _size(path):
    if os.path.isfile(path):
        return os.path.getsize(path)
    total = 0
    for root, _, files in os.walk(path):
        for f in files:
            try:
                total += os.path.getsize(os.path.join(root, f))
            except OSError:
                pass
    return total


def _remove(path):
    if os.path.isdir(path):
        shutil.rmtree(path, ignore_errors=True)
    elif os.path.exists(path):
        try:
            os.remove(path)
        except OSError:
            pass


def uninstaller_path():
    p = os.path.join(BASE, "unins000.exe")
    return p if FROZEN and os.path.isfile(p) else None


def finish_pending_removal():
    """Se llama al cerrar la ventana: borra lo pendiente (la sesion solo se puede borrar con el visor cerrado)
    y, si se pidio, lanza el desinstalador en silencio."""
    items, uninstall = PENDING_REMOVAL["items"], PENDING_REMOVAL["uninstall"]
    if not items and not uninstall:
        return
    time.sleep(1.5)  # que el visor suelte los archivos de la sesion
    for _ in range(3):
        for it in items:
            for p in _item_paths(it):
                _remove(p)
        if "session" not in items or not os.path.exists(os.path.join(DATA_DIR, "sesion")):
            break
        time.sleep(1.5)
    if items >= set(DATA_ITEMS) and os.path.isdir(DATA_DIR):
        shutil.rmtree(DATA_DIR, ignore_errors=True)   # "todo": no queda ni la carpeta
    if uninstall and uninstaller_path():
        import subprocess
        release_app_mutex()
        subprocess.Popen([uninstaller_path(), "/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART"],
                         close_fds=True, creationflags=0x00000008)


def release_notes(rel):
    """Lineas "- ..." del texto de una release de GitHub: son las novedades que se muestran en la app."""
    notes = [ln.strip()[2:].strip() for ln in (rel.get("body") or "").splitlines() if ln.strip().startswith(("- ", "* "))]
    return notes[:8] or ["Mejoras y correcciones"]


def release_notes_en(rel):
    """Lineas "+ ..." del texto de una release: las mismas novedades en inglés (la app las muestra en inglés).
    Se usa "+" para que las versiones anteriores a la 1.2, que solo leen "- " y "* ", no las mezclen con el español."""
    return [ln.strip()[2:].strip() for ln in (rel.get("body") or "").splitlines() if ln.strip().startswith("+ ")][:8]


def track_pace(total):
    """Ritmo del track segun cuantas personas hay que leer (seguidores + seguidos)."""
    for limit, page, long_, every, between in PACE_TIERS:
        if limit is None or total <= limit:
            return {"page": page, "long": long_, "every": every, "between": between}


def cooldown_minutes(people):
    """Minutos de espera hasta el siguiente track: unas pocas horas si se leen pocas personas (de 1 a 8 h),
    y desde ahi los dias de siempre (cooldown_days)."""
    for limit, mins in COOLDOWN_SMALL:
        if people <= limit:
            return mins
    return cooldown_days(people) * 1440


def cooldown_days(people):
    """Dias de espera hasta el siguiente track: mas personas leidas, mas espera (de 1 a 5 dias)."""
    for limit, days in COOLDOWN_TIERS:
        if limit is None or people <= limit:
            return days


def estimate_lists(lists):
    """Tiempo aproximado (segundos, minimo y maximo) para leer varias listas: [("followers", n), ...].
    El ritmo depende del total de personas: tus listas + las de la persona que sigues."""
    lists = [(k, n) for k, n in lists if n]
    total = sum(n for _, n in lists)
    pace = track_pace(total)
    pages = sum(-(-n // PER_PAGE[k]) for k, n in lists)
    longs = pages / ((pace["every"][0] + pace["every"][1]) / 2)
    betweens = max(0, len(lists) - 1)
    fixed = 25 + 10 + min(total, 8000) * 0.06    # abrir Instagram + fotos de perfil
    lo = fixed + pages * (pace["page"][0] + 3) + longs * pace["long"][0] + betweens * pace["between"][0]
    hi = fixed + pages * (pace["page"][1] + 3) + longs * pace["long"][1] + betweens * pace["between"][1]
    return {"lo": round(lo), "hi": round(hi)}


def estimate_track(nf, ng, mode="all", xf=None, xg=None, xu=None):
    """Tiempo aproximado de un track: tus listas (nf, ng) y, si hay, las de la persona que sigues (xf, xg)."""
    lists = ([("followers", nf)] if mode == "all" else []) + [("following", ng)]
    if xu:
        lists += [("followers", xf or 0), ("following", xg or 0)]
    est = estimate_lists(lists)
    est.update({"f": nf, "g": ng})
    if xu:
        est.update({"xu": xu, "xf": xf, "xg": xg})
    return est


# ================================================================ recordatorio de track (opcional)
REMINDER_TASK = "FollowLog\\Recordatorio"


def reminder_on():
    """El aviso de Windows solo existe si el usuario lo activo (viene apagado)."""
    return (load_config().get("ui") or {}).get("reminder") is True


def schedule_reminder(when_iso):
    """Programa en Windows un unico aviso para cuando termine la espera (tarea del usuario, sin admin).
    Abre FollowLog con --recordatorio, que pregunta si quieres abrir la app. Se borra sola al caducar."""
    if not FROZEN or os.name != "nt" or not when_iso:
        return False
    import subprocess
    import tempfile
    from xml.sax.saxutils import escape
    end = (datetime.strptime(when_iso, "%Y-%m-%dT%H:%M:%S") + timedelta(days=7)).strftime("%Y-%m-%dT%H:%M:%S")
    xml = f"""<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo><Description>FollowLog: aviso de que ya puedes volver a hacer track</Description></RegistrationInfo>
  <Triggers><TimeTrigger><StartBoundary>{when_iso}</StartBoundary><EndBoundary>{end}</EndBoundary><Enabled>true</Enabled></TimeTrigger></Triggers>
  <Principals><Principal id="Author"><LogonType>InteractiveToken</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>
  <Settings><StartWhenAvailable>true</StartWhenAvailable><DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries><DeleteExpiredTaskAfter>PT1H</DeleteExpiredTaskAfter>
    <ExecutionTimeLimit>PT10M</ExecutionTimeLimit><MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy></Settings>
  <Actions Context="Author"><Exec><Command>{escape(sys.executable)}</Command><Arguments>--recordatorio</Arguments></Exec></Actions>
</Task>"""
    path = os.path.join(tempfile.gettempdir(), "followlog_recordatorio.xml")
    with open(path, "w", encoding="utf-16") as fh:
        fh.write(xml)
    r = subprocess.run(["schtasks", "/Create", "/TN", REMINDER_TASK, "/XML", path, "/F"],
                       capture_output=True, creationflags=0x08000000)
    try:
        os.remove(path)
    except OSError:
        pass
    log(f"Recordatorio programado para {when_iso}" if r.returncode == 0 else f"No se pudo programar el recordatorio: {r.stderr[:200]!r}")
    return r.returncode == 0


def cancel_reminder():
    if not FROZEN or os.name != "nt":
        return
    import subprocess
    subprocess.run(["schtasks", "/Delete", "/TN", REMINDER_TASK, "/F"], capture_output=True, creationflags=0x08000000)


def export_rows(people):
    """Filas para exportar: @, nombre, verificado, desde, etiqueta, fijado, enlace e ID."""
    labels = load_labels()
    en = ui_lang() == "en"
    builtin_en = {"close": "Close friends", "family": "Family", "partner": "Partner"}
    cats = {c["id"]: (builtin_en.get(c["id"], c["name"]) if en and c.get("builtin") else c["name"])
            for c in labels.get("categories", [])}
    yes = "Yes" if en else "Sí"
    rows = []
    for p in people:
        key = f"id:{p['id']}" if p.get("id") else f"u:{p['u'].lower()}"
        rows.append(["@" + p["u"], p.get("name") or "", yes if p.get("v") else "",
                     datetime.fromtimestamp(p["t"]).strftime("%Y-%m-%d") if p.get("t") else "",
                     cats.get(labels.get("tags", {}).get(key), ""), yes if key in labels.get("pins", []) else "",
                     p.get("href") or f"https://www.instagram.com/{p['u']}", p.get("id") or ""])
    return rows


EXPORT_HEAD = ["Usuario", "Nombre", "Verificado", "Desde", "Etiqueta", "Fijado", "Enlace", "ID"]
EXPORT_HEAD_EN = ["Username", "Name", "Verified", "Since", "Tag", "Pinned", "Link", "ID"]


def export_people(people, path, fmt, title):
    rows = export_rows(people)
    if fmt == "csv":   # ; y BOM: Excel en español lo abre bien con tildes y columnas
        import csv
        with open(path, "w", encoding="utf-8-sig", newline="") as fh:
            w = csv.writer(fh, delimiter="," if ui_lang() == "en" else ";")   # Excel en inglés separa con comas
            w.writerow(EXPORT_HEAD_EN if ui_lang() == "en" else EXPORT_HEAD)
            w.writerows(rows)
        return
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
    wb = Workbook()
    ws = wb.active
    ws.title = title[:31]
    ws.append(EXPORT_HEAD_EN if ui_lang() == "en" else EXPORT_HEAD)
    for r in rows:
        ws.append(r)
    for c in ws[1]:
        c.font = Font(bold=True, color="FFFFFF")
        c.fill = PatternFill("solid", fgColor="2C2C31")
    for col, width in zip("ABCDEFGH", (24, 28, 11, 12, 18, 8, 40, 16)):
        ws.column_dimensions[col].width = width
    for i in range(2, len(rows) + 2):   # enlace clicable
        cell = ws[f"G{i}"]
        cell.hyperlink = cell.value
        cell.font = Font(color="4A9EFF", underline="single")
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    wb.save(path)


def _ver(v):
    """'1.10.2' -> (1, 10, 2) para comparar versiones."""
    return tuple(int(x) if x.isdigit() else 0 for x in (re.findall(r"\d+", str(v)) + ["0", "0", "0"])[:3])


def migrate_legacy_data():
    """Primera vez con la carpeta nueva: copia los datos de la carpeta antigua ("datos" junto a la app).
    Se copia (no se mueve): la carpeta antigua queda como respaldo. Solo si la nueva aun no tiene tracks."""
    if os.path.isdir(DATA_DIR) and any(SNAP_RE.match(f) for f in os.listdir(DATA_DIR)):
        return None
    for old in LEGACY_DATA_DIRS:
        if os.path.abspath(old) == os.path.abspath(DATA_DIR) or not os.path.isdir(old):
            continue
        if not any(SNAP_RE.match(f) for f in os.listdir(old)):
            continue
        os.makedirs(DATA_DIR, exist_ok=True)
        skip = shutil.ignore_patterns("LOCK", "lockfile", "*.lock", "Cache", "Code Cache", "GPUCache", "Crashpad")
        for name in os.listdir(old):
            src, dst = os.path.join(old, name), os.path.join(DATA_DIR, name)
            try:
                if os.path.isdir(src):
                    shutil.copytree(src, dst, dirs_exist_ok=True, ignore=skip)
                elif not os.path.exists(dst):
                    shutil.copy2(src, dst)
            except (OSError, shutil.Error) as e:  # un archivo bloqueado de la sesion no debe parar la migracion
                log(f"Migración: no se pudo copiar {name}: {e}")
        log(f"Datos copiados desde {old} a {DATA_DIR} (la carpeta antigua se conserva como respaldo)")
        return old
    return None


def clear_ui_cache():
    """El visor guarda copias de las paginas. Como la interfaz se sirve siempre desde la misma direccion,
    sin esto podria mostrar una version vieja de la app. Se borra cuando cambian los archivos de la
    interfaz (huella de ui/), aunque no cambie el numero de version, y siempre en la version de desarrollo.
    La sesion (cookies) se conserva."""
    import hashlib
    h = hashlib.sha1(APP_VERSION.encode())
    ui_dir = os.path.join(RES_DIR, "ui")
    for root, _dirs, files in sorted(os.walk(ui_dir)):
        for name in sorted(files):
            try:
                with open(os.path.join(root, name), "rb") as fh:
                    h.update(name.encode() + fh.read())
            except OSError:
                pass
    stamp = h.hexdigest()[:16]
    cfg = load_config()
    if FROZEN and cfg.get("uiStamp") == stamp:
        return
    profile = os.path.join(DATA_DIR, "sesion", "EBWebView", "Default")
    for name in ("Cache", "Code Cache"):
        shutil.rmtree(os.path.join(profile, name), ignore_errors=True)
    save_config(lastVersion=APP_VERSION, uiStamp=stamp)


def main():
    if "--recordatorio" in sys.argv:   # lo abre el aviso programado de Windows
        import ctypes
        if already_running():
            return
        ok = ctypes.windll.user32.MessageBoxW(
            None, _l("Ya terminó la espera: puedes volver a hacer track.\n\n¿Abrir FollowLog ahora?",
               "The wait is over: you can track again.\n\nOpen FollowLog now?"),
            "FollowLog", 0x04 | 0x40 | 0x40000)   # Si/No, informacion, siempre encima
        if ok != 6:    # 6 = Si
            return
    if already_running():
        import ctypes
        ctypes.windll.user32.MessageBoxW(None, _l("FollowLog ya está abierto.\nBúscalo en la barra de tareas.",
                                            "FollowLog is already open.\nLook for it in the taskbar."),
                                         "FollowLog", 0x40)
        return
    migrate_legacy_data()
    clear_ui_cache()
    record_open()
    api = Api()
    # tamaño fijo (el que eligio el usuario): no se puede redimensionar, maximizar ni poner a pantalla completa.
    # En pantallas pequeñas la interfaz mide el espacio libre y la encoge en proporcion (Api.fit_window);
    # el factor se recuerda para abrirla ya a ese tamaño la proxima vez.
    try:
        fit = max(0.45, min(1.0, float(load_config().get("fit") or 1)))
    except (TypeError, ValueError):
        fit = 1.0
    width, height = round(WINDOW_SIZE[0] * fit), round(WINDOW_SIZE[1] * fit)
    x = y = None
    try:  # centrada en el area util del monitor principal (sin contar la barra de tareas)
        import ctypes
        from ctypes import wintypes
        area = wintypes.RECT()
        ctypes.windll.user32.SystemParametersInfoW(0x0030, 0, ctypes.byref(area), 0)  # SPI_GETWORKAREA
        x = max(0, area.left + (area.right - area.left - width) // 2)
        y = max(0, area.top + (area.bottom - area.top - height) // 2)
    except Exception:  # noqa: BLE001
        pass
    window = webview.create_window("FollowLog", UI_FILE, js_api=api, width=width, height=height,
                                   x=x, y=y, resizable=False, maximized=False, fullscreen=False,
                                   background_color="#141416")
    api._window = window

    def close_all():
        api._window = None
        ig = api._ig.win
        if ig is not None and not api._ig.closed:
            ig.destroy()
    window.events.closed += close_all
    webview.start(bind, (window, api), private_mode=False,
                  storage_path=os.path.join(DATA_DIR, "sesion"), debug="--debug" in sys.argv)
    finish_pending_removal()   # borrados que necesitan la app cerrada (sesion) y la desinstalacion


if __name__ == "__main__":
    main()
