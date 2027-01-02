/* ==========================================================================
   GENZ FOREX — BERANDA TERMINAL, RADAR ORBIT & MENU CACHE CLEANER
   ========================================================================== */
(function () {
  "use strict";

  const PAIR_PRESETS = {
    "XAU/USD": { decimals: 2, pipSize: 0.1 },
    "BTC/USD": { decimals: 1, pipSize: 1.0 },
    "EUR/USD": { decimals: 4, pipSize: 0.0001 },
    "GBP/USD": { decimals: 4, pipSize: 0.0001 },
    "USD/JPY": { decimals: 2, pipSize: 0.01 }
  };

  const terminalState = {
    activePair: "BTC/USD",
    winCount: 0,
    lossCount: 0,
    netPips: 0,
    activeSignal: null,
    isMutatingDom: false,
    feedStatus: "checking",
    feedLastTs: 0
  };

  function getEffectiveFeedStatus() {
    const st = terminalState.feedStatus || "checking";
    if ((st === "live" || st === "closed") && typeof window.__GFXC_IS_PAIR_CLOSED__ === "function") {
      try {
        return window.__GFXC_IS_PAIR_CLOSED__(terminalState.activePair) ? "closed" : "live";
      } catch (_) {}
    }
    return st;
  }

  function getFeedUiMeta() {
    const st = getEffectiveFeedStatus();
    if (st === "live") {
      return {
        subLabel: "Pepperstone Live",
        badgeText: "PEPPERSTONE • LIVE",
        badgeClass: "gf-snr-status is-live"
      };
    }
    if (st === "closed") {
      return {
        subLabel: "Pasar Pepperstone Tutup",
        badgeText: "PEPPERSTONE • TUTUP",
        badgeClass: "gf-snr-status is-closed"
      };
    }
    if (st === "offline") {
      return {
        subLabel: "Pepperstone Offline",
        badgeText: "Pepperstone Offline",
        badgeClass: "gf-snr-status is-offline"
      };
    }
    return {
      subLabel: "Memeriksa Feed Pepperstone",
      badgeText: "Menghubungkan Pepperstone...",
      badgeClass: "gf-snr-status"
    };
  }

  function setTextIfChanged(el, text) {
    if (el && el.textContent !== text) el.textContent = text;
  }

  function setClassIfChanged(el, cls) {
    if (el && el.className !== cls) el.className = cls;
  }

  function applyFeedStatus(payload) {
    if (!payload || !payload.status) return;
    const raw = String(payload.status).toLowerCase();
    const nextStatus = (raw === "live" || raw === "closed" || raw === "offline" || raw === "checking") ? raw : "checking";
    const nextTs = Number(payload.ts) || Date.now();
    if (terminalState.feedStatus === nextStatus && nextTs <= terminalState.feedLastTs) return;
    const changed = terminalState.feedStatus !== nextStatus;
    terminalState.feedStatus = nextStatus;
    terminalState.feedLastTs = nextTs;
    if (changed) {
      resolveUserProfile();
      refreshKpiAndSnrDisplay();
    }
  }

  const HERO_TEMPLATE = `<div class="gf-card gf-hero-card gf-beranda-slot" id="gfBerandaHeroCard">
  <div class="gf-hero-top">
    <div class="gf-hero-id-wrap">
      <h2 class="gf-hero-title" id="gfHeroTitle">Trader &bull; Terminal</h2>
      <p class="gf-hero-sub" id="gfHeroSub">ID: - &bull; Active: Free Access &bull; Memeriksa Feed Pepperstone</p>
    </div>
    <span class="gf-badge-vip" id="gfHeroBadge">Free Access</span>
  </div>

  <div class="gf-kpi-grid">
    <div class="gf-kpi-box">
      <span class="gf-kpi-label">Akurasi</span>
      <strong class="gf-kpi-val gf-num" id="gfKpiWinRate">0%</strong>
    </div>
    <div class="gf-kpi-box">
      <span class="gf-kpi-label">Pips Position</span>
      <strong class="gf-kpi-val gf-num" id="gfKpiNetPips">0 Pips</strong>
    </div>
    <div class="gf-kpi-box">
      <span class="gf-kpi-label">LIVE SINYAL</span>
      <strong class="gf-kpi-val gf-num" id="gfKpiLiveSignal">0 Aktif</strong>
    </div>
    <div class="gf-kpi-box">
      <span class="gf-kpi-label">AI SENTIMENT</span>
      <strong class="gf-kpi-val gf-num gf-accent" id="gfKpiSentiment">Standby</strong>
      <span class="gf-kpi-pair" id="gfKpiPair">(BTC/USD)</span>
    </div>
  </div>

  <div class="gf-snr-strip" id="gfLiveSnrBox">
    <div class="gf-snr-head">
      <span id="gfSnrPairLabel">SETUP AI CHART &bull; BTC/USD</span>
      <span class="gf-snr-status" id="gfSnrStatus">Menghubungkan Pepperstone...</span>
    </div>
    <div class="gf-snr-levels gf-num">
      <div><span>Support 1</span><strong class="gf-neg" id="gfValS1">--</strong></div>
      <div><span>Support 2</span><strong class="gf-neg" id="gfValS2">--</strong></div>
      <div><span>Resistance 1</span><strong class="gf-pos" id="gfValR1">--</strong></div>
      <div><span>Resistance 2</span><strong class="gf-pos" id="gfValR2">--</strong></div>
    </div>
  </div>
</div>`;

  const RADAR_TEMPLATE = `<div class="gf-card gf-radar-card gf-beranda-slot" id="gfBerandaRadarCard">
  <div class="gf-card-head-row">
    <span class="gf-section-title">MARKET SESSION RADAR ORBIT</span>
    <span class="gf-pill-active" id="gfSessionBadge">LONDON ORBIT ACTIVE</span>
  </div>

  <div class="gf-radar-stage">
    <svg class="gf-radar-svg" viewBox="0 0 260 260" role="img" aria-label="Radar Sesi Pasar London New York Sydney">
      <defs>
        <radialGradient id="gfRadarGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="var(--radar-core)" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="var(--radar-core)" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="130" cy="130" r="112" fill="url(#gfRadarGlow)"/>
      <circle cx="130" cy="130" r="108" class="gf-ring"/>
      <circle cx="130" cy="130" r="78" class="gf-ring"/>
      <circle cx="130" cy="130" r="46" class="gf-ring"/>
      <line x1="130" y1="16" x2="130" y2="244" class="gf-axis"/>
      <line x1="16" y1="130" x2="244" y2="130" class="gf-axis"/>

      <path d="M 48 85 A 94 94 0 0 1 135 36" class="gf-arc-london"/>
      <path d="M 115 48 A 82 82 0 0 1 208 115" class="gf-arc-ny"/>
      <path d="M 192 175 A 78 78 0 0 1 72 182" class="gf-arc-sydney"/>

      <g class="gf-radar-sweep">
        <line x1="130" y1="130" x2="215" y2="62" class="gf-sweep-line"/>
      </g>

      <circle cx="84" cy="54" r="4.5" class="gf-node-cyan"/>
      <text x="58" y="42" class="gf-radar-label">London</text>

      <circle cx="168" cy="64" r="4.5" class="gf-node-gold"/>
      <text x="142" y="48" class="gf-radar-label gf-label-gold">New York</text>

      <circle cx="182" cy="192" r="4" class="gf-node-gold"/>
      <text x="192" y="196" class="gf-radar-label">Sydney</text>

      <circle cx="130" cy="130" r="4" class="gf-node-cyan"/>
    </svg>

    <div class="gf-radar-stat">
      <strong class="gf-num" id="gfRadarPairTitle">BTC/USD</strong>
      <span id="gfRadarModeSub">Radar Sesi Aktif &bull; Sync Chart</span>
      <small class="gf-radar-note">Memantau jam likuiditas utama London, New York, dan Sydney secara otomatis.</small>
    </div>
  </div>
</div>`;

  function purgeLegacyMenuCaches() {
    try {
      [localStorage, sessionStorage].forEach((store) => {
        if (!store) return;
        const toDelete = [];
        for (let i = 0; i < store.length; i++) {
          const k = store.key(i);
          if (k && /(^|[_-])menu([_-]|$)/i.test(k)) {
            toDelete.push(k);
          } else if (k && /active.?tab/i.test(k) && String(store.getItem(k)).toLowerCase() === "menu") {
            store.setItem(k, "home");
          }
        }
        toDelete.forEach((k) => store.removeItem(k));
      });
    } catch (_) {}

    try {
      if ("caches" in window) {
        window.caches.keys().then((names) => {
          names.forEach((name) => {
            window.caches.open(name).then((cache) => {
              cache.keys().then((reqs) => {
                reqs.forEach((req) => {
                  if (/\/menu\.(js|css|html)/i.test(req.url)) {
                    cache.delete(req);
                  }
                });
              });
            });
          });
        });
      }
    } catch (_) {}
  }

  function getBerandaRoot() {
    return (
      document.getElementById("view-home") ||
      document.getElementById("view-beranda") ||
      document.querySelector("section[id*='home'], section[id*='beranda']")
    );
  }

  function ensureBerandaModulesPlaced() {
    if (terminalState.isMutatingDom) return;
    const berandaRoot = getBerandaRoot();
    if (!berandaRoot) return;

    terminalState.isMutatingDom = true;
    try {
      document.querySelectorAll("#view-menu, #nav-menu, [data-tab='menu'], [data-view='menu']").forEach((el) => el.remove());

      const allHeros = berandaRoot.querySelectorAll("#gfBerandaHeroCard");
      for (let i = 1; i < allHeros.length; i++) allHeros[i].remove();
      const allRadars = berandaRoot.querySelectorAll("#gfBerandaRadarCard");
      for (let i = 1; i < allRadars.length; i++) allRadars[i].remove();

      let heroEl = document.getElementById("gfBerandaHeroCard");
      if (!heroEl) {
        const wrap = document.createElement("div");
        wrap.innerHTML = HERO_TEMPLATE;
        heroEl = wrap.firstElementChild;
      }

      let radarEl = document.getElementById("gfBerandaRadarCard");
      if (!radarEl) {
        const wrap = document.createElement("div");
        wrap.innerHTML = RADAR_TEMPLATE;
        radarEl = wrap.firstElementChild;
      }

      const directChildren = Array.from(berandaRoot.children).filter(
        (el) => el.id !== "gfBerandaHeroCard" && el.id !== "gfBerandaRadarCard"
      );

      const welcomeCard = directChildren.find((el) => /Selamat datang|welcome/i.test(el.textContent || ""));
      const ringkasanCard = directChildren.find((el) => /Pergerakan Market/i.test(el.textContent || ""));
      const sinyalCepatCard = directChildren.find((el) => /SINYAL CEPAT/i.test(el.textContent || ""));

      if (welcomeCard && welcomeCard.nextElementSibling !== heroEl) {
        welcomeCard.insertAdjacentElement("afterend", heroEl);
      } else if (!welcomeCard && directChildren.length > 0 && directChildren[0].nextElementSibling !== heroEl) {
        directChildren[0].insertAdjacentElement("afterend", heroEl);
      }

      if (ringkasanCard && ringkasanCard.nextElementSibling !== radarEl) {
        ringkasanCard.insertAdjacentElement("afterend", radarEl);
      } else if (!ringkasanCard && sinyalCepatCard && sinyalCepatCard.previousElementSibling !== radarEl) {
        sinyalCepatCard.insertAdjacentElement("beforebegin", radarEl);
      }
    } finally {
      terminalState.isMutatingDom = false;
    }
  }

  function getCurrentHourKey() {
    const d = new Date();
    return d.getUTCFullYear() + "-" + d.getUTCMonth() + "-" + d.getUTCDate() + "-" + d.getUTCHours();
  }

  function normalizePairName(raw) {
    const clean = String(raw || "").toUpperCase().replace(/[^A-Z/]/g, "");
    if (/XAU|GOLD/.test(clean)) return "XAU/USD";
    if (/BTC|BITCOIN/.test(clean)) return "BTC/USD";
    if (/EURUSD|EUR\/USD/.test(clean)) return "EUR/USD";
    if (/GBPUSD|GBP\/USD/.test(clean)) return "GBP/USD";
    if (/USDJPY|USD\/JPY/.test(clean)) return "USD/JPY";
    if (clean.includes("/") && clean.length >= 6 && clean.length <= 8) return clean;
    return "";
  }

  function detectPairFromStorageOrChart() {
    try {
      const stored =
        localStorage.getItem("genz_active_pair") ||
        localStorage.getItem("gf_active_pair") ||
        localStorage.getItem("selectedPair") ||
        "";
      const fromStorage = normalizePairName(stored);
      if (fromStorage) return fromStorage;
    } catch (_) {}
    return terminalState.activePair || "BTC/USD";
  }

  function setActivePairDisplay(pairName) {
    const normalized = normalizePairName(pairName) || "BTC/USD";
    terminalState.activePair = normalized;

    const kpiPair = document.getElementById("gfKpiPair");
    const radarTitle = document.getElementById("gfRadarPairTitle");
    const snrPair = document.getElementById("gfSnrPairLabel");

    if (kpiPair) kpiPair.textContent = "(" + normalized + ")";
    if (radarTitle) setTextIfChanged(radarTitle, normalized);
    if (snrPair && !terminalState.activeSignal) {
      setTextIfChanged(snrPair, "SETUP AI CHART • " + normalized);
    }
  }

  function refreshKpiAndSnrDisplay() {
    const total = terminalState.winCount + terminalState.lossCount;
    const _sessApi = (typeof window !== "undefined") ? window.GFXCAiSession : null;
    const _qs = (_sessApi && typeof _sessApi.getQuickSignalSummary === "function")
      ? _sessApi.getQuickSignalSummary()
      : null;
    const _hasQsAcc = Boolean(_qs && _qs.accuracy != null && Number.isFinite(Number(_qs.accuracy)) && Number(_qs.accuracy) > 0);
    const _hasQsTp = Boolean(_qs && _qs.tpPips != null && Number.isFinite(Number(_qs.tpPips)) && Number(_qs.tpPips) > 0);
    const winRate = _hasQsAcc
      ? Math.round(Number(_qs.accuracy)) + "%"
      : (total > 0 ? ((terminalState.winCount / total) * 100).toFixed(1) + "%" : "0%");
    const netSign = terminalState.netPips > 0 ? "+" : "";
    const netText = _hasQsTp
      ? "TP " + Math.round(Number(_qs.tpPips)).toLocaleString("en-US") + " Pips"
      : (netSign + Math.round(terminalState.netPips) + " Pips");
    const _sessPairs = (_sessApi && typeof _sessApi.getDisplayLivePairs === "function")
      ? _sessApi.getDisplayLivePairs()
      : ((_sessApi && typeof _sessApi.getActivePairs === "function")
        ? _sessApi.getActivePairs()
        : null);
    const activeCount = Array.isArray(_sessPairs)
      ? (_sessPairs.length > 0
        ? _sessPairs.map((p) => String(p).split("/")[0]).join(", ") + " Aktif"
        : "0 Aktif")
      : (terminalState.activeSignal ? "1 Aktif" : "0 Aktif");

    const wrEl = document.getElementById("gfKpiWinRate");
    const npEl = document.getElementById("gfKpiNetPips");
    const lsEl = document.getElementById("gfKpiLiveSignal");

    if (wrEl) {
      setTextIfChanged(wrEl, winRate);
      const _wrCls = "gf-kpi-val gf-num" + (_hasQsAcc ? (Number(_qs.accuracy) >= 70 ? " gf-pos" : Number(_qs.accuracy) >= 55 ? " gf-accent" : "") : (total > 0 && (terminalState.winCount / total) >= 0.5 ? " gf-pos" : ""));
      setClassIfChanged(wrEl, _wrCls);
      const _wrTip = _hasQsAcc ? ("Akurasi " + _qs.symbol + " " + _qs.direction + " (konfluensi M15/AI)") : "Akurasi transaksi selesai";
      if (wrEl.title !== _wrTip) wrEl.title = _wrTip;
    }
    if (npEl) {
      setTextIfChanged(npEl, netText);
      const _npCls = "gf-kpi-val gf-num " + (_hasQsTp ? "gf-pos" : (terminalState.netPips > 0 ? "gf-pos" : terminalState.netPips < 0 ? "gf-neg" : ""));
      setClassIfChanged(npEl, _npCls);
      const _npTip = _hasQsTp ? ("Target TP " + _qs.symbol + " " + _qs.direction + " (1:" + (_qs.rr || 1) + ")") : "Akumulasi pips selesai";
      if (npEl.title !== _npTip) npEl.title = _npTip;
    }
    if (lsEl) {
      setTextIfChanged(lsEl, activeCount);
      const _hasLive = activeCount !== "0 Aktif";
      if (lsEl.classList.contains("gf-pos") !== _hasLive) lsEl.classList.toggle("gf-pos", _hasLive);
    }
    const sentEl = document.getElementById("gfKpiSentiment");
    const sentPairEl = document.getElementById("gfKpiPair");
    if (sentEl && _qs && (_qs.direction === "BUY" || _qs.direction === "SELL")) {
      setTextIfChanged(sentEl, _qs.direction);
      setClassIfChanged(sentEl, "gf-kpi-val gf-num " + (_qs.direction === "BUY" ? "gf-pos" : "gf-neg"));
      if (sentPairEl && _qs.symbol) {
        setTextIfChanged(sentPairEl, "(" + _qs.symbol + ")");
      }
    }

    const sig = terminalState.activeSignal;
    const preset = PAIR_PRESETS[(sig && sig.pair) || terminalState.activePair] || { decimals: 2 };
    const s1El = document.getElementById("gfValS1");
    const s2El = document.getElementById("gfValS2");
    const r1El = document.getElementById("gfValR1");
    const r2El = document.getElementById("gfValR2");
    const statusEl = document.getElementById("gfSnrStatus");
    const pairEl = document.getElementById("gfSnrPairLabel");

    if (sig) {
      setTextIfChanged(pairEl, "LIVE SINYAL • " + sig.pair + " (" + sig.direction + ")");
      setClassIfChanged(statusEl, "gf-snr-status is-live");
      const fmtSnr = (v) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v).toFixed(preset.decimals) : "--");
      const hasS2R2 = (sig.support2 != null && sig.support2 !== "" && Number.isFinite(Number(sig.support2))) || (sig.resistance2 != null && sig.resistance2 !== "" && Number.isFinite(Number(sig.resistance2)));
      setTextIfChanged(statusEl, hasS2R2 ? "Aktif Jam Ini (S1-S2 / R1-R2)" : "Aktif Jam Ini (1 S1 / 1 R1)");
      setTextIfChanged(s1El, fmtSnr(sig.support1));
      setTextIfChanged(s2El, fmtSnr(sig.support2));
      setTextIfChanged(r1El, fmtSnr(sig.resistance1));
      setTextIfChanged(r2El, fmtSnr(sig.resistance2));
    } else {
      const feedMeta = getFeedUiMeta();
      let autoTf = "H1";
      try {
        const cc = window.GFXCChartContainers;
        const st = cc && typeof cc.getState === "function" ? cc.getState() : null;
        autoTf = String(window.__GFXC_ACTIVE_TF__ || (st && st.activeTimeframe) || localStorage.getItem("gfxc_active_tf") || "H1").trim().toUpperCase();
      } catch (_) {}
      const auto = (typeof window.GFXCGetAutoSnr === "function") ? window.GFXCGetAutoSnr(terminalState.activePair, autoTf) : null;
      const fmtAutoSnr = (v) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v).toFixed(preset.decimals) : "--");
      const hasAuto = auto && (
        (auto.support1 != null && Number.isFinite(Number(auto.support1)))
        || (auto.support2 != null && Number.isFinite(Number(auto.support2)))
        || (auto.resistance1 != null && Number.isFinite(Number(auto.resistance1)))
        || (auto.resistance2 != null && Number.isFinite(Number(auto.resistance2)))
      );
      setTextIfChanged(pairEl, "SETUP AI CHART \u2022 " + terminalState.activePair);
      if (hasAuto) {
        setClassIfChanged(statusEl, "gf-snr-status is-live");
        setTextIfChanged(statusEl, "AUTO SNR \u2022 " + (auto.tf || autoTf));
        setTextIfChanged(s1El, fmtAutoSnr(auto.support1));
        setTextIfChanged(s2El, fmtAutoSnr(auto.support2));
        setTextIfChanged(r1El, fmtAutoSnr(auto.resistance1));
        setTextIfChanged(r2El, fmtAutoSnr(auto.resistance2));
      } else {
        setClassIfChanged(statusEl, feedMeta.badgeClass);
        setTextIfChanged(statusEl, feedMeta.badgeText);
        setTextIfChanged(s1El, "--");
        setTextIfChanged(s2El, "--");
        setTextIfChanged(r1El, "--");
        setTextIfChanged(r2El, "--");
      }
    }
  }

