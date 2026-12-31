import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const BASE_ALLOWED_ORIGINS = [
  "https://www.officialzainstore.my.id",
  "https://officialzainstore.my.id",
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COMMODITY_SYMBOL_RE = /^(XAU|XAG|GOLD|SILVER|WTI|USOIL|UKOIL|BRENT|NGAS|XPT|XPD)/i;
const PRICE_SCALE = 100000;
const CACHE_FRESH_SEC = 20;

// Spotware cTrader Open API v2 JSON payloadType (port 5036)
const PT = {
  APP_AUTH_REQ: 2100,
  APP_AUTH_RES: 2101,
  ACC_AUTH_REQ: 2102,
  ACC_AUTH_RES: 2103,
  SYMBOLS_LIST_REQ: 2114,
  SYMBOLS_LIST_RES: 2115,
  SYMBOL_BY_ID_REQ: 2116,
  SYMBOL_BY_ID_RES: 2117,
  SUB_SPOTS_REQ: 2127,
  SUB_SPOTS_RES: 2128,
  UNSUB_SPOTS_REQ: 2129,
  SPOT_EVENT: 2131,
  TRENDBARS_REQ: 2137,
  TRENDBARS_RES: 2138,
  ERROR_RES: 2142,
  GET_ACCOUNTS_REQ: 2149,
  GET_ACCOUNTS_RES: 2150,
} as const;

const TF_CONFIG: Record<string, { period: number; lookbackMs: number }> = {
  M1: { period: 1, lookbackMs: 5 * 86_400_000 },
  M5: { period: 5, lookbackMs: 5 * 86_400_000 },
  M15: { period: 7, lookbackMs: 10 * 86_400_000 },
  M30: { period: 8, lookbackMs: 14 * 86_400_000 },
  H1: { period: 9, lookbackMs: 25 * 86_400_000 },
  H4: { period: 10, lookbackMs: 60 * 86_400_000 },
  D1: { period: 12, lookbackMs: 240 * 86_400_000 },
};

type PlanTier = "pemula" | "pro" | "eksklusif" | "developer" | "admin";

interface Candle {
  ts: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface SwingPoint {
  idx: number;
  ts: number;
  price: number;
  kind: "HIGH" | "LOW";
}

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function parseList(raw: string): string[] {
  return Array.from(
    new Set(raw.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean)),
  );
}

function getAllowedOrigins(): Set<string> {
  const extra = parseList(Deno.env.get("EXTRA_ALLOWED_ORIGINS") || "").filter((o) =>
    /^https:\/\/[a-z0-9.-]+$/i.test(o),
  );
  return new Set([...BASE_ALLOWED_ORIGINS, ...extra]);
}

function corsFor(origin: string, allowed: Set<string>): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": allowed.has(origin) ? origin : BASE_ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function jsonResp(
  status: number,
  body: Record<string, unknown>,
  origin: string,
  allowed: Set<string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsFor(origin, allowed),
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

function adminHeaders(sbServiceKey: string, extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: sbServiceKey,
    "Content-Type": "application/json",
    ...(extra || {}),
  };
  if (!sbServiceKey.startsWith("sb_secret_")) {
    headers["Authorization"] = `Bearer ${sbServiceKey}`;
  }
  return headers;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

async function fetchWithTimeout(url: string, init: RequestInit, ms = 8000): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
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
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4).trim();
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder().decode(bytes));
    return typeof payload?.aal === "string" ? payload.aal : "";
  } catch {
    return "";
  }
}

function factorsHaveVerified(factors: unknown): boolean {
  return (
    Array.isArray(factors) &&
    factors.some((f) => f && typeof f === "object" && (f as { status?: unknown }).status === "verified")
  );
}

function mapRoleToTier(rawRole: string): PlanTier {
  const r = rawRole.trim().toLowerCase();
  if (r === "developer" || r === "dev") return "developer";
  if (r === "admin") return "admin";
  if (r === "eksklusif" || r === "exclusive" || r === "super_vip") return "eksklusif";
  if (r === "pro" || r === "vip") return "pro";
  return "pemula";
}

