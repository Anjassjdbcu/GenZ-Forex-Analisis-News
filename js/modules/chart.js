(() => {
  "use strict";

  const STYLE_ID = "gfxc-chart-slides-style";
  const ROOT_ID = "gfxc-chart-workspace-root";
  const TOP_GAP = 4;

  const SLIDE_CATEGORIES = [
    {
      id: "crypto",
      label: "Crypto",
      badge: "PEPPERSTONE • CRYPTO CFD",
      slotId: "gfxc-chart-slot-crypto",
      defaultSymbol: "BTC/USD",
      symbols: ["BTC/USD", "ETH/USD", "SOL/USD", "XRP/USD"],
      desc: "Wadah Chart Crypto (Pepperstone Feed) — Siap Dibangun",
    },
    {
      id: "forex",
      label: "Forex",
      badge: "PEPPERSTONE • MAJOR & CROSS FX",
      slotId: "gfxc-chart-slot-forex",
      defaultSymbol: "EUR/USD",
      symbols: ["EUR/USD", "GBP/USD", "USD/JPY", "USD/CHF"],
      desc: "Wadah Chart Forex (Pepperstone Feed) — Siap Dibangun",
    },
    {
      id: "stock",
      label: "Stock",
      badge: "PEPPERSTONE • US & GLOBAL STOCKS",
      slotId: "gfxc-chart-slot-stock",
      defaultSymbol: "NVDA.US",
      symbols: ["NVDA.US", "AAPL.US", "TSLA.US", "MSFT.US"],
      desc: "Wadah Chart Stock (Pepperstone Feed) — Siap Dibangun",
    },
    {
      id: "comoditi",
      label: "Comoditi",
      badge: "PEPPERSTONE • HARD COMMODITIES",
      slotId: "gfxc-chart-slot-comoditi",
      defaultSymbol: "XAU/USD",
      symbols: ["XAU/USD", "XAG/USD", "XPT/USD", "COPPER"],
      desc: "Wadah Chart Comoditi Logam Mulia (Pepperstone Feed) — Siap Dibangun",
    },
    {
      id: "energi",
      label: "Energi",
      badge: "PEPPERSTONE • ENERGY FUTURES",
      slotId: "gfxc-chart-slot-energi",
      defaultSymbol: "XTI/USD",
      symbols: ["XTI/USD", "XBR/USD", "XNG/USD"],
      desc: "Wadah Chart Energi Minyak & Gas (Pepperstone Feed) — Siap Dibangun",
    },
    {
      id: "soft-comoditi",
      label: "Soft Comoditi",
      badge: "PEPPERSTONE • SOFT COMMODITIES",
      slotId: "gfxc-chart-slot-soft-comoditi",
      defaultSymbol: "COCOA",
      symbols: ["COCOA", "COFFEE", "SUGAR", "COTTON"],
      desc: "Wadah Chart Soft Comoditi (Pepperstone Feed) — Siap Dibangun",
    },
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

  // Ekspos state & ID wadah ke global window agar mudah disambungkan dengan file JS lain nanti
  window.GFXCChartContainers = {
    source: "Pepperstone (cTrader Open API)",
    categories: SLIDE_CATEGORIES,
    getState: () => ({ ...chartState }),
    getSlotElement: (categoryId) =>
      document.getElementById(`gfxc-chart-slot-${categoryId}`),
  };

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #${ROOT_ID} {
        width: 100%;
        height: calc(100dvh - 54px);
        min-height: 520px;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 8px;
        overflow: hidden;
      }

      /* 1. AI CHART PATTERN SCANNER MENTOK ATAS */
      .gfxc-top-scanner-card {
        flex: 0 0 auto;
        background: linear-gradient(135deg, rgba(88, 28, 135, 0.34), rgba(30, 41, 59, 0.62));
        border: 1px solid rgba(168, 85, 247, 0.42);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border-radius: 14px;
        padding: 9px 12px;
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .gfxc-scanner-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .gfxc-scanner-title {
        font-size: 11px;
        font-weight: 900;
        letter-spacing: 0.45px;
        text-transform: uppercase;
        color: #e9d5ff;
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .gfxc-scanner-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #a855f7;
        box-shadow: 0 0 8px #a855f7;
      }
      .gfxc-scanner-pill {
        font-size: 9.5px;
        font-weight: 800;
        padding: 2px 8px;
        border-radius: 999px;
        background: rgba(168, 85, 247, 0.22);
        color: #d8b4fe;
        border: 1px solid rgba(192, 132, 252, 0.4);
        white-space: nowrap;
      }
      .gfxc-scanner-slot-box {
        border: 1px dashed rgba(192, 132, 252, 0.36);
        background: rgba(15, 23, 42, 0.35);
        border-radius: 10px;
        padding: 7px 10px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 11px;
        color: #f3e8ff;
      }
      .gfxc-scanner-slot-sub {
        font-size: 9.5px;
        opacity: 0.8;
        white-space: nowrap;
      }

      /* 2. NAVIGASI CEPAT 6 KATEGORI SLIDE */
      .gfxc-chart-cat-bar {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        gap: 6px;
        overflow-x: auto;
        scrollbar-width: none;
        padding: 1px 0;
      }
      .gfxc-chart-cat-bar::-webkit-scrollbar { display: none; }
      .gfxc-cat-tab {
        flex: 0 0 auto;
        padding: 5px 11px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 800;
        border: 1px solid rgba(255, 255, 255, 0.16);
        background: rgba(15, 23, 42, 0.42);
        color: #cbd5e1;
        cursor: pointer;
        transition: all 0.18s ease;
        white-space: nowrap;
      }
      .gfxc-cat-tab.active {
        background: linear-gradient(135deg, rgba(16, 185, 129, 0.28), rgba(6, 182, 212, 0.28));
        border-color: rgba(52, 211, 153, 0.65);
        color: #ecfdf5;
      }

      /* 3. TRACK 6 SLIDE HORIZONTAL FULL MENTOK BAWAH */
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
        padding: 12px 12px 86px 12px;
        display: flex;
        flex-direction: column;
        gap: 9px;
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
        letter-spacing: 0.3px;
      }
      .gfxc-chart-slide-sub {
        font-size: 9.8px;
        opacity: 0.8;
        margin-top: 1px;
      }
      .gfxc-pepperstone-badge {
        font-size: 9.5px;
        font-weight: 800;
        padding: 4px 8px;
        border-radius: 8px;
        background: rgba(56, 189, 248, 0.16);
        color: #7dd3fc;
        border: 1px solid rgba(56, 189, 248, 0.38);
        white-space: nowrap;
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
        padding: 3px 7px;
        border-radius: 6px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: rgba(15, 23, 42, 0.45);
        color: #cbd5e1;
        cursor: pointer;
      }
      .gfxc-sym-pill.active {
        background: rgba(16, 185, 129, 0.24);
        border-color: rgba(52, 211, 153, 0.55);
        color: #6ee7b7;
      }
      .gfxc-tf-pill.active {
        background: rgba(56, 189, 248, 0.24);
        border-color: rgba(56, 189, 248, 0.55);
        color: #7dd3fc;
      }

      /* 4. WADAH CHART DIPERLUAS (BELUM MENAMPILKAN GRAFIK) */
      .gfxc-chart-receptacle {
        flex: 1 1 auto;
        min-height: 290px;
        width: 100%;
        box-sizing: border-box;
        border: 1.5px dashed rgba(148, 163, 184, 0.38);
        border-radius: 16px;
        background: linear-gradient(160deg, rgba(16, 185, 129, 0.08), rgba(15, 23, 42, 0.42));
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
        padding: 3px 9px;
        border-radius: 999px;
        background: rgba(15, 23, 42, 0.62);
        border: 1px solid rgba(56, 189, 248, 0.35);
        color: #38bdf8;
      }
      .gfxc-receptacle-main {
        font-size: 13px;
        font-weight: 800;
        color: #f8fafc;
      }
      .gfxc-receptacle-meta {
        font-size: 10.5px;
        opacity: 0.78;
        max-width: 280px;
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

  function scheduleSyncChartLayout() {
    if (layoutRafScheduled) return;
    layoutRafScheduled = true;
    requestAnimationFrame(() => {
      layoutRafScheduled = false;
      syncChartFlushLayout();
    });
  }

  function syncChartFlushLayout() {
    const chartPanel = document.querySelector('[data-gfxc-chart-host="1"]');
    const root = document.getElementById(ROOT_ID);
    if (!chartPanel || chartPanel.offsetParent === null || !root) return;

    const headerBottom = getTopHeaderBottom();

    // Hilangkan padding/margin atas pembungkus agar AI Chart Pattern Scanner mentok ke garis bawah GenZ Forex
    let p = root.parentElement;
    while (p && p !== document.body) {
      const pRect = p.getBoundingClientRect();
      if (pRect.top > headerBottom + 2) {
        const cs = getComputedStyle(p);
        if (parseFloat(cs.paddingTop) > 0) p.style.paddingTop = "0px";
        if (parseFloat(cs.marginTop) > 0) p.style.marginTop = "0px";
      }
      p = p.parentElement;
    }

    const targetTop = headerBottom + TOP_GAP;
    const currentMarginTop = parseFloat(root.style.marginTop || "0") || 0;
    const currentRectTop = root.getBoundingClientRect().top;
    const delta = Math.round(targetTop - currentRectTop);

    if (Math.abs(delta) > 1) {
      root.style.marginTop = `${currentMarginTop + delta}px`;
    }

    // Tinggi penuh sampai mentok bawah layar (sama seperti tab News)
    const fullHeight = `${Math.max(460, Math.floor(window.innerHeight - targetTop))}px`;
    if (root.style.height !== fullHeight) {
      root.style.height = fullHeight;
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

  function renderChartWorkspace() {
    const root = document.getElementById(ROOT_ID);
    if (!root) return;

    const activeCat = SLIDE_CATEGORIES[chartState.activeSlideIndex] || SLIDE_CATEGORIES[0];
    const activeSym = chartState.selectedSymbols[activeCat.id] || activeCat.defaultSymbol;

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
          <div class="gfxc-chart-slide-head">
            <div>
              <div class="gfxc-chart-slide-title">GFXC • Wadah Chart ${escapeHtml(cat.label)} (${idx + 1}/6)</div>
              <div class="gfxc-chart-slide-sub">Geser kiri/kanan untuk pindah kategori • Sumber: Pepperstone</div>
            </div>
            <span class="gfxc-pepperstone-badge">${escapeHtml(cat.badge)}</span>
          </div>

          <div class="gfxc-toolbar-row">
            <div class="gfxc-pill-group">${symPillsHtml}</div>
            <div class="gfxc-pill-group">${tfPillsHtml}</div>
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
            <div class="gfxc-receptacle-meta">
              Container ID: <code>#${escapeHtml(cat.slotId)}</code> • Siap diisi mesin candlestick &amp; indikator Pepperstone pada tahap berikutnya.
            </div>
          </div>
        </section>
      `;
    }).join("");

    root.innerHTML = `
      <div id="gfxc-ai-pattern-scanner-top" class="gfxc-top-scanner-card">
        <div class="gfxc-scanner-head">
          <div class="gfxc-scanner-title">
            <span class="gfxc-scanner-dot"></span>
            <span>AI CHART PATTERN SCANNER</span>
          </div>
          <span class="gfxc-scanner-pill">PEPPERSTONE • STANDBY</span>
        </div>
        <div class="gfxc-scanner-slot-box">
          <span id="gfxc-scanner-active-target">[ Slot Deteksi Pola AI • ${escapeHtml(activeCat.label)}: ${escapeHtml(activeSym)} (${escapeHtml(chartState.activeTimeframe)}) ]</span>
          <span class="gfxc-scanner-slot-sub">6 Kategori Siap</span>
        </div>
      </div>

      <div class="gfxc-chart-cat-bar" role="tablist" aria-label="Kategori Wadah Chart">
        ${categoryTabsHtml}
      </div>

      <div class="gfxc-chart-slides-track" id="gfxc-chart-slides-track">
        ${slidesHtml}
      </div>
    `;

    bindWorkspaceEvents();
    scheduleSyncChartLayout();
  }

  function bindWorkspaceEvents() {
    const root = document.getElementById(ROOT_ID);
    if (!root) return;

    const track = root.querySelector("#gfxc-chart-slides-track");
    const catTabs = Array.from(root.querySelectorAll(".gfxc-cat-tab"));

    catTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-slide-idx") || 0);
        chartState.activeSlideIndex = idx;
        catTabs.forEach((t, i) => t.classList.toggle("active", i === idx));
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
          clearTimeout(scrollDebounce);
          scrollDebounce = setTimeout(() => {
            const width = track.clientWidth || 1;
            const idx = Math.min(
              SLIDE_CATEGORIES.length - 1,
              Math.max(0, Math.round(track.scrollLeft / width))
            );
            if (idx !== chartState.activeSlideIndex) {
              chartState.activeSlideIndex = idx;
              catTabs.forEach((t, i) => t.classList.toggle("active", i === idx));
              updateScannerInfoBar();
            }
          }, 70);
        },
        { passive: true }
      );
    }

    root.querySelectorAll(".gfxc-sym-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        const catId = btn.getAttribute("data-cat-id");
        const sym = btn.getAttribute("data-symbol");
        if (!catId || !sym) return;
        chartState.selectedSymbols[catId] = sym;
        const keepScrollLeft = track ? track.scrollLeft : 0;
        renderChartWorkspace();
        const newTrack = document.getElementById("gfxc-chart-slides-track");
        if (newTrack) newTrack.scrollLeft = keepScrollLeft;
      });
    });

    root.querySelectorAll(".gfxc-tf-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tf = btn.getAttribute("data-tf");
        if (!tf) return;
        chartState.activeTimeframe = tf;
        const keepScrollLeft = track ? track.scrollLeft : 0;
        renderChartWorkspace();
        const newTrack = document.getElementById("gfxc-chart-slides-track");
        if (newTrack) newTrack.scrollLeft = keepScrollLeft;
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
      const chartPanel = findChartContainer();
      if (!chartPanel) return;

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
