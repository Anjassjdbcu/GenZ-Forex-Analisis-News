import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const BASE_ALLOWED_ORIGINS = [
  "https://www.officialzainstore.my.id",
  "https://officialzainstore.my.id",
];

const NVIDIA_ENDPOINT = "https://integrate.api.nvidia.com/v1/chat/completions";
const OPENROUTER_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_REFERER = "https://officialzainstore.my.id";
const OPENROUTER_TITLE = "GenZ Forex OmniRoute";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NVIDIA_MODEL_RE = /^nvidia\/[a-z0-9._:-]+$/i;
const SAFE_MODEL_RE = /^[a-z0-9._-]+\/[a-z0-9._:-]+$/i;
const COMMODITY_SYMBOL_RE = /^(XAU|XAG|GOLD|SILVER|WTI|USOIL|UKOIL|BRENT|NGAS|XPT|XPD)/i;
const TABLE_NAME_RE = /^[a-z_][a-z0-9_]*$/i;

const EXPOSE_HEADERS = [
  "X-OmniRoute-Provider",
  "X-OmniRoute-Module",
  "X-OmniRoute-Family",
  "X-OmniRoute-Model",
  "X-OmniRoute-Key-Slot",
  "X-OmniRoute-Attempt",
  "X-OmniRoute-Tier",
  "X-OmniRoute-Locked-Native",
  "X-OmniRoute-Degraded-Backup",
  "X-OmniRoute-Fallback-From",
].join(", ");

type PlanTier = "pemula" | "pro" | "eksklusif" | "developer" | "admin";
type OmniModule =
  | "news"
  | "calendar"
  | "chart"
  | "signal"
  | "indicator"
  | "summary"
  | "cs"
  | "code";
type ProviderName = "nvidia" | "openrouter";
type ModelFamily = "nvidia" | "claude" | "grok" | "gpt";
type Bias = "BUY" | "SELL" | "NEUTRAL";

interface KeyEntry {
  id: string;
  key: string;
  slot?: number;
}

interface ChatMessage {
  role: string;
  content: string;
}

interface UserAccess {
  userId: string;
  role: string;
  tier: PlanTier;
}

interface RouteTarget {
  provider: ProviderName;
  family: ModelFamily;
  model: string;
  preferredSlot?: number;
  slotOrder?: number[];
  maxTokensCap?: number;
  sendLowEffort?: boolean;
  isFree?: boolean;
  fastProviderSort?: boolean;
}

interface CallResult {
  ok: boolean;
  status: number;
  text: string;
  error: string;
  provider: ProviderName | "";
  family: ModelFamily | "";
  model: string;
  keySlot: string;
  attempt: number;
  degradedBackup: boolean;
  fallbackFrom: string;
}

interface CtraderSnapshot {
  source: string;
  symbol: string;
  timeframe: string;
  price: number;
  bid: number | null;
  ask: number | null;
  spread_pips: number | null;
  timestamp_ms: number;
  age_sec: number;
  fresh: boolean;
  max_age_sec: number;
  candles_summary: unknown;
  indicators: Record<string, unknown>;
}

interface PillarVote {
  pillar: "news" | "chart_pattern" | "quick_signal";
  bias: Bias;
  confidence: number;
  reason: string;
  entry: number | null;
  sl: number | null;
  tp: number | null;
  zones: Record<string, unknown> | null;
  meta: {
    ok: boolean;
    provider: string;
    family: string;
    model: string;
    key_slot: string;
    degraded_backup: boolean;
    error?: string;
  };
}

// 4 slot All-in Nvidia: setiap slot OpenRouter dipasangkan dengan Nvidia
const SLOT_FAMILIES: Record<number, ModelFamily[]> = {
  1: ["claude", "nvidia"],
  2: ["grok", "nvidia"],
  3: ["gpt", "nvidia"],
  4: ["nvidia"],
};

const PEMULA_LOCKED_EXPLICIT = new Set<OmniModule>([
  "news",
  "calendar",
  "chart",
  "indicator",
  "code",
]);

// State in-memory per isolate (0 query DB, 0 token saat idle)
const keyCooldowns = new Map<string, number>();
const rrCursors = new Map<string, number>();
let openrouterAccountCooldownUntil = 0; // 1 akun OpenRouter: saldo 402 berlaku untuk seluruh key 1-4
let openrouterFreeDailyCooldownUntil = 0; // Limit harian :free berlaku bersama di 1 akun OpenRouter

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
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
    "Access-Control-Expose-Headers": EXPOSE_HEADERS,
    "Vary": "Origin",
  };
}

function jsonResp(
  status: number,
  body: Record<string, unknown>,
  origin: string,
  allowed: Set<string>,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsFor(origin, allowed),
      "Content-Type": "application/json; charset=utf-8",
      ...(extraHeaders || {}),
    },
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

function dedupe(items: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of items) {
    const val = raw.trim();
    if (!val || seen.has(val)) continue;
    seen.add(val);
    out.push(val);
  }
  return out;
}

function parseList(raw: string): string[] {
  return dedupe(raw.split(/[\s,;]+/));
}

function redactSecrets(text: string): string {
  return text
    .replace(/nvapi-[A-Za-z0-9_-]+/g, "[REDACTED]")
    .replace(/sk-or-(?:v1-)?[A-Za-z0-9._-]+/g, "[REDACTED]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
}

function constantTimeEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let j = 0; j < ab.length; j++) diff |= ab[j] ^ bb[j];
  return diff === 0;
}

function envModel(envName: string, fallback: string): string {
  const v = (Deno.env.get(envName) || "").trim();
  return v && SAFE_MODEL_RE.test(v) ? v : fallback;
}

