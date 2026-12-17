/* GenZ Forex - Chart & AI Chart Pattern Scanner Tier Guard V2
 * - Mount overlay & pill sebagai position:fixed (z-index: 9000) di document.body
 *   agar TIDAK tertutup layer Chart.js (z-index 45/60) maupun fixed header.
 * - Berhenti tepat di atas bottom nav agar Beranda/News/Paket tetap bisa diklik.
 * - News, bilah Bloomberg & Chart.js tidak diubah.
 * - Verifikasi sesi & users_profile langsung ke Supabase Auth/REST.
 */
(() => {
  "use strict";

  const DEV_EMAIL = "anjassghhbv@gmail.com";
  const DEFAULT_SB_URL = "https://hirlvprzhpdypjuzfsta.supabase.co";
  const ALL_CATEGORIES = [
    "crypto", "forex", "stock", "comoditi", "energi", "soft-comoditi",
    "stock-intl", "etfs", "indices", "alt-meme", "currency-index"
  ];
  const ALL_TIMEFRAMES = ["M1", "M5", "M15", "M30", "H1", "H4", "D1"];
  const ALL_AI_PATTERNS = ["FVG", "SNR", "SND", "+OB", "-OB", "RBS", "SBR", "BOS", "CHoCH"];

  const PATTERN_ALIASES = {
    "FVG": "FVG", "FAIR_VALUE_GAP": "FVG", "FAIR VALUE GAP": "FVG",
    "SNR": "SNR", "S&R": "SNR", "SUPPORT_RESISTANCE": "SNR",
    "SND": "SND", "S&D": "SND", "SUPPLY_DEMAND": "SND",
    "+OB": "+OB", "OB+": "+OB", "BULL_OB": "+OB", "BULLISH_OB": "+OB", "BULLISH ORDER BLOCK": "+OB",
    "-OB": "-OB", "OB-": "-OB", "BEAR_OB": "-OB", "BEARISH_OB": "-OB", "BEARISH ORDER BLOCK": "-OB",
    "RBS": "RBS", "SBR": "SBR", "BOS": "BOS", "CHOCH": "CHoCH", "CH0CH": "CHoCH"
  };

  const CATEGORY_MATCHERS = [
    ["soft-comoditi", ["soft-comoditi", "soft comoditi", "soft commodities", "soft co"]],
    ["stock-intl", ["stock-intl", "stock intl", "saham intl", "international stock"]],
    ["currency-index", ["currency-index", "currency index", "indeks mata uang"]],
    ["alt-meme", ["alt-meme", "alt & meme", "alt meme", "altcoin"]],
    ["comoditi", ["comoditi", "komoditi", "commodity", "commodities"]],
    ["crypto", ["crypto", "kripto"]],
    ["forex", ["forex", "fx"]],
    ["stock", ["stock", "saham"]],
    ["energi", ["energi", "energy"]],
    ["etfs", ["etfs", "etf"]],
    ["indices", ["indices", "indeks", "index"]]
  ];

  const TF_ALIAS = {
    "1M": "M1", "M1": "M1", "5M": "M5", "M5": "M5", "15M": "M15", "M15": "M15",
    "30M": "M30", "M30": "M30", "1H": "H1", "H1": "H1", "4H": "H4", "H4": "H4",
    "1D": "D1", "D1": "D1"
  };

  const DEFAULT_TIERS = {
    unsubscribed: {
      tier: "unsubscribed",
      label: "BELUM BERLANGGANAN • TERKUNCI",
      chart_unlocked: false,
      unlimited: false,
      allowed_categories: [],
      max_pairs_per_category: 0,
      allowed_timeframes: [],
      scanner_enabled: false,
      scanner_mode: "locked",
      allowed_patterns: [],
      locked_patterns: ALL_AI_PATTERNS.slice(),
      overlay_message: "Chart & AI Chart Pattern Scanner terkunci untuk akun yang belum berlangganan. Pilih paket Pemula, Pro, atau Eksklusif untuk membuka akses."
    },
    pemula: {
      tier: "pemula",
      label: "PAKET PEMULA • KOMODITI 1 PAIR",
      chart_unlocked: true,
      unlimited: false,
      allowed_categories: ["comoditi"],
      max_pairs_per_category: 1,
      allowed_timeframes: ALL_TIMEFRAMES.slice(),
      scanner_enabled: false,
      scanner_mode: "locked",
      allowed_patterns: [],
      locked_patterns: ALL_AI_PATTERNS.slice(),
      overlay_message: "AI Chart Pattern Scanner terkunci di paket Pemula. Upgrade ke Pro untuk membuka SNR & SND."
    },
    pro: {
      tier: "pro",
      label: "PAKET PRO • AI SCANNER SNR & SND",
      chart_unlocked: true,
      unlimited: false,
      allowed_categories: ["comoditi", "forex", "crypto"],
      max_pairs_per_category: null,
      allowed_timeframes: ALL_TIMEFRAMES.slice(),
      scanner_enabled: true,
      scanner_mode: "standard",
      allowed_patterns: ["SNR", "SND"],
      locked_patterns: ["FVG", "+OB", "-OB", "RBS", "SBR", "BOS", "CHoCH"],
      overlay_message: "Upgrade ke Eksklusif untuk membuka FVG, +OB, -OB, RBS, SBR, BOS & CHoCH serta semua 11 slot pair."
    },
    eksklusif: {
      tier: "eksklusif",
      label: "PAKET EKSKLUSIF • ALL PAIR & 9 POLA AI",
      chart_unlocked: true,
      unlimited: false,
      allowed_categories: ALL_CATEGORIES.slice(),
      max_pairs_per_category: null,
      allowed_timeframes: ALL_TIMEFRAMES.slice(),
      scanner_enabled: true,
      scanner_mode: "fast",
      allowed_patterns: ALL_AI_PATTERNS.slice(),
      locked_patterns: [],
      overlay_message: ""
    },
    developer: {
      tier: "developer",
      label: "DEVELOPER • UNLIMITED",
      chart_unlocked: true,
      unlimited: true,
      allowed_categories: ALL_CATEGORIES.slice(),
      max_pairs_per_category: null,
      allowed_timeframes: ALL_TIMEFRAMES.slice(),
      scanner_enabled: true,
      scanner_mode: "unlimited",
      allowed_patterns: ALL_AI_PATTERNS.slice(),
      locked_patterns: [],
      overlay_message: ""
    }
  };

  let policyTiers = Object.assign({}, DEFAULT_TIERS);
  let activeEntitlement = cloneEnt(DEFAULT_TIERS.unsubscribed);
  let lastReason = "verifying";
  let lastVerifiedUser = null;
  let lastVerifyTs = 0;
  let verifyingPromise = null;
  let activePatterns = [];
  let registeredAiEngine = null;
  let guardTimer = null;
  let toastTimer = null;
  let observer = null;
  let pillExpanded = false;
  let autoSwitchedOnceForTier = "";
  let initialized = false;

  function cloneEnt(e) {
    return Object.assign({}, e, {
      allowed_categories: Array.isArray(e.allowed_categories) ? e.allowed_categories.slice() : [],
      allowed_timeframes: Array.isArray(e.allowed_timeframes) ? e.allowed_timeframes.slice() : [],
      allowed_patterns: Array.isArray(e.allowed_patterns) ? e.allowed_patterns.slice() : [],
      locked_patterns: Array.isArray(e.locked_patterns) ? e.locked_patterns.slice() : []
    });
  }

  function escHtml(v) {
    return String(v || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function normalizePattern(raw) {
    const key = String(raw || "").replace(/\s+/g, " ").trim().toUpperCase();
    return PATTERN_ALIASES[key] || "";
  }

  function normalizeCategoryText(raw) {
    const clean = String(raw || "")
      .toLowerCase()
      .replace(/🔒/g, "")
      .replace(/^\s*\d+\s*[\.\)]\s*/, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!clean || clean.length > 32) return "";
    for (const [id, keys] of CATEGORY_MATCHERS) {
      for (const k of keys) {
        if (clean === k || clean.startsWith(k + " ")) return id;
      }
    }
    return "";
  }

  function normalizeTimeframeText(raw) {
    const clean = String(raw || "").replace(/🔒/g, "").trim().toUpperCase();
    return TF_ALIAS[clean] || "";
  }

  function resolveTierFromProfile(profile) {
    if (!profile || typeof profile !== "object") return "unsubscribed";
    const email = String(profile.email || profile.user_email || "").trim().toLowerCase();
    if (email === DEV_EMAIL) return "developer";

    const roleRaw = String(profile.role || "").trim().toLowerCase();
    if (roleRaw === "expired" || roleRaw === "banned" || roleRaw === "suspended") {
      return "unsubscribed";
    }

    const now = Date.now();
    for (const expKey of ["plan_expires_at", "subscription_expires_at", "expires_at"]) {
      const val = profile[expKey];
      if (!val) continue;
      const ms = Date.parse(String(val));
      if (!Number.isNaN(ms) && ms <= now) return "unsubscribed";
    }

    if (roleRaw === "developer" || roleRaw === "dev") return "developer";

    for (const field of ["subscription_tier", "paket", "plan", "active_plan", "tier", "role"]) {
      const v = String(profile[field] || "").trim().toLowerCase();
      if (!v) continue;
      if (v.includes("eksklusif") || v.includes("exclusive")) return "eksklusif";
      if (/\bpro\b/.test(v)) return "pro";
      if (v.includes("pemula") || v.includes("starter")) return "pemula";
    }
    return "unsubscribed";
  }

  function getEntitlementByTier(tier) {
    const t = policyTiers[tier] || DEFAULT_TIERS[tier] || DEFAULT_TIERS.unsubscribed;
    return cloneEnt(t);
  }

  function injectStyles() {
    if (document.getElementById("gfxc-tier-guard-styles")) return;
    const style = document.createElement("style");
    style.id = "gfxc-tier-guard-styles";
    style.textContent = `
      #gfxc-tier-bar {
        position: fixed; left: 8px; z-index: 9001;
        max-width: calc(100vw - 74px);
        display: flex; flex-direction: column; gap: 6px;
        pointer-events: auto;
        font-family: inherit;
      }
      .gfxc-tier-toggle {
        display: inline-flex; align-items: center; gap: 6px;
        width: fit-content; max-width: 100%;
        padding: 4px 10px; border-radius: 999px;
        background: rgba(15, 23, 42, 0.92);
        border: 1px solid rgba(52, 211, 153, 0.5);
        color: #6ee7b7; font-size: 10px; font-weight: 800;
        letter-spacing: 0.3px; cursor: pointer;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45);
        backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
      }
      #gfxc-tier-bar.is-dev .gfxc-tier-toggle {
        border-color: rgba(56, 189, 248, 0.65); color: #38bdf8;
      }
      #gfxc-tier-bar.is-pemula .gfxc-tier-toggle {
        border-color: rgba(251, 191, 36, 0.55); color: #fde68a;
      }
      .gfxc-pattern-drawer {
        display: flex; flex-wrap: wrap; gap: 4px;
        padding: 7px 9px; border-radius: 12px;
        background: rgba(2, 6, 23, 0.94);
        border: 1px solid rgba(52, 211, 153, 0.35);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
      }
      .gfxc-pat-chip {
        font-size: 9.5px; font-weight: 700; padding: 2px 7px; border-radius: 999px;
        border: 1px solid rgba(52, 211, 153, 0.45); color: #6ee7b7;
        background: rgba(6, 78, 59, 0.5);
      }
      .gfxc-pat-chip.is-locked {
        border-color: rgba(148, 163, 184, 0.3); color: #94a3b8;
        background: rgba(30, 41, 59, 0.78); opacity: 0.8;
      }
      [data-gfxc-locked="1"] {
        opacity: 0.4 !important;
        filter: grayscale(0.75) !important;
        position: relative !important;
      }
      [data-gfxc-locked="1"]::after {
        content: " 🔒";
        font-size: 9px;
      }
      #gfxc-tier-lock-overlay {
        position: fixed; left: 0; right: 0; top: 0; bottom: 84px;
        z-index: 9000;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        text-align: center; padding: 20px 16px;
        background: rgba(2, 6, 23, 0.92);
        backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
        overflow-y: auto; pointer-events: auto;
      }
      #gfxc-tier-lock-overlay .gfxc-lock-card {
        max-width: 340px; width: 100%; padding: 24px 18px;
        border-radius: 18px; background: rgba(15, 23, 42, 0.98);
        border: 1px solid rgba(251, 113, 133, 0.45);
        box-shadow: 0 20px 44px rgba(0, 0, 0, 0.65);
      }
      #gfxc-tier-lock-overlay .gfxc-lock-badge {
        display: inline-block; font-size: 10px; font-weight: 800;
        letter-spacing: 0.5px; padding: 3px 10px; border-radius: 999px;
        background: rgba(242, 54, 69, 0.2); color: #fb7185;
        border: 1px solid rgba(251, 113, 133, 0.45); margin-bottom: 10px;
      }
      #gfxc-tier-lock-overlay h3 {
        margin: 6px 0 8px; font-size: 17px; font-weight: 800; color: #f8fafc;
      }
      #gfxc-tier-lock-overlay p {
        margin: 0 0 14px; font-size: 12.5px; line-height: 1.5; color: #cbd5e1;
      }
      .gfxc-lock-meta {
        font-size: 10.5px; color: #94a3b8; margin-bottom: 14px;
      }
      .gfxc-lock-cta {
        display: inline-flex; align-items: center; justify-content: center;
        border: none; cursor: pointer; font-weight: 800; font-size: 13px;
        padding: 11px 18px; border-radius: 12px;
        background: linear-gradient(135deg, #10b981, #059669);
        color: #022c22; width: 100%;
      }
      #gfxc-tier-toast {
        position: fixed; left: 50%; bottom: 92px; transform: translateX(-50%);
        z-index: 9010; max-width: 92vw; padding: 10px 14px;
        border-radius: 12px; background: rgba(15, 23, 42, 0.98);
        border: 1px solid rgba(251, 191, 36, 0.55); color: #f8fafc;
        font-size: 12px; font-weight: 600; display: flex; align-items: center; gap: 10px;
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.55);
      }
      #gfxc-tier-toast button {
        border: none; border-radius: 8px; padding: 5px 10px;
        background: #10b981; color: #022c22; font-weight: 800; font-size: 11px;
        white-space: nowrap; cursor: pointer;
      }
    `;
    document.head.appendChild(style);
  }

  function getBottomNavHeight() {
    const navChart = document.getElementById("nav-chart");
    if (navChart) {
      const bar = navChart.closest("nav, footer, .bottom-nav, .liquid-nav") || navChart.parentElement;
      if (bar) {
        const rect = bar.getBoundingClientRect();
        if (rect.height > 20 && rect.top > window.innerHeight * 0.4) {
          return Math.max(56, Math.round(window.innerHeight - rect.top));
        }
      }
    }
    return 84;
  }

  function isElementDisplayed(el) {
    if (!el || el.hidden) return false;
    if (el.classList && (el.classList.contains("hidden") || el.classList.contains("d-none") || el.classList.contains("is-hidden"))) {
      return false;
    }
    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity || "1") < 0.05) {
      return false;
    }
    return true;
  }

  function isChartViewActive() {
    const navChart = document.getElementById("nav-chart");
    const isTabActive = (el) => {
      if (!el) return false;
      return (
        el.classList.contains("active") ||
        el.classList.contains("is-active") ||
        el.getAttribute("aria-selected") === "true" ||
        el.getAttribute("aria-current") === "page"
      );
    };
    if (navChart) {
      if (isTabActive(navChart)) return true;
      const otherTabs = Array.from(document.querySelectorAll(".liquid-tab, [id^='nav-']"));
      if (otherTabs.some((t) => t !== navChart && isTabActive(t))) return false;
    }

    const viewEl = document.getElementById("view-chart");
    if (viewEl && isElementDisplayed(viewEl)) {
      const rect = viewEl.getBoundingClientRect();
      if (rect.height > 40 && rect.width > 40) return true;
    }

    const wsEl = document.getElementById("gfxc-chart-workspace-root");
    if (wsEl && isElementDisplayed(wsEl)) {
      const rect = wsEl.getBoundingClientRect();
      if (rect.height > 80 && rect.width > 80) return true;
    }

    return false;
  }

  function getChartContainers() {
    const ids = ["view-chart", "gfxc-chart-workspace-root"];
    const found = [];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el && !found.includes(el)) found.push(el);
    }
    Array.from(document.querySelectorAll("[aria-label='AI Chart Pattern Scanner']")).forEach((el) => {
      if (!found.includes(el)) found.push(el);
    });
    return found;
  }

  function showToast(msg) {
    injectStyles();
    let el = document.getElementById("gfxc-tier-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "gfxc-tier-toast";
      document.body.appendChild(el);
    }
    el.style.bottom = (getBottomNavHeight() + 10) + "px";
    el.innerHTML = `<span>${escHtml(msg)}</span><button type="button" id="gfxc-toast-upgrade">Lihat Paket</button>`;
    const btn = el.querySelector("#gfxc-toast-upgrade");
    if (btn) btn.onclick = () => { el.remove(); goToPaket(); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (el.parentNode) el.remove(); }, 3600);
  }

  function goToPaket() {
    const navBtn = document.getElementById("nav-paket") || document.querySelector("[data-view='paket'], [data-tab='paket']");
    if (navBtn) { navBtn.click(); return; }
    const candidates = Array.from(document.querySelectorAll("nav button, nav a, footer button, [role='tab']"));
    const found = candidates.find((el) => /^paket$/i.test((el.textContent || "").trim()));
    if (found) found.click();
  }

  function findSupabaseContext() {
    const cfg = (window.APP_CONFIG && window.APP_CONFIG.supabase) || {};
    let client = (window.GenzDB && window.GenzDB.sb) || window.supabaseClient || window.sb || null;
    if (!client) {
      try {
        for (const k of Object.keys(window)) {
          const val = window[k];
          if (val && typeof val === "object" && typeof val.from === "function" && val.supabaseUrl) {
            client = val;
            break;
          }
        }
      } catch (_) {}
    }
    const url = String(cfg.url || window.SUPABASE_URL || (client && client.supabaseUrl) || DEFAULT_SB_URL).replace(/\/+$/, "");
    const anonKey = String(
      cfg.anonKey ||
      window.SUPABASE_ANON_KEY ||
      window.SUPABASE_KEY ||
      (client && client.supabaseKey) ||
      (client && client.rest && client.rest.headers && client.rest.headers.apikey) ||
      ""
    );
    return { client, url, anonKey };
  }

  function readTokenFromStorage() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || "";
        if (k.startsWith("sb-") && k.endsWith("-auth-token")) {
          const parsed = JSON.parse(localStorage.getItem(k) || "{}");
          if (parsed && parsed.access_token) return parsed.access_token;
          if (parsed && parsed.currentSession && parsed.currentSession.access_token) {
            return parsed.currentSession.access_token;
          }
        }
      }
    } catch (_) {}
    return "";
  }

  async function loadPolicyJson() {
    try {
      const res = await fetch(`./data/tier_policy.json?t=${Math.floor(Date.now() / 60000)}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.tiers && typeof data.tiers === "object") {
        policyTiers = Object.assign({}, DEFAULT_TIERS, data.tiers);
      }
    } catch (_) {}
  }

  async function verifyEntitlementFromSupabase(force) {
    if (!force && verifyingPromise) return verifyingPromise;
    if (!force && Date.now() - lastVerifyTs < 15000 && lastVerifiedUser !== null) {
      return activeEntitlement;
    }

    verifyingPromise = (async () => {
      await loadPolicyJson();
      const { client, url, anonKey } = findSupabaseContext();
      let accessToken = "";
      let authUser = null;

      try {
        if (client && client.auth && typeof client.auth.getSession === "function") {
          const sessRes = await client.auth.getSession();
          accessToken = (sessRes && sessRes.data && sessRes.data.session && sessRes.data.session.access_token) || "";
        }
      } catch (_) {}

      if (!accessToken) accessToken = readTokenFromStorage();

      if (accessToken && anonKey) {
        try {
          const uRes = await fetch(`${url}/auth/v1/user`, {
            headers: { apikey: anonKey, Authorization: `Bearer ${accessToken}`, Accept: "application/json" }
          });
          if (uRes.ok) authUser = await uRes.json();
        } catch (_) {}
      } else if (client && client.auth && typeof client.auth.getUser === "function") {
        try {
          const uRes = await client.auth.getUser();
          if (uRes && uRes.data && uRes.data.user) authUser = uRes.data.user;
        } catch (_) {}
      }

      if (!authUser || !authUser.email) {
        lastVerifiedUser = null;
        lastReason = accessToken ? "sesi_tidak_valid" : "belum_login";
        lastVerifyTs = Date.now();
        activeEntitlement = getEntitlementByTier("unsubscribed");
        activePatterns = [];
        applyChartGuards();
        return activeEntitlement;
      }

      const email = String(authUser.email || "").trim().toLowerCase();
      const uid = String(authUser.id || "").trim();
      lastVerifiedUser = { id: uid, email };

      if (email === DEV_EMAIL) {
        lastReason = "dev_email";
        lastVerifyTs = Date.now();
        activeEntitlement = getEntitlementByTier("developer");
        applyChartGuards();
        return activeEntitlement;
      }

      let profile = { id: uid, email };
      let foundProfile = false;
      if (accessToken && anonKey) {
        const headers = { apikey: anonKey, Authorization: `Bearer ${accessToken}`, Accept: "application/json" };
        for (const [col, val] of [["id", uid], ["user_id", uid], ["email", email]]) {
          if (!val) continue;
          try {
            const pRes = await fetch(
              `${url}/rest/v1/users_profile?${col}=eq.${encodeURIComponent(val)}&select=*&limit=1`,
              { headers }
            );
            if (pRes.ok) {
              const rows = await pRes.json();
              if (Array.isArray(rows) && rows.length) {
                profile = Object.assign({ id: uid, email }, rows[0]);
                foundProfile = true;
                break;
              }
            }
          } catch (_) {}
        }
      } else if (client && typeof client.from === "function") {
        try {
          const q = await client.from("users_profile").select("*").eq("id", uid).limit(1);
          if (q && Array.isArray(q.data) && q.data.length) {
            profile = Object.assign({ id: uid, email }, q.data[0]);
            foundProfile = true;
          }
        } catch (_) {}
      }

      const resolvedTier = resolveTierFromProfile(profile);
      lastReason = foundProfile
        ? `profile:${profile.active_plan || profile.role || "kosong"}`
        : "profil_tidak_ditemukan";
      lastVerifyTs = Date.now();
      activeEntitlement = getEntitlementByTier(resolvedTier);
      activePatterns = filterPatternsInternal(activePatterns).patterns;
      applyChartGuards();
      return activeEntitlement;
    })();

    try {
      return await verifyingPromise;
    } finally {
      verifyingPromise = null;
    }
  }

  function removeOverlays() {
    const ov = document.getElementById("gfxc-tier-lock-overlay");
    if (ov) ov.remove();
    const bar = document.getElementById("gfxc-tier-bar");
    if (bar) bar.remove();
  }

  function renderFullLockOverlay(navH) {
    let ov = document.getElementById("gfxc-tier-lock-overlay");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "gfxc-tier-lock-overlay";
      document.body.appendChild(ov);
    }
    ov.style.bottom = navH + "px";

    const statusText = lastReason === "belum_login"
      ? "Status: Belum login"
      : lastReason === "verifying"
      ? "Status: Memeriksa paket aktif..."
      : `Status: ${lastReason.replace(/^profile:/, "Paket ")}`;
    const sig = `${activeEntitlement.tier}|${statusText}|${activeEntitlement.overlay_message}`;
    if (ov.dataset.sig === sig) return;
    ov.dataset.sig = sig;

    ov.innerHTML = `
      <div class="gfxc-lock-card">
        <span class="gfxc-lock-badge">${escHtml(activeEntitlement.label)}</span>
        <div style="font-size:32px;line-height:1;">🔒</div>
        <h3>Chart & AI Scanner Terkunci</h3>
        <p>${escHtml(activeEntitlement.overlay_message || "Pilih paket Pemula, Pro, atau Eksklusif untuk membuka akses.")}</p>
        <div class="gfxc-lock-meta">${escHtml(statusText)}</div>
        <button type="button" class="gfxc-lock-cta" id="gfxc-lock-go-paket">Pilih Paket Langganan</button>
      </div>
    `;
    const btn = ov.querySelector("#gfxc-lock-go-paket");
    if (btn) btn.onclick = goToPaket;
  }

  function renderFloatingPill(navH) {
    let bar = document.getElementById("gfxc-tier-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "gfxc-tier-bar";
      document.body.appendChild(bar);
    }
    bar.style.bottom = (navH + 26) + "px";
    bar.classList.toggle("is-dev", activeEntitlement.tier === "developer");
    bar.classList.toggle("is-pemula", activeEntitlement.tier === "pemula");

    const allowedSet = new Set(activeEntitlement.allowed_patterns);
    const patKey = activePatterns.map((p) => p.type).join(",");
    const sig = `${activeEntitlement.tier}|${pillExpanded ? 1 : 0}|${patKey}`;
    if (bar.dataset.sig === sig) return;
    bar.dataset.sig = sig;

    const arrow = pillExpanded ? "▾" : "▸";
    const countOk = activeEntitlement.scanner_enabled ? activeEntitlement.allowed_patterns.length : 0;
    const chipsHtml = pillExpanded
      ? `<div class="gfxc-pattern-drawer">${ALL_AI_PATTERNS.map((pat) => {
          const ok = activeEntitlement.scanner_enabled && allowedSet.has(pat);
          const cnt = ok ? activePatterns.filter((p) => p.type === pat).length : 0;
          return `<span class="gfxc-pat-chip ${ok ? "" : "is-locked"}">${ok ? "" : "🔒 "}${escHtml(pat)}${cnt ? " (" + cnt + ")" : ""}</span>`;
        }).join("")}</div>`
      : "";

    bar.innerHTML = `${chipsHtml}<button type="button" class="gfxc-tier-toggle" id="gfxc-tier-toggle-btn">${escHtml(activeEntitlement.label)} • ${countOk}/9 Pola ${arrow}</button>`;
    const tBtn = bar.querySelector("#gfxc-tier-toggle-btn");
    if (tBtn) {
      tBtn.onclick = (e) => {
        e.stopPropagation();
        pillExpanded = !pillExpanded;
        renderFloatingPill(getBottomNavHeight());
      };
    }
  }

  function clearLocks(containers) {
    containers.forEach((root) => {
      root.querySelectorAll("[data-gfxc-locked='1']").forEach((el) => {
        el.removeAttribute("data-gfxc-locked");
        el.removeAttribute("data-gfxc-lock-reason");
      });
    });
  }

  function applyChartGuards() {
    injectStyles();
    if (!isChartViewActive()) {
      removeOverlays();
      return;
    }

    const navH = getBottomNavHeight();
    const containers = getChartContainers();
    clearLocks(containers);

    if (!activeEntitlement.chart_unlocked) {
      const bar = document.getElementById("gfxc-tier-bar");
      if (bar) bar.remove();
      renderFullLockOverlay(navH);
      return;
    }

    const ov = document.getElementById("gfxc-tier-lock-overlay");
    if (ov) ov.remove();
    renderFloatingPill(navH);

    if (activeEntitlement.unlimited || activeEntitlement.tier === "developer") {
      return;
    }

    const allowedCats = new Set(activeEntitlement.allowed_categories);
    const allowedTfs = new Set(activeEntitlement.allowed_timeframes);
    let firstAllowedCatBtn = null;
    let activeCatIsLocked = false;
    const pairButtons = [];

    const seen = new Set();
    for (const root of containers) {
      const controls = root.querySelectorAll("button, [role='tab'], [data-category], [data-slot]");
      for (const el of controls) {
        if (seen.has(el) || el.closest("#gfxc-tier-bar, #gfxc-tier-lock-overlay")) continue;
        seen.add(el);

        const attrCat = el.getAttribute("data-category") || el.getAttribute("data-cat") || el.getAttribute("data-slot") || "";
        const rawTxt = (el.textContent || "").trim();
        const catId = normalizeCategoryText(attrCat) || normalizeCategoryText(rawTxt);

        if (catId) {
          if (!allowedCats.has(catId)) {
            el.setAttribute("data-gfxc-locked", "1");
            el.setAttribute(
              "data-gfxc-lock-reason",
              `Slot ${catId.toUpperCase()} terkunci di ${activeEntitlement.label}. Upgrade paket untuk membukanya.`
            );
            if (el.getAttribute("aria-selected") === "true" || /\b(active|selected)\b/i.test(el.className || "")) {
              activeCatIsLocked = true;
            }
          } else if (!firstAllowedCatBtn) {
            firstAllowedCatBtn = el;
          }
          continue;
        }

        const tf = normalizeTimeframeText(el.getAttribute("data-tf") || el.getAttribute("data-timeframe") || rawTxt);
        if (tf && !allowedTfs.has(tf)) {
          el.setAttribute("data-gfxc-locked", "1");
          el.setAttribute("data-gfxc-lock-reason", `Timeframe ${tf} terkunci pada paket aktif Anda.`);
          continue;
        }

        if (/^[A-Z]{2,6}\s*\/\s*[A-Z]{2,5}$/i.test(rawTxt.replace(/🔒/g, "").trim())) {
          pairButtons.push(el);
        }
      }
    }

    const maxPairs = activeEntitlement.max_pairs_per_category;
    if (typeof maxPairs === "number" && maxPairs > 0 && pairButtons.length > maxPairs) {
      pairButtons.slice(maxPairs).forEach((el) => {
        el.setAttribute("data-gfxc-locked", "1");
        el.setAttribute("data-gfxc-lock-reason", `Paket Pemula hanya membuka ${maxPairs} pair Komoditi. Upgrade ke Pro untuk membuka lebih banyak pair.`);
      });
    }

    if (activeCatIsLocked && firstAllowedCatBtn && autoSwitchedOnceForTier !== activeEntitlement.tier) {
      autoSwitchedOnceForTier = activeEntitlement.tier;
      setTimeout(() => { try { firstAllowedCatBtn.click(); } catch (_) {} }, 80);
    }
  }

  function filterPatternsInternal(rawPatterns) {
    const allowedSet = new Set(activeEntitlement.allowed_patterns);
    const kept = [];
    const blocked = [];
    const list = Array.isArray(rawPatterns) ? rawPatterns : [];

    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const norm = normalizePattern(item.type || item.pattern || item.label);
      if (!norm) continue;
      if (activeEntitlement.scanner_enabled && allowedSet.has(norm)) {
        kept.push(Object.assign({}, item, { type: norm }));
      } else if (!blocked.includes(norm)) {
        blocked.push(norm);
      }
    }

    return {
      tier: activeEntitlement.tier,
      label: activeEntitlement.label,
      scanner_enabled: activeEntitlement.scanner_enabled,
      scanner_mode: activeEntitlement.scanner_mode,
      allowed_patterns: activeEntitlement.allowed_patterns.slice(),
      patterns: kept,
      blocked_patterns: blocked
    };
  }

  function scheduleApply(delay) {
    clearTimeout(guardTimer);
    guardTimer = setTimeout(applyChartGuards, delay || 120);
  }

  document.addEventListener("click", (e) => {
    const target = e.target && e.target.closest ? e.target.closest("[data-gfxc-locked='1']") : null;
    if (target) {
      const containers = getChartContainers();
      if (containers.some((c) => c.contains(target))) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        showToast(target.getAttribute("data-gfxc-lock-reason") || "Fitur ini terkunci pada paket Anda saat ini.");
        return;
      }
    }

    if (e.target && e.target.closest && e.target.closest(".liquid-tab, [id^='nav-']")) {
      setTimeout(() => {
        applyChartGuards();
        if (isChartViewActive()) verifyEntitlementFromSupabase(true);
      }, 60);
      setTimeout(applyChartGuards, 260);
    }
  }, true);

  window.GFXC_AI_SCANNER_ADAPTER = {
    getConfig() {
      return {
        tier: activeEntitlement.tier,
        label: activeEntitlement.label,
        chart_unlocked: activeEntitlement.chart_unlocked,
        unlimited: activeEntitlement.unlimited,
        scanner_enabled: activeEntitlement.scanner_enabled,
        scanner_mode: activeEntitlement.scanner_mode,
        allowed_categories: activeEntitlement.allowed_categories.slice(),
        allowed_timeframes: activeEntitlement.allowed_timeframes.slice(),
        allowed_patterns: activeEntitlement.allowed_patterns.slice(),
        locked_patterns: activeEntitlement.locked_patterns.slice()
      };
    },
    registerEngine(fn) {
      if (typeof fn === "function") registeredAiEngine = fn;
    },
    applyPatterns(rawPatterns, meta) {
      const res = filterPatternsInternal(rawPatterns);
      activePatterns = res.patterns;
      if (isChartViewActive() && activeEntitlement.chart_unlocked) {
        renderFloatingPill(getBottomNavHeight());
      }
      window.dispatchEvent(new CustomEvent("gfxc:ai-patterns-updated", { detail: Object.assign({}, res, meta || {}) }));
      return res;
    },
    async runScan(context) {
      await verifyEntitlementFromSupabase(false);
      if (!activeEntitlement.scanner_enabled) return filterPatternsInternal([]);
      if (typeof registeredAiEngine !== "function") {
        return Object.assign(filterPatternsInternal([]), { pending_ai_engine: true });
      }
      const cfg = this.getConfig();
      const raw = await registeredAiEngine(Object.assign({}, context || {}, cfg));
      return this.applyPatterns(raw, context);
    },
    getActivePatterns: () => activePatterns.slice(),
    clearPatterns() {
      activePatterns = [];
      if (isChartViewActive() && activeEntitlement.chart_unlocked) {
        renderFloatingPill(getBottomNavHeight());
      }
      window.dispatchEvent(new CustomEvent("gfxc:ai-patterns-updated", { detail: filterPatternsInternal([]) }));
    }
  };

  window.GenzChartAccess = {
    getEntitlement: () => cloneEnt(activeEntitlement),
    getDebug: () => ({ tier: activeEntitlement.tier, reason: lastReason, chartActive: isChartViewActive(), navH: getBottomNavHeight() }),
    refreshEntitlement: (force) => verifyEntitlementFromSupabase(Boolean(force)),
    canAccessCategory: (catId) => activeEntitlement.unlimited || activeEntitlement.allowed_categories.includes(normalizeCategoryText(catId) || catId),
    canAccessTimeframe: (tf) => activeEntitlement.unlimited || activeEntitlement.allowed_timeframes.includes(normalizeTimeframeText(tf) || tf),
    filterPatterns: filterPatternsInternal,
    goToPaket
  };

  const origGetPkg = window.GenzGetUserPackage;
  if (typeof origGetPkg === "function") {
    window.GenzGetUserPackage = function (profileOverride) {
      const orig = origGetPkg(profileOverride);
      return Object.assign({}, orig, { chartEntitlement: cloneEnt(activeEntitlement) });
    };
  }

  function startObserver() {
    if (observer || !document.body) return;
    observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        const tgt = m.target;
        if (tgt && tgt.closest && tgt.closest("#gfxc-tier-bar, #gfxc-tier-lock-overlay, #gfxc-tier-toast")) {
          continue;
        }
        if (m.type === "childList" && (m.addedNodes.length || m.removedNodes.length)) {
          scheduleApply(120);
          return;
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function init() {
    if (initialized) return;
    initialized = true;
    startObserver();
    applyChartGuards();
    verifyEntitlementFromSupabase(true);
    setTimeout(applyChartGuards, 350);
    setTimeout(applyChartGuards, 900);
  }

  window.addEventListener("gfxc:plan-updated", () => verifyEntitlementFromSupabase(true));
  window.addEventListener("resize", () => scheduleApply(100));
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  setInterval(() => {
    if (isChartViewActive()) {
      verifyEntitlementFromSupabase(false);
    }
  }, 60000);
})();
