const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type, x-admin-secret" }
});
const now = () => Math.floor(Date.now() / 1000);
const enc = new TextEncoder();
const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));
async function sha256(text) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text)))].map(x => x.toString(16).padStart(2, "0")).join(""); }
async function sign(payload, secret) {
  const body = b64url(enc.encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(body));
  return body + "." + b64url(sig);
}
async function verify(token, secret) {
  if (typeof token !== "string" || token.length > 2048) return null;
  const parts = token.split("."); if (parts.length !== 2) return null;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("HMAC", key, fromB64url(parts[1]), enc.encode(parts[0]));
  if (!ok) return null;
  try { return JSON.parse(new TextDecoder().decode(fromB64url(parts[0]))); } catch { return null; }
}
function randomKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  const raw = [...bytes].map(x => x.toString(16).padStart(2, "0")).join("").toUpperCase();
  return "EVO-" + raw.match(/.{1,6}/g).join("-");
}
export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type, x-admin-secret" } });
    if (request.method !== "POST") return json({ ok: false, error: "METHOD_NOT_ALLOWED" }, 405);
    const url = new URL(request.url);
    let body; try { body = await request.json(); } catch { return json({ ok: false, error: "BAD_JSON" }, 400); }

    if (url.pathname === "/api/admin/keys") {
      if (!env.ADMIN_API_SECRET || request.headers.get("x-admin-secret") !== env.ADMIN_API_SECRET) return json({ ok: false, error: "UNAUTHORIZED" }, 401);
      const days = Number(body.days);
      if (!Number.isInteger(days) || days < 1 || days > 3650) return json({ ok: false, error: "INVALID_DURATION" }, 400);
      const key = randomKey(), id = crypto.randomUUID(), created = now(), hash = await sha256(key);
      await env.DB.prepare("INSERT INTO licenses (id,key_hash,duration_days,created_at) VALUES (?,?,?,?)").bind(id, hash, days, created).run();
      return json({ ok: true, key, days });
    }

    if (url.pathname === "/api/admin/revoke") {
      if (!env.ADMIN_API_SECRET || request.headers.get("x-admin-secret") !== env.ADMIN_API_SECRET) return json({ ok: false, error: "UNAUTHORIZED" }, 401);
      const keyText = String(body.key || "").trim().toUpperCase();
      if (!keyText) return json({ ok: false, error: "INVALID_KEY" }, 400);
      const hash = await sha256(keyText);
      const result = await env.DB.prepare("UPDATE licenses SET revoked_at=? WHERE key_hash=? AND revoked_at IS NULL").bind(now(), hash).run();
      return result.meta?.changes === 1 ? json({ ok: true }) : json({ ok: false, error: "NOT_FOUND_OR_ALREADY_REVOKED" }, 404);
    }

    if (url.pathname === "/api/activate") {
      const keyText = String(body.key || "").trim().toUpperCase();
      const deviceId = String(body.deviceId || "");
      if (!/^EVO-(?:[A-F0-9]{6}-){5}[A-F0-9]{6}$/.test(keyText) || !/^[a-f0-9-]{32,64}$/i.test(deviceId)) return json({ ok: false, error: "INVALID_KEY" }, 400);
      const hash = await sha256(keyText), t = now();
      const result = await env.DB.prepare("UPDATE licenses SET used_at=?, device_id=?, expires_at=? + duration_days * 86400 WHERE key_hash=? AND used_at IS NULL AND revoked_at IS NULL").bind(t, deviceId, t, hash).run();
      // Conditional UPDATE makes the key single-use; expiry is calculated atomically in the same statement.
      if (!result.meta || result.meta.changes !== 1) {
        const row = await env.DB.prepare("SELECT id, used_at, revoked_at FROM licenses WHERE key_hash=?").bind(hash).first();
        return json({ ok: false, error: row?.used_at ? "ALREADY_USED" : "INVALID_KEY" }, 403);
      }
      const row = await env.DB.prepare("SELECT id,duration_days FROM licenses WHERE key_hash=?").bind(hash).first();
      const expiresAt = t + row.duration_days * 86400;
      const token = await sign({ lid: row.id, deviceId, exp: expiresAt }, env.SIGNING_SECRET);
      return json({ ok: true, token, expiresAt, serverNow: t });
    }

    if (url.pathname === "/api/status") {
      const claims = await verify(String(body.token || ""), env.SIGNING_SECRET);
      const deviceId = String(body.deviceId || "");
      if (!claims || claims.deviceId !== deviceId) return json({ ok: false, error: "INVALID_SESSION" }, 401);
      const row = await env.DB.prepare("SELECT expires_at,device_id,revoked_at FROM licenses WHERE id=?").bind(claims.lid).first();
      const t = now();
      if (!row || row.revoked_at || row.device_id !== deviceId || row.expires_at <= t || claims.exp !== row.expires_at) return json({ ok: false, error: "EXPIRED_OR_REVOKED", serverNow: t }, 403);
      return json({ ok: true, serverNow: t, expiresAt: row.expires_at });
    }

    return json({ ok: false, error: "NOT_FOUND" }, 404);
  }
};
