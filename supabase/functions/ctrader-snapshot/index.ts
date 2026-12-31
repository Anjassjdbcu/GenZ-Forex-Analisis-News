const BASE_ALLOWED_ORIGINS = [
  "https://www.officialzainstore.my.id",
  "https://officialzainstore.my.id",
];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TABLE_NAME_RE = /^[a-z_][a-z0-9_]{0,62}$/i;
const COMMODITY_SYMBOL_RE = /^(XAU|XAG|GOLD|SILVER|WTI|USOIL|UKOIL|BRENT|NGAS|XPT|XPD)/i;
const PRICE_SCALE = 100000;
const CACHE_FRESH_SEC = 20;

// Spotware cTrader Open API v2 JSON payloadType (port 5036)
const PT = {
  PROTO_ERROR_RES: 50,
  HEARTBEAT_EVENT: 51,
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

const TF_ALIAS: Record<string, string> = {
  "1": "M1",
  "1M": "M1",
  "5": "M5",
  "5M": "M5",
  "15": "M15",
  "15M": "M15",
  "30": "M30",
  "30M": "M30",
  "60": "H1",
  "1H": "H1",
  "240": "H4",
  "4H": "H4",
  "D": "D1",
  "1D": "D1",
};

type PlanTier = "pemula" | "pro" | "eksklusif" | "developer" | "admin";
type TimerHandle = ReturnType<typeof setTimeout>;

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

interface SpotQuote {
  bid: number | null;
  ask: number | null;
}

class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = "HTTP_ERROR") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