async function verifyUserAccess(authHeader: string): Promise<{ tier: PlanTier; userId: string }> {
  const sbUrl = (Deno.env.get("SUPABASE_URL") || "").trim().replace(/\/+$/, "");
  const sbAnonKey = (Deno.env.get("SUPABASE_ANON_KEY") || "").trim();
  const sbServiceKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  const authApiKey = sbServiceKey || sbAnonKey;

  if (!sbUrl || !authApiKey) {
    throw new HttpError(500, "Konfigurasi server belum lengkap.");
  }
  const m = authHeader.match(/^Bearer\s+(\S+)$/i);
  if (!m) throw new HttpError(401, "Login diperlukan.");
  const token = m[1];

  const authRes = await fetchWithTimeout(`${sbUrl}/auth/v1/user`, {
    method: "GET",
    headers: { apikey: authApiKey, Authorization: `Bearer ${token}` },
  });
  if (!authRes.ok) throw new HttpError(401, "Sesi tidak valid atau sudah berakhir.");

  const user = await authRes.json().catch(() => null);
  const userId = typeof user?.id === "string" ? user.id.trim() : "";
  if (!UUID_RE.test(userId)) throw new HttpError(401, "Identitas sesi tidak valid.");

  let hasMfa = false;
  if (Array.isArray(user?.factors)) {
    hasMfa = factorsHaveVerified(user.factors);
  } else if (sbServiceKey) {
    const fRes = await fetchWithTimeout(
      `${sbUrl}/auth/v1/admin/users/${encodeURIComponent(userId)}`,
      { method: "GET", headers: adminHeaders(sbServiceKey) },
    );
    if (!fRes.ok) throw new HttpError(503, "Gagal memverifikasi status 2FA.");
    const adminUser = await fRes.json().catch(() => null);
    hasMfa = factorsHaveVerified(adminUser?.factors);
  }
  if (hasMfa && decodeJwtAal(token) !== "aal2") {
    throw new HttpError(403, "Verifikasi 2FA (Google Authenticator) wajib diselesaikan.");
  }
  if (!sbServiceKey) throw new HttpError(500, "SUPABASE_SERVICE_ROLE_KEY belum tersedia.");

  const profRes = await fetchWithTimeout(
    `${sbUrl}/rest/v1/users_profile?id=eq.${encodeURIComponent(userId)}&select=id,role,plan_expires_at,is_active&limit=1`,
    { method: "GET", headers: adminHeaders(sbServiceKey) },
  );
  if (!profRes.ok) throw new HttpError(503, "Gagal memeriksa paket akun.");
  const rows = await profRes.json().catch(() => null);
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new HttpError(403, "Profil akun tidak ditemukan.");
  }
  const prof = rows[0] as {
    role?: string | null;
    plan_expires_at?: string | null;
    is_active?: boolean | null;
  };
  const role = String(prof.role || "").trim().toLowerCase();
  const tier = mapRoleToTier(role);
  if (tier !== "developer" && (prof.is_active === false || role === "banned" || role === "suspended")) {
    throw new HttpError(403, "Akun sedang dinonaktifkan.");
  }
  if (tier !== "developer" && tier !== "admin") {
    const expMs = prof.plan_expires_at ? Date.parse(String(prof.plan_expires_at)) : NaN;
    const activePlan = Number.isFinite(expMs) && expMs > Date.now();
    const legacyVip = role === "vip" && !prof.plan_expires_at;
    if (!legacyVip && !activePlan) {
      throw new HttpError(403, "Masa aktif paket kamu sudah berakhir.");
    }
  }
  return { tier, userId };
}

function normSymbol(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function normTimeframe(raw: string): string {
  const t = raw.trim().toUpperCase();
  const alias: Record<string, string> = {
    "1M": "M1",
    "5M": "M5",
    "15M": "M15",
    "30M": "M30",
    "1H": "H1",
    "4H": "H4",
    "1D": "D1",
  };
  const out = alias[t] || t;
  return TF_CONFIG[out] ? out : "M15";
}

function roundPx(val: number, digits: number): number {
  const f = Math.pow(10, digits);
  return Math.round(val * f) / f;
}

function calcEma(values: number[], period: number): number | null {
  if (values.length < period) return null;
  const k = 2 / (period + 1);
  let ema = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
  }
  return ema;
}

