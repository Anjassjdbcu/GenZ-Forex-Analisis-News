import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const USDT_BEP20_CONTRACT = "0x55d398326f99059ff775485246999027b3197955";
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const MIN_CONFIRMATIONS = 3;

const PLAN_PRICES_CENTS: Record<string, bigint> = {
  pemula: 164n,     // 1.64 USDT
  pro: 1630n,       // 16.30 USDT
  eksklusif: 2988n, // 29.88 USDT
};

function jsonResponse(status: number, payload: Record<string, unknown>) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

async function rpcCall(rpcUrl: string, method: string, params: unknown[]) {
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const data = await res.json();
  if (data.error) {
    throw new Error(data.error.message || "BSC RPC Error");
  }
  return data.result;
}

async function supabaseRest(method: string, path: string, body?: unknown) {
  const sbUrl = (Deno.env.get("SUPABASE_URL") || "").trim().replace(/\/+$/, "");
  const sbKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  if (!sbUrl || !sbKey) {
    throw new Error("Konfigurasi SUPABASE_URL atau SERVICE_ROLE_KEY belum tersedia.");
  }

  const headers: Record<string, string> = {
    apikey: sbKey,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };
  if (!sbKey.startsWith("sb_secret_")) {
    headers["Authorization"] = `Bearer ${sbKey}`;
  }

  const res = await fetch(`${sbUrl}/rest/v1/${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Database error (${res.status}): ${text}`);
  }
  return text ? JSON.parse(text) : null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse(405, { ok: false, message: "Metode tidak diizinkan." });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const txHash = String(body.tx_hash || "").trim();
    const planId = String(body.plan_id || "").trim().toLowerCase();
    const userId = String(body.user_id || "").trim();

    if (!userId) {
      return jsonResponse(401, { ok: false, message: "Silakan login terlebih dahulu." });
    }

    if (!(planId in PLAN_PRICES_CENTS)) {
      return jsonResponse(400, { ok: false, message: "Pilihan paket tidak valid." });
    }

    if (!/^0x[a-fA-F0-9]{64}$/.test(txHash)) {
      return jsonResponse(400, { ok: false, message: "Format Transaction Hash (TXID) tidak valid." });
    }

    const merchantWallet = (Deno.env.get("MERCHANT_WALLET_ADDRESS") || "").trim().toLowerCase();
    if (!/^0x[a-f0-9]{40}$/.test(merchantWallet)) {
      return jsonResponse(500, { ok: false, message: "Alamat wallet penerima belum diatur di Supabase Secrets." });
    }

    const rpcUrl = (Deno.env.get("BSC_RPC_URL") || "https://bsc-dataseed1.binance.org").trim();

    // 1. Cek anti-replay di tabel payment_txs
    const existing = await supabaseRest("GET", `payment_txs?tx_hash=eq.${txHash.toLowerCase()}&select=id`);
    if (Array.isArray(existing) && existing.length > 0) {
      return jsonResponse(400, { ok: false, message: "Transaction Hash ini sudah pernah diverifikasi." });
    }

    // 2. Ambil receipt transaksi dari jaringan BSC
    const receipt = await rpcCall(rpcUrl, "eth_getTransactionReceipt", [txHash]);
    if (!receipt) {
      return jsonResponse(400, { ok: false, message: "Transaksi belum ditemukan di BSC. Tunggu beberapa detik lalu coba lagi." });
    }

    if (receipt.status !== "0x1") {
      return jsonResponse(400, { ok: false, message: "Transaksi gagal (reverted) di jaringan blockchain." });
    }

    // 3. Cek minimal 3 konfirmasi blok
    const latestBlockHex = await rpcCall(rpcUrl, "eth_blockNumber", []);
    const txBlock = parseInt(receipt.blockNumber, 16);
    const latestBlock = parseInt(latestBlockHex, 16);
    const confirmations = latestBlock - txBlock;
    if (confirmations < MIN_CONFIRMATIONS) {
      return jsonResponse(400, {
        ok: false,
        message: `Menunggu konfirmasi jaringan (${confirmations}/${MIN_CONFIRMATIONS} blok).`,
      });
    }

    // 4. Verifikasi log Transfer USDT BEP20 (18 desimal) ke merchantWallet
    const expectedWei = PLAN_PRICES_CENTS[planId] * 10n ** 16n;
    const toleranceWei = 1n * 10n ** 16n;
    let matchedSender = "";
    let paidUsdt = 0;

    for (const log of receipt.logs || []) {
      const contract = String(log.address || "").toLowerCase();
      const topics = Array.isArray(log.topics) ? log.topics.map((t: string) => t.toLowerCase()) : [];
      if (contract !== USDT_BEP20_CONTRACT || topics.length < 3) continue;
      if (topics[0] !== TRANSFER_TOPIC) continue;

      const toAddress = "0x" + topics[2].slice(-40);
      if (toAddress !== merchantWallet) continue;

      const rawWei = BigInt(log.data || "0x0");
      if (rawWei + toleranceWei >= expectedWei) {
        matchedSender = "0x" + topics[1].slice(-40);
        paidUsdt = Number(rawWei / 10n ** 12n) / 1_000_000;
        break;
      }
    }

    if (!matchedSender) {
      const expectedStr = (Number(PLAN_PRICES_CENTS[planId]) / 100).toFixed(2);
      return jsonResponse(400, {
        ok: false,
        message: `Transfer minimal ${expectedStr} USDT BEP20 ke alamat tujuan tidak ditemukan.`,
      });
    }

    // 5. Catat TXID & aktifkan paket selama 30 hari
    await supabaseRest("POST", "payment_txs", {
      user_id: userId,
      tx_hash: txHash.toLowerCase(),
      plan_id: planId,
      amount_usdt: paidUsdt,
      sender_address: matchedSender,
      status: "verified",
    });

    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await supabaseRest("PATCH", `profiles?id=eq.${userId}`, {
      active_plan: planId,
      plan_expires_at: expiresAt,
    });

    return jsonResponse(200, {
      ok: true,
      plan_id: planId,
      message: `Pembayaran ${paidUsdt.toFixed(2)} USDT terverifikasi. Paket ${planId.toUpperCase()} aktif 30 hari.`,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Terjadi kesalahan server.";
    return jsonResponse(500, { ok: false, message: msg });
  }
});
