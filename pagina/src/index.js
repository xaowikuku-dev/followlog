/**
 * Pagina de descarga de FollowLog (Cloudflare Worker).
 *
 *   GET /           -> la pagina
 *   GET /api/info   -> {version, downloadUrl, releases: [{version, date, notes}], total, people}
 *   GET /descargar  -> redirige al instalador de la ultima version
 *
 * Las versiones se leen de GitHub (con cache de 10 min) y los contadores de la misma base de datos D1
 * que usa el contador de la app (solo lectura).
 */
const REPO = "xaowikuku-dev/followlog";
const DOWNLOAD = `https://github.com/${REPO}/releases/latest/download/FollowLog-Setup.exe`;
const DOWNLOAD_ZIP = `https://github.com/${REPO}/releases/latest/download/FollowLog-Portable.zip`;
const CACHE_SECONDS = 600;
// Interruptor: false = la pagina no ofrece la descarga ni enlaza a GitHub (el boton queda gris "Descarga disponible pronto"
// y /descargar vuelve a la pagina). Para reactivarlo: true y volver a desplegar.
const DESCARGAS_ACTIVAS = true;

// Copia del historial de versiones (sacada de GitHub el 12 dic 2026). Se muestra cuando GitHub rechaza la consulta
// (desde Cloudflare, sin token, a menudo supera el limite de 60 por hora). Al publicar una version nueva, actualizarla.
const FALLBACK_RELEASES = [
{
 "version": "1.1.9",
 "date": "2026-12-25T06:00:00Z",
 "notes": [
  "Nuevo: color de acento suave en Ajustes (gris, azul niebla, lila o menta) para botones, pestañas y gráfico.",
  "Nuevo: puedes tener hasta 3 personas en la lista de Seguimiento (cada track lee solo a la que elijas).",
  "Nuevo: pantallas vacías con la lupa del logo y expresiones; sección «Otros proyectos» en Ajustes con FreePresence.",
  "Mejorado: avisos más claros cuando Instagram no deja leer un perfil, y descarga también en ZIP portable."
 ]
},
{
 "version": "1.1.8",
 "date": "2026-12-13T01:30:46Z",
 "notes": [
  "Nuevo: en Relaciones → «No te siguen de vuelta», botón «Dejar de seguir…» para dejar de seguir en lote. Eliges con casillas (o «Seleccionar todos»), las cuentas verificadas quedan fuera salvo que las incluyas, y tus fijados y etiquetados no se marcan solos.",
  "Va despacio para cuidar tu cuenta: tandas de 10–15 con descansos, como máximo 100 cada 24 horas, con progreso y botón para detener. Si alguien ahora te sigue, se salta.",
  "Arreglado: en el tutorial, la etiqueta de simulación ya no tapa los botones de arriba.",
  "Texto de Apoyar más corto."
 ]
},
 {
  "version": "1.1.7",
  "date": "2026-12-12T18:01:03Z",
  "notes": [
   "Arreglado: el botón «Donar con Mercado Pago» ahora abre la página de donación"
  ]
 },
 {
  "version": "1.1.6",
  "date": "2026-12-12T17:56:12Z",
  "notes": [
   "Nuevo: ahora puedes apoyar FollowLog con una donación por Mercado Pago (Yape o tarjeta)"
  ]
 },
 {
  "version": "1.1.5",
  "date": "2026-12-12T03:44:05Z",
  "notes": [
   "Nuevo: el tutorial incluye un paso sobre la pestaña Seguimiento"
  ]
 },
 {
  "version": "1.1.4",
  "date": "2026-12-12T03:31:31Z",
  "notes": [
   "Nuevo: modo captura para grabar o hacer capturas sin mostrar fotos, nombres ni @ (Ctrl + Shift + H)"
  ]
 },
 {
  "version": "1.1.3",
  "date": "2026-12-11T21:32:50Z",
  "notes": [
   "Nuevo: exportar tus listas a Excel o CSV",
   "Nuevo: guía paso a paso con capturas para pedir el .zip a Instagram",
   "Nuevo: aviso opcional de Windows cuando puedas volver a hacer track (tú decides si lo activas)",
   "Nuevo: idioma inglés en Ajustes"
  ]
 },
 {
  "version": "1.1.2",
  "date": "2026-12-11T20:43:50Z",
  "notes": [
   "Nuevo: contador de Cuentas trackeadas junto a Trackeos usados"
  ]
 },
 {
  "version": "1.1.1",
  "date": "2026-12-11T20:28:45Z",
  "notes": [
   "Nuevo: pestaña Seguimiento para trackear a una persona con su @",
   "Ves sus seguidores, a quién sigue y sus cambios de foto de perfil",
   "Al pulsar Track eliges qué trackear",
   "Más seguro: máximo 1.500 personas por track, las listas grandes se leen por partes y la espera va de 1 a 5 días"
  ]
 },
 {
  "version": "1.1.0",
  "date": "2026-12-11T20:29:03Z",
  "notes": [
   "Nuevo nombre: IG Tracker ahora es FollowLog",
   "Nuevo logo"
  ]
 },
 {
  "version": "1.0.4",
  "date": "2026-12-11T18:19:59Z",
  "notes": [
   "Nuevo: el track va más rápido o más despacio según tus seguidores y seguidos",
   "Nuevo: antes de empezar te dice cuánto tardará, aproximadamente"
  ]
 },
 {
  "version": "1.0.3",
  "date": "2026-12-11T18:07:01Z",
  "notes": [
   "Nuevo: historial de actualizaciones con sus fechas en «Estás al día»"
  ]
 },
 {
  "version": "1.0.2",
  "date": "2026-12-11T17:59:33Z",
  "notes": [
   "Arreglado: el botón Actualizar no instalaba la versión nueva",
   "Arreglado: Desinstalar desde Ajustes ahora espera a que la app se cierre"
  ]
 },
 {
  "version": "1.0.1",
  "date": "2026-12-11T17:47:22Z",
  "notes": [
   "Prueba del sistema de actualizaciones",
   "La interfaz se refresca sola al actualizar"
  ]
 },
 {
  "version": "1.0.0",
  "date": "2026-12-11T17:46:25Z",
  "notes": [
   "Primera versión pública",
   "Track automático y por zip, relaciones, cambios, fijados y etiquetas",
   "Contador online: Trackeos totales en la App"
  ]
 }
];

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}

