import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const ALLOWED_ORIGINS = new Set([
  "https://www.officialzainstore.my.id",
  "https://officialzainstore.my.id",
]);

const GENERIC_AUTH_ERROR = "Email/username atau kata sandi salah.";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_FAIL_MS = 450;

function corsFor(origin: string): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin)
      ? origin
      : "https://www.officialzainstore.my.id",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function jsonResp(status: number, body: Record<string, unknown>, origin: string): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsFor(origin), "Content-Type": "application/json; charset=utf-8" },
  });
}

function sbHeaders(key: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: key,
    "Content-Type": "application/json",
  };
  if (key.startsWith("eyJ")) {
    headers["Authorization"] = `Bearer ${key}`;
  }
  return headers;
}

async function fetchWithTimeout(url: string, init: RequestInit, ms = 10000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function hmacHex(secret: string, data: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

function getClientIp(req: Request): string {
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return cf.trim().slice(0, 64);
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim().slice(0, 64);
  return (req.headers.get("x-real-ip") || "unknown").trim().slice(0, 64);
}

serve(async (req) => {
  const origin = req.headers.get("Origin") || "";
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return jsonResp(403, { ok: false, error: "Origin tidak diizinkan." }, origin);
  }
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsFor(origin) });
  }
  if (req.method !== "POST") {
    return jsonResp(405, { ok: false, error: "Gunakan POST." }, origin);
  }

  const sbUrl = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
  const sbServiceKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  const sbAnonKey = (Deno.env.get("SUPABASE_ANON_KEY") || "").trim();
  if (!sbUrl || !sbServiceKey || !sbAnonKey) {
    return jsonResp(500, { ok: false, error: "Konfigurasi login server belum lengkap." }, origin);
  }

  const startedAt = Date.now();
  const failUniform = async (): Promise<Response> => {
    const wait = MIN_FAIL_MS - (Date.now() - startedAt);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    return jsonResp(401, { ok: false, error: GENERIC_AUTH_ERROR }, origin);
  };

  try {
    const body = await req.json().catch(() => null);
    const identifier = typeof body?.identifier === "string" ? body.identifier.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (identifier.length < 3 || identifier.length > 128 || password.length < 1 || password.length > 256) {
      return jsonResp(400, { ok: false, error: "Email/username dan kata sandi wajib diisi." }, origin);
    }

    const rlSecret = (Deno.env.get("RL_SECRET") || sbServiceKey).trim();
    const ipHash = await hmacHex(rlSecret, `ip:${getClientIp(req)}`);
    const idHash = await hmacHex(rlSecret, `id:${identifier.toLowerCase()}`);

    const rlRes = await fetchWithTimeout(`${sbUrl}/rest/v1/rpc/auth_login_rl_check`, {
      method: "POST",
      headers: sbHeaders(sbServiceKey),
      body: JSON.stringify({ p_ip_hash: ipHash, p_id_hash: idHash }),
    });
    if (!rlRes.ok) {
      console.error("auth-login: rl_check HTTP", rlRes.status);
      return jsonResp(503, { ok: false, error: "Layanan login sedang sibuk. Coba lagi." }, origin);
    }
    const isBlocked = await rlRes.json().catch(() => true);
    if (isBlocked === true) {
      return jsonResp(429, { ok: false, error: "Terlalu banyak percobaan login. Coba lagi dalam 15 menit." }, origin);
    }

    const recordHit = async (success: boolean) => {
      try {
        await fetchWithTimeout(`${sbUrl}/rest/v1/rpc/auth_login_rl_hit`, {
          method: "POST",
          headers: sbHeaders(sbServiceKey),
          body: JSON.stringify({ p_ip_hash: ipHash, p_id_hash: idHash, p_success: success }),
        }, 5000);
      } catch (e) {
        console.error("auth-login: rl_hit error", e);
      }
    };

    let targetEmail = "";
    if (identifier.includes("@")) {
      const lower = identifier.toLowerCase();
      if (!EMAIL_RE.test(lower)) {
        await recordHit(false);
        return await failUniform();
      }
      targetEmail = lower;
    } else {
      const rpcRes = await fetchWithTimeout(`${sbUrl}/rest/v1/rpc/resolve_email_by_username`, {
        method: "POST",
        headers: sbHeaders(sbServiceKey),
        body: JSON.stringify({ p_username: identifier }),
      });
      if (!rpcRes.ok) {
        console.error("auth-login: resolve RPC HTTP", rpcRes.status);
        return jsonResp(503, { ok: false, error: "Layanan login sedang sibuk. Coba lagi." }, origin);
      }
      const resolved = await rpcRes.json().catch(() => null);
      if (typeof resolved !== "string" || !EMAIL_RE.test(resolved.trim().toLowerCase())) {
        await recordHit(false);
        return await failUniform();
      }
      targetEmail = resolved.trim().toLowerCase();
    }

    const authRes = await fetchWithTimeout(`${sbUrl}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: sbHeaders(sbAnonKey),
      body: JSON.stringify({ email: targetEmail, password }),
    });

    if (authRes.status === 429) {
      return jsonResp(429, { ok: false, error: "Terlalu banyak percobaan login. Coba lagi nanti." }, origin);
    }
    if (!authRes.ok) {
      await recordHit(false);
      return await failUniform();
    }

    const authJson = await authRes.json().catch(() => null);
    const accessToken = typeof authJson?.access_token === "string" ? authJson.access_token : "";
    const refreshToken = typeof authJson?.refresh_token === "string" ? authJson.refresh_token : "";
    const userId = typeof authJson?.user?.id === "string" ? authJson.user.id : "";

    if (!accessToken || !refreshToken || !userId) {
      await recordHit(false);
      return await failUniform();
    }

    // Cek status aktif akun di users_profile sebelum menerbitkan sesi
    const profRes = await fetchWithTimeout(
      `${sbUrl}/rest/v1/users_profile?id=eq.${encodeURIComponent(userId)}&select=is_active&limit=1`,
      { method: "GET", headers: sbHeaders(sbServiceKey) },
    );
    if (profRes.ok) {
      const rows = await profRes.json().catch(() => []);
      if (Array.isArray(rows) && rows.length > 0 && rows[0]?.is_active === false) {
        await recordHit(false);
        return await failUniform();
      }
    }

    await recordHit(true);
    return jsonResp(200, {
      ok: true,
      session: {
        access_token: accessToken,
        refresh_token: refreshToken,
      },
    }, origin);
  } catch (err) {
    console.error("auth-login error:", err);
    if (err instanceof Error && err.name === "AbortError") {
      return jsonResp(504, { ok: false, error: "Koneksi login timeout. Coba lagi." }, origin);
    }
    return jsonResp(500, { ok: false, error: "Gagal memproses login." }, origin);
  }
});
