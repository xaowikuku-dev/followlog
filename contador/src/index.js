/**
 * Contador online de FollowLog.
 *
 *   POST /track     {"id": "<uuid anonimo>", "v": "1.1.2", "n": 1, "people": 471}  -> contadores
 *   GET  /count                                                                    -> contadores
 *
 *   contadores = {"total": tracks hechos, "people": cuentas trackeadas (suma de lo leido en cada track)}
 *
 * Solo se guardan numeros. Por dia (para frenar trampas): el id anonimo (numero al azar creado por la app,
 * nada de la cuenta) y una huella de la IP mezclada con una sal que cambia cada dia (no se puede volver a la IP).
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function cfg(env) {
  return {
    tzOffset: Number(env.TZ_OFFSET_HOURS ?? -5),   // dia de Peru (UTC-5)
    maxPerId: Number(env.MAX_PER_ID ?? 3),
    maxPerIp: Number(env.MAX_PER_IP ?? 10),
    keepDays: Number(env.KEEP_DAYS ?? 7),
    maxPeople: Number(env.MAX_PEOPLE_PER_TRACK ?? 3000),
    salt: env.IP_SALT || "igtracker",
  };
}

function dayOf(c, offsetDays = 0) {
  const t = Date.now() + c.tzOffset * 3600e3 + offsetDays * 86400e3;
  return new Date(t).toISOString().slice(0, 10);
}

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

async function ipHashOf(request, c) {
  const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
  return (await sha256(`${c.salt}|${dayOf(c)}|${ip}`)).slice(0, 32);
}

async function counters(env) {
  const rows = await env.DB.prepare("SELECT k, n FROM totals").all();
  const t = Object.fromEntries((rows.results || []).map((r) => [r.k, r.n]));
  return { total: t.tracks || 0, people: t.people || 0 };
}

async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

async function track(request, env) {
  const c = cfg(env);
  const body = await readBody(request);
  const id = String(body?.id || "").toLowerCase();
  if (!UUID_RE.test(id)) return json({ error: "bad id" }, 400);
  const wanted = Math.max(1, Math.min(c.maxPerId, Math.floor(Number(body?.n) || 1)));  // tracks pendientes
  const peopleSent = Math.max(0, Math.floor(Number(body?.people) || 0));

  const day = dayOf(c);
  const ipHash = await ipHashOf(request, c);
  const idRow = await env.DB.prepare("SELECT n FROM ids WHERE day = ? AND uid = ?").bind(day, id).first();
  const ipRow = await env.DB.prepare("SELECT n FROM ips WHERE day = ? AND ip = ?").bind(day, ipHash).first();
  const add = Math.min(wanted, c.maxPerId - (idRow?.n || 0), c.maxPerIp - (ipRow?.n || 0));

  if (add > 0) {
    // personas trackeadas: solo de los tracks que cuentan, y con un tope por track
    const people = Math.min(Math.round(peopleSent * add / wanted), add * c.maxPeople);
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO totals (k, n) VALUES ('tracks', ?) ON CONFLICT(k) DO UPDATE SET n = n + excluded.n"
      ).bind(add),
      env.DB.prepare(
        "INSERT INTO totals (k, n) VALUES ('people', ?) ON CONFLICT(k) DO UPDATE SET n = n + excluded.n"
      ).bind(people),
      env.DB.prepare(
        "INSERT INTO ids (day, uid, n) VALUES (?, ?, ?) ON CONFLICT(day, uid) DO UPDATE SET n = n + excluded.n"
      ).bind(day, id, add),
      env.DB.prepare(
        "INSERT INTO ips (day, ip, n) VALUES (?, ?, ?) ON CONFLICT(day, ip) DO UPDATE SET n = n + excluded.n"
      ).bind(day, ipHash, add),
    ]);
  }
  return json({ ...(await counters(env)), added: Math.max(0, add) });
}

async function cleanup(env) {
  const c = cfg(env);
  const limit = dayOf(c, -c.keepDays);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM ids WHERE day < ?").bind(limit),
    env.DB.prepare("DELETE FROM ips WHERE day < ?").bind(limit),
  ]);
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    try {
      if (pathname === "/track" && request.method === "POST") return await track(request, env);
      if (pathname === "/count" && request.method === "GET") return json(await counters(env));
      if (pathname === "/") return json({ ok: true, service: "followlog-contador" });
      return json({ error: "not found" }, 404);
    } catch (e) {
      return json({ error: "server" }, 500);
    }
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(cleanup(env));
  },
};
