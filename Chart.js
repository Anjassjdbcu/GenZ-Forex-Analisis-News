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
      "USD/IDR", "USDX", "USD/SGD", "USD/MXN", "USD/ZAR", "EUR/TRY"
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
    symbols: ["COCOA", "COFFEE", "COTTON", "SUGAR", "CORN", "WHEAT", "SOYBN"],
    desc: "Wadah Chart Soft Comoditi (Pepperstone Feed) — Siap Dibangun"
  },
  {
    id: "stock-intl",
    label: "Stock Intl",
    badge: "PEPPERSTONE • INTL STOCK",
    slotId: "gfxc-chart-slot-stock-intl",
    defaultSymbol: "SHEL.UK",
    symbols: ["SHEL.UK", "AZN.UK", "HSBA.UK", "BHP.AU", "CBA.AU", "SAP.DE", "SIE.DE", "MC.FR", "TTE.FR"],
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
    symbols: ["SOL", "ADA", "DOGE", "SHIB", "PEPE", "LINK"],
    desc: "Wadah Chart Alt Coin & Meme Coin (Pepperstone Feed) — Siap Dibangun"
  },
  {
    id: "currency-index",
    label: "Currency Index",
    badge: "PEPPERSTONE • INDEX FX",
    slotId: "gfxc-chart-slot-currency-index",
    defaultSymbol: "USDX",
    symbols: ["USDX", "EURX", "GBPX"],
    desc: "Wadah Chart Currency Index (Pepperstone Feed) — Siap Dibangun"
  }
];

  const TIMEFRAMES = ["M1", "M5", "M15", "H1", "H4", "D1"];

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
        height: calc(100dvh - 122px);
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

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getTopHeaderBottom() {
    const candidates = Array.from(document.querySelectorAll("header, nav, div"));
    const matches = candidates.filter((el) => {
      if (el.id === SCANNER_BAR_ID) return false;
      const rect = el.getBoundingClientRect();
      if (rect.top > 10 || rect.height < 36 || rect.height > 85) return false;
      const txt = el.textContent || "";
      return /genz\s*forex/i.test(txt) && (/aurora/i.test(txt) || /gelap/i.test(txt));
    });
    if (matches.length) {
      matches.sort((a, b) => a.getBoundingClientRect().height - b.getBoundingClientRect().height);
      return Math.max(0, Math.round(matches[0].getBoundingClientRect().bottom));
    }
    return 50;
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
      document.body.appendChild(bar);
    }
    return bar;
  }

  function scheduleSyncChartLayout() {
    enableChartBottomScroll();
    if (layoutRafScheduled) return;
    layoutRafScheduled = true;
    requestAnimationFrame(() => {
      layoutRafScheduled = false;
      syncChartFlushLayout();
    });
  }

  function syncChartFlushLayout() {
    const scannerBar = ensureFixedScannerBar();
    const chartPanel = document.querySelector('[data-gfxc-chart-host="1"]');
    const root = document.getElementById(ROOT_ID);

    const isChartActive = Boolean(chartPanel && chartPanel.offsetParent !== null && root);
    if (!isChartActive) {
      if (scannerBar.style.display !== "none") scannerBar.style.display = "none";
      return;
    }

    const _topHdr = document.querySelector('.app-header, [data-gz-full-topbar="1"]');
    const _isTopHdrHidden = document.body.classList.contains('gz-no-top-header') || !_topHdr || _topHdr.offsetParent === null || getComputedStyle(_topHdr).display === 'none';
    const headerBottom = _isTopHdrHidden ? 0 : getTopHeaderBottom();
    if (scannerBar.style.display !== "flex") scannerBar.style.display = "flex";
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

    SLIDE_CATEGORIES.forEach((cat) => {
      const selectedSym = chartState.selectedSymbols[cat.id] || cat.defaultSymbol;

      root.querySelectorAll(`.gfxc-sym-pill[data-cat-id="${cat.id}"]`).forEach((btn) => {
        btn.classList.toggle("active", btn.getAttribute("data-symbol") === selectedSym);
      });

      const slot = document.getElementById(cat.slotId);
      if (slot) {
        slot.setAttribute("data-symbol", selectedSym);
        slot.setAttribute("data-timeframe", chartState.activeTimeframe);
        const tag = slot.querySelector(".gfxc-receptacle-tag");
        if (tag) {
          tag.textContent = `PEPPERSTONE • ${selectedSym} • ${chartState.activeTimeframe}`;
        }
      }
    });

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

      const symPillsHtml = cat.symbols
        .map(
          (sym) => `
            <button
              type="button"
              class="gfxc-sym-pill ${sym === selectedSym ? "active" : ""}"
              data-cat-id="${escapeHtml(cat.id)}"
              data-symbol="${escapeHtml(sym)}"
            >
              ${escapeHtml(sym)}
            </button>
          `
        )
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
        <section class="gfxc-chart-slide" data-category="${escapeHtml(cat.id)}">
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
            <div class="gfxc-receptacle-meta">
              Container ID: <code>#${escapeHtml(cat.slotId)}</code> • Siap diisi mesin candlestick &amp; indikator Pepperstone pada tahap berikutnya.
            </div>
          </div>
              <div class="gfxc-chart-slide-head">
            <div>
              <div class="gfxc-chart-slide-title">GFXC • ${escapeHtml(cat.label)} (${idx + 1}/${SLIDE_CATEGORIES.length})</div>
              <div class="gfxc-chart-slide-sub">Sumber: Pepperstone • Geser kiri/kanan →</div>
            </div>
            <span class="gfxc-pepperstone-badge">${escapeHtml(cat.badge)}</span>
          </div>

          <div class="gfxc-toolbar-row">
            <div class="gfxc-pill-group">${symPillsHtml}</div>
            <div class="gfxc-pill-group">${tfPillsHtml}</div>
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

    catTabs.forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const idx = Number(btn.getAttribute("data-slide-idx") || 0);
        chartState.activeSlideIndex = idx;
        programmaticScrollLockUntil = Date.now() + 450;
        syncActiveCategoryTab(true);
        updateScannerInfoBar();
        if (track) {
          const slideEl = track.children[idx];
          if (slideEl) {
            track.scrollTo({ left: slideEl.offsetLeft, behavior: "smooth" });
          }
        }
      });
    });

    if (track) {
      let scrollDebounce = null;
      track.addEventListener(
        "scroll",
        () => {
          if (Date.now() < programmaticScrollLockUntil) return;
          clearTimeout(scrollDebounce);
          scrollDebounce = setTimeout(() => {
            const firstSlide = track.children[0];
            const stepWidth = firstSlide ? firstSlide.offsetWidth + 10 : track.clientWidth || 1;
            const idx = Math.min(
              SLIDE_CATEGORIES.length - 1,
              Math.max(0, Math.round(track.scrollLeft / stepWidth))
            );
            if (idx !== chartState.activeSlideIndex) {
              chartState.activeSlideIndex = idx;
              syncActiveCategoryTab(true);
              updateScannerInfoBar();
            }
          }, 60);
        },
        { passive: true }
      );
    }

    root.querySelectorAll(".gfxc-sym-pill").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const catId = btn.getAttribute("data-cat-id");
        const sym = btn.getAttribute("data-symbol");
        if (!catId || !sym) return;
        chartState.selectedSymbols[catId] = sym;
        applySelectionInPlace();
      });
    });

    root.querySelectorAll(".gfxc-tf-pill").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const tf = btn.getAttribute("data-tf");
        if (!tf) return;
        chartState.activeTimeframe = tf;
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
        /akun:\s*anjas|ringkasan market|kartu sinyal cepat/i.test(txt) ||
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

  if (window.__GFXC_PEPPERSTONE_ENGINE_V3__) return;
  window.__GFXC_PEPPERSTONE_ENGINE_V3__ = true;

  const SB_URL = "https://hirlvprzhpdypjuzfsta.supabase.co";
  const SB_ANON = "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T";
  const FUNCTION_URL = `${SB_URL}/functions/v1/pepperstone-chart`;
  const ENGINE_STYLE_ID = "gfxc-pepperstone-live-chart-style";

  const CACHE_TTL_MS = {
    M1: 4000,
    M5: 8000,
    M15: 15000,
    M30: 20000,
    H1: 30000,
    H4: 45000,
    D1: 90000,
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
      .gfxc-chart-receptacle.gfxc-ps-mounted {
        padding: 0 !important;
        overflow: hidden !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: stretch !important;
        align-items: stretch !important;
        border: 1px solid rgba(16, 185, 129, 0.28) !important;
        background: linear-gradient(180deg, rgba(10, 15, 26, 0.98) 0%, rgba(6, 10, 18, 1) 100%) !important;
        min-height: 338px !important;
        position: relative !important;
      }
      .gfxc-ps-hud {
        display: flex !important;
        flex-direction: column !important;
        gap: 5px !important;
        padding: 8px 10px 7px !important;
        border-bottom: 1px solid rgba(148, 163, 184, 0.12) !important;
        background: rgba(15, 23, 42, 0.82) !important;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important;
        font-variant-numeric: tabular-nums !important;
        z-index: 2 !important;
      }
      .gfxc-ps-hud-top {
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 6px !important;
        min-height: 24px !important;
      }
      .gfxc-ps-hud-left {
        display: flex !important;
        align-items: center !important;
        gap: 6px !important;
        min-width: 0 !important;
        overflow: hidden !important;
      }
      .gfxc-ps-hud-right {
        display: flex !important;
        align-items: center !important;
        gap: 4px !important;
        flex-shrink: 0 !important;
      }
      .gfxc-ps-live-dot {
        width: 7px !important;
        height: 7px !important;
        border-radius: 999px !important;
        background: #10b981 !important;
        box-shadow: 0 0 8px #10b981 !important;
        display: inline-block !important;
        flex-shrink: 0 !important;
        transition: background-color 0.2s ease, box-shadow 0.2s ease !important;
      }
      .gfxc-ps-live-dot.is-loading {
        background: #f59e0b !important;
        box-shadow: 0 0 8px #f59e0b !important;
      }
      .gfxc-ps-live-dot.is-error {
        background: #ef4444 !important;
        box-shadow: 0 0 8px #ef4444 !important;
      }
      .gfxc-ps-sym {
        font-weight: 700 !important;
        font-size: 11.5px !important;
        color: #f8fafc !important;
        letter-spacing: 0.01em !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
      }
      .gfxc-ps-tf {
        padding: 1px 5px !important;
        border-radius: 4px !important;
        background: rgba(56, 189, 248, 0.16) !important;
        color: #38bdf8 !important;
        font-weight: 700 !important;
        font-size: 10px !important;
        line-height: 1.3 !important;
        flex-shrink: 0 !important;
      }
      .gfxc-ps-subrow {
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 6px !important;
        flex-wrap: wrap !important;
      }
      .gfxc-ps-price-wrap {
        display: flex !important;
        align-items: center !important;
        gap: 5px !important;
        flex-shrink: 0 !important;
      }
      .gfxc-ps-price {
        font-weight: 800 !important;
        font-size: 11.5px !important;
        color: #f8fafc !important;
        padding: 1px 5px !important;
        border-radius: 4px !important;
        background: rgba(30, 41, 59, 0.75) !important;
        white-space: nowrap !important;
        transition: background-color 0.28s cubic-bezier(0.22, 1, 0.36, 1), color 0.28s ease !important;
      }
      .gfxc-ps-price.tick-up {
        background: rgba(16, 185, 129, 0.25) !important;
        color: #34d399 !important;
      }
      .gfxc-ps-price.tick-down {
        background: rgba(239, 68, 68, 0.25) !important;
        color: #f87171 !important;
      }
      .gfxc-ps-chg {
        font-size: 10px !important;
        font-weight: 700 !important;
        white-space: nowrap !important;
      }
      .gfxc-ps-chg.up { color: #34d399 !important; }
      .gfxc-ps-chg.down { color: #f87171 !important; }
      .gfxc-ps-ohlc {
        display: flex !important;
        align-items: center !important;
        gap: 5px !important;
        font-size: 9.8px !important;
        color: #94a3b8 !important;
        white-space: nowrap !important;
        overflow: hidden !important;
      }
      .gfxc-ps-ohlc b {
        color: #e2e8f0 !important;
        font-weight: 600 !important;
      }
      .gfxc-ps-btn {
        appearance: none !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        height: 23px !important;
        min-height: 23px !important;
        max-height: 23px !important;
        min-width: 24px !important;
        padding: 0 7px !important;
        margin: 0 !important;
        border: 1px solid rgba(148, 163, 184, 0.22) !important;
        background: rgba(30, 41, 59, 0.88) !important;
        color: #cbd5e1 !important;
        border-radius: 5px !important;
        font-size: 10px !important;
        font-weight: 700 !important;
        line-height: 1 !important;
        cursor: pointer !important;
        transition: transform 0.12s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.16s ease, border-color 0.16s ease !important;
      }
      .gfxc-ps-btn:active {
        transform: scale(0.93) !important;
      }
      .gfxc-ps-btn.is-active {
        border-color: rgba(56, 189, 248, 0.58) !important;
        background: rgba(14, 165, 233, 0.22) !important;
        color: #7dd3fc !important;
      }
      .gfxc-ps-canvas-wrap {
        position: relative !important;
        flex: 1 1 auto !important;
        width: 100% !important;
        height: 274px !important;
        min-height: 274px !important;
        user-select: none !important;
        -webkit-user-select: none !important;
        touch-action: pan-y !important;
      }
      .gfxc-ps-canvas {
        position: relative !important;
        z-index: 1 !important;
        display: block !important;
        opacity: 1 !important;
        visibility: visible !important;
        width: 100% !important;
        height: 274px !important;
        cursor: grab !important;
      }
      .gfxc-ps-canvas:active {
        cursor: grabbing !important;
      }
      .gfxc-ps-jump-live {
        position: absolute !important;
        right: 70px !important;
        bottom: 28px !important;
        z-index: 2 !important;
        display: inline-flex !important;
        align-items: center !important;
        gap: 4px !important;
        height: 24px !important;
        min-height: 24px !important;
        padding: 0 9px !important;
        border-radius: 999px !important;
        border: 1px solid rgba(56, 189, 248, 0.45) !important;
        background: rgba(15, 23, 42, 0.92) !important;
        color: #7dd3fc !important;
        font-family: ui-monospace, SFMono-Regular, Menlo, monospace !important;
        font-size: 10px !important;
        font-weight: 700 !important;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4) !important;
        opacity: 0 !important;
        transform: translateY(6px) scale(0.95) !important;
        pointer-events: none !important;
        transition: opacity 0.18s cubic-bezier(0.22, 1, 0.36, 1), transform 0.18s cubic-bezier(0.22, 1, 0.36, 1) !important;
      }
      .gfxc-ps-jump-live.is-visible {
        opacity: 1 !important;
        transform: translateY(0) scale(1) !important;
        pointer-events: auto !important;
      }
      .gfxc-ps-hint {
        position: absolute !important;
        left: 10px !important;
        bottom: 26px !important;
        z-index: 2 !important;
        font-size: 9.5px !important;
        color: rgba(148, 163, 184, 0.58) !important;
        pointer-events: none !important;
        font-family: system-ui, -apple-system, sans-serif !important;
      }
      .gfxc-ps-overlay {
        position: absolute !important;
        inset: 0 !important;
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 8px !important;
        padding: 16px !important;
        text-align: center !important;
        background: rgba(6, 10, 18, 0.84) !important;
        color: #cbd5e1 !important;
        font-size: 12px !important;
        z-index: 4 !important;
        transition: opacity 0.2s ease !important;
      }
      .gfxc-ps-overlay.is-hidden {
        opacity: 0 !important;
        pointer-events: none !important;
      }
      .gfxc-ps-retry {
        height: 28px !important;
        min-height: 28px !important;
        border: 1px solid rgba(16, 185, 129, 0.5) !important;
        background: rgba(16, 185, 129, 0.16) !important;
        color: #6ee7b7 !important;
        border-radius: 6px !important;
        padding: 0 12px !important;
        font-size: 11px !important;
        font-weight: 700 !important;
        cursor: pointer !important;
      }
    `;
  }

  function formatPrice(val, digits) {
    if (!Number.isFinite(val)) return "-";
    const d = Number.isFinite(digits) ? Math.min(Math.max(digits, 0), 8) : 2;
    return val.toLocaleString("en-US", {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });
  }

  function formatCompactTime(unixSec, timeframe, includeDate = false) {
    const dt = new Date(unixSec * 1000);
    const pad = (n) => String(n).padStart(2, "0");
    const day = pad(dt.getDate());
    const mon = pad(dt.getMonth() + 1);
    const hr = pad(dt.getHours());
    const min = pad(dt.getMinutes());
    if (timeframe === "D1") return `${day}/${mon}`;
    if (includeDate) return `${day}/${mon} ${hr}:${min}`;
    return `${hr}:${min}`;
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

  async function fetchPepperstoneCandles(symbol, timeframe, count = 180, forceRefresh = false) {
    const cleanSym = String(symbol || "BTC/USD").trim();
    const cleanTf = String(timeframe || "H1").trim().toUpperCase();
    const cacheKey = `${cleanSym}__${cleanTf}`;
    const ttl = CACHE_TTL_MS[cleanTf] || 20000;

    const cached = candleCache.get(cacheKey);
    if (!forceRefresh && cached && Date.now() - cached.fetchedAt < ttl) {
      return cached.data;
    }

    if (inflightRequests.has(cacheKey)) {
      return await inflightRequests.get(cacheKey);
    }

    const reqPromise = (async () => {
      const url = `${FUNCTION_URL}?symbol=${encodeURIComponent(cleanSym)}&timeframe=${encodeURIComponent(cleanTf)}&count=${count}`;
      const res = await fetch(url, {
        method: "GET",
        headers: {
          apikey: SB_ANON,
          "Content-Type": "application/json",
        },
      });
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

  function updateGlobalScannerStatus(isLive, symbol, timeframe) {
    const pills = document.querySelectorAll(".gfxc-scanner-pill");
    pills.forEach((pill) => {
      if (isLive) {
        pill.textContent = "PEPPERSTONE • LIVE";
        pill.style.borderColor = "rgba(16, 185, 129, 0.55)";
        pill.style.color = "#34d399";
      }
    });
    if (symbol && timeframe) {
      const activeTags = document.querySelectorAll(".gfxc-chart-slide.is-active .gfxc-receptacle-tag");
      activeTags.forEach((t) => {
        t.textContent = `PEPPERSTONE • ${symbol} • ${timeframe}`;
      });
    }
  }

  function createSlotController(slotEl) {
    const state = {
      symbol: slotEl.getAttribute("data-symbol") || "BTC/USD",
      timeframe: (slotEl.getAttribute("data-timeframe") || "H1").toUpperCase(),
      visibleCount: 54,
      targetVisibleCount: 54,
      viewOffset: 0,
      targetViewOffset: 0,
      panVelocity: 0,
      animMinP: null,
      animMaxP: null,
      animLastClose: null,
      targetLastClose: null,
      showEma: true,
      scrubActive: false,
      scrubX: -1,
      scrubY: -1,
      payload: null,
      ema20: [],
      ema50: [],
      lastCloseRecord: null,
      isVisible: false,
      pollTimer: null,
      rafId: null,
    };

    slotEl.classList.add("gfxc-ps-mounted");
    slotEl.innerHTML = `
      <div class="gfxc-ps-hud">
        <div class="gfxc-ps-hud-top">
          <div class="gfxc-ps-hud-left">
            <span class="gfxc-ps-live-dot is-loading" data-role="dot"></span>
            <span class="gfxc-ps-sym" data-role="sym">${state.symbol}</span>
            <span class="gfxc-ps-tf" data-role="tf">${state.timeframe}</span>
          </div>
          <div class="gfxc-ps-hud-right">
            <button type="button" class="gfxc-ps-btn is-active" data-act="ema">EMA</button>
            <button type="button" class="gfxc-ps-btn" data-act="zoom-in">+</button>
            <button type="button" class="gfxc-ps-btn" data-act="zoom-out">−</button>
            <button type="button" class="gfxc-ps-btn" data-act="refresh">↻</button>
          </div>
        </div>
        <div class="gfxc-ps-subrow">
          <div class="gfxc-ps-price-wrap">
            <span class="gfxc-ps-price" data-role="price">--</span>
            <span class="gfxc-ps-chg" data-role="chg"></span>
          </div>
          <div class="gfxc-ps-ohlc" data-role="ohlc">
            <span>Menghubungkan...</span>
          </div>
        </div>
      </div>
      <div class="gfxc-ps-canvas-wrap">
        <canvas class="gfxc-ps-canvas"></canvas>
        <div class="gfxc-ps-hint">Geser 1 jari • Cubit zoom • Tahan crosshair</div>
        <button type="button" class="gfxc-ps-jump-live" data-act="jump-live">Ke Terkini »</button>
        <div class="gfxc-ps-overlay" data-role="overlay">
          <div data-role="overlay-msg">Menarik candlestick ${state.symbol} (${state.timeframe})...</div>
          <button type="button" class="gfxc-ps-retry" data-act="retry" style="display:none;">Muat Ulang</button>
        </div>
      </div>
    `;

    const dotEl = slotEl.querySelector('[data-role="dot"]');
    const symEl = slotEl.querySelector('[data-role="sym"]');
    const tfEl = slotEl.querySelector('[data-role="tf"]');
    const priceEl = slotEl.querySelector('[data-role="price"]');
    const chgEl = slotEl.querySelector('[data-role="chg"]');
    const ohlcEl = slotEl.querySelector('[data-role="ohlc"]');
    const jumpLiveBtn = slotEl.querySelector('[data-act="jump-live"]');
    const overlayEl = slotEl.querySelector('[data-role="overlay"]');
    const overlayMsgEl = slotEl.querySelector('[data-role="overlay-msg"]');
    const retryBtnEl = slotEl.querySelector('[data-act="retry"]');
    const canvasWrap = slotEl.querySelector(".gfxc-ps-canvas-wrap");
    const canvas = slotEl.querySelector("canvas");
    const ctx = canvas.getContext("2d");

    let lastOhlcKey = "";
    function updateOhlcBar(candle, digits, timeframe, isScrubbing) {
      if (!candle) return;
      const key = `${candle.time}_${candle.close}_${isScrubbing ? 1 : 0}`;
      if (key === lastOhlcKey) return;
      lastOhlcKey = key;

      const isUp = candle.close >= candle.open;
      const col = isUp ? "#34d399" : "#f87171";
      const timeLabel = formatCompactTime(candle.time, timeframe, false);
      ohlcEl.innerHTML = `
        <span>${timeLabel}</span>
        <span>O:<b>${formatPrice(candle.open, digits)}</b></span>
        <span>H:<b>${formatPrice(candle.high, digits)}</b></span>
        <span>L:<b>${formatPrice(candle.low, digits)}</b></span>
        <span>C:<b style="color:${col}">${formatPrice(candle.close, digits)}</b></span>
      `;
    }

    function clampViewport() {
      const total = state.payload?.candles?.length || 60;
      state.targetVisibleCount = Math.min(Math.max(state.targetVisibleCount, 18), Math.min(160, Math.max(total, 24)));
      const maxOffset = Math.max(0, total - Math.floor(state.targetVisibleCount * 0.55));
      state.targetViewOffset = Math.min(Math.max(state.targetViewOffset, 0), maxOffset);
    }

    function renderFrame(nowMs) {
      state.rafId = requestAnimationFrame(renderFrame);
      if (!state.isVisible || !state.payload || !Array.isArray(state.payload.candles) || state.payload.candles.length === 0) {
        return;
      }

      if (Math.abs(state.panVelocity) > 0.002) {
        state.targetViewOffset += state.panVelocity;
        state.panVelocity *= 0.91;
        clampViewport();
      } else {
        state.panVelocity = 0;
      }

      state.visibleCount += (state.targetVisibleCount - state.visibleCount) * 0.24;
      state.viewOffset += (state.targetViewOffset - state.viewOffset) * 0.24;

      if (Math.abs(state.targetVisibleCount - state.visibleCount) < 0.01) state.visibleCount = state.targetVisibleCount;
      if (Math.abs(state.targetViewOffset - state.viewOffset) < 0.01) state.viewOffset = state.targetViewOffset;

      jumpLiveBtn.classList.toggle("is-visible", state.viewOffset > 2.2);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(Math.floor(rect.width), 260);
      const height = Math.max(Math.floor(rect.height), 250);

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
      state.animLastClose += (state.targetLastClose - state.animLastClose) * 0.22;

      const padTop = 12;
      const padBottom = 22;
      const padLeft = 8;
      const padRight = 64;
      const plotW = Math.max(width - padLeft - padRight, 80);
      const plotH = Math.max(height - padTop - padBottom, 80);

      const visCount = state.visibleCount;
      const stepX = plotW / visCount;
      const rightEdgeIndex = totalLen - 1 - state.viewOffset;
      const leftEdgeIndex = rightEdgeIndex - visCount + 1;

      const firstVisIdx = Math.max(0, Math.floor(leftEdgeIndex) - 1);
      const lastVisIdx = Math.min(totalLen - 1, Math.ceil(rightEdgeIndex) + 1);

      let targetMinP = Infinity;
      let targetMaxP = -Infinity;
      let maxVol = 0;

      for (let i = firstVisIdx; i <= lastVisIdx; i++) {
        const c = allCandles[i];
        const isLiveBar = i === totalLen - 1;
        const cClose = isLiveBar ? state.animLastClose : c.close;
        const cHigh = isLiveBar ? Math.max(c.high, cClose) : c.high;
        const cLow = isLiveBar ? Math.min(c.low, cClose) : c.low;

        if (cLow < targetMinP) targetMinP = cLow;
        if (cHigh > targetMaxP) targetMaxP = cHigh;
        if (c.volume > maxVol) maxVol = c.volume;

        if (state.showEma) {
          const e20 = state.ema20[i];
          const e50 = state.ema50[i];
          if (e20 !== null && e20 < targetMinP) targetMinP = e20;
          if (e20 !== null && e20 > targetMaxP) targetMaxP = e20;
          if (e50 !== null && e50 < targetMinP) targetMinP = e50;
          if (e50 !== null && e50 > targetMaxP) targetMaxP = e50;
        }
      }

      if (!Number.isFinite(targetMinP) || !Number.isFinite(targetMaxP)) return;

      const rawRange = Math.max(targetMaxP - targetMinP, Math.pow(10, -digits) * 4);
      targetMinP -= rawRange * 0.08;
      targetMaxP += rawRange * 0.08;

      if (state.animMinP === null || state.animMaxP === null) {
        state.animMinP = targetMinP;
        state.animMaxP = targetMaxP;
      } else {
        state.animMinP += (targetMinP - state.animMinP) * 0.22;
        state.animMaxP += (targetMaxP - state.animMaxP) * 0.22;
      }

      const minP = state.animMinP;
      const maxP = state.animMaxP;
      const totalRange = Math.max(maxP - minP, 1e-9);
      const priceToY = (p) => padTop + ((maxP - p) / totalRange) * plotH;
      const indexToX = (idx) => padLeft + (idx - leftEdgeIndex + 0.5) * stepX;

      // Reset transform cleanly every frame so scale never compounds
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Horizontal price grid + Y-axis labels
      ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const gridSteps = 4;
      for (let g = 0; g <= gridSteps; g++) {
        const ratio = g / gridSteps;
        const y = padTop + ratio * plotH;
        const pVal = maxP - ratio * totalRange;
        ctx.strokeStyle = "rgba(148, 163, 184, 0.1)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();

        ctx.fillStyle = "#64748b";
        ctx.fillText(formatPrice(pVal, digits), padLeft + plotW + 6, y);
      }

      // Clip plot area
      ctx.save();
      ctx.beginPath();
      ctx.rect(padLeft, padTop, plotW, plotH);
      ctx.clip();

      const bodyW = Math.max(Math.min(stepX * 0.66, 14), 2);

      // Volume bars
      if (maxVol > 0) {
        const volMaxH = plotH * 0.15;
        for (let i = firstVisIdx; i <= lastVisIdx; i++) {
          const c = allCandles[i];
          const xCenter = indexToX(i);
          const vH = (c.volume / maxVol) * volMaxH;
          const isUp = (i === totalLen - 1 ? state.animLastClose : c.close) >= c.open;
          ctx.fillStyle = isUp ? "rgba(16, 185, 129, 0.13)" : "rgba(239, 68, 68, 0.13)";
          ctx.fillRect(xCenter - bodyW / 2, padTop + plotH - vH, bodyW, vH);
        }
      }

      // Candlesticks
      for (let i = firstVisIdx; i <= lastVisIdx; i++) {
        const c = allCandles[i];
        const isLiveBar = i === totalLen - 1;
        const cClose = isLiveBar ? state.animLastClose : c.close;
        const cHigh = isLiveBar ? Math.max(c.high, cClose) : c.high;
        const cLow = isLiveBar ? Math.min(c.low, cClose) : c.low;

        const xCenter = indexToX(i);
        const isUp = cClose >= c.open;
        const color = isUp ? "#10b981" : "#ef4444";

        const yHigh = priceToY(cHigh);
        const yLow = priceToY(cLow);
        const yOpen = priceToY(c.open);
        const yClose = priceToY(cClose);

        ctx.strokeStyle = color;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(xCenter, yHigh);
        ctx.lineTo(xCenter, yLow);
        ctx.stroke();

        const topY = Math.min(yOpen, yClose);
        const rectH = Math.max(Math.abs(yClose - yOpen), 1.6);
        ctx.fillStyle = color;
        ctx.fillRect(xCenter - bodyW / 2, topY, bodyW, rectH);
      }

      // EMA 20 & EMA 50
      if (state.showEma) {
        const drawLine = (series, strokeColor) => {
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 1.45;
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

      // Live Price Line + Pulsing Beacon
      const liveClose = state.animLastClose;
      const liveY = Math.min(Math.max(priceToY(liveClose), padTop + 8), padTop + plotH - 8);
      const isLastUp = liveClose >= rawLast.open;
      const badgeBg = isLastUp ? "#10b981" : "#ef4444";

      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = badgeBg;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, liveY);
      ctx.lineTo(padLeft + plotW, liveY);
      ctx.stroke();
      ctx.restore();

      const liveX = indexToX(totalLen - 1);
      if (liveX >= padLeft && liveX <= padLeft + plotW) {
        const pulse = (Math.sin(nowMs / 260) + 1) * 0.5;
        ctx.fillStyle = isLastUp
          ? `rgba(16, 185, 129, ${0.15 + pulse * 0.25})`
          : `rgba(239, 68, 68, ${0.15 + pulse * 0.25})`;
        ctx.beginPath();
        ctx.arc(liveX, liveY, 4 + pulse * 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = badgeBg;
        ctx.beginPath();
        ctx.arc(liveX, liveY, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crosshair when scrubbing
      let activeCandle = rawLast;
      if (state.scrubActive && state.scrubX >= padLeft && state.scrubX <= padLeft + plotW) {
        const rawIdx = Math.round((state.scrubX - padLeft) / stepX - 0.5 + leftEdgeIndex);
        const clampedIdx = Math.min(Math.max(rawIdx, 0), totalLen - 1);
        activeCandle = allCandles[clampedIdx];
        const snapX = indexToX(clampedIdx);
        const snapY = priceToY(clampedIdx === totalLen - 1 ? liveClose : activeCandle.close);

        ctx.save();
        ctx.setLineDash([2, 2]);
        ctx.strokeStyle = "rgba(226, 232, 240, 0.55)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(snapX, padTop);
        ctx.lineTo(snapX, padTop + plotH);
        ctx.moveTo(padLeft, snapY);
        ctx.lineTo(padLeft + plotW, snapY);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.arc(snapX, snapY, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore(); // end plot clip

      // Live Price Badge on right Y-axis
      ctx.fillStyle = badgeBg;
      ctx.fillRect(padLeft + plotW + 2, liveY - 8, padRight - 4, 16);
      ctx.fillStyle = "#041014";
      ctx.font = "bold 10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(formatPrice(liveClose, digits), padLeft + plotW + 5, liveY);

      // Non-overlapping X-axis time labels
      ctx.fillStyle = "#64748b";
      ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const minGapPx = 74;
      const stepCandles = Math.max(1, Math.ceil(minGapPx / stepX));
      const alignedStart = Math.floor(firstVisIdx / stepCandles) * stepCandles;
      let lastLabelRight = -Infinity;
      let prevDay = -1;

      for (let i = Math.max(0, alignedStart); i <= lastVisIdx; i += stepCandles) {
        const x = indexToX(i);
        if (x < padLeft + 24 || x > padLeft + plotW - 24) continue;
        const dt = new Date(allCandles[i].time * 1000);
        const dayNum = dt.getDate();
        const showDate = state.timeframe === "D1" || (prevDay !== -1 && dayNum !== prevDay);
        prevDay = dayNum;
        const label = formatCompactTime(allCandles[i].time, state.timeframe, showDate);
        const halfW = ctx.measureText(label).width / 2;
        if (x - halfW < lastLabelRight + 8) continue;
        lastLabelRight = x + halfW;
        ctx.fillText(label, x, padTop + plotH + 5);
      }

      updateOhlcBar(activeCandle, digits, state.timeframe, state.scrubActive);
    }

    async function loadAndRender(forceRefresh = false) {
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
        state.animMinP = null;
        state.animMaxP = null;
        state.animLastClose = null;
        state.targetLastClose = null;
        dotEl.className = "gfxc-ps-live-dot is-loading";
        overlayMsgEl.textContent = `Menarik candlestick ${currentSym} (${currentTf})...`;
        retryBtnEl.style.display = "none";
        overlayEl.classList.remove("is-hidden");
      }

      try {
        const data = await fetchPepperstoneCandles(currentSym, currentTf, 180, forceRefresh);
        if ((slotEl.getAttribute("data-symbol") || state.symbol) !== currentSym) return;

        state.payload = data;
        const candles = data.candles || [];
        state.ema20 = computeEMA(candles, 20);
        state.ema50 = computeEMA(candles, 50);

        const last = candles[candles.length - 1];
        const first = candles[0];
        const digits = Number.isFinite(data.digits) ? data.digits : 2;

        dotEl.className = "gfxc-ps-live-dot";
        overlayEl.classList.add("is-hidden");

        if (last) {
          state.targetLastClose = last.close;
          priceEl.textContent = formatPrice(last.close, digits);
          if (state.lastCloseRecord !== null && last.close !== state.lastCloseRecord) {
            const cls = last.close > state.lastCloseRecord ? "tick-up" : "tick-down";
            priceEl.classList.remove("tick-up", "tick-down");
            void priceEl.offsetWidth;
            priceEl.classList.add(cls);
          }
          state.lastCloseRecord = last.close;

          if (first && first.open > 0) {
            const pct = ((last.close - first.open) / first.open) * 100;
            const sign = pct >= 0 ? "+" : "";
            chgEl.textContent = `${sign}${pct.toFixed(2)}%`;
            chgEl.className = `gfxc-ps-chg ${pct >= 0 ? "up" : "down"}`;
          }
        }

        updateGlobalScannerStatus(true, currentSym, currentTf);
      } catch (err) {
        dotEl.className = "gfxc-ps-live-dot is-error";
        overlayMsgEl.textContent = err instanceof Error ? err.message : "Gagal memuat data Pepperstone.";
        retryBtnEl.style.display = "inline-block";
        overlayEl.classList.remove("is-hidden");
      }
    }

    function startLoopAndPolling() {
      if (!state.rafId) {
        state.rafId = requestAnimationFrame(renderFrame);
      }
      if (!state.pollTimer) {
        state.pollTimer = setInterval(() => {
          if (!document.body.contains(slotEl)) {
            stopLoopAndPolling();
            return;
          }
          if (document.visibilityState !== "visible" || !state.isVisible) return;
          const chartView = document.getElementById("view-chart") || document.querySelector('[data-tab-panel="chart"]');
          if (chartView && chartView.classList.contains("hidden")) return;
          loadAndRender(true);
        }, 3500);
      }
    }

    function stopLoopAndPolling() {
      if (state.rafId) {
        cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
      if (state.pollTimer) {
        clearInterval(state.pollTimer);
        state.pollTimer = null;
      }
    }

    // Touch gestures: 1-finger pan, 2-finger pinch zoom, hold crosshair, double-tap reset
    let gestureMode = "none";
    let startX = 0;
    let startY = 0;
    let lastMoveX = 0;
    let lastMoveTime = 0;
    let startViewOffset = 0;
    let pinchStartDist = 0;
    let pinchStartVisible = 54;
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

    canvasWrap.addEventListener("touchstart", (e) => {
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
          state.targetVisibleCount = 54;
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

        const rect = canvas.getBoundingClientRect();
        holdTimer = setTimeout(() => {
          if (gestureMode === "pending") {
            gestureMode = "scrub";
            state.scrubActive = true;
            state.scrubX = t.clientX - rect.left;
            state.scrubY = t.clientY - rect.top;
          }
        }, 160);
      }
    }, { passive: false });

    canvasWrap.addEventListener("touchmove", (e) => {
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
        if (Math.abs(dy) > Math.abs(dx) * 1.25) {
          gestureMode = "none";
          return;
        }
        gestureMode = "pan";
      }

      if (gestureMode === "pan") {
        e.preventDefault();
        e.stopPropagation();
        const rect = canvas.getBoundingClientRect();
        const plotW = Math.max(rect.width - 72, 80);
        const stepX = plotW / state.visibleCount;
        const deltaCandles = dx / Math.max(stepX, 2);
        state.targetViewOffset = startViewOffset + deltaCandles;
        clampViewport();

        const now = Date.now();
        const dt = Math.max(now - lastMoveTime, 8);
        const stepDelta = (t.clientX - lastMoveX) / Math.max(stepX, 2);
        state.panVelocity = (stepDelta / dt) * 16;
        lastMoveX = t.clientX;
        lastMoveTime = now;
      } else if (gestureMode === "scrub") {
        e.preventDefault();
        e.stopPropagation();
        const rect = canvas.getBoundingClientRect();
        state.scrubX = t.clientX - rect.left;
        state.scrubY = t.clientY - rect.top;
      }
    }, { passive: false });

    const endTouch = () => {
      clearHoldTimer();
      if (gestureMode === "scrub") {
        state.scrubActive = false;
      }
      gestureMode = "none";
    };
    canvasWrap.addEventListener("touchend", endTouch, { passive: true });
    canvasWrap.addEventListener("touchcancel", endTouch, { passive: true });

    // Desktop mouse drag & wheel zoom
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
        const rect = canvas.getBoundingClientRect();
        const plotW = Math.max(rect.width - 72, 80);
        const stepX = plotW / state.visibleCount;
        state.targetViewOffset = mouseStartOffset + (e.clientX - mouseStartX) / Math.max(stepX, 2);
        clampViewport();
        return;
      }
      const rect = canvas.getBoundingClientRect();
      if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
        state.scrubActive = true;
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

    // Toolbar buttons
    slotEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-act]");
      if (!btn) return;
      const act = btn.getAttribute("data-act");
      if (act === "ema") {
        state.showEma = !state.showEma;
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
      } else if (act === "refresh" || act === "retry") {
        loadAndRender(true);
      }
    });

    const attrObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "attributes" && (m.attributeName === "data-symbol" || m.attributeName === "data-timeframe")) {
          loadAndRender(false);
          break;
        }
      }
    });
    attrObserver.observe(slotEl, { attributes: true });

    return {
      slotEl,
      setVisible(flag) {
        state.isVisible = Boolean(flag);
        if (state.isVisible) {
          loadAndRender(false);
          startLoopAndPolling();
        } else {
          stopLoopAndPolling();
        }
      },
      refresh() {
        return loadAndRender(true);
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
      const inView = rect.width > 0 && rect.right > 40 && rect.left < window.innerWidth - 40;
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
      setTimeout(syncVisibleSlots, 70);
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
