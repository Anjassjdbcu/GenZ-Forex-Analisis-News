import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const ALLOWED_ORIGINS = new Set([
  "https://www.officialzainstore.my.id",
  "https://officialzainstore.my.id",
]);

const NVIDIA_ENDPOINT = "https://integrate.api.nvidia.com/v1/chat/completions";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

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

function adminHeaders(sbServiceKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: sbServiceKey,
    "Content-Type": "application/json",
  };
  if (!sbServiceKey.startsWith("sb_secret_")) {
    headers["Authorization"] = `Bearer ${sbServiceKey}`;
  }
  return headers;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 10000,
): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

function decodeJwtAal(jwt: string): string {
  const parts = jwt.split(".");
  if (parts.length !== 3) return "";
  try {
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder().decode(bytes));
    return typeof payload?.aal === "string" ? payload.aal : "";
  } catch {
    return "";
  }
}

function factorsHaveVerified(factors: unknown): boolean {
  if (!Array.isArray(factors)) return false;
  return factors.some(
    (f) => f && typeof f === "object" && (f as { status?: unknown }).status === "verified",
  );
}

async function verifySessionAndAccess(authHeader: string): Promise<string> {
  const sbUrl = (Deno.env.get("SUPABASE_URL") || "").trim().replace(/\/+$/, "");
  const sbAnonKey = (Deno.env.get("SUPABASE_ANON_KEY") || "").trim();
  const sbServiceKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  const authApiKey = sbServiceKey || sbAnonKey;

  if (!sbUrl || !authApiKey) {
    console.error("ai-proxy: missing SUPABASE_URL or Supabase API key secret");
    throw new HttpError(500, "Konfigurasi server belum lengkap.");
  }

  const m = authHeader.match(/^Bearer\s+(\S+)$/i);
  if (!m) {
    throw new HttpError(401, "Login diperlukan untuk akses AI.");
  }
  const token = m[1];

  const authRes = await fetchWithTimeout(`${sbUrl}/auth/v1/user`, {
    method: "GET",
    headers: { apikey: authApiKey, Authorization: `Bearer ${token}` },
  });
  if (!authRes.ok) {
    throw new HttpError(401, "Sesi tidak valid atau sudah berakhir.");
  }

  const user = await authRes.json().catch(() => null);
  const userId = typeof user?.id === "string" ? user.id.trim() : "";
  if (!UUID_RE.test(userId)) {
    throw new HttpError(401, "Identitas sesi tidak valid.");
  }

  let hasVerifiedMfa = false;
  if (Array.isArray(user?.factors)) {
    hasVerifiedMfa = factorsHaveVerified(user.factors);
  } else {
    if (!sbServiceKey) {
      console.error("ai-proxy: missing SUPABASE_SERVICE_ROLE_KEY for MFA lookup");
      throw new HttpError(503, "Status 2FA akun tidak dapat diverifikasi. Coba lagi.");
    }
    const fRes = await fetchWithTimeout(
      `${sbUrl}/auth/v1/admin/users/${encodeURIComponent(userId)}`,
      { method: "GET", headers: adminHeaders(sbServiceKey) },
    );
    if (!fRes.ok) {
      console.error("ai-proxy: failed MFA lookup", fRes.status);
      throw new HttpError(503, "Gagal memverifikasi status keamanan akun. Coba lagi.");
    }
    const adminUser = await fRes.json().catch(() => null);
    if (!Array.isArray(adminUser?.factors)) {
      console.error("ai-proxy: admin user factors missing");
      throw new HttpError(503, "Status 2FA akun tidak dapat dipastikan. Coba lagi.");
    }
    hasVerifiedMfa = factorsHaveVerified(adminUser.factors);
  }

  if (hasVerifiedMfa && decodeJwtAal(token) !== "aal2") {
    throw new HttpError(
      403,
      "Verifikasi 2FA (Google Authenticator) wajib diselesaikan terlebih dahulu.",
    );
  }

  if (!sbServiceKey) {
    console.error("ai-proxy: missing SUPABASE_SERVICE_ROLE_KEY for access check");
    throw new HttpError(500, "Konfigurasi verifikasi akses belum lengkap.");
  }

  const profRes = await fetchWithTimeout(
    `${sbUrl}/rest/v1/users_profile?id=eq.${encodeURIComponent(userId)}&select=id,role,trial_expires_at,plan_expires_at,is_active&limit=1`,
    { method: "GET", headers: adminHeaders(sbServiceKey) },
  );
  if (!profRes.ok) {
    console.error("ai-proxy: users_profile lookup error", profRes.status);
    throw new HttpError(503, "Gagal memverifikasi status akses akun.");
  }
  const rows = await profRes.json().catch(() => null);
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new HttpError(403, "Profil akun tidak ditemukan.");
  }

  const prof = rows[0] as {
    role?: string | null;
    trial_expires_at?: string | null;
    plan_expires_at?: string | null;
    is_active?: boolean | null;
  };
  const role = String(prof.role || "").trim().toLowerCase();
  const isDev = role === "developer" || role === "dev";
    const isAdmin = role === "admin";
  if (!isDev && (prof.is_active === false || role === "banned" || role === "suspended")) {
    throw new HttpError(403, "Akun sedang dinonaktifkan.");
  }

  if (!isDev && !isAdmin) {
    const nowMs = Date.now();
    const planExpMs = prof.plan_expires_at ? Date.parse(String(prof.plan_expires_at)) : NaN;
    const trialExpMs = prof.trial_expires_at ? Date.parse(String(prof.trial_expires_at)) : NaN;
    const hasActivePlan = Number.isFinite(planExpMs) && planExpMs > nowMs;
    const hasActiveTrial = Number.isFinite(trialExpMs) && trialExpMs > nowMs;
    const isLegacyVip = role === "vip" && !prof.plan_expires_at;

    if (!isLegacyVip && !hasActivePlan && !hasActiveTrial) {
      throw new HttpError(403, "Masa trial atau paket kamu sudah berakhir.");
    }
  }

  return userId;
}