function calcAtr(candles: Candle[], period = 14): number | null {
  if (candles.length < period + 1) return null;
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const h = candles[i].high;
    const l = candles[i].low;
    const pc = candles[i - 1].close;
    trs.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
  }
  const recent = trs.slice(-period);
  return recent.reduce((a, b) => a + b, 0) / recent.length;
}

function computeIndicators(candles: Candle[], livePrice: number, digits: number) {
  const closes = candles.map((c) => c.close);
  const ema20Raw = calcEma(closes, 20);
  const ema50Raw = calcEma(closes, 50);
  const atrRaw = calcAtr(candles, 14);
  const atr = atrRaw && atrRaw > 0 ? atrRaw : Math.max(livePrice * 0.001, Math.pow(10, -digits) * 10);

  // 1) Swing highs/lows (konfirmasi 2 bar kiri & 2 bar kanan)
  const swings: SwingPoint[] = [];
  for (let i = 2; i < candles.length - 2; i++) {
    const c = candles[i];
    const isHigh =
      c.high >= candles[i - 1].high &&
      c.high > candles[i - 2].high &&
      c.high >= candles[i + 1].high &&
      c.high > candles[i + 2].high;
    const isLow =
      c.low <= candles[i - 1].low &&
      c.low < candles[i - 2].low &&
      c.low <= candles[i + 1].low &&
      c.low < candles[i + 2].low;
    if (isHigh) swings.push({ idx: i, ts: c.ts, price: c.high, kind: "HIGH" });
    if (isLow) swings.push({ idx: i, ts: c.ts, price: c.low, kind: "LOW" });
  }

  // 2) SNR (clustering swing levels)
  const clusterLevels = (levels: number[]): number[] => {
    const sorted = [...levels].sort((a, b) => a - b);
    const tol = atr * 0.3;
    const groups: number[][] = [];
    for (const lv of sorted) {
      const last = groups[groups.length - 1];
      if (!last || Math.abs(lv - last[last.length - 1]) > tol) groups.push([lv]);
      else last.push(lv);
    }
    return groups.map((g) => roundPx(g.reduce((a, b) => a + b, 0) / g.length, digits));
  };

  const rawRes = swings.filter((s) => s.kind === "HIGH" && s.price >= livePrice).map((s) => s.price);
  const rawSup = swings.filter((s) => s.kind === "LOW" && s.price <= livePrice).map((s) => s.price);
  const resistance = clusterLevels(rawRes).slice(0, 3);
  const support = clusterLevels(rawSup).reverse().slice(0, 3);

  // 3) FVG (3-candle imbalance, filter >= 0.15 ATR, cek yang belum terisi penuh)
  const fvgZones: Array<{ type: "BULLISH" | "BEARISH"; low: number; high: number; ts: number }> = [];
  for (let i = 2; i < candles.length; i++) {
    const a = candles[i - 2];
    const c = candles[i];
    if (c.low > a.high && c.low - a.high >= atr * 0.15) {
      const filled = candles.slice(i + 1).some((k) => k.low <= a.high);
      if (!filled) {
        fvgZones.push({ type: "BULLISH", low: roundPx(a.high, digits), high: roundPx(c.low, digits), ts: c.ts });
      }
    } else if (c.high < a.low && a.low - c.high >= atr * 0.15) {
      const filled = candles.slice(i + 1).some((k) => k.high >= a.low);
      if (!filled) {
        fvgZones.push({ type: "BEARISH", low: roundPx(c.high, digits), high: roundPx(a.low, digits), ts: c.ts });
      }
    }
  }

  // 4) SND (Supply & Demand: candle base sebelum displacement >= 1.2 ATR)
  const demandZones: Array<{ low: number; high: number; ts: number }> = [];
  const supplyZones: Array<{ low: number; high: number; ts: number }> = [];
  for (let i = 1; i < candles.length - 1; i++) {
    const base = candles[i];
    const move = candles[i + 1];
    const bodyMove = Math.abs(move.close - move.open);
    const bodyBase = Math.abs(base.close - base.open);
    if (bodyMove < atr * 1.2 || bodyBase > bodyMove * 0.6) continue;
    if (move.close > move.open) {
      const mitigated = candles.slice(i + 2).some((k) => k.close < base.low);
      if (!mitigated) {
        demandZones.push({ low: roundPx(base.low, digits), high: roundPx(Math.max(base.open, base.close), digits), ts: base.ts });
      }
    } else {
      const mitigated = candles.slice(i + 2).some((k) => k.close > base.high);
      if (!mitigated) {
        supplyZones.push({ low: roundPx(Math.min(base.open, base.close), digits), high: roundPx(base.high, digits), ts: base.ts });
      }
    }
  }

  // 5) OB (Order Block: candle lawan terakhir sebelum impuls >= 1.2 ATR)
  const obZones: Array<{ type: "BULLISH" | "BEARISH"; low: number; high: number; ts: number }> = [];
  for (let i = 1; i < candles.length - 1; i++) {
    const prev = candles[i];
    const disp = candles[i + 1];
    const bodyDisp = Math.abs(disp.close - disp.open);
    if (bodyDisp < atr * 1.2) continue;
    if (prev.close < prev.open && disp.close > disp.open && disp.close > prev.high) {
      const broken = candles.slice(i + 2).some((k) => k.close < prev.low);
      if (!broken) {
        obZones.push({ type: "BULLISH", low: roundPx(prev.low, digits), high: roundPx(prev.high, digits), ts: prev.ts });
      }
    } else if (prev.close > prev.open && disp.close < disp.open && disp.close < prev.low) {
      const broken = candles.slice(i + 2).some((k) => k.close > prev.high);
      if (!broken) {
        obZones.push({ type: "BEARISH", low: roundPx(prev.low, digits), high: roundPx(prev.high, digits), ts: prev.ts });
      }
    }
  }

  // 6) BOS & CHoCH (pelacakan struktur swing terkonfirmasi)
  let trend: "BULLISH" | "BEARISH" | "RANGING" = "RANGING";
  let lastSwingHigh: SwingPoint | null = null;
  let lastSwingLow: SwingPoint | null = null;
  let lastBos: { dir: "BULLISH" | "BEARISH"; level: number; ts: number } | null = null;
  let lastChoch: { dir: "BULLISH" | "BEARISH"; level: number; ts: number } | null = null;
  let sIdx = 0;

  for (let i = 0; i < candles.length; i++) {
    while (sIdx < swings.length && swings[sIdx].idx + 2 <= i) {
      const sp = swings[sIdx++];
      if (sp.kind === "HIGH") lastSwingHigh = sp;
      else lastSwingLow = sp;
    }
    const c = candles[i];
    if (lastSwingHigh && c.close > lastSwingHigh.price) {
      const ev = { dir: "BULLISH" as const, level: roundPx(lastSwingHigh.price, digits), ts: c.ts };
      if (trend === "BEARISH") lastChoch = ev;
      else if (trend === "BULLISH") lastBos = ev;
      trend = "BULLISH";
      lastSwingHigh = null;
    } else if (lastSwingLow && c.close < lastSwingLow.price) {
      const ev = { dir: "BEARISH" as const, level: roundPx(lastSwingLow.price, digits), ts: c.ts };
      if (trend === "BULLISH") lastChoch = ev;
      else if (trend === "BEARISH") lastBos = ev;
      trend = "BEARISH";
      lastSwingLow = null;
    }
  }

  const recent12 = candles.slice(-12);
  const first12 = recent12[0]?.close || livePrice;
  const changePct12 = first12 > 0 ? Number((((livePrice - first12) / first12) * 100).toFixed(3)) : 0;

  return {
    candles_summary: {
      count: candles.length,
      last_close: roundPx(candles[candles.length - 1].close, digits),
      change_pct_12: changePct12,
      ohlc_recent: recent12.map((k) => [
        k.ts,
        roundPx(k.open, digits),
        roundPx(k.high, digits),
        roundPx(k.low, digits),
        roundPx(k.close, digits),
        k.volume,
      ]),
    },
    indicators: {
      ema20: ema20Raw !== null ? roundPx(ema20Raw, digits) : null,
      ema50: ema50Raw !== null ? roundPx(ema50Raw, digits) : null,
      atr14: roundPx(atr, digits),
      structure_trend: trend,
      snr: { support, resistance },
      snd: {
        demand: demandZones.slice(-2),
        supply: supplyZones.slice(-2),
      },
      fvg: fvgZones.slice(-3),
      ob: obZones.slice(-3),
      bos: lastBos,
      choch: lastChoch,
    },
  };
}

