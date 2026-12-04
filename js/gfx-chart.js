(() => {
  "use strict";

  const GFX_PAIRS = [
    {
      id: "BTCUSD",
      label: "BTC/USD",
      title: "BTC/USD • BYBIT",
      sourceLabel: "BYBIT",
      provider: "bybit",
      decimals: 2,
      bybitCategory: "spot",
      bybitSym: "BTCUSDT"
    },
    {
      id: "XAUUSD",
      label: "XAU/USD",
      title: "XAU/USD • BYBIT",
      sourceLabel: "BYBIT",
      provider: "bybit",
      decimals: 2,
      bybitCategory: "linear",
      bybitSym: "XAUUSDT"
    },
    {
      id: "ETHUSD",
      label: "ETH/USD",
      title: "ETH/USD • BYBIT",
      sourceLabel: "BYBIT",
      provider: "bybit",
      decimals: 2,
      bybitCategory: "spot",
      bybitSym: "ETHUSDT"
    },
    {
      id: "SOLUSD",
      label: "SOL/USD",
      title: "SOL/USD • BYBIT",
      sourceLabel: "BYBIT",
      provider: "bybit",
      decimals: 2,
      bybitCategory: "spot",
      bybitSym: "SOLUSDT"
    },
    {
      id: "PAXGUSDT",
      label: "PAXG/USDT",
      title: "PAXG/USDT • BYBIT",
      sourceLabel: "BYBIT",
      provider: "bybit",
      decimals: 2,
      bybitCategory: "spot",
      bybitSym: "PAXGUSDT"
    },
    {
      id: "EURUSD",
      label: "EURO/USD",
      title: "EUR/USD • FOREX",
      sourceLabel: "FOREX",
      provider: "forex",
      decimals: 5,
      derivSym: "frxEURUSD",
      tdPair: "EUR/USD"
    }
  ];

  const GFX_TIMEFRAMES = [
    { tf: "5",   label: "5M",  sec: 300,   bybit: "5",   td: "5min" },
    { tf: "15",  label: "15M", sec: 900,   bybit: "15",  td: "15min" },
    { tf: "60",  label: "1H",  sec: 3600,  bybit: "60",  td: "1h" },
    { tf: "240", label: "4H",  sec: 14400, bybit: "240", td: "4h" },
    { tf: "D",   label: "1D",  sec: 86400, bybit: "D",   td: "1day" }
  ];

  function formatWIB(ms, withDate = false) {
    const d = new Date(ms);
    if (withDate) {
      return new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      }).format(d);
    }
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(d);
  }

  class GFXFeedHub {
    constructor() {
      this.cachedTdKey = null;
      this.historyCache = new Map();
      this.activeCleanup = null;
    }

    async getTwelveDataKey() {
      if (this.cachedTdKey) return this.cachedTdKey;
      for (let i = 0; i < 30; i++) {
        if (window.GenzDB?.sb) break;
        await new Promise(r => setTimeout(r, 100));
      }
      if (!window.GenzDB?.sb) return "";
      try {
        const { data, error } = await window.GenzDB.sb
          .from("ai_keys")
          .select("api_key")
          .eq("id", "twelvedata")
          .maybeSingle();
        if (!error && data?.api_key) {
          this.cachedTdKey = data.api_key.trim();
          return this.cachedTdKey;
        }
      } catch (_) {}
      return "";
    }

    normalizeCandles(list) {
      const map = new Map();
      for (const c of list) {
        const t = Number(c.time);
        if (!Number.isNaN(t) && t > 0 && c.open > 0) {
          map.set(t, {
            time: t,
            open: Number(c.open),
            high: Number(c.high),
            low: Number(c.low),
            close: Number(c.close),
            volume: Number(c.volume || 0)
          });
        }
      }
      return Array.from(map.values()).sort((a, b) => a.time - b.time);
    }

    async fetchBybitHistory(pairCfg, tfCfg) {
      const categories = pairCfg.bybitCategory === "linear" ? ["linear"] : ["spot", "linear"];
      for (const cat of categories) {
        try {
          const url = `https://api.bybit.com/v5/market/kline?category=${cat}&symbol=${pairCfg.bybitSym}&interval=${tfCfg.bybit}&limit=240`;
          const res = await fetch(url);
          if (!res.ok) continue;
          const json = await res.json();
          const list = json?.result?.list;
          if (Array.isArray(list) && list.length > 0) {
            pairCfg._resolvedBybitCat = cat;
            return this.normalizeCandles(list.map(k => ({
              time: Number(k[0]),
              open: Number(Number(k[1]).toFixed(pairCfg.decimals)),
              high: Number(Number(k[2]).toFixed(pairCfg.decimals)),
              low: Number(Number(k[3]).toFixed(pairCfg.decimals)),
              close: Number(Number(k[4]).toFixed(pairCfg.decimals)),
              volume: Number(k[5] || 0)
            })));
          }
        } catch (_) {}
      }
      return [];
    }

    fetchDerivForexHistory(derivSym, tfCfg, decimals) {
      return new Promise(resolve => {
        let done = false;
        let ws = null;
        const timer = setTimeout(() => {
          if (!done) {
            done = true;
            try { if (ws) ws.close(); } catch (_) {}
            resolve([]);
          }
        }, 7000);

        try {
          ws = new WebSocket("wss://ws.derivws.com/websockets/v3?app_id=1089");
          ws.onopen = () => {
            ws.send(JSON.stringify({
              ticks_history: derivSym,
              adjust_start_time: 1,
              count: 240,
              end: "latest",
              granularity: tfCfg.sec,
              style: "candles"
            }));
          };
          ws.onmessage = (ev) => {
            if (done) return;
            try {
              const msg = JSON.parse(ev.data);
              if (Array.isArray(msg.candles) && msg.candles.length > 0) {
                done = true;
                clearTimeout(timer);
                const bars = this.normalizeCandles(msg.candles.map(c => ({
                  time: Number(c.epoch) * 1000,
                  open: Number(Number(c.open).toFixed(decimals)),
                  high: Number(Number(c.high).toFixed(decimals)),
                  low: Number(Number(c.low).toFixed(decimals)),
                  close: Number(Number(c.close).toFixed(decimals)),
                  volume: 0
                })));
                try { ws.close(); } catch (_) {}
                resolve(bars);
              }
            } catch (_) {}
          };
          ws.onerror = () => {
            if (!done) {
              done = true;
              clearTimeout(timer);
              resolve([]);
            }
          };
        } catch (_) {
          clearTimeout(timer);
          resolve([]);
        }
      });
    }

    async fetchTwelveDataForexHistory(tdPair, tfCfg, decimals) {
      const key = await this.getTwelveDataKey();
      if (!key) return [];
      const cKey = `td_${tdPair}_${tfCfg.tf}`;
      const cached = this.historyCache.get(cKey);
      if (cached && (Date.now() - cached.ts) < 60000) {
        return cached.bars.map(b => ({ ...b }));
      }
      try {
        const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(tdPair)}&interval=${tfCfg.td}&outputsize=240&apikey=${encodeURIComponent(key)}`;
        const res = await fetch(url);
        if (!res.ok) return [];
        const json = await res.json();
        if (json?.status === "error" || !Array.isArray(json.values)) return [];
        const bars = this.normalizeCandles(json.values.map(v => {
          const iso = v.datetime.includes(" ") ? v.datetime.replace(" ", "T") + "Z" : v.datetime + "T00:00:00Z";
          return {
            time: Date.parse(iso),
            open: Number(Number(v.open).toFixed(decimals)),
            high: Number(Number(v.high).toFixed(decimals)),
            low: Number(Number(v.low).toFixed(decimals)),
            close: Number(Number(v.close).toFixed(decimals)),
            volume: 0
          };
        }));
        if (bars.length > 0) {
          this.historyCache.set(cKey, { ts: Date.now(), bars: bars.map(b => ({ ...b })) });
        }
        return bars;
      } catch (_) {
        return [];
      }
    }

    async loadHistory(pairCfg, tfCfg) {
      if (pairCfg.provider === "bybit") {
        return await this.fetchBybitHistory(pairCfg, tfCfg);
      }

      // Jalur tunggal Forex EURO/USD: Deriv Global Edge utama, Twelve Data cadangan
      const derivBars = await this.fetchDerivForexHistory(pairCfg.derivSym, tfCfg, pairCfg.decimals);
      if (derivBars.length > 0) return derivBars;
      return await this.fetchTwelveDataForexHistory(pairCfg.tdPair, tfCfg, pairCfg.decimals);
    }

    connectSingleStream(pairCfg, tfCfg, onTick) {
      if (typeof this.activeCleanup === "function") {
        this.activeCleanup();
        this.activeCleanup = null;
      }

      let closed = false;
      let ws = null;
      let pingTimer = null;
      let reconnectTimer = null;

      const connect = () => {
        if (closed) return;

        if (pairCfg.provider === "bybit") {
          const cat = pairCfg._resolvedBybitCat || pairCfg.bybitCategory;
          ws = new WebSocket(`wss://stream.bybit.com/v5/public/${cat}`);
          ws.onopen = () => {
            if (closed) return;
            ws.send(JSON.stringify({
              op: "subscribe",
              args: [`publicTrade.${pairCfg.bybitSym}`, `tickers.${pairCfg.bybitSym}`]
            }));
            pingTimer = setInterval(() => {
              if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ op: "ping" }));
              }
            }, 18000);
          };
          ws.onmessage = (ev) => {
            if (closed) return;
            try {
              const msg = JSON.parse(ev.data);
              const list = Array.isArray(msg?.data) ? msg.data : (msg?.data ? [msg.data] : []);
              for (const d of list) {
                const px = d?.p || d?.lastPrice;
                const vol = Number(d?.v || 0);
                if (px) onTick(Number(px), vol);
              }
            } catch (_) {}
          };
        } else {
          // Forex EURO/USD single dedicated stream
          ws = new WebSocket("wss://ws.derivws.com/websockets/v3?app_id=1089");
          ws.onopen = () => {
            if (closed) return;
            ws.send(JSON.stringify({ ticks: pairCfg.derivSym, subscribe: 1 }));
            pingTimer = setInterval(() => {
              if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ ping: 1 }));
              }
            }, 15000);
          };
          ws.onmessage = (ev) => {
            if (closed) return;
            try {
              const msg = JSON.parse(ev.data);
              if (msg?.tick?.quote) {
                onTick(Number(msg.tick.quote), 0);
              }
            } catch (_) {}
          };
        }

        ws.onclose = () => {
          clearInterval(pingTimer);
          if (!closed) {
            reconnectTimer = setTimeout(connect, 1500);
          }
        };
      };

      connect();

      const cleanup = () => {
        closed = true;
        clearInterval(pingTimer);
        clearTimeout(reconnectTimer);
        try {
          if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
            ws.close();
          }
        } catch (_) {}
      };

      this.activeCleanup = cleanup;
      return cleanup;
    }
  }

  class GFXChartEngine {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.callbacks = callbacks;

      this.candles = [];
      this.pairCfg = GFX_PAIRS[1];
      this.tfCfg = GFX_TIMEFRAMES[1];

      this.barStep = 9;
      this.rightOffsetBars = 3;
      this.scrollBars = 0;
      this.showEMA = true;
      this.showSNR = true;

      this.crosshair = null;
      this.isDragging = false;
      this.dragStartX = 0;
      this.dragStartScroll = 0;
      this.pinchStartDist = 0;
      this.pinchStartStep = 9;

      this.rafPending = false;
      this.statusMessage = "Memuat data...";

      this.bindEvents();
      this.resize();
    }

    resize() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const w = Math.max(260, Math.floor(rect.width));
      const h = Math.max(320, Math.floor(rect.height));

      this.width = w;
      this.height = h;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.requestDraw();
    }

    setSeries(pairCfg, tfCfg, candles) {
      this.pairCfg = pairCfg;
      this.tfCfg = tfCfg;
      this.candles = Array.isArray(candles) ? candles : [];
      this.scrollBars = 0;
      this.crosshair = null;
      this.statusMessage = this.candles.length === 0 ? `Memuat ${pairCfg.sourceLabel}...` : "";
      this.requestDraw();
      this.notifyLiveState();
    }

    resetToLive() {
      this.scrollBars = 0;
      this.crosshair = null;
      this.requestDraw();
      if (typeof this.callbacks.onScrollChange === "function") {
        this.callbacks.onScrollChange(0);
      }
    }

    ingestTick(rawPrice, volumeDelta = 0) {
      const num = Number(rawPrice);
      if (Number.isNaN(num) || num <= 0) return;

      const price = Number(num.toFixed(this.pairCfg.decimals));
      const bucketMs = Math.floor(Date.now() / (this.tfCfg.sec * 1000)) * (this.tfCfg.sec * 1000);
      const last = this.candles[this.candles.length - 1];

      if (!last || last.time < bucketMs) {
        this.candles.push({
          time: bucketMs,
          open: price,
          high: price,
          low: price,
          close: price,
          volume: volumeDelta
        });
        if (this.candles.length > 400) this.candles.shift();
        if (this.scrollBars > 0) this.scrollBars += 1;
      } else {
        last.close = price;
        last.high = Math.max(last.high, price);
        last.low = Math.min(last.low, price);
        last.volume = Number((last.volume + volumeDelta).toFixed(4));
      }

      this.statusMessage = "";
      this.requestDraw();
      this.notifyLiveState();
    }

    notifyLiveState() {
      const latestBar = this.candles[this.candles.length - 1];
      const activeBar = this.crosshair && this.candles[this.crosshair.index]
        ? this.candles[this.crosshair.index]
        : latestBar;

      if (typeof this.callbacks.onUpdate === "function" && latestBar) {
        this.callbacks.onUpdate({
          pairCfg: this.pairCfg,
          tfCfg: this.tfCfg,
          latestBar,
          inspectedBar: activeBar
        });
      }
    }

    computeEMA(period) {
      const res = new Array(this.candles.length).fill(null);
      if (this.candles.length < period) return res;
      const k = 2 / (period + 1);
      let sum = 0;
      for (let i = 0; i < period; i++) sum += this.candles[i].close;
      let ema = sum / period;
      res[period - 1] = ema;
      for (let i = period; i < this.candles.length; i++) {
        ema = this.candles[i].close * k + ema * (1 - k);
        res[i] = ema;
      }
      return res;
    }

    detectKeyLevels(visibleSlice) {
      if (visibleSlice.length < 12) return [];
      const levels = [];
      for (let i = 3; i < visibleSlice.length - 3; i++) {
        const c = visibleSlice[i];
        const isSwingHigh = c.high > visibleSlice[i - 1].high && c.high > visibleSlice[i - 2].high &&
                            c.high > visibleSlice[i + 1].high && c.high > visibleSlice[i + 2].high;
        const isSwingLow = c.low < visibleSlice[i - 1].low && c.low < visibleSlice[i - 2].low &&
                           c.low < visibleSlice[i + 1].low && c.low < visibleSlice[i + 2].low;
        if (isSwingHigh) levels.push({ price: c.high, type: "R" });
        if (isSwingLow) levels.push({ price: c.low, type: "S" });
      }
      const resLevels = levels.filter(l => l.type === "R").slice(-2);
      const supLevels = levels.filter(l => l.type === "S").slice(-2);
      return [...resLevels, ...supLevels];
    }

    getCountdownText() {
      const nowSec = Math.floor(Date.now() / 1000);
      const rem = this.tfCfg.sec - (nowSec % this.tfCfg.sec);
      const h = Math.floor(rem / 3600);
      const m = Math.floor((rem % 3600) / 60);
      const s = rem % 60;
      if (h > 0) {
        return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
      }
      return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }

    requestDraw() {
      if (this.rafPending) return;
      this.rafPending = true;
      requestAnimationFrame(() => {
        this.rafPending = false;
        this.draw();
      });
    }

    draw() {
      const ctx = this.ctx;
      const W = this.width;
      const H = this.height;
      if (!W || !H) return;

      const rightAxisW = this.pairCfg.decimals >= 5 ? 66 : 60;
      const bottomAxisH = 24;
      const topPad = 14;
      const plotW = W - rightAxisW;
      const plotH = H - bottomAxisH;
      const priceAreaTop = topPad;
      const priceAreaBottom = plotH - 36;
      const priceAreaH = Math.max(80, priceAreaBottom - priceAreaTop);

      ctx.fillStyle = "#090d14";
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255, 255, 255, 0.035)";
      ctx.font = "900 42px Inter, -apple-system, sans-serif";
      ctx.fillText("GFX", plotW / 2, plotH / 2 - 12);
      ctx.font = "700 12px Inter, -apple-system, sans-serif";
      ctx.fillText(`${this.pairCfg.id} • ${this.tfCfg.label} (${this.pairCfg.sourceLabel})`, plotW / 2, plotH / 2 + 18);
      ctx.restore();

      if (this.candles.length === 0) {
        ctx.fillStyle = "#94a3b8";
        ctx.font = "600 12px Inter, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(this.statusMessage || "Memuat data...", plotW / 2, plotH / 2 + 44);
        return;
      }

      const maxVisibleBars = Math.max(10, Math.floor((plotW - this.rightOffsetBars * this.barStep) / this.barStep));
      const maxScroll = Math.max(0, this.candles.length - 5);
      this.scrollBars = Math.max(0, Math.min(this.scrollBars, maxScroll));

      const endIdx = this.candles.length - this.scrollBars;
      const startIdx = Math.max(0, endIdx - maxVisibleBars);
      const visible = this.candles.slice(startIdx, endIdx);
      if (visible.length === 0) return;

      let minP = Infinity;
      let maxP = -Infinity;
      let maxVol = 0;
      for (const c of visible) {
        if (c.low < minP) minP = c.low;
        if (c.high > maxP) maxP = c.high;
        if (c.volume > maxVol) maxVol = c.volume;
      }
      if (maxP === minP) {
        const pad = Math.pow(10, -this.pairCfg.decimals) * 10;
        maxP += pad;
        minP -= pad;
      }
      const pSpan = maxP - minP;
      minP -= pSpan * 0.08;
      maxP += pSpan * 0.08;

      const priceToY = (p) => priceAreaTop + ((maxP - p) / (maxP - minP)) * priceAreaH;
      const yToPrice = (y) => maxP - ((y - priceAreaTop) / priceAreaH) * (maxP - minP);
      const indexToX = (globalIdx) => {
        const offsetFromEnd = (endIdx - 1) - globalIdx;
        return plotW - (this.rightOffsetBars * this.barStep) - (offsetFromEnd * this.barStep) - (this.barStep / 2);
      };

      const gridRows = 5;
      ctx.font = "600 10px Inter, -apple-system, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";

      for (let i = 0; i <= gridRows; i++) {
        const ratio = i / gridRows;
        const y = Math.round(priceAreaTop + ratio * priceAreaH) + 0.5;
        const priceVal = maxP - ratio * (maxP - minP);

        ctx.strokeStyle = "rgba(255, 255, 255, 0.045)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(plotW, y);
        ctx.stroke();

        ctx.fillStyle = "#64748b";
        ctx.fillText(priceVal.toFixed(this.pairCfg.decimals), plotW + 6, y);
      }

      ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
      ctx.beginPath();
      ctx.moveTo(plotW + 0.5, 0);
      ctx.lineTo(plotW + 0.5, H);
      ctx.moveTo(0, plotH + 0.5);
      ctx.lineTo(W, plotH + 0.5);
      ctx.stroke();

      if (this.showSNR) {
        const levels = this.detectKeyLevels(visible);
        for (const lv of levels) {
          const y = Math.round(priceToY(lv.price)) + 0.5;
          if (y < priceAreaTop || y > priceAreaBottom) continue;
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = lv.type === "R" ? "rgba(244, 63, 94, 0.42)" : "rgba(16, 185, 129, 0.42)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(plotW, y);
          ctx.stroke();

          ctx.fillStyle = lv.type === "R" ? "rgba(244, 63, 94, 0.8)" : "rgba(16, 185, 129, 0.8)";
          ctx.font = "700 9px Inter, sans-serif";
          ctx.fillText(lv.type === "R" ? "RES" : "SUP", 6, y - 6);
          ctx.restore();
        }
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, plotW, plotH);
      ctx.clip();

      const bodyW = Math.max(2, Math.floor(this.barStep * 0.66));
      const timeStep = Math.max(4, Math.ceil(68 / this.barStep));

      for (let i = startIdx; i < endIdx; i++) {
        const c = this.candles[i];
        const x = indexToX(i);
        const isBull = c.close >= c.open;
        const col = isBull ? "#10b981" : "#ef4444";

        if ((i - startIdx) % timeStep === 0 && x > 24 && x < plotW - 24) {
          ctx.strokeStyle = "rgba(255, 255, 255, 0.035)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(Math.round(x) + 0.5, topPad);
          ctx.lineTo(Math.round(x) + 0.5, plotH);
          ctx.stroke();
        }

        if (maxVol > 0 && c.volume > 0) {
          const volH = Math.max(2, (c.volume / maxVol) * 30);
          ctx.fillStyle = isBull ? "rgba(16, 185, 129, 0.25)" : "rgba(239, 68, 68, 0.25)";
          ctx.fillRect(Math.round(x - bodyW / 2), Math.round(plotH - volH), bodyW, Math.round(volH));
        }

        const yHigh = priceToY(c.high);
        const yLow = priceToY(c.low);
        const yOpen = priceToY(c.open);
        const yClose = priceToY(c.close);

        ctx.strokeStyle = col;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(Math.round(x) + 0.5, yHigh);
        ctx.lineTo(Math.round(x) + 0.5, yLow);
        ctx.stroke();

        const bodyTop = Math.min(yOpen, yClose);
        const bodyH = Math.max(1.5, Math.abs(yClose - yOpen));
        ctx.fillStyle = col;
        ctx.fillRect(Math.round(x - bodyW / 2), Math.round(bodyTop), bodyW, Math.round(bodyH));
      }

      if (this.showEMA) {
        const drawCurve = (series, strokeColor) => {
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          let started = false;
          for (let i = startIdx; i < endIdx; i++) {
            const val = series[i];
            if (val === null) continue;
            const x = indexToX(i);
            const y = priceToY(val);
            if (!started) {
              ctx.moveTo(x, y);
              started = true;
            } else {
              ctx.lineTo(x, y);
            }
          }
          ctx.stroke();
        };
        drawCurve(this.computeEMA(20), "#38bdf8");
        drawCurve(this.computeEMA(50), "#f59e0b");
      }

      ctx.restore();

      ctx.fillStyle = "#64748b";
      ctx.font = "600 9.5px Inter, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = startIdx; i < endIdx; i++) {
        if ((i - startIdx) % timeStep === 0) {
          const x = indexToX(i);
          if (x > 26 && x < plotW - 26) {
            ctx.fillText(formatWIB(this.candles[i].time, this.tfCfg.tf === "D"), x, plotH + bottomAxisH / 2);
          }
        }
      }

      const latest = this.candles[this.candles.length - 1];
      if (latest) {
        const liveY = Math.max(priceAreaTop, Math.min(priceAreaBottom, priceToY(latest.close)));
        const isBullLive = latest.close >= latest.open;
        const liveColor = isBullLive ? "#10b981" : "#ef4444";

        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = liveColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, Math.round(liveY) + 0.5);
        ctx.lineTo(plotW, Math.round(liveY) + 0.5);
        ctx.stroke();
        ctx.restore();

        const tagH = 30;
        const tagY = Math.max(4, Math.min(plotH - tagH - 2, liveY - 11));
        ctx.fillStyle = liveColor;
        ctx.beginPath();
        ctx.roundRect(plotW + 2, tagY, rightAxisW - 4, tagH, 5);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.font = "800 10px Inter, -apple-system, sans-serif";
        ctx.fillText(latest.close.toFixed(this.pairCfg.decimals), plotW + rightAxisW / 2, tagY + 10);

        ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
        ctx.font = "700 9px Inter, -apple-system, sans-serif";
        ctx.fillText(this.getCountdownText(), plotW + rightAxisW / 2, tagY + 22);
      }

      if (this.crosshair) {
        const { x, y, index } = this.crosshair;
        const cx = Math.max(0, Math.min(plotW, x));
        const cy = Math.max(priceAreaTop, Math.min(priceAreaBottom, y));

        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = "rgba(226, 232, 240, 0.45)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.round(cx) + 0.5, topPad);
        ctx.lineTo(Math.round(cx) + 0.5, plotH);
        ctx.moveTo(0, Math.round(cy) + 0.5);
        ctx.lineTo(plotW, Math.round(cy) + 0.5);
        ctx.stroke();
        ctx.restore();

        const hoverPrice = yToPrice(cy);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(plotW + 2, cy - 9, rightAxisW - 4, 18);
        ctx.fillStyle = "#f8fafc";
        ctx.textAlign = "center";
        ctx.font = "700 9.5px Inter, sans-serif";
        ctx.fillText(hoverPrice.toFixed(this.pairCfg.decimals), plotW + rightAxisW / 2, cy);

        const bar = this.candles[index];
        if (bar) {
          const timeStr = formatWIB(bar.time, true) + " WIB";
          const boxW = 92;
          const boxX = Math.max(2, Math.min(plotW - boxW - 2, cx - boxW / 2));
          ctx.fillStyle = "#1e293b";
          ctx.fillRect(boxX, plotH + 2, boxW, bottomAxisH - 4);
          ctx.fillStyle = "#f8fafc";
          ctx.fillText(timeStr, boxX + boxW / 2, plotH + bottomAxisH / 2);
        }
      }
    }

    updateCrosshairFromPoint(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const rightAxisW = this.pairCfg.decimals >= 5 ? 66 : 60;
      const plotW = this.width - rightAxisW;

      if (x < 0 || x > plotW || y < 0 || y > this.height - 24 || this.candles.length === 0) {
        this.crosshair = null;
        this.requestDraw();
        this.notifyLiveState();
        return;
      }

      const endIdx = this.candles.length - this.scrollBars;
      const offsetFromEnd = Math.round((plotW - (this.rightOffsetBars * this.barStep) - x - (this.barStep / 2)) / this.barStep);
      const index = Math.max(0, Math.min(this.candles.length - 1, (endIdx - 1) - offsetFromEnd));

      this.crosshair = { x, y, index };
      this.requestDraw();
      this.notifyLiveState();
    }

    bindEvents() {
      this.canvas.addEventListener("mousedown", (e) => {
        this.isDragging = true;
        this.dragStartX = e.clientX;
        this.dragStartScroll = this.scrollBars;
      });

      window.addEventListener("mousemove", (e) => {
        if (this.isDragging) {
          const dx = e.clientX - this.dragStartX;
          const deltaBars = Math.round(dx / this.barStep);
          this.scrollBars = Math.max(0, this.dragStartScroll + deltaBars);
          this.requestDraw();
          if (typeof this.callbacks.onScrollChange === "function") {
            this.callbacks.onScrollChange(this.scrollBars);
          }
        }
      });

      window.addEventListener("mouseup", () => {
        this.isDragging = false;
      });

      this.canvas.addEventListener("mousemove", (e) => {
        if (!this.isDragging) this.updateCrosshairFromPoint(e.clientX, e.clientY);
      });

      this.canvas.addEventListener("mouseleave", () => {
        this.crosshair = null;
        this.requestDraw();
        this.notifyLiveState();
      });

      this.canvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        const stepDelta = e.deltaY < 0 ? 1.5 : -1.5;
        this.barStep = Math.max(3, Math.min(28, this.barStep + stepDelta));
        this.requestDraw();
      }, { passive: false });

      this.canvas.addEventListener("touchstart", (e) => {
        if (e.touches.length === 1) {
          this.isDragging = true;
          this.dragStartX = e.touches[0].clientX;
          this.dragStartScroll = this.scrollBars;
          this.updateCrosshairFromPoint(e.touches[0].clientX, e.touches[0].clientY);
        } else if (e.touches.length === 2) {
          this.isDragging = false;
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          this.pinchStartDist = Math.hypot(dx, dy);
          this.pinchStartStep = this.barStep;
        }
      }, { passive: true });

      this.canvas.addEventListener("touchmove", (e) => {
        if (e.touches.length === 1 && this.isDragging) {
          e.preventDefault();
          const dx = e.touches[0].clientX - this.dragStartX;
          const deltaBars = Math.round(dx / this.barStep);
          this.scrollBars = Math.max(0, this.dragStartScroll + deltaBars);
          this.updateCrosshairFromPoint(e.touches[0].clientX, e.touches[0].clientY);
          if (typeof this.callbacks.onScrollChange === "function") {
            this.callbacks.onScrollChange(this.scrollBars);
          }
        } else if (e.touches.length === 2 && this.pinchStartDist > 0) {
          e.preventDefault();
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const dist = Math.hypot(dx, dy);
          const scale = dist / this.pinchStartDist;
          this.barStep = Math.max(3, Math.min(28, this.pinchStartStep * scale));
          this.requestDraw();
        }
      }, { passive: false });

      this.canvas.addEventListener("touchend", () => {
        this.isDragging = false;
        this.pinchStartDist = 0;
      });
    }
  }

  class GFXController {
    constructor() {
      this.feedHub = new GFXFeedHub();
      this.engine = null;
      this.currentPairId = "XAUUSD";
      this.currentTf = "15";
      this.mounted = false;
      this.clockTimer = null;
      this.loadToken = 0;
    }

    getPair() {
      return GFX_PAIRS.find(p => p.id === this.currentPairId) || GFX_PAIRS[1];
    }

    getTf() {
      return GFX_TIMEFRAMES.find(t => t.tf === this.currentTf) || GFX_TIMEFRAMES[1];
    }

    mountUI() {
      if (this.mounted) return true;
      const viewChart = document.getElementById("view-chart");
      if (!viewChart) return false;

      const candidates = Array.from(viewChart.querySelectorAll(".wireframe-slot, div"));
      const slot = candidates.find(el =>
        el.children.length === 0 &&
        (
          (el.textContent || "").toLowerCase().includes("wadah chart kosong") ||
          (el.textContent || "").toLowerCase().includes("slot canvas")
        )
      );

      if (!slot) return false;

      slot.classList.remove("h-48", "h-56", "h-64", "flex", "items-center", "justify-center");
      slot.style.height = "auto";
      slot.style.padding = "10px";

      slot.innerHTML = `
        <div id="gfx-terminal-root" style="width:100%;font-family:'Inter',-apple-system,sans-serif;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:6px;">
            <span style="font-size:0.74rem;font-weight:800;letter-spacing:0.02em;">
              GFX Engine <span style="opacity:0.65;font-weight:600;">• Bybit Feed</span>
            </span>
            <span id="gfx-live-badge" style="font-size:0.71rem;font-weight:800;font-variant-numeric:tabular-nums;padding:3px 8px;border-radius:7px;background:rgba(16,185,129,0.18);color:#34d399;white-space:nowrap;">
              ● BYBIT
            </span>
          </div>

          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:6px;">
            ${GFX_PAIRS.map(p => `
              <button type="button" class="gfx-pair-btn" data-pair="${p.id}" style="padding:7px 4px;border-radius:10px;font-size:0.74rem;font-weight:700;border:1px solid ${p.id === this.currentPairId ? '#10b981' : 'rgba(255,255,255,0.12)'};background:${p.id === this.currentPairId ? '#10b981' : 'rgba(255,255,255,0.06)'};color:${p.id === this.currentPairId ? '#ffffff' : 'inherit'};cursor:pointer;transition:all 0.16s ease;">
                ${p.label}
              </button>
            `).join("")}
          </div>

          <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin-bottom:8px;">
            ${GFX_TIMEFRAMES.map(t => `
              <button type="button" class="gfx-tf-btn" data-tf="${t.tf}" style="padding:6px 4px;border-radius:9px;font-size:0.72rem;font-weight:700;border:1px solid ${t.tf === this.currentTf ? '#10b981' : 'rgba(255,255,255,0.12)'};background:${t.tf === this.currentTf ? '#10b981' : 'rgba(255,255,255,0.06)'};color:${t.tf === this.currentTf ? '#ffffff' : 'inherit'};cursor:pointer;transition:all 0.16s ease;">
                ${t.label}
              </button>
            `).join("")}
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;">
            <div id="gfx-ohlc-bar" style="font-size:0.67rem;font-weight:600;font-variant-numeric:tabular-nums;opacity:0.9;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
              Memuat OHLC...
            </div>
            <div style="display:flex;gap:4px;flex-shrink:0;">
              <button type="button" id="gfx-toggle-ema" style="padding:3px 7px;border-radius:6px;font-size:0.65rem;font-weight:800;border:1px solid rgba(56,189,248,0.45);background:rgba(56,189,248,0.18);color:#38bdf8;cursor:pointer;">
                EMA
              </button>
              <button type="button" id="gfx-toggle-snr" style="padding:3px 7px;border-radius:6px;font-size:0.65rem;font-weight:800;border:1px solid rgba(16,185,129,0.45);background:rgba(16,185,129,0.18);color:#34d399;cursor:pointer;">
                SNR
              </button>
              <button type="button" id="gfx-snap-live" style="display:none;padding:3px 7px;border-radius:6px;font-size:0.65rem;font-weight:800;border:1px solid rgba(251,191,36,0.5);background:rgba(251,191,36,0.2);color:#fbbf24;cursor:pointer;">
                ▶ Live
              </button>
            </div>
          </div>

          <div id="gfx-canvas-box" style="width:100%;height:415px;border-radius:16px;overflow:hidden;position:relative;background:#090d14;border:1px solid rgba(255,255,255,0.1);">
            <canvas id="gfx-native-canvas" style="display:block;width:100%;height:100%;touch-action:none;"></canvas>
          </div>
        </div>
      `;

      const canvas = document.getElementById("gfx-native-canvas");
      this.engine = new GFXChartEngine(canvas, {
        onUpdate: ({ pairCfg, inspectedBar, latestBar }) => {
          const badge = document.getElementById("gfx-live-badge");
          const ohlc = document.getElementById("gfx-ohlc-bar");
          if (badge && latestBar) {
            badge.style.background = "rgba(16,185,129,0.18)";
            badge.style.color = "#34d399";
            badge.textContent = `● ${pairCfg.id} ${latestBar.close.toFixed(pairCfg.decimals)} • ${pairCfg.sourceLabel}`;
          }
          if (ohlc && inspectedBar) {
            const diff = inspectedBar.close - inspectedBar.open;
            const pct = inspectedBar.open > 0 ? (diff / inspectedBar.open) * 100 : 0;
            const sign = diff >= 0 ? "+" : "";
            const c = diff >= 0 ? "#34d399" : "#f87171";
            ohlc.innerHTML = `O:${inspectedBar.open.toFixed(pairCfg.decimals)} H:${inspectedBar.high.toFixed(pairCfg.decimals)} L:${inspectedBar.low.toFixed(pairCfg.decimals)} <span style="color:${c};font-weight:800;">C:${inspectedBar.close.toFixed(pairCfg.decimals)} (${sign}${pct.toFixed(2)}%)</span>`;
          }
        },
        onScrollChange: (scrollBars) => {
          const snapBtn = document.getElementById("gfx-snap-live");
          if (snapBtn) snapBtn.style.display = scrollBars > 0 ? "inline-block" : "none";
        }
      });

      slot.querySelectorAll(".gfx-pair-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          this.currentPairId = btn.getAttribute("data-pair");
          slot.querySelectorAll(".gfx-pair-btn").forEach(b => {
            const active = b.getAttribute("data-pair") === this.currentPairId;
            b.style.background = active ? "#10b981" : "rgba(255,255,255,0.06)";
            b.style.borderColor = active ? "#10b981" : "rgba(255,255,255,0.12)";
            b.style.color = active ? "#ffffff" : "inherit";
          });
          this.loadAndStream();
        });
      });

      slot.querySelectorAll(".gfx-tf-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          this.currentTf = btn.getAttribute("data-tf");
          slot.querySelectorAll(".gfx-tf-btn").forEach(b => {
            const active = b.getAttribute("data-tf") === this.currentTf;
            b.style.background = active ? "#10b981" : "rgba(255,255,255,0.06)";
            b.style.borderColor = active ? "#10b981" : "rgba(255,255,255,0.12)";
            b.style.color = active ? "#ffffff" : "inherit";
          });
          this.loadAndStream();
        });
      });

      const emaBtn = document.getElementById("gfx-toggle-ema");
      if (emaBtn) {
        emaBtn.addEventListener("click", () => {
          this.engine.showEMA = !this.engine.showEMA;
          emaBtn.style.opacity = this.engine.showEMA ? "1" : "0.4";
          this.engine.requestDraw();
        });
      }

      const snrBtn = document.getElementById("gfx-toggle-snr");
      if (snrBtn) {
        snrBtn.addEventListener("click", () => {
          this.engine.showSNR = !this.engine.showSNR;
          snrBtn.style.opacity = this.engine.showSNR ? "1" : "0.4";
          this.engine.requestDraw();
        });
      }

      const snapBtn = document.getElementById("gfx-snap-live");
      if (snapBtn) {
        snapBtn.addEventListener("click", () => this.engine.resetToLive());
      }

      new ResizeObserver(() => {
        if (this.engine) this.engine.resize();
      }).observe(document.getElementById("gfx-canvas-box"));

      this.clockTimer = setInterval(() => {
        if (this.engine && this.engine.candles.length > 0) {
          this.engine.requestDraw();
        }
      }, 1000);

      window.GFX = this;
      this.mounted = true;
      return true;
    }

    async loadAndStream() {
      if (!this.mountUI() || !this.engine) return;
      this.engine.resize();

      const token = ++this.loadToken;
      const pairCfg = this.getPair();
      const tfCfg = this.getTf();
      const badge = document.getElementById("gfx-live-badge");

      if (badge) {
        badge.style.background = "rgba(251,191,36,0.18)";
        badge.style.color = "#fbbf24";
        badge.textContent = `● Memuat ${pairCfg.sourceLabel}...`;
      }

      this.engine.setSeries(pairCfg, tfCfg, []);

      // 1. Muat 240 candle historis terlebih dahulu agar grafik penuh dan tidak hanya 1 candle
      const historyBars = await this.feedHub.loadHistory(pairCfg, tfCfg);
      if (token !== this.loadToken) return;

      if (historyBars.length > 0) {
        this.engine.setSeries(pairCfg, tfCfg, historyBars);
      }

      // 2. Sambungkan ke satu WebSocket tunggal (Bybit untuk 5 pair utama, Forex WS untuk EUR/USD)
      this.feedHub.connectSingleStream(pairCfg, tfCfg, (price, vol) => {
        if (token !== this.loadToken) return;
        this.engine.ingestTick(price, vol);
      });
    }
  }

  const gfxApp = new GFXController();

  function initGFXObserver() {
    gfxApp.mountUI();
    const viewChart = document.getElementById("view-chart");
    const navChart = document.getElementById("nav-chart");

    if (navChart) {
      navChart.addEventListener("click", () => {
        setTimeout(() => {
          if (!gfxApp.engine || gfxApp.engine.candles.length === 0) {
            gfxApp.loadAndStream();
          } else {
            gfxApp.engine.resize();
          }
        }, 70);
      });
    }

    if (viewChart) {
      const obs = new MutationObserver(() => {
        if (!viewChart.classList.contains("hidden")) {
          setTimeout(() => {
            if (!gfxApp.engine || gfxApp.engine.candles.length === 0) {
              gfxApp.loadAndStream();
            } else {
              gfxApp.engine.resize();
            }
          }, 60);
        }
      });
      obs.observe(viewChart, { attributes: true, attributeFilter: ["class"] });

      if (!viewChart.classList.contains("hidden")) {
        gfxApp.loadAndStream();
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGFXObserver);
  } else {
    initGFXObserver();
  }
})();
