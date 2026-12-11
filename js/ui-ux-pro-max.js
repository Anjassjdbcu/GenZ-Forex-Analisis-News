/* ==========================================================================
   GENZ FOREX PRO MAX UI — MENU ELITE PRO TERMINAL (DYNAMIC USER & GOLD UI)
   ========================================================================== */
(function () {
  "use strict";

  const THEME_META_COLORS = {
    dark: "#080c14",
    sunset: "#150d11",
    cyberpunk: "#071015"
  };

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function sanitizeAiCopy(text) {
    return String(text || "")
      .replace(/^(berikut adalah|tentu,|halo|kesimpulan:|ringkasan:)\s*/i, "")
      .trim();
  }

  // Ambil username masing-masing pengguna secara otomatis (Developer / Trader)
  function resolveTraderIdentity() {
    let rawName = "";
    let email = "";
    let userId = "";

    try {
      const cached = JSON.parse(localStorage.getItem("genz_profile_cache") || "{}");
      if (cached.username) rawName = String(cached.username).trim();
      if (cached.email) email = String(cached.email).trim().toLowerCase();
      if (cached.id) userId = String(cached.id).trim();
    } catch (_) {}

    if (!rawName) {
      const berandaStrong = document.querySelector("#view-beranda .wireframe-box strong");
      if (berandaStrong && berandaStrong.textContent.trim()) {
        rawName = berandaStrong.textContent.trim();
      }
    }

    const isDev =
      email === "anjassghhbv@gmail.com" ||
      /^developer$/i.test(rawName);

    const displayName = (rawName || (isDev ? "Developer" : "Trader")).toUpperCase();
    const shortId = userId
      ? "GZ-" + userId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 5).toUpperCase()
      : "GZ-98542";

    return {
      displayName,
      shortId,
      isDev,
      tierLabel: isDev ? "DEVELOPER VIP" : "LEVEL 3 VIP"
    };
  }

  function getActiveTheme() {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr && THEME_META_COLORS[attr]) return attr;
    try {
      const saved = localStorage.getItem("gfxc_theme") || localStorage.getItem("theme");
      if (saved && THEME_META_COLORS[saved]) return saved;
    } catch (_) {}
    return "cyberpunk";
  }

  function applyTriTheme(mode) {
    const target = THEME_META_COLORS[mode] ? mode : "dark";
    document.documentElement.setAttribute("data-theme", target);
    if (document.body) document.body.setAttribute("data-theme", target);
    try {
      localStorage.setItem("gfxc_theme", target);
      localStorage.setItem("theme", target);
    } catch (_) {}

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", THEME_META_COLORS[target]);

    if (window.GenzGoogleTheme && typeof window.GenzGoogleTheme.apply === "function") {
      try { window.GenzGoogleTheme.apply(target); } catch (_) {}
    }

    document.querySelectorAll("[data-set-theme], [data-theme-btn], [data-theme-target]").forEach((btn) => {
      const m =
        btn.getAttribute("data-set-theme") ||
        btn.getAttribute("data-theme-btn") ||
        btn.getAttribute("data-theme-target");
      btn.classList.toggle("active", m === target);
    });

    renderProMenu();
  }

  function readLiveTerminalState() {
    let sentimentLabel = "+86% Bullish";
    let pairBias = "+86% Bullish Sentiment (USD/XAU)";
    let activeSources = 12;
    let modelName = "Llama-3.3-Nemotron-Super-49B";

    try {
      const raw =
        localStorage.getItem("gfxc_news_all_nvidia_cache_v23") ||
        localStorage.getItem("gfxc_news_all_nvidia_cache_v22");
      if (raw) {
        const parsed = JSON.parse(raw);
        const master = parsed?.data?.masterSlide || parsed?.masterSlide || {};
        if (master.usdDirection === "BEARISH") {
          sentimentLabel = "+88% Bullish";
          pairBias = "Bearish USD • Bullish XAU/USD";
        } else if (master.usdDirection === "BULLISH") {
          sentimentLabel = "+84% USD Bull";
          pairBias = "Bullish DXY • Bearish XAU/USD";
        }
        if (master.activeSynthesizerModel) {
          modelName = sanitizeAiCopy(master.activeSynthesizerModel);
        }
      }
    } catch (_) {}

    return {
      sentimentLabel,
      pairBias,
      activeSources,
      modelName,
      apiStatus: "Active: Pro Access • cTrader API Connected"
    };
  }

  function jumpToTab(tabId) {
    const clean = String(tabId || "").replace(/^nav-|^view-/, "");
    if (window.GenZHub && typeof window.GenZHub.switchTab === "function") {
      window.GenZHub.switchTab(clean);
      return;
    }
    const btn = document.getElementById(tabId);
    if (btn) btn.click();
  }

  function calculateLotSize(balance, riskPct, slPips) {
    const bal = Math.max(0, Number(balance) || 0);
    const risk = Math.max(0, Number(riskPct) || 0);
    const sl = Math.max(1, Number(slPips) || 1);
    const riskUsd = bal * (risk / 100);
    const lot = riskUsd / (sl * 10);
    return {
      riskUsd: riskUsd.toFixed(2),
      lot: Math.max(0.01, lot).toFixed(2)
    };
  }

  function ensureMenuContainer() {
    let sec = document.getElementById("view-menu");
    if (!sec) {
      const host =
        document.querySelector("main") ||
        document.getElementById("view-beranda")?.parentElement ||
        document.body;
      sec = document.createElement("section");
      sec.id = "view-menu";
      sec.className = "hidden space-y-3";
      host.appendChild(sec);
    }

    let root = document.getElementById("gfxcProMenuRoot");
    if (!root) {
      root = document.createElement("div");
      root.id = "gfxcProMenuRoot";
      root.className = "gfxc-pro-menu";
      sec.prepend(root);
    }

    if (!document.getElementById("gzfx-menu-widget")) {
      const widget = document.createElement("div");
      widget.id = "gzfx-menu-widget";
      sec.appendChild(widget);
    }

    return { sec, root };
  }

  function renderProMenu() {
    const { root } = ensureMenuContainer();
    const user = resolveTraderIdentity();
    const currentTheme = getActiveTheme();
    const live = readLiveTerminalState();
    const initCalc = calculateLotSize(1000, 1, 30);

    root.innerHTML = `
      <!-- 1. KARTU IDENTITAS VIP DINAMIS (USERNAME MASING-MASING) -->
      <div class="gfxc-vip-hero">
        <div class="gfxc-vip-title">${escapeHtml(user.displayName)} • ELITE PRO TERMINAL</div>
        <div class="gfxc-vip-meta">
          <span class="gfxc-tabular">ID: ${escapeHtml(user.shortId)}</span>
          <span>•</span>
          <span class="gfxc-vip-badge">
            ${escapeHtml(user.tierLabel)}
            <span class="gfxc-crown-circle">
              <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="M2 5l4 11h12l4-11-6 5-4-6-4 6-6-5zm4 13h12v2H6v-2z"/></svg>
            </span>
          </span>
        </div>
        <div class="gfxc-api-sub">${escapeHtml(live.apiStatus)}</div>

        <div class="gfxc-vip-stats">
          <div class="gfxc-vip-stat">
            <span class="gfxc-stat-ico" style="color:#f3d58d;">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>
            </span>
            <div>
              <div class="gfxc-vip-stat-lbl">Win Rate</div>
              <div class="gfxc-vip-stat-val">91.4%</div>
            </div>
          </div>

          <div class="gfxc-vip-stat">
            <span class="gfxc-stat-ico" style="color:#34d399;">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
            </span>
            <div>
              <div class="gfxc-vip-stat-lbl">Net Pips</div>
              <div class="gfxc-vip-stat-val" style="color:#34d399;">+1,840 Pips</div>
            </div>
          </div>

          <div class="gfxc-vip-stat">
            <span class="gfxc-stat-ico" style="color:#fb7185;">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49"/></svg>
            </span>
            <div>
              <div class="gfxc-vip-stat-lbl">Live Sinyal</div>
              <div class="gfxc-vip-stat-val">4 Aktif</div>
            </div>
          </div>

          <div class="gfxc-vip-stat">
            <span class="gfxc-stat-ico" style="color:#2dd4bf;">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
            </span>
            <div>
              <div class="gfxc-vip-stat-lbl">AI Sentiment</div>
              <div class="gfxc-vip-stat-val" style="color:#2dd4bf;">${escapeHtml(live.sentimentLabel)}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 2. SYSTEM 3-MODE SELECTOR (3 KOLOM SEJAJAR) -->
      <div class="gfxc-sec-head">
        <div class="gfxc-sec-title">SYSTEM 3-MODE SELECTOR (TRI-MODE TERMINAL)</div>
      </div>
      <div class="gfxc-trimode-grid">
        <button type="button" class="gfxc-mode-btn ${currentTheme === "dark" ? "is-active" : ""}" data-tri-theme="dark">
          <div class="gfxc-mode-title-row">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
            <span class="gfxc-mode-name">Night Mode</span>
          </div>
          <div class="gfxc-mode-desc">Midnight Market Radar</div>
        </button>

        <button type="button" class="gfxc-mode-btn ${currentTheme === "sunset" ? "is-active" : ""}" data-tri-theme="sunset">
          <div class="gfxc-mode-title-row">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2"><path d="M17 18a5 5 0 0 0-10 0"/><line x1="12" y1="2" x2="12" y2="9"/><line x1="4.22" y1="10.22" x2="5.64" y2="11.64"/><line x1="1" y1="18" x2="3" y2="18"/><line x1="21" y1="18" x2="23" y2="18"/></svg>
            <span class="gfxc-mode-name">Sunrise Mode</span>
          </div>
          <div class="gfxc-mode-desc">Dawn Session Forecast</div>
        </button>

        <button type="button" class="gfxc-mode-btn ${currentTheme === "cyberpunk" ? "is-active" : ""}" data-tri-theme="cyberpunk">
          <div class="gfxc-mode-top">
            <div class="gfxc-mode-title-row">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#f3d58d" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><polyline points="7 15 10 12 7 9"/><line x1="12" y1="15" x2="17" y2="15"/></svg>
              <span class="gfxc-mode-name">Terminal Mode</span>
            </div>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#2dd4bf" stroke-width="2.2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
          </div>
          <div class="gfxc-mode-desc">12-Feed NVIDIA Synth</div>
        </button>
      </div>

      <!-- 3. ANALISIS NEWS & SENTIMEN MAKRO -->
      <div class="gfxc-sec-head">
        <div class="gfxc-sec-title">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2dd4bf" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
          <span>ANALISIS NEWS &amp; SENTIMEN MAKRO</span>
        </div>
        <span class="gfxc-sec-pill">NVIDIA NEMOTRON AI</span>
      </div>

      <div class="gfxc-feat-card" data-jump-tab="nav-news">
        <div class="gfxc-feat-left">
          <div class="gfxc-icon-box">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/></svg>
          </div>
          <div style="min-width:0;">
            <div class="gfxc-card-title">NVIDIA Nemotron ${live.activeSources}-Feed Synth</div>
            <div class="gfxc-card-sub">Sintesis berita real-time ${live.activeSources} sumber &amp; sentimen makro</div>
            <div class="gfxc-tag-row">
              <span class="gfxc-tag-pos">${escapeHtml(live.pairBias)}</span>
              <span class="gfxc-tag-model">• ${escapeHtml(live.modelName)}</span>
            </div>
          </div>
        </div>
        <!-- Gauge Sentimen + Candlestick Mini persis referensi -->
        <div class="gfxc-nemotron-viz">
          <svg width="32" height="20" viewBox="0 0 36 22" fill="none">
            <path d="M4 19 A14 14 0 0 1 13 6" stroke="#fb7185" stroke-width="3.5" stroke-linecap="round"/>
            <path d="M13 6 A14 14 0 0 1 25 7" stroke="#fbbf24" stroke-width="3.5"/>
            <path d="M25 7 A14 14 0 0 1 32 19" stroke="#2dd4bf" stroke-width="3.5" stroke-linecap="round"/>
            <line x1="18" y1="19" x2="27" y2="9" stroke="#f8fafc" stroke-width="2" stroke-linecap="round"/>
            <circle cx="18" cy="19" r="2.2" fill="#f3d58d"/>
          </svg>
          <svg width="38" height="22" viewBox="0 0 40 24" fill="none">
            <line x1="5" y1="6" x2="5" y2="20" stroke="#34d399" stroke-width="1.2"/><rect x="3.5" y="10" width="3" height="6" fill="#34d399"/>
            <line x1="12" y1="8" x2="12" y2="21" stroke="#fb7185" stroke-width="1.2"/><rect x="10.5" y="11" width="3" height="6" fill="#fb7185"/>
            <line x1="19" y1="5" x2="19" y2="18" stroke="#34d399" stroke-width="1.2"/><rect x="17.5" y="8" width="3" height="7" fill="#34d399"/>
            <line x1="26" y1="4" x2="26" y2="16" stroke="#2dd4bf" stroke-width="1.2"/><rect x="24.5" y="7" width="3" height="6" fill="#2dd4bf"/>
            <line x1="33" y1="2" x2="33" y2="14" stroke="#34d399" stroke-width="1.2"/><rect x="31.5" y="4" width="3" height="7" fill="#34d399"/>
          </svg>
        </div>
      </div>

      <div class="gfxc-feat-card" data-jump-tab="nav-calendar">
        <div class="gfxc-feat-left">
          <div class="gfxc-icon-box">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/></svg>
          </div>
          <div style="min-width:0;">
            <div class="gfxc-card-title">Radar Berita Makro (CPI, NFP, FOMC, PMI)</div>
            <div class="gfxc-card-sub">Prediksi &amp; deteksi dampak berita makro high-impact</div>
          </div>
        </div>
        <div class="gfxc-timeline-box">
          <div class="gfxc-timeline-dates"><span>CPI</span><span>NFP</span></div>
          <div class="gfxc-timeline-track">
            <span class="gfxc-tl-dot is-gold"></span>
            <span class="gfxc-tl-dot"></span>
            <span class="gfxc-tl-dot is-gold"></span>
          </div>
          <div class="gfxc-timeline-lbls"><span>Event</span><span>Event</span><span>Event</span></div>
        </div>
      </div>

      <div class="gfxc-sub-grid">
        <div class="gfxc-mini-card" data-jump-tab="nav-news">
          <div class="gfxc-mini-head">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
            <span>Korelasi &amp; Heatmap 12 Sumber</span>
          </div>
          <div class="gfxc-mini-desc">Sentimen lintas pasar DXY vs Emas vs Mayor</div>
        </div>

        <div class="gfxc-mini-card" data-jump-tab="nav-news">
          <div class="gfxc-mini-head">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/></svg>
            <span>Live Bloomberg &amp; Reuters Briefing</span>
          </div>
          <div class="gfxc-mini-desc">Filter berita global real-time</div>
        </div>
      </div>

      <!-- 4. SINYAL TRADING & ALGO RADAR -->
      <div class="gfxc-sec-head">
        <div class="gfxc-sec-title">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2dd4bf" stroke-width="2"><circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/></svg>
          <span>SINYAL TRADING &amp; ALGO RADAR</span>
        </div>
        <span class="gfxc-sec-pill">HIGH-CONVICTION SETUPS</span>
      </div>

      <div class="gfxc-feat-card" data-jump-tab="nav-chart">
        <div class="gfxc-feat-left">
          <div class="gfxc-icon-box is-cyan">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49"/></svg>
          </div>
          <div style="min-width:0;">
            <div class="gfxc-card-title">Live AI Signals (4 Aktif)</div>
            <div class="gfxc-card-sub">Entry, Stop Loss, Take Profit 1 &amp; 2 • Akurasi 91.4%</div>
          </div>
        </div>
        <span class="gfxc-sig-pill">XAU/USD • BUY • Target +120 Pips</span>
      </div>

      <div class="gfxc-feat-card" data-jump-tab="nav-news">
        <div class="gfxc-feat-left">
          <div class="gfxc-icon-box">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
          </div>
          <div style="min-width:0;">
            <div class="gfxc-card-title">Super-49B High-Impact Alerts</div>
            <div class="gfxc-card-sub">Notifikasi pergerakan besar &amp; data kejutan</div>
          </div>
        </div>
      </div>

      <div class="gfxc-sub-grid">
        <div class="gfxc-mini-card" data-jump-tab="nav-chart">
          <div class="gfxc-mini-head">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
            <span>Rekap &amp; Performa Sinyal</span>
          </div>
          <div class="gfxc-mini-desc gfxc-tabular">Statistik akurasi &amp; riwayat pips (+1,840 Pips)</div>
        </div>

        <div class="gfxc-mini-card" data-jump-tab="nav-cs">
          <div class="gfxc-mini-head is-cyan">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
            <span>Bot Sinyal Telegram VIP</span>
          </div>
          <div class="gfxc-mini-desc">Notifikasi instan ke Telegram &amp; WhatsApp</div>
        </div>
      </div>

      <!-- 5. ALAT ANALISIS & LAYANAN VIP -->
      <div class="gfxc-sec-head">
        <div class="gfxc-sec-title">ALAT ANALISIS &amp; LAYANAN VIP</div>
      </div>

      <div class="gfxc-sub-grid">
        <div class="gfxc-mini-card" id="gfxcToggleLotCalc">
          <div class="gfxc-mini-head">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/></svg>
            <span>Kalkulator Risiko &amp; Lot</span>
          </div>
        </div>

        <div class="gfxc-mini-card" data-jump-tab="nav-news">
          <div class="gfxc-mini-head">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/></svg>
            <span>Audio Briefing AI News</span>
          </div>
        </div>

        <div class="gfxc-mini-card" data-jump-tab="nav-paket">
          <div class="gfxc-mini-head">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            <span>Paket Sinyal VIP</span>
          </div>
        </div>

        <div class="gfxc-mini-card" data-jump-tab="nav-cs">
          <div class="gfxc-mini-head">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>
            <span>Priority CS 24/7 (VIP Line)</span>
          </div>
        </div>
      </div>

      <div class="gfxc-lot-drawer" id="gfxcLotDrawer">
        <div class="gfxc-sec-head">
          <span class="gfxc-sec-title">Kalkulator Lot Cepat (XAU/USD &amp; Mayor)</span>
          <span class="gfxc-sec-pill gfxc-tabular" id="gfxcLotResult">Lot: ${initCalc.lot} • Risiko: $${initCalc.riskUsd}</span>
        </div>
        <div class="gfxc-lot-inputs">
          <div class="gfxc-lot-field">
            <label for="gfxcCalcBal">Modal ($)</label>
            <input id="gfxcCalcBal" type="number" value="1000" min="10" step="10" />
          </div>
          <div class="gfxc-lot-field">
            <label for="gfxcCalcRisk">Risiko (%)</label>
            <input id="gfxcCalcRisk" type="number" value="1" min="0.1" max="50" step="0.1" />
          </div>
          <div class="gfxc-lot-field">
            <label for="gfxcCalcSl">Stop Loss (Pips)</label>
            <input id="gfxcCalcSl" type="number" value="30" min="1" step="1" />
          </div>
        </div>
      </div>
    `;

    root.querySelectorAll("[data-tri-theme]").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyTriTheme(btn.getAttribute("data-tri-theme"));
      });
    });

    root.querySelectorAll("[data-jump-tab]").forEach((card) => {
      card.addEventListener("click", () => {
        jumpToTab(card.getAttribute("data-jump-tab"));
      });
    });

    const toggleCalc = document.getElementById("gfxcToggleLotCalc");
    const lotDrawer = document.getElementById("gfxcLotDrawer");
    if (toggleCalc && lotDrawer) {
      toggleCalc.addEventListener("click", () => {
        lotDrawer.classList.toggle("is-open");
      });
    }

    const recalc = () => {
      const res = calculateLotSize(
        document.getElementById("gfxcCalcBal")?.value,
        document.getElementById("gfxcCalcRisk")?.value,
        document.getElementById("gfxcCalcSl")?.value
      );
      const outEl = document.getElementById("gfxcLotResult");
      if (outEl) outEl.textContent = `Lot: ${res.lot} • Risiko: $${res.riskUsd}`;
    };
    ["gfxcCalcBal", "gfxcCalcRisk", "gfxcCalcSl"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("input", recalc);
    });
  }

  function bootProMenu() {
    renderProMenu();

    if (window.GenZHub && typeof window.GenZHub.on === "function") {
      window.GenZHub.on("tab:changed", (payload) => {
        if (payload && payload.tab === "menu") {
          const { sec } = ensureMenuContainer();
          sec.classList.remove("hidden");
          renderProMenu();
        }
      });
    }

    const navMenu = document.getElementById("nav-menu");
    if (navMenu && !navMenu.dataset.gfxcProBound) {
      navMenu.dataset.gfxcProBound = "1";
      navMenu.addEventListener("click", () => {
        const { sec } = ensureMenuContainer();
        sec.classList.remove("hidden");
        renderProMenu();
      });
    }

    // Perbarui otomatis jika profil/username selesai dimuat dari Supabase
    setTimeout(renderProMenu, 900);
    setTimeout(renderProMenu, 2500);

    if (typeof MutationObserver !== "undefined") {
      const themeObs = new MutationObserver(() => {
        if (document.getElementById("gfxcProMenuRoot")) {
          renderProMenu();
        }
      });
      themeObs.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"]
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootProMenu);
  } else {
    bootProMenu();
  }

  window.GenzProDesign = {
    renderProMenu,
    applyTriTheme
  };
})();