class CtraderWsClient {
  private ws: WebSocket;
  private seq = 0;
  private pending = new Map<
    string,
    { resolve: (msg: Record<string, unknown>) => void; reject: (err: Error) => void; timer: number }
  >();
  private spotListeners: Array<(payload: Record<string, unknown>) => void> = [];
  private decoder = new TextDecoder();

  constructor(ws: WebSocket) {
    this.ws = ws;
    ws.binaryType = "arraybuffer";
    ws.onmessage = (ev) => {
      try {
        const text =
          typeof ev.data === "string"
            ? ev.data
            : ev.data instanceof ArrayBuffer
            ? this.decoder.decode(new Uint8Array(ev.data))
            : "";
        if (!text) return;
        const msg = JSON.parse(text) as Record<string, unknown>;
        const pt = Number(msg.payloadType);
        const cid = typeof msg.clientMsgId === "string" ? msg.clientMsgId : "";
        const payload = (msg.payload || {}) as Record<string, unknown>;

        if (pt === PT.SPOT_EVENT) {
          for (const fn of this.spotListeners) fn(payload);
          return;
        }
        if (cid && this.pending.has(cid)) {
          const item = this.pending.get(cid)!;
          clearTimeout(item.timer);
          this.pending.delete(cid);
          if (pt === PT.ERROR_RES) {
            const code = String(payload.errorCode || "ERROR");
            const desc = String(payload.description || "cTrader error");
            item.reject(new Error(`cTrader ${code}: ${desc}`));
          } else {
            item.resolve(msg);
          }
        }
      } catch {
        // Abaikan frame non-JSON
      }
    };
    ws.onerror = () => {
      this.failAll(new Error("Koneksi WebSocket cTrader gagal."));
    };
    ws.onclose = () => {
      this.failAll(new Error("Koneksi WebSocket cTrader tertutup."));
    };
  }

