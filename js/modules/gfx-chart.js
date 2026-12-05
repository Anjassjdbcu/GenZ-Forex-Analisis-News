(() => {
  "use strict";

  const INSTRUMENTS = [
    { label: "XAU/USD", oanda: "XAU_USD", digits: 2, cat: "GOLD" },
    { label: "EUR/USD", oanda: "EUR_USD", digits: 5, cat: "FX" },
    { label: "GBP/USD", oanda: "GBP_USD", digits: 5, cat: "FX" },
    { label: "USD/JPY", oanda: "USD_JPY", digits: 3, cat: "FX" },
    { label: "GBP/JPY", oanda: "GBP_JPY", digits: 3, cat: "FX" },
    { label: "AUD/USD", oanda: "AUD_USD", digits: 5, cat: "FX" },
    { label: "USD/CAD", oanda: "USD_CAD", digits: 5, cat: "FX" },
    { label: "XAG/USD", oanda: "XAG_USD", digits: 3, cat: "SILVER" },
    { label: "NAS100", oanda: "NAS100_USD", digits: 1, cat: "INDEX" },
    { label: "US30", oanda: "US30_USD", digits: 1, cat: "INDEX" },
  ];

  const TIMEFRAMES = [
    { label: "1m", oanda: "M1", sec: 60 },
    { label: "5m", oanda: "M5", sec: 300 },
    { label: "15m", oanda: "M15", sec: 900 },
    { label: "30m", oanda: "M30", sec: 1800 },
    { label: "1H", oanda: "H1", sec: 3600 },
    { label: "4H", oanda: "H4", sec: 14400 },
    { label: "1D", oanda: "D", sec: 86400 },
  ];

  const state = {
    instrument: INSTRUMENTS[0],
    timeframe: TIMEFRAMES[2], // Default 15m
    candles: [],
    bid: null,
    ask: null,
    oandaToken: "",
    oandaAccountId: "",
    oandaEnv: "practice", // "practice" | "live"
    streamStatus: "CONNECTING",
    statusMessage: "Menghubungkan OANDA...",
    overlays: {
      ema: true,
      snr: true,
      fvg: true,
    },
    view: {
      candleWidth: 9,
      gap: 3,
      rightOffset: 6,
      panOffset: 0,
    },
    crosshair: null,
    streamAbort: null,
    pollTimer: null,
  };

  function getSbClient() {
    if (window.GenzDB?.sb) return window.GenzDB.sb;
    if (window.supabaseClient) return window.supabaseClient;
    if (window.sb && typeof window.sb.auth === "object") return window.sb;
    if (window.supabase?.createClient && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
      return window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
    }
    return null;
  }

  async function waitForSupabase(maxMs = 8000) {
    const start = Date.now();
    while (Date.now() - start < maxMs) {
      const sb = getSbClient();
      if (sb) return sb;
      await new Promise((r) => setTimeout(r, 150));
    }
    return null;
  }

  async function loadOandaCredentials() {
    const localToken = (localStorage.getItem("gfxc_oanda_token") || "").trim();
    const localAcc = (localStorage.getItem("gfxc_oanda_account") || "").trim();
    if (localToken) {
      state.oandaToken = localToken;
      state.oandaAccountId = localAcc;
    }

    const sb = await waitForSupabase(6000);
    if (!sb) return;

    try {
      const { data } = await sb
        .from("ai_keys")
        .select("id, api_key")
        .in("id", ["oanda_api_key", "oanda_account_id"]);

      if (Array.isArray(data)) {
        data.forEach((row) => {
          const val = String(row.api_key || "").trim();
          if (row.id === "oanda_api_key" && val && !val.startsWith("TEMPEL_")) {
            state.oandaToken = val;
          }
          if (row.id === "oanda_account_id" && val && !val.startsWith("TEMPEL_")) {
            state.oandaAccountId = val;
          }
        });
      }
    } catch (_) {}

    if (state.oandaAccountId.startsWith("001-")) {
      state.oandaEnv = "live";
    } else {
      state.oandaEnv = "practice";
    }
  }

  function getOandaHosts() {
    if (state.oandaEnv === "live") {
      return {
        rest: "https://api-fxtrade.oanda.com",
        stream: "https://stream-fxtrade.oanda.com",
      };
    }
    return {
      rest: "https://api-fxpractice.oanda.com",
      stream: "https://stream-fxpractice.oanda.com",
    };
  }

  function setStatus(status, msg) {
    state.streamStatus = status;
    state.statusMessage = msg;
    const badge = document.getElementById("gfxc-status-badge");
    if (!badge) return;
    badge.textContent = msg;
    if (status === "LIVE") {
      badge.style.background = "rgba(16, 185, 129, 0.16)";
      badge.style.color = "#34d399";
      badge.style.borderColor = "rgba(16, 185, 129, 0.4)";
    } else if (status === "NEED_TOKEN") {
      badge.style.background = "rgba(245, 158, 11, 0.16)";
      badge.style.color = "#fbbf24";
      badge.style.borderColor = "rgba(245, 158, 11, 0.4)";
    } else {
      badge.style.background = "rgba(59, 130, 246, 0.16)";
      badge.style.color = "#60a5fa";
      badge.style.borderColor = "rgba(59, 130, 246, 0.4)";
    }
  }

  async function fetchOandaCandles() {
    if (!state.oandaToken) {
      setStatus("NEED_TOKEN", "OANDA Token Belum Diisi");
      renderChart();
      return false;
    }

    const hosts = getOandaHosts();
    const url = `${hosts.rest}/v3/instruments/${state.instrument.oanda}/candles?count=160&granularity=${state.timeframe.oanda}&price=MBA`;

    try {
      let res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${state.oandaToken}`,
          "Content-Type": "application/json",
        },
      });

      // Otomatis pindah environment jika token ternyata Live / Practice
      if (res.status === 401 || res.status === 403) {
        state.oandaEnv = state.oandaEnv === "practice" ? "live" : "practice";
        const altHosts = getOandaHosts();
        res = await fetch(
          `${altHosts.rest}/v3/instruments/${state.instrument.oanda}/candles?count=160&granularity=${state.timeframe.oanda}&price=MBA`,
          {
            headers: {
              Authorization: `Bearer ${state.oandaToken}`,
              "Content-Type": "application/json",
            },
          }
        );
      }

      if (!res.ok) {
        setStatus("NEED_TOKEN", `OANDA HTTP ${res.status}`);
        return false;
      }

      const json = await res.json();
      const raw = Array.isArray(json.candles) ? json.candles : [];
      state.candles = raw.map((c) => {
        const mid = c.mid || c.bid || c.ask;
        return {
          time: Math.floor(new Date(c.time).getTime() / 1000),
          open: parseFloat(mid.o),
          high: parseFloat(mid.h),
          low: parseFloat(mid.l),
          close: parseFloat(mid.c),
          volume: Number(c.volume || 0),
          complete: Boolean(c.complete),
        };
      });

      const lastRaw = raw[raw.length - 1];
      if (lastRaw?.bid && lastRaw?.ask) {
        state.bid = parseFloat(lastRaw.bid.c);
        state.ask = parseFloat(lastRaw.ask.c);
      } else if (state.candles.length) {
        const lc = state.candles[state.candles.length - 1].close;
        state.bid = lc;
        state.ask = lc;
      }

      updatePriceHud();
      renderChart();
      return true;
    } catch (err) {
      setStatus("CONNECTING", "Reconnecting OANDA...");
      return false;
    }
  }

  function applyLiveTick(bidPrice, askPrice, timeIso) {
    if (!Number.isFinite(bidPrice) || !Number.isFinite(askPrice)) return;
    state.bid = bidPrice;
    state.ask = askPrice;
    const mid = (bidPrice + askPrice) / 2;

    if (state.candles.length > 0) {
      const tfSec = state.timeframe.sec;
      const tickSec = timeIso ? Math.floor(new Date(timeIso).getTime() / 1000) : Math.floor(Date.now() / 1000);
      const bucketSec = Math.floor(tickSec / tfSec) * tfSec;
      const last = state.candles[state.candles.length - 1];

      if (bucketSec > last.time) {
        state.candles.push({
          time: bucketSec,
          open: mid,
          high: mid,
          low: mid,
          close: mid,
          volume: 1,
          complete: false,
        });
        if (state.candles.length > 220) state.candles.shift();
      } else {
        last.close = mid;
        if (mid > last.high) last.high = mid;
        if (mid < last.low) last.low = mid;
        last.volume += 1;
      }
    }

    updatePriceHud();
    renderChart();
  }

  async function startOandaLiveFeed() {
    if (state.streamAbort) {
      try { state.streamAbort.abort(); } catch (_) {}
      state.streamAbort = null;
    }
    if (state.pollTimer) {
      clearInterval(state.pollTimer);
      state.pollTimer = null;
    }

    const ok = await fetchOandaCandles();
    if (!ok) return;

    // Jika Account ID OANDA tersedia, aktifkan streaming tick real-time v20
    if (state.oandaToken && state.oandaAccountId) {
      const hosts = getOandaHosts();
      const streamUrl = `${hosts.stream}/v3/accounts/${state.oandaAccountId}/pricing/stream?instruments=${state.instrument.oanda}`;
      const controller = new AbortController();
      state.streamAbort = controller;

      setStatus("LIVE", `OANDA LIVE • ${state.oandaEnv.toUpperCase()}`);

      (async () => {
        try {
          const res = await fetch(streamUrl, {
            headers: { Authorization: `Bearer ${state.oandaToken}` },
            signal: controller.signal,
          });
          if (!res.ok || !res.body) throw new Error("Stream unavailable");

          const reader = res.body.getReader();
          const decoder = new TextDecoder("utf-8");
          let buffer = "";

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) continue;
              try {
                const msg = JSON.parse(trimmed);
                if (msg.type === "PRICE" && msg.bids?.[0] && msg.asks?.[0]) {
                  applyLiveTick(
                    parseFloat(msg.bids[0].price),
                    parseFloat(msg.asks[0].price),
                    msg.time
                  );
                }
              } catch (_) {}
            }
          }
        } catch (err) {
          if (err?.name !== "AbortError") {
            startFastPollingFallback();
          }
        }
      })();
      return;
    }

    startFastPollingFallback();
  }

  function startFastPollingFallback() {
    if (state.pollTimer) clearInterval(state.pollTimer);
    setStatus("LIVE", `OANDA REAL-TIME • ${state.oandaEnv.toUpperCase()}`);
    state.pollTimer = setInterval(async () => {
      if (!state.oandaToken) return;
      const hosts = getOandaHosts();
      const url = `${hosts.rest}/v3/instruments/${state.instrument.oanda}/candles?count=3&granularity=${state.timeframe.oanda}&price=MBA`;
      try {
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${state.oandaToken}` },
        });
        if (!res.ok) return;
        const json = await res.json();
        const latest = json.candles?.[json.candles.length - 1];
        if (latest?.bid && latest?.ask) {
          applyLiveTick(
            parseFloat(latest.bid.c),
            parseFloat(latest.ask.c),
            latest.time
          );
        }
      } catch (_) {}
    }, 1200);
  }

  function calcEMA(candles, period) {
    const k = 2 / (period + 1);
    const out = [];
    let ema = null;
    for (let i = 0; i < candles.length; i++) {
      const c = candles[i].close;
      ema = ema === null ? c : c * k + ema * (1 - k);
      out.push(ema);
    }
    return out;
  }

  function detectSNR(candles) {
    if (candles.length < 15) return [];
    const levels = [];
    for (let i = 3; i < candles.length - 3; i++) {
      const h = candles[i].high;
      const l = candles[i].low;
      const isSwingHigh =
        h > candles[i - 1].high &&
        h > candles[i - 2].high &&
        h > candles[i + 1].high &&
        h > candles[i + 2].high;
      const isSwingLow =
        l < candles[i - 1].low &&
        l < candles[i - 2].low &&
        l < candles[i + 1].low &&
        l < candles[i + 2].low;
      if (isSwingHigh) levels.push({ price: h, type: "RES" });
      if (isSwingLow) levels.push({ price: l, type: "SUP" });
    }
    return levels.slice(-6);
  }

  function detectFVG(candles) {
    const zones = [];
    for (let i = 2; i < candles.length; i++) {
      const c0 = candles[i - 2];
      const c2 = candles[i];
      if (c2.low > c0.high) {
        zones.push({ startIndex: i - 1, top: c2.low, bottom: c0.high, type: "BULL" });
      } else if (c2.high < c0.low) {
        zones.push({ startIndex: i - 1, top: c0.low, bottom: c2.high, type: "BEAR" });
      }
    }
    return zones.slice(-5);
  }

  function formatPrice(val) {
    if (!Number.isFinite(val)) return "--";
    return val.toFixed(state.instrument.digits);
  }

  function updatePriceHud() {
    const d = state.instrument.digits;
    const priceEl = document.getElementById("gfxc-live-price");
    const spreadEl = document.getElementById("gfxc-live-spread");
    const ohlcEl = document.getElementById("gfxc-ohlc-hud");

    const target = state.crosshair?.candle || state.candles[state.candles.length - 1];
    if (priceEl && Number.isFinite(state.bid)) {
      priceEl.textContent = state.bid.toFixed(d);
    }
    if (spreadEl && Number.isFinite(state.bid) && Number.isFinite(state.ask)) {
      const mult = Math.pow(10, d - 1);
      const pips = ((state.ask - state.bid) * mult).toFixed(1);
      spreadEl.textContent = `Bid ${state.bid.toFixed(d)} • Ask ${state.ask.toFixed(d)} (${pips} pips)`;
    }
    if (ohlcEl && target) {
      const bull = target.close >= target.open;
      const color = bull ? "#10b981" : "#ef4444";
      ohlcEl.innerHTML = `O <span style="color:${color}">${target.open.toFixed(d)}</span>  H <span style="color:${color}">${target.high.toFixed(d)}</span>  L <span style="color:${color}">${target.low.toFixed(d)}</span>  C <span style="color:${color}">${target.close.toFixed(d)}</span>`;
    }
  }

  function renderChart() {
    const canvas = document.getElementById("gfxc-canvas");
    if (!canvas) return;
    const parent = canvas.parentElement;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = parent.clientWidth || 360;
    const height = parent.clientHeight || 360;

    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
    }

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background gelap khas GFXC
    ctx.fillStyle = "#080d17";
    ctx.fillRect(0, 0, width, height);

    const padRight = 64;
    const padBottom = 24;
    const padTop = 14;
    const plotW = Math.max(80, width - padRight);
    const plotH = Math.max(80, height - padTop - padBottom);

    // Watermark GFXC • OANDA
    ctx.save();
    ctx.fillStyle = "rgba(148, 163, 184, 0.06)";
    ctx.font = "700 26px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`GFXC • ${state.instrument.label}`, plotW / 2, plotH / 2 - 4);
    ctx.font = "600 12px system-ui, -apple-system, sans-serif";
    ctx.fillText(`OANDA REAL-TIME FEED (${state.timeframe.label})`, plotW / 2, plotH / 2 + 16);
    ctx.restore();

    if (!state.candles.length) {
      ctx.fillStyle = "#94a3b8";
      ctx.font = "500 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        state.oandaToken
          ? "Memuat candlestick real-time dari OANDA..."
          : "Pasang OANDA API Token untuk memuat candle real-time.",
        plotW / 2,
        plotH / 2 + 44
      );
      return;
    }

    const step = state.view.candleWidth + state.view.gap;
    const visibleCount = Math.max(10, Math.floor(plotW / step) - state.view.rightOffset);
    const total = state.candles.length;
    const maxPan = Math.max(0, total - visibleCount);
    state.view.panOffset = Math.max(0, Math.min(maxPan, state.view.panOffset));

    const endIdx = total - Math.floor(state.view.panOffset);
    const startIdx = Math.max(0, endIdx - visibleCount);
    const slice = state.candles.slice(startIdx, endIdx);

    let minP = Infinity;
    let maxP = -Infinity;
    for (const c of slice) {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
    }
    if (Number.isFinite(state.bid)) {
      if (state.bid < minP) minP = state.bid;
      if (state.bid > maxP) maxP = state.bid;
    }
    const range = Math.max(maxP - minP, Math.pow(10, -state.instrument.digits) * 10);
    minP -= range * 0.08;
    maxP += range * 0.08;

    const priceToY = (p) => padTop + ((maxP - p) / (maxP - minP)) * plotH;
    const yToPrice = (y) => maxP - ((y - padTop) / plotH) * (maxP - minP);
    const indexToX = (localIdx) => (localIdx + 0.5) * step;

    // Grid horizontal & skala harga kanan
    ctx.strokeStyle = "rgba(51, 65, 85, 0.35)";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#64748b";
    ctx.font = "11px monospace";
    ctx.textAlign = "left";

    const gridRows = 5;
    for (let g = 0; g <= gridRows; g++) {
      const y = padTop + (plotH / gridRows) * g;
      const pVal = yToPrice(y);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(plotW, y);
      ctx.stroke();
      ctx.fillText(formatPrice(pVal), plotW + 6, y + 4);
    }

    // Overlay FVG (Fair Value Gap)
    if (state.overlays.fvg) {
      const fvgs = detectFVG(state.candles);
      for (const z of fvgs) {
        if (z.startIndex < startIdx) continue;
        const x0 = indexToX(z.startIndex - startIdx);
        const yTop = priceToY(z.top);
        const yBot = priceToY(z.bottom);
        ctx.fillStyle = z.type === "BULL" ? "rgba(16, 185, 129, 0.12)" : "rgba(239, 68, 68, 0.12)";
        ctx.fillRect(x0, yTop, plotW - x0, Math.max(2, yBot - yTop));
      }
    }

    // Overlay SNR (Support & Resistance)
    if (state.overlays.snr) {
      const snrLevels = detectSNR(state.candles);
      for (const lv of snrLevels) {
        if (lv.price < minP || lv.price > maxP) continue;
        const y = priceToY(lv.price);
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = lv.type === "RES" ? "rgba(244, 63, 94, 0.55)" : "rgba(34, 197, 94, 0.55)";
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(plotW, y);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Candlestick
    const halfBody = Math.max(2, state.view.candleWidth * 0.42);
    for (let i = 0; i < slice.length; i++) {
      const c = slice[i];
      const x = indexToX(i);
      const yO = priceToY(c.open);
      const yC = priceToY(c.close);
      const yH = priceToY(c.high);
      const yL = priceToY(c.low);
      const bull = c.close >= c.open;
      const color = bull ? "#10b981" : "#ef4444";

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, yH);
      ctx.lineTo(x, yL);
      ctx.stroke();

      ctx.fillStyle = color;
      const top = Math.min(yO, yC);
      const bodyH = Math.max(1.5, Math.abs(yC - yO));
      ctx.fillRect(x - halfBody, top, halfBody * 2, bodyH);
    }

    // Overlay EMA 20 & EMA 50
    if (state.overlays.ema) {
      const ema20 = calcEMA(state.candles, 20).slice(startIdx, endIdx);
      const ema50 = calcEMA(state.candles, 50).slice(startIdx, endIdx);

      const drawLine = (arr, color) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        arr.forEach((v, idx) => {
          const x = indexToX(idx);
          const y = priceToY(v);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      };

      drawLine(ema20, "#38bdf8");
      drawLine(ema50, "#f59e0b");
    }

    // Garis harga live OANDA
    const livePrice = Number.isFinite(state.bid) ? state.bid : slice[slice.length - 1].close;
    const yLive = priceToY(livePrice);
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, yLive);
    ctx.lineTo(plotW, yLive);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#0284c7";
    ctx.fillRect(plotW + 2, yLive - 9, padRight - 4, 18);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 10px monospace";
    ctx.fillText(formatPrice(livePrice), plotW + 6, yLive + 3);

    // Crosshair saat disentuh / hover
    if (state.crosshair) {
      const { x, y } = state.crosshair;
      if (x >= 0 && x <= plotW && y >= padTop && y <= padTop + plotH) {
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = "rgba(226, 232, 240, 0.5)";
        ctx.beginPath();
        ctx.moveTo(x, padTop);
        ctx.lineTo(x, padTop + plotH);
        ctx.moveTo(0, y);
        ctx.lineTo(plotW, y);
        ctx.stroke();
        ctx.restore();

        const hoverPrice = yToPrice(y);
        ctx.fillStyle = "#334155";
        ctx.fillRect(plotW + 2, y - 9, padRight - 4, 18);
        ctx.fillStyle = "#f8fafc";
        ctx.font = "10px monospace";
        ctx.fillText(formatPrice(hoverPrice), plotW + 6, y + 3);
      }
    }

    // Batas sumbu harga kanan & waktu bawah
    ctx.strokeStyle = "#1e293b";
    ctx.beginPath();
    ctx.moveTo(plotW, 0);
    ctx.lineTo(plotW, height);
    ctx.moveTo(0, padTop + plotH);
    ctx.lineTo(width, padTop + plotH);
    ctx.stroke();

    // Label waktu bawah
    ctx.fillStyle = "#64748b";
    ctx.font = "10px monospace";
    ctx.textAlign = "center";
    const timeStep = Math.max(1, Math.floor(slice.length / 4));
    for (let i = 0; i < slice.length; i += timeStep) {
      const dt = new Date(slice[i].time * 1000);
      const hh = String(dt.getHours()).padStart(2, "0");
      const mm = String(dt.getMinutes()).padStart(2, "0");
      const label =
        state.timeframe.oanda === "D"
          ? `${dt.getDate()}/${dt.getMonth() + 1}`
          : `${hh}:${mm}`;
      ctx.fillText(label, indexToX(i), padTop + plotH + 15);
    }
  }

  function bindCanvasInteractions(canvas) {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let startPan = 0;
    let pinchDist = 0;

    const updateCrosshair = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const step = state.view.candleWidth + state.view.gap;
      const plotW = Math.max(80, rect.width - 64);
      const visibleCount = Math.max(10, Math.floor(plotW / step) - state.view.rightOffset);
      const endIdx = state.candles.length - Math.floor(state.view.panOffset);
      const startIdx = Math.max(0, endIdx - visibleCount);
      const localIdx = Math.floor(x / step);
      const candle = state.candles[startIdx + localIdx] || null;

      state.crosshair = { x, y, candle };
      updatePriceHud();
      renderChart();
    };

    canvas.addEventListener("mousedown", (e) => {
      dragging = true;
      startX = e.clientX;
      startPan = state.view.panOffset;
    });

    window.addEventListener("mousemove", (e) => {
      if (dragging) {
        const dx = e.clientX - startX;
        const step = state.view.candleWidth + state.view.gap;
        state.view.panOffset = startPan + dx / step;
        renderChart();
      } else if (e.target === canvas) {
        updateCrosshair(e.clientX, e.clientY);
      }
    });

    window.addEventListener("mouseup", () => {
      dragging = false;
    });

    canvas.addEventListener("mouseleave", () => {
      state.crosshair = null;
      updatePriceHud();
      renderChart();
    });

    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 1.5 : -1.5;
        state.view.candleWidth = Math.max(4, Math.min(24, state.view.candleWidth + delta));
        renderChart();
      },
      { passive: false }
    );

    canvas.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length === 1) {
          dragging = true;
          startX = e.touches[0].clientX;
          startY = e.touches[0].clientY;
          startPan = state.view.panOffset;
          updateCrosshair(startX, startY);
        } else if (e.touches.length === 2) {
          dragging = false;
          pinchDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
        }
      },
      { passive: true }
    );

    canvas.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches.length === 1 && dragging) {
          const dx = e.touches[0].clientX - startX;
          const dy = e.touches[0].clientY - startY;
          if (Math.abs(dx) > Math.abs(dy)) {
            e.preventDefault();
            const step = state.view.candleWidth + state.view.gap;
            state.view.panOffset = startPan + dx / step;
            updateCrosshair(e.touches[0].clientX, e.touches[0].clientY);
          }
        } else if (e.touches.length === 2 && pinchDist > 0) {
          e.preventDefault();
          const newDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          const ratio = newDist / pinchDist;
          pinchDist = newDist;
          state.view.candleWidth = Math.max(4, Math.min(24, state.view.candleWidth * ratio));
          renderChart();
        }
      },
      { passive: false }
    );

    canvas.addEventListener("touchend", () => {
      dragging = false;
      pinchDist = 0;
    });
  }

  function promptOandaSetupModal() {
    const existing = document.getElementById("gfxc-oanda-modal");
    if (existing) existing.remove();

    const modal = document.createElement("div");
    modal.id = "gfxc-oanda-modal";
    modal.style.cssText =
      "position:fixed;inset:0;background:rgba(2,6,23,0.82);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;";
    modal.innerHTML = `
      <div style="background:#0f172a;border:1px solid #334155;border-radius:14px;max-width:400px;width:100%;padding:18px;color:#f8fafc;font-family:system-ui,sans-serif;">
        <div style="font-weight:700;font-size:15px;margin-bottom:6px;">Koneksi Real-Time OANDA v20</div>
        <div style="font-size:12px;color:#94a3b8;margin-bottom:12px;line-height:1.5;">
          Masukkan <b>OANDA Personal Access Token</b> (akun Demo/Practice atau Live dari <code>hub.oanda.com</code>) untuk mengaktifkan feed real-time GFXC.
        </div>
        <label style="display:block;font-size:11px;color:#cbd5e1;margin-bottom:4px;">OANDA API Token *</label>
        <input id="gfxc-inp-token" type="password" value="${state.oandaToken}" placeholder="Tempel OANDA API Token..."
          style="width:100%;box-sizing:border-box;background:#020617;border:1px solid #334155;border-radius:8px;padding:9px 10px;color:#fff;font-size:12px;margin-bottom:10px;" />
        <label style="display:block;font-size:11px;color:#cbd5e1;margin-bottom:4px;">OANDA Account ID (Opsional, untuk Tick Stream)</label>
        <input id="gfxc-inp-acc" type="text" value="${state.oandaAccountId}" placeholder="Contoh: 101-004-12345678-001"
          style="width:100%;box-sizing:border-box;background:#020617;border:1px solid #334155;border-radius:8px;padding:9px 10px;color:#fff;font-size:12px;margin-bottom:14px;" />
        <div style="display:flex;gap:8px;justify-content:flex-end;">
          <button id="gfxc-btn-cancel" style="background:#1e293b;color:#cbd5e1;border:none;border-radius:8px;padding:8px 14px;font-size:12px;cursor:pointer;">Tutup</button>
          <button id="gfxc-btn-save" style="background:#10b981;color:#022c22;font-weight:700;border:none;border-radius:8px;padding:8px 14px;font-size:12px;cursor:pointer;">Simpan & Hubungkan</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    modal.querySelector("#gfxc-btn-cancel").onclick = () => modal.remove();
    modal.querySelector("#gfxc-btn-save").onclick = async () => {
      const tok = modal.querySelector("#gfxc-inp-token").value.trim();
      const acc = modal.querySelector("#gfxc-inp-acc").value.trim();
      if (!tok) return alert("Token OANDA wajib diisi.");

      state.oandaToken = tok;
      state.oandaAccountId = acc;
      state.oandaEnv = acc.startsWith("001-") ? "live" : "practice";
      localStorage.setItem("gfxc_oanda_token", tok);
      localStorage.setItem("gfxc_oanda_account", acc);

      // Simpan otomatis ke Supabase ai_keys jika user berstatus admin/authenticated
      const sb = getSbClient();
      if (sb) {
        try {
          await sb.from("ai_keys").upsert([
            { id: "oanda_api_key", api_key: tok },
            ...(acc ? [{ id: "oanda_account_id", api_key: acc }] : []),
          ]);
        } catch (_) {}
      }

      modal.remove();
      startOandaLiveFeed();
    };
  }

  function findOrCreateChartMount() {
    let root = document.getElementById("gfxc-root");
    if (root) return root;

    const candidates = [
      "#tradingview_chart",
      "#tv_chart_container",
      "#chart-container",
      "#gfx-chart-container",
      ".tradingview-widget-container",
      "[id*='tradingview']",
      "[id*='chart']",
    ];

    for (const sel of candidates) {
      const el = document.querySelector(sel);
      if (el && el.offsetHeight >= 150) {
        el.innerHTML = "";
        root = document.createElement("div");
        root.id = "gfxc-root";
        el.appendChild(root);
        return root;
      }
    }

    root = document.createElement("div");
    root.id = "gfxc-root";
    const main = document.querySelector("main, .container, #app") || document.body;
    main.prepend(root);
    return root;
  }

  function buildUI(root) {
    root.innerHTML = `
      <div id="gfxc-shell" style="background:#080d17;border:1px solid #1e293b;border-radius:14px;overflow:hidden;font-family:system-ui,-apple-system,sans-serif;color:#f8fafc;margin:10px 0;">
        <!-- Top Brand & Live Price Bar -->
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;background:#0c1322;border-bottom:1px solid #1e293b;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="background:linear-gradient(135deg,#10b981,#059669);color:#022c22;font-weight:800;font-size:11px;padding:3px 8px;border-radius:6px;letter-spacing:0.4px;">GFXC</span>
            <select id="gfxc-pair-select" style="background:#111c33;color:#f8fafc;border:1px solid #334155;border-radius:8px;padding:5px 8px;font-weight:700;font-size:13px;outline:none;">
              ${INSTRUMENTS.map((ins) => `<option value="${ins.oanda}">${ins.label}</option>`).join("")}
            </select>
            <div>
              <div id="gfxc-live-price" style="font-family:monospace;font-weight:800;font-size:15px;color:#38bdf8;line-height:1.1;">--</div>
              <div id="gfxc-live-spread" style="font-size:10px;color:#94a3b8;">OANDA Real-Time</div>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:6px;">
            <button id="gfxc-status-badge" title="Klik untuk atur OANDA Token" style="font-size:10px;font-weight:700;padding:4px 8px;border-radius:999px;border:1px solid rgba(59,130,246,0.4);background:rgba(59,130,246,0.16);color:#60a5fa;cursor:pointer;">
              Menghubungkan OANDA...
            </button>
          </div>
        </div>

        <!-- Timeframe & Indicator Toolbar -->
        <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;padding:7px 12px;background:#0a101d;border-bottom:1px solid #1e293b;">
          <div id="gfxc-tf-group" style="display:flex;gap:4px;overflow-x:auto;">
            ${TIMEFRAMES.map(
              (tf) =>
                `<button data-tf="${tf.oanda}" style="background:${
                  tf.oanda === state.timeframe.oanda ? "#1d4ed8" : "#111c33"
                };color:${
                  tf.oanda === state.timeframe.oanda ? "#fff" : "#94a3b8"
                };border:1px solid ${
                  tf.oanda === state.timeframe.oanda ? "#3b82f6" : "#1e293b"
                };border-radius:6px;padding:4px 8px;font-size:11px;font-weight:700;cursor:pointer;">${tf.label}</button>`
            ).join("")}
          </div>

          <div style="display:flex;gap:4px;align-items:center;">
            <button data-ov="snr" style="background:#064e3b;color:#34d399;border:1px solid #10b981;border-radius:6px;padding:3px 7px;font-size:10px;font-weight:700;cursor:pointer;">SNR</button>
            <button data-ov="fvg" style="background:#064e3b;color:#34d399;border:1px solid #10b981;border-radius:6px;padding:3px 7px;font-size:10px;font-weight:700;cursor:pointer;">FVG</button>
            <button data-ov="ema" style="background:#064e3b;color:#34d399;border:1px solid #10b981;border-radius:6px;padding:3px 7px;font-size:10px;font-weight:700;cursor:pointer;">EMA</button>
            <button id="gfxc-reset-view" title="Reset Zoom" style="background:#111c33;color:#cbd5e1;border:1px solid #334155;border-radius:6px;padding:3px 7px;font-size:10px;cursor:pointer;">Reset</button>
          </div>
        </div>

        <!-- OHLCV HUD -->
        <div id="gfxc-ohlc-hud" style="padding:5px 12px;font-family:monospace;font-size:11px;color:#94a3b8;background:#080d17;border-bottom:1px solid rgba(30,41,59,0.5);">
          O --  H --  L --  C --
        </div>

        <!-- Custom GFXC Canvas Container -->
        <div style="position:relative;width:100%;height:390px;">
          <canvas id="gfxc-canvas" style="display:block;width:100%;height:100%;"></canvas>
        </div>
      </div>
    `;

    const pairSelect = root.querySelector("#gfxc-pair-select");
    pairSelect.onchange = () => {
      const found = INSTRUMENTS.find((i) => i.oanda === pairSelect.value);
      if (found) {
        state.instrument = found;
        state.view.panOffset = 0;
        startOandaLiveFeed();
      }
    };

    root.querySelectorAll("#gfxc-tf-group button").forEach((btn) => {
      btn.onclick = () => {
        const tf = TIMEFRAMES.find((t) => t.oanda === btn.dataset.tf);
        if (!tf) return;
        state.timeframe = tf;
        state.view.panOffset = 0;
        root.querySelectorAll("#gfxc-tf-group button").forEach((b) => {
          const active = b.dataset.tf === tf.oanda;
          b.style.background = active ? "#1d4ed8" : "#111c33";
          b.style.color = active ? "#fff" : "#94a3b8";
          b.style.borderColor = active ? "#3b82f6" : "#1e293b";
        });
        startOandaLiveFeed();
      };
    });

    root.querySelectorAll("button[data-ov]").forEach((btn) => {
      btn.onclick = () => {
        const key = btn.dataset.ov;
        state.overlays[key] = !state.overlays[key];
        const active = state.overlays[key];
        btn.style.background = active ? "#064e3b" : "#111c33";
        btn.style.color = active ? "#34d399" : "#64748b";
        btn.style.borderColor = active ? "#10b981" : "#1e293b";
        renderChart();
      };
    });

    root.querySelector("#gfxc-reset-view").onclick = () => {
      state.view.candleWidth = 9;
      state.view.panOffset = 0;
      renderChart();
    };

    root.querySelector("#gfxc-status-badge").onclick = promptOandaSetupModal;

    const canvas = root.querySelector("#gfxc-canvas");
    bindCanvasInteractions(canvas);
    window.addEventListener("resize", renderChart);
  }

  // API Global agar tombol pair / AI Signal di luar chart tetap bisa mengontrol GFXC
  window.GFXC = {
    setSymbol(symbolStr) {
      const clean = String(symbolStr || "")
        .replace(/^(PEPPERSTONE|OANDA|FX|TVC):/i, "")
        .replace(/[^A-Z0-9]/gi, "")
        .toUpperCase();
      const found = INSTRUMENTS.find(
        (i) => i.label.replace("/", "") === clean || i.oanda.replace("_", "") === clean
      );
      if (found) {
        state.instrument = found;
        state.view.panOffset = 0;
        const sel = document.getElementById("gfxc-pair-select");
        if (sel) sel.value = found.oanda;
        startOandaLiveFeed();
      }
    },
    setTimeframe(tfStr) {
      const clean = String(tfStr || "").toUpperCase();
      const found = TIMEFRAMES.find(
        (t) => t.label.toUpperCase() === clean || t.oanda.toUpperCase() === clean
      );
      if (found) {
        state.timeframe = found;
        state.view.panOffset = 0;
        startOandaLiveFeed();
      }
    },
    getMarketSnapshot() {
      return {
        source: "OANDA",
        symbol: state.instrument.label,
        timeframe: state.timeframe.label,
        bid: state.bid,
        ask: state.ask,
        candles: state.candles.slice(-50),
      };
    },
  };

  async function init() {
    // Bersihkan sisa iframe/widget TradingView jika masih ada di DOM
    document
      .querySelectorAll("iframe[src*='tradingview'], .tradingview-widget-container, .tradingview-widget-copyright")
      .forEach((el) => el.remove());

    const root = findOrCreateChartMount();
    buildUI(root);
    renderChart();
    await loadOandaCredentials();
    startOandaLiveFeed();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
