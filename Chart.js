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