class CtraderError extends Error {
  stage: string;
  code: string;
  httpStatus: number;
  constructor(stage: string, code: string, message: string, httpStatus = 502) {
    super(message);
    this.stage = stage;
    this.code = code;
    this.httpStatus = httpStatus;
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

function getSnapshotTable(): string {
  const raw = (Deno.env.get("CTRADER_SNAPSHOT_TABLE") || "ctrader_snapshots").trim();
  return TABLE_NAME_RE.test(raw) ? raw : "ctrader_snapshots";
}

function redactSecrets(text: string): string {
  let out = String(text || "");
  for (
    const envKey of [
      "CTRADER_CLIENT_ID",
      "CTRADER_CLIENT_SECRET",
      "CTRADER_ACCESS_TOKEN",
      "CTRADER_REFRESH_TOKEN",
      "SUPABASE_SERVICE_ROLE_KEY",
    ]
  ) {
    const val = (Deno.env.get(envKey) || "").trim();
    if (val.length >= 6) {
      out = out.split(val).join("[REDACTED]");
    }
  }
  return out.slice(0, 260);
}

function sanitizeCode(raw: unknown): string {
  const s = String(raw || "ERROR").replace(/[^A-Z0-9_]/gi, "").toUpperCase().slice(0, 64);
  return s || "ERROR";
}

function httpStatusForCtraderCode(code: string): number {
  if (/TOKEN|ACCESS|AUTH|CREDENTIAL|OAUTH|ACCOUNT/.test(code)) return 503;
  if (/RATE|FREQUENCY|QUOTA/.test(code)) return 429;
  if (/NOT_FOUND/.test(code)) return 404;
  if (/INVALID/.test(code)) return 400;
  return 502;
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

function adminHeaders(
  sbServiceKey: string,
  extra?: Record<string, string>,
): Record<string, string> {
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

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  ms = 8000,
): Promise<Response> {
  const ctrl = new AbortController();
  const timer: TimerHandle = setTimeout(() => ctrl.abort(), ms);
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
    const payload = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    return typeof payload?.aal === "string" ? payload.aal : "";
  } catch {
    return "";
  }
}

function factorsHaveVerified(factors: unknown): boolean {
  return (
    Array.isArray(factors) &&
    factors.some(
      (f) => f && typeof f === "object" && (f as { status?: unknown }).status === "verified",
    )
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
    throw new HttpError(500, "Konfigurasi server belum lengkap.", "SERVER_CONFIG");
  }
  const m = authHeader.match(/^Bearer\s+(\S+)$/i);
  if (!m) throw new HttpError(401, "Login diperlukan.", "AUTH_REQUIRED");
  const token = m[1];

  const authRes = await fetchWithTimeout(`${sbUrl}/auth/v1/user`, {
    method: "GET",
    headers: { apikey: authApiKey, Authorization: `Bearer ${token}` },
  });
  if (!authRes.ok) throw new HttpError(401, "Sesi tidak valid atau sudah berakhir.", "INVALID_JWT");

  const user = await authRes.json().catch(() => null) as Record<string, unknown> | null;
  const userId = typeof user?.id === "string" ? user.id.trim() : "";
  if (!UUID_RE.test(userId)) {
    throw new HttpError(401, "Identitas sesi tidak valid.", "INVALID_USER_ID");
  }

  let hasMfa = false;
  if (Array.isArray(user?.factors)) {
    hasMfa = factorsHaveVerified(user.factors);
  } else if (sbServiceKey) {
    const fRes = await fetchWithTimeout(
      `${sbUrl}/auth/v1/admin/users/${encodeURIComponent(userId)}`,
      { method: "GET", headers: adminHeaders(sbServiceKey) },
    );
    if (!fRes.ok) {
      throw new HttpError(503, "Gagal memverifikasi status 2FA.", "MFA_CHECK_FAILED");
    }
    const adminUser = await fRes.json().catch(() => null) as Record<string, unknown> | null;
    hasMfa = factorsHaveVerified(adminUser?.factors);
  }
  if (hasMfa && decodeJwtAal(token) !== "aal2") {
    throw new HttpError(403, "Verifikasi 2FA (Google Authenticator) wajib diselesaikan.", "MFA_REQUIRED");
  }
  if (!sbServiceKey) {
    throw new HttpError(500, "SUPABASE_SERVICE_ROLE_KEY belum tersedia.", "SERVER_CONFIG");
  }

  const profRes = await fetchWithTimeout(
    `${sbUrl}/rest/v1/users_profile?id=eq.${encodeURIComponent(userId)}&select=id,role,plan_expires_at,is_active&limit=1`,
    { method: "GET", headers: adminHeaders(sbServiceKey) },
  );
  if (!profRes.ok) {
    throw new HttpError(503, "Gagal memeriksa paket akun.", "PROFILE_CHECK_FAILED");
  }
  const rows = await profRes.json().catch(() => null) as unknown;
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new HttpError(403, "Profil akun tidak ditemukan.", "PROFILE_NOT_FOUND");
  }
  const prof = rows[0] as {
    role?: string | null;
    plan_expires_at?: string | null;
    is_active?: boolean | null;
  };
  const role = String(prof.role || "").trim().toLowerCase();
  const tier = mapRoleToTier(role);
  if (tier !== "developer" && (prof.is_active === false || role === "banned" || role === "suspended")) {
    throw new HttpError(403, "Akun sedang dinonaktifkan.", "ACCOUNT_DISABLED");
  }
  if (tier !== "developer" && tier !== "admin") {
    const expMs = prof.plan_expires_at ? Date.parse(String(prof.plan_expires_at)) : NaN;
    const activePlan = Number.isFinite(expMs) && expMs > Date.now();
    const legacyVip = role === "vip" && !prof.plan_expires_at;
    if (!legacyVip && !activePlan) {
      throw new HttpError(403, "Masa aktif paket kamu sudah berakhir.", "PLAN_EXPIRED");
    }
  }
  return { tier, userId };
}

function normSymbol(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function parseTimeframeStrict(raw: unknown): string {
  if (raw === undefined || raw === null || raw === "") return "M15";
  if (typeof raw !== "string") {
    throw new HttpError(400, "Parameter timeframe harus berupa string.", "INVALID_TIMEFRAME");
  }
  const t = raw.trim().toUpperCase();
  const mapped = TF_ALIAS[t] || t;
  if (!TF_CONFIG[mapped]) {
    throw new HttpError(400, `Timeframe ${t} tidak didukung (gunakan M1/M5/M15/M30/H1/H4/D1).`, "INVALID_TIMEFRAME");
  }
  return mapped;
}

function isValidIntInRange(val: unknown, min: number, max: number): val is number {
  if (val === null || val === undefined || val === "") return false;
  const n = Number(val);
  return Number.isInteger(n) && n >= min && n <= max;
}

function roundPx(val: number, digits: number): number {
  const f = Math.pow(10, digits);
  const out = Math.round(val * f) / f;
  return Object.is(out, -0) ? 0 : out;
}

function calcEma(values: number[], period: number): number | null {
  if (values.length < period || period <= 0) return null;
  const k = 2 / (period + 1);
  let ema = 0;
  for (let i = 0; i < period; i++) ema += values[i];
  ema /= period;
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
  }
  return Number.isFinite(ema) ? ema : null;
}

// Wilder's RMA ATR(14) pada candle yang sudah close agar stabil & sejalan dengan TradingView
function calcAtrWilder(candles: Candle[], period = 14): number | null {
  if (candles.length < period + 1 || period <= 0) return null;
  const trs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const h = candles[i].high;
    const l = candles[i].low;
    const pc = candles[i - 1].close;
    const tr = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
    if (Number.isFinite(tr) && tr >= 0) trs.push(tr);
  }
  if (trs.length < period) return null;
  let rma = 0;
  for (let i = 0; i < period; i++) rma += trs[i];
  rma /= period;
  for (let i = period; i < trs.length; i++) {
    rma = (rma * (period - 1) + trs[i]) / period;
  }
  return Number.isFinite(rma) && rma > 0 ? rma : null;
}

