(() => {
  "use strict";

  const GFX_PAIRS = [
    {
      id: "XAUUSD",
      label: "XAU/USD",
      title: "XAU/USD • PEPPERSTONE",
      sourceLabel: "PEPPERSTONE",
      provider: "spot_gold",
      decimals: 2,
      tdPair: "XAU/USD",
      derivSym: "frxXAUUSD",
      okxSwap: "XAU-USDT-SWAP"
    },
    {
      id: "BTCUSD",
      label: "BTC/USD",
      title: "BTC/USD • PEPPERSTONE",
      sourceLabel: "PEPPERSTONE",
      provider: "usd_spot",
      decimals: 2,
      cbProduct: "BTC-USD",
      krakenRest: "XBTUSD",
      krakenWs: "BTC/USD"
    },
    {
      id: "SOLUSD",
      label: "SOL/USD",
      title: "SOL/USD • PEPPERSTONE",
      sourceLabel: "PEPPERSTONE",
      provider: "usd_spot",
      decimals: 2,
      cbProduct: "SOL-USD",
      krakenRest: "SOLUSD",
      krakenWs: "SOL/USD"
    },
    {
      id: "EHTUSD",
      label: "EHT/USD",
      title: "EHT/USD • PEPPERSTONE",
      sourceLabel: "PEPPERSTONE",
      provider: "usd_spot",
      decimals: 2,
      cbProduct: "ETH-USD",
      krakenRest: "ETHUSD",
      krakenWs: "ETH/USD"
    },
    {
      id: "XRPUSD",
      label: "XRP/USD",
      title: "XRP/USD • PEPPERSTONE",
      sourceLabel: "PEPPERSTONE",
      provider: "usd_spot",
      decimals: 4,
      cbProduct: "XRP-USD",
      krakenRest: "XRPUSD",
      krakenWs: "XRP/USD"
    },
    {
      id: "HYPEUSD",
      label: "HYPE/USD",
      title: "HYPE/USD • PEPPERSTONE",
      sourceLabel: "PEPPERSTONE",
      provider: "hyperliquid_usd",
      decimals: 2,
      hlCoin: "HYPE"
    }
  ];

  const GFX_TIMEFRAMES = [
    { tf: "5",   label: "5M",  sec: 300,   cbGran: 300,   krakenMin: 5,    okx: "5m",  hl: "5m",  td: "5min" },
    { tf: "15",  label: "15M", sec: 900,   cbGran: 900,   krakenMin: 15,   okx: "15m", hl: "15m", td: "15min" },
    { tf: "60",  label: "1H",  sec: 3600,  cbGran: 3600,  krakenMin: 60,   okx: "1H",  hl: "1h",  td: "1h" },
    { tf: "240", label: "4H",  sec: 14400, cbGran: 3600,  krakenMin: 240,  okx: "4H",  hl: "4h",  td: "4h" },
    { tf: "D",   label: "1D",  sec: 86400, cbGran: 86400, krakenMin: 1440, okx: "1D",  hl: "1d",  td: "1day" }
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
      this.serverClockOffsetMs = 0;
    }

    syncClockFromResponse(res) {
      try {
        const dateHeader = res?.headers?.get("date");
        if (dateHeader) {
          const serverMs = Date.parse(dateHeader);
          if (!Number.isNaN(serverMs)) {
            this.serverClockOffsetMs = serverMs - Date.now();
          }
        }
      } catch (_) {}
    }

    nowGlobalMs() {
      return Date.now() + this.serverClockOffsetMs;
    }

    async getTwelveDataKey() {
      if (this.cachedTdKey !== null) return this.cachedTdKey;
      if (!window.GenzDB?.sb) {
        await new Promise(r => setTimeout(r, 250));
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
      this.cachedTdKey = "";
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

    async fetchCoinbaseUsdCandles(pairCfg, tfCfg) {
      try {
        const url = `https://api.exchange.coinbase.com/products/${pairCfg.cbProduct}/candles?granularity=${tfCfg.cbGran}`;
        const res = await fetch(url);
        if (!res.ok) return [];
        this.syncClockFromResponse(res);
        const rows = await res.json();
        if (!Array.isArray(rows) || rows.length === 0) return [];

        const raw = rows.map(r => ({
          time: Number(r[0]) * 1000,
          low: Number(Number(r[1]).toFixed(pairCfg.decimals)),
          high: Number(Number(r[2]).toFixed(pairCfg.decimals)),
          open: Number(Number(r[3]).toFixed(pairCfg.decimals)),
          close: Number(Number(r[4]).toFixed(pairCfg.decimals)),
          volume: Number(r[5] || 0)
        }));
        const sorted = this.normalizeCandles(raw);

        if (tfCfg.sec !== 14400) {
          return sorted.slice(-240);
        }

        const buckets = new Map();
        for (const b of sorted) {
          const bTime = Math.floor(b.time / 14400000) * 14400000;
          const ex = buckets.get(bTime);
          if (!ex) {
            buckets.set(bTime, { ...b, time: bTime });
          } else {
            ex.high = Math.max(ex.high, b.high);
            ex.low = Math.min(ex.low, b.low);
            ex.close = b.close;
            ex.volume += b.volume;
          }
        }
        return Array.from(buckets.values()).slice(-240);
      } catch (_) {
        return [];
      }
    }

    async fetchKrakenUsdCandles(pairCfg, tfCfg) {
      try {
        const url = `https://api.kraken.com/0/public/OHLC?pair=${pairCfg.krakenRest}&interval=${tfCfg.krakenMin}`;
        const res = await fetch(url);
        if (!res.ok) return [];
        this.syncClockFromResponse(res);
        const json = await res.json();
        if (!json?.result) return [];
        const pairKey = Object.keys(json.result).find(k => k !== "last");
        const rows = pairKey ? json.result[pairKey] : null;
        if (!Array.isArray(rows) || rows.length === 0) return [];
        return this.normalizeCandles(rows.slice(-240).map(r => ({
          time: Number(r[0]) * 1000,
          open: Number(Number(r[1]).toFixed(pairCfg.decimals)),
          high: Number(Number(r[2]).toFixed(pairCfg.decimals)),
          low: Number(Number(r[3]).toFixed(pairCfg.decimals)),
          close: Number(Number(r[4]).toFixed(pairCfg.decimals)),
          volume: Number(r[6] || 0)
        })));
      } catch (_) {
        return [];
      }
    }

    async fetchHyperliquidUsdCandles(coin, tfCfg, decimals) {
      try {
        const now = this.nowGlobalMs();
        const startTime = now - (240 * tfCfg.sec * 1000);
        const res = await fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "candleSnapshot",
            req: {
              coin,
              interval: tfCfg.hl,
              startTime,
              endTime: now
            }
          })
        });
        if (!res.ok) return [];
        this.syncClockFromResponse(res);
        const list = await res.json();
        if (!Array.isArray(list) || list.length === 0) return [];
        return this.normalizeCandles(list.map(k => ({
          time: Number(k.t),
          open: Number(Number(k.o).toFixed(decimals)),
          high: Number(Number(k.h).toFixed(decimals)),
          low: Number(Number(k.l).toFixed(decimals)),
          close: Number(Number(k.c).toFixed(decimals)),
          volume: Number(k.v || 0)
        })));
      } catch (_) {
        return [];
      }
    }

    async fetchGlobalSpotGoldPrice() {
      try {
        const res = await fetch("https://data-asg.goldprice.org/dbXRates/USD");
        if (!res.ok) return null;
        this.syncClockFromResponse(res);
        const json = await res.json();
        const px = Number(json?.items?.[0]?.xauPrice);
        return (!Number.isNaN(px) && px > 500) ? px : null;
      } catch (_) {
        return null;
      }
    }

    fetchDerivSpotGoldCandles(derivSym, tfCfg, decimals) {
      return new Promise(resolve => {
        let done = false;
        let ws = null;
        const timer = setTimeout(() => {
          if (!done) {
            done = true;
            try { if (ws) ws.close(); } catch (_) {}
            resolve([]);
          }
        }, 3200);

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

    async fetchTwelveDataSpotCandles(tdPair, tfCfg, decimals) {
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
        this.syncClockFromResponse(res);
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

    async fetchOkxCalibratedGoldCandles(pairCfg, tfCfg, spotRefPrice) {
      try {
        const url = `https://www.okx.com/api/v5/market/candles?instId=${pairCfg.okxSwap}&bar=${tfCfg.okx}&limit=240`;
        const res = await fetch(url);
        if (!res.ok) return [];
        this.syncClockFromResponse(res);
        const json = await res.json();
        const rows = json?.data;
        if (!Array.isArray(rows) || rows.length === 0) return [];

        const raw = this.normalizeCandles(rows.map(k => ({
          time: Number(k[0]),
          open: Number(k[1]),
          high: Number(k[2]),
          low: Number(k[3]),
          close: Number(k[4]),
          volume: Number(k[5] || 0)
        })));

        if (raw.length === 0) return [];
        const latestSwap = raw[raw.length - 1].close;
        const basis = (spotRefPrice && spotRefPrice > 500) ? (spotRefPrice - latestSwap) : 0;

        return raw.map(b => ({
          time: b.time,
          open: Number((b.open + basis).toFixed(pairCfg.decimals)),
          high: Number((b.high + basis).toFixed(pairCfg.decimals)),
          low: Number((b.low + basis).toFixed(pairCfg.decimals)),
          close: Number((b.close + basis).toFixed(pairCfg.decimals)),
          volume: b.volume
        }));
      } catch (_) {
        return [];
      }
    }

    async loadHistory(pairCfg, tfCfg) {
      if (pairCfg.provider === "hyperliquid_usd") {
        return await this.fetchHyperliquidUsdCandles(pairCfg.hlCoin, tfCfg, pairCfg.decimals);
      }

      if (pairCfg.provider === "spot_gold") {
        // Jalankan seluruh sumber spot & referensi global secara paralel (tanpa antre lambat)
        const [spotRef, tdBars, derivBars] = await Promise.all([
          this.fetchGlobalSpotGoldPrice(),
          this.fetchTwelveDataSpotCandles(pairCfg.tdPair, tfCfg, pairCfg.decimals),
          this.fetchDerivSpotGoldCandles(pairCfg.derivSym, tfCfg, pairCfg.decimals)
        ]);

        let bars = tdBars.length > 0 ? tdBars : derivBars;

        // Jika sumber spot utama belum merespons, gunakan feed terkalibrasi harga Spot Gold global
        if (bars.length === 0) {
          bars = await this.fetchOkxCalibratedGoldCandles(pairCfg, tfCfg, spotRef);
        } else if (spotRef && spotRef > 500) {
          const last = bars[bars.length - 1];
          last.close = Number(spotRef.toFixed(pairCfg.decimals));
          last.high = Math.max(last.high, last.close);
          last.low = Math.min(last.low, last.close);
        }

        return bars;
      }

      // Pure USD Crypto (BTC/USD, SOL/USD, EHT/USD, XRP/USD)
      const cbBars = await this.fetchCoinbaseUsdCandles(pairCfg, tfCfg);
      if (cbBars.length > 0) return cbBars;
      return await this.fetchKrakenUsdCandles(pairCfg, tfCfg);
    }

    connectFastStream(pairCfg, tfCfg, onTick) {
      if (typeof this.activeCleanup === "function") {
        this.activeCleanup();
        this.activeCleanup = null;
      }

      let closed = false;
      const sockets = [];
      const timers = [];

      const spawnWs = (url, onOpen, onMsg) => {
        if (closed) return;
        try {
          const ws = new WebSocket(url);
          sockets.push(ws);
          ws.onopen = () => { if (!closed) onOpen(ws); };
          ws.onmessage = (ev) => { if (!closed) onMsg(ev, ws); };
          ws.onclose = () => {
            if (!closed) {
              timers.push(setTimeout(() => spawnWs(url, onOpen, onMsg), 1200));
            }
          };
        } catch (_) {}
      };

      if (pairCfg.provider === "hyperliquid_usd") {
        spawnWs(
          "wss://api.hyperliquid.xyz/ws",
          (ws) => {
            ws.send(JSON.stringify({
              method: "subscribe",
              subscription: { type: "trades", coin: pairCfg.hlCoin }
            }));
            ws.send(JSON.stringify({
              method: "subscribe",
              subscription: { type: "allMids" }
            }));
            timers.push(setInterval(() => {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ method: "ping" }));
              }
            }, 18000));
          },
          (ev) => {
            try {
              const msg = JSON.parse(ev.data);
              if (msg?.channel === "trades" && Array.isArray(msg?.data)) {
                for (const tr of msg.data) {
                  if (tr?.px) onTick(Number(tr.px), Number(tr.sz || 0));
                }
              } else if (msg?.channel === "allMids" && msg?.data?.mids?.[pairCfg.hlCoin]) {
                onTick(Number(msg.data.mids[pairCfg.hlCoin]), 0);
              }
            } catch (_) {}
          }
        );
      } else if (pairCfg.provider === "spot_gold") {
        // Sinkronisasi Spot Gold langsung + sub-second tick terkalibrasi basis Spot
        let lastSpotPrice = null;
        let lastSpotTs = 0;
        let spotToSwapBasis = 0;

        this.fetchGlobalSpotGoldPrice().then(px => {
          if (!closed && px) {
            lastSpotPrice = px;
            lastSpotTs = Date.now();
            onTick(px, 0);
          }
        });

        // 1. Direct Spot Gold WebSocket (Deriv Spot v3)
        spawnWs(
          "wss://ws.derivws.com/websockets/v3?app_id=1089",
          (ws) => {
            ws.send(JSON.stringify({ ticks: pairCfg.derivSym, subscribe: 1 }));
            timers.push(setInterval(() => {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ ping: 1 }));
              }
            }, 15000));
          },
          (ev) => {
            try {
              const msg = JSON.parse(ev.data);
              if (msg?.tick?.quote) {
                const spotPx = Number(msg.tick.quote);
                if (spotPx > 500) {
                  lastSpotPrice = spotPx;
                  lastSpotTs = Date.now();
                  onTick(spotPx, 0);
                }
              }
            } catch (_) {}
          }
        );

        // 2. Sub-second OKX XAU-USDT-SWAP WS (terkalibrasi otomatis ke harga Spot Gold global)
        spawnWs(
          "wss://ws.okx.com:8443/ws/v5/public",
          (ws) => {
            ws.send(JSON.stringify({
              op: "subscribe",
              args: [
                { channel: "trades", instId: pairCfg.okxSwap },
                { channel: "tickers", instId: pairCfg.okxSwap }
              ]
            }));
          },
          (ev) => {
            try {
              const msg = JSON.parse(ev.data);
              const d = msg?.data?.[0];
              const swapPx = Number(d?.px || d?.last);
              const sz = Number(d?.sz || 0);
              if (!swapPx || swapPx <= 500) return;

              if (lastSpotPrice !== null) {
                if (Date.now() - lastSpotTs < 5000) {
                  spotToSwapBasis = lastSpotPrice - swapPx;
                }
                // Jika Spot aktif (<30 detik terakhir), jalankan tick sub-detik dengan offset Spot presisi
                if (Date.now() - lastSpotTs < 30000) {
                  onTick(swapPx + spotToSwapBasis, sz);
                }
              } else {
                onTick(swapPx, sz);
              }
            } catch (_) {}
          }
        );
      } else {
        // Pure USD Spot WebSocket (Coinbase Exchange Primary + Kraken Fallback)
        let cbConnected = false;

        spawnWs(
          "wss://ws-feed.exchange.coinbase.com",
          (ws) => {
            cbConnected = true;
            ws.send(JSON.stringify({
              type: "subscribe",
              product_ids: [pairCfg.cbProduct],
              channels: ["ticker"]
            }));
          },
          (ev) => {
            try {
              const msg = JSON.parse(ev.data);
              if (msg?.type === "ticker" && msg?.price) {
                onTick(Number(msg.price), Number(msg.last_size || 0));
              }
            } catch (_) {}
          }
        );

        // Fallback otomatis hanya jika Coinbase WS tidak aktif
        const fallbackTimer = setTimeout(() => {
          if (closed || cbConnected) return;
          spawnWs(
            "wss://ws.kraken.com/v2",
            (ws) => {
              ws.send(JSON.stringify({
                method: "subscribe",
                params: { channel: "ticker", symbol: [pairCfg.krakenWs] }
              }));
              ws.send(JSON.stringify({
                method: "subscribe",
                params: { channel: "trade", symbol: [pairCfg.krakenWs] }
              }));
            },
            (ev) => {
              try {
                const msg = JSON.parse(ev.data);
                if ((msg?.channel === "ticker" || msg?.channel === "trade") && Array.isArray(msg?.data)) {
                  for (const d of msg.data) {
                    const px = d?.last || d?.price;
                    const qty = Number(d?.qty || 0);
                    if (px) onTick(Number(px), qty);
                  }
                }
              } catch (_) {}
            }
          );
        }, 2000);
        timers.push(fallbackTimer);
      }

      const cleanup = () => {
        closed = true;
        timers.forEach(t => clearTimeout(t));
        timers.forEach(t => clearInterval(t));
        sockets.forEach(ws => {
          try {
            if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
              ws.close();
            }
          } catch (_) {}
        });
      };

      this.activeCleanup = cleanup;
      return cleanup;
    }
  }

  class GFXChartEngine {
    constructor(canvas, feedHub, callbacks = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.feedHub = feedHub;
      this.callbacks = callbacks;

      this.candles = [];
      this.pairCfg = GFX_PAIRS[0];
      this.tfCfg = GFX_TIMEFRAMES[1];

      this.barStep = 10;
      this.scrollBars = 0;
      this.autoScaleY = true;
      this.priceZoomY = 1.0;
      this.panOffsetY = 0;

      this.showEMA = true;
      this.showSNR = true;

      this.gestureMode = null;
      this.dragStartX = 0;
      this.dragStartY = 0;
      this.dragStartScroll = 0;
      this.dragStartPanY = 0;
      this.dragStartZoomY = 1.0;
      this.dragStartStep = 10;
      this.pinchStartDist = 0;
      this.pinchStartStep = 10;
      this.lastTapTime = 0;

      this.rafPending = false;
      this.statusMessage = "Menghubungkan stream...";

      this.bindEvents();
      this.resize();
    }

    getLayoutMetrics() {
      const rightAxisW = this.pairCfg.decimals >= 4 ? 64 : 60;
      const bottomAxisH = 24;
      const topPad = 14;
      const plotW = Math.max(120, this.width - rightAxisW);
      const plotH = Math.max(160, this.height - bottomAxisH);
      const priceAreaTop = topPad;
      const priceAreaBottom = plotH - 36;
      const priceAreaH = Math.max(80, priceAreaBottom - priceAreaTop);
      return { rightAxisW, bottomAxisH, topPad, plotW, plotH, priceAreaTop, priceAreaBottom, priceAreaH };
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
      this.resetView(false);
      this.statusMessage = this.candles.length === 0 ? `Menghubungkan ${pairCfg.label}...` : "";
      this.requestDraw();
      this.notifyLiveState();
    }

    resetView(emit = true) {
      this.scrollBars = 0;
      this.autoScaleY = true;
      this.priceZoomY = 1.0;
      this.panOffsetY = 0;
      this.requestDraw();
      if (emit && typeof this.callbacks.onViewportChange === "function") {
        this.callbacks.onViewportChange(false);
      }
    }

    isViewportModified() {
      return Math.abs(this.scrollBars) > 0.5 || !this.autoScaleY || Math.abs(this.panOffsetY) > 2;
    }

    emitViewportStatus() {
      if (typeof this.callbacks.onViewportChange === "function") {
        this.callbacks.onViewportChange(this.isViewportModified());
      }
    }

    ingestTick(rawPrice, volumeDelta = 0) {
      const num = Number(rawPrice);
      if (Number.isNaN(num) || num <= 0) return;

      const price = Number(num.toFixed(this.pairCfg.decimals));
      const nowMs = this.feedHub ? this.feedHub.nowGlobalMs() : Date.now();
      const bucketMs = Math.floor(nowMs / (this.tfCfg.sec * 1000)) * (this.tfCfg.sec * 1000);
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
      if (typeof this.callbacks.onUpdate === "function") {
        this.callbacks.onUpdate({
          pairCfg: this.pairCfg,
          tfCfg: this.tfCfg,
          latestBar: latestBar || null,
          inspectedBar: latestBar || null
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
      return [
        ...levels.filter(l => l.type === "R").slice(-2),
        ...levels.filter(l => l.type === "S").slice(-2)
      ];
    }

    getCountdownText() {
      const nowSec = Math.floor((this.feedHub ? this.feedHub.nowGlobalMs() : Date.now()) / 1000);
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

      const { rightAxisW, bottomAxisH, plotW, plotH, priceAreaTop, priceAreaH } = this.getLayoutMetrics();

      ctx.fillStyle = "#090d14";
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255, 255, 255, 0.035)";
      ctx.font = "900 42px Inter, -apple-system, sans-serif";
      ctx.fillText("GFXC", plotW / 2, plotH / 2 - 12);
      ctx.font = "700 12px Inter, -apple-system, sans-serif";
      ctx.fillText(`${this.pairCfg.label} • ${this.tfCfg.label} (${this.pairCfg.sourceLabel})`, plotW / 2, plotH / 2 + 18);
      ctx.restore();

      if (this.candles.length === 0) {
        ctx.fillStyle = "#94a3b8";
        ctx.font = "600 12px Inter, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(this.statusMessage || "Menghubungkan stream...", plotW / 2, plotH / 2 + 44);
        return;
      }

      const baseRightSpaceBars = 4;
      const maxFuturePullBars = -Math.floor((plotW * 0.65) / this.barStep);
      const maxPastScrollBars = Math.max(0, this.candles.length - 3);
      this.scrollBars = Math.max(maxFuturePullBars, Math.min(maxPastScrollBars, this.scrollBars));

      const indexToX = (globalIdx) => {
        const rightEdgeX = plotW - (baseRightSpaceBars * this.barStep);
        const offsetFromLast = (this.candles.length - 1 - globalIdx) - this.scrollBars;
        return rightEdgeX - (offsetFromLast * this.barStep) - (this.barStep / 2);
      };

      let startIdx = this.candles.length;
      let endIdx = 0;
      for (let i = 0; i < this.candles.length; i++) {
        const x = indexToX(i);
        if (x + this.barStep >= 0 && x - this.barStep <= plotW) {
          if (i < startIdx) startIdx = i;
          if (i + 1 > endIdx) endIdx = i + 1;
        }
      }
      if (startIdx >= endIdx) {
        startIdx = Math.max(0, this.candles.length - 1);
        endIdx = this.candles.length;
      }
      const visible = this.candles.slice(startIdx, endIdx);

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

      const rawSpan = (maxP - minP) * 1.18;
      const midPrice = (maxP + minP) / 2;
      const scaledSpan = rawSpan / Math.max(0.2, Math.min(5.0, this.priceZoomY));
      const pricePerPx = scaledSpan / priceAreaH;
      const shiftedMid = midPrice + (this.panOffsetY * pricePerPx);

      const viewMaxP = shiftedMid + scaledSpan / 2;
      const viewMinP = shiftedMid - scaledSpan / 2;

      const priceToY = (p) => priceAreaTop + ((viewMaxP - p) / (viewMaxP - viewMinP)) * priceAreaH;

      const gridRows = 5;
      ctx.font = "600 10px Inter, -apple-system, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";

      for (let i = 0; i <= gridRows; i++) {
        const ratio = i / gridRows;
        const y = Math.round(priceAreaTop + ratio * priceAreaH) + 0.5;
        const priceVal = viewMaxP - ratio * (viewMaxP - viewMinP);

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

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, plotW, plotH);
      ctx.clip();

      if (this.showSNR) {
        const levels = this.detectKeyLevels(visible);
        for (const lv of levels) {
          const y = Math.round(priceToY(lv.price)) + 0.5;
          if (y < -20 || y > plotH + 20) continue;
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = lv.type === "R" ? "rgba(244, 63, 94, 0.42)" : "rgba(16, 185, 129, 0.42)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(plotW, y);
          ctx.stroke();

          ctx.fillStyle = lv.type === "R" ? "rgba(244, 63, 94, 0.85)" : "rgba(16, 185, 129, 0.85)";
          ctx.font = "700 9px Inter, sans-serif";
          ctx.fillText(lv.type === "R" ? "RES" : "SUP", 6, y - 6);
          ctx.restore();
        }
      }

      const bodyW = Math.max(2, Math.floor(this.barStep * 0.66));
      const timeStep = Math.max(3, Math.ceil(68 / this.barStep));

      for (let i = startIdx; i < endIdx; i++) {
        const c = this.candles[i];
        const x = indexToX(i);
        const isBull = c.close >= c.open;
        const col = isBull ? "#10b981" : "#ef4444";

        if (i % timeStep === 0 && x > 24 && x < plotW - 24) {
          ctx.strokeStyle = "rgba(255, 255, 255, 0.035)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(Math.round(x) + 0.5, 0);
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

      const latest = this.candles[this.candles.length - 1];
      if (latest) {
        const rawLiveY = priceToY(latest.close);
        const isBullLive = latest.close >= latest.open;
        const liveColor = isBullLive ? "#10b981" : "#ef4444";

        if (rawLiveY >= 0 && rawLiveY <= plotH) {
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = liveColor;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, Math.round(rawLiveY) + 0.5);
          ctx.lineTo(plotW, Math.round(rawLiveY) + 0.5);
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.restore();

      ctx.fillStyle = "#64748b";
      ctx.font = "600 9.5px Inter, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = startIdx; i < endIdx; i++) {
        if (i % timeStep === 0) {
          const x = indexToX(i);
          if (x > 26 && x < plotW - 26) {
            ctx.fillText(formatWIB(this.candles[i].time, this.tfCfg.tf === "D"), x, plotH + bottomAxisH / 2);
          }
        }
      }

      if (latest) {
        const rawLiveY = priceToY(latest.close);
        const clampedLiveY = Math.max(16, Math.min(plotH - 16, rawLiveY));
        const isBullLive = latest.close >= latest.open;
        const liveColor = isBullLive ? "#10b981" : "#ef4444";

        const tagH = 30;
        const tagY = Math.max(4, Math.min(plotH - tagH - 2, clampedLiveY - 15));
        ctx.fillStyle = liveColor;
        ctx.beginPath();
        ctx.roundRect(plotW + 2, tagY, rightAxisW - 4, tagH, 5);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.font = "800 10px Inter, -apple-system, sans-serif";
        ctx.fillText(latest.close.toFixed(this.pairCfg.decimals), plotW + rightAxisW / 2, tagY + 10);

        ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
        ctx.font = "700 9px Inter, -apple-system, sans-serif";
        ctx.fillText(this.getCountdownText(), plotW + rightAxisW / 2, tagY + 22);
      }
    }

    detectHitZone(localX, localY) {
      const { plotW, plotH } = this.getLayoutMetrics();
      if (localX > plotW) return "priceScale";
      if (localY > plotH) return "timeScale";
      return "pan2d";
    }

    bindEvents() {
      this.canvas.addEventListener("mousedown", (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const lx = e.clientX - rect.left;
        const ly = e.clientY - rect.top;

        this.gestureMode = this.detectHitZone(lx, ly);
        this.dragStartX = e.clientX;
        this.dragStartY = e.clientY;
        this.dragStartScroll = this.scrollBars;
        this.dragStartPanY = this.panOffsetY;
        this.dragStartZoomY = this.priceZoomY;
        this.dragStartStep = this.barStep;
      });

      window.addEventListener("mousemove", (e) => {
        if (!this.gestureMode) return;
        const dx = e.clientX - this.dragStartX;
        const dy = e.clientY - this.dragStartY;

        if (this.gestureMode === "pan2d") {
          this.scrollBars = this.dragStartScroll + (dx / this.barStep);
          this.panOffsetY = this.dragStartPanY + dy;
          this.autoScaleY = false;
        } else if (this.gestureMode === "priceScale") {
          const factor = Math.exp(-dy * 0.008);
          this.priceZoomY = Math.max(0.2, Math.min(5.0, this.dragStartZoomY * factor));
          this.autoScaleY = false;
        } else if (this.gestureMode === "timeScale") {
          const factor = Math.exp(-dx * 0.007);
          this.barStep = Math.max(3, Math.min(34, this.dragStartStep * factor));
        }

        this.requestDraw();
        this.emitViewportStatus();
      });

      window.addEventListener("mouseup", () => {
        this.gestureMode = null;
      });

      this.canvas.addEventListener("dblclick", () => {
        this.resetView(true);
      });

      this.canvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 0.88;
        this.barStep = Math.max(3, Math.min(34, this.barStep * factor));
        this.requestDraw();
      }, { passive: false });

      this.canvas.addEventListener("touchstart", (e) => {
        if (e.touches.length === 1) {
          const now = Date.now();
          if (now - this.lastTapTime < 280) {
            this.resetView(true);
            this.lastTapTime = 0;
            this.gestureMode = null;
            return;
          }
          this.lastTapTime = now;

          const rect = this.canvas.getBoundingClientRect();
          const lx = e.touches[0].clientX - rect.left;
          const ly = e.touches[0].clientY - rect.top;

          this.gestureMode = this.detectHitZone(lx, ly);
          this.dragStartX = e.touches[0].clientX;
          this.dragStartY = e.touches[0].clientY;
          this.dragStartScroll = this.scrollBars;
          this.dragStartPanY = this.panOffsetY;
          this.dragStartZoomY = this.priceZoomY;
          this.dragStartStep = this.barStep;
        } else if (e.touches.length === 2) {
          this.gestureMode = "pinch";
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          this.pinchStartDist = Math.hypot(dx, dy);
          this.pinchStartStep = this.barStep;
        }
      }, { passive: true });

      this.canvas.addEventListener("touchmove", (e) => {
        if (e.touches.length === 1 && this.gestureMode) {
          e.preventDefault();
          const dx = e.touches[0].clientX - this.dragStartX;
          const dy = e.touches[0].clientY - this.dragStartY;

          if (this.gestureMode === "pan2d") {
            this.scrollBars = this.dragStartScroll + (dx / this.barStep);
            this.panOffsetY = this.dragStartPanY + dy;
            this.autoScaleY = false;
          } else if (this.gestureMode === "priceScale") {
            const factor = Math.exp(-dy * 0.008);
            this.priceZoomY = Math.max(0.2, Math.min(5.0, this.dragStartZoomY * factor));
            this.autoScaleY = false;
          } else if (this.gestureMode === "timeScale") {
            const factor = Math.exp(-dx * 0.007);
            this.barStep = Math.max(3, Math.min(34, this.dragStartStep * factor));
          }

          this.requestDraw();
          this.emitViewportStatus();
        } else if (e.touches.length === 2 && this.gestureMode === "pinch" && this.pinchStartDist > 0) {
          e.preventDefault();
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const dist = Math.hypot(dx, dy);
          const scale = dist / this.pinchStartDist;
          this.barStep = Math.max(3, Math.min(34, this.pinchStartStep * scale));
          this.requestDraw();
        }
      }, { passive: false });

      this.canvas.addEventListener("touchend", () => {
        this.gestureMode = null;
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
      return GFX_PAIRS.find(p => p.id === this.currentPairId) || GFX_PAIRS[0];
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
              GFXC Engine <span style="opacity:0.65;font-weight:600;">• Pepperstone</span>
            </span>
            <span id="gfx-live-badge" style="font-size:0.71rem;font-weight:800;font-variant-numeric:tabular-nums;padding:3px 8px;border-radius:7px;background:rgba(16,185,129,0.18);color:#34d399;white-space:nowrap;">
              ● PEPPERSTONE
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
              Menghubungkan stream...
            </div>
            <div style="display:flex;gap:4px;flex-shrink:0;">
              <button type="button" id="gfx-toggle-ema" style="padding:3px 7px;border-radius:6px;font-size:0.65rem;font-weight:800;border:1px solid rgba(56,189,248,0.45);background:rgba(56,189,248,0.18);color:#38bdf8;cursor:pointer;">
                EMA
              </button>
              <button type="button" id="gfx-toggle-snr" style="padding:3px 7px;border-radius:6px;font-size:0.65rem;font-weight:800;border:1px solid rgba(16,185,129,0.45);background:rgba(16,185,129,0.18);color:#34d399;cursor:pointer;">
                SNR
              </button>
              <button type="button" id="gfx-snap-live" style="display:none;padding:3px 7px;border-radius:6px;font-size:0.65rem;font-weight:800;border:1px solid rgba(251,191,36,0.5);background:rgba(251,191,36,0.2);color:#fbbf24;cursor:pointer;">
                ⟲ Reset
              </button>
            </div>
          </div>

          <div id="gfx-canvas-box" style="width:100%;height:415px;border-radius:16px;overflow:hidden;position:relative;background:#090d14;border:1px solid rgba(255,255,255,0.1);">
            <canvas id="gfx-native-canvas" style="display:block;width:100%;height:100%;touch-action:none;"></canvas>
          </div>
        </div>
      `;

      const canvas = document.getElementById("gfx-native-canvas");
      this.engine = new GFXChartEngine(canvas, this.feedHub, {
        onUpdate: ({ pairCfg, inspectedBar, latestBar }) => {
          const badge = document.getElementById("gfx-live-badge");
          const ohlc = document.getElementById("gfx-ohlc-bar");
          if (badge) {
            if (latestBar) {
              badge.style.background = "rgba(16,185,129,0.18)";
              badge.style.color = "#34d399";
              badge.textContent = `● ${pairCfg.label} ${latestBar.close.toFixed(pairCfg.decimals)} • ${pairCfg.sourceLabel}`;
            } else {
              badge.style.background = "rgba(251,191,36,0.18)";
              badge.style.color = "#fbbf24";
              badge.textContent = `● ${pairCfg.label} • ${pairCfg.sourceLabel}`;
            }
          }
          if (ohlc) {
            if (inspectedBar) {
              const diff = inspectedBar.close - inspectedBar.open;
              const pct = inspectedBar.open > 0 ? (diff / inspectedBar.open) * 100 : 0;
              const sign = diff >= 0 ? "+" : "";
              const c = diff >= 0 ? "#34d399" : "#f87171";
              ohlc.innerHTML = `O:${inspectedBar.open.toFixed(pairCfg.decimals)} H:${inspectedBar.high.toFixed(pairCfg.decimals)} L:${inspectedBar.low.toFixed(pairCfg.decimals)} <span style="color:${c};font-weight:800;">C:${inspectedBar.close.toFixed(pairCfg.decimals)} (${sign}${pct.toFixed(2)}%)</span>`;
            } else {
              ohlc.textContent = `Menghubungkan ${pairCfg.label}...`;
            }
          }
        },
        onViewportChange: (modified) => {
          const snapBtn = document.getElementById("gfx-snap-live");
          if (snapBtn) snapBtn.style.display = modified ? "inline-block" : "none";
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
        snapBtn.addEventListener("click", () => this.engine.resetView(true));
      }

      new ResizeObserver(() => {
        if (this.engine) this.engine.resize();
      }).observe(document.getElementById("gfx-canvas-box"));

      this.clockTimer = setInterval(() => {
        if (this.engine && this.engine.candles.length > 0) {
          this.engine.requestDraw();
        }
      }, 1000);

      window.GFXC = this;
      this.mounted = true;
      return true;
    }

    async loadAndStream() {
      if (!this.mountUI() || !this.engine) return;
      this.engine.resize();

      const token = ++this.loadToken;
      const pairCfg = this.getPair();
      const tfCfg = this.getTf();

      this.engine.setSeries(pairCfg, tfCfg, []);

      // Jalankan WebSocket real-time langsung di ms ke-0 tanpa menunggu REST selesai
      this.feedHub.connectFastStream(pairCfg, tfCfg, (price, vol) => {
        if (token !== this.loadToken) return;
        this.engine.ingestTick(price, vol);
      });

      // Muat histori 240 candle secara paralel lalu gabungkan dengan tick live yang sudah masuk
      const historyBars = await this.feedHub.loadHistory(pairCfg, tfCfg);
      if (token !== this.loadToken) return;

      if (historyBars.length > 0) {
        const liveCandle = this.engine.candles[this.engine.candles.length - 1];
        if (liveCandle) {
          const lastHist = historyBars[historyBars.length - 1];
          if (lastHist.time === liveCandle.time) {
            lastHist.close = liveCandle.close;
            lastHist.high = Math.max(lastHist.high, liveCandle.high);
            lastHist.low = Math.min(lastHist.low, liveCandle.low);
          } else if (liveCandle.time > lastHist.time) {
            historyBars.push(liveCandle);
          }
        }
        this.engine.setSeries(pairCfg, tfCfg, historyBars);
      }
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