function getModels() {
  return {
    nimNews: envModel("NIM_MODEL_NEWS", "nvidia/nemotron-3.5-lightning"),
    nimFast: envModel("NIM_MODEL_FAST", "nvidia/nemotron-3.5-bolt-e4b"),
    nimMain: envModel("NIM_MODEL_MAIN", "nvidia/nemotron-3.5-lightning"),
    nvOrFree: envModel("OR_MODEL_NV_FREE", "nvidia/nemotron-3.5-lightning:free"),
    nvOrPaid: envModel("OR_MODEL_NV_PAID", "nvidia/nemotron-3.5-lightning"),
    claudeFast: envModel("OR_MODEL_CLAUDE_FAST", "anthropic/claude-haiku-5.5"),
    claudeCode: envModel("OR_MODEL_CLAUDE_CODE", "anthropic/claude-sonnet-5.6"),
    grokFast: envModel("OR_MODEL_GROK_FAST", "x-ai/grok-4.7"),
    gptMini: envModel("OR_MODEL_GPT_MINI", "openai/gpt-5.4-mini"),
    gptNano: envModel("OR_MODEL_GPT_NANO", "openai/gpt-5.4-nano"),
    gptOss: envModel("OR_MODEL_GPT_OSS", "openai/gpt-oss-20b"),
  };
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
  if (!Array.isArray(factors)) return false;
  return factors.some(
    (f) => f && typeof f === "object" && (f as { status?: unknown }).status === "verified",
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

async function verifySessionAndAccess(authHeader: string): Promise<UserAccess> {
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

  // Paket dibaca murni dari kolom role + plan_expires_at
  const profRes = await fetchWithTimeout(
    `${sbUrl}/rest/v1/users_profile?id=eq.${encodeURIComponent(userId)}&select=id,role,plan_expires_at,is_active&limit=1`,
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
    plan_expires_at?: string | null;
    is_active?: boolean | null;
  };
  const role = String(prof.role || "").trim().toLowerCase();
  const tier = mapRoleToTier(role);
  const isDev = tier === "developer";
  const isAdmin = tier === "admin";

  if (!isDev && (prof.is_active === false || role === "banned" || role === "suspended")) {
    throw new HttpError(403, "Akun sedang dinonaktifkan.");
  }

  if (!isDev && !isAdmin) {
    const nowMs = Date.now();
    const planExpMs = prof.plan_expires_at ? Date.parse(String(prof.plan_expires_at)) : NaN;
    const hasActivePlan = Number.isFinite(planExpMs) && planExpMs > nowMs;
    const isLegacyVip = role === "vip" && !prof.plan_expires_at;
    if (!isLegacyVip && !hasActivePlan) {
      throw new HttpError(403, "Masa aktif paket kamu sudah berakhir. Aktifkan paket di menu Paket.");
    }
  }

  return { userId, role, tier };
}

function loadPools(): { nvidiaKeys: KeyEntry[]; openrouterKeys: KeyEntry[] } {
  const nvRaw = [
    Deno.env.get("NVIDIA_API_KEYS") || "",
    Deno.env.get("NVIDIA_API_KEY") || "",
  ].join(",");
  const nvidiaKeys: KeyEntry[] = parseList(nvRaw).map((key, idx) => ({
    id: `nvidia-${idx + 1}`,
    key,
  }));

  const orSeen = new Set<string>();
  const openrouterKeys: KeyEntry[] = [];
  for (let slot = 1; slot <= 4; slot++) {
    const key = (Deno.env.get(`OPENROUTER_API_KEY_${slot}`) || "").trim();
    if (key && !orSeen.has(key)) {
      orSeen.add(key);
      openrouterKeys.push({ id: `openrouter-${slot}`, key, slot });
    }
  }
  const orExtraRaw = [
    Deno.env.get("OPENROUTER_API_KEYS") || "",
    Deno.env.get("OPENROUTER_API_KEY") || "",
  ].join(",");
  let extraIdx = 5;
  for (const key of parseList(orExtraRaw)) {
    if (!orSeen.has(key)) {
      orSeen.add(key);
      openrouterKeys.push({ id: `openrouter-${extraIdx++}`, key });
    }
  }
  return { nvidiaKeys, openrouterKeys };
}

function resolveModule(
  body: Record<string, unknown>,
  messages: ChatMessage[],
): { module: OmniModule; explicit: boolean } {
  const raw = String(body?.module || body?.route || "").trim().toLowerCase();
  if (raw) {
    if (["news", "carousel", "headline", "berita"].includes(raw)) {
      return { module: "news", explicit: true };
    }
    if (["calendar", "kalender", "macro"].includes(raw)) {
      return { module: "calendar", explicit: true };
    }
    if (["chart", "scanner", "chart_pattern", "pattern", "trendline", "snr", "snd"].includes(raw)) {
      return { module: "chart", explicit: true };
    }
    if (["indicator", "indikator", "fvg", "ob", "bos", "choch"].includes(raw)) {
      return { module: "indicator", explicit: true };
    }
    if (["signal", "sinyal", "trading", "scalping"].includes(raw)) {
      return { module: "signal", explicit: true };
    }
    if (["cs", "support", "ticket", "emergency"].includes(raw)) {
      return { module: "cs", explicit: true };
    }
    if (["code", "engineer", "auto-engineer", "diagnose"].includes(raw)) {
      return { module: "code", explicit: true };
    }
    if (["summary", "ringkasan", "general", "hybrid", "market"].includes(raw)) {
      return { module: "summary", explicit: true };
    }
  }

  const hint = messages
    .slice(0, 2)
    .map((m) => m.content.slice(0, 450).toLowerCase())
    .join(" ");
  if (
    hint.includes("ai code maintainer") ||
    hint.includes("diagnosecode") ||
    hint.includes("auto_engineer") ||
    hint.includes("gfxc-guard")
  ) {
    return { module: "code", explicit: true };
  }
  if (hint.includes("triage cs") || hint.includes("laporan darurat") || hint.includes("cs-report")) {
    return { module: "cs", explicit: true };
  }
  if (hint.includes("calendar_pipeline") || hint.includes("kalender ekonomi")) {
    return { module: "calendar", explicit: true };
  }
  if (
    hint.includes("news_pipeline") ||
    hint.includes("news-ai") ||
    hint.includes("kredibilitas sumber") ||
    hint.includes("kurator berita")
  ) {
    return { module: "news", explicit: true };
  }
  if (hint.includes("berita") || hint.includes("headline") || hint.includes("carousel")) {
    return { module: "news", explicit: false };
  }
  if (
    hint.includes("fvg") ||
    hint.includes("order block") ||
    hint.includes("choch") ||
    hint.includes("indikator otomatis")
  ) {
    return { module: "indicator", explicit: false };
  }
  if (hint.includes("chart scanner") || hint.includes("snr") || hint.includes("snd")) {
    return { module: "chart", explicit: false };
  }
  if (hint.includes("entry") || hint.includes("stop loss") || hint.includes("take profit")) {
    return { module: "signal", explicit: false };
  }
  return { module: "summary", explicit: false };
}

function buildPlanChain(
  tier: PlanTier,
  omniModule: OmniModule,
  requestedModel: string,
  allowFreeForModule: boolean,
): RouteTarget[] {
  const m = getModels();
  const safeNv = (cand: string, fallback: string) =>
    NVIDIA_MODEL_RE.test(cand) ? cand : fallback;

  // 1) PEMULA: 100% All-Nvidia (OR Gratis -> Nvidia ORI -> OR Berbayar Super Murah)
  if (tier === "pemula") {
    const nimModel = safeNv(requestedModel, m.nimMain);
    return [
      {
        provider: "openrouter",
        family: "nvidia",
        model: m.nvOrFree,
        slotOrder: [4, 1, 2, 3],
        maxTokensCap: 220,
        isFree: true,
      },
      {
        provider: "nvidia",
        family: "nvidia",
        model: nimModel,
        maxTokensCap: 220,
      },
      {
        provider: "openrouter",
        family: "nvidia",
        model: m.nvOrPaid,
        slotOrder: [4, 1, 2, 3],
        maxTokensCap: 220,
        fastProviderSort: true,
      },
    ];
  }

  // 2) NEWS LOCK (Pro / Eksklusif / Dev / Admin): wajib Nvidia ORI dulu -> OR4 -> OR2 -> OR1 -> OR3
  if (omniModule === "news") {
    const nimModel = safeNv(requestedModel, m.nimNews);
    return [
      { provider: "nvidia", family: "nvidia", model: nimModel, maxTokensCap: 600 },
      ...(allowFreeForModule
        ? [{
            provider: "openrouter" as ProviderName,
            family: "nvidia" as ModelFamily,
            model: m.nvOrFree,
            preferredSlot: 4,
            slotOrder: [4, 2, 1, 3],
            isFree: true,
          }]
        : []),
      {
        provider: "openrouter",
        family: "nvidia",
        model: m.nvOrPaid,
        preferredSlot: 4,
        slotOrder: [4, 2, 1, 3],
        fastProviderSort: true,
      },
      {
        provider: "openrouter",
        family: "grok",
        model: m.grokFast,
        preferredSlot: 2,
        slotOrder: [2, 1, 3, 4],
        sendLowEffort: true,
      },
      {
        provider: "openrouter",
        family: "claude",
        model: m.claudeFast,
        preferredSlot: 1,
        slotOrder: [1, 3, 2, 4],
        sendLowEffort: true,
      },
      {
        provider: "openrouter",
        family: "gpt",
        model: tier === "eksklusif" || tier === "developer" ? m.gptMini : m.gptNano,
        preferredSlot: 3,
        slotOrder: [3, 2, 1, 4],
      },
    ];
  }

  // 3) CS TRIAGE (Privasi: jangan kirim data user ke endpoint :free OpenRouter)
  if (omniModule === "cs") {
    return [
      { provider: "nvidia", family: "nvidia", model: m.nimFast, maxTokensCap: 220 },
      {
        provider: "openrouter",
        family: "claude",
        model: m.claudeFast,
        preferredSlot: 1,
        slotOrder: [1, 3, 2, 4],
        sendLowEffort: true,
        maxTokensCap: 220,
      },
      {
        provider: "openrouter",
        family: "gpt",
        model: m.gptOss,
        preferredSlot: 3,
        slotOrder: [3, 2, 1, 4],
        maxTokensCap: 220,
      },
      {
        provider: "openrouter",
        family: "nvidia",
        model: m.nvOrPaid,
        preferredSlot: 4,
        slotOrder: [4, 1, 2, 3],
        fastProviderSort: true,
        maxTokensCap: 220,
      },
    ];
  }

  // 4) AUTO-ENGINEER / CODE ESCALATION
  if (omniModule === "code") {
    return [
      {
        provider: "openrouter",
        family: "claude",
        model: m.claudeCode,
        preferredSlot: 1,
        slotOrder: [1, 3, 2, 4],
        maxTokensCap: 1200,
      },
      {
        provider: "openrouter",
        family: "gpt",
        model: m.gptMini,
        preferredSlot: 3,
        slotOrder: [3, 2, 1, 4],
        maxTokensCap: 1200,
      },
      {
        provider: "nvidia",
        family: "nvidia",
        model: m.nimMain,
        maxTokensCap: 1200,
      },
      {
        provider: "openrouter",
        family: "nvidia",
        model: m.nvOrPaid,
        preferredSlot: 4,
        slotOrder: [4, 1, 2, 3],
        fastProviderSort: true,
        maxTokensCap: 1200,
      },
    ];
  }

  // 5) CHART / INDICATOR
  if (omniModule === "chart" || omniModule === "indicator") {
    const gptModel = tier === "pro" ? m.gptNano : m.gptMini;
    return [
      {
        provider: "openrouter",
        family: "claude",
        model: m.claudeFast,
        preferredSlot: 1,
        slotOrder: [1, 3, 2, 4],
        sendLowEffort: true,
        maxTokensCap: tier === "pro" ? 380 : 520,
      },
      {
        provider: "openrouter",
        family: "nvidia",
        model: m.nvOrPaid,
        preferredSlot: 4,
        slotOrder: [4, 1, 2, 3],
        fastProviderSort: true,
        maxTokensCap: 450,
      },
      {
        provider: "nvidia",
        family: "nvidia",
        model: m.nimMain,
        maxTokensCap: 450,
      },
      ...(tier === "eksklusif" || tier === "developer" || tier === "admin"
        ? [{
            provider: "openrouter" as ProviderName,
            family: "grok" as ModelFamily,
            model: m.grokFast,
            preferredSlot: 2,
            slotOrder: [2, 1, 3, 4],
            sendLowEffort: true,
            maxTokensCap: 420,
          }]
        : []),
      {
        provider: "openrouter",
        family: "gpt",
        model: gptModel,
        preferredSlot: 3,
        slotOrder: [3, 2, 1, 4],
        maxTokensCap: 420,
      },
    ];
  }

  // 6) SIGNAL
  if (omniModule === "signal") {
    const primaryGpt = tier === "pro" ? m.gptNano : m.gptMini;
    return [
      {
        provider: "openrouter",
        family: "gpt",
        model: primaryGpt,
        preferredSlot: 3,
        slotOrder: [3, 2, 1, 4],
        maxTokensCap: tier === "pro" ? 320 : 450,
      },
      {
        provider: "openrouter",
        family: "claude",
        model: m.claudeFast,
        preferredSlot: 1,
        slotOrder: [1, 3, 2, 4],
        sendLowEffort: true,
        maxTokensCap: 350,
      },
      ...(tier === "eksklusif" || tier === "developer" || tier === "admin"
        ? [{
            provider: "openrouter" as ProviderName,
            family: "grok" as ModelFamily,
            model: m.grokFast,
            preferredSlot: 2,
            slotOrder: [2, 1, 3, 4],
            sendLowEffort: true,
            maxTokensCap: 320,
          }]
        : []),
      {
        provider: "openrouter",
        family: "nvidia",
        model: m.nvOrPaid,
        preferredSlot: 4,
        slotOrder: [4, 1, 2, 3],
        fastProviderSort: true,
        maxTokensCap: 360,
      },
      {
        provider: "nvidia",
        family: "nvidia",
        model: m.nimMain,
        maxTokensCap: 360,
      },
    ];
  }

  // 7) CALENDAR / SUMMARY
  return [
    {
      provider: "nvidia",
      family: "nvidia",
      model: safeNv(requestedModel, m.nimMain),
      maxTokensCap: tier === "pro" ? 380 : 500,
    },
    ...(omniModule === "calendar"
      ? [{
          provider: "openrouter" as ProviderName,
          family: "grok" as ModelFamily,
          model: m.grokFast,
          preferredSlot: 2,
          slotOrder: [2, 1, 3, 4],
          sendLowEffort: true,
        }]
      : []),
    {
      provider: "openrouter",
      family: "claude",
      model: m.claudeFast,
      preferredSlot: 1,
      slotOrder: [1, 3, 2, 4],
      sendLowEffort: true,
    },
    {
      provider: "openrouter",
      family: "nvidia",
      model: m.nvOrPaid,
      preferredSlot: 4,
      slotOrder: [4, 1, 2, 3],
      fastProviderSort: true,
    },
  ];
}

function orderNativeKeys(keys: KeyEntry[], omniModule: OmniModule, allowHalfOpen: boolean): KeyEntry[] {
  if (keys.length === 0) return [];
  const now = Date.now();
  const cKey = `${omniModule}:nvidia`;
  const cur = rrCursors.get(cKey) || 0;
  rrCursors.set(cKey, cur + 1);
  const start = cur % keys.length;

  const ready: KeyEntry[] = [];
  const cooling: Array<{ e: KeyEntry; until: number }> = [];
  for (let i = 0; i < keys.length; i++) {
    const e = keys[(start + i) % keys.length];
    const until = keyCooldowns.get(e.id) || 0;
    if (until <= now) ready.push(e);
    else cooling.push({ e, until });
  }
  if (ready.length > 0) return ready;
  if (!allowHalfOpen || cooling.length === 0) return [];
  cooling.sort((a, b) => a.until - b.until);
  return [cooling[0].e];
}

function orderOpenRouterKeys(keys: KeyEntry[], slotOrder?: number[]): KeyEntry[] {
  if (keys.length === 0) return [];
  const now = Date.now();
  if (openrouterAccountCooldownUntil > now) return [];

  const order = slotOrder && slotOrder.length > 0 ? slotOrder : [4, 1, 2, 3];
  const sorted: KeyEntry[] = [];
  for (const s of order) {
    const found = keys.find((k) => k.slot === s);
    if (found) sorted.push(found);
  }
  for (const k of keys) {
    if (!sorted.includes(k)) sorted.push(k);
  }

  const ready: KeyEntry[] = [];
  const cooling: Array<{ e: KeyEntry; until: number }> = [];
  for (const e of sorted) {
    const until = keyCooldowns.get(e.id) || 0;
    if (until <= now) ready.push(e);
    else cooling.push({ e, until });
  }
  if (ready.length > 0) return ready;
  // 1 akun bersama: jangan paksa semua key mati; coba 1 saja yang cooldown-nya paling cepat habis
  if (cooling.length === 0) return [];
  cooling.sort((a, b) => a.until - b.until);
  return [cooling[0].e];
}

function parseRetryAfterSec(res: Response, fallbackSec: number): number {
  const raw = res.headers.get("retry-after");
  const n = Number(raw);
  if (Number.isFinite(n) && n > 0) return Math.min(120, Math.max(10, Math.round(n)));
  return fallbackSec;
}

function setKeyCooldown(id: string, sec: number): void {
  keyCooldowns.set(id, Date.now() + sec * 1000);
}

function countActiveCooldowns(): number {
  const now = Date.now();
  let c = 0;
  for (const [k, until] of keyCooldowns.entries()) {
    if (until > now) c++;
    else keyCooldowns.delete(k);
  }
  return c;
}

async function executeRouteChain(opts: {
  chain: RouteTarget[];
  pools: { nvidiaKeys: KeyEntry[]; openrouterKeys: KeyEntry[] };
  omniModule: OmniModule;
  messages: ChatMessage[];
  temperature: number;
  maxTokens: number;
  enableThinking?: boolean;
  isServiceCall: boolean;
  totalBudgetMs: number;
  primaryExpectedFamily?: ModelFamily;
}): Promise<CallResult> {
  const deadlineAt = Date.now() + opts.totalBudgetMs;
  const primaryFam = opts.primaryExpectedFamily || opts.chain[0]?.family || "nvidia";
  let attemptCount = 0;
  let lastStatus = 502;
  let lastErr = "Seluruh rute OmniRoute gagal dihubungi.";
  let firstFailedProvider = "";

  for (let idx = 0; idx < opts.chain.length; idx++) {
    const target = opts.chain[idx];
    if (deadlineAt - Date.now() < 2000) break;

    if (target.provider === "openrouter") {
      if (opts.pools.openrouterKeys.length === 0) continue;
      if (openrouterAccountCooldownUntil > Date.now()) {
        if (!firstFailedProvider) firstFailedProvider = "openrouter(saldo-402)";
        continue;
      }
      if (target.isFree && openrouterFreeDailyCooldownUntil > Date.now()) {
        if (!firstFailedProvider) firstFailedProvider = "openrouter-free(limit)";
        continue;
      }
    } else if (opts.pools.nvidiaKeys.length === 0) {
      if (!firstFailedProvider) firstFailedProvider = "nvidia-ori(kosong)";
      continue;
    }

    const keysToTry =
      target.provider === "nvidia"
        ? orderNativeKeys(opts.pools.nvidiaKeys, opts.omniModule, idx === opts.chain.length - 1)
        : orderOpenRouterKeys(opts.pools.openrouterKeys, target.slotOrder).slice(0, 2);

    if (keysToTry.length === 0) continue;

    const effMaxTokens = opts.isServiceCall ? opts.maxTokens : Math.min(opts.maxTokens, target.maxTokensCap || opts.maxTokens);
    const endpoint = target.provider === "nvidia" ? NVIDIA_ENDPOINT : OPENROUTER_ENDPOINT;
    const perReqMs = opts.isServiceCall ? 45000 : 8500;

    let stripOptionalFlags = false;
    let moveNextTarget = false;

    for (const keyEntry of keysToTry) {
      if (moveNextTarget) break;
      const remaining = deadlineAt - Date.now();
      if (remaining < 2000) break;

      attemptCount++;
      const ctrl = new AbortController();
      const timeoutMs = Math.min(perReqMs, remaining);
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);

      try {
        const headers: Record<string, string> = {
          Authorization: `Bearer ${keyEntry.key}`,
          "Content-Type": "application/json",
        };
        if (target.provider === "openrouter") {
          headers["HTTP-Referer"] = OPENROUTER_REFERER;
          headers["X-Title"] = OPENROUTER_TITLE;
        }

        const payload: Record<string, unknown> = {
          model: target.model,
          messages: opts.messages,
          temperature: opts.temperature,
          max_tokens: effMaxTokens,
          stream: false,
        };
        if (target.provider === "nvidia" && typeof opts.enableThinking === "boolean") {
          payload.chat_template_kwargs = { enable_thinking: opts.enableThinking };
        }
        if (target.provider === "openrouter" && !stripOptionalFlags) {
          if (target.fastProviderSort) {
            payload.provider = {
              sort: "throughput",
              ignore: ["Darkbloom"],
              allow_fallbacks: true,
            };
          }
          if (target.sendLowEffort) {
            payload.reasoning = { effort: "low" };
          }
        }

        const upstream = await fetch(endpoint, {
          method: "POST",
          signal: ctrl.signal,
          headers,
          body: JSON.stringify(payload),
        });

        if (upstream.ok) {
          const text = await upstream.text();
          if (target.provider === "openrouter" && text.includes('"error"')) {
            try {
              const parsed = JSON.parse(text);
              if (parsed?.error && !Array.isArray(parsed?.choices)) {
                const code = Number(parsed.error?.code || 502);
                const msg = redactSecrets(String(parsed.error?.message || ""));
                lastStatus = code >= 400 && code <= 599 ? code : 502;
                lastErr = opts.isServiceCall && msg
                  ? `Upstream OPENROUTER ${lastStatus} | ${msg}`
                  : `Upstream OPENROUTER HTTP ${lastStatus}`;
                if (!firstFailedProvider) firstFailedProvider = `${target.provider}:${target.family}`;

                if (code === 402 || /insufficient|credits|balance/i.test(msg)) {
                  openrouterAccountCooldownUntil = Date.now() + 600_000;
                  moveNextTarget = true;
                  break;
                }
                if (code === 429 && target.isFree && /per-day|daily|free-models/i.test(msg)) {
                  openrouterFreeDailyCooldownUntil = Date.now() + 1_800_000;
                  moveNextTarget = true;
                  break;
                }
                if (code === 429) {
                  setKeyCooldown(keyEntry.id, 60);
                  continue;
                }
                if (code === 401 || code === 403) {
                  setKeyCooldown(keyEntry.id, 300);
                  continue;
                }
                moveNextTarget = true;
                break;
              }
            } catch {
              // Teruskan respons apa adanya jika bukan JSON error
            }
          }

          return {
            ok: true,
            status: 200,
            text,
            error: "",
            provider: target.provider,
            family: target.family,
            model: target.model,
            keySlot: keyEntry.id,
            attempt: attemptCount,
            degradedBackup: target.family !== primaryFam && target.family === "nvidia",
            fallbackFrom: firstFailedProvider,
          };
        }

        lastStatus = upstream.status;
        const rawErr = redactSecrets(await upstream.text().catch(() => ""));
        lastErr = opts.isServiceCall && rawErr
          ? `Upstream ${target.provider.toUpperCase()} (${keyEntry.id}/${target.model}) HTTP ${upstream.status} | ${rawErr}`
          : `Upstream ${target.provider.toUpperCase()} HTTP ${upstream.status}`;
        if (!firstFailedProvider) firstFailedProvider = `${target.provider}:${target.family}`;

        if (
          target.provider === "openrouter" &&
          upstream.status === 400 &&
          !stripOptionalFlags &&
          /reasoning|effort|provider|ignore|sort/i.test(rawErr)
        ) {
          stripOptionalFlags = true;
          // Ulangi 1x tanpa opsi provider/reasoning pada target yang sama
          attemptCount++;
          const retryPayload = {
            model: target.model,
            messages: opts.messages,
            temperature: opts.temperature,
            max_tokens: effMaxTokens,
            stream: false,
          };
          const retryRes = await fetch(endpoint, {
            method: "POST",
            signal: ctrl.signal,
            headers,
            body: JSON.stringify(retryPayload),
          }).catch(() => null);
          if (retryRes && retryRes.ok) {
            const text = await retryRes.text();
            return {
              ok: true,
              status: 200,
              text,
              error: "",
              provider: target.provider,
              family: target.family,
              model: target.model,
              keySlot: keyEntry.id,
              attempt: attemptCount,
              degradedBackup: target.family !== primaryFam && target.family === "nvidia",
              fallbackFrom: firstFailedProvider,
            };
          }
          moveNextTarget = true;
          break;
        }

        if (
          target.provider === "openrouter" &&
          (upstream.status === 402 || /insufficient|credits|balance/i.test(rawErr))
        ) {
          // 1 akun OpenRouter: saldo habis berlaku bagi seluruh 4 key
          openrouterAccountCooldownUntil = Date.now() + 600_000;
          moveNextTarget = true;
          break;
        }
        if (
          target.provider === "openrouter" &&
          target.isFree &&
          upstream.status === 429 &&
          /per-day|daily|free-models/i.test(rawErr)
        ) {
          openrouterFreeDailyCooldownUntil = Date.now() + 1_800_000;
          moveNextTarget = true;
          break;
        }
        if (upstream.status === 400 || upstream.status === 404 || upstream.status === 422) {
          moveNextTarget = true;
          break;
        }
        if (upstream.status === 401 || upstream.status === 403) {
          setKeyCooldown(keyEntry.id, 300);
          continue;
        }
        if (upstream.status === 429) {
          setKeyCooldown(keyEntry.id, parseRetryAfterSec(upstream, 60));
          continue;
        }
        if (upstream.status === 408 || upstream.status >= 500) {
          setKeyCooldown(keyEntry.id, 20);
          moveNextTarget = true;
          break;
        }
        moveNextTarget = true;
        break;
      } catch (err) {
        setKeyCooldown(keyEntry.id, 20);
        if (!firstFailedProvider) firstFailedProvider = `${target.provider}:${target.family}`;
        lastStatus = (err as Error)?.name === "AbortError" ? 504 : 502;
        lastErr =
          (err as Error)?.name === "AbortError"
            ? `Timeout ${Math.round(timeoutMs / 1000)}s ${target.provider.toUpperCase()}.`
            : `Koneksi ${target.provider.toUpperCase()} gagal.`;
        moveNextTarget = true;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  return {
    ok: false,
    status: lastStatus,
    text: "",
    error: lastErr,
    provider: "",
    family: "",
    model: "",
    keySlot: "",
    attempt: attemptCount,
    degradedBackup: false,
    fallbackFrom: firstFailedProvider,
  };
}

function maxAgeForTimeframe(tf: string): number {
  const t = tf.trim().toUpperCase();
  if (["M1", "1M", "M5", "5M", "M15", "15M"].includes(t)) return 180;
  if (["M30", "30M", "H1", "1H"].includes(t)) return 600;
  return 1800;
}

function normPairSymbol(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function normCtraderTf(raw: string): string {
  const t = raw.trim().toUpperCase();
  const alias: Record<string, string> = {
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
  const mapped = alias[t] || t;
  return ["M1", "M5", "M15", "M30", "H1", "H4", "D1"].includes(mapped) ? mapped : "M15";
}

function normalizeSnapshot(raw: unknown, fallbackSymbol: string, fallbackTf: string): CtraderSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const symbol = normPairSymbol(String(o.symbol || fallbackSymbol || ""));
  const timeframe = normCtraderTf(String(o.timeframe || fallbackTf || "M15"));
  const bid = Number(o.bid);
  const ask = Number(o.ask);
  const rawPrice = Number(o.price ?? o.close ?? o.mid);
  const price = Number.isFinite(rawPrice) && rawPrice > 0
    ? rawPrice
    : (Number.isFinite(bid) && bid > 0 && Number.isFinite(ask) && ask > 0 ? (bid + ask) / 2 : NaN);

  if (!symbol || !Number.isFinite(price) || price <= 0) return null;

  let tsMs = Number(o.timestamp_ms);
  if (!Number.isFinite(tsMs) || tsMs <= 0) {
    const parsed = o.updated_at || o.timestamp ? Date.parse(String(o.updated_at || o.timestamp)) : NaN;
    tsMs = Number.isFinite(parsed) ? parsed : 0;
  }
  const ageSec = tsMs > 0 ? Math.max(0, Math.round((Date.now() - tsMs) / 1000)) : 999999;
  const maxAge = maxAgeForTimeframe(timeframe);
  const rawSpreadVal = o.spread_pips ?? o.spread;
  const spreadRaw = (rawSpreadVal === null || rawSpreadVal === undefined || rawSpreadVal === "") ? NaN : Number(rawSpreadVal);
  const indicators = o.indicators && typeof o.indicators === "object"
    ? (o.indicators as Record<string, unknown>)
    : {};

  return {
    source: String(o.source || "pepperstone-ctrader").trim(),
    symbol,
    timeframe,
    price,
    bid: Number.isFinite(bid) && bid > 0 ? bid : null,
    ask: Number.isFinite(ask) && ask > 0 ? ask : null,
    spread_pips: Number.isFinite(spreadRaw) && spreadRaw >= 0 ? spreadRaw : null,
    timestamp_ms: tsMs,
    age_sec: ageSec,
    fresh: tsMs > 0 && ageSec <= maxAge,
    max_age_sec: maxAge,
    candles_summary: o.candles_summary ?? o.ohlc_recent ?? null,
    indicators,
  };
}

async function fetchStoredCtraderSnapshot(
  symbol: string,
  timeframe: string,
): Promise<CtraderSnapshot | null> {
  const normSym = normPairSymbol(symbol);
  const normTf = normCtraderTf(timeframe);
  const rawTable = (Deno.env.get("CTRADER_SNAPSHOT_TABLE") || "ctrader_snapshots").trim();
  const table = TABLE_NAME_RE.test(rawTable) ? rawTable : "ctrader_snapshots";
  const sbUrl = (Deno.env.get("SUPABASE_URL") || "").trim().replace(/\/+$/, "");
  const sbServiceKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  if (!normSym || !sbUrl || !sbServiceKey) return null;

  const q =
    `${sbUrl}/rest/v1/${table}` +
    `?symbol=eq.${encodeURIComponent(normSym)}` +
    `&timeframe=eq.${encodeURIComponent(normTf)}` +
    `&order=updated_at.desc&limit=1`;
  const res = await fetchWithTimeout(q, { method: "GET", headers: adminHeaders(sbServiceKey) }, 5000)
    .catch(() => null);
  if (!res || !res.ok) return null;
  const rows = await res.json().catch(() => null);
  if (!Array.isArray(rows) || rows.length === 0) return null;
  return normalizeSnapshot(rows[0], normSym, normTf);
}

async function fetchLiveCtraderSnapshotViaEdge(
  symbol: string,
  timeframe: string,
): Promise<CtraderSnapshot | null> {
  const normSym = normPairSymbol(symbol);
  const normTf = normCtraderTf(timeframe);
  const sbUrl = (Deno.env.get("SUPABASE_URL") || "").trim().replace(/\/+$/, "");
  const sbServiceKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  if (!normSym || !sbUrl || !sbServiceKey) return null;

  const res = await fetchWithTimeout(
    `${sbUrl}/functions/v1/ctrader-snapshot`,
    {
      method: "POST",
      headers: adminHeaders(sbServiceKey),
      body: JSON.stringify({ symbol: normSym, timeframe: normTf }),
    },
    10000,
  ).catch(() => null);
  if (!res || !res.ok) return null;
  const data = await res.json().catch(() => null) as Record<string, unknown> | null;
  if (!data || data.ok !== true || !data.snapshot) return null;
  return normalizeSnapshot(data.snapshot, normSym, normTf);
}

function extractChatText(upstreamText: string): string {
  try {
    const json = JSON.parse(upstreamText);
    const content = json?.choices?.[0]?.message?.content;
    return typeof content === "string" ? content.trim() : "";
  } catch {
    return "";
  }
}

function parseJsonObject(text: string): Record<string, unknown> | null {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  try {
    const direct = JSON.parse(cleaned);
    if (direct && typeof direct === "object" && !Array.isArray(direct)) {
      return direct as Record<string, unknown>;
    }
  } catch {
    // Coba ekstrak blok {...} pertama
  }
  const s = cleaned.indexOf("{");
  const e = cleaned.lastIndexOf("}");
  if (s >= 0 && e > s) {
    try {
      const sub = JSON.parse(cleaned.slice(s, e + 1));
      if (sub && typeof sub === "object" && !Array.isArray(sub)) {
        return sub as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

function normalizeBias(val: unknown): Bias {
  const s = String(val || "").trim().toUpperCase();
  if (["BUY", "BULLISH", "LONG", "NAIK"].includes(s)) return "BUY";
  if (["SELL", "BEARISH", "SHORT", "TURUN"].includes(s)) return "SELL";
  return "NEUTRAL";
}

function numOrNull(val: unknown): number | null {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function levelsRealistic(
  direction: Bias,
  livePrice: number,
  symbol: string,
  entry: number | null,
  sl: number | null,
  tp: number | null,
): boolean {
  if (entry === null || sl === null || tp === null) return false;
  const maxDriftPct = /^(BTC|ETH|SOL|CRYPTO)/i.test(symbol) ? 0.15 : 0.05;
  for (const lvl of [entry, sl, tp]) {
    if (Math.abs(lvl - livePrice) / livePrice > maxDriftPct) return false;
  }
  if (direction === "BUY") return sl < entry && entry < tp;
  if (direction === "SELL") return tp < entry && entry < sl;
  return false;
}

function voteFromResult(
  pillar: "news" | "chart_pattern" | "quick_signal",
  res: CallResult,
): PillarVote {
  if (!res.ok) {
    return {
      pillar,
      bias: "NEUTRAL",
      confidence: 0,
      reason: "Model tidak merespons tepat waktu.",
      entry: null,
      sl: null,
      tp: null,
      zones: null,
      meta: {
        ok: false,
        provider: res.provider,
        family: res.family,
        model: res.model,
        key_slot: res.keySlot,
        degraded_backup: res.degradedBackup,
        error: res.error,
      },
    };
  }
  const obj = parseJsonObject(extractChatText(res.text));
  if (!obj) {
    return {
      pillar,
      bias: "NEUTRAL",
      confidence: 0,
      reason: "Output AI tidak berbentuk JSON valid.",
      entry: null,
      sl: null,
      tp: null,
      zones: null,
      meta: {
        ok: false,
        provider: res.provider,
        family: res.family,
        model: res.model,
        key_slot: res.keySlot,
        degraded_backup: res.degradedBackup,
        error: "invalid_json",
      },
    };
  }
  const confRaw = Number(obj.confidence);
  return {
    pillar,
    bias: normalizeBias(obj.bias ?? obj.direction ?? obj.signal),
    confidence: Number.isFinite(confRaw) ? Math.min(100, Math.max(0, Math.round(confRaw))) : 0,
    reason: String(obj.reason || "").trim().slice(0, 180),
    entry: numOrNull(obj.entry),
    sl: numOrNull(obj.sl),
    tp: numOrNull(obj.tp),
    zones: obj.zones && typeof obj.zones === "object" ? (obj.zones as Record<string, unknown>) : null,
    meta: {
      ok: true,
      provider: res.provider,
      family: res.family,
      model: res.model,
      key_slot: res.keySlot,
      degraded_backup: res.degradedBackup,
    },
  };
}

serve(async (req) => {
  const allowedOrigins = getAllowedOrigins();
  const origin = req.headers.get("Origin") || "";
  if (origin && !allowedOrigins.has(origin)) {
    return jsonResp(403, { error: "Origin tidak diizinkan." }, origin, allowedOrigins);
  }
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsFor(origin, allowedOrigins) });
  }
  if (req.method !== "POST") {
    return jsonResp(405, { error: "Gunakan POST." }, origin, allowedOrigins);
  }

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const svcKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
    const bearerTok = authHeader.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() || "";
    const isServiceCall = constantTimeEqual(bearerTok, svcKey);

    let access: UserAccess = { userId: "service", role: "developer", tier: "developer" };
    if (!isServiceCall) {
      access = await verifySessionAndAccess(authHeader);
    }

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") {
      return jsonResp(400, { error: "Payload JSON tidak valid." }, origin, allowedOrigins);
    }

    const pools = loadPools();
    const ctraderConfigured = Boolean(
      (Deno.env.get("CTRADER_CLIENT_ID") || "").trim() &&
        (Deno.env.get("CTRADER_ACCESS_TOKEN") || "").trim(),
    );
    const snapshotTableConfigured = TABLE_NAME_RE.test(
    (Deno.env.get("CTRADER_SNAPSHOT_TABLE") || "ctrader_snapshots").trim(),
  );
    const proAllowSell =
      (Deno.env.get("PRO_ALLOW_SELL") || "false").trim().toLowerCase() === "true";

    // Diagnostik 0-token khusus service call
    if (body.action === "omniroute_status") {
      if (!isServiceCall) {
        return jsonResp(403, { error: "Akses diagnostik ditolak." }, origin, allowedOrigins);
      }
      const now = Date.now();
      return jsonResp(
        200,
        {
          ok: true,
          idle_tokens: 0,
          news_locked_to_native_nvidia: true,
          openrouter_shared_account: true,
          openrouter_account_cooldown_sec:
            openrouterAccountCooldownUntil > now
              ? Math.round((openrouterAccountCooldownUntil - now) / 1000)
              : 0,
          openrouter_free_daily_cooldown_sec:
            openrouterFreeDailyCooldownUntil > now
              ? Math.round((openrouterFreeDailyCooldownUntil - now) / 1000)
              : 0,
          nvidia_keys: pools.nvidiaKeys.length,
          openrouter_keys: pools.openrouterKeys.length,
          slot_families: SLOT_FAMILIES,
          cooldown_active: countActiveCooldowns(),
          ctrader_secrets_present: ctraderConfigured,
          ctrader_snapshot_table_set: snapshotTableConfigured,
          pro_allow_sell: proAllowSell,
        },
        origin,
        allowedOrigins,
      );
    }

    if (pools.nvidiaKeys.length === 0 && pools.openrouterKeys.length === 0) {
      return jsonResp(
        503,
        { error: "Pool key AI (NVIDIA_API_KEYS / OPENROUTER_API_KEY_1..4) belum diatur di Secrets." },
        origin,
        allowedOrigins,
      );
    }

    // === MODE BARU: KONSENSUS SERENTAK (News + Chart AI Pattern + Sinyal Cepat) berbasis cTrader real-time ===
    if (body.action === "unified_analysis") {
      const symbol = normPairSymbol(String(body.symbol || ""));
      const timeframe = normCtraderTf(String(body.timeframe || "M15"));
      const newsContext = String(body.news_context || "").trim().slice(0, 3500);

      if (!symbol) {
        return jsonResp(400, { error: "Parameter symbol wajib diisi." }, origin, allowedOrigins);
      }

      if (access.tier === "pemula" && !COMMODITY_SYMBOL_RE.test(symbol)) {
        return jsonResp(
          403,
          { error: "Paket Pemula hanya mendukung 1 pair Komoditi. Upgrade di menu Paket." },
          origin,
          allowedOrigins,
        );
      }

      let snapshot = await fetchStoredCtraderSnapshot(symbol, timeframe);
    if (!snapshot || !snapshot.fresh) {
      const liveSnap = await fetchLiveCtraderSnapshotViaEdge(symbol, timeframe);
      if (liveSnap) snapshot = liveSnap;
    }
    if (!snapshot && (isServiceCall || access.tier === "developer" || access.tier === "admin")) {
      snapshot = normalizeSnapshot(body.market_snapshot, symbol, timeframe);
    }

      if (!snapshot || !snapshot.fresh) {
        return jsonResp(
          200,
          {
            ok: true,
            unified_verdict: {
              symbol,
              timeframe,
              tier: access.tier,
              final_action: "NO_TRADE",
              market_state: "DATA_CHART_BELUM_REALTIME",
              label: "No Trade — Menunggu data chart Pepperstone/cTrader real-time",
              trade_allowed: false,
              aligned: false,
              direction_locked: "NO_TRADE",
              entry: null,
              sl: null,
              tp: null,
              reason: snapshot
                ? `Data cTrader sudah tertinggal ${snapshot.age_sec}s (batas maks ${snapshot.max_age_sec}s untuk ${timeframe}).`
                : "Snapshot chart real-time Pepperstone/cTrader belum terhubung atau kosong.",
              ctrader_meta: {
                connected_secrets: ctraderConfigured,
                snapshot_table_set: snapshotTableConfigured,
                source: snapshot?.source || null,
                age_sec: snapshot?.age_sec ?? null,
                fresh: false,
              },
            },
          },
          origin,
          allowedOrigins,
        );
      }

      const snapJson = JSON.stringify({
        source: snapshot.source,
        symbol: snapshot.symbol,
        timeframe: snapshot.timeframe,
        price: snapshot.price,
        bid: snapshot.bid,
        ask: snapshot.ask,
        spread_pips: snapshot.spread_pips,
        age_sec: snapshot.age_sec,
        candles_summary: snapshot.candles_summary,
        indicators: snapshot.indicators,
      }).slice(0, 6500);

      // PEMULA: hanya 1 jalur All-Nvidia arah BUY saja tanpa harga, SL, TP, News, maupun SNR/SND
      if (access.tier === "pemula") {
        const res = await executeRouteChain({
          chain: buildPlanChain("pemula", "signal", "", true),
          pools,
          omniModule: "signal",
          messages: [
            {
              role: "system",
              content:
                'Analis arah dasar komoditi. Baca harga real-time Pepperstone cTrader berikut. Jangan pernah keluarkan angka Entry, SL, TP, SNR, SND, atau FVG. Balas HANYA JSON: {"bias":"BUY|SELL|NEUTRAL","confidence":0-100,"reason":"maks 1 kalimat Bahasa Indonesia"}',
            },
            { role: "user", content: `Snapshot cTrader:\n${snapJson}` },
          ],
          temperature: 0.1,
          maxTokens: 180,
          isServiceCall,
          totalBudgetMs: 20000,
          primaryExpectedFamily: "nvidia",
        });
        const vote = voteFromResult("quick_signal", res);
        const allowBuy = vote.meta.ok && vote.bias === "BUY";
        return jsonResp(
          200,
          {
            ok: true,
            unified_verdict: {
              symbol: snapshot.symbol,
              timeframe: snapshot.timeframe,
              tier: "pemula",
              final_action: allowBuy ? "BUY" : "NO_TRADE",
              market_state: allowBuy ? "SERENTAK_VALID" : "KONSOLIDASI",
              label: allowBuy ? "BUY (Arah Dasar Pemula)" : "No Trade / Konsolidasi",
              trade_allowed: allowBuy,
              aligned: allowBuy,
              direction_locked: allowBuy ? "BUY" : "NO_TRADE",
              entry: null,
              sl: null,
              tp: null,
              reason: allowBuy
                ? vote.reason
                : "Kondisi belum menunjukkan arah BUY yang valid atau sedang konsolidasi.",
              ctrader_meta: {
                source: snapshot.source,
                price: snapshot.price,
                age_sec: snapshot.age_sec,
                fresh: true,
              },
              routing: vote.meta,
            },
          },
          origin,
          allowedOrigins,
        );
      }

      // PRO / EKSKLUSIF / DEV / ADMIN: 3 pilar paralel pada 1 snapshot cTrader real-time
      const jsonRule =
        'Balas HANYA JSON tanpa teks lain: {"bias":"BUY|SELL|NEUTRAL","confidence":0-100,"entry":null,"sl":null,"tp":null,"zones":{},"reason":"maks 1 kalimat singkat Bahasa Indonesia"}';

      const newsPromise = executeRouteChain({
        chain: buildPlanChain(access.tier, "news", "", true),
        pools,
        omniModule: "news",
        messages: [
          {
            role: "system",
            content:
              `Analis dampak berita makro & sentimen terhadap ${snapshot.symbol}. Perhatikan negasi ("no rate cut", "no rate hike"). Jangan mengarang level harga. ${jsonRule}`,
          },
          {
            role: "user",
            content: `Symbol: ${snapshot.symbol} (${snapshot.timeframe})\nHarga cTrader live: ${snapshot.price}\nRingkasan Berita:\n${newsContext || "Tidak ada rilis berita aktif — balas NEUTRAL."}`,
          },
        ],
        temperature: 0.1,
        maxTokens: 200,
        isServiceCall,
        totalBudgetMs: 9500,
        primaryExpectedFamily: "nvidia",
      });

      const chartPromise = executeRouteChain({
        chain: buildPlanChain(access.tier, "chart", "", false),
        pools,
        omniModule: "chart",
        messages: [
          {
            role: "system",
            content:
              `Analis Chart AI Pattern. Wajib baca struktur harga & indikator (${access.tier === "pro" ? "SNR, SND" : "FVG, SNR, SND, OB, BOS, CHoCH"}) HANYA dari snapshot Pepperstone cTrader real-time yang diberikan. Jangan pernah mengarang level di luar data. ${jsonRule}`,
          },
          { role: "user", content: `Snapshot cTrader real-time:\n${snapJson}` },
        ],
        temperature: 0.1,
        maxTokens: 260,
        isServiceCall,
        totalBudgetMs: 18000,
        primaryExpectedFamily: "claude",
      });

      const signalPromise = executeRouteChain({
        chain: buildPlanChain(access.tier, "signal", "", false),
        pools,
        omniModule: "signal",
        messages: [
          {
            role: "system",
            content:
              `Analis Sinyal Cepat ${access.tier === "eksklusif" || access.tier === "developer" || access.tier === "admin" ? "scalping 1:1" : "standar"}. Gunakan harga real-time Pepperstone cTrader sebagai patokan Entry/SL/TP (BUY: sl < entry < tp; SELL: tp < entry < sl). Bila spread tinggi/ragu, balas NEUTRAL. ${jsonRule}`,
          },
          {
            role: "user",
            content: `Snapshot cTrader real-time:\n${snapJson}\nKonteks News singkat:\n${newsContext.slice(0, 1200) || "-"}`,
          },
        ],
        temperature: 0.1,
        maxTokens: 240,
        isServiceCall,
        totalBudgetMs: 18000,
        primaryExpectedFamily: "gpt",
      });

      const [newsRes, chartRes, signalRes] = await Promise.all([
        newsPromise,
        chartPromise,
        signalPromise,
      ]);
      const newsVote = voteFromResult("news", newsRes);
      const chartVote = voteFromResult("chart_pattern", chartRes);
      const signalVote = voteFromResult("quick_signal", signalRes);

      const votes = [newsVote, chartVote, signalVote];
      const buyCount = votes.filter((v) => v.meta.ok && v.bias === "BUY").length;
      const sellCount = votes.filter((v) => v.meta.ok && v.bias === "SELL").length;
      const allBuy = buyCount >= 2 && sellCount === 0;
      const allSell = sellCount >= 2 && buyCount === 0;

      let finalAction: "BUY" | "SELL" | "NO_TRADE" = "NO_TRADE";
      let marketState = "KONSOLIDASI";
      let label = "No Trade / Konsolidasi";
      let tradeAllowed = false;
      let aligned = false;
      let entry: number | null = null;
      let sl: number | null = null;
      let tp: number | null = null;
      let reason = `Arah belum serentak: News=${newsVote.bias}, Chart AI Pattern=${chartVote.bias}, Sinyal Cepat=${signalVote.bias}. Status: No Trade (Konsolidasi).`;

      if (allBuy) {
        finalAction = "BUY";
        marketState = "SERENTAK_VALID";
        label = "BUY (Serentak Valid)";
        tradeAllowed = true;
        aligned = true;
      } else if (allSell) {
        if (access.tier === "pro" && !proAllowSell) {
          finalAction = "NO_TRADE";
          marketState = "KONSOLIDASI";
          label = "No Trade (Arah turun — paket Pro aktif khusus sinyal BUY)";
          tradeAllowed = false;
          aligned = false;
          reason = "Seluruh modul membaca SELL; sesuai batas paket Pro saat ini sinyal ditampilkan No Trade.";
        } else {
          finalAction = "SELL";
          marketState = "SERENTAK_VALID";
          label = "SELL (Serentak Valid)";
          tradeAllowed = true;
          aligned = true;
        }
      }

      if (tradeAllowed) {
        const okLevels = levelsRealistic(
          finalAction,
          snapshot.price,
          snapshot.symbol,
          signalVote.entry,
          signalVote.sl,
          signalVote.tp,
        );
        if (okLevels) {
          entry = signalVote.entry;
          sl = signalVote.sl;
          tp = signalVote.tp;
          reason = `Seluruh modul serentak ${finalAction} pada harga Pepperstone cTrader ${snapshot.price}.`;
        } else {
          finalAction = "NO_TRADE";
          marketState = "KONSOLIDASI";
          label = "No Trade / Konsolidasi";
          tradeAllowed = false;
          aligned = false;
          entry = null;
          sl = null;
          tp = null;
          reason = "Arah serentak tetapi level Entry/SL/TP tidak valid terhadap harga Pepperstone cTrader real-time.";
        }
      }

      // Pada konflik di Eksklusif/Dev, Grok hanya merangkum catatan konsolidasi (tidak boleh mengubah NO_TRADE)
      let consolidationNote: string | null = null;
      if (
        !tradeAllowed &&
        (access.tier === "eksklusif" || access.tier === "developer" || access.tier === "admin")
      ) {
        const auditRes = await executeRouteChain({
          chain: [
            {
              provider: "openrouter",
              family: "grok",
              model: getModels().grokFast,
              preferredSlot: 2,
              slotOrder: [2, 1, 3, 4],
              sendLowEffort: true,
              maxTokensCap: 120,
            },
            {
              provider: "openrouter",
              family: "nvidia",
              model: getModels().nvOrPaid,
              preferredSlot: 4,
              slotOrder: [4, 1, 2, 3],
              fastProviderSort: true,
              maxTokensCap: 120,
            },
          ],
          pools,
          omniModule: "summary",
          messages: [
            {
              role: "system",
              content:
                'Validator risiko. Keputusan SUDAH TERKUNCI ke NO_TRADE / Konsolidasi. Jangan menyarankan BUY/SELL. Tulis 1 kalimat Bahasa Indonesia tentang area harga/indikator cTrader mana yang harus ditembus sebelum analisis ulang. Balas teks polos singkat.',
            },
            {
              role: "user",
              content: `News=${newsVote.bias}, Chart=${chartVote.bias}, Signal=${signalVote.bias}, Harga=${snapshot.price}, Indikator=${JSON.stringify(snapshot.indicators).slice(0, 1200)}`,
            },
          ],
          temperature: 0.1,
          maxTokens: 120,
          isServiceCall,
          totalBudgetMs: 6500,
          primaryExpectedFamily: "grok",
        });
        if (auditRes.ok) {
          consolidationNote = extractChatText(auditRes.text).slice(0, 220) || null;
        }
      }

      return jsonResp(
        200,
        {
          ok: true,
          unified_verdict: {
            symbol: snapshot.symbol,
            timeframe: snapshot.timeframe,
            tier: access.tier,
            final_action: finalAction,
            market_state: marketState,
            label,
            trade_allowed: tradeAllowed,
            aligned,
            direction_locked: finalAction,
            entry,
            sl,
            tp,
            reason,
            consolidation_note: consolidationNote,
            synced_modules: {
              news: finalAction,
              chart_pattern: finalAction,
              quick_signal: finalAction,
            },
            pillars: {
              news: newsVote,
              chart_pattern: chartVote,
              quick_signal: signalVote,
            },
            ctrader_meta: {
              source: snapshot.source,
              symbol: snapshot.symbol,
              timeframe: snapshot.timeframe,
              price: snapshot.price,
              bid: snapshot.bid,
              ask: snapshot.ask,
              spread_pips: snapshot.spread_pips,
              age_sec: snapshot.age_sec,
              fresh: true,
              indicators_used: Object.keys(snapshot.indicators),
            },
          },
        },
        origin,
        allowedOrigins,
      );
    }

    // === MODE STANDAR (Kompatibel penuh dengan gfxc-hybrid-engine.js, news-carousel.js, news-ai.js, news_pipeline.py) ===
    const rawMsgs = Array.isArray(body.messages) ? body.messages : [];
    if (!rawMsgs.length || rawMsgs.length > 8) {
      return jsonResp(400, { error: "Jumlah messages harus 1-8." }, origin, allowedOrigins);
    }

    let totalChars = 0;
    const messages: ChatMessage[] = [];
    for (const m of rawMsgs) {
      const role = String((m as { role?: unknown })?.role || "");
      const content = (m as { content?: unknown })?.content;
      if (!["system", "user", "assistant"].includes(role) || typeof content !== "string") {
        return jsonResp(400, { error: "Format message tidak valid." }, origin, allowedOrigins);
      }
      totalChars += content.length;
      if (totalChars > 24000) {
        return jsonResp(413, { error: "Payload terlalu panjang." }, origin, allowedOrigins);
      }
      messages.push({ role, content });
    }

    const { module: omniModule, explicit } = resolveModule(body, messages);
    const requestedModel = typeof body.model === "string" ? body.model.trim() : "";

    // Pembatasan ketat paket PEMULA
    if (access.tier === "pemula") {
      if (explicit && PEMULA_LOCKED_EXPLICIT.has(omniModule)) {
        return jsonResp(
          403,
          { error: "Fitur ini terkunci untuk paket Pemula. Upgrade ke Pro atau Eksklusif di menu Paket." },
          origin,
          allowedOrigins,
        );
      }
      if (requestedModel && !NVIDIA_MODEL_RE.test(requestedModel)) {
        return jsonResp(
          403,
          { error: "Paket Pemula hanya mendukung jalur All-Nvidia." },
          origin,
          allowedOrigins,
        );
      }
    }

    // Lock ketat modul News: tolak model non-NVIDIA dari pemanggil mana pun
    if (omniModule === "news" && requestedModel && !NVIDIA_MODEL_RE.test(requestedModel)) {
      return jsonResp(
        400,
        { error: "Modul News terkunci ke model NVIDIA asli." },
        origin,
        allowedOrigins,
      );
    }

    const maxTokens = Math.min(
      isServiceCall ? 8192 : (access.tier === "pemula" ? 220 : 2048),
      Math.max(64, Math.floor(Number(body.max_tokens) || 600)),
    );
    const tempRaw = Number(body.temperature);
    const temperature = Math.min(1, Math.max(0, Number.isFinite(tempRaw) ? tempRaw : 0.2));
    const enableThinking =
      typeof (body.chat_template_kwargs as { enable_thinking?: unknown } | undefined)
        ?.enable_thinking === "boolean"
        ? (body.chat_template_kwargs as { enable_thinking: boolean }).enable_thinking
        : undefined;

    const allowFreeForModule = omniModule !== "cs" && omniModule !== "code";
    const chain = buildPlanChain(access.tier, omniModule, requestedModel, allowFreeForModule);
    const result = await executeRouteChain({
      chain,
      pools,
      omniModule,
      messages,
      temperature,
      maxTokens,
      enableThinking,
      isServiceCall,
      totalBudgetMs: isServiceCall ? 55000 : 28000,
    });

    const omniHeaders: Record<string, string> = {
      "X-OmniRoute-Module": omniModule,
      "X-OmniRoute-Tier": access.tier,
      "X-OmniRoute-Attempt": String(result.attempt),
      "X-OmniRoute-Locked-Native": omniModule === "news" ? "true" : "false",
      "X-OmniRoute-Degraded-Backup": result.degradedBackup ? "true" : "false",
    };
    if (result.provider) omniHeaders["X-OmniRoute-Provider"] = result.provider;
    if (result.family) omniHeaders["X-OmniRoute-Family"] = result.family;
    if (result.model) omniHeaders["X-OmniRoute-Model"] = result.model;
    if (result.keySlot) omniHeaders["X-OmniRoute-Key-Slot"] = result.keySlot;
    if (result.fallbackFrom) omniHeaders["X-OmniRoute-Fallback-From"] = result.fallbackFrom;

    if (!result.ok) {
      return jsonResp(result.status, { error: result.error }, origin, allowedOrigins, omniHeaders);
    }

    return new Response(result.text, {
      status: 200,
      headers: {
        ...corsFor(origin, allowedOrigins),
        "Content-Type": "application/json; charset=utf-8",
        ...omniHeaders,
      },
    });
  } catch (err) {
    if (err instanceof HttpError) {
      return jsonResp(err.status, { error: err.message }, origin, allowedOrigins);
    }
    if (err instanceof Error && err.name === "AbortError") {
      return jsonResp(504, { error: "Koneksi verifikasi timeout. Coba lagi." }, origin, allowedOrigins);
    }
    console.error("ai-proxy omniroute unhandled error:", err);
    return jsonResp(500, { error: "Terjadi kesalahan server AI." }, origin, allowedOrigins);
  }
});