function computeIndicators(candles: Candle[], livePrice: number, digits: number) {
  // Gunakan candle yang sudah close untuk konfirmasi pola/struktur (cegah repaint)
  const closed = candles.length >= 30 ? candles.slice(0, -1) : candles;
  const closesAll = candles.map((c) => c.close);
  const ema20Raw = calcEma(closesAll, 20);
  const ema50Raw = calcEma(closesAll, 50);
  const atrRaw = calcAtrWilder(closed, 14) ?? calcAtrWilder(candles, 14);
  const minUnit = Math.pow(10, -digits);
  const atr = atrRaw && atrRaw > 0 ? atrRaw : Math.max(livePrice * 0.001, minUnit * 10);

  // 1) Swing highs/lows (konfirmasi 2 bar kiri & 2 bar kanan pada candle close)
  const swings: SwingPoint[] = [];
  for (let i = 2; i < closed.length - 2; i++) {
    const c = closed[i];
    const isHigh =
      c.high >= closed[i - 1].high &&
      c.high > closed[i - 2].high &&
      c.high >= closed[i + 1].high &&
      c.high > closed[i + 2].high;
    const isLow =
      c.low <= closed[i - 1].low &&
      c.low < closed[i - 2].low &&
      c.low <= closed[i + 1].low &&
      c.low < closed[i + 2].low;
    if (isHigh) swings.push({ idx: i, ts: c.ts, price: c.high, kind: "HIGH" });
    if (isLow) swings.push({ idx: i, ts: c.ts, price: c.low, kind: "LOW" });
  }

  // 2) SNR (clustering berbasis anchor group[0] agar tidak terjadi chaining melebar)
  const clusterLevels = (levels: number[]): number[] => {
    const sorted = [...levels].sort((a, b) => a - b);
    const tol = atr * 0.3;
    const groups: number[][] = [];
    for (const lv of sorted) {
      const last = groups[groups.length - 1];
      if (!last || Math.abs(lv - last[0]) > tol) {
        groups.push([lv]);
      } else {
        last.push(lv);
      }
    }
    return groups.map((g) => roundPx(g.reduce((a, b) => a + b, 0) / g.length, digits));
  };

  const rawRes = swings.filter((s) => s.kind === "HIGH" && s.price >= livePrice).map((s) => s.price);
  const rawSup = swings.filter((s) => s.kind === "LOW" && s.price <= livePrice).map((s) => s.price);
  const resistance = clusterLevels(rawRes).slice(0, 3);
  const support = clusterLevels(rawSup).reverse().slice(0, 3);

  // 3) FVG (3-candle imbalance pada candle close, filter >= 0.15 ATR, belum terisi penuh)
  const fvgZones: Array<{ type: "BULLISH" | "BEARISH"; low: number; high: number; ts: number }> = [];
  for (let i = 2; i < closed.length; i++) {
    const a = closed[i - 2];
    const c = closed[i];
    if (c.low > a.high && c.low - a.high >= atr * 0.15) {
      const filled = closed.slice(i + 1).some((k) => k.low <= a.high);
      if (!filled) {
        fvgZones.push({
          type: "BULLISH",
          low: roundPx(a.high, digits),
          high: roundPx(c.low, digits),
          ts: c.ts,
        });
      }
    } else if (c.high < a.low && a.low - c.high >= atr * 0.15) {
      const filled = closed.slice(i + 1).some((k) => k.high >= a.low);
      if (!filled) {
        fvgZones.push({
          type: "BEARISH",
          low: roundPx(c.high, digits),
          high: roundPx(a.low, digits),
          ts: c.ts,
        });
      }
    }
  }

  // 4) SND (Supply & Demand: candle base sebelum displacement >= 1.2 ATR, terkonfirmasi close)
  const demandZones: Array<{ low: number; high: number; ts: number }> = [];
  const supplyZones: Array<{ low: number; high: number; ts: number }> = [];
  for (let i = 1; i < closed.length - 1; i++) {
    const base = closed[i];
    const move = closed[i + 1];
    const bodyMove = Math.abs(move.close - move.open);
    const bodyBase = Math.abs(base.close - base.open);
    if (bodyMove < atr * 1.2 || bodyBase > bodyMove * 0.6) continue;
    if (move.close > move.open) {
      const mitigated = closed.slice(i + 2).some((k) => k.close < base.low);
      const low = roundPx(base.low, digits);
      const high = roundPx(Math.max(base.open, base.close), digits);
      if (!mitigated && high >= low) {
        demandZones.push({ low, high, ts: base.ts });
      }
    } else {
      const mitigated = closed.slice(i + 2).some((k) => k.close > base.high);
      const low = roundPx(Math.min(base.open, base.close), digits);
      const high = roundPx(base.high, digits);
      if (!mitigated && high >= low) {
        supplyZones.push({ low, high, ts: base.ts });
      }
    }
  }

  // 5) OB (Order Block: candle lawan terakhir sebelum impuls >= 1.2 ATR, terkonfirmasi close)
  const obZones: Array<{ type: "BULLISH" | "BEARISH"; low: number; high: number; ts: number }> = [];
  for (let i = 1; i < closed.length - 1; i++) {
    const prev = closed[i];
    const disp = closed[i + 1];
    const bodyDisp = Math.abs(disp.close - disp.open);
    if (bodyDisp < atr * 1.2) continue;
    if (prev.close < prev.open && disp.close > disp.open && disp.close > prev.high) {
      const broken = closed.slice(i + 2).some((k) => k.close < prev.low);
      if (!broken) {
        obZones.push({
          type: "BULLISH",
          low: roundPx(prev.low, digits),
          high: roundPx(prev.high, digits),
          ts: prev.ts,
        });
      }
    } else if (prev.close > prev.open && disp.close < disp.open && disp.close < prev.low) {
      const broken = closed.slice(i + 2).some((k) => k.close > prev.high);
      if (!broken) {
        obZones.push({
          type: "BEARISH",
          low: roundPx(prev.low, digits),
          high: roundPx(prev.high, digits),
          ts: prev.ts,
        });
      }
    }
  }

  // 6) BOS & CHoCH (pelacakan swing terkonfirmasi; bersihkan BOS lama saat CHoCH membalik tren)
  let trend: "BULLISH" | "BEARISH" | "RANGING" = "RANGING";
  let lastSwingHigh: SwingPoint | null = null;
  let lastSwingLow: SwingPoint | null = null;
  let lastBos: { dir: "BULLISH" | "BEARISH"; level: number; ts: number } | null = null;
  let lastChoch: { dir: "BULLISH" | "BEARISH"; level: number; ts: number } | null = null;
  let sIdx = 0;

  for (let i = 0; i < closed.length; i++) {
    while (sIdx < swings.length && swings[sIdx].idx + 2 <= i) {
      const sp = swings[sIdx++];
      if (sp.kind === "HIGH") lastSwingHigh = sp;
      else lastSwingLow = sp;
    }
    const c = closed[i];
    if (lastSwingHigh && c.close > lastSwingHigh.price) {
      const ev = { dir: "BULLISH" as const, level: roundPx(lastSwingHigh.price, digits), ts: c.ts };
      if (trend === "BEARISH") {
        lastChoch = ev;
        lastBos = null;
      } else if (trend === "BULLISH") {
        lastBos = ev;
      }
      trend = "BULLISH";
      lastSwingHigh = null;
    } else if (lastSwingLow && c.close < lastSwingLow.price) {
      const ev = { dir: "BEARISH" as const, level: roundPx(lastSwingLow.price, digits), ts: c.ts };
      if (trend === "BULLISH") {
        lastChoch = ev;
        lastBos = null;
      } else if (trend === "BEARISH") {
        lastBos = ev;
      }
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
      closed_count: closed.length,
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
  private closed = false;
  private pending = new Map<
    string,
    { stage: string; resolve: (msg: Record<string, unknown>) => void; reject: (err: Error) => void; timer: TimerHandle }
  >();
  private spotListeners: Array<(payload: Record<string, unknown>) => void> = [];
  private decoder = new TextDecoder();

  constructor(ws: WebSocket) {
    this.ws = ws;
    ws.binaryType = "arraybuffer";
    ws.onmessage = (ev: MessageEvent) => {
      try {
        const text =
          typeof ev.data === "string"
            ? ev.data
            : ev.data instanceof ArrayBuffer
            ? this.decoder.decode(new Uint8Array(ev.data))
            : ArrayBuffer.isView(ev.data)
            ? this.decoder.decode(ev.data)
            : "";
        if (!text) return;
        const msg = JSON.parse(text) as Record<string, unknown>;
        const pt = Number(msg.payloadType);
        const cid = typeof msg.clientMsgId === "string" ? msg.clientMsgId : "";
        const payload = (msg.payload || {}) as Record<string, unknown>;

        if (pt === PT.HEARTBEAT_EVENT) return;
        if (pt === PT.SPOT_EVENT) {
          for (const fn of this.spotListeners) fn(payload);
          return;
        }
        if (pt === PT.ERROR_RES || pt === PT.PROTO_ERROR_RES) {
          const code = sanitizeCode(payload.errorCode);
          const desc = redactSecrets(String(payload.description || "cTrader protocol error"));
          if (cid && this.pending.has(cid)) {
            const item = this.pending.get(cid)!;
            clearTimeout(item.timer);
            this.pending.delete(cid);
            item.reject(new CtraderError(item.stage, code, `${code}: ${desc}`, httpStatusForCtraderCode(code)));
          } else {
            this.failAll(new CtraderError("PROTOCOL", code, `${code}: ${desc}`, httpStatusForCtraderCode(code)));
          }
          return;
        }
        if (cid && this.pending.has(cid)) {
          const item = this.pending.get(cid)!;
          clearTimeout(item.timer);
          this.pending.delete(cid);
          item.resolve(msg);
        }
      } catch {
        // Abaikan frame non-JSON
      }
    };
    ws.onerror = (ev: Event) => {
      const detail = redactSecrets((ev as ErrorEvent)?.message || "WS_ERROR");
      this.failAll(new CtraderError("CONNECT", "WS_ERROR", `WebSocket cTrader error: ${detail}`, 502));
    };
    ws.onclose = (ev: CloseEvent) => {
      this.closed = true;
      const reason = redactSecrets(ev.reason || "connection closed");
      this.failAll(
        new CtraderError("CONNECT", `WS_CLOSE_${ev.code || 0}`, `WebSocket tertutup (${ev.code}): ${reason}`, 502),
      );
    };
  }

  private failAll(err: Error) {
    for (const [, item] of this.pending.entries()) {
      clearTimeout(item.timer);
      item.reject(err);
    }
    this.pending.clear();
  }

  static connect(url: string, timeoutMs = 6000): Promise<CtraderWsClient> {
    return new Promise((resolve, reject) => {
      let settled = false;
      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch (err) {
        reject(
          new CtraderError(
            "CONNECT",
            "WS_INIT_FAILED",
            redactSecrets(err instanceof Error ? err.message : "Gagal membuat WebSocket."),
            502,
          ),
        );
        return;
      }
      const finishErr = (code: string, msg: string) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try {
          ws.close();
        } catch {
          // ignore
        }
        reject(new CtraderError("CONNECT", code, redactSecrets(msg), 502));
      };
      const timer: TimerHandle = setTimeout(() => {
        finishErr("WS_CONNECT_TIMEOUT", "Timeout membuka koneksi WebSocket ke Pepperstone cTrader.");
      }, timeoutMs);
      ws.onopen = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(new CtraderWsClient(ws));
      };
      ws.onerror = (ev: Event) => {
        const msg = (ev as ErrorEvent)?.message || "Gagal membuka WebSocket (TLS/port 5036/jaringan).";
        finishErr("WS_CONNECT_ERROR", msg);
      };
      ws.onclose = (ev: CloseEvent) => {
        finishErr(`WS_CLOSE_${ev.code || 0}`, ev.reason || "Koneksi WebSocket langsung tertutup.");
      };
    });
  }

  request(
    stage: string,
    payloadType: number,
    payload: Record<string, unknown>,
    timeoutMs = 6000,
  ): Promise<Record<string, unknown>> {
    if (this.closed || this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new CtraderError(stage, "WS_NOT_OPEN", "Koneksi WebSocket belum siap/sudah tertutup.", 502));
    }
    const cid = `gfx_${++this.seq}`;
    return new Promise((resolve, reject) => {
      const timer: TimerHandle = setTimeout(() => {
        this.pending.delete(cid);
        reject(new CtraderError(stage, `TIMEOUT_${payloadType}`, `Timeout cTrader pada tahap ${stage}.`, 502));
      }, timeoutMs);
      this.pending.set(cid, { stage, resolve, reject, timer });
      try {
        this.ws.send(JSON.stringify({ clientMsgId: cid, payloadType, payload }));
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(cid);
        reject(
          new CtraderError(
            stage,
            "WS_SEND_FAILED",
            redactSecrets(err instanceof Error ? err.message : "Gagal mengirim frame WebSocket."),
            502,
          ),
        );
      }
    });
  }

  createSpotWaiter(symbolId: number, maxWaitMs = 2200, pairGraceMs = 350): {
    promise: Promise<SpotQuote>;
    cancel: () => void;
  } {
    let done = false;
    let bid: number | null = null;
    let ask: number | null = null;
    let graceTimer: TimerHandle | null = null;
    let maxTimer: TimerHandle | null = null;
    let resolveFn: ((q: SpotQuote) => void) | null = null;

    const cleanup = () => {
      if (graceTimer !== null) {
        clearTimeout(graceTimer);
        graceTimer = null;
      }
      if (maxTimer !== null) {
        clearTimeout(maxTimer);
        maxTimer = null;
      }
      this.spotListeners = this.spotListeners.filter((f) => f !== listener);
    };

    const finish = () => {
      if (done) return;
      done = true;
      cleanup();
      if (resolveFn) resolveFn({ bid, ask });
    };

    const listener = (p: Record<string, unknown>) => {
      if (done || Number(p.symbolId) !== symbolId) return;
      if (p.bid !== undefined && p.bid !== null) {
        const b = Number(p.bid) / PRICE_SCALE;
        if (Number.isFinite(b) && b > 0) bid = b;
      }
      if (p.ask !== undefined && p.ask !== null) {
        const a = Number(p.ask) / PRICE_SCALE;
        if (Number.isFinite(a) && a > 0) ask = a;
      }
      if (bid !== null && ask !== null) {
        finish();
      } else if ((bid !== null || ask !== null) && graceTimer === null) {
        graceTimer = setTimeout(finish, pairGraceMs);
      }
    };

    const promise = new Promise<SpotQuote>((resolve) => {
      resolveFn = resolve;
      this.spotListeners.push(listener);
      maxTimer = setTimeout(finish, maxWaitMs);
    });

    return { promise, cancel: finish };
  }

  close() {
    this.closed = true;
    this.spotListeners = [];
    this.failAll(new CtraderError("CONNECT", "WS_CLOSED", "closed", 502));
    try {
      if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
        this.ws.close();
      }
    } catch {
      // ignore
    }
  }
}

