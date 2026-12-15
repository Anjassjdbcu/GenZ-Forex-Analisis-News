/* === GFXC_PEPPERSTONE_LIVE_CHART_ENGINE_V7 === */
(() => {
  "use strict";

  if (window.__GFXC_PEPPERSTONE_MT5_STREAM_V7__) return;
  window.__GFXC_PEPPERSTONE_MT5_STREAM_V7__ = true;

  // Bersihkan Service Worker & Cache lama sekali saat versi baru dimuat
  try {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((r) => r.unregister());
      });
    }
    if ("caches" in window && !sessionStorage.getItem("gfxc_v7_cache_cleared")) {
      sessionStorage.setItem("gfxc_v7_cache_cleared", "1");
      caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
    }
  } catch (_) {}

  const SB_URL = "https://hirlvprzhpdypjuzfsta.supabase.co";
  const SB_ANON = "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T";
  const FUNCTION_URL = `${SB_URL}/functions/v1/pepperstone-chart`;
  const ENGINE_STYLE_ID = "gfxc-pepperstone-mt5-916-style";

  const CACHE_TTL_MS = {
    M1: 5000,
    M5: 10000,
    M15: 15000,
    M30: 20000,
    H1: 30000,
    H4: 45000,
    D1: 90000,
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

  const TV_TF_LABEL = {
    M1: "1m",
    M5: "5m",
    M15: "15m",
    M30: "30m",
    H1: "1H",
    H4: "4H",
    D1: "1D",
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
      /* === FULL-BLEED 9:16 TRADINGVIEW / MT5 EDGE-TO-EDGE LAYOUT === */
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
        height: clamp(520px, 74dvh, 790px) !important;
        min-height: 520px !important;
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
        right: 68px !important;
        z-index: 2 !important;
        pointer-events: none !important;
        display: flex !important;
        flex-direction: column !important;
        gap: 2px !important;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
        font-variant-numeric: tabular-nums !important;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.95) !important;
      }

      .gfxc-mt5-title-row {
        display: flex !important;
        align-items: center !important;
        gap: 5px !important;
        flex-wrap: nowrap !important;
      }

      .gfxc-mt5-dot {
        width: 6px !important;
        height: 6px !important;
        border-radius: 999px !important;
        background: #089981 !important;
        box-shadow: 0 0 6px #089981 !important;
        flex-shrink: 0 !important;
      }

      .gfxc-mt5-dot.is-loading {
        background: #f59e0b !important;
        box-shadow: 0 0 6px #f59e0b !important;
      }

      .gfxc-mt5-dot.is-error {
        background: #f23645 !important;
        box-shadow: 0 0 6px #f23645 !important;
      }

      .gfxc-mt5-sym {
        font-size: 12.5px !important;
        font-weight: 700 !important;
        color: #f3f4f6 !important;
        letter-spacing: 0.01em !important;
      }

      .gfxc-mt5-tf {
        font-size: 11.5px !important;
        font-weight: 600 !important;
        color: #9ca3af !important;
      }

      .gfxc-mt5-stream-badge {
        font-size: 9px !important;
        font-weight: 700 !important;
        letter-spacing: 0.03em !important;
        padding: 1px 5px !important;
        border-radius: 3px !important;
        background: rgba(8, 153, 129, 0.18) !important;
        color: #10b981 !important;
        border: 1px solid rgba(8, 153, 129, 0.4) !important;
      }

      .gfxc-mt5-sub {
        font-size: 10px !important;
        color: #9ca3af !important;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
        line-height: 1.3 !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
      }

      .gfxc-mt5-tools {
        position: absolute !important;
        left: 8px !important;
        bottom: 24px !important;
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
        bottom: 24px !important;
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
        transition: opacity 0.18s ease, transform 0.18s ease !important;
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
        background: rgba(0, 0, 0, 0.86) !important;
        color: #d1d5db !important;
        font-size: 12px !important;
        transition: opacity 0.18s ease !important;
      }

      .gfxc-mt5-overlay.is-hidden {
        opacity: 0 !important;
        pointer-events: none !important;
      }

      .gfxc-mt5-retry {
        height: 30px !important;
        min-height: 30px !important;
        padding: 0 14px !important;
        border-radius: 6px !important;
        border: 1px solid rgba(8, 153, 129, 0.55) !important;
        background: rgba(8, 153, 129, 0.18) !important;
        color: #34d399 !important;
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

  function computeNiceStep(range, targetTicks = 10) {
    const rough = range / Math.max(targetTicks, 4);
    const pow10 = Math.pow(10, Math.floor(Math.log10(rough)));
    const frac = rough / pow10;
    let niceFrac = 1;
    if (frac <= 1.2) niceFrac = 1;
    else if (frac <= 2.2) niceFrac = 2;
    else if (frac <= 2.8) niceFrac = 2.5;
    else if (frac <= 5.5) niceFrac = 5;
    else niceFrac = 10;
    return niceFrac * pow10;
  }

  function formatTvTime(unixSec, timeframe, prevUnixSec) {
    const dt = new Date(unixSec * 1000);
    const pad = (n) => String(n).padStart(2, "0");
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const day = dt.getDate();
    const mon = months[dt.getMonth()] || "Jan";
    const hr = pad(dt.getHours());
    const min = pad(dt.getMinutes());
    if (timeframe === "D1") return `${day} ${mon}`;
    if (prevUnixSec) {
      const prevDt = new Date(prevUnixSec * 1000);
      if (prevDt.getDate() !== day) return `${day} ${mon}`;
    }
    return `${hr}:${min}`;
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
        pill.style.borderColor = "rgba(8, 153, 129, 0.55)";
        pill.style.color = "#10b981";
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
      visibleCount: 50,
      targetVisibleCount: 50,
      viewOffset: 0,
      targetViewOffset: 0,
      panVelocity: 0,
      lockedMinP: null,
      lockedMaxP: null,
      animMinP: null,
      animMaxP: null,
      animLastClose: null,
      targetLastClose: null,
      liveAsk: null,
      lastBrokerTs: 0,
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
            <span class="gfxc-mt5-tf" data-role="tf">${TV_TF_LABEL[state.timeframe] || state.timeframe}</span>
            <span class="gfxc-mt5-stream-badge" data-role="stream-badge">PEPPERSTONE</span>
          </div>
          <div class="gfxc-mt5-sub" data-role="sub">Memuat data Pepperstone...</div>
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
    const jumpLiveBtn = slotEl.querySelector('[data-act="jump-live"]');
    const overlayEl = slotEl.querySelector('[data-role="overlay"]');
    const overlayMsgEl = slotEl.querySelector('[data-role="overlay-msg"]');
    const retryBtnEl = slotEl.querySelector('[data-act="retry"]');
    const stageEl = slotEl.querySelector(".gfxc-mt5-stage");
    const canvas = slotEl.querySelector("canvas");
    const ctx = canvas.getContext("2d");

    const domGuard = new MutationObserver(() => {
      if (!slotEl.contains(stageEl)) {
        slotEl.innerHTML = "";
        slotEl.appendChild(stageEl);
      }
    });
    domGuard.observe(slotEl, { childList: true });

    let lastSubKey = "";
    function updateTopLeftOhlc(candle, digits) {
      if (!candle) return;
      const diff = candle.close - candle.open;
      const pct = candle.open !== 0 ? (diff / candle.open) * 100 : 0;
      const key = `${candle.time}_${candle.open}_${candle.high}_${candle.low}_${candle.close}`;
      if (key === lastSubKey) return;
      lastSubKey = key;

      const isUp = diff >= 0;
      const col = isUp ? "#089981" : "#f23645";
      const sign = isUp ? "+" : "";
      subEl.innerHTML = `O <b style="color:${col}">${formatPrice(candle.open, digits)}</b> H <b style="color:${col}">${formatPrice(candle.high, digits)}</b> L <b style="color:${col}">${formatPrice(candle.low, digits)}</b> C <b style="color:${col}">${formatPrice(candle.close, digits)}</b> <span style="color:${col}">${sign}${formatPrice(diff, digits)} (${sign}${pct.toFixed(2)}%)</span>`;
    }

    function applyLiveTick(bidPrice, tickTsMs, askPrice = null) {
      if (!state.payload || !Array.isArray(state.payload.candles) || state.payload.candles.length === 0) return;
      if (!Number.isFinite(bidPrice) || bidPrice <= 0) return;

      const validTs = Number.isFinite(tickTsMs) && tickTsMs > 0 ? tickTsMs : Date.now();
      if (state.lastBrokerTs > 0 && validTs < state.lastBrokerTs - 120) {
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
                  streamBadgeEl.textContent = "PEPPERSTONE";
                  applyLiveTick(evt.bid, evt.ts, typeof evt.ask === "number" ? evt.ask : null);
                }
              } catch (_) {}
            }
          }

          if (gen === state.streamGen && state.isVisible && state.activeAbort === abortCtrl) {
            state.reconnectTimer = setTimeout(() => {
              if (gen === state.streamGen && state.isVisible) openStreamConnection(false);
            }, 60);
          }
        } catch (err) {
          if (err && err.name === "AbortError") return;
          if (gen === state.streamGen && state.isVisible && (!isStandby || state.activeAbort === abortCtrl)) {
            state.reconnectTimer = setTimeout(() => {
              if (gen === state.streamGen && state.isVisible) openStreamConnection(false);
            }, 400);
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

      // Pelacakan instan (~10ms) identik 1:1 dengan TradingView & MT5 tanpa lag
      const tickAlpha = 1 - Math.exp(-dt * 110);
      const viewAlpha = 1 - Math.exp(-dt * 20);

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

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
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

        if (isUserAdjustingView || brokeEdges || overZoomedOut) {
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

      // Grid Y-Axis kelipatan bulat persis seperti TradingView & MT5
      ctx.font = "10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const niceStep = computeNiceStep(totalRange, 11);
      const firstTick = Math.ceil(minP / niceStep) * niceStep;

      for (let pVal = firstTick; pVal <= maxP; pVal += niceStep) {
        const y = priceToY(pVal);
        if (y < padTop - 6 || y > height - padBottom - 4) continue;

        ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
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

      const bodyW = Math.max(Math.min(stepX * 0.68, 14), 2);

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

      if (Number.isFinite(state.liveAsk) && state.liveAsk > liveClose) {
        const askY = priceToY(state.liveAsk);
        if (askY >= 10 && askY <= height - padBottom - 10) {
          ctx.strokeStyle = "rgba(242, 54, 69, 0.35)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(0, askY);
          ctx.lineTo(padLeft + plotW, askY);
          ctx.stroke();
        }
      }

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
      if (state.scrubActive && state.scrubX >= 0 && state.scrubX <= padLeft + plotW) {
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
      const boxW = padRight - 2;
      const boxTop = liveY - 12;
      ctx.fillStyle = badgeColor;
      ctx.fillRect(padLeft + plotW + 1, boxTop, boxW, 25);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(formatPrice(liveClose, digits), padLeft + plotW + 5, boxTop + 7.5);

      const countdownStr = formatBarCountdown(state.timeframe);
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.font = "9.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.fillText(countdownStr, padLeft + plotW + 5, boxTop + 18.5);

      ctx.fillStyle = "#9ca3af";
      ctx.font = "10px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const minGapPx = 64;
      const stepCandles = Math.max(1, Math.ceil(minGapPx / stepX));
      const alignedStart = Math.floor(firstVisIdx / stepCandles) * stepCandles;
      let lastLabelRight = -Infinity;
      let prevDrawnTs = 0;

      for (let i = Math.max(0, alignedStart); i <= lastVisIdx; i += stepCandles) {
        const x = indexToX(i);
        if (x < 26 || x > padLeft + plotW - 26) continue;
        const barTs = allCandles[i].time;
        const label = formatTvTime(barTs, state.timeframe, prevDrawnTs);
        const halfW = ctx.measureText(label).width / 2;
        if (x - halfW < lastLabelRight + 10) continue;
        lastLabelRight = x + halfW;
        prevDrawnTs = barTs;
        ctx.fillText(label, x, height - padBottom / 2);
      }

      updateTopLeftOhlc(activeCandle, digits);
    }

    async function loadInitialCandles(forceRefresh = false) {
      const currentSym = slotEl.getAttribute("data-symbol") || state.symbol;
      const currentTf = (slotEl.getAttribute("data-timeframe") || state.timeframe).toUpperCase();
      const changed = currentSym !== state.symbol || currentTf !== state.timeframe;

      state.symbol = currentSym;
      state.timeframe = currentTf;
      symEl.textContent = currentSym.replace("/", "");
      tfEl.textContent = TV_TF_LABEL[currentTf] || currentTf;

      if (changed || !state.payload) {
        state.scrubActive = false;
        state.viewOffset = 0;
        state.targetViewOffset = 0;
        state.panVelocity = 0;
        state.lockedMinP = null;
        state.lockedMaxP = null;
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
              open: srvLast.open,
              high: Math.max(srvLast.high, curLast.high),
              low: Math.min(srvLast.low, curLast.low),
              close: state.targetLastClose !== null ? state.targetLastClose : srvLast.close,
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

        if (changed || !state.activeAbort) {
          startTickStream();
        }
      } catch (err) {
        dotEl.className = "gfxc-mt5-dot is-error";
        overlayMsgEl.textContent = err instanceof Error ? err.message : "Gagal memuat data Pepperstone.";
        retryBtnEl.style.display = "inline-block";
        overlayEl.classList.remove("is-hidden");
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
          if (document.visibilityState !== "visible" || !state.isVisible) return;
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
    let pinchStartDist = 0;
    let pinchStartVisible = 50;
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
          state.targetVisibleCount = 50;
          state.lockedMinP = null;
          state.lockedMaxP = null;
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
        if (Math.abs(dy) > Math.abs(dx) * 1.25) {
          gestureMode = "none";
          return;
        }
        gestureMode = "pan";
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
        if (next === state.isVisible) return;
        state.isVisible = next;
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
      const inView = rect.width > 0 && rect.right > 30 && rect.left < window.innerWidth - 30;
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
      setTimeout(syncVisibleSlots, 80);
      setTimeout(syncVisibleSlots, 340);
    });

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

  window.initChart = syncVisibleSlots;
  window.renderChart = syncVisibleSlots;
  window.updateChart = syncVisibleSlots;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootPepperstoneCharts);
  } else {
    bootPepperstoneCharts();
  }
})();
/* === GFXC_PEPPERSTONE_LIVE_CHART_ENGINE_V7_END === */
