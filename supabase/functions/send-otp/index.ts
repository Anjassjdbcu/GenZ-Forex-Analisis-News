import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SECRET = Deno.env.get("OTP_SECRET") || "gfxc-supabase-otp-secret-2026";

function b64uEncode(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function b64uDecode(str: string): string {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  return atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
}

async function hmacSign(data: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return b64uEncode(new Uint8Array(sig));
}

function normPhone(phone: string): string {
  const d = String(phone || "").replace(/\D/g, "");
  return d.startsWith("0") ? "62" + d.slice(1) : d;
}

async function sendWhatsApp(phone: string, code: string): Promise<boolean> {
  const token = Deno.env.get("FONNTE_TOKEN");
  if (!token) return false;
  const r = await fetch("https://api.fonnte.com/send", {
    method: "POST",
    headers: { Authorization: token },
    body: new URLSearchParams({
      target: normPhone(phone),
      message: `*GenZ Forex Analisis & News*\nKode OTP verifikasi Anda: *${code}*\nBerlaku 5 menit. Jangan bagikan ke siapa pun.`,
    }),
  });
  if (!r.ok) throw new Error("Fonnte HTTP " + r.status);
  return true;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === "verify") {
      const parts = String(body.otpToken || "").split(".");
      if (parts.length !== 2) return new Response(JSON.stringify({ ok: false, error: "Token OTP tidak valid." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if ((await hmacSign(parts[0])) !== parts[1]) return new Response(JSON.stringify({ ok: false, error: "Tanda tangan OTP tidak cocok." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      const payload = JSON.parse(b64uDecode(parts[0]));
      if (Date.now() > Number(payload.exp || 0)) return new Response(JSON.stringify({ ok: false, error: "Kode OTP kedaluwarsa. Minta kode baru." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      if (String(payload.code) !== String(body.code || "").trim()) return new Response(JSON.stringify({ ok: false, error: "Kode OTP salah." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      return new Response(JSON.stringify({ ok: true, channel: payload.channel }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const target = String(body.target || "").trim();
    if (!target) return new Response(JSON.stringify({ ok: false, error: "Nomor WhatsApp kosong." }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const code = String(100000 + (arr[0] % 900000));
    const live = await sendWhatsApp(target, code);

    const dataB64 = b64uEncode(new TextEncoder().encode(JSON.stringify({ channel: "whatsapp", target, code, exp: Date.now() + 300000 })));
    const otpToken = dataB64 + "." + (await hmacSign(dataB64));
    return new Response(JSON.stringify({ ok: true, mode: live ? "live" : "sandbox", demoCode: live ? undefined : code, otpToken }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: (err as Error)?.message || "Gagal memproses OTP." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
