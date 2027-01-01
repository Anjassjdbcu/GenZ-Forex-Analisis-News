/* === MODUL MANDIRI CHART.JS (TERISOLASI VIA GENZHUB) === */
(() => {
  const ensureChartSection = (host) => {
    if (document.getElementById("view-chart")) return document.getElementById("view-chart");
    const main = host || document.querySelector("main") || document.getElementById("view-beranda")?.parentElement || document.body;
    main.insertAdjacentHTML("beforeend", "<section id=\"view-chart\" class=\"hidden\">\n      \n      <div class=\"wireframe-box anim-card space-y-2.5\">\n        <div class=\"text-[11px] font-bold uppercase tracking-wider theme-muted\">GFXC • GENZ FOREX CHART</div>\n        <div class=\"wireframe-slot h-72 flex items-center justify-center\">[ Wadah Chart Kosong (Siap Dibangun)</div>\n      </div>\n      <div class=\"wireframe-box anim-card space-y-2.5\">\n        <div class=\"text-[11px] font-bold uppercase tracking-wider theme-muted\">AI Chart Pattern Scanner</div>\n        <div class=\"wireframe-slot h-24 flex items-center justify-center\">[ Slot Deteksi Pola Chart AI ]</div>\n      </div>\n    </section>");
    return document.getElementById("view-chart");
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => ensureChartSection());
  } else {
    ensureChartSection();
  }
  if (window.GenZHub) {
    window.GenZHub.register("chart", { ensureView: ensureChartSection });
  }
})();