  private failAll(err: Error) {
    for (const [, item] of this.pending.entries()) {
      clearTimeout(item.timer);
      item.reject(err);
    }
    this.pending.clear();
  }

  static async connect(url: string, timeoutMs = 5000): Promise<CtraderWsClient> {
    return await new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      const timer = setTimeout(() => {
        try {
          ws.close();
        } catch {
          // ignore
        }
        reject(new Error("Timeout menghubungkan ke cTrader Open API."));
      }, timeoutMs);
      ws.onopen = () => {
        clearTimeout(timer);
        resolve(new CtraderWsClient(ws));
      };
      ws.onerror = () => {
        clearTimeout(timer);
        reject(new Error("Gagal membuka WebSocket ke Pepperstone cTrader."));
      };
    });
  }

  request(payloadType: number, payload: Record<string, unknown>, timeoutMs = 6000): Promise<Record<string, unknown>> {
    const cid = `gfx_${++this.seq}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(cid);
        reject(new Error(`Timeout cTrader payloadType=${payloadType}`));
      }, timeoutMs);
      this.pending.set(cid, { resolve, reject, timer });
      this.ws.send(JSON.stringify({ clientMsgId: cid, payloadType, payload }));
    });
  }

  waitForSpot(symbolId: number, timeoutMs = 2200): Promise<{ bid: number | null; ask: number | null }> {
    return new Promise((resolve) => {
      let done = false;
      const finish = (val: { bid: number | null; ask: number | null }) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        this.spotListeners = this.spotListeners.filter((f) => f !== listener);
        resolve(val);
      };
      const listener = (p: Record<string, unknown>) => {
        if (Number(p.symbolId) !== symbolId) return;
        const bid = p.bid !== undefined ? Number(p.bid) / PRICE_SCALE : NaN;
        const ask = p.ask !== undefined ? Number(p.ask) / PRICE_SCALE : NaN;
        if (Number.isFinite(bid) || Number.isFinite(ask)) {
          finish({
            bid: Number.isFinite(bid) && bid > 0 ? bid : null,
            ask: Number.isFinite(ask) && ask > 0 ? ask : null,
          });
        }
      };
      const timer = setTimeout(() => finish({ bid: null, ask: null }), timeoutMs);
      this.spotListeners.push(listener);
    });
  }

  close() {
    this.failAll(new Error("closed"));
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

async function fetchFromCtrader(symbol: string, timeframe: string) {
  const clientId = (Deno.env.get("CTRADER_CLIENT_ID") || "").trim();
  const clientSecret = (Deno.env.get("CTRADER_CLIENT_SECRET") || "").trim();
  const accessToken = (Deno.env.get("CTRADER_ACCESS_TOKEN") || "").trim();
  const wantedAcc = (Deno.env.get("CTRADER_ACCOUNT_ID") || "").trim();
  const envName = (Deno.env.get("CTRADER_ENV") || "demo").trim().toLowerCase();

  if (!clientId || !clientSecret || !accessToken) {
    throw new HttpError(503, "Secret CTRADER_CLIENT_ID / SECRET / ACCESS_TOKEN belum lengkap.");
  }

  const wsUrl = envName === "live"
    ? "wss://live.ctraderapi.com:5036"
    : "wss://demo.ctraderapi.com:5036";

  const client = await CtraderWsClient.connect(wsUrl, 6000);
  try {
    // 1) Application Auth
    await client.request(PT.APP_AUTH_REQ, { clientId, clientSecret });

    // 2) Resolve ctidTraderAccountId dari access token
    const accRes = await client.request(PT.GET_ACCOUNTS_REQ, { accessToken });
    const accList = ((accRes.payload as Record<string, unknown>)?.ctidTraderAccount || []) as Array<
      Record<string, unknown>
    >;
    if (!Array.isArray(accList) || accList.length === 0) {
      throw new HttpError(503, "Tidak ada akun cTrader yang terhubung ke CTRADER_ACCESS_TOKEN.");
    }
    const matched = accList.find(
      (a) =>
        wantedAcc &&
        (String(a.ctidTraderAccountId || "") === wantedAcc || String(a.traderLogin || "") === wantedAcc),
    ) || accList[0];
    const ctidTraderAccountId = Number(matched.ctidTraderAccountId);
    if (!Number.isFinite(ctidTraderAccountId) || ctidTraderAccountId <= 0) {
      throw new HttpError(503, "ctidTraderAccountId cTrader tidak valid.");
    }

    // 3) Account Auth
    await client.request(PT.ACC_AUTH_REQ, { ctidTraderAccountId, accessToken });

    // 4) Cari symbolId (normalisasi XAU/USD -> XAUUSD)
    const symRes = await client.request(PT.SYMBOLS_LIST_REQ, {
      ctidTraderAccountId,
      includeArchivedSymbols: false,
    });
    const symbols = ((symRes.payload as Record<string, unknown>)?.symbol || []) as Array<
      Record<string, unknown>
    >;
    const target = normSymbol(symbol);
    const symObj = symbols.find((s) => normSymbol(String(s.symbolName || "")) === target);
    if (!symObj) {
      throw new HttpError(404, `Symbol ${target} tidak ditemukan di akun Pepperstone cTrader ini.`);
    }
    const symbolId = Number(symObj.symbolId);

    // 5) Metadata digits & pipPosition
    let digits = target.includes("JPY") ? 3 : target.startsWith("XAU") ? 2 : target.startsWith("BTC") ? 2 : 5;
    let pipPosition = target.includes("JPY") ? 2 : target.startsWith("XAU") ? 1 : target.startsWith("BTC") ? 0 : 4;
    const detailRes = await client.request(PT.SYMBOL_BY_ID_REQ, {
      ctidTraderAccountId,
      symbolId: [symbolId],
    }).catch(() => null);
    const dSym = ((detailRes?.payload as Record<string, unknown>)?.symbol as Array<Record<string, unknown>>)?.[0];
    if (dSym) {
      if (Number.isFinite(Number(dSym.digits))) digits = Number(dSym.digits);
      if (Number.isFinite(Number(dSym.pipPosition))) pipPosition = Number(dSym.pipPosition);
    }

    // 6) Ambil 140 trendbars terbaru
    const tfCfg = TF_CONFIG[timeframe] || TF_CONFIG.M15;
    const toTs = Date.now();
    const fromTs = toTs - tfCfg.lookbackMs;
    const tbRes = await client.request(PT.TRENDBARS_REQ, {
      ctidTraderAccountId,
      period: tfCfg.period,
      fromTimestamp: fromTs,
      toTimestamp: toTs,
      symbolId,
      count: 140,
    });
    const rawBars = ((tbRes.payload as Record<string, unknown>)?.trendbar || []) as Array<
      Record<string, unknown>
    >;
    const candles: Candle[] = rawBars
      .map((b) => {
        const lowRaw = Number(b.low || 0);
        const low = lowRaw / PRICE_SCALE;
        const open = (lowRaw + Number(b.deltaOpen || 0)) / PRICE_SCALE;
        const high = (lowRaw + Number(b.deltaHigh || 0)) / PRICE_SCALE;
        const close = (lowRaw + Number(b.deltaClose || 0)) / PRICE_SCALE;
        const ts = Number(b.utcTimestampInMinutes || 0) * 60_000;
        const volume = Number(b.volume || 0);
        return { ts, open, high, low, close, volume };
      })
      .filter((c) => c.ts > 0 && c.close > 0 && c.high >= c.low)
      .sort((a, b) => a.ts - b.ts);

    if (candles.length < 30) {
      throw new HttpError(503, `Data candle ${target} (${timeframe}) dari cTrader belum mencukupi.`);
    }

    // 7) Ambil spot live bid/ask (maks tunggu 2.2 detik; fallback ke close bar terakhir)
    const spotPromise = client.waitForSpot(symbolId, 2200);
    await client.request(PT.SUB_SPOTS_REQ, { ctidTraderAccountId, symbolId: [symbolId] }).catch(() => null);
    const spot = await spotPromise;
    await client.request(PT.UNSUB_SPOTS_REQ, { ctidTraderAccountId, symbolId: [symbolId] }).catch(() => null);

    const lastClose = candles[candles.length - 1].close;
    const bid = spot.bid !== null ? roundPx(spot.bid, digits) : null;
    const ask = spot.ask !== null ? roundPx(spot.ask, digits) : null;
    const livePrice =
      bid !== null && ask !== null
        ? roundPx((bid + ask) / 2, digits)
        : bid !== null
        ? bid
        : ask !== null
        ? ask
        : roundPx(lastClose, digits);
    const pipSize = Math.pow(10, -pipPosition);
    const spreadPips =
      bid !== null && ask !== null && ask >= bid ? Number(((ask - bid) / pipSize).toFixed(2)) : null;

    const computed = computeIndicators(candles, livePrice, digits);
    const nowMs = Date.now();
    return {
      symbol: target,
      timeframe,
      source: bid !== null || ask !== null ? "pepperstone-ctrader-live" : "pepperstone-ctrader-trendbar",
      price: livePrice,
      bid,
      ask,
      spread_pips: spreadPips,
      timestamp_ms: nowMs,
      candles_summary: computed.candles_summary,
      indicators: computed.indicators,
      updated_at: new Date(nowMs).toISOString(),
    };
  } finally {
    client.close();
  }
}

async function readCachedSnapshot(symbol: string, timeframe: string) {
  const sbUrl = (Deno.env.get("SUPABASE_URL") || "").trim().replace(/\/+$/, "");
  const sbServiceKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  if (!sbUrl || !sbServiceKey) return null;
  const q =
    `${sbUrl}/rest/v1/ctrader_snapshots` +
    `?symbol=eq.${encodeURIComponent(symbol)}&timeframe=eq.${encodeURIComponent(timeframe)}&limit=1`;
  const res = await fetchWithTimeout(q, { method: "GET", headers: adminHeaders(sbServiceKey) }, 4000).catch(() => null);
  if (!res || !res.ok) return null;
  const rows = await res.json().catch(() => null);
  return Array.isArray(rows) && rows.length > 0 ? (rows[0] as Record<string, unknown>) : null;
}

async function saveSnapshot(row: Record<string, unknown>) {
  const sbUrl = (Deno.env.get("SUPABASE_URL") || "").trim().replace(/\/+$/, "");
  const sbServiceKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  if (!sbUrl || !sbServiceKey) return;
  await fetchWithTimeout(
    `${sbUrl}/rest/v1/ctrader_snapshots?on_conflict=symbol,timeframe`,
    {
      method: "POST",
      headers: adminHeaders(sbServiceKey, { Prefer: "resolution=merge-duplicates,return=minimal" }),
      body: JSON.stringify(row),
    },
    5000,
  ).catch(() => null);
}

function shapeForTier(row: Record<string, unknown>, tier: PlanTier, cached: boolean) {
  const tsMs = Number(row.timestamp_ms || 0);
  const ageSec = tsMs > 0 ? Math.max(0, Math.round((Date.now() - tsMs) / 1000)) : 0;
  const base = {
    source: row.source,
    symbol: row.symbol,
    timeframe: row.timeframe,
    price: row.price,
    bid: row.bid ?? null,
    ask: row.ask ?? null,
    spread_pips: row.spread_pips ?? null,
    timestamp_ms: tsMs,
    age_sec: ageSec,
    cached,
    fresh: ageSec <= 180,
  };
  if (tier === "pemula") {
    return base;
  }
  const rawInd = (row.indicators || {}) as Record<string, unknown>;
  if (tier === "pro") {
    return {
      ...base,
      candles_summary: row.candles_summary ?? null,
      indicators: {
        ema20: rawInd.ema20 ?? null,
        ema50: rawInd.ema50 ?? null,
        atr14: rawInd.atr14 ?? null,
        snr: rawInd.snr ?? null,
        snd: rawInd.snd ?? null,
      },
    };
  }
  return {
    ...base,
    candles_summary: row.candles_summary ?? null,
    indicators: rawInd,
  };
}

serve(async (req) => {
  const allowed = getAllowedOrigins();
  const origin = req.headers.get("Origin") || "";
  if (origin && !allowed.has(origin)) {
    return jsonResp(403, { ok: false, error: "Origin tidak diizinkan." }, origin, allowed);
  }
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsFor(origin, allowed) });
  }
  if (req.method !== "POST") {
    return jsonResp(405, { ok: false, error: "Gunakan POST." }, origin, allowed);
  }

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const svcKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
    const bearerTok = authHeader.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() || "";
    const isServiceCall = constantTimeEqual(bearerTok, svcKey);

    let tier: PlanTier = "developer";
    if (!isServiceCall) {
      const access = await verifyUserAccess(authHeader);
      tier = access.tier;
    }

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const symbol = normSymbol(String(body?.symbol || "XAUUSD"));
    const timeframe = normTimeframe(String(body?.timeframe || "M15"));
    const force = Boolean(body?.force) && (isServiceCall || tier === "developer" || tier === "admin");

    if (!symbol || symbol.length < 3 || symbol.length > 16) {
      return jsonResp(400, { ok: false, error: "Parameter symbol tidak valid." }, origin, allowed);
    }
    if (tier === "pemula" && !COMMODITY_SYMBOL_RE.test(symbol)) {
      return jsonResp(
        403,
        { ok: false, error: "Paket Pemula hanya mendukung 1 pair Komoditi." },
        origin,
        allowed,
      );
    }

    if (!force) {
      const cached = await readCachedSnapshot(symbol, timeframe);
      if (cached) {
        const ageSec = Math.round((Date.now() - Number(cached.timestamp_ms || 0)) / 1000);
        if (ageSec >= 0 && ageSec <= CACHE_FRESH_SEC) {
          return jsonResp(
            200,
            { ok: true, snapshot: shapeForTier(cached, tier, true) },
            origin,
            allowed,
          );
        }
      }
    }

    const fresh = await fetchFromCtrader(symbol, timeframe);
    await saveSnapshot(fresh);

    return jsonResp(
      200,
      { ok: true, snapshot: shapeForTier(fresh, tier, false) },
      origin,
      allowed,
    );
  } catch (err) {
    if (err instanceof HttpError) {
      return jsonResp(err.status, { ok: false, error: err.message }, origin, allowed);
    }
    const msg = err instanceof Error ? err.message : "Gagal mengambil snapshot cTrader.";
    console.error("ctrader-snapshot error:", msg);
    if (/TOKEN|ACCESS/i.test(msg)) {
      return jsonResp(
        503,
        { ok: false, error: "Token akses cTrader kedaluwarsa/tidak valid. Perbarui CTRADER_ACCESS_TOKEN di Secrets." },
        origin,
        allowed,
      );
    }
    return jsonResp(502, { ok: false, error: "Gagal membaca chart real-time Pepperstone cTrader." }, origin, allowed);
  }
});
