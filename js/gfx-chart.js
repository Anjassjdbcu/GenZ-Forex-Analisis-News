(() => {
  "use strict";

  const STYLE_ID = "gfxc-chart-v9-style";
  const TAIL_ID = "gfxc-chart-tail-spacer";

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
    "M1": { tv: "1", mins: 1 },
    "M5": { tv: "5", mins: 5 },
    "M15": { tv: "15", mins: 15 },
    "M30": { tv: "30", mins: 30 },
    "H1": { tv: "60", mins: 60 },
    "H4": { tv: "240", mins: 240 },
    "D1": { tv: "D", mins: 1440 },
    "W1": { tv: "W", mins: 10080 }
  };

  let tvLoaderPromise = null;
  let ctraderMode = "LIVE";
  let clockTimer = null;

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      html, body {
        overflow-y: auto !important;
        overflow-x: hidden !important;
        -webkit-overflow-scrolling: touch !important;
        height: auto !important;
      }
      .gfxc-chart-scroll-host {
        overflow-y: auto !important;
        height: auto !important;
        max-height: none !important;
        padding-bottom: 220px !important;
      }
      .gfxc-chart-flow-box {
        overflow-y: visible !important;
        height: auto !important;
        max-height: none !important;
      }
      #${TAIL_ID} {
        display: block !important;
        width: 100% !important;
        height: 220px !important;
        min-height: 220px !important;
        flex: 0 0 220px !important;
        pointer-events: none !important;
      }
      [id^="gfxc-chart-slot-"] {
        position: relative !important;
        background: #090d14 !important;
        overflow: hidden !important;
      }
      .gfxc-candle-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        height: 28px;
        padding: 0 10px;
        background: #0d131f;
        border-bottom: 1px solid rgba(52, 211, 153, 0.18);
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 10.5px;
        color: #cbd5e1;
        white-space: nowrap;
        overflow: hidden;
      }
      .gfxc-candle-bar .gfxc-cd-pill {
        padding: 2px 7px;
        border-radius: 6px;
        background: rgba(16, 185, 129, 0.16);
        border: 1px solid rgba(52, 211, 153, 0.35);
        color: #6ee7b7;
        font-weight: 700;
      }
      .gfxc-tv-stage {
        position: relative;
        width: 100%;
        height: 417px;
        background: #090d14;
      }
      .gfxc-tv-frame {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        background: #090d14;
      }
      .gfxc-tv-frame iframe {
        width: 100% !important;
        height: 100% !important;
        display: block !important;
        background: #090d14 !important;
        color-scheme: dark;
      }
      .gfxc-tv-logo-guard {
        position: absolute;
        left: 6px;
        bottom: 28px;
        width: 46px;
        height: 46px;
        border-radius: 50%;
        z-index: 25;
        background: transparent;
        pointer-events: auto;
      }
    `;
    document.head.appendChild(style);
  }

  function ensureChartPageScrollable() {
    const firstSlot = document.querySelector('[id^="gfxc-chart-slot-"]');
    if (!firstSlot) return;

    let el = firstSlot.parentElement;
    let pageHost = null;

    while (el && el !== document.body && el !== document.documentElement) {
      const cs = window.getComputedStyle(el);
      const isHorizontalTrack =
        (cs.display === "flex" || cs.display === "grid") &&
        el.children.length >= 2 &&
        el.scrollWidth > el.clientWidth + 40;

      if (!isHorizontalTrack) {
        el.classList.add("gfxc-chart-flow-box");
        if (el.getBoundingClientRect().width >= window.innerWidth * 0.85) {
          pageHost = el;
        }
      }
      el = el.parentElement;
    }

    if (pageHost && pageHost !== document.body) {
      pageHost.classList.add("gfxc-chart-scroll-host");
      if (!document.getElementById(TAIL_ID)) {
        const tail = document.createElement("div");
        tail.id = TAIL_ID;
        pageHost.appendChild(tail);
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

  function resolveTfMeta(rawTf) {
    const clean = String(rawTf || "H1").trim().toUpperCase();
    return TF_MAP[clean] || { tv: "60", mins: 60 };
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function formatWibClock(ms) {
    const d = new Date(ms);
    return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
  }

  function computeCandleTiming(tfCode) {
    const meta = resolveTfMeta(tfCode);
    const wibNowMs = Date.now() + 7 * 3600 * 1000;
    const wibDate = new Date(wibNowMs);
    const nowText = `${pad2(wibDate.getUTCHours())}:${pad2(wibDate.getUTCMinutes())}:${pad2(wibDate.getUTCSeconds())} WIB`;

    if (meta.mins >= 10080) {
      const dayOfWeek = (wibDate.getUTCDay() + 6) % 7;
      const startOfDay = Date.UTC(wibDate.getUTCFullYear(), wibDate.getUTCMonth(), wibDate.getUTCDate());
      const openMs = startOfDay - dayOfWeek * 86400000;
      const closeMs = openMs + 7 * 86400000;
      const remSec = Math.max(0, Math.floor((closeMs - wibNowMs) / 1000));
      const h = Math.floor(remSec / 3600);
      const m = Math.floor((remSec % 3600) / 60);
      const s = remSec % 60;
      return {
        openText: "Sen 00:00",
        closeText: "Sen 00:00",
        countdownText: `${h}j ${pad2(m)}m ${pad2(s)}d`,
        nowText
      };
    }

    const periodMs = meta.mins * 60 * 1000;
    const openMs = Math.floor(wibNowMs / periodMs) * periodMs;
    const closeMs = openMs + periodMs;
    const remSec = Math.max(0, Math.floor((closeMs - wibNowMs) / 1000));
    const h = Math.floor(remSec / 3600);
    const m = Math.floor((remSec % 3600) / 60);
    const s = remSec % 60;
    const countdownText = h > 0 ? `${pad2(h)}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;

    return {
      openText: formatWibClock(openMs),
      closeText: formatWibClock(closeMs),
      countdownText,
      nowText
    };
  }

  function updateAllCandleBars() {
    const bars = document.querySelectorAll(".gfxc-candle-bar[data-tf]");
    bars.forEach((bar) => {
      const tf = bar.dataset.tf || "H1";
      const t = computeCandleTiming(tf);
      const ocEl = bar.querySelector(".gfxc-oc-text");
      const cdEl = bar.querySelector(".gfxc-cd-pill");
      const clkEl = bar.querySelector(".gfxc-wib-clock");
      if (ocEl) ocEl.textContent = `Buka ${t.openText} • Tutup ${t.closeText}`;
      if (cdEl) cdEl.textContent = `Tutup ${t.countdownText}`;
      if (clkEl) clkEl.textContent = t.nowText;
    });
  }

  function startClockLoop() {
    if (clockTimer) return;
    clockTimer = setInterval(updateAllCandleBars, 1000);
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
      tf: "H1"
    };
  }

  function isSlotNearViewport(slot) {
    const rect = slot.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    const vw = window.innerWidth || 400;
    return rect.right > -vw * 0.5 && rect.left < vw * 1.5;
  }

  function ensureSlotShell(slot) {
    slot.style.height = "445px";
    slot.style.minHeight = "445px";
    slot.style.padding = "0";
    slot.style.borderStyle = "solid";
    slot.style.borderColor = "rgba(52, 211, 153, 0.35)";
    slot.style.background = "#090d14";

    let bar = slot.querySelector(".gfxc-candle-bar");
    let stage = slot.querySelector(".gfxc-tv-stage");
    if (!bar || !stage) {
      slot.innerHTML = `
        <div class="gfxc-candle-bar" data-tf="H1">
          <span class="gfxc-oc-text">Buka --:-- • Tutup --:--</span>
          <span class="gfxc-cd-pill">Tutup --:--</span>
          <span class="gfxc-wib-clock">--:--:-- WIB</span>
        </div>
        <div class="gfxc-tv-stage">
          <div class="gfxc-tv-logo-guard" aria-hidden="true"></div>
        </div>
      `;
      bar = slot.querySelector(".gfxc-candle-bar");
      stage = slot.querySelector(".gfxc-tv-stage");
    }
    return { bar, stage };
  }

  async function renderSlot(slot, force = false) {
    if (!slot || !slot.id) return;

    const { bar, stage } = ensureSlotShell(slot);
    const { pair, tf } = detectSelection(slot);
    const key = `${pair}|${tf}`;

    bar.dataset.tf = tf;
    updateAllCandleBars();

    const cachedFrames = Array.from(stage.querySelectorAll(".gfxc-tv-frame"));
    const existingFrame = cachedFrames.find((f) => f.dataset.key === key);

    if (!force && existingFrame) {
      cachedFrames.forEach((f) => {
        f.style.display = f === existingFrame ? "block" : "none";
      });
      slot.dataset.renderedKey = key;
      return;
    }

    // Tunda render slide tersembunyi di luar layar agar slide aktif memuat secepat mungkin tanpa rebutan CPU/jaringan
    if (!force && !isSlotNearViewport(slot) && cachedFrames.length === 0) {
      return;
    }

    // Batasi maksimal 3 cache frame per slot agar memori HP tetap ringan
    if (cachedFrames.length >= 3) {
      const oldest = cachedFrames.find((f) => f.dataset.key !== key);
      if (oldest) oldest.remove();
    }

    cachedFrames.forEach((f) => {
      f.style.display = "none";
    });

    const safeId = `${slot.id}-${pair.replace(/[^A-Z0-9]/g, "")}-${tf}-${Date.now().toString(36)}`;
    const frameDiv = document.createElement("div");
    frameDiv.id = safeId;
    frameDiv.className = "gfxc-tv-frame";
    frameDiv.dataset.key = key;
    frameDiv.style.display = "block";
    stage.insertBefore(frameDiv, stage.querySelector(".gfxc-tv-logo-guard"));
    slot.dataset.renderedKey = key;

    try {
      await loadTvScript();
    } catch (_) {
      frameDiv.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;padding:16px;text-align:center;font-size:12px;color:#cbd5e1;">Gagal memuat grafik Pepperstone (${pair}). Periksa jaringan lalu ketuk ulang pair.</div>`;
      return;
    }

    if (!window.TradingView || !document.getElementById(safeId)) return;

    const isLight =
      document.body.classList.contains("theme-light") ||
      document.body.classList.contains("light") ||
      document.documentElement.classList.contains("light");

    new window.TradingView.widget({
      autosize: true,
      symbol: resolveSymbol(pair),
      interval: resolveTfMeta(tf).tv,
      timezone: "Asia/Jakarta",
      theme: isLight ? "light" : "dark",
      style: "1",
      locale: "id",
      enable_publishing: false,
      hide_top_toolbar: true,
      hide_side_toolbar: true,
      allow_symbol_change: false,
      save_image: false,
      overrides: {
        "scalesProperties.showCountdown": true,
        "scalesProperties.showSeriesLastValue": true
      },
      container_id: safeId
    });
  }

  function scanAndMountAll(force = false) {
    ensureChartPageScrollable();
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
    injectStyles();
    loadTvScript().catch(() => {});
    startClockLoop();
    checkCtraderStatus();
    scanAndMountAll(false);
    setTimeout(() => scanAndMountAll(false), 200);

    document.addEventListener("click", (e) => {
      if (e.target.closest(".gfxc-tv-logo-guard")) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (e.target.closest("button, [data-tab], [data-slide]")) {
        setTimeout(() => scanAndMountAll(false), 40);
      }
    }, true);

    document.addEventListener("touchend", () => {
      setTimeout(() => scanAndMountAll(false), 120);
    }, { passive: true });

    let timer = null;
    new MutationObserver((mutations) => {
      const hasExternalChange = mutations.some(
        (m) => !(m.target && m.target.closest && (m.target.closest(".gfxc-tv-stage") || m.target.closest(".gfxc-candle-bar")))
      );
      if (!hasExternalChange) return;

      clearTimeout(timer);
      timer = setTimeout(() => scanAndMountAll(false), 60);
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
