/**
 * Contador online de IG Tracker: "Trackeos totales en la App".
 *
 *   POST /track  {"id": "<uuid anonimo de la instalacion>", "v": "1.0.0", "n": 1}  -> {"total": N}
 *   GET  /count                                                                 -> {"total": N}
 *
 * Suma los tracks que hace todo el mundo con la app. Solo se guarda el total y, por dia (para frenar
 * trampas): el id anonimo (numero al azar creado por la app, nada de la cuenta) y una huella de la IP
 * mezclada con una sal que cambia cada dia (no se puede volver a la IP). Limites: MAX_PER_ID tracks por
 * instalacion y dia, MAX_PER_IP por IP y dia. Lo diario de hace mas de KEEP_DAYS dias se borra solo.
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function cfg(env) {
  return {
    tzOffset: Number(env.TZ_OFFSET_HOURS ?? -5),   // dia de Peru (UTC-5)
    maxPerId: Number(env.MAX_PER_ID ?? 3),
    maxPerIp: Number(env.MAX_PER_IP ?? 10),
    keepDays: Number(env.KEEP_DAYS ?? 7),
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

async function total(env) {
  const row = await env.DB.prepare("SELECT n FROM totals WHERE k = 'tracks'").first();
  return row ? row.n : 0;
}

async function track(request, env) {
  const c = cfg(env);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad json" }, 400);
  }
  const id = String(body?.id || "").toLowerCase();
  if (!UUID_RE.test(id)) return json({ error: "bad id" }, 400);
  const wanted = Math.max(1, Math.min(c.maxPerId, Math.floor(Number(body?.n) || 1)));  // tracks pendientes que envia de golpe

  const day = dayOf(c);
  const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
  const ipHash = (await sha256(`${c.salt}|${day}|${ip}`)).slice(0, 32);

  const idRow = await env.DB.prepare("SELECT n FROM ids WHERE day = ? AND uid = ?").bind(day, id).first();
  const ipRow = await env.DB.prepare("SELECT n FROM ips WHERE day = ? AND ip = ?").bind(day, ipHash).first();
  const add = Math.min(wanted, c.maxPerId - (idRow?.n || 0), c.maxPerIp - (ipRow?.n || 0));

  if (add > 0) {
    await env.DB.batch([
      env.DB.prepare(
        "INSERT INTO totals (k, n) VALUES ('tracks', ?) ON CONFLICT(k) DO UPDATE SET n = n + excluded.n"
      ).bind(add),
      env.DB.prepare(
        "INSERT INTO ids (day, uid, n) VALUES (?, ?, ?) ON CONFLICT(day, uid) DO UPDATE SET n = n + excluded.n"
      ).bind(day, id, add),
      env.DB.prepare(
        "INSERT INTO ips (day, ip, n) VALUES (?, ?, ?) ON CONFLICT(day, ip) DO UPDATE SET n = n + excluded.n"
      ).bind(day, ipHash, add),
    ]);
  }
  return json({ total: await total(env), added: Math.max(0, add) });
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
      if (pathname === "/count" && request.method === "GET") return json({ total: await total(env) });
      if (pathname === "/") return json({ ok: true, service: "ig-tracker-contador" });
      return json({ error: "not found" }, 404);
    } catch (e) {
      return json({ error: "server" }, 500);
    }
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(cleanup(env));
  },
};
