/* GenZ Forex - Chart & AI Chart Pattern Scanner Tier Guard V3
 * - Perpindahan tab Paket/News/Beranda/Calendar/CS/Profil menutup overlay seketika & mulus.
 * - Deteksi tab aktif & view aktif lengkap (class, aria, data-*, viewport, elementFromPoint).
 * - Teks kunci terbaru, tanpa baris Status trial, dan tanpa pill status untuk semua akun.
 * - News, bilah Bloomberg & Chart.js tidak diubah.
 */
(() => {
  "use strict";

  const DEV_EMAIL = "anjassghhbv@gmail.com";
  const DEFAULT_SB_URL = "https://hirlvprzhpdypjuzfsta.supabase.co";
  const DEFAULT_LOCK_MSG = "Chart & AI pattern scanner terkunci karna akun anda belum berlangganan paket yang aktif, Silahkan aktifkan Paket Pemula, pro ataupun eksklusif untuk membuka akses Chart & Ai pattern scanner";

  const EXTRA_ACTIVE_CLASSES = ["is-active"];
  const EXTRA_NON_CHART_VIEW_IDS = ["view-beranda", "view-news", "view-profil"];

  const ACTIVE_CLASSES = Array.from(new Set([
    "active", "is-active", "selected", "is-selected",
    "current", "is-current", "on", "tab-active",
    "active-tab", "nav-active", "is-open"
  ].concat(EXTRA_ACTIVE_CLASSES)));

  const VIEW_ACTIVE_CLASSES = [
    "active", "is-active", "show", "view-active", "active-view", "is-visible", "open"
  ];

  const KNOWN_TABS = new Set([
    "beranda", "home", "chart", "news", "calendar", "paket", "cs", "profil", "profile"
  ]);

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
      overlay_message: DEFAULT_LOCK_MSG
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
  let leaveTimer = null;
  let isLeaving = false;
  let activeNavOverride = null;
  let overrideTs = 0;
  let domObserver = null;
  const observedAttrNodes = new WeakSet();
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
        overflow-y: auto;
        opacity: 1;
        transform: translateY(0) scale(1);
        transition: opacity 180ms cubic-bezier(0.22, 1, 0.36, 1), transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
        pointer-events: auto;
        will-change: opacity, transform;
      }
      #gfxc-tier-lock-overlay.is-entering {
        opacity: 0;
        transform: translateY(8px) scale(0.985);
      }
      #gfxc-tier-lock-overlay.is-leaving {
        opacity: 0 !important;
        transform: translateY(8px) scale(0.985) !important;
        pointer-events: none !important;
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
        margin: 0 0 16px; font-size: 12.5px; line-height: 1.5; color: #cbd5e1;
      }
      .gfxc-lock-cta {
        display: inline-flex; align-items: center; justify-content: center;
        border: none; cursor: pointer; font-weight: 800; font-size: 13px;
        padding: 11px 18px; border-radius: 12px;
        background: linear-gradient(135deg, #10b981, #059669);
        color: #022c22; width: 100%;
        -webkit-tap-highlight-color: transparent;
      }
      .gfxc-lock-cta:active {
        transform: scale(0.98);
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

  function setNavOverride(key) {
    activeNavOverride = key;
    overrideTs = Date.now();
  }

  function getBottomNavKey(el) {
    if (!el || !el.closest) return "";
    if (el.closest("#gfxc-tier-lock-overlay, #gfxc-tier-toast, #gfxc-chart-workspace-root, #view-chart")) {
      return "";
    }
    const id = String(el.id || "").toLowerCase();
    if (id.startsWith("nav-")) {
      const k = id.slice(4);
      if (k) return k === "home" ? "beranda" : k === "profile" ? "profil" : k;
    }
    const dataTab = String(el.getAttribute("data-view") || el.getAttribute("data-tab") || "").toLowerCase().trim();
    if (KNOWN_TABS.has(dataTab)) {
      return dataTab === "home" ? "beranda" : dataTab === "profile" ? "profil" : dataTab;
    }
    if (el.classList && el.classList.contains("liquid-tab")) {
      const txt = String(el.textContent || "").toLowerCase().trim();
      if (KNOWN_TABS.has(txt)) {
        return txt === "home" ? "beranda" : txt === "profile" ? "profil" : txt;
      }
    }
    return "";
  }

  function isTabActive(el) {
    if (!el) return false;
    for (const cls of ACTIVE_CLASSES) {
      if (el.classList && el.classList.contains(cls)) return true;
    }
    return (
      el.getAttribute("aria-selected") === "true" ||
      el.getAttribute("aria-current") === "page" ||
      el.getAttribute("aria-current") === "true" ||
      el.getAttribute("aria-pressed") === "true" ||
      el.getAttribute("data-active") === "true" ||
      el.getAttribute("data-state") === "active"
    );
  }

  function isElementTrulyVisible(el) {
    if (!el || el.hidden || el.getAttribute("aria-hidden") === "true") return false;
    if (el.classList && (el.classList.contains("hidden") || el.classList.contains("d-none") || el.classList.contains("is-hidden"))) {
      return false;
    }
    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity || "1") < 0.1) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return (
      rect.height > 60 &&
      rect.width > 60 &&
      rect.bottom > 0 &&
      rect.top < window.innerHeight &&
      rect.right > 0 &&
      rect.left < window.innerWidth
    );
  }

  function getBottomNavHeight() {
    const navChart = document.getElementById("nav-chart") || document.getElementById("nav-paket");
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

  function getNonChartViewElements() {
    const list = [];
    const seen = new Set();
    const push = (el) => {
      if (!el || seen.has(el)) return;
      if (el.id === "view-chart" || el.id === "gfxc-chart-workspace-root") return;
      if (el.id === "gfxc-tier-lock-overlay" || el.id === "gfxc-tier-toast") return;
      if (el.closest("#view-chart, #gfxc-chart-workspace-root")) return;
      seen.add(el);
      list.push(el);
    };
    EXTRA_NON_CHART_VIEW_IDS.forEach((id) => push(document.getElementById(id)));
    document.querySelectorAll("[id^='view-'], [data-view]").forEach(push);
    return list;
  }

  function isChartViewActive() {
    // 1. Jika pengguna baru klik tab selain Chart (mis. Paket), langsung nonaktifkan overlay
    if (activeNavOverride) {
      return activeNavOverride === "chart";
    }

    // 2. Cek semua tab navigasi bawah (prioritaskan tab non-Chart agar state lama tidak nyangkut)
    const navTabs = Array.from(document.querySelectorAll(".liquid-tab, [id^='nav-']"));
    const chartTabs = [];
    for (const tab of navTabs) {
      const key = getBottomNavKey(tab);
      if (!key) continue;
      if (key === "chart") {
        chartTabs.push(tab);
      } else if (isTabActive(tab)) {
        return false;
      }
    }
    if (chartTabs.some((t) => isTabActive(t))) {
      return true;
    }

    // 3. Cek hash URL jika dipakai
    const h = String(window.location.hash || "").toLowerCase().replace(/^#\/?/, "");
    if (h) {
      if (h === "chart") return true;
      if (KNOWN_TABS.has(h)) return false;
    }

    // 4. Cek visibilitas & penumpukan view section asli
    const viewChart = document.getElementById("view-chart");
    const chartVisible = viewChart ? isElementTrulyVisible(viewChart) : false;
    const nonChartVisible = getNonChartViewElements().filter(isElementTrulyVisible);

    if (nonChartVisible.length > 0) {
      if (!chartVisible) return false;
      const chartHasViewCls = VIEW_ACTIVE_CLASSES.some((c) => viewChart.classList.contains(c));
      const otherHasViewCls = nonChartVisible.some((el) => VIEW_ACTIVE_CLASSES.some((c) => el.classList.contains(c)));
      if (otherHasViewCls && !chartHasViewCls) return false;
      if (chartHasViewCls && !otherHasViewCls) return true;

      // Uji elemen yang benar-benar tampil di tengah layar
      const ov = document.getElementById("gfxc-tier-lock-overlay");
      const prevPE = ov ? ov.style.pointerEvents : "";
      const prevVis = ov ? ov.style.visibility : "";
      if (ov) {
        ov.style.pointerEvents = "none";
        ov.style.visibility = "hidden";
      }
      let topEl = null;
      try {
        topEl = document.elementFromPoint(
          Math.round(window.innerWidth / 2),
          Math.round(window.innerHeight * 0.45)
        );
      } finally {
        if (ov) {
          ov.style.pointerEvents = prevPE;
          ov.style.visibility = prevVis;
        }
      }
      if (topEl) {
        if (nonChartVisible.some((v) => v === topEl || v.contains(topEl))) return false;
        if (viewChart && (viewChart === topEl || viewChart.contains(topEl))) return true;
      }
      return false;
    }

    if (chartVisible) return true;

    // 5. Fallback workspace hanya jika #view-chart memang tidak ada di DOM
    if (!viewChart) {
      const wsEl = document.getElementById("gfxc-chart-workspace-root");
      if (wsEl && isElementTrulyVisible(wsEl)) return true;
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
    if (btn) {
      btn.onclick = () => {
        el.remove();
        goToPaket();
      };
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (el.parentNode) el.remove(); }, 3600);
  }

  function removeOverlaysInstant() {
    clearTimeout(leaveTimer);
    isLeaving = false;
    const ov = document.getElementById("gfxc-tier-lock-overlay");
    if (ov) ov.remove();
    const bar = document.getElementById("gfxc-tier-bar");
    if (bar) bar.remove();
  }

  function hideOverlaysSmooth() {
    const bar = document.getElementById("gfxc-tier-bar");
    if (bar) bar.remove();
    const ov = document.getElementById("gfxc-tier-lock-overlay");
    if (!ov) {
      isLeaving = false;
      return;
    }
    if (isLeaving) return;
    isLeaving = true;
    ov.classList.remove("is-entering");
    ov.classList.add("is-leaving");
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(() => {
      if (isLeaving && ov.parentNode) ov.remove();
      isLeaving = false;
    }, 190);
  }

  function goToPaket() {
    setNavOverride("paket");
    hideOverlaysSmooth();
    const toast = document.getElementById("gfxc-tier-toast");
    if (toast) toast.remove();

    const navBtn =
      document.getElementById("nav-paket") ||
      document.querySelector("[data-view='paket'], [data-tab='paket']") ||
      Array.from(document.querySelectorAll("nav button, nav a, footer button, .liquid-tab"))
        .find((el) => /^paket$/i.test((el.textContent || "").trim()));

    if (navBtn) {
      navBtn.click();
    }

    setTimeout(() => {
      try {
        window.scrollTo({ top: 0, behavior: "smooth" });
        const vp = document.getElementById("view-paket") || document.querySelector("[data-view='paket']");
        if (vp && vp.scrollTop > 0) vp.scrollTop = 0;
        const mainEl = document.querySelector("main");
        if (mainEl && mainEl.scrollTop > 0) mainEl.scrollTop = 0;
      } catch (_) {}
      if (!isChartViewActive()) hideOverlaysSmooth();
    }, 60);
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

  function renderFullLockOverlay(navH) {
    clearTimeout(leaveTimer);
    isLeaving = false;

    let ov = document.getElementById("gfxc-tier-lock-overlay");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "gfxc-tier-lock-overlay";
      ov.className = "is-entering";
      document.body.appendChild(ov);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!isLeaving && ov.parentNode) ov.classList.remove("is-entering");
        });
      });
    } else {
      ov.classList.remove("is-leaving");
      ov.style.pointerEvents = "";
      ov.style.visibility = "";
    }
    ov.style.bottom = navH + "px";

    const msg = activeEntitlement.overlay_message || DEFAULT_LOCK_MSG;
    const sig = `${activeEntitlement.tier}|${activeEntitlement.label}|${msg}`;
    if (ov.dataset.sig === sig) return;
    ov.dataset.sig = sig;

    ov.innerHTML = `
      <div class="gfxc-lock-card">
        <span class="gfxc-lock-badge">${escHtml(activeEntitlement.label)}</span>
        <div style="font-size:32px;line-height:1;">🔒</div>
        <h3>Chart & AI Scanner Terkunci</h3>
        <p>${escHtml(msg)}</p>
        <button type="button" class="gfxc-lock-cta" id="gfxc-lock-go-paket">Pilih Paket Langganan</button>
      </div>
    `;
    const btn = ov.querySelector("#gfxc-lock-go-paket");
    if (btn) {
      btn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        goToPaket();
      });
    }
  }

  function renderFloatingPill() {
    const bar = document.getElementById("gfxc-tier-bar");
    if (bar) bar.remove();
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
    observeNavAndViews();

    if (!isChartViewActive()) {
      hideOverlaysSmooth();
      return;
    }

    const navH = getBottomNavHeight();
    const containers = getChartContainers();
    clearLocks(containers);

    if (!activeEntitlement.chart_unlocked) {
      renderFloatingPill();
      renderFullLockOverlay(navH);
      return;
    }

    hideOverlaysSmooth();
    renderFloatingPill();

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
    guardTimer = setTimeout(applyChartGuards, delay || 100);
  }

  function observeNavAndViews() {
    const selector = [
      ".liquid-tab", "[id^='nav-']", "[id^='view-']", "[data-view]"
    ].concat(EXTRA_NON_CHART_VIEW_IDS.map((id) => `#${id}`)).join(", ");

    let targets = [];
    try {
      targets = Array.from(document.querySelectorAll(selector));
    } catch (_) {
      targets = Array.from(document.querySelectorAll(".liquid-tab, [id^='nav-'], [id^='view-'], [data-view]"));
    }

    for (const el of targets) {
      if (observedAttrNodes.has(el)) continue;
      observedAttrNodes.add(el);
      const mo = new MutationObserver(() => {
        const key = getBottomNavKey(el);
        if (key && isTabActive(el)) {
          if (key === "chart") {
            if (activeNavOverride && activeNavOverride !== "chart" && Date.now() - overrideTs > 350) {
              setNavOverride("chart");
            }
          } else {
            if (activeNavOverride !== key) {
              setNavOverride(key);
            }
            hideOverlaysSmooth();
            return;
          }
        }
        scheduleApply(40);
      });
      mo.observe(el, {
        attributes: true,
        attributeFilter: [
          "class", "style", "hidden", "aria-selected", "aria-current",
          "aria-pressed", "aria-hidden", "data-active", "data-state"
        ]
      });
    }
  }

  function startDomObserver() {
    if (domObserver || !document.body) return;
    domObserver = new MutationObserver((mutations) => {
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
    domObserver.observe(document.body, { childList: true, subtree: true });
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

    const navEl = e.target && e.target.closest
      ? e.target.closest(".liquid-tab, [id^='nav-'], nav button, nav a, footer button")
      : null;
    if (navEl) {
      const key = getBottomNavKey(navEl);
      if (key) {
        if (key === "chart") {
          setNavOverride("chart");
          setTimeout(() => {
            applyChartGuards();
            verifyEntitlementFromSupabase(true);
          }, 30);
        } else {
          setNavOverride(key);
          hideOverlaysSmooth();
          const toast = document.getElementById("gfxc-tier-toast");
          if (toast) toast.remove();
        }
      }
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
      window.dispatchEvent(new CustomEvent("gfxc:ai-patterns-updated", { detail: filterPatternsInternal([]) }));
    }
  };

  window.GenzChartAccess = {
    getEntitlement: () => cloneEnt(activeEntitlement),
    getDebug: () => ({
      tier: activeEntitlement.tier,
      reason: lastReason,
      chartActive: isChartViewActive(),
      navOverride: activeNavOverride,
      isLeaving,
      navH: getBottomNavHeight()
    }),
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

  function init() {
    if (initialized) return;
    initialized = true;
    startDomObserver();
    observeNavAndViews();
    applyChartGuards();
    verifyEntitlementFromSupabase(true);
    setTimeout(applyChartGuards, 350);
    setTimeout(applyChartGuards, 900);
  }

  window.addEventListener("gfxc:plan-updated", () => verifyEntitlementFromSupabase(true));
  window.addEventListener("hashchange", () => {
    activeNavOverride = null;
    scheduleApply(30);
  });
  window.addEventListener("popstate", () => {
    activeNavOverride = null;
    scheduleApply(30);
  });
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