/* === MODUL MANDIRI CHART.JS (TERISOLASI DARI BERANDA & TAB LAIN) === */
(() => {
(() => {
  "use strict";

  const STYLE_ID = "gfxc-chart-slides-style";
  const SCANNER_BAR_ID = "gfxc-ai-pattern-scanner-fixed";
  const ROOT_ID = "gfxc-chart-workspace-root";
  const SCANNER_HEIGHT = 64;
  const TOP_GAP = 0;

  const SLIDE_CATEGORIES = [
  {
    id: "crypto",
    label: "Crypto",
    badge: "PEPPERSTONE • CRYPTO",
    slotId: "gfxc-chart-slot-crypto",
    defaultSymbol: "BTC/USD",
    symbols: ["BTC/USD", "ETH/USD", "LTC/USD", "XRP/USD", "BCH/USD"],
    desc: "Wadah Chart Crypto (Pepperstone Feed) — Siap Dibangun"
  },
  {
    id: "forex",
    label: "Forex",
    badge: "PEPPERSTONE • FOREX",
    slotId: "gfxc-chart-slot-forex",
    defaultSymbol: "EUR/USD",
    symbols: [
      "EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/CHF", "NZD/USD",
      "USD/CAD", "EUR/GBP", "EUR/JPY", "GBP/JPY", "AUD/NZD", "CHF/JPY",
      "USD/IDR", "USD/SGD", "USD/MXN", "USD/ZAR", "EUR/TRY"
    ],
    desc: "Wadah Chart Forex (Pepperstone Feed) — Siap Dibangun"
  },
  {
    id: "stock",
    label: "Stock",
    badge: "PEPPERSTONE • STOCK",
    slotId: "gfxc-chart-slot-stock",
    defaultSymbol: "AAPL",
    symbols: ["AAPL", "TSLA", "NVDA", "MSFT", "AMZN"],
    desc: "Wadah Chart Stock AS (Pepperstone Feed) — Siap Dibangun"
  },
  {
    id: "comoditi",
    label: "Comoditi",
    badge: "PEPPERSTONE • COMODITI",
    slotId: "gfxc-chart-slot-comoditi",
    defaultSymbol: "XAU/USD",
    symbols: ["XAU/USD", "XAG/USD", "XPT/USD", "XPD/USD"],
    desc: "Wadah Chart Comoditi (Pepperstone Feed) — Siap Dibangun"
  },
  {
    id: "energi",
    label: "Energi",
    badge: "PEPPERSTONE • ENERGI",
    slotId: "gfxc-chart-slot-energi",
    defaultSymbol: "BRENT",
    symbols: ["BRENT", "WTI", "NATGAS"],
    desc: "Wadah Chart Energi (Pepperstone Feed) — Siap Dibangun"
  },
  {
    id: "soft-comoditi",
    label: "Soft Comoditi",
    badge: "PEPPERSTONE • SOFT",
    slotId: "gfxc-chart-slot-soft-comoditi",
    defaultSymbol: "COCOA",
    symbols: ["COCOA", "COFFEE", "COTTON", "SUGAR", "CORN", "WHEAT"],
    desc: "Wadah Chart Soft Comoditi (Pepperstone Feed) — Siap Dibangun"
  },
  {
    id: "stock-intl",
    label: "Stock Intl",
    badge: "PEPPERSTONE • INTL STOCK",
    slotId: "gfxc-chart-slot-stock-intl",
    defaultSymbol: "BHP.AU",
      symbols: ["BHP.AU", "CBA.AU", "MC.FR", "TTE.FR"],
    desc: "Wadah Chart Stock Internasional UK, ASX, Jerman & Prancis (Pepperstone Feed) — Siap Dibangun"
  },
  {
    id: "etfs",
    label: "ETFs",
    badge: "PEPPERSTONE • ETFs",
    slotId: "gfxc-chart-slot-etfs",
    defaultSymbol: "SPY",
    symbols: ["SPY", "QQQ"],
    desc: "Wadah Chart ETFs (Pepperstone Feed) — Siap Dibangun"
  },
  {
    id: "indices",
    label: "Indices",
    badge: "PEPPERSTONE • INDICES",
    slotId: "gfxc-chart-slot-indices",
    defaultSymbol: "US500",
    symbols: ["US500", "NAS100", "US30", "UK100", "GER40", "AUS200", "HK50", "JPN225"],
    desc: "Wadah Chart Indices Global (Pepperstone Feed) — Siap Dibangun"
  },
  {
    id: "alt-meme",
    label: "Alt & Meme",
    badge: "PEPPERSTONE • ALT & MEME",
    slotId: "gfxc-chart-slot-alt-meme",
    defaultSymbol: "SOL",
    symbols: ["SOL", "ADA", "LINK"],
    desc: "Wadah Chart Alt Coin & Meme Coin (Pepperstone Feed) — Siap Dibangun"
  },
  {
    id: "currency-index",
    label: "Currency Index",
    badge: "PEPPERSTONE • INDEX FX",
    slotId: "gfxc-chart-slot-currency-index",
    defaultSymbol: "USDX",
    symbols: ["USDX", "EURX"],
    desc: "Wadah Chart Currency Index (Pepperstone Feed) — Siap Dibangun"
  }
];

  const TIMEFRAMES = ["M1", "M5", "M15", "M30", "H1", "H4", "D1"];

  const chartState = {
    activeSlideIndex: 0,
    activeTimeframe: "H1",
    selectedSymbols: Object.fromEntries(
      SLIDE_CATEGORIES.map((c) => [c.id, c.defaultSymbol])
    ),
  };

  let isMounting = false;
  let layoutRafScheduled = false;
  let programmaticScrollLockUntil = 0;

  window.GFXCChartContainers = {
    source: "Pepperstone (cTrader Open API)",
    categories: SLIDE_CATEGORIES,
    getState: () => ({ ...chartState, selectedSymbols: { ...chartState.selectedSymbols } }),
    getSlotElement: (categoryId) =>
      document.getElementById(`gfxc-chart-slot-${categoryId}`),
  };

  
  function enableChartBottomScroll() {
    const track = document.getElementById("gfxc-chart-slides-track");
    if (!track) return;

    // Cari kontainer halaman tab Chart tepat di bawah <main> / #app / <body>
    let host = track.parentElement;
    while (host && host !== document.body) {
      const p = host.parentElement;
      if (!p || p === document.body || p.tagName === "MAIN" || p.id === "app") {
        break;
      }
      host = p;
    }

    if (host && host !== document.body) {
      host.classList.add("gfxc-tab-scroll-host");
      if (!host.querySelector(".gfxc-bottom-spacer")) {
        const sp = document.createElement("div");
        sp.className = "gfxc-bottom-spacer";
        sp.setAttribute("aria-hidden", "true");
        host.appendChild(sp);
      }
    }
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      @keyframes gfxcScannerPulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.35; }
      }

      /* 1. AI CHART PATTERN SCANNER DIKUNCI MENTOK GARIS ATAS GENZ FOREX */
      #${SCANNER_BAR_ID} {
        position: fixed;
        top: 50px;
        left: 0;
        right: 0;
        width: 100%;
        height: ${SCANNER_HEIGHT}px;
        margin: 0;
        padding: 7px 12px;
        box-sizing: border-box;
        display: none;
        flex-direction: column;
        justify-content: center;
        gap: 4px;
        background: linear-gradient(135deg, rgba(30, 16, 58, 0.96), rgba(11, 18, 34, 0.96));
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        border-bottom: 1px solid rgba(168, 85, 247, 0.45);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border-radius: 0;
        z-index: 45;
        contain: layout paint;
      }
      .gfxc-scanner-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .gfxc-scanner-title {
        font-size: 10.5px;
        font-weight: 900;
        letter-spacing: 0.45px;
        text-transform: uppercase;
        color: #f3e8ff;
        display: flex;
        align-items: center;
        gap: 6px;
        white-space: nowrap;
      }
      .gfxc-scanner-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #c084fc;
        box-shadow: 0 0 8px #a855f7;
        animation: gfxcScannerPulse 1.5s infinite ease-in-out;
      }
      .gfxc-scanner-pill {
        font-size: 9px;
        font-weight: 800;
        padding: 2px 8px;
        border-radius: 999px;
        background: rgba(168, 85, 247, 0.24);
        color: #e9d5ff;
        border: 1px solid rgba(192, 132, 252, 0.42);
        white-space: nowrap;
      }
      .gfxc-scanner-slot-box {
        border: 1px dashed rgba(192, 132, 252, 0.36);
        background: rgba(15, 23, 42, 0.5);
        border-radius: 8px;
        padding: 4px 9px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 10.5px;
        font-weight: 700;
        color: #f5f3ff;
        overflow: hidden;
      }
      #gfxc-scanner-active-target {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .gfxc-scanner-slot-sub {
        font-size: 9px;
        font-weight: 800;
        color: #c4b5fd;
        white-space: nowrap;
        flex-shrink: 0;
      }

      /* 2. WORKSPACE CHART FULL MENTOK BAWAH & TERKUNCI */
      #${ROOT_ID} {
        width: 100%;
        height: calc(100dvh - 144px);
        min-height: 460px;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 7px;
        overflow: hidden;
        overscroll-behavior: none;
      }

      /* 3. BAR NAVIGASI 6 KATEGORI */
      .gfxc-chart-cat-bar {
      flex: 0 0 auto;
      display: flex;
      align-items: center;
      gap: 6px;
      overflow-x: auto;
      overflow-y: hidden;
      scrollbar-width: none;
      margin: 0 !important;
      padding: 5px 4px 4px 4px !important;
      background: rgba(11, 18, 34, 0.92);
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }
      .gfxc-chart-cat-bar::-webkit-scrollbar { display: none; }
      .gfxc-cat-tab {
        flex: 0 0 auto;
        padding: 5px 11px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 800;
        border: 1px solid rgba(255, 255, 255, 0.16);
        background: rgba(15, 23, 42, 0.45);
        color: #cbd5e1;
        cursor: pointer;
        transition: background 0.18s ease, border-color 0.18s ease, color 0.18s ease;
        white-space: nowrap;
      }
      .gfxc-cat-tab.active {
        background: linear-gradient(135deg, rgba(16, 185, 129, 0.3), rgba(6, 182, 212, 0.3));
        border-color: rgba(52, 211, 153, 0.72);
        color: #ecfdf5;
      }

      /* 4. TRACK 6 SLIDE HORIZONTAL */
      .gfxc-chart-slides-track {
        flex: 1 1 auto;
        min-height: 0;
        display: flex;
        flex-direction: row;
        width: 100%;
        height: 100%;
        overflow-x: auto;
        overflow-y: hidden;
        scroll-snap-type: x mandatory;
        scroll-behavior: smooth;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior-x: contain;
        overscroll-behavior-y: none;
        scrollbar-width: none;
        gap: 10px;
      }
      .gfxc-chart-slides-track::-webkit-scrollbar { display: none; }

      .gfxc-chart-slide {
        flex: 0 0 100%;
        width: 100%;
        min-width: 100%;
        height: 100%;
        box-sizing: border-box;
        scroll-snap-align: start;
        scroll-snap-stop: always;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.15);
        border-bottom: none;
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border-radius: 20px 20px 0 0;
        padding: 12px 12px 88px 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        overflow: hidden;
      }

      .gfxc-chart-slide-head {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .gfxc-chart-slide-title {
        font-size: 13px;
        font-weight: 900;
        letter-spacing: 0.25px;
        white-space: nowrap;
      }
      .gfxc-chart-slide-sub {
        font-size: 9.8px;
        opacity: 0.8;
        margin-top: 2px;
      }
      .gfxc-pepperstone-badge {
        font-size: 9.2px;
        font-weight: 800;
        padding: 4px 8px;
        border-radius: 8px;
        background: rgba(56, 189, 248, 0.16);
        color: #7dd3fc;
        border: 1px solid rgba(56, 189, 248, 0.38);
        white-space: nowrap;
        flex-shrink: 0;
      }

      .gfxc-toolbar-row {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        flex-wrap: wrap;
      }
      .gfxc-pill-group {
        display: flex;
        align-items: center;
        gap: 4px;
        flex-wrap: wrap;
      }
      .gfxc-sym-pill, .gfxc-tf-pill {
        font-size: 9.5px;
        font-weight: 800;
        padding: 4px 8px;
        border-radius: 6px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: rgba(15, 23, 42, 0.48);
        color: #cbd5e1;
        cursor: pointer;
        user-select: none;
      }
      .gfxc-sym-pill.active {
        background: rgba(16, 185, 129, 0.26);
        border-color: rgba(52, 211, 153, 0.65);
        color: #6ee7b7;
      }
      .gfxc-tf-pill.active {
        background: rgba(56, 189, 248, 0.26);
        border-color: rgba(56, 189, 248, 0.65);
        color: #7dd3fc;
      }

      /* 5. WADAH CHART DIPERLUAS */
      
      .gfxc-symbol-row, [class*="symbol-list"], [class*="pair-list"] {
        display: flex !important;
        flex-wrap: wrap !important;
        gap: 6px !important;
      }
      /* GFXC-EXPAND-SCROLL-START */
      #view-chart:not(.hidden),
      [data-tab-panel="chart"]:not(.hidden),
      [data-view="chart"]:not(.hidden) {
        display: block !important;
        height: auto !important;
        min-height: 175vh !important;
        max-height: none !important;
        overflow-y: visible !important;
        overflow-x: hidden !important;
        padding-bottom: 260px !important;
        -webkit-overflow-scrolling: touch !important;
        touch-action: pan-x pan-y !important;
      }
      #view-chart:not(.hidden) #gfxc-chart-slides-track,
      #view-chart:not(.hidden) .gfxc-chart-slides-track,
      [data-tab-panel="chart"]:not(.hidden) .gfxc-chart-slides-track {
        height: auto !important;
        max-height: none !important;
        overflow-y: visible !important;
        align-items: flex-start !important;
        touch-action: pan-x pan-y !important;
      }
      #view-chart:not(.hidden) #gfxc-chart-slides-track > section,
      #view-chart:not(.hidden) .gfxc-chart-slides-track > section,
      [data-tab-panel="chart"]:not(.hidden) .gfxc-chart-slides-track > section {
        height: auto !important;
        max-height: none !important;
        overflow: visible !important;
        padding-bottom: 220px !important;
        touch-action: pan-x pan-y !important;
      }
      /* GFXC-EXPAND-SCROLL-END */
      .gfxc-chart-receptacle {
        margin-bottom: 12px !important;
      }
      #view-chart:not(.hidden) {
        height: auto !important;
        min-height: 135vh !important;
        overflow-y: auto !important;
        padding-bottom: 140px !important;
      }

      .gfxc-chart-receptacle {
        flex: 1 1 auto;
        min-height: 310px;
        width: 100%;
        box-sizing: border-box;
        border: 1.5px dashed rgba(148, 163, 184, 0.4);
        border-radius: 16px;
        background: linear-gradient(160deg, rgba(16, 185, 129, 0.08), rgba(15, 23, 42, 0.44));
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        padding: 16px;
        gap: 8px;
        position: relative;
      }
      .gfxc-receptacle-tag {
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 0.4px;
        padding: 3px 10px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.68);
        border: 1px solid rgba(56, 189, 248, 0.4);
        color: #38bdf8;
      }
      .gfxc-receptacle-main {
        font-size: 13px;
        font-weight: 800;
        color: #f8fafc;
      }
      .gfxc-receptacle-meta {
        font-size: 10.5px;
        opacity: 0.8;
        max-width: 290px;
        line-height: 1.45;
      }
    `;
    document.head.appendChild(style);
  }

  function getTopHeaderBottom() {
    return globalThis.GenzUtils.getTopHeaderBottom({ excludeId: SCANNER_BAR_ID });
  }

  function ensureFixedScannerBar() {
    let bar = document.getElementById(SCANNER_BAR_ID);
    if (!bar) {
      const activeCat = SLIDE_CATEGORIES[chartState.activeSlideIndex] || SLIDE_CATEGORIES[0];
      const activeSym = chartState.selectedSymbols[activeCat.id] || activeCat.defaultSymbol;

      bar = document.createElement("div");
      bar.id = SCANNER_BAR_ID;
      bar.setAttribute("role", "region");
      bar.setAttribute("aria-label", "AI Chart Pattern Scanner");
      bar.innerHTML = `
        <div class="gfxc-scanner-head">
          <div class="gfxc-scanner-title">
            <span class="gfxc-scanner-dot"></span>
            <span>AI CHART PATTERN SCANNER</span>
          </div>
          <span class="gfxc-scanner-pill">PEPPERSTONE • STANDBY</span>
        </div>
        <div class="gfxc-scanner-slot-box">
          <span id="gfxc-scanner-active-target">[ Slot Deteksi Pola AI • ${escapeHtml(activeCat.label)}: ${escapeHtml(activeSym)} (${escapeHtml(chartState.activeTimeframe)}) ]</span>
          <span class="gfxc-scanner-slot-sub">11 Slide Siap</span>
        </div>
      `;
      bar.style.setProperty("display", "none", "important");
    document.body.appendChild(bar);
    }
    return bar;
  }

  let layoutSyncTimer = null;
  let scannerVisibilityWatcherBound = false;

  function bindScannerVisibilityWatcher() {
    if (scannerVisibilityWatcherBound || typeof MutationObserver === "undefined") return;
    const viewEl = document.getElementById("view-chart");
    const navChart = document.getElementById("nav-chart");
    if (!viewEl && !navChart) return;
    scannerVisibilityWatcherBound = true;
    const syncNow = () => syncChartFlushLayout();
    const obs = new MutationObserver(syncNow);
    if (viewEl) {
      obs.observe(viewEl, { attributes: true, attributeFilter: ["class", "style", "hidden"] });
    }
    if (navChart) {
      obs.observe(navChart, { attributes: true, attributeFilter: ["class", "aria-selected"] });
    }
    document.addEventListener("click", (e) => {
      if (e.target && e.target.closest(".liquid-tab, [data-view], nav button")) {
        requestAnimationFrame(syncNow);
        setTimeout(syncNow, 60);
      }
    }, true);
  }

  function scheduleSyncChartLayout() {
    bindScannerVisibilityWatcher();
    if (layoutRafScheduled || layoutSyncTimer) return;
    layoutSyncTimer = setTimeout(() => {
      layoutSyncTimer = null;
      if (layoutRafScheduled) return;
      layoutRafScheduled = true;
      requestAnimationFrame(() => {
        layoutRafScheduled = false;
        syncChartFlushLayout();
      });
    }, 90);
  }

  function syncChartFlushLayout() {
    bindScannerVisibilityWatcher();
    const scannerBar = ensureFixedScannerBar();
    const chartPanel = document.querySelector('[data-gfxc-chart-host="1"]');
    const root = document.getElementById(ROOT_ID);
    const viewEl = document.getElementById("view-chart");
    const navChart = document.getElementById("nav-chart");
    const isViewVisible = Boolean(viewEl && !viewEl.classList.contains("hidden") && viewEl.offsetParent !== null);
    const isNavActive = navChart ? (navChart.classList.contains("is-active") || navChart.classList.contains("active")) : true;
    const isChartActive = Boolean(isViewVisible && isNavActive && chartPanel && chartPanel.offsetParent !== null && root);
    if (!isChartActive) {
      scannerBar.style.setProperty("display", "none", "important");
      if (root && root.parentElement) {
        let p = root.parentElement;
        while (p && p !== document.body) {
          p.style.removeProperty("padding-top");
          p.style.removeProperty("margin-top");
          p = p.parentElement;
        }
      }
      return;
    }
    const _topHdr = document.querySelector('.app-header, [data-gz-full-topbar="1"]');
    const _isTopHdrHidden = document.body.classList.contains('gz-no-top-header') || !_topHdr || _topHdr.offsetParent === null || _topHdr.getBoundingClientRect().height < 4;
    const headerBottom = _isTopHdrHidden ? 0 : getTopHeaderBottom();
    scannerBar.style.setProperty("display", "flex", "important");
    const desiredScannerTop = `${headerBottom}px`;
    if (scannerBar.style.top !== desiredScannerTop) {
      scannerBar.style.top = desiredScannerTop;
    }

    // Kunci semua wrapper agar rapat tanpa celah di atas slide 1-11
    let p = root.parentElement;
    while (p && p !== document.body) {
      p.style.setProperty("padding-top", "0px", "important");
      p.style.setProperty("margin-top", "0px", "important");
      if (p.scrollTop !== 0) p.scrollTop = 0;
      p = p.parentElement;
    }

    const scannerBottom = Math.ceil(scannerBar.getBoundingClientRect().bottom || (headerBottom + SCANNER_HEIGHT));
    root.style.setProperty("padding-top", "0px", "important");
    root.style.setProperty("top", "0px", "important");
    root.style.setProperty("transform", "none", "important");
    root.style.setProperty("justify-content", "flex-start", "important");

    const catBar = root.querySelector(".gfxc-chart-cat-bar");
    if (catBar) {
      catBar.style.setProperty("margin-top", "0px", "important");
      catBar.style.setProperty("top", "0px", "important");
      catBar.style.setProperty("transform", "none", "important");
    }

    const anchorEl = catBar || root;
    const currentMarginTop = parseFloat(window.getComputedStyle(root).marginTop || "0") || 0;
    const currentAnchorTop = anchorEl.getBoundingClientRect().top;
    const delta = Math.round(scannerBottom - currentAnchorTop);

    if (Math.abs(delta) >= 1) {
      root.style.setProperty("margin-top", `${currentMarginTop + delta}px`, "important");
    }

    const fullHeight = `${Math.max(440, Math.floor(window.innerHeight - scannerBottom))}px`;
    if (root.style.height !== fullHeight) {
      root.style.setProperty("height", fullHeight, "important");
    }
  }

  function updateScannerInfoBar() {
    const activeCat = SLIDE_CATEGORIES[chartState.activeSlideIndex] || SLIDE_CATEGORIES[0];
    const activeSym = chartState.selectedSymbols[activeCat.id] || activeCat.defaultSymbol;
    const scannerText = document.getElementById("gfxc-scanner-active-target");
    if (scannerText) {
      scannerText.textContent = `[ Slot Deteksi Pola AI • ${activeCat.label}: ${activeSym} (${chartState.activeTimeframe}) ]`;
    }
  }

  function syncActiveCategoryTab(scrollTabIntoView = true) {
    const root = document.getElementById(ROOT_ID);
    if (!root) return;
    const catTabs = Array.from(root.querySelectorAll(".gfxc-cat-tab"));
    catTabs.forEach((t, i) => {
      const isActive = i === chartState.activeSlideIndex;
      t.classList.toggle("active", isActive);
      if (isActive && scrollTabIntoView) {
        try {
          t.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
        } catch (_) {}
      }
    });
  }

  // Pembaruan langsung (in-place) tanpa menghapus DOM sehingga posisi slide tidak pernah reset
  function applySelectionInPlace() {
    const root = document.getElementById(ROOT_ID);
    if (!root) return;
    const activeCat = SLIDE_CATEGORIES[chartState.activeSlideIndex] || SLIDE_CATEGORIES[0];
    if (activeCat) {
      const selectedSym = chartState.selectedSymbols[activeCat.id] || activeCat.defaultSymbol;
      /* GFXC_SYNC_ALL_PAIR_CHECKS */
      const _gfxcDefMap = {};
      SLIDE_CATEGORIES.forEach((c) => { _gfxcDefMap[c.id] = c.defaultSymbol; });
      root.querySelectorAll(".gfxc-sym-pill").forEach((btn) => {
        const _cId = btn.getAttribute("data-cat-id");
        const _bSym = btn.getAttribute("data-symbol");
        const _cSel = (_cId && chartState.selectedSymbols[_cId]) || _gfxcDefMap[_cId] || "";
        const _isSel = Boolean(_bSym && _cSel && _bSym === _cSel);
        btn.classList.toggle("active", _isSel);
        const _spans = btn.querySelectorAll("span");
        const _badge = btn.querySelector("[data-pair-check]") || (_spans.length ? _spans[_spans.length - 1] : null);
        if (_badge) {
          const _bt = (_badge.textContent || "").trim();
          if (_badge.hasAttribute("data-pair-check") || _bt === "\u2713" || _bt === "MT5") {
            _badge.setAttribute("data-pair-check", "1");
            _badge.textContent = _isSel ? "\u2713" : "MT5";
            _badge.style.opacity = _isSel ? "1" : "0.5";
          }
        }
      });
      const slot = document.getElementById(activeCat.slotId);
      if (slot) {
        if (slot.getAttribute("data-symbol") !== selectedSym) {
          slot.setAttribute("data-symbol", selectedSym);
        }
        if (slot.getAttribute("data-timeframe") !== chartState.activeTimeframe) {
          slot.setAttribute("data-timeframe", chartState.activeTimeframe);
        }
      }
    }
    root.querySelectorAll(".gfxc-tf-pill").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-tf") === chartState.activeTimeframe);
    });
    updateScannerInfoBar();
  }

  function renderChartWorkspace() {
    const root = document.getElementById(ROOT_ID);
    if (!root) return;

    const categoryTabsHtml = SLIDE_CATEGORIES.map(
      (cat, idx) => `
        <button
          type="button"
          class="gfxc-cat-tab ${idx === chartState.activeSlideIndex ? "active" : ""}"
          data-slide-idx="${idx}"
        >
          ${idx + 1}. ${escapeHtml(cat.label)}
        </button>
      `
    ).join("");

    const slidesHtml = SLIDE_CATEGORIES.map((cat, idx) => {
      const selectedSym = chartState.selectedSymbols[cat.id] || cat.defaultSymbol;

      const isInitialActive = idx === chartState.activeSlideIndex;
      const symPillsHtml = cat.symbols
        .map((sym) => {
          const isSel = sym === selectedSym;
          return `
            <button
              type="button"
              class="gfxc-sym-pill ${isSel ? "active" : ""}"
              data-cat-id="${escapeHtml(cat.id)}"
              data-symbol="${escapeHtml(sym)}"
            >
              <span>${escapeHtml(sym)}</span>
              <span data-pair-check="1" style="font-size:9.5px;opacity:${isSel ? "1" : "0.5"};">${isSel ? "✓" : "MT5"}</span>
            </button>
          `;
        })
        .join("");

      const tfPillsHtml = TIMEFRAMES.map(
        (tf) => `
          <button
            type="button"
            class="gfxc-tf-pill ${tf === chartState.activeTimeframe ? "active" : ""}"
            data-tf="${escapeHtml(tf)}"
          >
            ${escapeHtml(tf)}
          </button>
        `
      ).join("");

      return `
        <section class="gfxc-chart-slide ${isInitialActive ? "is-active" : ""}" data-category="${escapeHtml(cat.id)}" data-slide-idx="${idx}">
          

          <div class="gfxc-mt5-popover gfxc-mt5-pair-popover" data-mt5-menu="pair">
            <div class="gfxc-mt5-pop-header">${escapeHtml(cat.label)} (${cat.symbols.length} Pair)</div>
            <div class="gfxc-mt5-pair-list">${symPillsHtml}</div>
          </div>

          <div class="gfxc-mt5-popover gfxc-mt5-tf-popover" data-mt5-menu="tf">
            <div class="gfxc-mt5-wheel-grid">
              <div class="gfxc-mt5-wheel-center">${escapeHtml(chartState.activeTimeframe)}</div>
              ${tfPillsHtml}
            </div>
          </div>

          <div
            id="${escapeHtml(cat.slotId)}"
            class="gfxc-chart-receptacle"
            data-source="pepperstone"
            data-category="${escapeHtml(cat.id)}"
            data-symbol="${escapeHtml(selectedSym)}"
            data-timeframe="${escapeHtml(chartState.activeTimeframe)}"
          >
            <span class="gfxc-receptacle-tag">PEPPERSTONE • ${escapeHtml(selectedSym)} • ${escapeHtml(chartState.activeTimeframe)}</span>
            <div class="gfxc-receptacle-main">[ ${escapeHtml(cat.desc)} ]</div>
            <div class="gfxc-receptacle-meta">Memuat chart real-time Pepperstone...</div>
          </div>
        </section>
      `;
    }).join("");

    root.innerHTML = `
      <div class="gfxc-chart-cat-bar" role="tablist" aria-label="Kategori Wadah Chart">
        ${categoryTabsHtml}
      </div>

      <div class="gfxc-chart-slides-track" id="gfxc-chart-slides-track">
        ${slidesHtml}
      </div>
    `;

    bindWorkspaceEvents();
    updateScannerInfoBar();
    scheduleSyncChartLayout();
  }

  function bindWorkspaceEvents() {
    const root = document.getElementById(ROOT_ID);
    if (!root) return;

    const track = root.querySelector("#gfxc-chart-slides-track");
    const catTabs = Array.from(root.querySelectorAll(".gfxc-cat-tab"));
    const slides = Array.from(root.querySelectorAll(".gfxc-chart-slide"));

    let lastMeasuredVh = 0;
    const findBottomNavTop = () => {
      const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      const candidates = Array.from(
        document.querySelectorAll("nav, [role='navigation'], .bottom-nav, #bottom-nav, .gz-bottom-nav, footer")
      );
      for (const el of candidates) {
        const r = el.getBoundingClientRect();
        if (r.height >= 44 && r.height <= 96 && r.bottom >= vh - 12 && r.top > 180) {
          return r.top;
        }
      }
      return vh - 68;
    };

    const measureExactChartViewport = (forceRedraw = false) => {
      try {
        const viewEl = document.getElementById("view-chart");
        if (viewEl && viewEl.classList.contains("hidden")) return;
        const rootRect = root.getBoundingClientRect();
        if (rootRect.height <= 0 || rootRect.top <= 0) return;
        const navTop = findBottomNavTop();
        if (navTop > rootRect.top + 200) {
          const exactH = Math.floor(navTop - rootRect.top) - 2;
          if (exactH !== lastMeasuredVh || forceRedraw) {
            lastMeasuredVh = exactH;
            root.style.setProperty("--gfxc-exact-vh", `${exactH}px`);
            requestAnimationFrame(() => {
              window.dispatchEvent(new Event("resize"));
            });
          }
        }
      } catch (_) {}
    };

    const viewChartEl = document.getElementById("view-chart");
    if (viewChartEl && typeof MutationObserver !== "undefined") {
      const visObserver = new MutationObserver(() => {
        if (!viewChartEl.classList.contains("hidden")) {
          measureExactChartViewport(true);
          setTimeout(() => measureExactChartViewport(true), 60);
          setTimeout(() => measureExactChartViewport(true), 220);
        }
      });
      visObserver.observe(viewChartEl, { attributes: true, attributeFilter: ["class", "style"] });
    }
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", () => measureExactChartViewport(true), { passive: true });
    }

    const closeAllMt5Menus = () => {
      root.querySelectorAll(".gfxc-mt5-popover.is-open").forEach((el) => el.classList.remove("is-open"));
    };

    const showOnlySlide = (targetIdx) => {
      const clamped = ((targetIdx % SLIDE_CATEGORIES.length) + SLIDE_CATEGORIES.length) % SLIDE_CATEGORIES.length;
      chartState.activeSlideIndex = clamped;
      closeAllMt5Menus();
      if (track) track.scrollLeft = 0;
      slides.forEach((sec, i) => {
        if (i === clamped) {
          sec.classList.add("is-active");
          const cat = SLIDE_CATEGORIES[i];
          const slot = cat && document.getElementById(cat.slotId);
          if (slot) {
            const sym = chartState.selectedSymbols[cat.id] || cat.defaultSymbol;
            if (slot.getAttribute("data-symbol") !== sym) slot.setAttribute("data-symbol", sym);
            if (slot.getAttribute("data-timeframe") !== chartState.activeTimeframe) {
              slot.setAttribute("data-timeframe", chartState.activeTimeframe);
            }
          }
        } else {
          sec.classList.remove("is-active");
        }
      });
      window.dispatchEvent(new CustomEvent("gfxc:slide-changed"));
      syncActiveCategoryTab(true);
      updateScannerInfoBar();
      measureExactChartViewport();
      window.dispatchEvent(new Event("resize"));
    };

    measureExactChartViewport();
    window.addEventListener("resize", measureExactChartViewport, { passive: true });
    setTimeout(measureExactChartViewport, 120);
    setTimeout(measureExactChartViewport, 450);

    catTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-slide-idx")) || 0;
        showOnlySlide(idx);
      });
    });

    root.querySelectorAll("[data-slide-step]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const step = Number(btn.getAttribute("data-slide-step")) || 0;
        showOnlySlide(chartState.activeSlideIndex + step);
      });
    });

    root.querySelectorAll("[data-mt5-toggle]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const kind = btn.getAttribute("data-mt5-toggle");
        const slideEl = btn.closest(".gfxc-chart-slide");
        if (!slideEl) return;
        const targetMenu = slideEl.querySelector(`[data-mt5-menu="${kind}"]`);
        const wasOpen = targetMenu && targetMenu.classList.contains("is-open");
        closeAllMt5Menus();
        if (targetMenu && !wasOpen) {
          targetMenu.classList.add("is-open");
        }
      });
    });

    root.querySelectorAll("[data-proxy-act]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const act = btn.getAttribute("data-proxy-act");
        const slideEl = btn.closest(".gfxc-chart-slide");
        if (!slideEl) return;
        if (act === "crosshair") {
          const isOn = btn.classList.toggle("is-on");
          const stage = slideEl.querySelector(".gfxc-mt5-stage");
          if (stage) stage.setAttribute("data-crosshair-lock", isOn ? "1" : "0");
          return;
        }
        const innerBtn = slideEl.querySelector(`.gfxc-mt5-tool-btn[data-act="${act}"]`);
        if (innerBtn) {
          innerBtn.click();
          if (act === "ema") {
            btn.classList.toggle("is-on", innerBtn.classList.contains("is-active"));
          }
        }
      });
    });

    // Ketuk singkat di tengah kanvas chart akan membuka roda Timeframe MT5 (persis aplikasi MT5)
    let tapStartX = 0;
    let tapStartY = 0;
    let tapStartTime = 0;
    root.addEventListener(
      "touchstart",
      (e) => {
        if (!e.touches || e.touches.length !== 1) return;
        tapStartX = e.touches[0].clientX;
        tapStartY = e.touches[0].clientY;
        tapStartTime = Date.now();
      },
      { passive: true }
    );
    root.addEventListener(
      "touchend",
      (e) => {
        const dt = Date.now() - tapStartTime;
        const endT = e.changedTouches && e.changedTouches[0];
        if (!endT || dt > 240) return;
        const moved = Math.hypot(endT.clientX - tapStartX, endT.clientY - tapStartY);
        if (moved > 8) return;
        if (e.target.closest(".gfxc-mt5-popover, .gfxc-mt5-topbar, .gfxc-chart-cat-bar, button")) return;
        const activeSlide = root.querySelector(".gfxc-chart-slide.is-active");
        if (!activeSlide) return;
        /* GFXC_WHEEL_TOPLEFT_GUARD */
        const _gfxcEndTarget = endT && endT.target && endT.target.closest ? endT.target : null;
        const _gfxcInCtrl = _gfxcEndTarget && _gfxcEndTarget.closest(".gfxc-mt5-popover, .gfxc-sym-pill, .gfxc-tf-pill, .gfxc-mt5-tools, .gfxc-mt5-tool-btn, .gfxc-chart-cat-bar, .gfxc-chart-cat-btn, [data-act], [data-mt5-toggle]");
        let _gfxcHitTopLeft = Boolean(!_gfxcInCtrl && _gfxcEndTarget && _gfxcEndTarget.closest('[data-role="sym"], .gfxc-mt5-sym, [data-role="tf"], .gfxc-mt5-tf, .gfxc-mt5-title-row, .gfxc-mt5-topleft, [data-role="market-closed"], .gfxc-mt5-market-closed'));
        if (!_gfxcInCtrl && !_gfxcHitTopLeft && endT && Number.isFinite(endT.clientX) && Number.isFinite(endT.clientY)) {
          const _gfxcTl = activeSlide.querySelector(".gfxc-mt5-topleft");
          const _gfxcStage = activeSlide.querySelector(".gfxc-mt5-stage") || activeSlide;
          if (_gfxcTl) {
            const _tr = _gfxcTl.getBoundingClientRect();
            const _sr = _gfxcStage.getBoundingClientRect();
            if (_tr.width > 0 && _tr.height > 0) {
              const _minX = Math.max(_sr.left, _tr.left - 16);
              const _maxX = Math.min(_sr.right - 78, _tr.right + 28);
              const _minY = Math.max(_sr.top, _tr.top - 6);
              const _maxY = Math.min(_sr.bottom, _tr.bottom + 18);
              if (endT.clientX >= _minX && endT.clientX <= _maxX && endT.clientY >= _minY && endT.clientY <= _maxY) {
                _gfxcHitTopLeft = true;
              }
            }
          }
        }
        if (_gfxcHitTopLeft) return;
        const tfMenu = activeSlide.querySelector('[data-mt5-menu="tf"]');
        const pairMenu = activeSlide.querySelector('[data-mt5-menu="pair"]');
        if ((tfMenu && tfMenu.classList.contains("is-open")) || (pairMenu && pairMenu.classList.contains("is-open"))) {
          closeAllMt5Menus();
          return;
        }
        if (tfMenu) {
          const slideRect = activeSlide.getBoundingClientRect();
          if (endT.clientX >= slideRect.right - 74) return;
          const halfW = 113;
          const pad = 10;
          const clampedX = Math.max(halfW + pad, Math.min(slideRect.width - halfW - pad, endT.clientX - slideRect.left));
          const clampedY = Math.max(halfW + pad, Math.min(slideRect.height - halfW - pad, endT.clientY - slideRect.top));
          tfMenu.style.setProperty("--wheel-x", `${Math.round(clampedX)}px`);
          tfMenu.style.setProperty("--wheel-y", `${Math.round(clampedY)}px`);
          tfMenu.classList.add("is-open");
        }
      },
      { passive: true }
    );

    root.addEventListener("click", (e) => {
      /* GFXC_CLICK_TOPLEFT_PAIR_ONLY */
      const _gfxcClickEl = e.target && e.target.closest ? e.target : null;
      const _gfxcClickInCtrl = _gfxcClickEl && _gfxcClickEl.closest(".gfxc-mt5-popover, .gfxc-sym-pill, .gfxc-tf-pill, .gfxc-mt5-tools, .gfxc-mt5-tool-btn, .gfxc-chart-cat-bar, .gfxc-chart-cat-btn, [data-act], [data-mt5-toggle]");
      const activeSlideForPair = root.querySelector(".gfxc-chart-slide.is-active");
      let symTrigger = Boolean(!_gfxcClickInCtrl && _gfxcClickEl && _gfxcClickEl.closest('[data-role="sym"], .gfxc-mt5-sym, [data-role="tf"], .gfxc-mt5-tf, .gfxc-mt5-title-row, .gfxc-mt5-topleft, [data-role="market-closed"], .gfxc-mt5-market-closed'));
      if (!_gfxcClickInCtrl && !symTrigger && activeSlideForPair && Number.isFinite(e.clientX) && Number.isFinite(e.clientY) && (e.clientX > 0 || e.clientY > 0)) {
        const _gfxcTl = activeSlideForPair.querySelector(".gfxc-mt5-topleft");
        const _gfxcStage = activeSlideForPair.querySelector(".gfxc-mt5-stage") || activeSlideForPair;
        if (_gfxcTl) {
          const _tr = _gfxcTl.getBoundingClientRect();
          const _sr = _gfxcStage.getBoundingClientRect();
          if (_tr.width > 0 && _tr.height > 0) {
            const _minX = Math.max(_sr.left, _tr.left - 16);
            const _maxX = Math.min(_sr.right - 78, _tr.right + 28);
            const _minY = Math.max(_sr.top, _tr.top - 6);
            const _maxY = Math.min(_sr.bottom, _tr.bottom + 18);
            if (e.clientX >= _minX && e.clientX <= _maxX && e.clientY >= _minY && e.clientY <= _maxY) {
              symTrigger = true;
            }
          }
        }
      }
      if (symTrigger) {
        e.stopPropagation();
        const activeSlide = activeSlideForPair;
        const pairMenu = activeSlide && activeSlide.querySelector('[data-mt5-menu="pair"]');
        const wasOpen = pairMenu && pairMenu.classList.contains("is-open");
        closeAllMt5Menus();
        if (pairMenu && !wasOpen) {
          const _defMap = {};
          SLIDE_CATEGORIES.forEach((c) => { _defMap[c.id] = c.defaultSymbol; });
          pairMenu.querySelectorAll(".gfxc-sym-pill").forEach((_btn) => {
            const _cId = _btn.getAttribute("data-cat-id");
            const _bSym = _btn.getAttribute("data-symbol");
            const _cSel = (_cId && chartState.selectedSymbols[_cId]) || _defMap[_cId] || "";
            const _isSel = Boolean(_bSym && _cSel && _bSym === _cSel);
            _btn.classList.toggle("active", _isSel);
            const _spans = _btn.querySelectorAll("span");
            const _badge = _btn.querySelector("[data-pair-check]") || (_spans.length ? _spans[_spans.length - 1] : null);
            if (_badge) {
              const _bt = (_badge.textContent || "").trim();
              if (_badge.hasAttribute("data-pair-check") || _bt === "\u2713" || _bt === "MT5") {
                _badge.setAttribute("data-pair-check", "1");
                _badge.textContent = _isSel ? "\u2713" : "MT5";
                _badge.style.opacity = _isSel ? "1" : "0.5";
              }
            }
          });
          pairMenu.classList.add("is-open");
        }
        return;
      }
      const tfTrigger = e.target.closest('[data-role="tf"], .gfxc-mt5-tf');
      if (tfTrigger) {
        e.stopPropagation();
        const activeSlide = root.querySelector(".gfxc-chart-slide.is-active");
        const tfMenu = activeSlide && activeSlide.querySelector('[data-mt5-menu="tf"]');
        const wasOpen = tfMenu && tfMenu.classList.contains("is-open");
        closeAllMt5Menus();
        if (tfMenu && !wasOpen) {
          const slideRect = activeSlide.getBoundingClientRect();
          const trRect = tfTrigger.getBoundingClientRect();
          const halfW = 113;
          const pad = 10;
          const clampedX = Math.max(halfW + pad, Math.min(slideRect.width - halfW - pad, trRect.left - slideRect.left + 42));
          const clampedY = Math.max(halfW + pad, Math.min(slideRect.height - halfW - pad, trRect.bottom - slideRect.top + halfW + 10));
          tfMenu.style.setProperty("--wheel-x", `${Math.round(clampedX)}px`);
          tfMenu.style.setProperty("--wheel-y", `${Math.round(clampedY)}px`);
          tfMenu.classList.add("is-open");
        }
        return;
      }
      if (!e.target.closest(".gfxc-mt5-popover") && !e.target.closest("[data-mt5-toggle]")) {
        closeAllMt5Menus();
      }
    });

    root.querySelectorAll(".gfxc-sym-pill").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const catId = btn.getAttribute("data-cat-id");
        const sym = btn.getAttribute("data-symbol");
        if (!catId || !sym) return;
        chartState.selectedSymbols[catId] = sym;
        /* GFXC_INSTANT_PAIR_CHECK */
        root.querySelectorAll(".gfxc-sym-pill").forEach((_b) => {
          if (_b.getAttribute("data-cat-id") !== catId) return;
          const _isSel = _b.getAttribute("data-symbol") === sym;
          _b.classList.toggle("active", _isSel);
          const _spans = _b.querySelectorAll("span");
          const _badge = _b.querySelector("[data-pair-check]") || (_spans.length ? _spans[_spans.length - 1] : null);
          if (_badge) {
            const _bt = (_badge.textContent || "").trim();
            if (_badge.hasAttribute("data-pair-check") || _bt === "\u2713" || _bt === "MT5") {
              _badge.setAttribute("data-pair-check", "1");
              _badge.textContent = _isSel ? "\u2713" : "MT5";
              _badge.style.opacity = _isSel ? "1" : "0.5";
            }
          }
        });
        const slideEl = btn.closest(".gfxc-chart-slide");
        if (slideEl) {
          const symLabel = slideEl.querySelector(".gfxc-mt5-active-sym");
          if (symLabel) symLabel.textContent = sym;
        }
        closeAllMt5Menus();
        applySelectionInPlace();
      });
    });

    root.querySelectorAll(".gfxc-tf-pill").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const tf = btn.getAttribute("data-tf");
        if (!tf) return;
        chartState.activeTimeframe = tf;
        root.querySelectorAll(".gfxc-mt5-active-tf, .gfxc-mt5-wheel-center").forEach((el) => {
          el.textContent = tf;
        });
        closeAllMt5Menus();
        applySelectionInPlace();
      });
    });
  }



  function findChartContainer() {
    const existingHost = document.querySelector('[data-gfxc-chart-host="1"]');
    if (existingHost) return existingHost;

    const allNodes = Array.from(document.querySelectorAll("div, section, article, h1, h2, h3, p"));
    const marker = allNodes.find((el) => {
      if (el.closest('[data-gfxc-news-host="1"]')) return false;
      const txt = (el.textContent || "").trim();
      return (
        el.children.length <= 2 &&
        (/gfxc\s*•\s*genz\s*forex\s*chart/i.test(txt) ||
          /wadah\s*chart\s*kosong/i.test(txt) ||
          /ai\s*chart\s*pattern\s*scanner/i.test(txt))
      );
    });
    if (!marker) return null;

    let candidate = marker;
    while (candidate.parentElement && candidate.parentElement !== document.body) {
      const parent = candidate.parentElement;
      const txt = parent.textContent || "";

      const touchesHeaderOrNav =
        (/gelap/i.test(txt) && /aurora/i.test(txt)) ||
        (/beranda/i.test(txt) && /paket/i.test(txt) && /menu/i.test(txt)) ||
        parent.querySelector("nav") !== null;

      const touchesOtherTabs =
        /akun:\s*anjas|Pergerakan Market|kartu sinyal cepat/i.test(txt) ||
        /kalender ekonomi\s*&\s*news/i.test(txt);

      if (touchesHeaderOrNav || touchesOtherTabs) break;
      candidate = parent;
    }

    return candidate;
  }

  function mountChartWorkspaceSafely() {
    if (isMounting) return;
    isMounting = true;

    try {
      ensureFixedScannerBar();
      const chartPanel = findChartContainer();
      if (!chartPanel) {
        scheduleSyncChartLayout();
        return;
      }

      chartPanel.setAttribute("data-gfxc-chart-host", "1");

      Array.from(chartPanel.children).forEach((child) => {
        if (child.id !== ROOT_ID && child.style.display !== "none") {
          child.style.display = "none";
        }
      });

      if (!chartPanel.querySelector(`#${ROOT_ID}`)) {
        chartPanel.style.paddingTop = "0px";
        chartPanel.style.paddingBottom = "0px";
        chartPanel.style.marginTop = "0px";
        chartPanel.style.marginBottom = "0px";
        chartPanel.style.overflow = "hidden";
        chartPanel.style.boxSizing = "border-box";

        const container = document.createElement("div");
        container.id = ROOT_ID;
        chartPanel.appendChild(container);
        renderChartWorkspace();
      }

      scheduleSyncChartLayout();
    } finally {
      isMounting = false;
    }
  }

  function init() {
    injectStyles();
    mountChartWorkspaceSafely();

    window.addEventListener("resize", scheduleSyncChartLayout, { passive: true });
    window.addEventListener("orientationchange", scheduleSyncChartLayout, { passive: true });
    document.addEventListener(
      "click",
      () => {
        mountChartWorkspaceSafely();
        scheduleSyncChartLayout();
      },
      { passive: true }
    );

    const observer = new MutationObserver(() => {
      if (!document.getElementById(ROOT_ID)) {
        mountChartWorkspaceSafely();
      } else {
        scheduleSyncChartLayout();
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

})();

/* === GFXC_PEPPERSTONE_LIVE_CHART_ENGINE_V1_START === */
(() => {
  "use strict";

  if (window.__GFXC_PEPPERSTONE_MT5_STREAM_V6__) return;
  window.__GFXC_PEPPERSTONE_MT5_STREAM_V6__ = true;

  const SB_URL = "https://hirlvprzhpdypjuzfsta.supabase.co";
  const SB_ANON = "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T";
  const FUNCTION_URL = `${SB_URL}/functions/v1/pepperstone-chart`;
  const ENGINE_STYLE_ID = "gfxc-pepperstone-mt5-916-style";

  const CACHE_TTL_MS = {
      M1: 1500,
      M5: 3000,
      M15: 6000,
      M30: 8000,
      H1: 10000,
      H4: 15000,
      D1: 20000,
    };

  const TF_SECONDS = {
    M1: 60,
    M5: 300,
    M15: 900,
    M30: 1800,
    H1: 3600,
    H4: 14400,
    D1: 86400,
  };

  const candleCache = new Map();
  const inflightRequests = new Map();
  const slotControllers = new Map();

  function injectStyles() {
    let style = document.getElementById(ENGINE_STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = ENGINE_STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = `
      /* === FULL-BLEED 9:16 MT5 / TRADINGVIEW EDGE-TO-EDGE LAYOUT === */
      #view-chart,
      [data-tab-panel="chart"],
      .gfxc-chart-shell,
      .gfxc-chart-section,
      .gfxc-chart-viewport,
      .gfxc-chart-track {
        padding-left: 0 !important;
        padding-right: 0 !important;
        margin-left: 0 !important;
        margin-right: 0 !important;
        max-width: 100vw !important;
        width: 100% !important;
      }

      #view-chart .gfxc-scanner-banner,
      #view-chart .gfxc-chart-top-card,
      [data-tab-panel="chart"] .gfxc-scanner-banner {
        margin-left: 0 !important;
        margin-right: 0 !important;
        border-radius: 0 !important;
        border-left: none !important;
        border-right: none !important;
      }

      #view-chart .gfxc-chart-cat-bar,
      [data-tab-panel="chart"] .gfxc-chart-cat-bar {
        padding-left: 10px !important;
        padding-right: 10px !important;
        margin-bottom: 4px !important;
      }

      .gfxc-chart-slide,
      .gfxc-chart-card {
        padding: 0 !important;
        margin: 0 !important;
        border-radius: 0 !important;
        border-left: none !important;
        border-right: none !important;
        background: #000000 !important;
        box-shadow: none !important;
        width: 100% !important;
        max-width: 100% !important;
      }

      .gfxc-chart-slide > :not(.gfxc-chart-receptacle),
      .gfxc-chart-card > :not(.gfxc-chart-receptacle) {
        padding-left: 12px !important;
        padding-right: 12px !important;
      }

      .gfxc-chart-receptacle.gfxc-ps-mounted {
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        border-radius: 0 !important;
        border-left: none !important;
        border-right: none !important;
        border-top: 1px solid #161b22 !important;
        border-bottom: 1px solid #161b22 !important;
        background: #000000 !important;
        height: clamp(510px, 73dvh, 780px) !important;
        min-height: 510px !important;
        display: flex !important;
        flex-direction: column !important;
        overflow: hidden !important;
        position: relative !important;
      }

      .gfxc-mt5-stage {
        position: relative !important;
        flex: 1 1 auto !important;
        width: 100% !important;
        height: 100% !important;
        background: #000000 !important;
        user-select: none !important;
        -webkit-user-select: none !important;
        touch-action: pan-y !important;
        overflow: hidden !important;
      }

      .gfxc-mt5-canvas {
        position: absolute !important;
        inset: 0 !important;
        display: block !important;
        width: 100% !important;
        height: 100% !important;
        z-index: 1 !important;
        cursor: grab !important;
      }

      .gfxc-mt5-canvas:active {
        cursor: grabbing !important;
      }

      .gfxc-mt5-topleft {
        position: absolute !important;
        top: 8px !important;
        left: 10px !important;
        z-index: 2 !important;
        pointer-events: none !important;
        display: flex !important;
        flex-direction: column !important;
        gap: 2px !important;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
        font-variant-numeric: tabular-nums !important;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.94) !important;
      }

      .gfxc-mt5-title-row {
        display: flex !important;
        align-items: center !important;
        gap: 6px !important;
      }

      .gfxc-mt5-dot {
        width: 6px !important;
        height: 6px !important;
        border-radius: 999px !important;
        background: #00c853 !important;
        box-shadow: 0 0 6px #00c853 !important;
        flex-shrink: 0 !important;
      }

      .gfxc-mt5-dot.is-loading {
        background: #f59e0b !important;
        box-shadow: 0 0 6px #f59e0b !important;
      }

      .gfxc-mt5-dot.is-error {
        background: #ff3b30 !important;
        box-shadow: 0 0 6px #ff3b30 !important;
      }

      .gfxc-mt5-sym {
        font-size: 13px !important;
        font-weight: 700 !important;
        color: #f3f4f6 !important;
        letter-spacing: 0.02em !important;
      }

      .gfxc-mt5-tf {
        font-size: 12px !important;
        font-weight: 600 !important;
        color: #d1d5db !important;
      }

      .gfxc-mt5-stream-badge {
        font-size: 9px !important;
        font-weight: 700 !important;
        letter-spacing: 0.04em !important;
        padding: 1px 5px !important;
        border-radius: 3px !important;
        background: rgba(0, 200, 83, 0.16) !important;
        color: #00e676 !important;
        border: 1px solid rgba(0, 200, 83, 0.35) !important;
      }

      .gfxc-mt5-sub {
        font-size: 10.5px !important;
        color: #8b949e !important;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
        line-height: 1.3 !important;
      }

      .gfxc-mt5-sub b {
        color: #d1d5db !important;
        font-weight: 600 !important;
      }

      .gfxc-mt5-tools {
        position: absolute !important;
        left: 8px !important;
        bottom: 26px !important;
        z-index: 3 !important;
        display: inline-flex !important;
        align-items: center !important;
        gap: 4px !important;
      }

      .gfxc-mt5-tool-btn {
        appearance: none !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        height: 24px !important;
        min-height: 24px !important;
        max-height: 24px !important;
        min-width: 26px !important;
        padding: 0 7px !important;
        margin: 0 !important;
        border: 1px solid rgba(255, 255, 255, 0.14) !important;
        background: rgba(13, 17, 23, 0.78) !important;
        color: #9ca3af !important;
        border-radius: 5px !important;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace !important;
        font-size: 10px !important;
        font-weight: 700 !important;
        line-height: 1 !important;
        cursor: pointer !important;
        backdrop-filter: blur(4px) !important;
        transition: transform 0.12s cubic-bezier(0.22, 1, 0.36, 1), color 0.15s ease, border-color 0.15s ease !important;
      }

      .gfxc-mt5-tool-btn:active {
        transform: scale(0.92) !important;
      }

      .gfxc-mt5-tool-btn.is-active {
        color: #38bdf8 !important;
        border-color: rgba(56, 189, 248, 0.45) !important;
      }

      .gfxc-mt5-jump {
        position: absolute !important;
        right: 72px !important;
        bottom: 26px !important;
        z-index: 3 !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        height: 24px !important;
        min-height: 24px !important;
        padding: 0 9px !important;
        border-radius: 999px !important;
        border: 1px solid rgba(56, 189, 248, 0.42) !important;
        background: rgba(13, 17, 23, 0.88) !important;
        color: #7dd3fc !important;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace !important;
        font-size: 10px !important;
        font-weight: 700 !important;
        opacity: 0 !important;
        transform: translateY(6px) scale(0.95) !important;
        pointer-events: none !important;
        transition: opacity 0.18s cubic-bezier(0.22, 1, 0.36, 1), transform 0.18s cubic-bezier(0.22, 1, 0.36, 1) !important;
      }

      .gfxc-mt5-jump.is-visible {
        opacity: 1 !important;
        transform: translateY(0) scale(1) !important;
        pointer-events: auto !important;
      }

      .gfxc-mt5-overlay {
        position: absolute !important;
        inset: 0 !important;
        z-index: 4 !important;
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 10px !important;
        padding: 20px !important;
        text-align: center !important;
        background: rgba(0, 0, 0, 0.84) !important;
        color: #d1d5db !important;
        font-size: 12px !important;
        transition: opacity 0.2s ease !important;
      }

      .gfxc-mt5-overlay.is-hidden {
        opacity: 0 !important;
        pointer-events: none !important;
      }

      

/* === MT5 1-SLIDE-1-CONTAINER FULL-HEIGHT & NO-BLEED UPGRADE === */
html body.gz-no-top-header #view-chart:not(.hidden),
#view-chart:not(.hidden) {
  overflow: hidden !important;
  padding-bottom: 0 !important;
  box-sizing: border-box !important;
}
#view-chart:not(.hidden) #gfxc-chart-workspace-root {
  width: 100% !important;
  height: var(--gfxc-exact-vh, calc(100dvh - 126px)) !important;
  min-height: var(--gfxc-exact-vh, calc(100dvh - 126px)) !important;
  max-height: var(--gfxc-exact-vh, calc(100dvh - 126px)) !important;
  display: flex !important;
  flex-direction: column !important;
  overflow: hidden !important;
  box-sizing: border-box !important;
}
#view-chart:not(.hidden) .gfxc-chart-cat-bar {
  flex: 0 0 36px !important;
  height: 36px !important;
  min-height: 36px !important;
  display: flex !important;
  align-items: center !important;
  gap: 5px !important;
  padding: 0 8px !important;
  overflow-x: auto !important;
  overflow-y: hidden !important;
  background: #080c14 !important;
  border-bottom: 1px solid rgba(148, 163, 184, 0.14) !important;
}
#view-chart:not(.hidden) .gfxc-chart-cat-bar::-webkit-scrollbar {
  display: none !important;
}
#view-chart:not(.hidden) .gfxc-cat-tab {
  flex: 0 0 auto !important;
  height: 25px !important;
  padding: 0 9px !important;
  font-size: 10.5px !important;
  border-radius: 6px !important;
}
#view-chart:not(.hidden) #gfxc-chart-slides-track,
#view-chart:not(.hidden) .gfxc-chart-slides-track {
  flex: 1 1 0% !important;
  width: 100% !important;
  height: 100% !important;
  min-height: 0 !important;
  max-height: 100% !important;
  display: block !important;
  overflow: hidden !important;
  position: relative !important;
  padding: 0 !important;
  margin: 0 !important;
}
#view-chart:not(.hidden) #gfxc-chart-slides-track > section,
#view-chart:not(.hidden) .gfxc-chart-slide {
  display: none !important;
  width: 100% !important;
  height: 100% !important;
  min-height: 0 !important;
  max-height: 100% !important;
  padding: 0 !important;
  margin: 0 !important;
  overflow: hidden !important;
  position: relative !important;
}
#view-chart:not(.hidden) #gfxc-chart-slides-track > section.is-active,
#view-chart:not(.hidden) .gfxc-chart-slide.is-active {
  display: flex !important;
  flex-direction: column !important;
}
.gfxc-mt5-topbar {
  flex: 0 0 36px !important;
  height: 36px !important;
  min-height: 36px !important;
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 6px !important;
  padding: 0 8px !important;
  background: #0b101b !important;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16) !important;
  z-index: 25 !important;
}
.gfxc-mt5-left-group,
.gfxc-mt5-right-group {
  display: flex !important;
  align-items: center !important;
  gap: 5px !important;
  min-width: 0 !important;
}
.gfxc-mt5-nav-arrow {
  width: 24px !important;
  height: 26px !important;
  border-radius: 6px !important;
  border: 1px solid rgba(148, 163, 184, 0.22) !important;
  background: rgba(15, 23, 42, 0.9) !important;
  color: #cbd5e1 !important;
  font-size: 11px !important;
  font-weight: 800 !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  cursor: pointer !important;
  padding: 0 !important;
}
.gfxc-mt5-slide-pill {
  font-size: 10px !important;
  font-weight: 800 !important;
  color: #38bdf8 !important;
  background: rgba(56, 189, 248, 0.12) !important;
  border: 1px solid rgba(56, 189, 248, 0.3) !important;
  padding: 3px 6px !important;
  border-radius: 5px !important;
  white-space: nowrap !important;
}
.gfxc-mt5-picker-btn {
  display: inline-flex !important;
  align-items: center !important;
  gap: 4px !important;
  height: 26px !important;
  padding: 0 8px !important;
  border-radius: 6px !important;
  border: 1px solid rgba(148, 163, 184, 0.28) !important;
  background: rgba(15, 23, 42, 0.95) !important;
  color: #f8fafc !important;
  font-size: 11px !important;
  font-weight: 800 !important;
  cursor: pointer !important;
  white-space: nowrap !important;
}
.gfxc-mt5-picker-btn.is-on {
  border-color: #38bdf8 !important;
  background: rgba(14, 165, 233, 0.22) !important;
  color: #7dd3fc !important;
}
.gfxc-mt5-dollar-icon {
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  width: 14px !important;
  height: 14px !important;
  border-radius: 3px !important;
  background: rgba(16, 185, 129, 0.2) !important;
  color: #34d399 !important;
  font-size: 10px !important;
  font-weight: 900 !important;
}
.gfxc-mt5-tf-trigger {
  border-color: rgba(56, 189, 248, 0.42) !important;
  color: #7dd3fc !important;
}
#view-chart:not(.hidden) .gfxc-chart-receptacle {
  flex: 1 1 0% !important;
  width: 100% !important;
  height: 100% !important;
  min-height: 0 !important;
  max-height: 100% !important;
  border-radius: 0 !important;
  border: none !important;
  margin: 0 !important;
  padding: 0 !important;
  overflow: hidden !important;
}
#view-chart:not(.hidden) .gfxc-mt5-stage {
  width: 100% !important;
  height: 100% !important;
  min-height: 0 !important;
  max-height: 100% !important;
}
#view-chart:not(.hidden) .gfxc-mt5-tools {
  display: none !important;
}
.gfxc-mt5-popover {
  position: absolute !important;
  z-index: 60 !important;
  background: rgba(11, 16, 28, 0.96) !important;
  border: 1px solid rgba(56, 189, 248, 0.38) !important;
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.78) !important;
  backdrop-filter: blur(10px) !important;
  display: none !important;
}
.gfxc-mt5-popover.is-open {
  display: block !important;
}
.gfxc-mt5-pair-popover {
  top: 40px !important;
  left: 8px !important;
  width: 188px !important;
  max-height: 64% !important;
  overflow-y: auto !important;
  border-radius: 10px !important;
  padding: 6px !important;
}
.gfxc-mt5-pop-header {
  font-size: 9.5px !important;
  font-weight: 800 !important;
  color: #94a3b8 !important;
  text-transform: uppercase !important;
  letter-spacing: 0.4px !important;
  padding: 3px 7px 5px !important;
  border-bottom: 1px solid rgba(148, 163, 184, 0.14) !important;
  margin-bottom: 4px !important;
}
.gfxc-mt5-pair-list {
  display: flex !important;
  flex-direction: column !important;
  gap: 2px !important;
}
.gfxc-mt5-pair-list .gfxc-sym-pill {
  width: 100% !important;
  display: flex !important;
  align-items: center !important;
  justify-content: space-between !important;
  padding: 7px 9px !important;
  border-radius: 6px !important;
  border: 1px solid transparent !important;
  background: rgba(15, 23, 42, 0.6) !important;
  color: #38bdf8 !important;
  font-size: 11.5px !important;
  font-weight: 800 !important;
  text-align: left !important;
}
.gfxc-mt5-pair-list .gfxc-sym-pill.active {
  background: rgba(16, 185, 129, 0.18) !important;
  border-color: rgba(16, 185, 129, 0.5) !important;
  color: #6ee7b7 !important;
}
.gfxc-mt5-tf-popover {
  top: var(--wheel-y, 50%) !important;
  left: var(--wheel-x, 50%) !important;
  right: auto !important;
  transform: translate(-50%, -50%) !important;
  width: 226px !important;
  height: 226px !important;
  border-radius: 50% !important;
  padding: 0 !important;
  background: radial-gradient(circle, rgba(10, 15, 26, 0.96) 27%, rgba(24, 34, 52, 0.95) 28%, rgba(12, 18, 30, 0.97) 73%) !important;
  border: 2px solid rgba(56, 189, 248, 0.45) !important;
  animation: gfxcWheelPop 0.14s cubic-bezier(0.22, 1, 0.36, 1) !important;
}
@keyframes gfxcWheelPop {
  from { opacity: 0; transform: translate(-50%, -50%) scale(0.84); }
  to   { opacity: 1; transform: translate(-50%, -50%) scale(1); }
}
.gfxc-mt5-wheel-grid {
  position: relative !important;
  width: 100% !important;
  height: 100% !important;
  margin: 0 !important;
}
.gfxc-mt5-wheel-center {
  position: absolute !important;
  top: 50% !important;
  left: 50% !important;
  transform: translate(-50%, -50%) !important;
  width: 58px !important;
  height: 58px !important;
  border-radius: 50% !important;
  background: #070b14 !important;
  border: 1.5px solid rgba(56, 189, 248, 0.5) !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  font-size: 12px !important;
  font-weight: 900 !important;
  color: #38bdf8 !important;
  pointer-events: none !important;
}
.gfxc-mt5-wheel-grid .gfxc-tf-pill {
  position: absolute !important;
  width: 44px !important;
  height: 44px !important;
  border-radius: 50% !important;
  border: 1px solid rgba(148, 163, 184, 0.3) !important;
  background: rgba(15, 23, 42, 0.96) !important;
  color: #f8fafc !important;
  font-size: 11px !important;
  font-weight: 800 !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  transform: translate(-50%, -50%) !important;
  padding: 0 !important;
}
.gfxc-mt5-wheel-grid .gfxc-tf-pill.active {
  background: linear-gradient(135deg, #0ea5e9, #0284c7) !important;
  border-color: #7dd3fc !important;
  color: #ffffff !important;
  box-shadow: 0 0 14px rgba(14, 165, 233, 0.65) !important;
}
.gfxc-mt5-wheel-grid .gfxc-tf-pill[data-tf="M1"]  { top: 16%; left: 50%; }
.gfxc-mt5-wheel-grid .gfxc-tf-pill[data-tf="M5"]  { top: 29%; left: 80%; }
.gfxc-mt5-wheel-grid .gfxc-tf-pill[data-tf="M15"] { top: 61%; left: 83%; }
.gfxc-mt5-wheel-grid .gfxc-tf-pill[data-tf="M30"] { top: 84%; left: 65%; }
.gfxc-mt5-wheel-grid .gfxc-tf-pill[data-tf="H1"]  { top: 84%; left: 35%; }
.gfxc-mt5-wheel-grid .gfxc-tf-pill[data-tf="H4"]  { top: 61%; left: 17%; }
.gfxc-mt5-wheel-grid .gfxc-tf-pill[data-tf="D1"]  { top: 29%; left: 20%; }



      
/* === CLEAN MT5 DESIGN: NO OHLC, NO EXTRA BAR, FLUSH TO SLIDE 1-11 === */
html body.gz-no-top-header #view-chart:not(.hidden),
#view-chart:not(.hidden) {
  overflow: hidden !important;
  padding: 0 !important;
  margin: 0 !important;
}
#view-chart:not(.hidden) #gfxc-chart-workspace-root {
  width: 100% !important;
  height: var(--gfxc-exact-vh, calc(100dvh - 144px)) !important;
  min-height: var(--gfxc-exact-vh, calc(100dvh - 144px)) !important;
  max-height: var(--gfxc-exact-vh, calc(100dvh - 144px)) !important;
  display: flex !important;
  flex-direction: column !important;
  gap: 0 !important;
  padding: 0 !important;
  margin: 0 !important;
  overflow: hidden !important;
}
#view-chart:not(.hidden) .gfxc-chart-cat-bar {
  flex: 0 0 42px !important;
  height: 42px !important;
  min-height: 42px !important;
  margin: 0 !important;
  padding: 5px 8px !important;
  display: flex !important;
  align-items: center !important;
  gap: 6px !important;
  background: #070b13 !important;
  border-bottom: 1px solid rgba(148, 163, 184, 0.14) !important;
}
#view-chart:not(.hidden) #gfxc-chart-slides-track,
#view-chart:not(.hidden) .gfxc-chart-slides-track,
#view-chart:not(.hidden) .gfxc-chart-slide,
#view-chart:not(.hidden) .gfxc-chart-receptacle,
#view-chart:not(.hidden) .gfxc-mt5-stage {
  margin: 0 !important;
  padding: 0 !important;
  border-top: none !important;
  border-radius: 0 !important;
}
#view-chart:not(.hidden) #gfxc-chart-slides-track,
#view-chart:not(.hidden) .gfxc-chart-slides-track {
  flex: 1 1 0% !important;
  height: 100% !important;
  min-height: 0 !important;
  display: block !important;
  overflow: hidden !important;
}
#view-chart:not(.hidden) .gfxc-chart-slide {
  display: none !important;
  width: 100% !important;
  height: 100% !important;
  min-height: 0 !important;
}
#view-chart:not(.hidden) .gfxc-chart-slide.is-active {
  display: flex !important;
  flex-direction: column !important;
}
.gfxc-mt5-topbar,
.gfxc-mt5-tools,
[data-role="sub"],
.gfxc-mt5-sub,
[data-role="dot"],
.gfxc-mt5-dot,
[data-role="stream-badge"],
.gfxc-mt5-stream-badge {
  display: none !important;
  height: 0 !important;
  min-height: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  overflow: hidden !important;
}
#view-chart:not(.hidden) .gfxc-mt5-topleft {
  top: 12px !important;
  left: 14px !important;
  gap: 0 !important;
  pointer-events: auto !important;
  z-index: 25 !important;
}
#view-chart:not(.hidden) .gfxc-mt5-title-row {
  display: flex !important;
  align-items: baseline !important;
  gap: 6px !important;
}
#view-chart:not(.hidden) [data-role="sym"],
#view-chart:not(.hidden) .gfxc-mt5-sym {
  font-size: 14px !important;
  font-weight: 800 !important;
  color: #f8fafc !important;
  letter-spacing: 0.2px !important;
  cursor: pointer !important;
}
#view-chart:not(.hidden) [data-role="tf"],
#view-chart:not(.hidden) .gfxc-mt5-tf {
  font-size: 12px !important;
  font-weight: 600 !important;
  color: #94a3b8 !important;
  background: transparent !important;
  border: none !important;
  padding: 0 !important;
  cursor: pointer !important;
}
.gfxc-mt5-pair-popover {
  top: 36px !important;
  left: 12px !important;
}

      .gfxc-mt5-retry {
        height: 30px !important;
        min-height: 30px !important;
        padding: 0 14px !important;
        border-radius: 6px !important;
        border: 1px solid rgba(0, 200, 83, 0.5) !important;
        background: rgba(0, 200, 83, 0.16) !important;
        color: #69f0ae !important;
        font-size: 11px !important;
        font-weight: 700 !important;
        cursor: pointer !important;
      }
    `;
  }

  function formatPrice(val, digits) {
    if (!Number.isFinite(val)) return "-";
    const d = Number.isFinite(digits) ? Math.min(Math.max(digits, 0), 8) : 2;
    return val.toFixed(d);
  }

  function formatMt5Time(unixSec, timeframe) {
    const dt = new Date(unixSec * 1000);
    const pad = (n) => String(n).padStart(2, "0");
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const day = dt.getDate();
    const mon = months[dt.getMonth()] || "Jan";
    const hr = pad(dt.getHours());
    const min = pad(dt.getMinutes());
    if (timeframe === "D1") return `${day} ${mon}`;
    return `${day} ${mon} ${hr}:${min}`;
  }

  function formatBarCountdown(timeframe) {
    const tfSec = TF_SECONDS[timeframe] || 3600;
    const nowSec = Math.floor(Date.now() / 1000);
    const rem = Math.max(0, tfSec - (nowSec % tfSec));
    const pad = (n) => String(n).padStart(2, "0");
    const hrs = Math.floor(rem / 3600);
    const mins = Math.floor((rem % 3600) / 60);
    const secs = rem % 60;
    if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
    return `${pad(mins)}:${pad(secs)}`;
  }

  function computeEMA(candles, period) {
    const out = new Array(candles.length).fill(null);
    if (candles.length < period) return out;
    const k = 2 / (period + 1);
    let sum = 0;
    for (let i = 0; i < period; i++) sum += candles[i].close;
    let ema = sum / period;
    out[period - 1] = ema;
    for (let i = period; i < candles.length; i++) {
      ema = candles[i].close * k + ema * (1 - k);
      out[i] = ema;
    }
    return out;
  }

  async function fetchPepperstoneCandles(symbol, timeframe, count = 200, forceRefresh = false) {
    const cleanSym = String(symbol || "BTC/USD").trim();
    const cleanTf = String(timeframe || "H1").trim().toUpperCase();
    const cacheKey = `${cleanSym}__${cleanTf}`;
    const ttl = CACHE_TTL_MS[cleanTf] || 8000;

    const cached = candleCache.get(cacheKey);
    if (!forceRefresh && cached && Date.now() - cached.fetchedAt < ttl) {
      return cached.data;
    }

    if (inflightRequests.has(cacheKey)) {
      return await inflightRequests.get(cacheKey);
    }

    const reqPromise = (async () => {
      const url = `${FUNCTION_URL}?symbol=${encodeURIComponent(cleanSym)}&timeframe=${encodeURIComponent(cleanTf)}&count=${count}`;
      const res = await fetchWithTimeout(url, {
        method: "GET",
        headers: {
          apikey: SB_ANON,
          "Content-Type": "application/json",
        },
      }, 10000);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok || !Array.isArray(json.candles)) {
        throw new Error(json.message || `Gagal memuat data ${cleanSym} (${res.status})`);
      }
      candleCache.set(cacheKey, { fetchedAt: Date.now(), data: json });
      return json;
    })();

    inflightRequests.set(cacheKey, reqPromise);
    try {
      return await reqPromise;
    } finally {
      inflightRequests.delete(cacheKey);
    }
  }

/* === GFXC_WEEKEND_MARKET_GUARD === */
const GFXC_ALWAYS_OPEN_CATS = new Set(["crypto", "alt-meme"]);

function getSlotCategoryId(slotEl) {
  if (!slotEl) return "";
  if (slotEl.dataset && slotEl.dataset.category) return slotEl.dataset.category;
  const host = slotEl.closest ? slotEl.closest("[data-category]") : null;
  return host ? (host.getAttribute("data-category") || "") : "";
}

function isWeekendClosedAt(tsMs) {
  const t = Number(tsMs);
  if (!Number.isFinite(t)) return false;
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(t));
    const wd = (parts.find((x) => x.type === "weekday") || {}).value || "";
    const hr = parseInt((parts.find((x) => x.type === "hour") || {}).value || "0", 10) % 24;
    if (wd === "Fri" && hr >= 17) return true;
    if (wd === "Sat") return true;
    if (wd === "Sun" && hr < 17) return true;
    return false;
  } catch (_) {
    const d = new Date(t);
    const utcDay = d.getUTCDay();
    const utcHour = d.getUTCHours();
    if (utcDay === 5 && utcHour >= 22) return true;
    if (utcDay === 6) return true;
    if (utcDay === 0 && utcHour < 22) return true;
    return false;
  }
}

function isMarketClosedForCategory(catId, symbol, tsMs = Date.now()) {
  const normCat = String(catId || "").trim().toLowerCase();
  if (GFXC_ALWAYS_OPEN_CATS.has(normCat)) return false;
  if (!normCat && /^(BTC|ETH|SOL|BNB|XRP|DOGE|ADA|AVAX|DOT|SHIB|PEPE|LTC|LINK|UNI|SUI|TON)/i.test(String(symbol || "").trim())) {
    return false;
  }
  return isWeekendClosedAt(tsMs);
}

function updateGlobalScannerStatus(isLive, symbol, timeframe, categoryId = "") {
  const activeSlide = document.querySelector(".gfxc-chart-slide.is-active");
  const resolvedCat = categoryId || (activeSlide ? (activeSlide.getAttribute("data-category") || "") : "");
  const marketClosed = isMarketClosedForCategory(resolvedCat, symbol);
  try {
    const _psPayload = {
      status: marketClosed ? "closed" : (isLive ? "live" : "offline"),
      symbol: symbol || "",
      timeframe: timeframe || "",
      categoryId: resolvedCat || "",
      source: "chart",
      ts: Date.now()
    };
    window.__GFXC_FEED_STATUS__ = _psPayload;
    window.dispatchEvent(new CustomEvent("gfxc:pepperstone-status", { detail: _psPayload }));
  } catch (_) {}
  const pills = document.querySelectorAll(".gfxc-scanner-pill");
  pills.forEach((pill) => {
    if (marketClosed) {
      pill.textContent = "PEPPERSTONE • TUTUP";
      pill.style.borderColor = "rgba(248, 113, 113, 0.55)";
      pill.style.color = "#f87171";
    } else if (isLive) {
      pill.textContent = "PEPPERSTONE • LIVE";
      pill.style.borderColor = "rgba(0, 200, 83, 0.55)";
      pill.style.color = "#00c853";
    }
  });
  if (symbol && timeframe) {
    const activeTags = document.querySelectorAll(".gfxc-chart-slide.is-active .gfxc-receptacle-tag");
    activeTags.forEach((t) => {
      t.textContent = `PEPPERSTONE • ${symbol} • ${timeframe}`;
    });
  }
}
/* === /GFXC_WEEKEND_MARKET_GUARD === */

  function createSlotController(slotEl) {
    const state = {
      symbol: slotEl.getAttribute("data-symbol") || "BTC/USD",
      timeframe: (slotEl.getAttribute("data-timeframe") || "H1").toUpperCase(),
      visibleCount: 52,
      targetVisibleCount: 34,
      viewOffset: 0,
      targetViewOffset: 0,
      panVelocity: 0,
      lockedMinP: null,
      lockedMaxP: null,
      manualPriceScale: false,
      isDraggingAxis: false,
      animMinP: null,
      animMaxP: null,
      animLastClose: null,
      targetLastClose: null,
      liveAsk: null,
      lastBrokerTs: 0,
      lastTickDir: 0,
      tickFlashUntil: 0,
      prevFrameMs: 0,
      showEma: false,
      scrubActive: false,
      scrubX: -1,
      scrubY: -1,
      payload: null,
      ema20: [],
      ema50: [],
      isVisible: false,
      syncTimer: null,
      rafId: null,
      activeAbort: null,
      standbyAbort: null,
      handoverTimer: null,
      reconnectTimer: null,
      streamGen: 0,
    };

    const STAGE_HTML = `
      <div class="gfxc-mt5-stage">
        <canvas class="gfxc-mt5-canvas"></canvas>
        <div class="gfxc-mt5-topleft">
          <div class="gfxc-mt5-title-row">
            <span class="gfxc-mt5-dot is-loading" data-role="dot"></span>
            <span class="gfxc-mt5-sym" data-role="sym">${state.symbol}</span>
            <span class="gfxc-mt5-tf" data-role="tf">${state.timeframe}</span>
            <span class="gfxc-mt5-stream-badge" data-role="stream-badge">TICK LIVE</span>
          </div>
          <div class="gfxc-mt5-market-closed" data-role="market-closed" style="display:none;margin-top:2px;font-size:11px;font-weight:600;line-height:1.15;color:rgba(226,232,240,0.9);letter-spacing:0.01em;pointer-events:auto;cursor:pointer;">Pasar ditutup</div>
          <div class="gfxc-mt5-sub" data-role="sub">Pepperstone Live • Memuat data...</div>
        </div>
        <div class="gfxc-mt5-tools">
          <button type="button" class="gfxc-mt5-tool-btn" data-act="ema">EMA</button>
          <button type="button" class="gfxc-mt5-tool-btn" data-act="zoom-in">+</button>
          <button type="button" class="gfxc-mt5-tool-btn" data-act="zoom-out">−</button>
          <button type="button" class="gfxc-mt5-tool-btn" data-act="refresh">↻</button>
        </div>
        <button type="button" class="gfxc-mt5-jump" data-act="jump-live">»</button>
        <div class="gfxc-mt5-overlay" data-role="overlay">
          <div data-role="overlay-msg">Menghubungkan ${state.symbol} (${state.timeframe})...</div>
          <button type="button" class="gfxc-mt5-retry" data-act="retry" style="display:none;">Muat Ulang</button>
        </div>
      </div>
    `;

    slotEl.classList.add("gfxc-ps-mounted");
    slotEl.innerHTML = STAGE_HTML;

    const dotEl = slotEl.querySelector('[data-role="dot"]');
    const symEl = slotEl.querySelector('[data-role="sym"]');
    const tfEl = slotEl.querySelector('[data-role="tf"]');
    const streamBadgeEl = slotEl.querySelector('[data-role="stream-badge"]');
    const subEl = slotEl.querySelector('[data-role="sub"]');
    const closedEl = slotEl.querySelector('[data-role="market-closed"]');
    const slotCatId = getSlotCategoryId(slotEl);
    const jumpLiveBtn = slotEl.querySelector('[data-act="jump-live"]');
    const overlayEl = slotEl.querySelector('[data-role="overlay"]');
    const overlayMsgEl = slotEl.querySelector('[data-role="overlay-msg"]');
    const retryBtnEl = slotEl.querySelector('[data-act="retry"]');
    const stageEl = slotEl.querySelector(".gfxc-mt5-stage");
    const canvas = slotEl.querySelector("canvas");
    const ctx = canvas.getContext("2d");

    // Proteksi agar skrip simulasi lama tidak bisa menimpa wadah chart Pepperstone
    const domGuard = new MutationObserver(() => {
      if (!slotEl.contains(stageEl)) {
        slotEl.innerHTML = "";
        slotEl.appendChild(stageEl);
      }
    });
    domGuard.observe(slotEl, { childList: true });

    let lastSubKey = "";
    function updateTopLeftOhlc(candle, digits, brokerSymbol) { if (typeof subEl !== "undefined" && subEl) { subEl.textContent = ""; subEl.style.display = "none"; } return;
      if (!candle) return;
      const key = `${candle.time}_${candle.open}_${candle.high}_${candle.low}_${candle.close}_${brokerSymbol || ""}`;
      if (key === lastSubKey) return;
      lastSubKey = key;

      const isUp = candle.close >= candle.open;
      const col = isUp ? "#089981" : "#f23645";
      const label = brokerSymbol && brokerSymbol !== state.symbol ? `${brokerSymbol} • ` : "";
      subEl.innerHTML = `${escapeHtml(label)}O:<b>${formatPrice(candle.open, digits)}</b> H:<b>${formatPrice(candle.high, digits)}</b> L:<b>${formatPrice(candle.low, digits)}</b> C:<b style="color:${col}">${formatPrice(candle.close, digits)}</b>`;
    }

    function applyLiveTick(bidPrice, tickTsMs, askPrice = null) {
      if (!state.payload || !Array.isArray(state.payload.candles) || state.payload.candles.length === 0) return;
      if (!Number.isFinite(bidPrice) || bidPrice <= 0) return;

      const validTs = Number.isFinite(tickTsMs) && tickTsMs > 0 ? tickTsMs : Date.now();
      if (isMarketClosedForCategory(slotCatId, state.symbol, validTs) || isMarketClosedForCategory(slotCatId, state.symbol, Date.now())) return;
      if (state.lastBrokerTs > 0 && validTs < state.lastBrokerTs - 1500) {
        return;
      }
      if (validTs > state.lastBrokerTs) {
        state.lastBrokerTs = validTs;
      }

      if (Number.isFinite(askPrice) && askPrice > 0) {
        state.liveAsk = askPrice;
      }

      const candles = state.payload.candles;
      const tfSec = TF_SECONDS[state.timeframe] || 3600;
      const tsSec = Math.floor(validTs / 1000);
      const bucketSec = Math.floor(tsSec / tfSec) * tfSec;

      const lastBar = candles[candles.length - 1];
      const prevPrice = state.targetLastClose !== null ? state.targetLastClose : lastBar.close;

      if (bidPrice > prevPrice) {
        state.lastTickDir = 1;
        state.tickFlashUntil = performance.now() + 300;
      } else if (bidPrice < prevPrice) {
        state.lastTickDir = -1;
        state.tickFlashUntil = performance.now() + 300;
      }

      if (bucketSec > lastBar.time) {
        candles.push({
          time: bucketSec,
          open: bidPrice,
          high: bidPrice,
          low: bidPrice,
          close: bidPrice,
          volume: 1,
        });
        if (candles.length > 260) candles.shift();
      } else {
        lastBar.close = bidPrice;
        if (bidPrice > lastBar.high) lastBar.high = bidPrice;
        if (bidPrice < lastBar.low) lastBar.low = bidPrice;
        lastBar.volume = (lastBar.volume || 0) + 1;
      }

      state.targetLastClose = bidPrice;
      state.payload.lastPrice = bidPrice;
      if (state.showEma) {
        state.ema20 = computeEMA(candles, 20);
        state.ema50 = computeEMA(candles, 50);
      }
    }

    function stopAllStreams() {
      state.streamGen += 1;
      if (state.handoverTimer) {
        clearTimeout(state.handoverTimer);
        state.handoverTimer = null;
      }
      if (state.reconnectTimer) {
        clearTimeout(state.reconnectTimer);
        state.reconnectTimer = null;
      }
      if (state.activeAbort) {
        try { state.activeAbort.abort(); } catch (_) {}
        state.activeAbort = null;
      }
      if (state.standbyAbort) {
        try { state.standbyAbort.abort(); } catch (_) {}
        state.standbyAbort = null;
      }
    }

    function openStreamConnection(isStandby = false) {
      if (!state.isVisible) return;
      const gen = state.streamGen;
      const targetSym = state.symbol;
      const abortCtrl = new AbortController();

      if (isStandby) {
        if (state.standbyAbort) {
          try { state.standbyAbort.abort(); } catch (_) {}
        }
        state.standbyAbort = abortCtrl;
      } else {
        if (state.activeAbort) {
          try { state.activeAbort.abort(); } catch (_) {}
        }
        state.activeAbort = abortCtrl;
        if (state.handoverTimer) clearTimeout(state.handoverTimer);
        state.handoverTimer = setTimeout(() => {
          if (gen === state.streamGen && state.isVisible) {
            openStreamConnection(true);
          }
        }, 112000);
      }

      let promoted = !isStandby;

      (async () => {
        try {
          const streamUrl = `${FUNCTION_URL}?action=stream&symbol=${encodeURIComponent(targetSym)}`;
          const res = await fetch(streamUrl, {
            method: "GET",
            headers: {
              apikey: SB_ANON,
              Authorization: `Bearer ${SB_ANON}`,
              Accept: "text/event-stream",
            },
            signal: abortCtrl.signal,
          });

          if (!res.ok || !res.body) {
            throw new Error("Stream failed");
          }

          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";

          while (gen === state.streamGen && state.isVisible) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            const lines = buffer.split("\n");
            buffer = lines.pop() || "";

            for (const rawLine of lines) {
              const line = rawLine.trim();
              if (!line.startsWith("data:")) continue;
              const jsonStr = line.slice(5).trim();
              if (!jsonStr) continue;
              try {
                const evt = JSON.parse(jsonStr);
                if (evt.ok && evt.type === "tick" && typeof evt.bid === "number") {
                  if (!promoted) {
                    promoted = true;
                    const oldActive = state.activeAbort;
                    state.activeAbort = abortCtrl;
                    state.standbyAbort = null;
                    if (oldActive && oldActive !== abortCtrl) {
                      try { oldActive.abort(); } catch (_) {}
                    }
                    if (state.handoverTimer) clearTimeout(state.handoverTimer);
                    state.handoverTimer = setTimeout(() => {
                      if (gen === state.streamGen && state.isVisible) {
                        openStreamConnection(true);
                      }
                    }, 112000);
                  }
                  dotEl.className = "gfxc-mt5-dot";
                  streamBadgeEl.textContent = "TICK LIVE";
                  applyLiveTick(evt.bid, evt.ts, typeof evt.ask === "number" ? evt.ask : null);
                }
              } catch (_) {}
            }
          }

          if (gen === state.streamGen && state.isVisible && state.activeAbort === abortCtrl) {
            state.reconnectTimer = setTimeout(() => {
              if (gen === state.streamGen && state.isVisible) openStreamConnection(false);
            }, 80);
          }
        } catch (err) {
          if (err && err.name === "AbortError") return;
          if (gen === state.streamGen && state.isVisible && (!isStandby || state.activeAbort === abortCtrl)) {
            state.reconnectTimer = setTimeout(() => {
              if (gen === state.streamGen && state.isVisible) openStreamConnection(false);
            }, 600);
          }
        }
      })();
    }

    function startTickStream() {
      stopAllStreams();
      openStreamConnection(false);
    }

    function clampViewport() {
      const total = state.payload?.candles?.length || 60;
      state.targetVisibleCount = Math.min(Math.max(state.targetVisibleCount, 18), Math.min(200, Math.max(total, 24)));
      const maxOffset = Math.max(0, total - Math.floor(state.targetVisibleCount * 0.5));
      state.targetViewOffset = Math.min(Math.max(state.targetViewOffset, 0), maxOffset);
    }

    function renderFrame(nowMs) {
      state.rafId = requestAnimationFrame(renderFrame);
      if (!state.isVisible || !state.payload || !Array.isArray(state.payload.candles) || state.payload.candles.length === 0) {
        state.prevFrameMs = nowMs;
        return;
      }

      const dt = state.prevFrameMs > 0 ? Math.min(Math.max((nowMs - state.prevFrameMs) / 1000, 0.004), 0.05) : 0.0167;
      state.prevFrameMs = nowMs;

      // Pelacakan 1:1 sub-detik identik dengan TradingView & MT5 (< 20ms time constant)
      const tickAlpha = 1 - Math.exp(-dt * 58);
      const viewAlpha = 1 - Math.exp(-dt * 18);

      const isUserAdjustingView =
        Math.abs(state.panVelocity) > 0.002 ||
        Math.abs(state.targetVisibleCount - state.visibleCount) > 0.05 ||
        Math.abs(state.targetViewOffset - state.viewOffset) > 0.05;

      if (Math.abs(state.panVelocity) > 0.002) {
        state.targetViewOffset += state.panVelocity * (dt * 60);
        state.panVelocity *= Math.pow(0.91, dt * 60);
        clampViewport();
      } else {
        state.panVelocity = 0;
      }

      state.visibleCount += (state.targetVisibleCount - state.visibleCount) * viewAlpha;
      state.viewOffset += (state.targetViewOffset - state.viewOffset) * viewAlpha;

      if (Math.abs(state.targetVisibleCount - state.visibleCount) < 0.01) state.visibleCount = state.targetVisibleCount;
      if (Math.abs(state.targetViewOffset - state.viewOffset) < 0.01) state.viewOffset = state.targetViewOffset;

      jumpLiveBtn.classList.toggle("is-visible", state.viewOffset > 2.2);

      const dpr = Math.min(Math.min(window.devicePixelRatio || 1, 2), 2);
      const rect = stageEl.getBoundingClientRect();
      const width = Math.max(Math.floor(rect.width), 280);
      const height = Math.max(Math.floor(rect.height), 480);

      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      const allCandles = state.payload.candles;
      const totalLen = allCandles.length;
      const digits = Number.isFinite(state.payload.digits) ? state.payload.digits : 2;

      const rawLast = allCandles[totalLen - 1];
      if (state.targetLastClose === null) state.targetLastClose = rawLast.close;
      if (state.animLastClose === null) state.animLastClose = rawLast.close;
      state.animLastClose += (state.targetLastClose - state.animLastClose) * tickAlpha;
      if (Math.abs(state.targetLastClose - state.animLastClose) < Math.pow(10, -(digits + 2))) {
        state.animLastClose = state.targetLastClose;
      }

      const padTop = 44;
      const padBottom = 22;
      const padLeft = 4;
      const padRight = 64;
      const plotW = Math.max(width - padLeft - padRight, 100);
      const plotH = Math.max(height - padTop - padBottom, 200);

      const visCount = state.visibleCount;
      const shiftCandles = visCount * 0.14;
      const stepX = plotW / visCount;
      const rightEdgeIndex = totalLen - 1 + shiftCandles - state.viewOffset;
      const leftEdgeIndex = rightEdgeIndex - visCount + 1;

      const firstVisIdx = Math.max(0, Math.floor(leftEdgeIndex) - 1);
      const lastVisIdx = Math.min(totalLen - 1, Math.ceil(rightEdgeIndex) + 1);

      let rawMinP = Infinity;
      let rawMaxP = -Infinity;

      for (let i = firstVisIdx; i <= lastVisIdx; i++) {
        const c = allCandles[i];
        const isLiveBar = i === totalLen - 1;
        const cClose = isLiveBar ? state.animLastClose : c.close;
        const cHigh = isLiveBar ? Math.max(c.high, cClose) : c.high;
        const cLow = isLiveBar ? Math.min(c.low, cClose) : c.low;

        if (cLow < rawMinP) rawMinP = cLow;
        if (cHigh > rawMaxP) rawMaxP = cHigh;

        if (state.showEma) {
          const e20 = state.ema20[i];
          const e50 = state.ema50[i];
          if (e20 !== null && e20 < rawMinP) rawMinP = e20;
          if (e20 !== null && e20 > rawMaxP) rawMaxP = e20;
          if (e50 !== null && e50 < rawMinP) rawMinP = e50;
          if (e50 !== null && e50 > rawMaxP) rawMaxP = e50;
        }
      }

      if (!Number.isFinite(rawMinP) || !Number.isFinite(rawMaxP)) return;

      const rawRange = Math.max(rawMaxP - rawMinP, Math.pow(10, -digits) * 4);
      const paddedMinP = rawMinP - rawRange * 0.12;
      const paddedMaxP = rawMaxP + rawRange * 0.12;

      // Kunci sumbu Y saat tick normal (identik MT5 & TradingView agar layar tidak memantul)
      if (state.lockedMinP === null || state.lockedMaxP === null) {
        state.lockedMinP = paddedMinP;
        state.lockedMaxP = paddedMaxP;
        state.animMinP = paddedMinP;
        state.animMaxP = paddedMaxP;
      } else {
        const curLockSpan = Math.max(state.lockedMaxP - state.lockedMinP, 1e-9);
        const brokeEdges =
          rawMinP < state.lockedMinP + curLockSpan * 0.04 ||
          rawMaxP > state.lockedMaxP - curLockSpan * 0.04;
        const overZoomedOut = rawRange < curLockSpan * 0.42;

        if (!state.manualPriceScale && (isUserAdjustingView || brokeEdges || overZoomedOut)) {
          state.lockedMinP = paddedMinP;
          state.lockedMaxP = paddedMaxP;
        }
        state.animMinP += (state.lockedMinP - state.animMinP) * viewAlpha;
        state.animMaxP += (state.lockedMaxP - state.animMaxP) * viewAlpha;
      }

      const minP = state.animMinP;
      const maxP = state.animMaxP;
      const totalRange = Math.max(maxP - minP, 1e-9);
      const priceToY = (p) => padTop + ((maxP - p) / totalRange) * plotH;
      const indexToX = (idx) => padLeft + (idx - leftEdgeIndex + 0.5) * stepX;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = "#181d24";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft + plotW, 0);
      ctx.lineTo(padLeft + plotW, height - padBottom);
      ctx.moveTo(0, height - padBottom);
      ctx.lineTo(width, height - padBottom);
      ctx.stroke();

      ctx.font = "10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const gridSteps = 14;
      for (let g = 0; g <= gridSteps; g++) {
        const ratio = g / gridSteps;
        const y = padTop + ratio * plotH;
        const pVal = maxP - ratio * totalRange;

        ctx.strokeStyle = "rgba(255, 255, 255, 0.035)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();

        ctx.fillStyle = "#d1d5db";
        ctx.fillText(formatPrice(pVal, digits), padLeft + plotW + 6, y);
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(padLeft, 0, plotW, height - padBottom);
      ctx.clip();

      const bodyW = Math.max(Math.min(stepX * 0.72, 16), 2);

      try { if (window.GFXCChartSmc && window.GFXCChartSmc.drawBack) window.GFXCChartSmc.drawBack(ctx, { allCandles, totalLen, padLeft, plotW, height, padBottom, stepX, priceToY, indexToX, digits }); } catch (_e) { if (!window.__gfxcSmcErr) { window.__gfxcSmcErr = 1; console.warn("[GFXCChartSmc:back]", _e); } }

      for (let i = firstVisIdx; i <= lastVisIdx; i++) {
        const c = allCandles[i];
        const isLiveBar = i === totalLen - 1;
        const cClose = isLiveBar ? state.animLastClose : c.close;
        const cHigh = isLiveBar ? Math.max(c.high, cClose) : c.high;
        const cLow = isLiveBar ? Math.min(c.low, cClose) : c.low;

        const xCenter = indexToX(i);
        const isUp = cClose >= c.open;
        const color = isUp ? "#089981" : "#f23645";

        const yHigh = priceToY(cHigh);
        const yLow = priceToY(cLow);
        const yOpen = priceToY(c.open);
        const yClose = priceToY(cClose);

        ctx.strokeStyle = color;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(xCenter, yHigh);
        ctx.lineTo(xCenter, yLow);
        ctx.stroke();

        const topY = Math.min(yOpen, yClose);
        const rectH = Math.max(Math.abs(yClose - yOpen), 1.5);
        ctx.fillStyle = color;
        ctx.fillRect(xCenter - bodyW / 2, topY, bodyW, rectH);
      }

      try { if (window.GFXCChartSmc && window.GFXCChartSmc.drawFront) window.GFXCChartSmc.drawFront(ctx, { allCandles, totalLen, padLeft, plotW, height, padBottom, stepX, priceToY, indexToX, digits }); } catch (_e) { if (!window.__gfxcSmcErr) { window.__gfxcSmcErr = 1; console.warn("[GFXCChartSmc:front]", _e); } }

      if (state.showEma) {
        const drawLine = (series, strokeColor) => {
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 1.35;
          ctx.beginPath();
          let started = false;
          for (let i = firstVisIdx; i <= lastVisIdx; i++) {
            const v = series[i];
            if (v === null || v === undefined) continue;
            const x = indexToX(i);
            const y = priceToY(v);
            if (!started) {
              ctx.moveTo(x, y);
              started = true;
            } else {
              ctx.lineTo(x, y);
            }
          }
          ctx.stroke();
        };
        drawLine(state.ema20, "#38bdf8");
        drawLine(state.ema50, "#f59e0b");
      }

      const liveClose = state.animLastClose;
      const liveY = Math.min(Math.max(priceToY(liveClose), 16), height - padBottom - 26);
      const isBullish = liveClose >= rawLast.open;
      const badgeColor = isBullish ? "#089981" : "#f23645";

      // Garis Ask tipis ala MT5 jika tersedia
      if (Number.isFinite(state.liveAsk) && state.liveAsk > liveClose) {
        const askY = priceToY(state.liveAsk);
        if (askY >= 10 && askY <= height - padBottom - 10) {
          ctx.strokeStyle = "rgba(242, 54, 69, 0.38)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(0, askY);
          ctx.lineTo(padLeft + plotW, askY);
          ctx.stroke();
        }
      }

      // Garis harga aktif horizontal putus-putus ala TradingView
      ctx.save();
      ctx.setLineDash([2, 2]);
      ctx.strokeStyle = badgeColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, liveY);
      ctx.lineTo(padLeft + plotW, liveY);
      ctx.stroke();
      ctx.restore();

      let activeCandle = rawLast;
      if (false && state.scrubActive && state.scrubX >= 0 && state.scrubX <= padLeft + plotW) {
        const rawIdx = Math.round((state.scrubX - padLeft) / stepX - 0.5 + leftEdgeIndex);
        const clampedIdx = Math.min(Math.max(rawIdx, 0), totalLen - 1);
        activeCandle = allCandles[clampedIdx];
        const snapX = indexToX(clampedIdx);
        const snapY = priceToY(clampedIdx === totalLen - 1 ? liveClose : activeCandle.close);

        ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(snapX, 0);
        ctx.lineTo(snapX, height - padBottom);
        ctx.moveTo(0, snapY);
        ctx.lineTo(padLeft + plotW, snapY);
        ctx.stroke();
      }

      ctx.restore();

      // Kotak harga + countdown menyatu di sumbu Y kanan persis seperti TradingView
      const isMarketClosedNow = isMarketClosedForCategory(slotCatId, state.symbol);
      if (closedEl) {
        const wantDisplay = isMarketClosedNow ? "block" : "none";
        if (closedEl.style.display !== wantDisplay) closedEl.style.display = wantDisplay;
      }
      if (slotEl.closest && slotEl.closest(".gfxc-chart-slide.is-active")) {
        const pillFirst = document.querySelector(".gfxc-scanner-pill");
        const desiredPill = isMarketClosedNow ? "PEPPERSTONE • TUTUP" : "PEPPERSTONE • LIVE";
        if (pillFirst && pillFirst.textContent !== desiredPill) {
          updateGlobalScannerStatus(!isMarketClosedNow, state.symbol, state.timeframe, slotCatId);
        }
      }
      if (isMarketClosedNow && state.payload && Array.isArray(state.payload.candles) && state.payload.candles.length > 2 && state.closedTailCleanedRef !== state.payload) {
        state.closedTailCleanedRef = state.payload;
        const cArr = state.payload.candles;
        while (cArr.length > 2) {
          const tail = cArr[cArr.length - 1];
          const isFlat = tail && tail.high === tail.low && tail.open === tail.close;
          const rawT = tail && tail.time;
          const numT = Number(rawT);
          const tailTsMs = Number.isFinite(numT) ? (numT > 1e12 ? numT : numT * 1000) : Date.parse(rawT || "");
          if (isFlat && isMarketClosedForCategory(slotCatId, state.symbol, tailTsMs)) {
            cArr.pop();
          } else {
            break;
          }
        }
        const freshLast = cArr[cArr.length - 1];
        if (freshLast && Number.isFinite(freshLast.close)) {
          state.targetLastClose = freshLast.close;
          state.animLastClose = freshLast.close;
          state.payload.lastPrice = freshLast.close;
        }
      }
      const boxW = padRight - 2;
      const boxH = isMarketClosedNow ? 18 : 25;
      const boxTop = liveY - Math.round(boxH / 2);
      ctx.fillStyle = badgeColor;
      ctx.fillRect(padLeft + plotW + 1, boxTop, boxW, boxH);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      if (isMarketClosedNow) {
        ctx.fillText(formatPrice(liveClose, digits), padLeft + plotW + 5, boxTop + boxH / 2);
      } else {
        ctx.fillText(formatPrice(liveClose, digits), padLeft + plotW + 5, boxTop + 7.5);
        const countdownStr = formatBarCountdown(state.timeframe);
        ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
        ctx.font = "9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
        ctx.fillText(countdownStr, padLeft + plotW + 5, boxTop + 18.5);
      }

      ctx.fillStyle = "#9ca3af";
      ctx.font = "10px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const minGapPx = 88;
      const stepCandles = Math.max(1, Math.ceil(minGapPx / stepX));
      const alignedStart = Math.floor(firstVisIdx / stepCandles) * stepCandles;
      let lastLabelRight = -Infinity;

      for (let i = Math.max(0, alignedStart); i <= lastVisIdx; i += stepCandles) {
        const x = indexToX(i);
        if (x < 34 || x > padLeft + plotW - 34) continue;
        const label = formatMt5Time(allCandles[i].time, state.timeframe);
        const halfW = ctx.measureText(label).width / 2;
        if (x - halfW < lastLabelRight + 10) continue;
        lastLabelRight = x + halfW;
        ctx.fillText(label, x, height - padBottom / 2);
      }

      updateTopLeftOhlc(activeCandle, digits, state.payload.brokerSymbol);
    }

    async function loadInitialCandles(forceRefresh = false) {
      const currentSym = slotEl.getAttribute("data-symbol") || state.symbol;
      const currentTf = (slotEl.getAttribute("data-timeframe") || state.timeframe).toUpperCase();
      const changed = currentSym !== state.symbol || currentTf !== state.timeframe;

      state.symbol = currentSym;
      state.timeframe = currentTf;
      symEl.textContent = currentSym;
      tfEl.textContent = currentTf;

      if (changed || !state.payload) {
        state.scrubActive = false;
        state.viewOffset = 0;
        state.targetViewOffset = 0;
        state.panVelocity = 0;
        state.lockedMinP = null;
        state.lockedMaxP = null;
        state.manualPriceScale = false;
        state.animMinP = null;
        state.animMaxP = null;
        state.animLastClose = null;
        state.targetLastClose = null;
        state.liveAsk = null;
        state.lastBrokerTs = 0;
        dotEl.className = "gfxc-mt5-dot is-loading";
        overlayMsgEl.textContent = `Memuat chart ${currentSym} (${currentTf})...`;
        retryBtnEl.style.display = "none";
        overlayEl.classList.remove("is-hidden");
      }

      try {
        const data = await fetchPepperstoneCandles(currentSym, currentTf, 200, forceRefresh);
        if ((slotEl.getAttribute("data-symbol") || state.symbol) !== currentSym) return;

        const incomingCandles = Array.isArray(data.candles) ? data.candles : [];

        if (!changed && state.payload && Array.isArray(state.payload.candles) && state.payload.candles.length > 0 && incomingCandles.length > 0) {
          const curBars = state.payload.candles;
          const curLast = curBars[curBars.length - 1];
          const srvLast = incomingCandles[incomingCandles.length - 1];

          if (srvLast.time === curLast.time) {
            incomingCandles[incomingCandles.length - 1] = {
              time: curLast.time,
              open: curLast.open,
              high: Math.max(srvLast.high, curLast.high),
              low: Math.min(srvLast.low, curLast.low),
              close: state.targetLastClose !== null ? state.targetLastClose : curLast.close,
              volume: Math.max(srvLast.volume || 0, curLast.volume || 0),
            };
          }
          data.candles = incomingCandles;
        }

        state.payload = data;
        state.ema20 = computeEMA(incomingCandles, 20);
        state.ema50 = computeEMA(incomingCandles, 50);

        const last = incomingCandles[incomingCandles.length - 1];
        dotEl.className = "gfxc-mt5-dot";
        overlayEl.classList.add("is-hidden");

        if (last && (changed || state.targetLastClose === null)) {
          const initialPrice = Number.isFinite(data.liveBid) ? data.liveBid : last.close;
          state.targetLastClose = initialPrice;
          applyLiveTick(initialPrice, Date.now());
        }

        updateGlobalScannerStatus(true, currentSym, currentTf);
      if (typeof window.runUnifiedAnalysis === "function" && (!slotEl.closest || slotEl.closest(".gfxc-chart-slide.is-active"))) {
        window.runUnifiedAnalysis(currentSym, currentTf, "").catch(() => {});
      }

        if (changed || !state.activeAbort) {
          startTickStream();
        }
      } catch (err) {
        dotEl.className = "gfxc-mt5-dot is-error";
        overlayMsgEl.textContent = err instanceof Error ? err.message : "Gagal memuat data Pepperstone.";
        retryBtnEl.style.display = "inline-block";
        overlayEl.classList.remove("is-hidden");
        try {
          if (!slotEl.closest || slotEl.closest(".gfxc-chart-slide.is-active")) {
            const _errPayload = {
              status: "offline",
              symbol: currentSym || "",
              timeframe: currentTf || "",
              categoryId: slotCatId || "",
              source: "chart",
              ts: Date.now()
            };
            window.__GFXC_FEED_STATUS__ = _errPayload;
            window.dispatchEvent(new CustomEvent("gfxc:pepperstone-status", { detail: _errPayload }));
          }
        } catch (_) {}
      }
    }

    function activateController() {
      if (!state.rafId) {
        state.prevFrameMs = 0;
        state.rafId = requestAnimationFrame(renderFrame);
      }
      loadInitialCandles(false);
      startTickStream();
      if (!state.syncTimer) {
        state.syncTimer = setInterval(() => {
          if (!document.body.contains(slotEl)) {
            deactivateController();
            return;
          }
          if (document.visibilityState !== "visible" || !state.isVisible) {
        state.rafId = 0;
        return;
      }
      const parentSlide = slotEl.closest(".gfxc-chart-slide");
      const viewEl = document.getElementById("view-chart");
      if ((parentSlide && !parentSlide.classList.contains("is-active")) || (viewEl && viewEl.classList.contains("hidden"))) {
        state.isVisible = false;
        state.rafId = 0;
        stopAllStreams();
        return;
      }
      const isBusy = state.isDraggingAxis || state.scrubActive || Math.abs(state.panVelocity) > 0.02 || now < state.tickFlashUntil;
      const minFrameGap = isBusy ? 30 : 220;
      if (state.prevFrameMs && (now - state.prevFrameMs) < minFrameGap) {
        state.rafId = requestAnimationFrame(renderFrame);
        return;
      }
          loadInitialCandles(true);
        }, 30000);
      }
    }

    function deactivateController() {
      stopAllStreams();
      if (state.rafId) {
        cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
      if (state.syncTimer) {
        clearInterval(state.syncTimer);
        state.syncTimer = null;
      }
    }

    let gestureMode = "none";
    let startX = 0;
    let startY = 0;
    let lastMoveX = 0;
    let lastMoveTime = 0;
    let startViewOffset = 0;
    let axisDragZone = false;
    let startLockedMinP = null;
    let startLockedMaxP = null;
    let pinchStartDist = 0;
    let pinchStartVisible = 52;
    let holdTimer = null;
    let lastTapTime = 0;

    function getTouchDist(t1, t2) {
      return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
    }

    function clearHoldTimer() {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    }

    stageEl.addEventListener("touchstart", (e) => {
      if (e.target.closest("button")) return;
      if (!state.payload) return;
      clearHoldTimer();
      state.panVelocity = 0;

      if (e.touches.length === 2) {
        e.preventDefault();
        e.stopPropagation();
        gestureMode = "pinch";
        state.scrubActive = false;
        pinchStartDist = Math.max(getTouchDist(e.touches[0], e.touches[1]), 10);
        pinchStartVisible = state.targetVisibleCount;
        return;
      }

      if (e.touches.length === 1) {
          const t = e.touches[0];
          const now = Date.now();
          if (now - lastTapTime < 260) {
            state.targetViewOffset = 0;
            state.targetVisibleCount = 34;
            state.lockedMinP = null;
            state.lockedMaxP = null;
            state.manualPriceScale = false;
            state.scrubActive = false;
            lastTapTime = 0;
            return;
          }
          lastTapTime = now;
          gestureMode = "pending";
          startX = t.clientX;
          startY = t.clientY;
          lastMoveX = t.clientX;
          lastMoveTime = now;
          startViewOffset = state.targetViewOffset;
          const rect = stageEl.getBoundingClientRect();
          axisDragZone = (t.clientX - rect.left) >= (rect.width - 76);
          startLockedMinP = state.animMinP !== null ? state.animMinP : state.lockedMinP;
          startLockedMaxP = state.animMaxP !== null ? state.animMaxP : state.lockedMaxP;
        holdTimer = setTimeout(() => {
          if (gestureMode === "pending") {
            gestureMode = "pan";
            state.scrubActive = false;
            state.scrubX = t.clientX - rect.left;
            state.scrubY = t.clientY - rect.top;
          }
        }, 160);
      }
    }, { passive: false });

    stageEl.addEventListener("touchmove", (e) => {
      if (!state.payload) return;

      if (e.touches.length === 2 && gestureMode === "pinch") {
        e.preventDefault();
        e.stopPropagation();
        const dist = Math.max(getTouchDist(e.touches[0], e.touches[1]), 10);
        const scale = pinchStartDist / dist;
        state.targetVisibleCount = pinchStartVisible * scale;
        clampViewport();
        return;
      }

      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - startX;
        const dy = t.clientY - startY;
        if (gestureMode === "pending") {
          if (Math.hypot(dx, dy) < 6) return;
          clearHoldTimer();
          if (axisDragZone) {
            gestureMode = "yaxis";
            state.manualPriceScale = true;
            state.isDraggingAxis = true;
          } else if (Math.abs(dy) > Math.abs(dx) * 1.25 && !state.manualPriceScale) {
            gestureMode = "none";
            return;
          } else {
            gestureMode = "pan";
            state.isDraggingAxis = true;
          }
        }
        if (gestureMode === "yaxis") {
          e.preventDefault();
          e.stopPropagation();
          const rect = stageEl.getBoundingClientRect();
          const plotH = Math.max(rect.height - 28, 120);
          if (startLockedMinP !== null && startLockedMaxP !== null) {
            const baseSpan = Math.max(startLockedMaxP - startLockedMinP, 1e-9);
            const midP = (startLockedMinP + startLockedMaxP) * 0.5;
            const zoomFactor = Math.min(Math.max(Math.exp((dy / plotH) * 2.4), 0.15), 8.0);
            const halfSpan = baseSpan * zoomFactor * 0.5;
            state.lockedMinP = midP - halfSpan;
            state.lockedMaxP = midP + halfSpan;
            state.animMinP = state.lockedMinP;
            state.animMaxP = state.lockedMaxP;
          }
          return;
        }
        if (gestureMode === "pan") {
          e.preventDefault();
          e.stopPropagation();
          const rect = stageEl.getBoundingClientRect();
          const plotW = Math.max(rect.width - 68, 100);
          const stepX = plotW / state.visibleCount;
          const deltaCandles = dx / Math.max(stepX, 2);
          state.targetViewOffset = startViewOffset + deltaCandles;
          clampViewport();
          if (state.manualPriceScale && startLockedMinP !== null && startLockedMaxP !== null) {
            const plotH = Math.max(rect.height - 28, 120);
            const span = Math.max(startLockedMaxP - startLockedMinP, 1e-9);
            const deltaPrice = (dy / plotH) * span;
            state.lockedMinP = startLockedMinP + deltaPrice;
            state.lockedMaxP = startLockedMaxP + deltaPrice;
            state.animMinP = state.lockedMinP;
            state.animMaxP = state.lockedMaxP;
          }
          const now = Date.now();
          const dt = Math.max(now - lastMoveTime, 8);
          const stepDelta = (t.clientX - lastMoveX) / Math.max(stepX, 2);
          state.panVelocity = (stepDelta / dt) * 16;
          lastMoveX = t.clientX;
          lastMoveTime = now;
        } else if (gestureMode === "scrub") {
        e.preventDefault();
        e.stopPropagation();
        const rect = stageEl.getBoundingClientRect();
        state.scrubX = t.clientX - rect.left;
        state.scrubY = t.clientY - rect.top;
      }
    }, { passive: false });

    const endTouch = () => {
      clearHoldTimer();
      if (gestureMode === "scrub") {
        state.scrubActive = false;
      }
      state.isDraggingAxis = false;
      gestureMode = "none";
    };
    stageEl.addEventListener("touchend", endTouch, { passive: true });
    stageEl.addEventListener("touchcancel", endTouch, { passive: true });

    let mouseDragging = false;
    let mouseStartX = 0;
    let mouseStartOffset = 0;

    canvas.addEventListener("mousedown", (e) => {
      mouseDragging = true;
      mouseStartX = e.clientX;
      mouseStartOffset = state.targetViewOffset;
      state.panVelocity = 0;
    });
    window.addEventListener("mousemove", (e) => {
      if (mouseDragging) {
        const rect = stageEl.getBoundingClientRect();
        const plotW = Math.max(rect.width - 68, 100);
        const stepX = plotW / state.visibleCount;
        state.targetViewOffset = mouseStartOffset + (e.clientX - mouseStartX) / Math.max(stepX, 2);
        clampViewport();
        return;
      }
      const rect = stageEl.getBoundingClientRect();
      if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
        state.scrubActive = false;
        state.scrubX = e.clientX - rect.left;
        state.scrubY = e.clientY - rect.top;
      }
    });
    window.addEventListener("mouseup", () => {
      mouseDragging = false;
    });
    canvas.addEventListener("mouseleave", () => {
      if (!mouseDragging) state.scrubActive = false;
    });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      state.targetVisibleCount += e.deltaY > 0 ? 8 : -8;
      clampViewport();
    }, { passive: false });

    slotEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-act]");
      if (!btn) return;
      const act = btn.getAttribute("data-act");
      if (act === "ema") {
        state.showEma = !state.showEma;
        state.lockedMinP = null;
        state.lockedMaxP = null;
        btn.classList.toggle("is-active", state.showEma);
      } else if (act === "zoom-in") {
        state.targetVisibleCount -= 14;
        clampViewport();
      } else if (act === "zoom-out") {
        state.targetVisibleCount += 14;
        clampViewport();
      } else if (act === "jump-live") {
        state.targetViewOffset = 0;
        state.panVelocity = 0;
        state.lockedMinP = null;
        state.lockedMaxP = null;
      } else if (act === "refresh" || act === "retry") {
        state.lockedMinP = null;
        state.lockedMaxP = null;
        loadInitialCandles(true);
        startTickStream();
      }
    });

    const attrObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "attributes" && (m.attributeName === "data-symbol" || m.attributeName === "data-timeframe")) {
          loadInitialCandles(false);
          break;
        }
      }
    });
    attrObserver.observe(slotEl, { attributes: true });

    return {
      slotEl,
      setVisible(flag) {
        const next = Boolean(flag);
        const parentSlide = slotEl.closest(".gfxc-chart-slide");
        const viewEl = document.getElementById("view-chart");
        const strictlyActive = Boolean(
          next &&
          (!parentSlide || parentSlide.classList.contains("is-active")) &&
          (!viewEl || !viewEl.classList.contains("hidden"))
        );
        if (strictlyActive === state.isVisible) return;
        state.isVisible = strictlyActive;
        if (state.isVisible) {
          activateController();
        } else {
          deactivateController();
        }
      },
      refresh() {
        loadInitialCandles(true);
        startTickStream();
      },
      getData() {
        return state.payload;
      },
    };
  }

  let io = null;
  function setupVisibilityObserver() {
    if (io || typeof IntersectionObserver === "undefined") return;
    io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const ctrl = slotControllers.get(entry.target);
        if (ctrl) {
          ctrl.setVisible(entry.isIntersecting && entry.intersectionRatio >= 0.15);
        }
      });
    }, { threshold: [0, 0.15, 0.5] });
  }

  function syncVisibleSlots() {
    mountAllReceptacles();
    slotControllers.forEach((ctrl) => {
      const rect = ctrl.slotEl.getBoundingClientRect();
      const viewEl = document.getElementById("view-chart");
      const isChartShown = Boolean(viewEl && !viewEl.classList.contains("hidden") && !viewEl.hidden);
      const inView = isChartShown && rect.width > 0 && rect.right > 30 && rect.left < window.innerWidth - 30;
      ctrl.setVisible(inView);
    });
  }

  function mountAllReceptacles() {
    injectStyles();
    setupVisibilityObserver();

    const slots = document.querySelectorAll(".gfxc-chart-receptacle");
    slots.forEach((slotEl, idx) => {
      if (!slotControllers.has(slotEl)) {
        const ctrl = createSlotController(slotEl);
        slotControllers.set(slotEl, ctrl);
        if (io) io.observe(slotEl);
        if (idx === 0) ctrl.setVisible(true);
      }
    });
  }

  function bootPepperstoneCharts() {
    mountAllReceptacles();

    window.__GFXC_IS_PAIR_CLOSED__ = (sym) => {
      try {
        return isMarketClosedForCategory("", sym);
      } catch (_) {
        return false;
      }
    };

    (function probePepperstoneForBeranda() {
      const emitProbe = (st) => {
        try {
          const prev = window.__GFXC_FEED_STATUS__;
          if (prev && prev.source === "chart" && (Date.now() - Number(prev.ts || 0)) < 15000) return;
          const payload = {
            status: st,
            symbol: "BTC/USD",
            timeframe: "H1",
            categoryId: "crypto",
            source: "probe",
            ts: Date.now()
          };
          window.__GFXC_FEED_STATUS__ = payload;
          window.dispatchEvent(new CustomEvent("gfxc:pepperstone-status", { detail: payload }));
        } catch (_) {}
      };

      const runProbe = () => {
        if (document.hidden) return;
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          emitProbe("offline");
          return;
        }
        fetchPepperstoneCandles("BTC/USD", "H1", 200, false)
          .then((res) => {
            const ok = Array.isArray(res)
              ? res.length > 0
              : Boolean(res && !res.error && (Array.isArray(res.candles) ? res.candles.length > 0 : true));
            emitProbe(ok ? "live" : "offline");
          })
          .catch(() => emitProbe("offline"));
      };

      runProbe();
      window.addEventListener("online", runProbe);
      window.addEventListener("offline", () => emitProbe("offline"));
      setInterval(() => {
        if (document.hidden) return;
        const vc = document.getElementById("view-chart");
        const chartHidden = !vc || vc.classList.contains("hidden") || vc.hidden;
        if (chartHidden) runProbe();
      }, 90000);
    })();

    const bodyObserver = new MutationObserver(() => {
      const unmounted = document.querySelector(".gfxc-chart-receptacle:not(.gfxc-ps-mounted)");
      if (unmounted) syncVisibleSlots();
    });
    if (document.body) {
      bodyObserver.observe(document.body, { childList: true, subtree: true });
    }

    document.addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-sym], [data-tf], .gfxc-chart-cat-btn, [data-nav], .nav-item, button");
      if (!trigger) return;
      setTimeout(syncVisibleSlots, 80);
      setTimeout(syncVisibleSlots, 340);
    });

    if (window.GenZHub && typeof window.GenZHub.on === "function") {
      window.GenZHub.on("tab:changed", () => setTimeout(syncVisibleSlots, 0));
    }

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        syncVisibleSlots();
      }
    });
  }

  window.GFXC_PEPPERSTONE_CHART = {
    mountAll: mountAllReceptacles,
    syncVisible: syncVisibleSlots,
    refreshActive() {
      slotControllers.forEach((ctrl) => ctrl.refresh());
    },
    getLatestCandles(symbol, timeframe = "H1") {
      return candleCache.get(`${String(symbol).trim()}__${String(timeframe).trim().toUpperCase()}`)?.data || null;
    },
    clearCache() {
      candleCache.clear();
    },
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootPepperstoneCharts);
  } else {
    bootPepperstoneCharts();
  }
})();
/* === GFXC_PEPPERSTONE_LIVE_CHART_ENGINE_V1_END === */


