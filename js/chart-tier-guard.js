/* GenZ Forex - Chart & AI Chart Pattern Scanner Tier Guard V1
 * - Hanya mengatur halaman Chart (News, Bloomberg & halaman lain TIDAK disentuh)
 * - Membaca aturan tunggal dari ./data/tier_policy.json (diekspor oleh backend/tier_engine.py)
 * - Verifikasi sesi & users_profile langsung ke Supabase Auth/REST (anti spoof localStorage)
 * - Menyediakan adapter siap pakai window.GFXC_AI_SCANNER_ADAPTER untuk 9 struktur AI:
 *   FVG, SNR, SND, +OB, -OB, RBS, SBR, BOS, CHoCH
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

  // Urutan terpanjang lebih dulu agar "soft comoditi" != "comoditi" dan "stock intl" != "stock"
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
    "1M": "M1", "M1": "M1",
    "5M": "M5", "M5": "M5",
    "15M": "M15", "M15": "M15",
    "30M": "M30", "M30": "M30",
    "1H": "H1", "H1": "H1",
    "4H": "H4", "H4": "H4",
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
  let lastVerifiedUser = null;
  let lastVerifyTs = 0;
  let verifyingPromise = null;
  let activePatterns = [];
  let registeredAiEngine = null;
  let guardTimer = null;
  let toastTimer = null;
  let observer = null;
  let observedRoot = null;
  let autoSwitchedOnceForTier = "";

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
      .gfxc-tier-bar {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        flex-wrap: wrap; padding: 8px 12px; margin: 6px 8px;
        border-radius: 12px; background: rgba(15, 23, 42, 0.86);
        border: 1px solid rgba(52, 211, 153, 0.28);
        font-size: 11px; color: #e2e8f0;
      }
      .gfxc-tier-bar.is-locked { border-color: rgba(251, 113, 133, 0.45); }
      .gfxc-tier-bar.is-dev { border-color: rgba(56, 189, 248, 0.55); }
      .gfxc-tier-pill {
        display: inline-flex; align-items: center; gap: 5px;
        font-size: 10px; font-weight: 800; letter-spacing: 0.4px;
        padding: 3px 9px; border-radius: 999px;
        background: rgba(8, 153, 129, 0.2); color: #34d399;
        border: 1px solid rgba(52, 211, 153, 0.45);
      }
      .gfxc-tier-bar.is-locked .gfxc-tier-pill {
        background: rgba(242, 54, 69, 0.2); color: #fb7185;
        border-color: rgba(251, 113, 133, 0.45);
      }
      .gfxc-tier-bar.is-dev .gfxc-tier-pill {
        background: rgba(14, 165, 233, 0.22); color: #38bdf8;
        border-color: rgba(56, 189, 248, 0.55);
      }
      .gfxc-pattern-chips {
        display: flex; flex-wrap: wrap; gap: 4px; align-items: center;
      }
      .gfxc-pat-chip {
        font-size: 9.5px; font-weight: 700; padding: 2px 7px; border-radius: 999px;
        border: 1px solid rgba(52, 211, 153, 0.4); color: #6ee7b7;
        background: rgba(6, 78, 59, 0.45);
      }
      .gfxc-pat-chip.is-locked {
        border-color: rgba(148, 163, 184, 0.3); color: #94a3b8;
        background: rgba(30, 41, 59, 0.7); opacity: 0.75;
      }
      [data-gfxc-locked="1"] {
        opacity: 0.45 !important;
        filter: grayscale(0.55) !important;
        position: relative !important;
      }
      [data-gfxc-locked="1"]::after {
        content: "🔒";
        font-size: 9px;
        margin-left: 4px;
        vertical-align: middle;
      }
      #gfxc-tier-lock-overlay {
        position: absolute; inset: 0; z-index: 40;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        text-align: center; padding: 24px 18px; gap: 12px;
        background: rgba(2, 6, 23, 0.88);
        backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
      }
      #gfxc-tier-lock-overlay .gfxc-lock-card {
        max-width: 340px; width: 100%; padding: 22px 18px;
        border-radius: 18px; background: rgba(15, 23, 42, 0.96);
        border: 1px solid rgba(52, 211, 153, 0.35);
        box-shadow: 0 18px 40px rgba(0, 0, 0, 0.55);
      }
      #gfxc-tier-lock-overlay h3 {
        margin: 8px 0 6px; font-size: 16px; font-weight: 800; color: #f8fafc;
      }
      #gfxc-tier-lock-overlay p {
        margin: 0 0 14px; font-size: 12.5px; line-height: 1.5; color: #cbd5e1;
      }
      .gfxc-lock-cta {
        display: inline-flex; align-items: center; justify-content: center;
        border: none; cursor: pointer; font-weight: 800; font-size: 12.5px;
        padding: 10px 18px; border-radius: 12px;
        background: linear-gradient(135deg, #10b981, #059669);
        color: #022c22; width: 100%;
      }
      .gfxc-tier-toast {
        position: fixed; left: 50%; bottom: 86px; transform: translateX(-50%);
        z-index: 9999; max-width: 90vw; padding: 10px 14px;
        border-radius: 12px; background: rgba(15, 23, 42, 0.96);
        border: 1px solid rgba(251, 191, 36, 0.5); color: #f8fafc;
        font-size: 12px; font-weight: 600; display: flex; align-items: center; gap: 10px;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
      }
      .gfxc-tier-toast button {
        border: none; border-radius: 8px; padding: 5px 10px;
        background: #10b981; color: #022c22; font-weight: 800; font-size: 11px;
        white-space: nowrap; cursor: pointer;
      }
    `;
    document.head.appendChild(style);
  }

  function showToast(msg) {
    injectStyles();
    let el = document.getElementById("gfxc-tier-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "gfxc-tier-toast";
      el.className = "gfxc-tier-toast";
      document.body.appendChild(el);
    }
    el.innerHTML = `<span>${escHtml(msg)}</span><button type="button" id="gfxc-toast-upgrade">Lihat Paket</button>`;
    const btn = el.querySelector("#gfxc-toast-upgrade");
    if (btn) btn.onclick = () => { el.remove(); goToPaket(); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (el.parentNode) el.remove(); }, 3600);
  }

  function goToPaket() {
    const navBtn = document.querySelector("#nav-paket, [data-view='paket'], [data-tab='paket']");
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
    const anonKey = String(cfg.anonKey || window.SUPABASE_ANON_KEY || (client && client.supabaseKey) || "");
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

      // Verifikasi JWT ke Supabase Auth server (tidak percaya email/plan di localStorage)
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
        lastVerifyTs = Date.now();
        activeEntitlement = getEntitlementByTier("developer");
        applyChartGuards();
        return activeEntitlement;
      }

      let profile = { id: uid, email };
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
          }
        } catch (_) {}
      }

      const resolvedTier = resolveTierFromProfile(profile);
      lastVerifyTs = Date.now();
      activeEntitlement = getEntitlementByTier(resolvedTier);
      // Saring ulang pola aktif bila tier berubah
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

  function findChartRoot() {
    const direct =
      document.getElementById("view-chart") ||
      document.querySelector("[data-view='chart']") ||
      document.querySelector(".gfxc-chart-view");
    if (direct) return direct;

    // Fallback: cari container section yang membungkus judul AI CHART PATTERN SCANNER
    const all = Array.from(document.querySelectorAll("section, div"));
    for (const el of all) {
      if (el.id === "view-news" || el.id === "gfxc-bloomberg-fixed-bar") continue;
      const txt = el.textContent || "";
      if (txt.includes("AI CHART PATTERN SCANNER") && el.querySelector("canvas")) {
        const tag = el.tagName.toLowerCase();
        if (tag === "section" || (el.className && /view|chart|panel|hub/i.test(String(el.className)))) {
          return el;
        }
      }
    }
    return null;
  }

  function renderTierStatusBar(root) {
    let bar = root.querySelector("#gfxc-tier-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "gfxc-tier-bar";
      bar.className = "gfxc-tier-bar";
      const firstChild = root.firstElementChild;
      if (firstChild) root.insertBefore(bar, firstChild);
      else root.appendChild(bar);
    }

    bar.classList.toggle("is-locked", !activeEntitlement.chart_unlocked);
    bar.classList.toggle("is-dev", activeEntitlement.tier === "developer");

    const allowedSet = new Set(activeEntitlement.allowed_patterns);
    const chipsHtml = ALL_AI_PATTERNS.map((pat) => {
      const ok = activeEntitlement.scanner_enabled && allowedSet.has(pat);
      const count = ok ? activePatterns.filter((p) => p.type === pat).length : 0;
      const countTxt = count > 0 ? ` (${count})` : "";
      return `<span class="gfxc-pat-chip ${ok ? "" : "is-locked"}">${ok ? "" : "🔒 "}${escHtml(pat)}${countTxt}</span>`;
    }).join("");

    bar.innerHTML = `
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <span class="gfxc-tier-pill">${escHtml(activeEntitlement.label)}</span>
        <span style="font-size:10px;color:#94a3b8;">Mode AI: ${escHtml(activeEntitlement.scanner_mode.toUpperCase())}</span>
      </div>
      <div class="gfxc-pattern-chips">${chipsHtml}</div>
    `;
  }

  function applyFullLockOverlay(root, show) {
    let ov = root.querySelector("#gfxc-tier-lock-overlay");
    if (!show) {
      if (ov) ov.remove();
      return;
    }
    const cs = window.getComputedStyle(root);
    if (cs.position === "static") root.style.position = "relative";
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "gfxc-tier-lock-overlay";
      root.appendChild(ov);
    }
    ov.innerHTML = `
      <div class="gfxc-lock-card">
        <div style="font-size:30px;">🔒</div>
        <h3>Chart & AI Scanner Terkunci</h3>
        <p>${escHtml(activeEntitlement.overlay_message || "Silakan berlangganan paket aktif untuk membuka Chart dan AI Chart Pattern Scanner.")}</p>
        <button type="button" class="gfxc-lock-cta" id="gfxc-lock-go-paket">Pilih Paket Langganan</button>
      </div>
    `;
    const btn = ov.querySelector("#gfxc-lock-go-paket");
    if (btn) btn.onclick = goToPaket;
  }

  function clearLocks(root) {
    root.querySelectorAll("[data-gfxc-locked='1']").forEach((el) => {
      el.removeAttribute("data-gfxc-locked");
      el.removeAttribute("data-gfxc-lock-reason");
    });
  }

  function applyChartGuards() {
    injectStyles();
    const root = findChartRoot();
    if (!root) return;

    if (observer && observedRoot !== root) {
      observer.disconnect();
      observer = null;
    }
    if (!observer) {
      observedRoot = root;
      observer = new MutationObserver(() => {
        clearTimeout(guardTimer);
        guardTimer = setTimeout(applyChartGuards, 120);
      });
      observer.observe(root, { childList: true, subtree: true });
    }

    renderTierStatusBar(root);
    clearLocks(root);

    if (!activeEntitlement.chart_unlocked) {
      applyFullLockOverlay(root, true);
      return;
    }
    applyFullLockOverlay(root, false);

    if (activeEntitlement.unlimited || activeEntitlement.tier === "developer") {
      return;
    }

    const allowedCats = new Set(activeEntitlement.allowed_categories);
    const allowedTfs = new Set(activeEntitlement.allowed_timeframes);
    const controls = Array.from(root.querySelectorAll("button, [role='tab'], [data-category], [data-slot]"));
    let firstAllowedCatBtn = null;
    let activeCatIsLocked = false;
    const pairButtons = [];

    for (const el of controls) {
      if (el.closest("#gfxc-tier-bar, #gfxc-tier-lock-overlay")) continue;
      const attrCat = el.getAttribute("data-category") || el.getAttribute("data-cat") || el.getAttribute("data-slot") || "";
      const rawTxt = (el.textContent || "").trim();
      const catId = normalizeCategoryText(attrCat) || normalizeCategoryText(rawTxt);

      if (catId) {
        if (!allowedCats.has(catId)) {
          el.setAttribute("data-gfxc-locked", "1");
          el.setAttribute(
            "data-gfxc-lock-reason",
            `Slot ini terkunci di ${activeEntitlement.label}. Upgrade paket untuk membuka ${catId.toUpperCase()}.`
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

    // Batasi 1 pair khusus paket Pemula
    const maxPairs = activeEntitlement.max_pairs_per_category;
    if (typeof maxPairs === "number" && maxPairs > 0 && pairButtons.length > maxPairs) {
      pairButtons.slice(maxPairs).forEach((el) => {
        el.setAttribute("data-gfxc-locked", "1");
        el.setAttribute("data-gfxc-lock-reason", `Paket Pemula hanya membuka ${maxPairs} pair Komoditi. Upgrade ke Pro untuk membuka lebih banyak pair.`);
      });
    }

    // Otomatis pindahkan tab aktif ke kategori yang diizinkan jika masih berada di tab terkunci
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

  // Blokir klik elemen terkunci di dalam Chart sebelum handler Chart.js berjalan
  document.addEventListener("click", (e) => {
    const target = e.target && e.target.closest ? e.target.closest("[data-gfxc-locked='1']") : null;
    if (!target) return;
    const root = findChartRoot();
    if (!root || !root.contains(target)) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    showToast(target.getAttribute("data-gfxc-lock-reason") || "Fitur ini terkunci pada paket Anda saat ini.");
  }, true);

  // API publik siap pakai untuk AI Chart Pattern Scanner Anda nanti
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
      const root = findChartRoot();
      if (root) renderTierStatusBar(root);
      window.dispatchEvent(new CustomEvent("gfxc:ai-patterns-updated", { detail: Object.assign({}, res, meta || {}) }));
      return res;
    },
    async runScan(context) {
      await verifyEntitlementFromSupabase(false);
      if (!activeEntitlement.scanner_enabled) {
        return filterPatternsInternal([]);
      }
      if (typeof registeredAiEngine !== "function") {
        return Object.assign(filterPatternsInternal([]), { pending_ai_engine: true });
      }
      const cfg = this.getConfig();
      const raw = await registeredAiEngine(Object.assign({}, context || {}, cfg));
      return this.applyPatterns(raw, context);
    },
    getActivePatterns() {
      return activePatterns.slice();
    },
    clearPatterns() {
      activePatterns = [];
      const root = findChartRoot();
      if (root) renderTierStatusBar(root);
      window.dispatchEvent(new CustomEvent("gfxc:ai-patterns-updated", { detail: filterPatternsInternal([]) }));
    }
  };

  window.GenzChartAccess = {
    getEntitlement: () => cloneEnt(activeEntitlement),
    refreshEntitlement: (force) => verifyEntitlementFromSupabase(Boolean(force)),
    canAccessCategory: (catId) => activeEntitlement.unlimited || activeEntitlement.allowed_categories.includes(normalizeCategoryText(catId) || catId),
    canAccessTimeframe: (tf) => activeEntitlement.unlimited || activeEntitlement.allowed_timeframes.includes(normalizeTimeframeText(tf) || tf),
    filterPatterns: filterPatternsInternal,
    goToPaket
  };

  // Sinkronkan properti chart tanpa merusak behavior News/modul lama
  const origGetPkg = window.GenzGetUserPackage;
  if (typeof origGetPkg === "function") {
    window.GenzGetUserPackage = function (profileOverride) {
      const orig = origGetPkg(profileOverride);
      return Object.assign({}, orig, { chartEntitlement: cloneEnt(activeEntitlement) });
    };
  }

  window.addEventListener("gfxc:plan-updated", () => verifyEntitlementFromSupabase(true));
  window.addEventListener("DOMContentLoaded", () => {
    verifyEntitlementFromSupabase(true);
    setTimeout(applyChartGuards, 400);
  });
  document.addEventListener("click", (e) => {
    if (e.target && e.target.closest("#nav-chart, [data-view='chart'], [data-tab='chart']")) {
      setTimeout(() => verifyEntitlementFromSupabase(true), 150);
    }
  }, true);
  // Cek ulang berkala tiap 60 detik jika tab Chart sedang terbuka
  setInterval(() => {
    const root = findChartRoot();
    if (root && root.offsetParent !== null) {
      verifyEntitlementFromSupabase(false);
    }
  }, 60000);
})();
