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

  if (window.__GFXC_PEPPERSTONE_ENGINE_LOADED__) return;
  window.__GFXC_PEPPERSTONE_ENGINE_LOADED__ = true;

  const SB_URL = "https://hirlvprzhpdypjuzfsta.supabase.co";
  const SB_ANON = "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T";
  const FUNCTION_URL = `${SB_URL}/functions/v1/pepperstone-chart`;
  const ENGINE_STYLE_ID = "gfxc-pepperstone-live-chart-style";

  const CACHE_TTL_MS = {
    M1: 6000,
    M5: 12000,
    M15: 20000,
    M30: 25000,
    H1: 35000,
    H4: 60000,
    D1: 120000,
  };

  const candleCache = new Map();
  const inflightRequests = new Map();
  const slotControllers = new Map();

  function injectStyles() {
    if (document.getElementById(ENGINE_STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = ENGINE_STYLE_ID;
    style.textContent = `
      .gfxc-chart-receptacle.gfxc-ps-mounted {
        padding: 0 !important;
        overflow: hidden !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: stretch !important;
        align-items: stretch !important;
        border-style: solid !important;
        border-color: rgba(16, 185, 129, 0.28) !important;
        background: linear-gradient(180deg, rgba(10, 15, 26, 0.96) 0%, rgba(7, 11, 19, 0.99) 100%) !important;
        min-height: 315px !important;
        position: relative !important;
        touch-action: pan-y;
      }
      .gfxc-ps-hud {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        padding: 8px 10px 6px;
        border-bottom: 1px solid rgba(148, 163, 184, 0.12);
        background: rgba(15, 23, 42, 0.72);
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 11px;
        z-index: 2;
      }
      .gfxc-ps-hud-left, .gfxc-ps-hud-right {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .gfxc-ps-live-dot {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        background: #10b981;
        box-shadow: 0 0 8px #10b981;
        display: inline-block;
        flex-shrink: 0;
      }
      .gfxc-ps-live-dot.is-loading {
        background: #f59e0b;
        box-shadow: 0 0 8px #f59e0b;
      }
      .gfxc-ps-live-dot.is-error {
        background: #ef4444;
        box-shadow: 0 0 8px #ef4444;
      }
      .gfxc-ps-sym {
        font-weight: 700;
        color: #f8fafc;
        letter-spacing: 0.02em;
      }
      .gfxc-ps-tf {
        padding: 1px 5px;
        border-radius: 4px;
        background: rgba(56, 189, 248, 0.16);
        color: #38bdf8;
        font-weight: 700;
        font-size: 10px;
      }
      .gfxc-ps-price {
        font-weight: 800;
        font-size: 12px;
        color: #f8fafc;
        padding: 1px 6px;
        border-radius: 4px;
        transition: background-color 0.25s ease, color 0.25s ease;
      }
      .gfxc-ps-price.tick-up {
        background: rgba(16, 185, 129, 0.24);
        color: #34d399;
      }
      .gfxc-ps-price.tick-down {
        background: rgba(239, 68, 68, 0.24);
        color: #f87171;
      }
      .gfxc-ps-chg {
        font-size: 10px;
        font-weight: 700;
      }
      .gfxc-ps-chg.up { color: #34d399; }
      .gfxc-ps-chg.down { color: #f87171; }
      .gfxc-ps-ohlc {
        width: 100%;
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        font-size: 10px;
        color: #94a3b8;
        padding-top: 2px;
      }
      .gfxc-ps-ohlc b {
        color: #e2e8f0;
        font-weight: 600;
      }
      .gfxc-ps-btn {
        appearance: none;
        border: 1px solid rgba(148, 163, 184, 0.24);
        background: rgba(30, 41, 59, 0.8);
        color: #cbd5e1;
        border-radius: 5px;
        padding: 2px 6px;
        font-size: 10px;
        font-weight: 700;
        cursor: pointer;
        line-height: 1.3;
      }
      .gfxc-ps-btn.is-active {
        border-color: rgba(56, 189, 248, 0.6);
        background: rgba(14, 165, 233, 0.2);
        color: #7dd3fc;
      }
      .gfxc-ps-canvas-wrap {
        position: relative;
        flex: 1 1 auto;
        width: 100%;
        min-height: 255px;
      }
      .gfxc-ps-canvas {
        display: block;
        width: 100%;
        height: 255px;
        cursor: crosshair;
      }
      .gfxc-ps-overlay {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 16px;
        text-align: center;
        background: rgba(7, 11, 19, 0.78);
        color: #cbd5e1;
        font-size: 12px;
        z-index: 3;
      }
      .gfxc-ps-overlay.is-hidden {
        display: none;
      }
      .gfxc-ps-retry {
        border: 1px solid rgba(16, 185, 129, 0.5);
        background: rgba(16, 185, 129, 0.16);
        color: #6ee7b7;
        border-radius: 6px;
        padding: 5px 12px;
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
      }
    `;
    document.head.appendChild(style);
  }

  function formatPrice(val, digits) {
    if (!Number.isFinite(val)) return "-";
    const d = Number.isFinite(digits) ? Math.min(Math.max(digits, 0), 8) : 2;
    return val.toLocaleString("en-US", {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });
  }

  function formatCandleTime(unixSec, timeframe) {
    const dt = new Date(unixSec * 1000);
    const pad = (n) => String(n).padStart(2, "0");
    const day = pad(dt.getDate());
    const mon = pad(dt.getMonth() + 1);
    const hr = pad(dt.getHours());
    const min = pad(dt.getMinutes());
    if (timeframe === "D1") return `${day}/${mon}`;
    return `${day}/${mon} ${hr}:${min}`;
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

  async function fetchPepperstoneCandles(symbol, timeframe, count = 140, forceRefresh = false) {
    const cleanSym = String(symbol || "BTC/USD").trim();
    const cleanTf = String(timeframe || "H1").trim().toUpperCase();
    const cacheKey = `${cleanSym}__${cleanTf}`;
    const ttl = CACHE_TTL_MS[cleanTf] || 25000;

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
      visibleCount: 64,
      showEma: true,
      hoverIndex: -1,
      payload: null,
      lastClose: null,
      isVisible: false,
      timer: null,
    };

    slotEl.classList.add("gfxc-ps-mounted");
    slotEl.innerHTML = `
      <div class="gfxc-ps-hud">
        <div class="gfxc-ps-hud-left">
          <span class="gfxc-ps-live-dot is-loading" data-role="dot"></span>
          <span class="gfxc-ps-sym" data-role="sym">${state.symbol}</span>
          <span class="gfxc-ps-tf" data-role="tf">${state.timeframe}</span>
          <span class="gfxc-ps-price" data-role="price">--</span>
          <span class="gfxc-ps-chg" data-role="chg"></span>
        </div>
        <div class="gfxc-ps-hud-right">
          <button type="button" class="gfxc-ps-btn is-active" data-act="ema" title="Toggle EMA 20/50">EMA</button>
          <button type="button" class="gfxc-ps-btn" data-act="zoom-in" title="Perbesar Candle">+</button>
          <button type="button" class="gfxc-ps-btn" data-act="zoom-out" title="Perkecil Candle">-</button>
          <button type="button" class="gfxc-ps-btn" data-act="refresh" title="Segarkan Harga">↻</button>
        </div>
        <div class="gfxc-ps-ohlc" data-role="ohlc">
          <span>Menghubungkan ke server Pepperstone Live...</span>
        </div>
      </div>
      <div class="gfxc-ps-canvas-wrap">
        <canvas class="gfxc-ps-canvas"></canvas>
        <div class="gfxc-ps-overlay" data-role="overlay">
          <div data-role="overlay-msg">Menarik candlestick real-time ${state.symbol} (${state.timeframe})...</div>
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
    const overlayEl = slotEl.querySelector('[data-role="overlay"]');
    const overlayMsgEl = slotEl.querySelector('[data-role="overlay-msg"]');
    const retryBtnEl = slotEl.querySelector('[data-act="retry"]');
    const canvas = slotEl.querySelector("canvas");
    const ctx = canvas.getContext("2d");

    function updateOhlcBar(candle, digits, timeframe) {
      if (!candle) return;
      const isUp = candle.close >= candle.open;
      const col = isUp ? "#34d399" : "#f87171";
      ohlcEl.innerHTML = `
        <span><b>${formatCandleTime(candle.time, timeframe)}</b></span>
        <span>O:<b>${formatPrice(candle.open, digits)}</b></span>
        <span>H:<b>${formatPrice(candle.high, digits)}</b></span>
        <span>L:<b>${formatPrice(candle.low, digits)}</b></span>
        <span>C:<b style="color:${col}">${formatPrice(candle.close, digits)}</b></span>
      `;
    }

    function drawChart() {
      const payload = state.payload;
      if (!payload || !Array.isArray(payload.candles) || payload.candles.length === 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(Math.floor(rect.width), 260);
      const height = Math.max(Math.floor(rect.height), 240);

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const allCandles = payload.candles;
      const ema20All = state.showEma ? computeEMA(allCandles, 20) : [];
      const ema50All = state.showEma ? computeEMA(allCandles, 50) : [];

      const count = Math.min(state.visibleCount, allCandles.length);
      const startIdx = allCandles.length - count;
      const candles = allCandles.slice(startIdx);
      const ema20 = ema20All.slice(startIdx);
      const ema50 = ema50All.slice(startIdx);
      const digits = Number.isFinite(payload.digits) ? payload.digits : 2;

      const padTop = 12;
      const padBottom = 22;
      const padLeft = 8;
      const padRight = 64;
      const plotW = Math.max(width - padLeft - padRight, 80);
      const plotH = Math.max(height - padTop - padBottom, 80);

      let minP = Infinity;
      let maxP = -Infinity;
      let maxVol = 0;

      for (let i = 0; i < candles.length; i++) {
        const c = candles[i];
        if (c.low < minP) minP = c.low;
        if (c.high > maxP) maxP = c.high;
        if (c.volume > maxVol) maxVol = c.volume;
        if (state.showEma) {
          if (ema20[i] !== null && ema20[i] < minP) minP = ema20[i];
          if (ema20[i] !== null && ema20[i] > maxP) maxP = ema20[i];
          if (ema50[i] !== null && ema50[i] < minP) minP = ema50[i];
          if (ema50[i] !== null && ema50[i] > maxP) maxP = ema50[i];
        }
      }

      if (!Number.isFinite(minP) || !Number.isFinite(maxP)) {
        ctx.restore();
        return;
      }

      const range = Math.max(maxP - minP, Math.pow(10, -digits) * 4);
      minP -= range * 0.08;
      maxP += range * 0.08;
      const totalRange = maxP - minP;

      const priceToY = (p) => padTop + ((maxP - p) / totalRange) * plotH;

      // Grid horizontal + label harga sumbu Y
      ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const gridSteps = 4;
      for (let g = 0; g <= gridSteps; g++) {
        const ratio = g / gridSteps;
        const y = padTop + ratio * plotH;
        const pVal = maxP - ratio * totalRange;
        ctx.strokeStyle = "rgba(148, 163, 184, 0.11)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();

        ctx.fillStyle = "#64748b";
        ctx.fillText(formatPrice(pVal, digits), padLeft + plotW + 6, y);
      }

      const stepX = plotW / candles.length;
      const bodyW = Math.max(Math.min(stepX * 0.66, 12), 2);

      // Volume bars halus di dasar grafik
      if (maxVol > 0) {
        const volMaxH = plotH * 0.16;
        for (let i = 0; i < candles.length; i++) {
          const c = candles[i];
          const xCenter = padLeft + (i + 0.5) * stepX;
          const vH = (c.volume / maxVol) * volMaxH;
          ctx.fillStyle = c.close >= c.open
            ? "rgba(16, 185, 129, 0.14)"
            : "rgba(239, 68, 68, 0.14)";
          ctx.fillRect(xCenter - bodyW / 2, padTop + plotH - vH, bodyW, vH);
        }
      }

      // Candlestick wicks & bodies
      for (let i = 0; i < candles.length; i++) {
        const c = candles[i];
        const xCenter = padLeft + (i + 0.5) * stepX;
        const isUp = c.close >= c.open;
        const color = isUp ? "#10b981" : "#ef4444";

        const yHigh = priceToY(c.high);
        const yLow = priceToY(c.low);
        const yOpen = priceToY(c.open);
        const yClose = priceToY(c.close);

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

      // Garis EMA 20 & EMA 50
      if (state.showEma) {
        const drawLine = (series, strokeColor) => {
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          let started = false;
          for (let i = 0; i < series.length; i++) {
            const v = series[i];
            if (v === null) continue;
            const x = padLeft + (i + 0.5) * stepX;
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
        drawLine(ema20, "#38bdf8");
        drawLine(ema50, "#f59e0b");
      }

      // Label waktu sumbu X
      ctx.fillStyle = "#64748b";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const labelEvery = Math.max(Math.floor(candles.length / 4), 1);
      for (let i = 0; i < candles.length; i += labelEvery) {
        const x = padLeft + (i + 0.5) * stepX;
        ctx.fillText(formatCandleTime(candles[i].time, state.timeframe), x, padTop + plotH + 5);
      }

      // Garis harga terakhir (Live Price Line)
      const last = candles[candles.length - 1];
      const lastY = Math.min(Math.max(priceToY(last.close), padTop + 6), padTop + plotH - 6);
      const isLastUp = last.close >= last.open;
      const badgeBg = isLastUp ? "#10b981" : "#ef4444";

      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = badgeBg;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, lastY);
      ctx.lineTo(padLeft + plotW, lastY);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = badgeBg;
      ctx.fillRect(padLeft + plotW + 2, lastY - 8, padRight - 4, 16);
      ctx.fillStyle = "#041014";
      ctx.font = "bold 10px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(formatPrice(last.close, digits), padLeft + plotW + 5, lastY);

      // Crosshair sentuh/hover
      if (state.hoverIndex >= 0 && state.hoverIndex < candles.length) {
        const hc = candles[state.hoverIndex];
        const hx = padLeft + (state.hoverIndex + 0.5) * stepX;
        const hy = priceToY(hc.close);

        ctx.save();
        ctx.setLineDash([2, 2]);
        ctx.strokeStyle = "rgba(226, 232, 240, 0.55)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, padTop);
        ctx.lineTo(hx, padTop + plotH);
        ctx.moveTo(padLeft, hy);
        ctx.lineTo(padLeft + plotW, hy);
        ctx.stroke();
        ctx.restore();

        updateOhlcBar(hc, digits, state.timeframe);
      } else {
        updateOhlcBar(last, digits, state.timeframe);
      }

      ctx.restore();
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
        state.hoverIndex = -1;
        dotEl.className = "gfxc-ps-live-dot is-loading";
        overlayMsgEl.textContent = `Menarik candlestick Pepperstone ${currentSym} (${currentTf})...`;
        retryBtnEl.style.display = "none";
        overlayEl.classList.remove("is-hidden");
      }

      try {
        const data = await fetchPepperstoneCandles(currentSym, currentTf, 150, forceRefresh);
        if ((slotEl.getAttribute("data-symbol") || state.symbol) !== currentSym) return;

        state.payload = data;
        const candles = data.candles || [];
        const last = candles[candles.length - 1];
        const first = candles[0];
        const digits = Number.isFinite(data.digits) ? data.digits : 2;

        dotEl.className = "gfxc-ps-live-dot";
        overlayEl.classList.add("is-hidden");

        if (last) {
          priceEl.textContent = formatPrice(last.close, digits);
          if (state.lastClose !== null && last.close !== state.lastClose) {
            const cls = last.close > state.lastClose ? "tick-up" : "tick-down";
            priceEl.classList.remove("tick-up", "tick-down");
            void priceEl.offsetWidth;
            priceEl.classList.add(cls);
          }
          state.lastClose = last.close;

          if (first && first.open > 0) {
            const pct = ((last.close - first.open) / first.open) * 100;
            const sign = pct >= 0 ? "+" : "";
            chgEl.textContent = `${sign}${pct.toFixed(2)}%`;
            chgEl.className = `gfxc-ps-chg ${pct >= 0 ? "up" : "down"}`;
          }
        }

        updateGlobalScannerStatus(true, currentSym, currentTf);
        drawChart();
      } catch (err) {
        dotEl.className = "gfxc-ps-live-dot is-error";
        overlayMsgEl.textContent = err instanceof Error ? err.message : "Gagal memuat data Pepperstone.";
        retryBtnEl.style.display = "inline-block";
        overlayEl.classList.remove("is-hidden");
      }
    }

    function startPolling() {
      if (state.timer) return;
      state.timer = setInterval(() => {
        if (!document.body.contains(slotEl)) {
          stopPolling();
          return;
        }
        if (document.visibilityState !== "visible" || !state.isVisible) return;
        const chartView = document.getElementById("view-chart") || document.querySelector('[data-tab-panel="chart"]');
        if (chartView && chartView.classList.contains("hidden")) return;
        loadAndRender(true);
      }, 4500);
    }

    function stopPolling() {
      if (state.timer) {
        clearInterval(state.timer);
        state.timer = null;
      }
    }

    // Touch & pointer scrubbing
    function handlePointer(clientX) {
      if (!state.payload || !Array.isArray(state.payload.candles)) return;
      const rect = canvas.getBoundingClientRect();
      const padLeft = 8;
      const padRight = 64;
      const plotW = Math.max(rect.width - padLeft - padRight, 80);
      const relX = clientX - rect.left - padLeft;
      const count = Math.min(state.visibleCount, state.payload.candles.length);
      if (relX < 0 || relX > plotW || count <= 0) {
        state.hoverIndex = -1;
      } else {
        state.hoverIndex = Math.min(Math.max(Math.floor((relX / plotW) * count), 0), count - 1);
      }
      drawChart();
    }

    canvas.addEventListener("mousemove", (e) => handlePointer(e.clientX));
    canvas.addEventListener("mouseleave", () => {
      state.hoverIndex = -1;
      drawChart();
    });
    canvas.addEventListener("touchstart", (e) => {
      if (e.touches && e.touches[0]) handlePointer(e.touches[0].clientX);
    }, { passive: true });
    canvas.addEventListener("touchmove", (e) => {
      if (e.touches && e.touches[0]) handlePointer(e.touches[0].clientX);
    }, { passive: true });
    canvas.addEventListener("touchend", () => {
      state.hoverIndex = -1;
      drawChart();
    }, { passive: true });

    // Toolbar buttons
    slotEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-act]");
      if (!btn) return;
      const act = btn.getAttribute("data-act");
      if (act === "ema") {
        state.showEma = !state.showEma;
        btn.classList.toggle("is-active", state.showEma);
        drawChart();
      } else if (act === "zoom-in") {
        state.visibleCount = Math.max(24, state.visibleCount - 16);
        drawChart();
      } else if (act === "zoom-out") {
        state.visibleCount = Math.min(150, state.visibleCount + 16);
        drawChart();
      } else if (act === "refresh" || act === "retry") {
        loadAndRender(true);
      }
    });

    // Observe attribute changes (data-symbol, data-timeframe)
    const attrObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "attributes" && (m.attributeName === "data-symbol" || m.attributeName === "data-timeframe")) {
          loadAndRender(false);
          break;
        }
      }
    });
    attrObserver.observe(slotEl, { attributes: true });

    // Responsive redraw
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => drawChart());
      ro.observe(canvas);
    }

    return {
      slotEl,
      setVisible(flag) {
        state.isVisible = Boolean(flag);
        if (state.isVisible) {
          loadAndRender(false);
          startPolling();
        } else {
          stopPolling();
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

  function mountAllReceptacles() {
    injectStyles();
    setupVisibilityObserver();

    const slots = document.querySelectorAll(".gfxc-chart-receptacle");
    slots.forEach((slotEl, idx) => {
      if (!slotControllers.has(slotEl)) {
        const ctrl = createSlotController(slotEl);
        slotControllers.set(slotEl, ctrl);
        if (io) {
          io.observe(slotEl);
        }
        if (idx === 0) {
          ctrl.setVisible(true);
        }
      }
    });
  }

  function bootPepperstoneCharts() {
    mountAllReceptacles();

    const bodyObserver = new MutationObserver(() => {
      const unmounted = document.querySelector(".gfxc-chart-receptacle:not(.gfxc-ps-mounted)");
      if (unmounted) mountAllReceptacles();
    });
    if (document.body) {
      bodyObserver.observe(document.body, { childList: true, subtree: true });
    }

    // Sinkronisasi tambahan saat tombol symbol / timeframe diklik
    document.addEventListener("click", (e) => {
      const pill = e.target.closest("[data-sym], [data-tf], .gfxc-chart-cat-btn");
      if (!pill) return;
      setTimeout(() => {
        mountAllReceptacles();
        slotControllers.forEach((ctrl) => {
          const rect = ctrl.slotEl.getBoundingClientRect();
          const inView = rect.width > 0 && rect.right > 40 && rect.left < window.innerWidth - 40;
          ctrl.setVisible(inView);
        });
      }, 60);
    });
  }

  window.GFXC_PEPPERSTONE_CHART = {
    mountAll: mountAllReceptacles,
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