serve(async (req) => {
  const origin = req.headers.get("Origin") || "";
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return jsonResp(403, { error: "Origin tidak diizinkan." }, origin);
  }
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsFor(origin) });
  }
  if (req.method !== "POST") {
    return jsonResp(405, { error: "Gunakan POST." }, origin);
  }

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const svcKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
    const bearerTok = authHeader.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() || "";
    let isServiceCall = false;
    if (svcKey && bearerTok) {
      const enc = new TextEncoder();
      const ab = enc.encode(bearerTok);
      const bb = enc.encode(svcKey);
      if (ab.length === bb.length) {
        let diff = 0;
        for (let j = 0; j < ab.length; j++) diff |= ab[j] ^ bb[j];
        isServiceCall = diff === 0;
      }
    }
    if (!isServiceCall) {
      await verifySessionAndAccess(authHeader);
    }

    const keys = (Deno.env.get("NVIDIA_API_KEYS") || Deno.env.get("NVIDIA_API_KEY") || "")
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    if (!keys.length) {
      return jsonResp(503, { error: "NVIDIA_API_KEYS belum diatur di Secrets." }, origin);
    }

    const body = await req.json().catch(() => null);
    const model = String(body?.model || "").trim();
    if (!/^nvidia\/[a-z0-9._-]+$/i.test(model)) {
      return jsonResp(400, { error: "Model tidak diizinkan." }, origin);
    }

    const rawMsgs = Array.isArray(body?.messages) ? body.messages : [];
    if (!rawMsgs.length || rawMsgs.length > 8) {
      return jsonResp(400, { error: "Jumlah messages harus 1-8." }, origin);
    }

    let totalChars = 0;
    const messages: Array<{ role: string; content: string }> = [];
    for (const m of rawMsgs) {
      const role = String(m?.role || "");
      if (!["system", "user", "assistant"].includes(role) || typeof m?.content !== "string") {
        return jsonResp(400, { error: "Format message tidak valid." }, origin);
      }
      totalChars += m.content.length;
      if (totalChars > 24000) {
        return jsonResp(413, { error: "Payload terlalu panjang." }, origin);
      }
      messages.push({ role, content: m.content });
    }

    const maxTokens = Math.min(isServiceCall ? 4096 : 2048, Math.max(64, Math.floor(Number(body?.max_tokens) || 900)));
    const tempRaw = Number(body?.temperature);
    const temperature = Math.min(1, Math.max(0, Number.isFinite(tempRaw) ? tempRaw : 0.2));

    let lastStatus = 502;
    let lastErr = "Upstream NVIDIA gagal dihubungi.";

    for (let i = 0; i < keys.length; i++) {
      const ctrl = new AbortController();
      const timeoutMs = isServiceCall ? 40000 : 20000;
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const upstream = await fetch(NVIDIA_ENDPOINT, {
          method: "POST",
          signal: ctrl.signal,
          headers: {
            Authorization: `Bearer ${keys[i]}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            messages,
            temperature,
            max_tokens: maxTokens,
            stream: false,
            ...(typeof body?.chat_template_kwargs?.enable_thinking === "boolean"
              ? { chat_template_kwargs: { enable_thinking: body.chat_template_kwargs.enable_thinking } }
              : {}),
          }),
        });
        if (upstream.ok) {
          const text = await upstream.text();
          return new Response(text, {
            status: 200,
            headers: { ...corsFor(origin), "Content-Type": "application/json; charset=utf-8" },
          });
        }
        lastStatus = upstream.status;
        let errDetail = "";
        if (isServiceCall) {
          const rawErr = (await upstream.text().catch(() => ""))
            .replace(/nvapi-[A-Za-z0-9_-]+/g, "[REDACTED]")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 140);
          if (rawErr) errDetail = ` | ${rawErr}`;
        }
        lastErr = `Upstream NVIDIA HTTP ${upstream.status}${errDetail}`;
        if (![401, 403, 429].includes(upstream.status) || i === keys.length - 1) {
          return jsonResp(upstream.status, { error: lastErr }, origin);
        }
      } catch (err) {
        lastErr = (err as Error)?.name === "AbortError" ? `Timeout ${isServiceCall ? 40 : 20}s NVIDIA` : "Koneksi upstream gagal.";
      } finally {
        clearTimeout(timer);
      }
    }

    return jsonResp(lastStatus, { error: lastErr }, origin);
  } catch (err) {
    if (err instanceof HttpError) {
      return jsonResp(err.status, { error: err.message }, origin);
    }
    if (err instanceof Error && err.name === "AbortError") {
      return jsonResp(504, { error: "Koneksi verifikasi timeout. Coba lagi." }, origin);
    }
    console.error("ai-proxy: unhandled error", err);
    return jsonResp(500, { error: "Terjadi kesalahan server AI." }, origin);
  }
});
