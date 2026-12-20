import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const ALLOWED_ORIGINS = new Set([
  "https://www.officialzainstore.my.id",
  "https://officialzainstore.my.id",
]);

const NVIDIA_ENDPOINT = "https://integrate.api.nvidia.com/v1/chat/completions";

function corsFor(origin: string) {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.has(origin)
      ? origin
      : "https://www.officialzainstore.my.id",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function jsonResp(status: number, body: Record<string, unknown>, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsFor(origin), "Content-Type": "application/json; charset=utf-8" },
  });
}

serve(async (req) => {
  const origin = req.headers.get("Origin") || "";
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsFor(origin) });
  }
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return jsonResp(403, { error: "Origin tidak diizinkan." }, origin);
  }
  if (req.method !== "POST") {
    return jsonResp(405, { error: "Gunakan POST." }, origin);
  }

  const requireAuth = (Deno.env.get("AI_PROXY_REQUIRE_AUTH") || "true").toLowerCase() !== "false";
  if (requireAuth) {
    const authHeader = req.headers.get("Authorization") || "";
    const sbUrl = (Deno.env.get("SUPABASE_URL") || "").trim().replace(/\/+$/, "");
    const sbKey = (Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
    if (!authHeader.startsWith("Bearer ") || !sbUrl || !sbKey) {
      return jsonResp(401, { error: "Login diperlukan untuk akses AI." }, origin);
    }
    const authRes = await fetch(`${sbUrl}/auth/v1/user`, {
      headers: { apikey: sbKey, Authorization: authHeader },
    }).catch(() => null);
    const user = authRes?.ok ? await authRes.json().catch(() => null) : null;
    if (!user?.id) {
      return jsonResp(401, { error: "Sesi tidak valid atau sudah berakhir." }, origin);
    }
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
    return jsonResp(400, { error: "Jumlah messages harus 1–8." }, origin);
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

  const maxTokens = Math.min(2048, Math.max(64, Math.floor(Number(body?.max_tokens) || 900)));
  const tempRaw = Number(body?.temperature);
  const temperature = Math.min(1, Math.max(0, Number.isFinite(tempRaw) ? tempRaw : 0.2));

  let lastStatus = 502;
  let lastErr = "Upstream NVIDIA gagal dihubungi.";

  for (let i = 0; i < keys.length; i++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const upstream = await fetch(NVIDIA_ENDPOINT, {
        method: "POST",
        signal: ctrl.signal,
        headers: {
          Authorization: `Bearer ${keys[i]}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens }),
      });
      if (upstream.ok) {
        const text = await upstream.text();
        return new Response(text, {
          status: 200,
          headers: { ...corsFor(origin), "Content-Type": "application/json; charset=utf-8" },
        });
      }
      lastStatus = upstream.status;
      lastErr = `Upstream NVIDIA HTTP ${upstream.status}`;
      if (![401, 403, 429].includes(upstream.status) || i === keys.length - 1) {
        return jsonResp(upstream.status, { error: lastErr }, origin);
      }
    } catch (err) {
      lastErr = (err as Error)?.name === "AbortError" ? "Timeout 20s NVIDIA" : "Koneksi upstream gagal.";
    } finally {
      clearTimeout(timer);
    }
  }

  return jsonResp(lastStatus, { error: lastErr }, origin);
});