function resolveCtraderEndpoint(): { envName: "live" | "demo"; isLiveEnv: boolean; wsUrl: string } {
  const rawEnv = (Deno.env.get("CTRADER_ENV") || "demo").trim().toLowerCase();
  let envName: "live" | "demo";
  if (rawEnv === "live" || rawEnv === "prod" || rawEnv === "production" || rawEnv === "real") {
    envName = "live";
  } else if (rawEnv === "demo" || rawEnv === "sandbox" || rawEnv === "") {
    envName = "demo";
  } else {
    throw new CtraderError(
      "CONFIG",
      "INVALID_CTRADER_ENV",
      `CTRADER_ENV='${rawEnv}' tidak dikenali (gunakan 'demo' atau 'live').`,
      503,
    );
  }
  const overrideWs = (Deno.env.get("CTRADER_WS_URL") || "").trim();
  const wsUrl =
    /^wss:\/\/[a-z0-9.-]+\.ctraderapi\.com:5036$/i.test(overrideWs)
      ? overrideWs
      : envName === "live"
      ? "wss://live.ctraderapi.com:5036"
      : "wss://demo.ctraderapi.com:5036";
  return { envName, isLiveEnv: envName === "live", wsUrl };
}

function matchSymbolRecord(
  symbols: Array<Record<string, unknown>>,
  target: string,
): Record<string, unknown> | undefined {
  const exact = symbols.find((s) => normSymbol(String(s.symbolName || "")) === target);
  if (exact) return exact;

  // Tangani suffix broker Pepperstone seperti XAUUSD.r, XAUUSD.p, XAUUSD-VIP
  const prefixed = symbols.find((s) => {
    const raw = String(s.symbolName || "").trim().toUpperCase();
    const base = raw.split(/[.\-_]/)[0] || "";
    return normSymbol(base) === target;
  });
  if (prefixed) return prefixed;

  const aliases: Record<string, string[]> = {
    XAUUSD: ["GOLD"],
    XAGUSD: ["SILVER"],
    GOLD: ["XAUUSD"],
    SILVER: ["XAGUSD"],
  };
  for (const alt of aliases[target] || []) {
    const found = symbols.find((s) => {
      const raw = String(s.symbolName || "").trim().toUpperCase();
      return normSymbol(raw) === alt || normSymbol(raw.split(/[.\-_]/)[0] || "") === alt;
    });
    if (found) return found;
  }
  return undefined;
}

