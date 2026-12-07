(() => {
  "use strict";

  const STYLE_ID = "gfxc-chart-scroll-space-v7";
  const SPACER_ID = "gfxc-chart-bottom-spacer";

  const SYMBOL_MAP = {
    "BTC/USD": "PEPPERSTONE:BTCUSD",
    "ETH/USD": "PEPPERSTONE:ETHUSD",
    "SOL/USD": "PEPPERSTONE:SOLUSD",
    "XRP/USD": "PEPPERSTONE:XRPUSD",
    "DOGE/USD": "PEPPERSTONE:DOGEUSD",
    "ADA/USD": "PEPPERSTONE:ADAUSD",
    "AVAX/USD": "PEPPERSTONE:AVAXUSD",
    "XAU/USD": "PEPPERSTONE:XAUUSD",
    "XAG/USD": "PEPPERSTONE:XAGUSD",
    "EUR/USD": "PEPPERSTONE:EURUSD",
    "GBP/USD": "PEPPERSTONE:GBPUSD",
    "USD/JPY": "PEPPERSTONE:USDJPY",
    "GBP/JPY": "PEPPERSTONE:GBPJPY",
    "EUR/JPY": "PEPPERSTONE:EURJPY",
    "AUD/USD": "PEPPERSTONE:AUDUSD",
    "USD/CAD": "PEPPERSTONE:USDCAD",
    "USD/CHF": "PEPPERSTONE:USDCHF",
    "NZD/USD": "PEPPERSTONE:NZDUSD",
    "US100": "PEPPERSTONE:NAS100",
    "NAS100": "PEPPERSTONE:NAS100",
    "US30": "PEPPERSTONE:US30",
    "US500": "PEPPERSTONE:US500",
    "GER40": "PEPPERSTONE:GER40",
    "UK100": "PEPPERSTONE:UK100",
    "AAPL": "NASDAQ:AAPL",
    "TSLA": "NASDAQ:TSLA",
    "NVDA": "NASDAQ:NVDA",
    "MSFT": "NASDAQ:MSFT",
    "AMZN": "NASDAQ:AMZN",
    "META": "NASDAQ:META",
    "GOOGL": "NASDAQ:GOOGL",
    "USOIL": "PEPPERSTONE:XTIUSD",
    "WTI": "PEPPERSTONE:XTIUSD",
    "UKOIL": "PEPPERSTONE:XBRUSD",
    "BRENT": "PEPPERSTONE:XBRUSD",
    "XTI/USD": "PEPPERSTONE:XTIUSD",
    "XBR/USD": "PEPPERSTONE:XBRUSD",
    "XNG/USD": "PEPPERSTONE:XNGUSD",
    "NATGAS": "PEPPERSTONE:XNGUSD",
    "COPPER": "PEPPERSTONE:COPPER",
    "XCU/USD": "PEPPERSTONE:COPPER",
    "COFFEE": "PEPPERSTONE:COFFEE",
    "COCOA": "PEPPERSTONE:COCOA",
    "SUGAR": "PEPPERSTONE:SUGAR",
    "WHEAT": "PEPPERSTONE:WHEAT",
    "CORN": "PEPPERSTONE:CORN"
  };

  const TF_MAP = {
    "M1": "1",
    "M5": "5",
    "M15": "15",
    "M30": "30",
    "H1": "60",
    "H4": "240",
    "D1": "D",
    "W1": "W"
  };

  let tvLoaderPromise = null;
  let ctraderMode = "LIVE";

  function injectChartStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      html, body {
        overflow-y: auto !important;
        overflow-x: hidden !important;
        -webkit-overflow-scrolling: touch !important;
        touch-action: pan-x pan-y !important;
        height: auto !important;
      }
      .gfxc-chart-scroll-parent {
        overflow-y: visible !important;
        height: auto !important;
        max-height: none !important;
        touch-action: pan-x pan-y !important;
      }
      .gfxc-chart-view-root {
        overflow-y: visible !important;
        height: auto !important;
        max-height: none !important;
        padding-bottom: 40px !important;
        touch-action: pan-x pan-y !important;
      }
      #${SPACER_ID} {
        width: 100%;
        height: 170px;
        flex-shrink: 0;
        pointer-events: none;
        display: block;
      }
      [id^="gfxc-chart-slot-"] {
        background: #090d14 !important;
      }
      [id^="gfxc-chart-slot-"] iframe {
        width: 100% !important;
        height: 100% !important;
        display: block !important;
        background: #090d14 !important;
        color-scheme: dark;
      }
    `;
    document.head.appendChild(style);
  }

  function ensureChartScrollSpace() {
    const firstSlot = document.querySelector('[id^="gfxc-chart-slot-"]');
    if (!firstSlot) return;

    let el = firstSlot.parentElement;
    let viewRoot = null;

    while (el && el !== document.body && el !== document.documentElement) {
      const cs = window.getComputedStyle(el);
      const isHorizontalCarousel =
        cs.display === "flex" &&
        el.children.length >= 2 &&
        el.scrollWidth > el.clientWidth + 40;

      if (!isHorizontalCarousel) {
        el.classList.add("gfxc-chart-scroll-parent");
        if (cs.overflowY === "hidden" || cs.overflow === "hidden") {
          el.style.overflowY = "visible";
        }
        if (cs.touchAction === "pan-x" || cs.touchAction === "none") {
          el.style.touchAction = "pan-x pan-y";
        }
        if (el.getBoundingClientRect().width >= window.innerWidth * 0.85) {
          viewRoot = el;
        }
      } else {
        el.style.touchAction = "pan-x pan-y";
      }

      el = el.parentElement;
    }

    if (viewRoot) {
      viewRoot.classList.add("gfxc-chart-view-root");
      if (!document.getElementById(SPACER_ID)) {
        const spacer = document.createElement("div");
        spacer.id = SPACER_ID;
        viewRoot.appendChild(spacer);
      }
    }
  }

  function loadTvScript() {
    if (window.TradingView) return Promise.resolve();
    if (tvLoaderPromise) return tvLoaderPromise;

    tvLoaderPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-gfxc-tv="1"]');
      if (existing) {
        existing.addEventListener("load", resolve, { once: true });
        existing.addEventListener("error", reject, { once: true });
        return;
      }
      const s = document.createElement("script");
      s.src = "https://s3.tradingview.com/tv.js";
      s.async = true;
      s.setAttribute("data-gfxc-tv", "1");
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
    return tvLoaderPromise;
  }

  function resolveSymbol(rawPair) {
    const clean = String(rawPair || "BTC/USD").trim().toUpperCase();
    if (SYMBOL_MAP[clean]) return SYMBOL_MAP[clean];
    const compact = clean.replace(/[^A-Z0-9]/g, "");
    if (!compact) return "PEPPERSTONE:XAUUSD";
    return `PEPPERSTONE:${compact}`;
  }

  function resolveInterval(rawTf) {
    const clean = String(rawTf || "M5").trim().toUpperCase();
    return TF_MAP[clean] || (/^(1|5|15|30|60|240|D|W)$/.test(clean) ? clean : "5");
  }

  function isHighlighted(btn) {
    if (!btn) return false;
    if (btn.classList.contains("active") || btn.classList.contains("selected") || btn.getAttribute("aria-pressed") === "true") {
      return true;
    }
    const cls = String(btn.className || "");
    if (/(emerald|green|teal|cyan|sky|blue)-(400|500|600)/.test(cls)) return true;
    const inlineStyle = `${btn.style.borderColor || ""} ${btn.style.background || ""} ${btn.style.backgroundColor || ""}`.toLowerCase();
    if (/#10b981|#059669|#34d399|#06b6d4|#38bdf8|#0ea5e9|16,\s*185,\s*129|6,\s*182,\s*212|56,\s*189,\s*248/.test(inlineStyle)) {
      return true;
    }
    try {
      const cs = window.getComputedStyle(btn);
      const border = cs.borderColor || "";
      const bg = cs.backgroundColor || "";
      if (/16,\s*185,\s*129|52,\s*211,\s*153|6,\s*182,\s*212|56,\s*189,\s*248|14,\s*165,\s*233/.test(`${border} ${bg}`)) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function detectSelection(slot) {
    const card = slot.parentElement || document.body;
    const buttons = Array.from(card.querySelectorAll("button"));
    const tfBtns = buttons.filter((b) => /^(M1|M5|M15|M30|H1|H4|D1|W1)$/i.test((b.textContent || "").trim()));
    const pairBtns = buttons.filter(
      (b) =>
        !tfBtns.includes(b) &&
        /^[A-Z0-9]{2,8}(\/[A-Z]{2,5})?$/i.test((b.textContent || "").trim()) &&
        !/^(AI|CS|ID|EN)$/i.test((b.textContent || "").trim())
    );

    const activePairBtn = pairBtns.find(isHighlighted) || pairBtns[0];
    const activeTfBtn = tfBtns.find(isHighlighted) || tfBtns[0];

    if (activePairBtn && activeTfBtn) {
      return {
        pair: (activePairBtn.textContent || "").trim().toUpperCase(),
        tf: (activeTfBtn.textContent || "").trim().toUpperCase()
      };
    }

    const currentText = slot.textContent || "";
    const liveHint = currentText.match(/PEPPERSTONE\s*[•·-]\s*([A-Z0-9/_-]+)\s*[•·-]\s*(M1|M5|M15|M30|H1|H4|D1|W1)/i);
    if (liveHint) {
      return {
        pair: liveHint[1].toUpperCase(),
        tf: liveHint[2].toUpperCase()
      };
    }

    return {
      pair: slot.id.includes("forex") ? "XAU/USD" : "BTC/USD",
      tf: "M5"
    };
  }

  async function renderSlot(slot, force = false) {
    if (!slot || !slot.id) return;

    const chartH = 430;
    const { pair, tf } = detectSelection(slot);
    const key = `${pair}|${tf}`;
    const hasIframe = Boolean(slot.querySelector("iframe"));
    const hasMount = Boolean(slot.querySelector(".gfxc-tv-mount"));

    if (!force && (hasIframe || hasMount) && slot.dataset.renderedKey === key) {
      return;
    }

    slot.dataset.renderedKey = key;
    slot.style.height = `${chartH}px`;
    slot.style.minHeight = `${chartH}px`;
    slot.style.padding = "0";
    slot.style.overflow = "hidden";
    slot.style.borderStyle = "solid";
    slot.style.borderColor = "rgba(52, 211, 153, 0.35)";
    slot.style.background = "#090d14";

    const frameId = `${slot.id}-tv-frame`;
    slot.innerHTML = `<div id="${frameId}" class="gfxc-tv-mount" style="width:100%;height:${chartH}px;background:#090d14;"></div>`;

    try {
      await loadTvScript();
    } catch (_) {
      slot.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:${chartH}px;padding:16px;text-align:center;font-size:12px;color:#cbd5e1;">Gagal memuat grafik Pepperstone (${pair}). Periksa jaringan lalu ketuk ulang pair.</div>`;
      delete slot.dataset.renderedKey;
      return;
    }

    if (!window.TradingView || !document.getElementById(frameId)) return;

    const isLight =
      document.body.classList.contains("theme-light") ||
      document.body.classList.contains("light") ||
      document.documentElement.classList.contains("light");

    new window.TradingView.widget({
      autosize: true,
      symbol: resolveSymbol(pair),
      interval: resolveInterval(tf),
      timezone: "Asia/Jakarta",
      theme: isLight ? "light" : "dark",
      style: "1",
      locale: "id",
      enable_publishing: false,
      hide_top_toolbar: true,
      hide_side_toolbar: true,
      allow_symbol_change: false,
      save_image: false,
      container_id: frameId
    });
  }

  function scanAndMountAll(force = false) {
    ensureChartScrollSpace();
    const slots = Array.from(document.querySelectorAll('[id^="gfxc-chart-slot-"]'));
    slots.forEach((slot) => renderSlot(slot, force));

    const badges = Array.from(document.querySelectorAll("span, div")).filter(
      (el) => !el.children.length && /^PEPPERSTONE\s*[•·-]\s*STANDBY$/i.test((el.textContent || "").trim())
    );
    badges.forEach((pill) => {
      pill.textContent = `PEPPERSTONE • ${ctraderMode}`;
      pill.style.background = "rgba(16, 185, 129, 0.22)";
      pill.style.color = "#6ee7b7";
      pill.style.borderColor = "rgba(52, 211, 153, 0.45)";
    });
  }

  async function checkCtraderStatus() {
    try {
      const res = await fetch(`./data/ctrader_status.json?t=${Math.floor(Date.now() / 60000)}`, { cache: "no-store" });
      if (res.ok) {
        const st = await res.json();
        if (st && st.status === "CONNECTED_CTRADER") {
          ctraderMode = "cTRADER LIVE";
        }
      }
    } catch (_) {}
    scanAndMountAll(false);
  }

  function boot() {
    injectChartStyles();
    checkCtraderStatus();
    scanAndMountAll(false);
    setTimeout(() => scanAndMountAll(false), 300);

    document.addEventListener("click", (e) => {
      if (e.target.closest("button, [data-tab], [data-slide]")) {
        setTimeout(() => scanAndMountAll(false), 60);
      }
    }, true);

    let timer = null;
    new MutationObserver((mutations) => {
      const hasExternalChange = mutations.some(
        (m) => !(m.target && m.target.closest && m.target.closest(".gfxc-tv-mount"))
      );
      if (!hasExternalChange) return;

      clearTimeout(timer);
      timer = setTimeout(() => scanAndMountAll(false), 80);
    }).observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
