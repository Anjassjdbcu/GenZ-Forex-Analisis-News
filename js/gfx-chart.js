(() => {
  "use strict";

  const PAIRS = [
    { id: "XAUUSD",  label: "XAU/USD",  src: "PEPPERSTONE", type: "gold", dec: 2, td: "XAU/USD", deriv: "frxXAUUSD", okx: "XAU-USDT-SWAP" },
    { id: "BTCUSD",  label: "BTC/USD",  src: "PEPPERSTONE", type: "usd",  dec: 2, cb: "BTC-USD", krRest: "XBTUSD", krWs: "BTC/USD" },
    { id: "SOLUSD",  label: "SOL/USD",  src: "PEPPERSTONE", type: "usd",  dec: 2, cb: "SOL-USD", krRest: "SOLUSD", krWs: "SOL/USD" },
    { id: "EHTUSD",  label: "EHT/USD",  src: "PEPPERSTONE", type: "usd",  dec: 2, cb: "ETH-USD", krRest: "ETHUSD", krWs: "ETH/USD" },
    { id: "XRPUSD",  label: "XRP/USD",  src: "PEPPERSTONE", type: "usd",  dec: 4, cb: "XRP-USD", krRest: "XRPUSD", krWs: "XRP/USD" },
    { id: "HYPEUSD", label: "HYPE/USD", src: "PEPPERSTONE", type: "hl",   dec: 2, hl: "HYPE" }
  ];

  const TFS = [
    { tf: "5",   label: "5M",  sec: 300,   cb: 300,   kr: 5,    okx: "5m",  hl: "5m",  td: "5min" },
    { tf: "15",  label: "15M", sec: 900,   cb: 900,   kr: 15,   okx: "15m", hl: "15m", td: "15min" },
    { tf: "60",  label: "1H",  sec: 3600,  cb: 3600,  kr: 60,   okx: "1H",  hl: "1h",  td: "1h" },
    { tf: "240", label: "4H",  sec: 14400, cb: 3600,  kr: 240,  okx: "4H",  hl: "4h",  td: "4h" },
    { tf: "D",   label: "1D",  sec: 86400, cb: 86400, kr: 1440, okx: "1D",  hl: "1d",  td: "1day" }
  ];

  const fmtWIB = (ms, full = false) => new Intl.DateTimeFormat("id-ID", full
    ? { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }
    : { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false }
  ).format(new Date(ms));

  class FeedHub {
    constructor() {
      this.tdKey = null;
      this.cache = new Map();
      this.cleanup = null;
      this.clockOffset = 0;
    }

    syncClock(res) {
      const h = res?.headers?.get("date");
      if (h) {
        const t = Date.parse(h);
        if (!Number.isNaN(t)) this.clockOffset = t - Date.now();
      }
    }

    now() {
      return Date.now() + this.clockOffset;
    }

    async getTdKey() {
      if (this.tdKey !== null) return this.tdKey;
      if (!window.GenzDB?.sb) await new Promise(r => setTimeout(r, 250));
      if (!window.GenzDB?.sb) return "";
      try {
        const { data } = await window.GenzDB.sb.from("ai_keys").select("api_key").eq("id", "twelvedata").maybeSingle();
        if (data?.api_key) {
          this.tdKey = data.api_key.trim();
          return this.tdKey;
        }
      } catch (_) {}
      this.tdKey = "";
      return "";
    }

    norm(list) {
      const m = new Map();
      for (const c of list) {
        const t = Number(c.time);
        if (t > 0 && c.open > 0) {
          m.set(t, { time: t, open: +c.open, high: +c.high, low: +c.low, close: +c.close, volume: +(c.volume || 0) });
        }
      }
      return Array.from(m.values()).sort((a, b) => a.time - b.time);
    }

    async fetchSpotGold() {
      try {
        const res = await fetch("https://data-asg.goldprice.org/dbXRates/USD");
        if (!res.ok) return null;
        this.syncClock(res);
        const px = Number((await res.json())?.items?.[0]?.xauPrice);
        return px > 500 ? px : null;
      } catch (_) { return null; }
    }

    async fetchTdGold(tf, dec) {
      const key = await this.getTdKey();
      if (!key) return [];
      const ck = `td_${tf.tf}`;
      const hit = this.cache.get(ck);
      if (hit && Date.now() - hit.ts < 60000) return hit.bars.map(b => ({ ...b }));
      try {
        const res = await fetch(`https://api.twelvedata.com/time_series?symbol=XAU%2FUSD&interval=${tf.td}&outputsize=240&apikey=${encodeURIComponent(key)}`);
        if (!res.ok) return [];
        this.syncClock(res);
        const j = await res.json();
        if (!Array.isArray(j.values)) return [];
        const bars = this.norm(j.values.map(v => ({
          time: Date.parse(v.datetime.includes(" ") ? v.datetime.replace(" ", "T") + "Z" : v.datetime + "T00:00:00Z"),
          open: +(+v.open).toFixed(dec), high: +(+v.high).toFixed(dec),
          low: +(+v.low).toFixed(dec), close: +(+v.close).toFixed(dec), volume: 0
        })));
        if (bars.length) this.cache.set(ck, { ts: Date.now(), bars: bars.map(b => ({ ...b })) });
        return bars;
      } catch (_) { return []; }
    }

    fetchDerivGold(tf, dec) {
      return new Promise(resolve => {
        let done = false, ws = null;
        const t = setTimeout(() => { if (!done) { done = true; try { ws?.close(); } catch (_) {} resolve([]); } }, 3200);
        try {
          ws = new WebSocket("wss://ws.derivws.com/websockets/v3?app_id=1089");
          ws.onopen = () => ws.send(JSON.stringify({ ticks_history: "frxXAUUSD", adjust_start_time: 1, count: 240, end: "latest", granularity: tf.sec, style: "candles" }));
          ws.onmessage = e => {
            if (done) return;
            const m = JSON.parse(e.data);
            if (Array.isArray(m.candles) && m.candles.length) {
              done = true; clearTimeout(t);
              try { ws.close(); } catch (_) {}
              resolve(this.norm(m.candles.map(c => ({
                time: +c.epoch * 1000, open: +(+c.open).toFixed(dec), high: +(+c.high).toFixed(dec),
                low: +(+c.low).toFixed(dec), close: +(+c.close).toFixed(dec), volume: 0
              }))));
            }
          };
          ws.onerror = () => { if (!done) { done = true; clearTimeout(t); resolve([]); } };
        } catch (_) { clearTimeout(t); resolve([]); }
      });
    }

    async fetchOkxGold(tf, dec, spotRef) {
      try {
        const res = await fetch(`https://www.okx.com/api/v5/market/candles?instId=XAU-USDT-SWAP&bar=${tf.okx}&limit=240`);
        if (!res.ok) return [];
        this.syncClock(res);
        const rows = (await res.json())?.data;
        if (!Array.isArray(rows) || !rows.length) return [];
        const raw = this.norm(rows.map(k => ({ time: +k[0], open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +(k[5] || 0) })));
        const basis = (spotRef && raw.length) ? (spotRef - raw[raw.length - 1].close) : 0;
        return raw.map(b => ({
          time: b.time, open: +(b.open + basis).toFixed(dec), high: +(b.high + basis).toFixed(dec),
          low: +(b.low + basis).toFixed(dec), close: +(b.close + basis).toFixed(dec), volume: b.volume
        }));
      } catch (_) { return []; }
    }

    async fetchUsd(p, tf) {
      try {
        const res = await fetch(`https://api.exchange.coinbase.com/products/${p.cb}/candles?granularity=${tf.cb}`);
        if (res.ok) {
          this.syncClock(res);
          const rows = await res.json();
          if (Array.isArray(rows) && rows.length) {
            const sorted = this.norm(rows.map(r => ({
              time: +r[0] * 1000, low: +(+r[1]).toFixed(p.dec), high: +(+r[2]).toFixed(p.dec),
              open: +(+r[3]).toFixed(p.dec), close: +(+r[4]).toFixed(p.dec), volume: +(r[5] || 0)
            })));
            if (tf.sec !== 14400) return sorted.slice(-240);
            const bMap = new Map();
            for (const b of sorted) {
              const bt = Math.floor(b.time / 14400000) * 14400000;
              const ex = bMap.get(bt);
              if (!ex) bMap.set(bt, { ...b, time: bt });
              else { ex.high = Math.max(ex.high, b.high); ex.low = Math.min(ex.low, b.low); ex.close = b.close; ex.volume += b.volume; }
            }
            return Array.from(bMap.values()).slice(-240);
          }
        }
      } catch (_) {}
      try {
        const res = await fetch(`https://api.kraken.com/0/public/OHLC?pair=${p.krRest}&interval=${tf.kr}`);
        if (res.ok) {
          this.syncClock(res);
          const rObj = (await res.json())?.result;
          const k = rObj && Object.keys(rObj).find(x => x !== "last");
          if (k && Array.isArray(rObj[k])) {
            return this.norm(rObj[k].slice(-240).map(r => ({
              time: +r[0] * 1000, open: +(+r[1]).toFixed(p.dec), high: +(+r[2]).toFixed(p.dec),
              low: +(+r[3]).toFixed(p.dec), close: +(+r[4]).toFixed(p.dec), volume: +(r[6] || 0)
            })));
          }
        }
      } catch (_) {}
      return [];
    }

    async fetchHl(p, tf) {
      try {
        const now = this.now();
        const res = await fetch("https://api.hyperliquid.xyz/info", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "candleSnapshot", req: { coin: p.hl, interval: tf.hl, startTime: now - 240 * tf.sec * 1000, endTime: now } })
        });
        if (!res.ok) return [];
        this.syncClock(res);
        const list = await res.json();
        return Array.isArray(list) ? this.norm(list.map(k => ({
          time: +k.t, open: +(+k.o).toFixed(p.dec), high: +(+k.h).toFixed(p.dec),
          low: +(+k.l).toFixed(p.dec), close: +(+k.c).toFixed(p.dec), volume: +(k.v || 0)
        }))) : [];
      } catch (_) { return []; }
    }

    async loadHistory(p, tf) {
      if (p.type === "hl") return this.fetchHl(p, tf);
      if (p.type === "gold") {
        const [spotRef, tdBars, derivBars] = await Promise.all([
          this.fetchSpotGold(), this.fetchTdGold(tf, p.dec), this.fetchDerivGold(tf, p.dec)
        ]);
        let bars = tdBars.length ? tdBars : derivBars;
        if (!bars.length) bars = await this.fetchOkxGold(tf, p.dec, spotRef);
        else if (spotRef) {
          const last = bars[bars.length - 1];
          last.close = +spotRef.toFixed(p.dec);
          last.high = Math.max(last.high, last.close);
          last.low = Math.min(last.low, last.close);
        }
        return bars;
      }
      return this.fetchUsd(p, tf);
    }

    stream(p, onTick) {
      if (this.cleanup) { this.cleanup(); this.cleanup = null; }
      let closed = false;
      const socks = [], timers = [];
      const spawn = (url, onOpen, onMsg) => {
        if (closed) return;
        try {
          const ws = new WebSocket(url);
          socks.push(ws);
          ws.onopen = () => { if (!closed) onOpen(ws); };
          ws.onmessage = e => { if (!closed) onMsg(e); };
          ws.onclose = () => { if (!closed) timers.push(setTimeout(() => spawn(url, onOpen, onMsg), 1200)); };
        } catch (_) {}
      };

      if (p.type === "hl") {
        spawn("wss://api.hyperliquid.xyz/ws",
          ws => {
            ws.send(JSON.stringify({ method: "subscribe", subscription: { type: "trades", coin: p.hl } }));
            ws.send(JSON.stringify({ method: "subscribe", subscription: { type: "allMids" } }));
            timers.push(setInterval(() => ws.readyState === 1 && ws.send(JSON.stringify({ method: "ping" })), 18000));
          },
          e => {
            const m = JSON.parse(e.data);
            if (m?.channel === "trades" && Array.isArray(m.data)) m.data.forEach(t => t?.px && onTick(+t.px, +(t.sz || 0)));
            else if (m?.channel === "allMids" && m?.data?.mids?.[p.hl]) onTick(+m.data.mids[p.hl], 0);
          }
        );
      } else if (p.type === "gold") {
        let spotPx = null, spotTs = 0, basis = 0;
        this.fetchSpotGold().then(px => { if (!closed && px) { spotPx = px; spotTs = Date.now(); onTick(px, 0); } });
        spawn("wss://ws.derivws.com/websockets/v3?app_id=1089",
          ws => {
            ws.send(JSON.stringify({ ticks: p.deriv, subscribe: 1 }));
            timers.push(setInterval(() => ws.readyState === 1 && ws.send(JSON.stringify({ ping: 1 })), 15000));
          },
          e => {
            const q = Number(JSON.parse(e.data)?.tick?.quote);
            if (q > 500) { spotPx = q; spotTs = Date.now(); onTick(q, 0); }
          }
        );
        spawn("wss://ws.okx.com:8443/ws/v5/public",
          ws => ws.send(JSON.stringify({ op: "subscribe", args: [{ channel: "trades", instId: p.okx }, { channel: "tickers", instId: p.okx }] })),
          e => {
            const d = JSON.parse(e.data)?.data?.[0];
            const px = Number(d?.px || d?.last);
            if (px <= 500) return;
            if (spotPx !== null) {
              if (Date.now() - spotTs < 5000) basis = spotPx - px;
              if (Date.now() - spotTs < 30000) onTick(px + basis, +(d?.sz || 0));
            } else onTick(px, +(d?.sz || 0));
          }
        );
      } else {
        let cbOk = false;
        spawn("wss://ws-feed.exchange.coinbase.com",
          ws => { cbOk = true; ws.send(JSON.stringify({ type: "subscribe", product_ids: [p.cb], channels: ["ticker"] })); },
          e => { const m = JSON.parse(e.data); if (m?.type === "ticker" && m.price) onTick(+m.price, +(m.last_size || 0)); }
        );
        timers.push(setTimeout(() => {
          if (closed || cbOk) return;
          spawn("wss://ws.kraken.com/v2",
            ws => {
              ws.send(JSON.stringify({ method: "subscribe", params: { channel: "ticker", symbol: [p.krWs] } }));
              ws.send(JSON.stringify({ method: "subscribe", params: { channel: "trade", symbol: [p.krWs] } }));
            },
            e => {
              const m = JSON.parse(e.data);
              if ((m?.channel === "ticker" || m?.channel === "trade") && Array.isArray(m.data)) {
                m.data.forEach(d => (d?.last || d?.price) && onTick(+(d.last || d.price), +(d.qty || 0)));
              }
            }
          );
        }, 2000));
      }

      this.cleanup = () => {
        closed = true;
        timers.forEach(t => { clearTimeout(t); clearInterval(t); });
        socks.forEach(ws => { try { ws.close(); } catch (_) {} });
      };
    }
  }

  class GFXCEngine {
    constructor(canvas, hub, cb) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.hub = hub;
      this.cb = cb;
      this.candles = [];
      this.pair = PAIRS[0];
      this.tf = TFS[1];
      this.barStep = 10;
      this.scrollBars = 0;
      this.zoomY = 1.0;
      this.panY = 0;
      this.showEMA = true;
      this.showSNR = true;
      this.mode = null;
      this.raf = false;
      this.msg = "Menghubungkan stream...";
      this.bind();
      this.resize();
    }

    metrics() {
      const rW = this.pair.dec >= 4 ? 64 : 60, bH = 24, top = 14;
      const pW = Math.max(120, this.width - rW), pH = Math.max(160, this.height - bH);
      return { rW, bH, top, pW, pH, aH: Math.max(80, pH - 36 - top) };
    }

    resize() {
      const r = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      this.width = Math.max(260, Math.floor(r.width));
      this.height = Math.max(320, Math.floor(r.height));
      this.canvas.width = this.width * dpr;
      this.canvas.height = this.height * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.drawReq();
    }

    setSeries(p, tf, bars) {
      this.pair = p; this.tf = tf; this.candles = bars || [];
      this.resetView(false);
      this.msg = this.candles.length ? "" : `Menghubungkan ${p.label}...`;
      this.drawReq();
      this.emitUpdate();
    }

    resetView(emit = true) {
      this.scrollBars = 0; this.zoomY = 1.0; this.panY = 0;
      this.drawReq();
      if (emit && this.cb.onView) this.cb.onView(false);
    }

    tick(raw, vol = 0) {
      const n = Number(raw);
      if (!n || n <= 0) return;
      const px = +n.toFixed(this.pair.dec);
      const bMs = Math.floor(this.hub.now() / (this.tf.sec * 1000)) * (this.tf.sec * 1000);
      const last = this.candles[this.candles.length - 1];
      if (!last || last.time < bMs) {
        this.candles.push({ time: bMs, open: px, high: px, low: px, close: px, volume: vol });
        if (this.candles.length > 400) this.candles.shift();
        if (this.scrollBars > 0) this.scrollBars++;
      } else {
        last.close = px;
        last.high = Math.max(last.high, px);
        last.low = Math.min(last.low, px);
        last.volume += vol;
      }
      this.msg = "";
      this.drawReq();
      this.emitUpdate();
    }

    emitUpdate() {
      if (this.cb.onUpdate) this.cb.onUpdate(this.pair, this.candles[this.candles.length - 1] || null);
    }

    ema(period) {
      const out = new Array(this.candles.length).fill(null);
      if (this.candles.length < period) return out;
      const k = 2 / (period + 1);
      let s = 0;
      for (let i = 0; i < period; i++) s += this.candles[i].close;
      let e = s / period;
      out[period - 1] = e;
      for (let i = period; i < this.candles.length; i++) { e = this.candles[i].close * k + e * (1 - k); out[i] = e; }
      return out;
    }

    snr(vis) {
      if (vis.length < 12) return [];
      const lv = [];
      for (let i = 3; i < vis.length - 3; i++) {
        const c = vis[i];
        if (c.high > vis[i-1].high && c.high > vis[i-2].high && c.high > vis[i+1].high && c.high > vis[i+2].high) lv.push({ p: c.high, t: "R" });
        if (c.low < vis[i-1].low && c.low < vis[i-2].low && c.low < vis[i+1].low && c.low < vis[i+2].low) lv.push({ p: c.low, t: "S" });
      }
      return [...lv.filter(x => x.t === "R").slice(-2), ...lv.filter(x => x.t === "S").slice(-2)];
    }

    countdown() {
      const rem = this.tf.sec - (Math.floor(this.hub.now() / 1000) % this.tf.sec);
      const h = Math.floor(rem / 3600), m = Math.floor((rem % 3600) / 60), s = rem % 60;
      return h > 0
        ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
        : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }

    drawReq() {
      if (this.raf) return;
      this.raf = true;
      requestAnimationFrame(() => { this.raf = false; this.draw(); });
    }

    draw() {
      const ctx = this.ctx, W = this.width, H = this.height;
      if (!W || !H) return;
      const { rW, bH, top, pW, pH, aH } = this.metrics();

      ctx.fillStyle = "#090d14";
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,255,255,0.035)";
      ctx.font = "900 42px Inter, sans-serif";
      ctx.fillText("GFXC", pW / 2, pH / 2 - 12);
      ctx.font = "700 12px Inter, sans-serif";
      ctx.fillText(`${this.pair.label} • ${this.tf.label} (${this.pair.src})`, pW / 2, pH / 2 + 18);
      ctx.restore();

      if (!this.candles.length) {
        ctx.fillStyle = "#94a3b8"; ctx.font = "600 12px Inter, sans-serif"; ctx.textAlign = "center";
        ctx.fillText(this.msg, pW / 2, pH / 2 + 44);
        return;
      }

      this.scrollBars = Math.max(-Math.floor((pW * 0.65) / this.barStep), Math.min(Math.max(0, this.candles.length - 3), this.scrollBars));
      const toX = idx => (pW - 4 * this.barStep) - (((this.candles.length - 1 - idx) - this.scrollBars) * this.barStep) - this.barStep / 2;

      let sIdx = this.candles.length, eIdx = 0;
      for (let i = 0; i < this.candles.length; i++) {
        const x = toX(i);
        if (x + this.barStep >= 0 && x - this.barStep <= pW) { if (i < sIdx) sIdx = i; if (i + 1 > eIdx) eIdx = i + 1; }
      }
      if (sIdx >= eIdx) { sIdx = Math.max(0, this.candles.length - 1); eIdx = this.candles.length; }
      const vis = this.candles.slice(sIdx, eIdx);

      let minP = Infinity, maxP = -Infinity, maxV = 0;
      for (const c of vis) { if (c.low < minP) minP = c.low; if (c.high > maxP) maxP = c.high; if (c.volume > maxV) maxV = c.volume; }
      if (maxP === minP) { const pad = Math.pow(10, -this.pair.dec) * 10; maxP += pad; minP -= pad; }

      const span = ((maxP - minP) * 1.18) / Math.max(0.2, Math.min(5, this.zoomY));
      const mid = (maxP + minP) / 2 + this.panY * (span / aH);
      const vMax = mid + span / 2, vMin = mid - span / 2;
      const toY = p => top + ((vMax - p) / (vMax - vMin)) * aH;

      ctx.font = "600 10px Inter, sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      for (let i = 0; i <= 5; i++) {
        const r = i / 5, y = Math.round(top + r * aH) + 0.5;
        ctx.strokeStyle = "rgba(255,255,255,0.045)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(pW, y); ctx.stroke();
        ctx.fillStyle = "#64748b";
        ctx.fillText((vMax - r * (vMax - vMin)).toFixed(this.pair.dec), pW + 6, y);
      }

      ctx.strokeStyle = "rgba(255,255,255,0.09)";
      ctx.beginPath(); ctx.moveTo(pW + 0.5, 0); ctx.lineTo(pW + 0.5, H); ctx.moveTo(0, pH + 0.5); ctx.lineTo(W, pH + 0.5); ctx.stroke();

      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, pW, pH); ctx.clip();

      if (this.showSNR) {
        for (const l of this.snr(vis)) {
          const y = Math.round(toY(l.p)) + 0.5;
          if (y < -20 || y > pH + 20) continue;
          ctx.save(); ctx.setLineDash([4, 4]);
          ctx.strokeStyle = l.t === "R" ? "rgba(244,63,94,0.42)" : "rgba(16,185,129,0.42)";
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(pW, y); ctx.stroke();
          ctx.fillStyle = l.t === "R" ? "rgba(244,63,94,0.85)" : "rgba(16,185,129,0.85)";
          ctx.font = "700 9px Inter, sans-serif";
          ctx.fillText(l.t === "R" ? "RES" : "SUP", 6, y - 6);
          ctx.restore();
        }
      }

      const bW = Math.max(2, Math.floor(this.barStep * 0.66)), tStep = Math.max(3, Math.ceil(68 / this.barStep));
      for (let i = sIdx; i < eIdx; i++) {
        const c = this.candles[i], x = toX(i), bull = c.close >= c.open, col = bull ? "#10b981" : "#ef4444";
        if (i % tStep === 0 && x > 24 && x < pW - 24) {
          ctx.strokeStyle = "rgba(255,255,255,0.035)"; ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, pH); ctx.stroke();
        }
        if (maxV > 0 && c.volume > 0) {
          const vH = Math.max(2, (c.volume / maxV) * 30);
          ctx.fillStyle = bull ? "rgba(16,185,129,0.25)" : "rgba(239,68,68,0.25)";
          ctx.fillRect(Math.round(x - bW / 2), Math.round(pH - vH), bW, Math.round(vH));
        }
        ctx.strokeStyle = col; ctx.lineWidth = 1.25;
        ctx.beginPath(); ctx.moveTo(Math.round(x) + 0.5, toY(c.high)); ctx.lineTo(Math.round(x) + 0.5, toY(c.low)); ctx.stroke();
        const yO = toY(c.open), yC = toY(c.close);
        ctx.fillStyle = col;
        ctx.fillRect(Math.round(x - bW / 2), Math.round(Math.min(yO, yC)), bW, Math.max(1.5, Math.round(Math.abs(yC - yO))));
      }

      if (this.showEMA) {
        [[20, "#38bdf8"], [50, "#f59e0b"]].forEach(([per, col]) => {
          const arr = this.ema(per);
          ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.beginPath();
          let st = false;
          for (let i = sIdx; i < eIdx; i++) {
            if (arr[i] === null) continue;
            const x = toX(i), y = toY(arr[i]);
            if (!st) { ctx.moveTo(x, y); st = true; } else ctx.lineTo(x, y);
          }
          ctx.stroke();
        });
      }

      const last = this.candles[this.candles.length - 1];
      if (last) {
        const ly = toY(last.close), lCol = last.close >= last.open ? "#10b981" : "#ef4444";
        if (ly >= 0 && ly <= pH) {
          ctx.save(); ctx.setLineDash([3, 3]); ctx.strokeStyle = lCol;
          ctx.beginPath(); ctx.moveTo(0, Math.round(ly) + 0.5); ctx.lineTo(pW, Math.round(ly) + 0.5); ctx.stroke();
          ctx.restore();
        }
      }
      ctx.restore();

      ctx.fillStyle = "#64748b"; ctx.font = "600 9.5px Inter, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (let i = sIdx; i < eIdx; i++) {
        if (i % tStep === 0) {
          const x = toX(i);
          if (x > 26 && x < pW - 26) ctx.fillText(fmtWIB(this.candles[i].time, this.tf.tf === "D"), x, pH + bH / 2);
        }
      }

      if (last) {
        const ly = Math.max(16, Math.min(pH - 16, toY(last.close)));
        const lCol = last.close >= last.open ? "#10b981" : "#ef4444";
        const ty = Math.max(4, Math.min(pH - 32, ly - 15));
        ctx.fillStyle = lCol;
        ctx.beginPath(); ctx.roundRect(pW + 2, ty, rW - 4, 30, 5); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = "800 10px Inter, sans-serif";
        ctx.fillText(last.close.toFixed(this.pair.dec), pW + rW / 2, ty + 10);
        ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.font = "700 9px Inter, sans-serif";
        ctx.fillText(this.countdown(), pW + rW / 2, ty + 22);
      }
    }

    zone(lx, ly) {
      const { pW, pH } = this.metrics();
      return lx > pW ? "y" : (ly > pH ? "x" : "pan");
    }

    bind() {
      let sx = 0, sy = 0, sScroll = 0, sPanY = 0, sZoomY = 1, sStep = 10, pDist = 0, pStep = 10, tapT = 0;
      const start = (cx, cy) => {
        const r = this.canvas.getBoundingClientRect();
        this.mode = this.zone(cx - r.left, cy - r.top);
        sx = cx; sy = cy; sScroll = this.scrollBars; sPanY = this.panY; sZoomY = this.zoomY; sStep = this.barStep;
      };
      const move = (cx, cy) => {
        if (!this.mode) return;
        const dx = cx - sx, dy = cy - sy;
        if (this.mode === "pan") { this.scrollBars = sScroll + dx / this.barStep; this.panY = sPanY + dy; }
        else if (this.mode === "y") this.zoomY = Math.max(0.2, Math.min(5, sZoomY * Math.exp(-dy * 0.008)));
        else if (this.mode === "x") this.barStep = Math.max(3, Math.min(34, sStep * Math.exp(-dx * 0.007)));
        this.drawReq();
        if (this.cb.onView) this.cb.onView(Math.abs(this.scrollBars) > 0.5 || Math.abs(this.zoomY - 1) > 0.03 || Math.abs(this.panY) > 2);
      };

      this.canvas.addEventListener("mousedown", e => start(e.clientX, e.clientY));
      window.addEventListener("mousemove", e => move(e.clientX, e.clientY));
      window.addEventListener("mouseup", () => { this.mode = null; });
      this.canvas.addEventListener("dblclick", () => this.resetView(true));
      this.canvas.addEventListener("wheel", e => { e.preventDefault(); this.barStep = Math.max(3, Math.min(34, this.barStep * (e.deltaY < 0 ? 1.12 : 0.88))); this.drawReq(); }, { passive: false });

      this.canvas.addEventListener("touchstart", e => {
        if (e.touches.length === 1) {
          const n = Date.now();
          if (n - tapT < 280) { this.resetView(true); tapT = 0; this.mode = null; return; }
          tapT = n;
          start(e.touches[0].clientX, e.touches[0].clientY);
        } else if (e.touches.length === 2) {
          this.mode = "pinch";
          pDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
          pStep = this.barStep;
        }
      }, { passive: true });

      this.canvas.addEventListener("touchmove", e => {
        if (e.touches.length === 1 && this.mode) { e.preventDefault(); move(e.touches[0].clientX, e.touches[0].clientY); }
        else if (e.touches.length === 2 && this.mode === "pinch" && pDist > 0) {
          e.preventDefault();
          const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
          this.barStep = Math.max(3, Math.min(34, pStep * (d / pDist)));
          this.drawReq();
        }
      }, { passive: false });

      this.canvas.addEventListener("touchend", () => { this.mode = null; pDist = 0; });
    }
  }

  class GFXCApp {
    constructor() {
      this.hub = new FeedHub();
      this.engine = null;
      this.pairId = "XAUUSD";
      this.tfId = "15";
      this.mounted = false;
      this.token = 0;
    }

    mount() {
      if (this.mounted) return true;
      const vc = document.getElementById("view-chart");
      if (!vc) return false;
      const slot = Array.from(vc.querySelectorAll(".wireframe-slot, div")).find(el =>
        !el.children.length && /wadah chart kosong|slot canvas/i.test(el.textContent || "")
      );
      if (!slot) return false;

      slot.classList.remove("h-48", "h-56", "h-64", "flex", "items-center", "justify-center");
      slot.style.height = "auto";
      slot.style.padding = "10px";
      slot.innerHTML = `
        <div id="gfx-terminal-root" style="width:100%;font-family:'Inter',-apple-system,sans-serif;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:6px;">
            <span style="font-size:0.74rem;font-weight:800;">GFXC Engine <span style="opacity:0.65;font-weight:600;">• Pepperstone</span></span>
            <span id="gfx-live-badge" style="font-size:0.71rem;font-weight:800;font-variant-numeric:tabular-nums;padding:3px 8px;border-radius:7px;background:rgba(16,185,129,0.18);color:#34d399;white-space:nowrap;">● PEPPERSTONE</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:6px;">
            ${PAIRS.map(p => `<button type="button" class="gfx-pair-btn" data-pair="${p.id}" style="padding:7px 4px;border-radius:10px;font-size:0.74rem;font-weight:700;border:1px solid ${p.id === this.pairId ? "#10b981" : "rgba(255,255,255,0.12)"};background:${p.id === this.pairId ? "#10b981" : "rgba(255,255,255,0.06)"};color:${p.id === this.pairId ? "#fff" : "inherit"};cursor:pointer;">${p.label}</button>`).join("")}
          </div>
          <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin-bottom:8px;">
            ${TFS.map(t => `<button type="button" class="gfx-tf-btn" data-tf="${t.tf}" style="padding:6px 4px;border-radius:9px;font-size:0.72rem;font-weight:700;border:1px solid ${t.tf === this.tfId ? "#10b981" : "rgba(255,255,255,0.12)"};background:${t.tf === this.tfId ? "#10b981" : "rgba(255,255,255,0.06)"};color:${t.tf === this.tfId ? "#fff" : "inherit"};cursor:pointer;">${t.label}</button>`).join("")}
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;">
            <div id="gfx-ohlc-bar" style="font-size:0.67rem;font-weight:600;font-variant-numeric:tabular-nums;opacity:0.9;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Menghubungkan stream...</div>
            <div style="display:flex;gap:4px;flex-shrink:0;">
              <button type="button" id="gfx-toggle-ema" style="padding:3px 7px;border-radius:6px;font-size:0.65rem;font-weight:800;border:1px solid rgba(56,189,248,0.45);background:rgba(56,189,248,0.18);color:#38bdf8;cursor:pointer;">EMA</button>
              <button type="button" id="gfx-toggle-snr" style="padding:3px 7px;border-radius:6px;font-size:0.65rem;font-weight:800;border:1px solid rgba(16,185,129,0.45);background:rgba(16,185,129,0.18);color:#34d399;cursor:pointer;">SNR</button>
              <button type="button" id="gfx-snap-live" style="display:none;padding:3px 7px;border-radius:6px;font-size:0.65rem;font-weight:800;border:1px solid rgba(251,191,36,0.5);background:rgba(251,191,36,0.2);color:#fbbf24;cursor:pointer;">⟲ Reset</button>
            </div>
          </div>
          <div id="gfx-canvas-box" style="width:100%;height:415px;border-radius:16px;overflow:hidden;position:relative;background:#090d14;border:1px solid rgba(255,255,255,0.1);">
            <canvas id="gfx-native-canvas" style="display:block;width:100%;height:100%;touch-action:none;"></canvas>
          </div>
        </div>
      `;

      this.engine = new GFXCEngine(document.getElementById("gfx-native-canvas"), this.hub, {
        onUpdate: (p, bar) => {
          const b = document.getElementById("gfx-live-badge"), o = document.getElementById("gfx-ohlc-bar");
          if (b) {
            b.style.background = bar ? "rgba(16,185,129,0.18)" : "rgba(251,191,36,0.18)";
            b.style.color = bar ? "#34d399" : "#fbbf24";
            b.textContent = bar ? `● ${p.label} ${bar.close.toFixed(p.dec)} • ${p.src}` : `● ${p.label} • ${p.src}`;
          }
          if (o) {
            if (!bar) { o.textContent = `Menghubungkan ${p.label}...`; return; }
            const d = bar.close - bar.open, pct = bar.open > 0 ? (d / bar.open) * 100 : 0, s = d >= 0 ? "+" : "";
            o.innerHTML = `O:${bar.open.toFixed(p.dec)} H:${bar.high.toFixed(p.dec)} L:${bar.low.toFixed(p.dec)} <span style="color:${d >= 0 ? "#34d399" : "#f87171"};font-weight:800;">C:${bar.close.toFixed(p.dec)} (${s}${pct.toFixed(2)}%)</span>`;
          }
        },
        onView: mod => { const sb = document.getElementById("gfx-snap-live"); if (sb) sb.style.display = mod ? "inline-block" : "none"; }
      });

      slot.querySelectorAll(".gfx-pair-btn").forEach(btn => btn.addEventListener("click", () => {
        this.pairId = btn.dataset.pair;
        slot.querySelectorAll(".gfx-pair-btn").forEach(x => {
          const on = x.dataset.pair === this.pairId;
          x.style.background = on ? "#10b981" : "rgba(255,255,255,0.06)";
          x.style.borderColor = on ? "#10b981" : "rgba(255,255,255,0.12)";
          x.style.color = on ? "#fff" : "inherit";
        });
        this.run();
      }));

      slot.querySelectorAll(".gfx-tf-btn").forEach(btn => btn.addEventListener("click", () => {
        this.tfId = btn.dataset.tf;
        slot.querySelectorAll(".gfx-tf-btn").forEach(x => {
          const on = x.dataset.tf === this.tfId;
          x.style.background = on ? "#10b981" : "rgba(255,255,255,0.06)";
          x.style.borderColor = on ? "#10b981" : "rgba(255,255,255,0.12)";
          x.style.color = on ? "#fff" : "inherit";
        });
        this.run();
      }));

      document.getElementById("gfx-toggle-ema")?.addEventListener("click", e => {
        this.engine.showEMA = !this.engine.showEMA; e.target.style.opacity = this.engine.showEMA ? "1" : "0.4"; this.engine.drawReq();
      });
      document.getElementById("gfx-toggle-snr")?.addEventListener("click", e => {
        this.engine.showSNR = !this.engine.showSNR; e.target.style.opacity = this.engine.showSNR ? "1" : "0.4"; this.engine.drawReq();
      });
      document.getElementById("gfx-snap-live")?.addEventListener("click", () => this.engine.resetView(true));

      new ResizeObserver(() => this.engine?.resize()).observe(document.getElementById("gfx-canvas-box"));
      setInterval(() => this.engine?.candles.length && this.engine.drawReq(), 1000);
      window.GFXC = this;
      this.mounted = true;
      return true;
    }

    async run() {
      if (!this.mount() || !this.engine) return;
      this.engine.resize();
      const tk = ++this.token;
      const p = PAIRS.find(x => x.id === this.pairId) || PAIRS[0];
      const tf = TFS.find(x => x.tf === this.tfId) || TFS[1];

      this.engine.setSeries(p, tf, []);
      this.hub.stream(p, (px, vol) => { if (tk === this.token) this.engine.tick(px, vol); });

      const hist = await this.hub.loadHistory(p, tf);
      if (tk !== this.token || !hist.length) return;
      const live = this.engine.candles[this.engine.candles.length - 1];
      if (live) {
        const lh = hist[hist.length - 1];
        if (lh.time === live.time) { lh.close = live.close; lh.high = Math.max(lh.high, live.high); lh.low = Math.min(lh.low, live.low); }
        else if (live.time > lh.time) hist.push(live);
      }
      this.engine.setSeries(p, tf, hist);
    }
  }

  const app = new GFXCApp();
  const boot = () => {
    app.mount();
    const vc = document.getElementById("view-chart"), nc = document.getElementById("nav-chart");
    nc?.addEventListener("click", () => setTimeout(() => !app.engine?.candles.length ? app.run() : app.engine.resize(), 70));
    if (vc) {
      new MutationObserver(() => !vc.classList.contains("hidden") && setTimeout(() => !app.engine?.candles.length ? app.run() : app.engine.resize(), 60))
        .observe(vc, { attributes: true, attributeFilter: ["class"] });
      if (!vc.classList.contains("hidden")) app.run();
    }
  };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", boot) : boot();
})();
