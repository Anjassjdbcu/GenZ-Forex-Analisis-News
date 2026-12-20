import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const ALLOWED_ORIGINS = new Set([
  "https://www.officialzainstore.my.id",
  "https://officialzainstore.my.id",
]);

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

function b64uEncode(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function b64uDecode(str: string): string {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  return atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
}

function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

async function hmacSign(secret: string, data: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return b64uEncode(new Uint8Array(sig));
}

function normPhone(phone: string): string {
  const d = String(phone || "").replace(/\D/g, "");
  return d.startsWith("0") ? "62" + d.slice(1) : d;
}

function generateOtpCode(): string {
  const arr = new Uint32Array(1);
  do {
    crypto.getRandomValues(arr);
  } while (arr[0] >= 4294800000);
  return String(100000 + (arr[0] % 900000));
}

async function sendWhatsApp(phone: string, code: string): Promise<boolean> {
  const token = (Deno.env.get("FONNTE_TOKEN") || "").trim();
  if (!token) return false;
  const r = await fetch("https://api.fonnte.com/send", {
    method: "POST",
    headers: { Authorization: token },
    body: new URLSearchParams({
      target: phone,
      message: `*GenZ Forex Analisis & News*\nKode OTP verifikasi Anda: *${code}*\nBerlaku 5 menit. Jangan bagikan ke siapa pun.`,
    }),
  });
  if (!r.ok) throw new Error("Fonnte HTTP " + r.status);
  return true;
}

serve(async (req) => {
  const origin = req.headers.get("Origin") || "";
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsFor(origin) });
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return jsonResp(403, { ok: false, error: "Origin tidak diizinkan." }, origin);
  }
  if (req.method !== "POST") return jsonResp(405, { ok: false, error: "Gunakan POST." }, origin);

  const secret = (Deno.env.get("OTP_SECRET") || "").trim();
  if (!secret) return jsonResp(500, { ok: false, error: "OTP_SECRET belum dikonfigurasi." }, origin);

  try {
    const body = await req.json().catch(() => ({}));

    if (body.action === "verify") {
      const parts = String(body.otpToken || "").split(".");
      if (parts.length !== 2) return jsonResp(400, { ok: false, error: "Token OTP tidak valid." }, origin);

      const expectedSig = await hmacSign(secret, parts[0]);
      if (!timingSafeEqual(expectedSig, parts[1])) {
        return jsonResp(400, { ok: false, error: "Tanda tangan OTP tidak cocok." }, origin);
      }

      let payload: { channel?: string; target?: string; codeHash?: string; exp?: number };
      try {
        payload = JSON.parse(b64uDecode(parts[0]));
      } catch {
        return jsonResp(400, { ok: false, error: "Format token OTP rusak." }, origin);
      }

      if (Date.now() > Number(payload.exp || 0)) {
        return jsonResp(400, { ok: false, error: "Kode OTP kedaluwarsa. Minta kode baru." }, origin);
      }

      const cleanCode = String(body.code || "").replace(/\D/g, "");
      if (cleanCode.length !== 6) return jsonResp(400, { ok: false, error: "Kode OTP harus 6 digit." }, origin);

      if (body.target && normPhone(String(body.target)) !== String(payload.target || "")) {
        return jsonResp(400, { ok: false, error: "Nomor tujuan tidak cocok." }, origin);
      }

      const expectedHash = await hmacSign(secret, `${payload.target}:${cleanCode}:${payload.exp}`);
      if (!timingSafeEqual(expectedHash, String(payload.codeHash || ""))) {
        return jsonResp(400, { ok: false, error: "Kode OTP salah." }, origin);
      }

      return jsonResp(200, { ok: true, channel: payload.channel }, origin);
    }

    const target = normPhone(String(body.target || ""));
    if (!/^[0-9]{10,15}$/.test(target)) {
      return jsonResp(400, { ok: false, error: "Nomor WhatsApp tidak valid." }, origin);
    }

    const code = generateOtpCode();
    const allowSandbox = (Deno.env.get("OTP_ALLOW_SANDBOX") || "").toLowerCase() === "true";
    const live = await sendWhatsApp(target, code);
    if (!live && !allowSandbox) {
      return jsonResp(503, { ok: false, error: "Layanan WhatsApp OTP belum aktif." }, origin);
    }

    const exp = Date.now() + 300000;
    const codeHash = await hmacSign(secret, `${target}:${code}:${exp}`);
    const dataB64 = b64uEncode(new TextEncoder().encode(JSON.stringify({ channel: "whatsapp", target, codeHash, exp })));
    const otpToken = `${dataB64}.${await hmacSign(secret, dataB64)}`;

    return jsonResp(
      200,
      { ok: true, mode: live ? "live" : "sandbox", ...(live ? {} : { demoCode: code }), otpToken },
      origin,
    );
  } catch (err) {
    return jsonResp(500, { ok: false, error: (err as Error)?.message || "Gagal memproses OTP." }, origin);
  }
});