if (!window.__gfxcSnrUiBound) {
  window.__gfxcSnrUiBound = true;
  window.addEventListener("gfxc:snr-update", () => { try { refreshKpiAndSnrDisplay(); } catch (_) {} });
  window.addEventListener("gfxc:timeframe-select", () => { try { refreshKpiAndSnrDisplay(); } catch (_) {} });
  window.addEventListener("gfxc:quick-signals", () => { try { refreshKpiAndSnrDisplay(); } catch (_) {} });
  window.addEventListener("gfxc:session-state", () => { try { refreshKpiAndSnrDisplay(); } catch (_) {} });
}


  window.GenZSignalBridge = {
    setChartAiSignal: function (payload) {
      if (!payload || !payload.pair) return;
      const pair = normalizePairName(payload.pair) || terminalState.activePair;
      terminalState.activeSignal = {
        pair: pair,
        direction: String(payload.direction || "BUY").toUpperCase(),
        entry: Number(payload.entry),
        sl: Number(payload.sl),
        tp: Number(payload.tp),
        support1: Number(payload.support1),
        resistance1: Number(payload.resistance1),
        hourKey: getCurrentHourKey()
      };
      setActivePairDisplay(pair);
      refreshKpiAndSnrDisplay();
    },

    onPepperstoneTick: function (pair, price) {
      const normalized = normalizePairName(pair);
      const numPrice = Number(price);
      if (!normalized || Number.isNaN(numPrice)) return;

      const sig = terminalState.activeSignal;
      if (!sig || sig.pair !== normalized) return;

      if (sig.hourKey !== getCurrentHourKey()) {
        terminalState.activeSignal = null;
        refreshKpiAndSnrDisplay();
        return;
      }

      const preset = PAIR_PRESETS[normalized] || { pipSize: 0.1 };
      const isBuy = sig.direction === "BUY";
      const hitTp = isBuy ? numPrice >= sig.tp : numPrice <= sig.tp;
      const hitSl = isBuy ? numPrice <= sig.sl : numPrice >= sig.sl;

      if (hitTp) {
        const gainedPips = Math.abs(sig.tp - sig.entry) / preset.pipSize;
        terminalState.winCount += 1;
        terminalState.netPips += gainedPips;
        terminalState.activeSignal = null;
        refreshKpiAndSnrDisplay();
      } else if (hitSl) {
        const lostPips = Math.abs(sig.entry - sig.sl) / preset.pipSize;
        terminalState.lossCount += 1;
        terminalState.netPips -= lostPips;
        terminalState.activeSignal = null;
        refreshKpiAndSnrDisplay();
      }
    }
  };

  function resolveUserProfile() {
    try {
      const cached = JSON.parse(localStorage.getItem("genz_profile_cache") || "{}");
      const rawName = String(cached.username || "").trim();
      const email = String(cached.email || "").trim().toLowerCase();
      const userId = String(cached.id || "").trim();
      const rawRole = String(cached.role || "").trim().toLowerCase();
      const rawPlan = String(cached.subscription_tier || cached.active_plan || cached.paket || cached.package || cached.plan || cached.tier || "").trim();

      const isDev = rawRole === "developer" || rawRole === "dev";
    const isAdmin = rawRole === "admin";
      const cleanRawName = (!isDev && /^@?developer$/i.test(rawName)) ? "" : rawName;
      const displayName = String(cleanRawName || (isDev ? "Developer" : isAdmin ? "Admin" : "Trader")).trim().replace(/[^\s\-_.]+/g, w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
      const shortId = userId ? "GZ-" + userId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 5).toUpperCase() : "-";

      const feedSubLabel = getFeedUiMeta().subLabel;
      let tierBadge = "Free Access";
      let accessText = "Active: Free Access • " + feedSubLabel;

      const planExpMs = cached.plan_expires_at ? Date.parse(String(cached.plan_expires_at)) : NaN;
      const isPlanExpired = !isDev && !isAdmin && Number.isFinite(planExpMs) && planExpMs <= Date.now();

      if (isDev) {
        tierBadge = "Developer Unlimited";
        accessText = "Active: Unlimited Access • " + feedSubLabel;
      } else if (isAdmin) {
      tierBadge = "Admin Unlimited";
      accessText = "Active: Unlimited Access • " + feedSubLabel;
    } else if (isPlanExpired) {
        tierBadge = "Expired";
        accessText = "Paket Berakhir • Perpanjang Akses";
      } else if (/vip|ultimate|elite/i.test(rawPlan) || cached.is_vip) {
        tierBadge = "VIP Access";
        accessText = "Active: VIP Access • " + feedSubLabel;
      } else if (/pro|premium/i.test(rawPlan) || cached.is_pro) {
        tierBadge = "Pro Access";
        accessText = "Active: Pro Access • " + feedSubLabel;
      } else if (/basic|starter/i.test(rawPlan)) {
        tierBadge = "Basic Access";
        accessText = "Active: Basic Access • " + feedSubLabel;
      }

      const titleEl = document.getElementById("gfHeroTitle");
      const subEl = document.getElementById("gfHeroSub");
      const badgeEl = document.getElementById("gfHeroBadge");

      if (titleEl) setTextIfChanged(titleEl, displayName + " • Terminal");
      setTextIfChanged(subEl, "ID: " + shortId + " • " + accessText);
      setTextIfChanged(badgeEl, tierBadge);
    } catch (_) {}
  }

  function updateMarketOrbitSession() {
    const badge = document.getElementById("gfSessionBadge");
    if (!badge) return;
    const utcHour = new Date().getUTCHours();
    let label = "SYDNEY / ASIA ORBIT";
    if (utcHour >= 13 && utcHour < 16) label = "LONDON-NY OVERLAP";
    else if (utcHour >= 8 && utcHour < 16) label = "LONDON ORBIT ACTIVE";
    else if (utcHour >= 16 && utcHour < 21) label = "NEW YORK ORBIT ACTIVE";
    badge.textContent = label;
  }

  function syncAllBerandaState() {
    ensureBerandaModulesPlaced();
    resolveUserProfile();
    setActivePairDisplay(detectPairFromStorageOrChart());
    refreshKpiAndSnrDisplay();
    updateMarketOrbitSession();
  }

  function initBerandaClean() {
    purgeLegacyMenuCaches();
    syncAllBerandaState();
    [350, 1000, 2200].forEach((ms) => setTimeout(syncAllBerandaState, ms));

    const berandaRoot = getBerandaRoot();
    if (berandaRoot && typeof MutationObserver !== "undefined") {
      let debounce = null;
      const obs = new MutationObserver((mutations) => {
        if (terminalState.isMutatingDom) return;
        const ignore = mutations.every((mt) => {
          const t = mt.target && mt.target.nodeType === 1 ? mt.target : (mt.target && mt.target.parentElement);
          return !!(t && t.closest && t.closest("[data-gfxc-market-summary], .gfxc-pm-strip, [data-ms-sym], [class*=gfxc-ms-], #gfxcMarketSummary, #gfKpiLiveSignal"));
        });
        if (ignore) return;
        clearTimeout(debounce);
        debounce = setTimeout(syncAllBerandaState, 300);
      });
      obs.observe(berandaRoot, { childList: true, subtree: true });
    }

    const handlePairSelection = (e) => {
      if (e && e.target && e.target.closest && e.target.closest("[data-ms-sym]")) return;
      const picked = normalizePairName(e.target && (e.target.value || e.target.textContent));
      if (picked) {
        try { localStorage.setItem("genz_active_pair", picked); } catch (_) {}
        setActivePairDisplay(picked);
        resolveUserProfile();
        refreshKpiAndSnrDisplay();
        window.dispatchEvent(new CustomEvent("gfxc:pair-select", { detail: { symbol: picked, source: "ui-ux-pro-max" } }));
      }
    };

    if (!window.__gfxcRadarPairBridge) {
      window.__gfxcRadarPairBridge = true;
      window.addEventListener("gfxc:pair-select", (ev) => {
        if (!ev || !ev.detail || ev.detail.source === "ui-ux-pro-max") return;
        const picked = normalizePairName(ev.detail.symbol || ev.detail.pair);
        if (!picked) return;
        try { localStorage.setItem("genz_active_pair", picked); } catch (_) {}
        setActivePairDisplay(picked);
        resolveUserProfile();
        refreshKpiAndSnrDisplay();
      });
    }
    if (berandaRoot) berandaRoot.addEventListener("click", handlePairSelection);
    const chartView = document.getElementById("view-chart");
    if (chartView) {
      chartView.addEventListener("click", handlePairSelection);
      chartView.addEventListener("change", handlePairSelection);
    }

    window.addEventListener("gfxc:pepperstone-status", (ev) => applyFeedStatus(ev.detail));
    window.addEventListener("offline", () => applyFeedStatus({ status: "offline", ts: Date.now() }));
    if (window.__GFXC_FEED_STATUS__) {
      applyFeedStatus(window.__GFXC_FEED_STATUS__);
    } else if (typeof navigator !== "undefined" && navigator.onLine === false) {
      applyFeedStatus({ status: "offline", ts: Date.now() });
    }

    setInterval(() => { if (!document.hidden) updateMarketOrbitSession(); }, 60000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initBerandaClean);
  } else {
    initBerandaClean();
  }
})();