function notesOf(body) {
  const notes = String(body || "").split(/\r?\n/).map((l) => l.trim())
    .filter((l) => l.startsWith("- ") || l.startsWith("* ")).map((l) => l.slice(2).trim());
  return notes.length ? notes.slice(0, 8) : ["Mejoras y correcciones"];
}

function ver(v) {
  return (String(v).match(/\d+/g) || []).slice(0, 3).map(Number).concat([0, 0, 0]).slice(0, 3);
}

async function releases(ctx) {
  const cache = caches.default;
  const key = new Request("https://followlog.cache/releases");
  const hit = await cache.match(key);
  if (hit) return hit.json();
  let r;
  try {
    r = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, {
      headers: { "accept": "application/vnd.github+json", "user-agent": "FollowLog-pagina" },
    });
  } catch {
    return FALLBACK_RELEASES;
  }
  if (!r.ok) return FALLBACK_RELEASES;   // GitHub rechazo la consulta: se usa la copia guardada
  const list = (await r.json())
    .filter((x) => !x.draft && !x.prerelease)
    .map((x) => ({ version: String(x.tag_name || "").replace(/^v/i, ""), date: x.published_at || x.created_at, notes: notesOf(x.body) }))
    .sort((a, b) => { const [x, y] = [ver(a.version), ver(b.version)]; return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]; });
  ctx.waitUntil(cache.put(key, new Response(JSON.stringify(list), {
    headers: { "content-type": "application/json", "cache-control": `max-age=${CACHE_SECONDS}` },
  })));
  return list;
}

async function counters(env) {
  try {
    const rows = await env.DB.prepare("SELECT k, n FROM totals").all();
    const t = Object.fromEntries((rows.results || []).map((r) => [r.k, r.n]));
    return { total: t.tracks || 0, people: t.people || 0 };
  } catch {
    return { total: null, people: null };
  }
}