async function fetchFromCtrader(
  symbol: string,
  timeframe: string,
  ep: { envName: "live" | "demo"; isLiveEnv: boolean; wsUrl: string },
) {
  const clientId = (Deno.env.get("CTRADER_CLIENT_ID") || "").trim();
  const clientSecret = (Deno.env.get("CTRADER_CLIENT_SECRET") || "").trim();
  const accessToken = (Deno.env.get("CTRADER_ACCESS_TOKEN") || "").trim();
  const wantedAcc = (Deno.env.get("CTRADER_ACCOUNT_ID") || "").trim();

  if (!clientId || !clientSecret || !accessToken) {
    throw new CtraderError(
      "CONFIG",
      "MISSING_CTRADER_SECRETS",
      "Secret CTRADER_CLIENT_ID / CTRADER_CLIENT_SECRET / CTRADER_ACCESS_TOKEN belum lengkap.",
      503,
    );
  }

  const client = await CtraderWsClient.connect(ep.wsUrl, 6000);
  try {
    // 1) Application Auth
    await client.request("APP_AUTH", PT.APP_AUTH_REQ, { clientId, clientSecret });

    // 2) Resolve ctidTraderAccountId (validasi cocok dengan CTRADER_ENV live/demo)
    const accRes = await client.request("GET_ACCOUNTS", PT.GET_ACCOUNTS_REQ, { accessToken });
    const accList = ((accRes.payload as Record<string, unknown>)?.ctidTraderAccount || []) as Array<
      Record<string, unknown>
    >;
    if (!Array.isArray(accList) || accList.length === 0) {
      throw new CtraderError(
        "GET_ACCOUNTS",
        "NO_LINKED_ACCOUNTS",
        "Tidak ada akun cTrader yang terhubung ke CTRADER_ACCESS_TOKEN.",
        503,
      );
    }

    let matched: Record<string, unknown> | undefined;
    if (wantedAcc) {
      matched = accList.find(
        (a) =>
          String(a.ctidTraderAccountId || "") === wantedAcc ||
          String(a.traderLogin || "") === wantedAcc,
      );
      if (!matched) {
        throw new CtraderError(
          "GET_ACCOUNTS",
          "ACCOUNT_NOT_FOUND",
          "CTRADER_ACCOUNT_ID tidak ditemukan pada access token ini.",
          503,
        );
      }
      const accIsLive = matched.isLive === true;
      if (accIsLive !== ep.isLiveEnv) {
        throw new CtraderError(
          "GET_ACCOUNTS",
          "ACCOUNT_ENV_MISMATCH",
          `Akun adalah ${accIsLive ? "live" : "demo"}, tetapi CTRADER_ENV disetel ke ${ep.envName}.`,
          503,
        );
      }
    } else {
      const envMatches = accList.filter((a) => (a.isLive === true) === ep.isLiveEnv);
      if (envMatches.length === 0) {
        throw new CtraderError(
          "GET_ACCOUNTS",
          "NO_ACCOUNT_FOR_ENV",
          `Tidak ada akun cTrader untuk CTRADER_ENV=${ep.envName}.`,
          503,
        );
      }
      matched =
        envMatches.find((a) =>
          String(a.brokerTitleShort || a.brokerName || "").toLowerCase().includes("pepperstone"),
        ) || envMatches[0];
    }

    const ctidTraderAccountId = Number(matched.ctidTraderAccountId);
    if (!Number.isFinite(ctidTraderAccountId) || ctidTraderAccountId <= 0) {
      throw new CtraderError("GET_ACCOUNTS", "INVALID_ACCOUNT_ID", "ctidTraderAccountId cTrader tidak valid.", 503);
    }

    // 3) Account Auth
    await client.request("ACC_AUTH", PT.ACC_AUTH_REQ, { ctidTraderAccountId, accessToken });

    // 4) Cari symbolId
    const symRes = await client.request("SYMBOLS_LIST", PT.SYMBOLS_LIST_REQ, {
      ctidTraderAccountId,
      includeArchivedSymbols: false,
    });
    const symbols = ((symRes.payload as Record<string, unknown>)?.symbol || []) as Array<
      Record<string, unknown>
    >;
    const target = normSymbol(symbol);
    const symObj = matchSymbolRecord(symbols, target);
    if (!symObj) {
      throw new CtraderError(
        "SYMBOLS_LIST",
        "SYMBOL_NOT_FOUND",
        `Symbol ${target} tidak ditemukan di akun Pepperstone cTrader ini.`,
        404,
      );
    }
    const symbolId = Number(symObj.symbolId);
    if (!Number.isFinite(symbolId) || symbolId <= 0) {
      throw new CtraderError("SYMBOLS_LIST", "INVALID_SYMBOL_ID", `symbolId untuk ${target} tidak valid.`, 502);
    }

    // 5) Metadata digits & pipPosition (validasi ketat terhadap null/string kosong)
    let digits = target.includes("JPY") ? 3 : target.startsWith("XAU") ? 2 : target.startsWith("BTC") ? 2 : 5;
    let pipPosition = target.includes("JPY") ? 2 : target.startsWith("XAU") ? 1 : target.startsWith("BTC") ? 0 : 4;
    const detailRes = await client
      .request("SYMBOL_BY_ID", PT.SYMBOL_BY_ID_REQ, {
        ctidTraderAccountId,
        symbolId: [symbolId],
      })
      .catch(() => null);
    const dSym = ((detailRes?.payload as Record<string, unknown>)?.symbol as Array<Record<string, unknown>>)?.[0];
    if (dSym) {
      if (isValidIntInRange(dSym.digits, 0, 8)) digits = Number(dSym.digits);
      if (isValidIntInRange(dSym.pipPosition, 0, 8)) pipPosition = Number(dSym.pipPosition);
    }

    // 6) Ambil trendbars (retry 1x tanpa count jika gateway menolak INVALID_REQUEST)
    const tfCfg = TF_CONFIG[timeframe] || TF_CONFIG.M15;
    const toTs = Date.now();
    const fromTs = toTs - tfCfg.lookbackMs;
    let tbRes: Record<string, unknown>;
    try {
      tbRes = await client.request("TRENDBARS", PT.TRENDBARS_REQ, {
        ctidTraderAccountId,
        period: tfCfg.period,
        fromTimestamp: fromTs,
        toTimestamp: toTs,
        symbolId,
        count: 160,
      });
    } catch (err) {
      if (err instanceof CtraderError && /INVALID/.test(err.code)) {
        tbRes = await client.request("TRENDBARS", PT.TRENDBARS_REQ, {
          ctidTraderAccountId,
          period: tfCfg.period,
          fromTimestamp: fromTs,
          toTimestamp: toTs,
          symbolId,
        });
      } else {
        throw err;
      }
    }

    const rawBars = ((tbRes.payload as Record<string, unknown>)?.trendbar || []) as Array<
      Record<string, unknown>
    >;
    const byTs = new Map<number, Candle>();
    for (const b of rawBars) {
      const lowRaw = Number(b.low);
      const tsMin = Number(b.utcTimestampInMinutes);
      if (!Number.isFinite(lowRaw) || lowRaw <= 0 || !Number.isFinite(tsMin) || tsMin <= 0) continue;
      const low = lowRaw / PRICE_SCALE;
      const open = (lowRaw + Number(b.deltaOpen || 0)) / PRICE_SCALE;
      const high = (lowRaw + Number(b.deltaHigh || 0)) / PRICE_SCALE;
      const close = (lowRaw + Number(b.deltaClose || 0)) / PRICE_SCALE;
      const volume = Math.max(0, Number(b.volume || 0) || 0);
      if (
        Number.isFinite(open) &&
        Number.isFinite(high) &&
        Number.isFinite(close) &&
        close > 0 &&
        high >= low &&
        high >= open &&
        high >= close &&
        low <= open &&
        low <= close
      ) {
        const ts = tsMin * 60_000;
        byTs.set(ts, { ts, open, high, low, close, volume });
      }
    }
    const candles = Array.from(byTs.values())
      .sort((a, b) => a.ts - b.ts)
      .slice(-140);

    if (candles.length < 30) {
      throw new CtraderError(
        "TRENDBARS",
        "INSUFFICIENT_CANDLES",
        `Data candle ${target} (${timeframe}) belum mencukupi (${candles.length} bar).`,
        503,
      );
    }

    // 7) Ambil spot live bid/ask (gabungkan tik parsial, batal instan bila subscribe ditolak)
    const waiter = client.createSpotWaiter(symbolId, 2200, 350);
    let subscribed = false;
    try {
      const subOk = await client
        .request("SPOT", PT.SUB_SPOTS_REQ, { ctidTraderAccountId, symbolId: [symbolId] }, 3500)
        .then(() => true)
        .catch(() => false);
      subscribed = subOk;
      if (!subOk) waiter.cancel();
    } catch {
      waiter.cancel();
    }
    const spot = await waiter.promise;
    if (subscribed) {
      await client
        .request("SPOT", PT.UNSUB_SPOTS_REQ, { ctidTraderAccountId, symbolId: [symbolId] }, 2000)
        .catch(() => null);
    }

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
  const table = getSnapshotTable();
  if (!sbUrl || !sbServiceKey) return null;
  const q =
    `${sbUrl}/rest/v1/${encodeURIComponent(table)}` +
    `?symbol=eq.${encodeURIComponent(symbol)}&timeframe=eq.${encodeURIComponent(timeframe)}&limit=1`;
  const res = await fetchWithTimeout(q, { method: "GET", headers: adminHeaders(sbServiceKey) }, 4000).catch(
    () => null,
  );
  if (!res || !res.ok) return null;
  const rows = await res.json().catch(() => null);
  return Array.isArray(rows) && rows.length > 0 ? (rows[0] as Record<string, unknown>) : null;
}

async function saveSnapshot(row: Record<string, unknown>): Promise<{ saved: boolean; error?: string }> {
  const sbUrl = (Deno.env.get("SUPABASE_URL") || "").trim().replace(/\/+$/, "");
  const sbServiceKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  const table = getSnapshotTable();
  if (!sbUrl || !sbServiceKey) {
    return { saved: false, error: "SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY belum tersedia." };
  }
  try {
    const res = await fetchWithTimeout(
      `${sbUrl}/rest/v1/${encodeURIComponent(table)}?on_conflict=symbol,timeframe`,
      {
        method: "POST",
        headers: adminHeaders(sbServiceKey, { Prefer: "resolution=merge-duplicates,return=minimal" }),
        body: JSON.stringify(row),
      },
      5000,
    );
    if (!res.ok) {
      const errBody = redactSecrets(await res.text().catch(() => ""));
      return { saved: false, error: `HTTP ${res.status} simpan ${table}: ${errBody}` };
    }
    return { saved: true };
  } catch (err) {
    return {
      saved: false,
      error: redactSecrets(err instanceof Error ? err.message : "Gagal menyimpan snapshot."),
    };
  }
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

Deno.serve(async (req: Request): Promise<Response> => {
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

  let canSeeDiag = false;
  let diagEnv = "";
  let diagWsHost = "";

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const apiKeyHeader = (req.headers.get("apikey") || "").trim();
    const svcKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
    const bearerTok = authHeader.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() || "";
    const isServiceCall =
      constantTimeEqual(bearerTok, svcKey) || constantTimeEqual(apiKeyHeader, svcKey);

    let tier: PlanTier = "developer";
    if (!isServiceCall) {
      const access = await verifyUserAccess(authHeader);
      tier = access.tier;
    }
    canSeeDiag = isServiceCall || tier === "developer" || tier === "admin";

    const rawText = await req.text();
    let body: Record<string, unknown> = {};
    if (rawText.trim()) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return jsonResp(400, { ok: false, error: "Body JSON tidak valid." }, origin, allowed);
      }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return jsonResp(400, { ok: false, error: "Body JSON harus berupa objek." }, origin, allowed);
      }
      body = parsed as Record<string, unknown>;
    }

    if (body.symbol !== undefined && typeof body.symbol !== "string") {
      return jsonResp(400, { ok: false, error: "Parameter symbol harus berupa string." }, origin, allowed);
    }
    const symbol = normSymbol(body.symbol !== undefined ? body.symbol : "XAUUSD");
    const timeframe = parseTimeframeStrict(body.timeframe);
    const force = Boolean(body.force) && canSeeDiag;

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
            { ok: true, snapshot_saved: true, snapshot: shapeForTier(cached, tier, true) },
            origin,
            allowed,
          );
        }
      }
    }

    const ep = resolveCtraderEndpoint();
    diagEnv = ep.envName;
    diagWsHost = ep.wsUrl;

    const fresh = await fetchFromCtrader(symbol, timeframe, ep);
    const saveRes = await saveSnapshot(fresh);
    if (!saveRes.saved) {
      console.error("ctrader-snapshot save error:", saveRes.error || "unknown");
    }

    const respPayload: Record<string, unknown> = {
      ok: true,
      snapshot_saved: saveRes.saved,
      snapshot: shapeForTier(fresh, tier, false),
    };
    if (!saveRes.saved && canSeeDiag && saveRes.error) {
      respPayload.save_error = saveRes.error;
    }
    return jsonResp(200, respPayload, origin, allowed);
  } catch (err) {
    if (err instanceof HttpError) {
      return jsonResp(
        err.status,
        canSeeDiag ? { ok: false, error: err.message, code: err.code } : { ok: false, error: err.message },
        origin,
        allowed,
      );
    }
    if (err instanceof CtraderError) {
      const safeMsg = redactSecrets(err.message);
      console.error(
        "ctrader-snapshot error:",
        JSON.stringify({ stage: err.stage, code: err.code, env: diagEnv, msg: safeMsg }),
      );
      if (canSeeDiag) {
        return jsonResp(
          err.httpStatus,
          {
            ok: false,
            error: safeMsg,
            stage: err.stage,
            code: err.code,
            env: diagEnv || undefined,
            wsHost: diagWsHost || undefined,
          },
          origin,
          allowed,
        );
      }
      const userMsg = err.httpStatus === 503
        ? "Koneksi/token Pepperstone cTrader sedang bermasalah."
        : "Gagal membaca chart real-time Pepperstone cTrader.";
      return jsonResp(err.httpStatus, { ok: false, error: userMsg }, origin, allowed);
    }
    const safeMsg = redactSecrets(err instanceof Error ? err.message : "Unhandled error");
    console.error("ctrader-snapshot error:", JSON.stringify({ stage: "UNKNOWN", msg: safeMsg }));
    return jsonResp(
      502,
      canSeeDiag
        ? { ok: false, error: safeMsg, stage: "UNKNOWN", code: "UNHANDLED" }
        : { ok: false, error: "Gagal membaca chart real-time Pepperstone cTrader." },
      origin,
      allowed,
    );
  }
});
