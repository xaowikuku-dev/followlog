/**
 * Contador online de IG Tracker: "Personas que abrieron la App hoy".
 *
 *   POST /ping   {"id": "<uuid anonimo de la instalacion>", "v": "1.0.0"}  -> {"count": N, "day": "2026-12-11"}
 *   GET  /count                                                         -> {"count": N, "day": "2026-12-11"}
 *
 * Solo se guarda, por dia: el id anonimo (un numero al azar creado por la app, sin nada de la cuenta)
 * y una huella de la IP mezclada con una sal que cambia cada dia (no se puede volver a la IP).
 * Cada persona cuenta una vez al dia; una misma IP solo puede sumar MAX_PER_IP personas al dia.
 * Lo de hace mas de KEEP_DAYS dias se borra solo.
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function cfg(env) {
  return {
    tzOffset: Number(env.TZ_OFFSET_HOURS ?? -5),   // dia de Peru (UTC-5)
    maxPerIp: Number(env.MAX_PER_IP ?? 5),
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

async function countDay(env, day) {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM opens WHERE day = ?").bind(day).first();
  return row ? row.n : 0;
}

async function ping(request, env) {
  const c = cfg(env);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "bad json" }, 400);
  }
  const id = String(body?.id || "").toLowerCase();
  if (!UUID_RE.test(id)) return json({ error: "bad id" }, 400);

  const day = dayOf(c);
  const ip = request.headers.get("cf-connecting-ip") || "0.0.0.0";
  const ipHash = (await sha256(`${c.salt}|${day}|${ip}`)).slice(0, 32);

  const seen = await env.DB.prepare("SELECT 1 FROM opens WHERE day = ? AND uid = ?").bind(day, id).first();
  if (!seen) {
    const ipRow = await env.DB.prepare("SELECT n FROM ips WHERE day = ? AND ip = ?").bind(day, ipHash).first();
    if (!ipRow || ipRow.n < c.maxPerIp) {
      await env.DB.batch([
        env.DB.prepare("INSERT OR IGNORE INTO opens (day, uid) VALUES (?, ?)").bind(day, id),
        env.DB.prepare(
          "INSERT INTO ips (day, ip, n) VALUES (?, ?, 1) ON CONFLICT(day, ip) DO UPDATE SET n = n + 1"
        ).bind(day, ipHash),
      ]);
    }
  }
  return json({ count: await countDay(env, day), day });
}

async function cleanup(env) {
  const c = cfg(env);
  const limit = dayOf(c, -c.keepDays);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM opens WHERE day < ?").bind(limit),
    env.DB.prepare("DELETE FROM ips WHERE day < ?").bind(limit),
  ]);
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    try {
      if (pathname === "/ping" && request.method === "POST") return await ping(request, env);
      if (pathname === "/count" && request.method === "GET") {
        const day = dayOf(cfg(env));
        return json({ count: await countDay(env, day), day });
      }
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
