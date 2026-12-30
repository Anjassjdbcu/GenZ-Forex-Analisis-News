import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const ALLOWED_ORIGINS = new Set([
  "https://www.officialzainstore.my.id",
  "https://officialzainstore.my.id",
]);

const USDT_BEP20_CONTRACT = "0x55d398326f99059ff775485246999027b3197955";
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const MIN_CONFIRMATIONS = 3;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

const PLAN_PRICES_CENTS: Record<string, bigint> = {
  pemula: 164n,     // 1.64 USDT
  pro: 1630n,       // 16.30 USDT
  eksklusif: 2988n, // 29.88 USDT
};

const PLAN_RANK: Record<string, number> = {
  pemula: 1,
  pro: 2,
  eksklusif: 3,
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TX_HASH_RE = /^0x[a-fA-F0-9]{64}$/;
const WALLET_RE = /^0x[a-f0-9]{40}$/;
const TOPIC_RE = /^0x[0-9a-f]{64}$/;
const HEX_DATA_RE = /^0x[0-9a-fA-F]+$/;

const hasOwn = (obj: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(obj, key);

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

class DbError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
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

function jsonResponse(
  status: number,
  payload: Record<string, unknown>,
  origin: string,
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...corsFor(origin),
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

function getSupabaseEnv(): { sbUrl: string; sbKey: string } {
  const sbUrl = (Deno.env.get("SUPABASE_URL") || "").trim().replace(/\/+$/, "");
  const sbKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  if (!sbUrl || !sbKey) {
    console.error("verify-payment: missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
    throw new HttpError(500, "Konfigurasi server belum lengkap.");
  }
  return { sbUrl, sbKey };
}

function adminHeaders(sbKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: sbKey,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };
  if (!sbKey.startsWith("sb_secret_")) {
    headers["Authorization"] = `Bearer ${sbKey}`;
  }
  return headers;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 12000,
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

async function verifySessionAndMfa(
  authHeader: string,
  sbUrl: string,
  sbKey: string,
): Promise<string> {
  const m = authHeader.match(/^Bearer\s+(\S+)$/i);
  if (!m) {
    throw new HttpError(401, "Silakan login terlebih dahulu.");
  }
  const token = m[1];

  const authRes = await fetchWithTimeout(`${sbUrl}/auth/v1/user`, {
    method: "GET",
    headers: {
      apikey: sbKey,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!authRes.ok) {
    throw new HttpError(401, "Sesi login tidak valid atau sudah berakhir.");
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
    const fRes = await fetchWithTimeout(
      `${sbUrl}/auth/v1/admin/users/${encodeURIComponent(userId)}/factors`,
      {
        method: "GET",
        headers: adminHeaders(sbKey),
      },
    );
    if (!fRes.ok) {
      console.error("verify-payment: failed MFA lookup", fRes.status);
      throw new HttpError(503, "Gagal memverifikasi status keamanan akun. Coba lagi.");
    }
    const adminFactors = await fRes.json().catch(() => null);
    const factorList = Array.isArray(adminFactors)
      ? adminFactors
      : (Array.isArray(adminFactors?.factors) ? adminFactors.factors : null);
    if (!factorList) {
      console.error("verify-payment: admin factors invalid", { status: fRes.status, type: typeof adminFactors, keys: adminFactors && typeof adminFactors === "object" ? Object.keys(adminFactors) : [] });
      throw new HttpError(503, "Status 2FA akun tidak dapat dipastikan. Coba lagi.");
    }
    hasVerifiedMfa = factorsHaveVerified(factorList);
  }

  if (hasVerifiedMfa && decodeJwtAal(token) !== "aal2") {
    throw new HttpError(
      403,
      "Verifikasi 2FA (Google Authenticator) wajib diselesaikan terlebih dahulu.",
    );
  }

  return userId;
}

async function rpcCall(rpcUrl: string, method: string, params: unknown[] = []) {
  const extraRaw = (Deno.env.get("BSC_RPC_FALLBACKS") || "").trim();
  const extra = extraRaw
    ? extraRaw.split(",").map((s) => s.trim()).filter((s) => s.startsWith("https://"))
    : [];
  const endpoints = Array.from(
    new Set([
      rpcUrl,
      ...extra,
      "https://bsc-dataseed1.binance.org",
      "https://bsc-dataseed2.binance.org",
      "https://bsc-dataseed3.binance.org",
    ].filter(Boolean)),
  );
  if (endpoints.length === 0) {
    throw new HttpError(502, "Server BSC sedang sibuk. Coba beberapa saat lagi.");
  }

  const isReceipt = method === "eth_getTransactionReceipt";
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
  const controllers: AbortController[] = [];

  return await new Promise<any>((resolve, reject) => {
    let settled = false;
    let completed = 0;
    let nullCount = 0;
    let lastStatus = 0;
    let lastErr = "no endpoint succeeded";

    const abortOthers = (winnerIdx: number) => {
      for (let i = 0; i < controllers.length; i++) {
        if (i !== winnerIdx) {
          try { controllers[i].abort(); } catch (_) {}
        }
      }
    };

    const finishResolve = (winnerIdx: number, value: unknown) => {
      if (settled) return;
      settled = true;
      abortOthers(winnerIdx);
      resolve(value);
    };

    const onEndpointDone = () => {
      if (settled) return;
      completed += 1;
      if (completed < endpoints.length) return;
      if (isReceipt && nullCount > 0) {
        settled = true;
        resolve(null);
        return;
      }
      settled = true;
      console.error("verify-payment: all BSC RPC endpoints failed", method, lastStatus, lastErr);
      reject(new HttpError(502, "Server BSC sedang sibuk. Coba beberapa saat lagi."));
    };

    endpoints.forEach((url, idx) => {
      const ctrl = new AbortController();
      controllers.push(ctrl);
      const timer = setTimeout(() => ctrl.abort(), 5500);

      (async () => {
        try {
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body,
            signal: ctrl.signal,
          });
          if (settled) return;
          if (!res.ok) {
            lastStatus = res.status;
            lastErr = `HTTP ${res.status}`;
            console.error("verify-payment: BSC RPC HTTP error", url, res.status);
            return;
          }
          const data = await res.json().catch(() => null);
          if (settled) return;
          if (!data || data.error || !("result" in data)) {
            lastErr = "invalid JSON/RPC error";
            console.error("verify-payment: BSC RPC error", url, data?.error || "invalid JSON");
            return;
          }
          if (isReceipt && data.result === null) {
            nullCount += 1;
            return;
          }
          finishResolve(idx, data.result);
        } catch (e) {
          if (settled) return;
          lastErr = e instanceof Error ? e.message : String(e);
          const isAbort = Boolean(e && typeof e === "object" && (e as { name?: string }).name === "AbortError");
          if (!isAbort) {
            console.error("verify-payment: BSC RPC fetch failed", url, lastErr);
          }
        } finally {
          clearTimeout(timer);
          onEndpointDone();
        }
      })();
    });
  });
}

async function supabaseRest(
  sbUrl: string,
  sbKey: string,
  method: string,
  path: string,
  body?: unknown,
) {
  const res = await fetchWithTimeout(`${sbUrl}/rest/v1/${path}`, {
    method,
    headers: adminHeaders(sbKey),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  if (!res.ok) {
    let code = "";
    try {
      const parsed = text ? JSON.parse(text) : null;
      if (parsed && typeof parsed.code === "string") code = parsed.code;
    } catch {
      // abaikan body non-JSON
    }
    console.error(
      `verify-payment: DB error ${method} ${res.status} code=${code}`,
      text.slice(0, 300),
    );
    throw new DbError(res.status, code, "Database error");
  }
  return text ? JSON.parse(text) : null;
}

serve(async (req) => {
  const origin = req.headers.get("Origin") || "";
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return jsonResponse(403, { ok: false, message: "Origin tidak diizinkan." }, origin);
  }

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsFor(origin) });
  }

  if (req.method !== "POST") {
    return jsonResponse(405, { ok: false, message: "Metode tidak diizinkan." }, origin);
  }

  try {
    const { sbUrl, sbKey } = getSupabaseEnv();

    // 1. Verifikasi JWT pengguna & status MFA (AAL2)
    const authHeader = req.headers.get("Authorization") || "";
    const userId = await verifySessionAndMfa(authHeader, sbUrl, sbKey);

    // 2. Validasi input body (abaikan user_id dari klien)
    const body = await req.json().catch(() => ({}));
    const txHash = typeof body?.tx_hash === "string" ? body.tx_hash.trim() : "";
    const planId = typeof body?.plan_id === "string" ? body.plan_id.trim().toLowerCase() : "";

    if (!hasOwn(PLAN_PRICES_CENTS, planId)) {
      return jsonResponse(400, { ok: false, message: "Pilihan paket tidak valid." }, origin);
    }

    if (!TX_HASH_RE.test(txHash)) {
      return jsonResponse(
        400,
        { ok: false, message: "Format Transaction Hash (TXID) tidak valid." },
        origin,
      );
    }
    const txHashLower = txHash.toLowerCase();

    const merchantWallet = (Deno.env.get("MERCHANT_WALLET_ADDRESS") || "").trim().toLowerCase();
    if (!WALLET_RE.test(merchantWallet)) {
      console.error("verify-payment: invalid MERCHANT_WALLET_ADDRESS secret");
      return jsonResponse(
        500,
        { ok: false, message: "Konfigurasi wallet penerima belum valid." },
        origin,
      );
    }

    const rpcUrl = (Deno.env.get("BSC_RPC_URL") || "https://bsc-dataseed1.binance.org").trim();

    // 3. Cek profil pengguna & cegah downgrade paket aktif
    const profileRows = await supabaseRest(
      sbUrl,
      sbKey,
      "GET",
      `users_profile?id=eq.${encodeURIComponent(userId)}&select=id,role,active_plan,plan_expires_at,is_active&limit=1`,
    );
    if (!Array.isArray(profileRows) || profileRows.length === 0) {
      return jsonResponse(404, { ok: false, message: "Profil akun tidak ditemukan." }, origin);
    }
    const currentProfile = profileRows[0] as {
      role?: string | null;
      active_plan?: string | null;
      plan_expires_at?: string | null;
      is_active?: boolean | null;
    };
    const curRole = String(currentProfile.role || "").trim().toLowerCase();
    if (curRole === "developer" || curRole === "dev") {
      return jsonResponse(
        409,
        { ok: false, message: "Akun developer sudah memiliki akses penuh." },
        origin,
      );
    }
    if (curRole === "admin" && currentProfile.is_active !== false) {
      return jsonResponse(
        409,
        { ok: false, message: "Akun admin sudah memiliki akses penuh." },
        origin,
      );
    }
    if (currentProfile.is_active === false || curRole === "banned" || curRole === "suspended") {
      return jsonResponse(
        403,
        { ok: false, message: "Akun sedang dinonaktifkan." },
        origin,
      );
    }
    const nowMs = Date.now();
    const curPlan = String(currentProfile.active_plan || "").trim().toLowerCase();
    const curExpMs = currentProfile.plan_expires_at
      ? Date.parse(String(currentProfile.plan_expires_at))
      : NaN;
    const curActive =
      Number.isFinite(curExpMs) && curExpMs > nowMs && hasOwn(PLAN_RANK, curPlan);

    if (curActive && PLAN_RANK[curPlan] > PLAN_RANK[planId]) {
      return jsonResponse(
        409,
        {
          ok: false,
          message: `Paket ${curPlan.toUpperCase()} kamu masih aktif dan lebih tinggi dari ${planId.toUpperCase()}.`,
        },
        origin,
      );
    }

    // 4. Cek cepat anti-replay sebelum RPC (dijaga atomik oleh UNIQUE(tx_hash))
    const existing = await supabaseRest(
      sbUrl,
      sbKey,
      "GET",
      `payment_txs?tx_hash=eq.${encodeURIComponent(txHashLower)}&select=id&limit=1`,
    );
    if (Array.isArray(existing) && existing.length > 0) {
      return jsonResponse(
        409,
        { ok: false, message: "Transaction Hash ini sudah pernah diverifikasi." },
        origin,
      );
    }

    // 5. Ambil receipt transaksi dari jaringan BSC
    const receipt = await rpcCall(rpcUrl, "eth_getTransactionReceipt", [txHashLower]);
    if (!receipt) {
      return jsonResponse(
        400,
        { ok: false, code: "TX_NOT_FOUND", message: "Transaksi tidak ditemukan" },
        origin,
      );
    }

    if (receipt.status !== "0x1") {
      return jsonResponse(
        400,
        { ok: false, message: "Transaksi gagal (reverted) di jaringan blockchain." },
        origin,
      );
    }

    // 6. Cek minimal 3 konfirmasi blok (tahan terhadap NaN)
    const latestBlockHex = await rpcCall(rpcUrl, "eth_blockNumber", []);
    const txBlock = Number.parseInt(String(receipt.blockNumber || ""), 16);
    const latestBlock = Number.parseInt(String(latestBlockHex || ""), 16);
    if (
      !Number.isFinite(txBlock) ||
      !Number.isFinite(latestBlock) ||
      txBlock <= 0 ||
      latestBlock <= 0
    ) {
      return jsonResponse(
        502,
        { ok: false, message: "Data blok BSC tidak valid. Silakan coba lagi." },
        origin,
      );
    }
    const confirmations = Math.max(0, latestBlock - txBlock);
    if (confirmations < MIN_CONFIRMATIONS) {
      return jsonResponse(
        400,
        {
          ok: false,
          message: `Menunggu konfirmasi jaringan (${confirmations}/${MIN_CONFIRMATIONS} blok).`,
        },
        origin,
      );
    }

    // 6b. Batasi usia transaksi agar TXID USDT publik lama tidak bisa di-replay
    const maxTxAgeHoursRaw = Number(Deno.env.get("MAX_TX_AGE_HOURS") || "24");
    const maxTxAgeHours = Number.isFinite(maxTxAgeHoursRaw) && maxTxAgeHoursRaw >= 1 && maxTxAgeHoursRaw <= 168
      ? maxTxAgeHoursRaw
      : 24;
    const txBlockHex = "0x" + txBlock.toString(16);
    const txBlockObj = await rpcCall(rpcUrl, "eth_getBlockByNumber", [txBlockHex, false]);
    const txBlockTsSec = Number.parseInt(String(txBlockObj?.timestamp || ""), 16);
    if (!Number.isFinite(txBlockTsSec) || txBlockTsSec <= 0) {
      return jsonResponse(
        502,
        { ok: false, message: "Gagal membaca waktu blok BSC. Silakan coba lagi." },
        origin,
      );
    }
    const txAgeMs = Date.now() - txBlockTsSec * 1000;
    if (txAgeMs < -300_000) {
      return jsonResponse(
        502,
        { ok: false, message: "Waktu blok BSC tidak sinkron. Silakan coba lagi." },
        origin,
      );
    }
    if (txAgeMs > maxTxAgeHours * 3600_000) {
      return jsonResponse(
        400,
        { ok: false, message: `Transaksi terlalu lama (lebih dari ${maxTxAgeHours} jam). Hubungi CS untuk verifikasi manual.` },
        origin,
      );
    }

    // 7. Verifikasi log Transfer USDT BEP20 (18 desimal) ke merchantWallet
    const expectedWei = PLAN_PRICES_CENTS[planId] * 10n ** 16n;
    const toleranceWei = 1n * 10n ** 16n;
    let matchedSender = "";
    let paidUsdt = 0;

    for (const log of Array.isArray(receipt.logs) ? receipt.logs : []) {
      if (log?.removed === true) continue;
      const contract = String(log?.address || "").toLowerCase();
      const topics = Array.isArray(log?.topics)
        ? log.topics.map((t: unknown) => String(t || "").toLowerCase())
        : [];
      if (contract !== USDT_BEP20_CONTRACT || topics.length < 3) continue;
      if (topics[0] !== TRANSFER_TOPIC) continue;
      if (!TOPIC_RE.test(topics[1]) || !TOPIC_RE.test(topics[2])) continue;

      const toAddress = "0x" + topics[2].slice(-40);
      if (toAddress !== merchantWallet) continue;

      const rawData = typeof log?.data === "string" ? log.data.trim() : "";
      if (rawData.length !== 66 || !HEX_DATA_RE.test(rawData)) continue;

      const rawWei = BigInt(rawData);
      const candidateSender = "0x" + topics[1].slice(-40);
      if (candidateSender === "0x0000000000000000000000000000000000000000") continue;
      if (rawWei + toleranceWei >= expectedWei) {
        matchedSender = candidateSender;
        paidUsdt = Number(rawWei / 10n ** 12n) / 1_000_000;
        break;
      }
    }

    if (!matchedSender) {
      const expectedStr = (Number(PLAN_PRICES_CENTS[planId]) / 100).toFixed(2);
      return jsonResponse(
        400,
        {
          ok: false,
          message: `Transfer minimal ${expectedStr} USDT BEP20 ke alamat tujuan tidak ditemukan.`,
        },
        origin,
      );
    }

    // 8. Kunci tx_hash atomik lewat UNIQUE(tx_hash) dengan status pending dulu
    let insertedTxId = "";
    try {
      const inserted = await supabaseRest(sbUrl, sbKey, "POST", "payment_txs", {
        user_id: userId,
        tx_hash: txHashLower,
        plan_id: planId,
        amount_usdt: paidUsdt,
        sender_address: matchedSender,
        status: "pending",
      });
      if (Array.isArray(inserted) && inserted[0]?.id) {
        insertedTxId = String(inserted[0].id);
      }
    } catch (e) {
      if (e instanceof DbError && (e.status === 409 || e.code === "23505")) {
        return jsonResponse(
          409,
          {
            ok: false,
            message: "Transaction Hash ini sudah pernah diverifikasi atau sedang diproses.",
          },
          origin,
        );
      }
      throw e;
    }

    // 9. Aktifkan / perpanjang paket selama 30 hari
    const baseMs = curActive && curPlan === planId ? curExpMs : nowMs;
    const expiresAt = new Date(baseMs + THIRTY_DAYS_MS).toISOString();

    try {
      const updatedRows = await supabaseRest(
        sbUrl,
        sbKey,
        "PATCH",
        `users_profile?id=eq.${encodeURIComponent(userId)}&select=id,role,active_plan,plan_expires_at`,
        {
          role: "vip",
          active_plan: planId,
          plan_expires_at: expiresAt,
          is_active: true,
        },
      );
      if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
        throw new Error("users_profile PATCH returned 0 rows");
      }
    } catch (err) {
      // Rollback kunci pending agar TXID tidak hangus bila update profil gagal
      if (insertedTxId) {
        try {
          await supabaseRest(
            sbUrl,
            sbKey,
            "DELETE",
            `payment_txs?id=eq.${encodeURIComponent(insertedTxId)}`,
          );
        } catch (rbErr) {
          console.error("verify-payment: rollback delete failed", insertedTxId, rbErr);
        }
      }
      throw err;
    }

    // 10. Tandai transaksi sebagai verified (profil sudah aktif, jangan rollback bila gagal)
    if (insertedTxId) {
      try {
        await supabaseRest(
          sbUrl,
          sbKey,
          "PATCH",
          `payment_txs?id=eq.${encodeURIComponent(insertedTxId)}`,
          { status: "verified" },
        );
      } catch (stErr) {
        console.error("verify-payment: failed marking verified", insertedTxId, stErr);
      }
    }

    return jsonResponse(
      200,
      {
        ok: true,
        plan_id: planId,
        expires_at: expiresAt,
        message: `Pembayaran ${paidUsdt.toFixed(2)} USDT terverifikasi. Paket ${planId.toUpperCase()} aktif hingga ${expiresAt.slice(0, 10)}.`,
      },
      origin,
    );
  } catch (err) {
    if (err instanceof HttpError) {
      return jsonResponse(err.status, { ok: false, message: err.message }, origin);
    }
    if (err instanceof Error && err.name === "AbortError") {
      return jsonResponse(
        504,
        { ok: false, message: "Koneksi verifikasi timeout. Silakan coba lagi." },
        origin,
      );
    }
    console.error("verify-payment: unhandled error", err);
    return jsonResponse(
      500,
      { ok: false, message: "Terjadi kesalahan server saat memproses pembayaran." },
      origin,
    );
  }
});