/* Video de presentacion: archivo estatico, con soporte de "Range" (adelantar el video y Safari/iPhone). */
async function video(request, env) {
  const url = new URL(request.url);
  const res = await env.ASSETS.fetch(new Request(url.toString(), { method: "GET" }));
  if (!res.ok) return res;
  const type = res.headers.get("content-type") || "application/octet-stream";
  const base = { "content-type": type, "accept-ranges": "bytes", "cache-control": "public, max-age=86400" };
  const range = request.headers.get("range");
  if (!range) {
    return new Response(request.method === "HEAD" ? null : res.body, { headers: base });
  }
  const buf = await res.arrayBuffer();
  const size = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  let start = m && m[1] !== "" ? parseInt(m[1], 10) : NaN;
  let end = m && m[2] !== "" ? parseInt(m[2], 10) : NaN;
  if (isNaN(start)) { start = size - (isNaN(end) ? size : end); end = size - 1; }
  if (isNaN(end) || end >= size) end = size - 1;
  if (start < 0 || start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
  return new Response(request.method === "HEAD" ? null : buf.slice(start, end + 1), {
    status: 206, headers: { ...base, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) },
  });
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith("/video/") && env.ASSETS) return video(request, env);
    if (pathname === "/descargar") return Response.redirect(DESCARGAS_ACTIVAS ? DOWNLOAD : new URL("/", request.url).toString(), 302);
    if (pathname === "/api/info") {
      const [list, cnt] = await Promise.all([releases(ctx).catch(() => FALLBACK_RELEASES), counters(env)]);
      return json({ version: list[0]?.version || null, downloadUrl: DESCARGAS_ACTIVAS ? DOWNLOAD : null, releases: list, ...cnt });
    }
    if (pathname === "/" || pathname === "/index.html") {
      return new Response(PAGE, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "max-age=300" } });
    }
    return new Response("No encontrado", { status: 404 });
  },
};

const LUPA = `<svg viewBox="100 100 350 350" aria-hidden="true"><g transform="translate(16 16)" fill="currentColor">
  <circle cx="222" cy="222" r="112" fill="none" stroke="currentColor" stroke-width="34"/>
  <path d="M305 305L392 392" stroke="currentColor" stroke-width="46" stroke-linecap="round"/>
  <circle cx="222" cy="186" r="36"/><path d="M152 292C152 244 186 230 222 230C258 230 292 244 292 292Z"/></g></svg>`;