/* === OmniRoute Unified Analysis Bridge (News + Chart AI Pattern + Sinyal Cepat) === */
(() => {
  const DEFAULT_AI_PROXY = "https://hirlvprzhpdypjuzfsta.supabase.co/functions/v1/ai-proxy";
  const CACHE_MS = 25000;
  const _cache = new Map();
  let _inflight = null;

  function _readSessionToken() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || "";
        if (!/^sb-.*-auth-token$/i.test(k)) continue;
        const parsed = JSON.parse(localStorage.getItem(k) || "null");
        const tok = parsed?.access_token || parsed?.currentSession?.access_token || "";
        if (tok) return tok;
      }
    } catch (_) {}
    return "";
  }

  function _readAnonKey() {
    return (
      window.SUPABASE_ANON_KEY ||
      window.__SUPABASE_ANON_KEY__ ||
      (window.APP_CONFIG && window.APP_CONFIG.supabase && window.APP_CONFIG.supabase.anonKey) ||
      document.querySelector('meta[name="supabase-anon-key"]')?.getAttribute("content") ||
      ""
    );
  }

  window.runUnifiedAnalysis = async function (symbol, timeframe, newsContext = "") {
    const sym = String(symbol || "").trim().toUpperCase();
    const tf = String(timeframe || "M15").trim().toUpperCase();
    if (!sym) return null;

    const key = `${sym}:${tf}`;
    const cached = _cache.get(key);
    if (cached && Date.now() - cached.ts < CACHE_MS) {
      return cached.data;
    }

    const token = _readSessionToken();
    const anon = _readAnonKey();
    if (!token || !anon) return null;

    if (_inflight) return _inflight;
    _inflight = (async () => {
      try {
        const res = await fetch(DEFAULT_AI_PROXY, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: anon,
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            action: "unified_analysis",
            symbol: sym,
            timeframe: tf,
            news_context: String(newsContext || "").slice(0, 3500),
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.unified_verdict) {
          return { ok: false, status: res.status, error: data?.error || "Gagal analisis serentak." };
        }
        _cache.set(key, { ts: Date.now(), data });
        window.__GFXC_UNIFIED_VERDICT__ = data.unified_verdict;
        window.dispatchEvent(
          new CustomEvent("gfxc:unified-verdict", { detail: data.unified_verdict }),
        );
        return data;
      } catch (err) {
        return { ok: false, error: err?.message || "Koneksi ai-proxy gagal." };
      } finally {
        _inflight = null;
      }
    })();

    return _inflight;
  };
})();