const PAGE = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>FollowLog · Descargar</title>
<meta name="description" content="FollowLog: el registro de tus seguidores de Instagram. Gratis, de código abierto y con tus datos en tu PC.">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'><rect x='20' y='20' width='472' height='472' rx='118' fill='#232327'/><g color='#e8e8ea'>${LUPA.replace('<svg viewBox="100 100 350 350" aria-hidden="true">', "<svg x='80' y='80' width='352' height='352' viewBox='100 100 350 350'>")}</g></svg>`)}">
<style>
  :root{--bg:#141416;--panel:#1b1b1e;--panel2:#222226;--line:#2d2d32;--line2:#3a3a40;--txt:#ececef;--mut:#8c8c95;--main:#a1a1aa;--main-hi:#e4e4e7;--ok:#6fcf97;--info:#9db4cf}
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:var(--bg);color:var(--txt);font:15px/1.5 "Segoe UI",system-ui,-apple-system,sans-serif;min-height:100vh}
  a{color:inherit}
  .wrap{max-width:860px;margin:0 auto;padding:28px 22px 60px}
  header{display:flex;align-items:center;gap:10px;font-weight:700;font-size:16px}
  .lg{width:30px;height:30px;border-radius:8px;border:2px solid var(--main);display:grid;place-items:center;color:var(--main)}
  .lg svg{width:18px;height:18px}
  header .gh{margin-left:auto;font-weight:600;font-size:13px;color:var(--mut);text-decoration:none;padding:7px 13px;border:1px solid var(--line2);border-radius:10px}
  header .gh:hover{color:var(--txt);border-color:var(--main)}
  .hero{text-align:center;padding:54px 0 26px;animation:pop .5s}
  .big{width:112px;height:112px;margin:0 auto;border-radius:28px;background:linear-gradient(#2c2c31,#1c1c20);display:grid;place-items:center;color:#e8e8ea;box-shadow:0 18px 50px rgba(0,0,0,.5)}
  .big svg{width:70px;height:70px}
  h1{font-size:40px;letter-spacing:-.5px;margin-top:22px}
  .tag{color:var(--mut);font-size:17px;margin-top:6px}
  .btn{display:inline-flex;align-items:center;gap:10px;margin-top:28px;padding:15px 30px;border-radius:14px;background:var(--main-hi);color:#141416;font-weight:700;font-size:16px;text-decoration:none;transition:transform .15s, box-shadow .2s}
  .btn:hover{transform:translateY(-2px);box-shadow:0 10px 30px rgba(228,228,231,.15)}
  .btn svg{width:18px;height:18px}
  .btns{display:flex;flex-wrap:wrap;justify-content:center;gap:14px}
  .btn.alt{background:var(--panel2);color:var(--main-hi);border:1px solid var(--line2)}
  .btn.off,.btn.off:hover{background:var(--panel2);color:var(--mut);border:1px solid var(--line2);cursor:not-allowed;transform:none;box-shadow:none}
  header .gh.off,header .gh.off:hover{color:var(--mut);border-color:var(--line);opacity:.55;cursor:not-allowed}
  .meta{margin-top:12px;color:var(--mut);font-size:13px}
  .stats{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:34px}
  /* video de presentacion (archivo en pagina/public/video, servido como recurso estatico del Worker) */
  .vid{margin-top:8px;padding:10px;border-radius:20px;overflow:hidden;animation:pop .6s backwards .15s;box-shadow:0 18px 50px rgba(0,0,0,.45)}
  .vid video{display:block;width:100%;aspect-ratio:16/9;border-radius:12px;background:#0e0e10}
  .card{background:var(--panel);border:1px solid var(--line);border-radius:16px}
  .stat{padding:18px 22px;animation:pop .5s backwards}
  .stat small{color:var(--mut);font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;display:flex;align-items:center;gap:8px}
  .stat b{display:block;font-size:30px;margin-top:4px;font-variant-numeric:tabular-nums}
  .dot{width:8px;height:8px;border-radius:50%;background:#3ddc84;animation:blink 1.6s ease-in-out infinite}
  h2{font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--mut);margin:34px 0 10px}
  .feats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
  .feat{padding:16px 18px;font-size:13.5px;color:var(--mut)} .feat b{display:block;color:var(--txt);font-size:14.5px;margin-bottom:3px}
  .hist{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;scroll-behavior:smooth;padding:2px 2px 12px;scrollbar-width:thin;scrollbar-color:var(--line2) transparent}
  .hist::-webkit-scrollbar{height:6px} .hist::-webkit-scrollbar-thumb{background:var(--line2);border-radius:6px}
  .hcard{flex:0 0 250px;scroll-snap-align:start;padding:14px 16px;background:var(--panel2);animation:pop .4s backwards}
  .hcard.cur{border-color:color-mix(in srgb, var(--ok) 55%, var(--line))}
  .hv{display:flex;align-items:center;gap:8px;font-weight:700;font-size:15px}
  .hb{font-size:10.5px;font-weight:600;padding:2px 8px;border-radius:20px;background:color-mix(in srgb, var(--ok) 16%, var(--panel));color:var(--ok)}
  .hd{font-size:12px;color:var(--mut);margin:2px 0 8px}
  .hcard ul{list-style:none;font-size:13px} .hcard li{padding:2px 0 2px 14px;position:relative}
  .hcard li::before{content:"";position:absolute;left:2px;top:10px;width:5px;height:5px;border-radius:50%;background:var(--main)}
  .note{padding:16px 18px;font-size:13.5px;color:var(--mut);line-height:1.6} .note b{color:var(--txt)}
  footer{margin-top:40px;text-align:center;color:var(--mut);font-size:12.5px;line-height:1.7}
  @keyframes pop{from{opacity:0;transform:translateY(8px) scale(.98)}}
  @keyframes blink{50%{opacity:.35}}
  @media (max-width:680px){h1{font-size:32px}.feats{grid-template-columns:1fr}.stats{grid-template-columns:1fr}}
  @media (prefers-reduced-motion:reduce){*{animation:none!important;scroll-behavior:auto!important}}
</style>
</head>
<body>
<div class="wrap">
  <header><span class="lg">${LUPA}</span>FollowLog${DESCARGAS_ACTIVAS ? `<a class="gh" href="https://github.com/${REPO}" target="_blank" rel="noopener">Código abierto en GitHub</a>` : `<span class="gh off" aria-disabled="true">Código abierto en GitHub</span>`}</header>

  <section class="hero">
    <div class="big">${LUPA}</div>
    <h1>FollowLog</h1>
    <p class="tag">El registro de tus seguidores de Instagram: quién te siguió, quién se fue y quién cambió de @.</p>
    ${DESCARGAS_ACTIVAS
      ? `<div class="btns"><a class="btn" id="dl" href="${DOWNLOAD}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>Descargar instalador para PC</a><a class="btn alt" id="dlzip" href="${DOWNLOAD_ZIP}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>Descargar ZIP para PC</a></div>`
      : `<span class="btn off" id="dl" aria-disabled="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>Descarga disponible pronto</span>`}
    <p class="meta" id="meta">Gratis · Windows 10 y 11 (64 bits) · Pronto en celular</p>
  </section>

  <div class="card vid"><video src="/video/followlog-presentacion.mp4" poster="/video/followlog-presentacion.jpg" controls playsinline preload="metadata"></video></div>

  <div class="stats">
    <div class="card stat"><small><span class="dot"></span>Trackeos usados</small><b id="sTotal">—</b></div>
    <div class="card stat" style="animation-delay:80ms"><small><span class="dot"></span>Cuentas trackeadas</small><b id="sPeople">—</b></div>
  </div>

  <h2>Qué trae</h2>
  <div class="feats">
    <div class="card feat"><b>Historial y gráficos</b>Compara cada track con el anterior y ve cómo cambia tu cuenta con el tiempo.</div>
    <div class="card feat"><b>Fotos y verificados</b>Tarjetas con foto, nombre, @ y check azul. Etiquetas como Círculo íntimo, Familia o Pareja.</div>
    <div class="card feat"><b>Sin contraseña con el .zip</b>Usa el .zip oficial de Instagram. Tus datos se quedan en tu PC.</div>
  </div>

  <h2>Historial de actualizaciones</h2>
  <div class="hist" id="hist"><div class="card hcard"><div class="hd">Cargando…</div></div></div>

  <h2>Al instalar</h2>
  <div class="card note">Windows puede mostrar <b>«Windows protegió su PC»</b> porque la app es nueva y no tiene una firma digital de pago. Pulsa <b>«Más información» → «Ejecutar de todas formas»</b>. Solo sale la primera vez. El código es abierto: cualquiera puede revisarlo en GitHub. No necesita permisos de administrador y se actualiza sola.</div>

  <footer>FollowLog es un proyecto personal e independiente, no afiliado a Instagram ni a Meta. Instagram es una marca de Meta.<br>
    ${DESCARGAS_ACTIVAS ? `<a href="https://github.com/${REPO}" target="_blank" rel="noopener">github.com/${REPO}</a>` : `<span>github.com/${REPO}</span>`}</footer>
</div>
<script>
const MONTHS = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = n => Number(n).toLocaleString('es-PE');
const fecha = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); };
function countUp(el, to){
  if(to === null || to === undefined) return;
  const t0 = performance.now(), dur = 900;
  const step = t => { const k = Math.min(1, (t - t0) / dur); el.textContent = num(Math.round(to * (1 - Math.pow(1 - k, 3)))); if(k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
const hist = document.getElementById('hist');
hist.addEventListener('wheel', e => { if(Math.abs(e.deltaY) > Math.abs(e.deltaX)){ e.preventDefault(); hist.scrollBy({left: e.deltaY > 0 ? 260 : -260}); } }, {passive: false});
fetch('/api/info').then(r => r.json()).then(d => {
  countUp(document.getElementById('sTotal'), d.total);
  countUp(document.getElementById('sPeople'), d.people);
  if(d.version) document.getElementById('meta').textContent = 'Versión ' + d.version + ' · Gratis · Windows 10 y 11 (64 bits) · Pronto en celular';
  const list = d.releases || [];
  hist.innerHTML = list.length ? list.map((v, i) => '<div class="card hcard' + (i === 0 ? ' cur' : '') + '" style="animation-delay:' + Math.min(i, 6) * 60 + 'ms">' +
      '<div class="hv">v' + esc(v.version) + (i === 0 ? '<span class="hb">Última</span>' : '') + '</div>' +
      '<div class="hd">' + esc(fecha(v.date)) + '</div><ul>' + v.notes.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul></div>').join('')
    : '<div class="card hcard"><div class="hd">No se pudo cargar el historial.</div></div>';
}).catch(() => { hist.innerHTML = '<div class="card hcard"><div class="hd">No se pudo cargar el historial.</div></div>'; });
</script>
</body>
</html>`;
