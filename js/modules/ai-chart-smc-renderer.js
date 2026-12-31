/* GenZ Forex — Native SMC/ICT + SND + RBS Renderer untuk Chart.js
 * Digambar langsung di dalam ctx.clip() memakai priceToY & indexToX asli.
 * Hanya menganalisis closed candles (anti-repaint, nol kedip, cache per canvas).
 * SBR sengaja ditunda (deferred).
 */
(function (global) {
  "use strict";

  const LAYERS = {
    smc: true,   // BOS & CHoCH
    ob: true,    // Order Blocks (soft blue/rose ala LuxAlgo)
    fvg: true,   // Fair Value Gap (maks 2 terbaru)
    snd: true,   // Supply & Demand (maks 1 Demand + 1 Supply terdekat)
    rbs: true,   // Resistance Become Support (maks 1 terdekat)
    eq: true,    // Equal Highs / Equal Lows (EQH / EQL)
    hl: true,    // Weak High / Strong Low (atau Strong High / Weak Low)
    snr: true,   // Tanda mini S1-S2 / R1-R2 di tepi kanan + sync Beranda
    sbr: false,  // Ditunda sesuai permintaan
  };

  let enabled = true;
  const cacheMap = new WeakMap();
  const labelMap = new WeakMap();
  let lastBerandaSync = 0;
  const snrStore = global.__GFXC_AUTO_SNR_MAP__ || (global.__GFXC_AUTO_SNR_MAP__ = {});
  const snrBySym = global.__GFXC_AUTO_SNR_LATEST__ || (global.__GFXC_AUTO_SNR_LATEST__ = {});
  const snrFetchAt = {};
  const snrInFlight = {};
  let lastEmittedSig = "";

  function findClosedPivots(bars, left, right) {
    const highs = [];
    const lows = [];
    for (let i = left; i < bars.length - right; i++) {
      const cur = bars[i];
      let isH = true;
      let isL = true;
      for (let j = i - left; j <= i + right; j++) {
        if (j === i) continue;
        const nb = bars[j];
        if (j < i) {
          if (nb.high >= cur.high) isH = false;
          if (nb.low <= cur.low) isL = false;
        } else {
          if (nb.high > cur.high) isH = false;
          if (nb.low < cur.low) isL = false;
        }
        if (!isH && !isL) break;
      }
      if (isH) highs.push({ idx: cur.time, price: cur.high });
      if (isL) lows.push({ idx: cur.time, price: cur.low });
    }
    return { highs, lows };
  }

  function detectEq(bars, pivots, atr) {
    const tol = Math.max((atr || 0) * 0.18, 1e-8);
    const brkTol = Math.max((atr || 0) * 0.25, 1e-8);
    const out = [];

    const hs = pivots.highs.slice(-8);
    for (let i = hs.length - 1; i >= 1; i--) {
      const p2 = hs[i];
      for (let j = i - 1; j >= 0; j--) {
        const p1 = hs[j];
        if (p2.idx - p1.idx < 3) continue;
        if (Math.abs(p2.price - p1.price) > tol) continue;
        const ceil = Math.max(p1.price, p2.price) + brkTol;
        let broken = false;
        for (let k = p1.idx + 1; k < p2.idx; k++) {
          if (bars[k] && bars[k].high > ceil) { broken = true; break; }
        }
        if (!broken) {
          out.push({ type: "EQH", dir: "bear", x1: p1.idx, x2: p2.idx, price: (p1.price + p2.price) / 2 });
          break;
        }
      }
      if (out.filter((x) => x.type === "EQH").length >= 1) break;
    }

    const ls = pivots.lows.slice(-8);
    for (let i = ls.length - 1; i >= 1; i--) {
      const p2 = ls[i];
      for (let j = i - 1; j >= 0; j--) {
        const p1 = ls[j];
        if (p2.idx - p1.idx < 3) continue;
        if (Math.abs(p2.price - p1.price) > tol) continue;
        const flr = Math.min(p1.price, p2.price) - brkTol;
        let broken = false;
        for (let k = p1.idx + 1; k < p2.idx; k++) {
          if (bars[k] && bars[k].low < flr) { broken = true; break; }
        }
        if (!broken) {
          out.push({ type: "EQL", dir: "bull", x1: p1.idx, x2: p2.idx, price: (p1.price + p2.price) / 2 });
          break;
        }
      }
      if (out.filter((x) => x.type === "EQL").length >= 1) break;
    }
    return out;
  }

  function findRangeExtremes(bars, lookback) {
    const start = Math.max(0, bars.length - lookback);
    let hi = null;
    let lo = null;
    for (let i = start; i < bars.length; i++) {
      const b = bars[i];
      if (!hi || b.high >= hi.price) hi = { idx: b.time, price: b.high };
      if (!lo || b.low <= lo.price) lo = { idx: b.time, price: b.low };
    }
    return { hi, lo };
  }

  function computeForCanvas(canvas, allCandles, totalLen) {
    if (!global.GFXCChartLayers || !Array.isArray(allCandles)) return null;
    const closedLen = Math.min(allCandles.length, totalLen) - 1;
    if (closedLen < 18) return null;

    const pivotLen = closedLen >= 90 ? 5 : 4;
    const f0 = allCandles[0];
    const p1 = allCandles[closedLen - 1];
    const p2 = allCandles[Math.max(0, closedLen - 2)];
    const lSig = Object.keys(LAYERS).map((k) => (LAYERS[k] ? "1" : "0")).join("");
    const key = [
      closedLen,
      f0 ? f0.open + ":" + f0.close + ":" + (f0.time ?? "") : "",
      p2 ? p2.close + ":" + (p2.time ?? "") : "",
      p1 ? p1.open + ":" + p1.high + ":" + p1.low + ":" + p1.close + ":" + (p1.time ?? "") : "",
      pivotLen,
      lSig,
    ].join("|");

    const hit = cacheMap.get(canvas);
    if (hit && hit.key === key) return hit.data;

    const bars = [];
    for (let i = 0; i < closedLen; i++) {
      const b = allCandles[i];
      if (!b) continue;
      const o = Number(b.open);
      const h = Number(b.high);
      const l = Number(b.low);
      const c = Number(b.close);
      if (!isFinite(o) || !isFinite(h) || !isFinite(l) || !isFinite(c)) continue;
      // Gunakan index asli allCandles sebagai time agar koordinat candle selalu 1:1
      bars.push({ time: i, open: o, high: h, low: l, close: c });
    }
    if (bars.length < 18) return null;

    const res = global.GFXCChartLayers.analyze(bars, {
      pivotLeft: pivotLen,
      pivotRight: pivotLen,
      maxEvents: 10,
      maxOb: 6,
      maxFvg: 4,
      maxSndEach: 2,
      maxRbs: 2,
      layers: {
        smc: LAYERS.smc || LAYERS.ob,
        fvg: LAYERS.fvg,
        snr: LAYERS.snr,
        snd: LAYERS.snd,
        rbs: LAYERS.rbs,
        sbr: false,
      },
    });
    if (!res || !res.ok) return null;

    const pivots = findClosedPivots(bars, pivotLen, pivotLen);
    const eq = LAYERS.eq ? detectEq(bars, pivots, res.atr) : [];
    const extremes = LAYERS.hl ? findRangeExtremes(bars, 60) : { hi: null, lo: null };

    // Simpan mapping idx RBS ke time index asli
    const rbs = (res.rbs || []).map((r) => {
      const sb = bars[r.swingIdx];
      return Object.assign({}, r, { startIdx: sb ? sb.time : r.brokenTime });
    });

    const data = { res, eq, extremes, rbs, closedLen };
    cacheMap.set(canvas, { key, data });
    return data;
  }

  function overlapsVert(aTop, aBot, bTop, bBot, ratio) {
    const hi = Math.min(aTop, bTop);
    const lo = Math.max(aBot, bBot);
    if (hi <= lo) return false;
    const minH = Math.max(Math.min(aTop - aBot, bTop - bBot), 1e-9);
    return (hi - lo) / minH >= ratio;
  }

  function pickNonOverlappingObs(list) {
    const picked = [];
    let bullC = 0;
    let bearC = 0;
    // Ambil dari terbaru agar zona paling relevan yang menang
    for (let i = list.length - 1; i >= 0; i--) {
      const ob = list[i];
      if (ob.dir === "bull" && bullC >= 2) continue;
      if (ob.dir === "bear" && bearC >= 2) continue;
      if (picked.some((p) => overlapsVert(ob.top, ob.bottom, p.top, p.bottom, 0.6))) continue;
      picked.push(ob);
      if (ob.dir === "bull") bullC += 1;
      else bearC += 1;
      if (picked.length >= 4) break;
    }
    return picked;
  }

  function canClaimLabel(placed, x, y, w, h) {
    const r = { l: x - w / 2 - 2, r: x + w / 2 + 2, t: y - h / 2 - 1, b: y + h / 2 + 1 };
    for (let i = 0; i < placed.length; i++) {
      const q = placed[i];
      if (!(r.r < q.l || r.l > q.r || r.b < q.t || r.t > q.b)) return false;
    }
    placed.push(r);
    return true;
  }

  function normSymKey(raw) {
    return String(raw || "").replace(/[^A-Z0-9]/gi, "").toUpperCase();
  }

  function normTfKey(raw) {
    const k = String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
    const m = {
      M1: "M1", "1M": "M1", "1": "M1",
      M5: "M5", "5M": "M5", "5": "M5",
      M15: "M15", "15M": "M15", "15": "M15",
      M30: "M30", "30M": "M30", "30": "M30",
      H1: "H1", "1H": "H1", "60": "H1",
      H4: "H4", "4H": "H4", "240": "H4",
      D1: "D1", "1D": "D1", D: "D1",
      W1: "W1", "1W": "W1", W: "W1",
      MN: "MN", "1MN": "MN", MN1: "MN",
    };
    return m[k] || "";
  }

  function inferDigits(sym) {
    if (/JPY/i.test(sym)) return 3;
    if (/XAU|XAG|BTC|ETH|SOL|BNB|US30|NAS|SPX|WTI|BRENT|OIL/i.test(sym)) return 2;
    if (/EUR|GBP|AUD|NZD|USD|CAD|CHF/i.test(sym)) return 5;
    return 2;
  }

  function getActiveTf() {
    try {
      const fromWin = normTfKey(global.__GFXC_ACTIVE_TF__);
      if (fromWin) return fromWin;
    } catch (_) {}
    try {
      const cc = global.GFXCChartContainers;
      const st = cc && typeof cc.getState === "function" ? cc.getState() : null;
      const fromState = normTfKey(st && st.activeTimeframe);
      if (fromState) return fromState;
    } catch (_) {}
    try {
      const saved = normTfKey(global.localStorage && global.localStorage.getItem("gfxc_active_tf"));
      if (saved) return saved;
    } catch (_) {}
    return "H1";
  }

  function getActiveBerandaPair() {
    try {
      const lbl = document.getElementById("gfSnrPairLabel");
      if (lbl && lbl.textContent && lbl.textContent.includes("\u2022")) {
        const right = lbl.textContent.split("\u2022").pop().trim();
        if (right) return right;
      }
    } catch (_) {}
    try {
      const saved = String(global.localStorage && global.localStorage.getItem("genz_active_pair") || "").trim();
      if (saved) return saved;
    } catch (_) {}
    return "XAU/USD";
  }

  function resolveCanvasMeta(canvas) {
    let sym = "";
    let tf = "";
    try {
      const host = canvas && canvas.closest ? canvas.closest("[data-symbol],[data-pair],[data-timeframe]") : null;
      if (host) {
        sym = String(host.getAttribute("data-symbol") || host.getAttribute("data-pair") || "").trim();
        tf = normTfKey(host.getAttribute("data-timeframe"));
      }
      if (!tf && canvas && canvas.closest) {
        const tfHost = canvas.closest("[data-timeframe]");
        if (tfHost) tf = normTfKey(tfHost.getAttribute("data-timeframe"));
      }
    } catch (_) {}

    if ((!sym || !tf) && canvas && canvas.offsetParent !== null) {
      try {
        const cc = global.GFXCChartContainers;
        const st = cc && typeof cc.getState === "function" ? cc.getState() : null;
        const cat = cc && cc.categories && st ? cc.categories[st.activeSlideIndex || 0] : null;
        if (!sym && cat && st && st.selectedSymbols && st.selectedSymbols[cat.id]) {
          sym = String(st.selectedSymbols[cat.id]).trim();
        }
        if (!tf && st && st.activeTimeframe) tf = normTfKey(st.activeTimeframe);
      } catch (_) {}
    }
    if (!tf) tf = getActiveTf();
    return { sym, tf };
  }

  function saveSnrEntry(sym, tf, snr, trend, digits, source) {
    if (!sym || !tf || !snr) return null;
    const symKey = normSymKey(sym);
    if (!symKey) return null;
    const numOrNull = (v) => (v != null && v !== "" && isFinite(Number(v)) ? Number(v) : null);
    const entry = {
      sym,
      symKey,
      tf,
      support1: numOrNull(snr.support1),
      support2: numOrNull(snr.support2),
      resistance1: numOrNull(snr.resistance1),
      resistance2: numOrNull(snr.resistance2),
      trend: trend || "neutral",
      digits: Number.isInteger(digits) ? digits : inferDigits(sym),
      source: source || "chart",
      updatedAt: Date.now(),
    };
    const key = symKey + "|" + tf;
    snrStore[key] = entry;
    snrBySym[symKey] = entry;
    global.__GFXC_AUTO_SNR__ = entry;

    const sig = [key, entry.support1, entry.support2, entry.resistance1, entry.resistance2].join(":");
    if (sig !== lastEmittedSig) {
      lastEmittedSig = sig;
      try {
        global.dispatchEvent(new CustomEvent("gfxc:snr-update", { detail: entry }));
      } catch (_) {}
    }
    return entry;
  }

  function extractBarsFromCacheObj(rawObj) {
    if (Array.isArray(rawObj)) return rawObj;
    if (rawObj && Array.isArray(rawObj.candles)) return rawObj.candles;
    if (rawObj && Array.isArray(rawObj.data)) return rawObj.data;
    if (rawObj && Array.isArray(rawObj.bars)) return rawObj.bars;
    if (rawObj && rawObj.data && Array.isArray(rawObj.data.candles)) return rawObj.data.candles;
    return [];
  }

  function computeFromRawBars(sym, tf, raw, source) {
    if (!global.GFXCChartLayers || !Array.isArray(raw)) return null;
    const closedLen = raw.length - 1;
    if (closedLen < 18) return null;
    const bars = [];
    for (let i = 0; i < closedLen; i++) {
      const b = raw[i];
      if (!b || typeof b !== "object") continue;
      const o = Number(b.open ?? b.o);
      const h = Number(b.high ?? b.h);
      const l = Number(b.low ?? b.l);
      const c = Number(b.close ?? b.c ?? b.bid ?? b.price);
      if (!isFinite(o) || !isFinite(h) || !isFinite(l) || !isFinite(c)) continue;
      bars.push({ time: i, open: o, high: h, low: l, close: c });
    }
    if (bars.length < 18) return null;
    const pivotLen = bars.length >= 90 ? 5 : 4;
    const res = global.GFXCChartLayers.analyze(bars, {
      pivotLeft: pivotLen,
      pivotRight: pivotLen,
      maxEvents: 10,
      maxOb: 6,
      maxFvg: 4,
      maxSndEach: 2,
      maxRbs: 2,
      layers: { smc: true, fvg: true, snr: true, snd: true, rbs: true, sbr: false },
    });
    if (!res || !res.ok || !res.snr) return null;
    return saveSnrEntry(sym, tf, res.snr, res.trend, inferDigits(sym), source);
  }

  function refreshMsForTf(tf) {
    if (tf === "M1" || tf === "M5") return 45000;
    if (tf === "M15" || tf === "M30") return 90000;
    return 180000;
  }

  function triggerFetchSnr(sym, tf) {
    if (typeof global.gfxcFetchOhlcCandles !== "function") return;
    if (document.hidden) return;
    const symKey = normSymKey(sym);
    if (!symKey || !tf) return;
    const key = symKey + "|" + tf;
    if (snrInFlight[key]) return;
    const now = Date.now();
    const minWait = snrStore[key] ? refreshMsForTf(tf) : 12000;
    if (now - (snrFetchAt[key] || 0) < minWait) return;

    snrFetchAt[key] = now;
    snrInFlight[key] = true;
    global.gfxcFetchOhlcCandles(sym, tf, 120)
      .then((bars) => {
        if (Array.isArray(bars) && bars.length >= 18) {
          computeFromRawBars(sym, tf, bars, "fetch");
        }
      })
      .catch(() => {})
      .finally(() => {
        snrInFlight[key] = false;
      });
  }

  function getAutoSnr(sym, rawTf) {
    const cleanSym = String(sym || getActiveBerandaPair()).trim();
    const symKey = normSymKey(cleanSym);
    const tf = normTfKey(rawTf) || getActiveTf();
    if (!symKey || !tf) return null;
    const key = symKey + "|" + tf;
    const cached = snrStore[key];
    const now = Date.now();
    const staleMs = refreshMsForTf(tf);

    if (cached && now - cached.updatedAt < staleMs) {
      return cached;
    }

    // Coba baca dari cache candle Chart.js terlebih dahulu
    try {
      const api = global.GFXC_PEPPERSTONE_CHART;
      if (api && typeof api.getLatestCandles === "function") {
        let bars = extractBarsFromCacheObj(api.getLatestCandles(cleanSym, tf));
        if (bars.length < 18 && cleanSym !== symKey) {
          bars = extractBarsFromCacheObj(api.getLatestCandles(symKey, tf));
        }
        if (bars.length >= 18) {
          const fresh = computeFromRawBars(cleanSym, tf, bars, "chart-cache");
          if (fresh) return fresh;
        }
      }
    } catch (_) {}

    // Jika belum ada atau sudah lewat masa segarnya, ambil dari endpoint OHLC Pepperstone
    triggerFetchSnr(cleanSym, tf);
    return cached || null;
  }

  function syncBerandaSnr(canvas, res, digits) {
    if (!LAYERS.snr || !res || !res.snr) return;
    const now = Date.now();
    if (now - lastBerandaSync < 650) return;
    lastBerandaSync = now;
    try {
      const meta = resolveCanvasMeta(canvas);
      if (!meta.sym || !meta.tf) return;
      saveSnrEntry(meta.sym, meta.tf, res.snr, res.trend, digits, "chart");
    } catch (_) {}
  }

  global.GFXCGetAutoSnr = getAutoSnr;
  global.GFXCSyncSetupAiChart = function () {
    const sym = getActiveBerandaPair();
    const tf = getActiveTf();
    const res = getAutoSnr(sym, tf);
    if (res) {
      try { global.dispatchEvent(new CustomEvent("gfxc:snr-update", { detail: res })); } catch (_) {}
    }
    return res;
  };

  if (!global.__gfxcAutoSnrWatcher__) {
    global.__gfxcAutoSnrWatcher__ = true;
    const kick = (delay) => setTimeout(() => {
      try { global.GFXCSyncSetupAiChart(); } catch (_) {}
    }, delay);

    kick(600);
    kick(2200);
    setInterval(() => {
      if (document.hidden) return;
      const vb = document.getElementById("view-beranda");
      if (vb && !vb.classList.contains("hidden")) {
        try { getAutoSnr(getActiveBerandaPair(), getActiveTf()); } catch (_) {}
      }
    }, 3000);
    global.addEventListener("gfxc:timeframe-select", () => kick(180));
    document.addEventListener("click", (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest("[data-gfxc-market-summary]")) {
        kick(120);
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) kick(300);
    });
  }

  function drawZoneBox(ctx, x1, x2, yTop, yBot, maxBottom, padLeft, plotW, opts) {
    if (x2 <= padLeft || x1 >= padLeft + plotW) return false;
    const drawL = Math.max(x1, padLeft);
    const drawR = Math.min(x2, padLeft + plotW);
    const drawW = drawR - drawL;
    if (drawW < 4) return false;

    const y1 = Math.min(yTop, yBot);
    const y2 = Math.max(yTop, yBot);
    if (y2 < 0 || y1 > maxBottom) return false;
    const h = Math.max(y2 - y1, 2);

    ctx.fillStyle = opts.fill;
    ctx.fillRect(drawL, y1, drawW, h);

    if (opts.stroke) {
      ctx.strokeStyle = opts.stroke;
      ctx.lineWidth = 0.75;
      if (opts.dash) ctx.setLineDash(opts.dash);
      else ctx.setLineDash([]);
      ctx.strokeRect(drawL, y1, drawW, h);
      ctx.setLineDash([]);
    }

    if (opts.accentLeft && x1 >= padLeft - 1) {
      ctx.fillStyle = opts.accentLeft;
      ctx.fillRect(drawL, y1, 2, h);
    }

    if (opts.label && h >= 10 && drawW >= 28) {
      ctx.font = "600 8.5px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillStyle = opts.labelColor || opts.stroke || "#9ca3af";
      ctx.fillText(opts.label, drawR - 5, y1 + h / 2);
    }
    return true;
  }

  function drawBack(ctx, c) {
    if (!enabled || !ctx || !ctx.canvas) return;
    const {
      allCandles, totalLen, padLeft, plotW, height, padBottom, stepX, priceToY, indexToX,
    } = c;
    const maxBottom = height - padBottom;
    const pack = computeForCanvas(ctx.canvas, allCandles, totalLen);
    if (!pack) return;
    const { res } = pack;

    ctx.save();
    try {
      const rightExt = Math.min(indexToX(totalLen - 1) + Math.max(stepX * 2.5, 16), padLeft + plotW);
      const pickedObs = LAYERS.ob ? pickNonOverlappingObs(res.orderBlocks || []) : [];

      // 1. SND (Demand & Supply) — paling belakang, hanya jika tidak menumpuk OB
      if (LAYERS.snd && res.snd) {
        const dList = (res.snd.demand || []).slice(0, 1);
        const sList = (res.snd.supply || []).slice(0, 1);
        dList.forEach((z) => {
          if (pickedObs.some((ob) => overlapsVert(z.top, z.bottom, ob.top, ob.bottom, 0.55))) return;
          drawZoneBox(ctx, indexToX(z.time), rightExt, priceToY(z.top), priceToY(z.bottom), maxBottom, padLeft, plotW, {
            fill: "rgba(56, 189, 248, 0.08)",
            stroke: "rgba(56, 189, 248, 0.30)",
            dash: [2, 2],
            label: "D \u00b7 " + z.pattern,
            labelColor: "rgba(125, 211, 252, 0.85)",
          });
        });
        sList.forEach((z) => {
          if (pickedObs.some((ob) => overlapsVert(z.top, z.bottom, ob.top, ob.bottom, 0.55))) return;
          drawZoneBox(ctx, indexToX(z.time), rightExt, priceToY(z.top), priceToY(z.bottom), maxBottom, padLeft, plotW, {
            fill: "rgba(245, 158, 11, 0.08)",
            stroke: "rgba(245, 158, 11, 0.30)",
            dash: [2, 2],
            label: "S \u00b7 " + z.pattern,
            labelColor: "rgba(252, 211, 77, 0.85)",
          });
        });
      }

      // 2. FVG (Fair Value Gap) — maks 2 terbaru
      if (LAYERS.fvg && Array.isArray(res.fvg)) {
        res.fvg.slice(-2).forEach((z) => {
          if (pickedObs.some((ob) => overlapsVert(z.top, z.bottom, ob.top, ob.bottom, 0.65))) return;
          const bull = z.dir === "bull";
          drawZoneBox(ctx, indexToX(z.time), rightExt, priceToY(z.top), priceToY(z.bottom), maxBottom, padLeft, plotW, {
            fill: bull ? "rgba(8, 153, 129, 0.09)" : "rgba(242, 54, 69, 0.09)",
            stroke: bull ? "rgba(8, 153, 129, 0.28)" : "rgba(242, 54, 69, 0.28)",
            label: "FVG",
            labelColor: bull ? "rgba(52, 211, 153, 0.78)" : "rgba(251, 113, 133, 0.78)",
          });
        });
      }

      // 3. Order Blocks — gaya lembut TradingView LuxAlgo SMC
      if (LAYERS.ob) {
        pickedObs.forEach((ob) => {
          const bull = ob.dir === "bull";
          drawZoneBox(ctx, indexToX(ob.time), rightExt, priceToY(ob.top), priceToY(ob.bottom), maxBottom, padLeft, plotW, {
            fill: bull ? "rgba(49, 121, 245, 0.22)" : "rgba(247, 124, 128, 0.20)",
            stroke: bull ? "rgba(49, 121, 245, 0.42)" : "rgba(247, 124, 128, 0.42)",
            accentLeft: bull ? "rgba(49, 121, 245, 0.85)" : "rgba(247, 124, 128, 0.85)",
            label: "OB",
            labelColor: bull ? "rgba(147, 197, 253, 0.90)" : "rgba(253, 164, 175, 0.90)",
          });
        });
      }
    } finally {
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  function drawTaggedText(ctx, text, x, y, color, align, baseline, font) {
    ctx.font = font || "600 9px ui-monospace, SFMono-Regular, Menlo, monospace";
    const m = ctx.measureText(text);
    const tw = Math.ceil(m.width);
    const th = 10;
    let rx = x;
    if (align === "center") rx = x - tw / 2;
    else if (align === "right") rx = x - tw;
    let ry = y;
    if (baseline === "bottom") ry = y - th;
    else if (baseline === "middle") ry = y - th / 2;

    ctx.fillStyle = "rgba(0, 0, 0, 0.68)";
    ctx.fillRect(rx - 2, ry, tw + 4, th);
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function drawFront(ctx, c) {
    if (!enabled || !ctx || !ctx.canvas) return;
    const {
      allCandles, totalLen, padLeft, plotW, height, padBottom, priceToY, indexToX, digits,
    } = c;
    const maxBottom = height - padBottom;
    const pack = computeForCanvas(ctx.canvas, allCandles, totalLen);
    if (!pack) return;
    const { res, eq, extremes, rbs } = pack;

    syncBerandaSnr(ctx.canvas, res, digits);

    const placed = [];
    labelMap.set(ctx.canvas, placed);

    ctx.save();
    try {
      const rightEdge = padLeft + plotW;

      // 1. BOS / CHoCH (gaya TradingView LuxAlgo SMC — iterasi terbaru -> terlama)
      if (LAYERS.smc && Array.isArray(res.events)) {
        const evs = res.events.slice(-8);
        for (let i = evs.length - 1; i >= 0; i--) {
          const ev = evs[i];
          const y = priceToY(ev.price);
          if (y < 6 || y > maxBottom - 6) continue;
          const x1Raw = indexToX(ev.fromTime);
          const x2Raw = indexToX(ev.time);
          if (x2Raw < padLeft || x1Raw > rightEdge) continue;
          const x1 = Math.max(Math.min(x1Raw, x2Raw), padLeft);
          const x2 = Math.min(Math.max(x1Raw, x2Raw), rightEdge);
          if (x2 - x1 < 8) continue;

          const bull = ev.dir === "bull";
          const col = bull ? "#089981" : "#f23645";
          const isChoch = ev.type === "CHoCH";

          ctx.strokeStyle = col;
          ctx.lineWidth = 1;
          ctx.setLineDash(isChoch ? [4, 3] : []);
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.stroke();
          ctx.setLineDash([]);

          const lbl = ev.type;
          const midX = Math.max(padLeft + 18, Math.min(rightEdge - 18, (x1 + x2) / 2));
          const ly = bull ? y - 2 : y + 2;
          const lw = isChoch ? 32 : 24;
          if (canClaimLabel(placed, midX, bull ? ly - 5 : ly + 5, lw, 11)) {
            drawTaggedText(ctx, lbl, midX, ly, col, "center", bull ? "bottom" : "top",
              "700 8.5px ui-monospace, SFMono-Regular, Menlo, monospace");
          }
        }
      }

      // 2. EQH / EQL
      if (LAYERS.eq && Array.isArray(eq)) {
        eq.forEach((e) => {
          const y = priceToY(e.price);
          if (y < 8 || y > maxBottom - 8) return;
          const x1Raw = indexToX(e.x1);
          const x2Raw = indexToX(e.x2);
          if (x2Raw < padLeft || x1Raw > rightEdge) return;
          const x1 = Math.max(x1Raw, padLeft);
          const x2 = Math.min(x2Raw, rightEdge);
          if (x2 - x1 < 12) return;
          const col = e.dir === "bull" ? "rgba(8, 153, 129, 0.85)" : "rgba(242, 54, 69, 0.85)";

          ctx.strokeStyle = col;
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.stroke();
          ctx.setLineDash([]);

          const midX = (x1 + x2) / 2;
          const isHigh = e.type === "EQH";
          if (canClaimLabel(placed, midX, isHigh ? y - 7 : y + 7, 24, 11)) {
            drawTaggedText(ctx, e.type, midX, isHigh ? y - 2 : y + 2, col, "center", isHigh ? "bottom" : "top",
              "600 8px ui-monospace, SFMono-Regular, Menlo, monospace");
          }
        });
      }

      // 3. RBS (Resistance Become Support — 1 terdekat)
      if (LAYERS.rbs && Array.isArray(rbs) && rbs.length > 0) {
        const r = rbs[0];
        const y = priceToY(r.price);
        if (y >= 8 && y <= maxBottom - 8) {
          const x1 = Math.max(indexToX(r.startIdx), padLeft);
          if (x1 < rightEdge - 14) {
            ctx.strokeStyle = "rgba(234, 179, 8, 0.72)";
            ctx.lineWidth = 1;
            ctx.setLineDash([2, 3]);
            ctx.beginPath();
            ctx.moveTo(x1, y);
            ctx.lineTo(rightEdge, y);
            ctx.stroke();
            ctx.setLineDash([]);
            if (canClaimLabel(placed, rightEdge - 24, y - 7, 28, 11)) {
              drawTaggedText(ctx, "RBS", rightEdge - 4, y - 2, "rgba(250, 204, 21, 0.9)", "right", "bottom",
                "600 8px ui-monospace, SFMono-Regular, Menlo, monospace");
            }
          }
        }
      }

      // 4. Weak High / Strong Low (atau Strong High / Weak Low) ala LuxAlgo
      if (LAYERS.hl && extremes && extremes.hi && extremes.lo) {
        const bullTrend = res.trend !== "bear";
        const hiLbl = bullTrend ? "Weak High" : "Strong High";
        const loLbl = bullTrend ? "Strong Low" : "Weak Low";

        const yh = priceToY(extremes.hi.price);
        if (yh >= 10 && yh <= maxBottom - 10) {
          const xh = Math.max(indexToX(extremes.hi.idx), padLeft);
          if (xh < rightEdge - 16) {
            ctx.strokeStyle = "rgba(242, 54, 69, 0.55)";
            ctx.lineWidth = 0.85;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(xh, yh);
            ctx.lineTo(rightEdge, yh);
            ctx.stroke();
            ctx.setLineDash([]);
            if (canClaimLabel(placed, rightEdge - 32, yh - 6, 56, 11)) {
              drawTaggedText(ctx, hiLbl, rightEdge - 4, yh - 2, "rgba(248, 113, 113, 0.92)", "right", "bottom",
                "600 8px ui-monospace, SFMono-Regular, Menlo, monospace");
            }
          }
        }

        const yl = priceToY(extremes.lo.price);
        if (yl >= 10 && yl <= maxBottom - 10) {
          const xl = Math.max(indexToX(extremes.lo.idx), padLeft);
          if (xl < rightEdge - 16) {
            ctx.strokeStyle = "rgba(8, 153, 129, 0.55)";
            ctx.lineWidth = 0.85;
            ctx.setLineDash([3, 3]);
            ctx.beginPath();
            ctx.moveTo(xl, yl);
            ctx.lineTo(rightEdge, yl);
            ctx.stroke();
            ctx.setLineDash([]);
            if (canClaimLabel(placed, rightEdge - 32, yl + 6, 56, 11)) {
              drawTaggedText(ctx, loLbl, rightEdge - 4, yl + 2, "rgba(52, 211, 153, 0.92)", "right", "top",
                "600 8px ui-monospace, SFMono-Regular, Menlo, monospace");
            }
          }
        }
      }

      // 5. Garis panjang putus-putus S1-S2 (merah) & R1-R2 (hijau) gaya RBS
      if (LAYERS.snr && res.snr) {
        const marks = [
          { lbl: "R2", p: res.snr.resistance2, col: "rgba(22, 163, 74, 0.78)", textCol: "rgba(74, 222, 128, 0.92)", side: "top" },
          { lbl: "R1", p: res.snr.resistance1, col: "rgba(34, 197, 94, 0.82)", textCol: "rgba(74, 222, 128, 0.92)", side: "top" },
          { lbl: "S1", p: res.snr.support1,    col: "rgba(239, 68, 68, 0.82)", textCol: "rgba(248, 113, 113, 0.92)", side: "bottom" },
          { lbl: "S2", p: res.snr.support2,    col: "rgba(220, 38, 38, 0.78)", textCol: "rgba(248, 113, 113, 0.92)", side: "bottom" },
        ];
        const lblFont = "600 8px ui-monospace, SFMono-Regular, Menlo, monospace";
        marks.forEach((m) => {
          if (m.p == null || !isFinite(m.p)) return;
          const y = priceToY(m.p);
          if (y < 8 || y > maxBottom - 8) return;
          ctx.strokeStyle = m.col;
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.moveTo(padLeft, y);
          ctx.lineTo(rightEdge, y);
          ctx.stroke();
          ctx.setLineDash([]);

          const isTop = m.side === "top";
          const altTop = !isTop;
          // Coba kanan (atas utk R / bawah utk S), lalu sisi sebaliknya, lalu kiri bila bertabrakan
          if (canClaimLabel(placed, rightEdge - 12, isTop ? y - 7 : y + 7, 18, 10)) {
            drawTaggedText(ctx, m.lbl, rightEdge - 4, isTop ? y - 2 : y + 2, m.textCol, "right", isTop ? "bottom" : "top", lblFont);
          } else if (canClaimLabel(placed, rightEdge - 12, altTop ? y - 7 : y + 7, 18, 10)) {
            drawTaggedText(ctx, m.lbl, rightEdge - 4, altTop ? y - 2 : y + 2, m.textCol, "right", altTop ? "bottom" : "top", lblFont);
          } else if (canClaimLabel(placed, padLeft + 12, isTop ? y - 7 : y + 7, 18, 10)) {
            drawTaggedText(ctx, m.lbl, padLeft + 4, isTop ? y - 2 : y + 2, m.textCol, "left", isTop ? "bottom" : "top", lblFont);
          }
        });
      }
    } finally {
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  global.GFXCChartSmc = {
    LAYERS,
    drawBack,
    drawFront,
    setEnabled(on) {
      enabled = Boolean(on);
      if (global.GFXC_PEPPERSTONE_CHART && global.GFXC_PEPPERSTONE_CHART.refreshActive) {
        global.GFXC_PEPPERSTONE_CHART.refreshActive();
      }
    },
    setLayer(name, on) {
      if (name in LAYERS) {
        LAYERS[name] = Boolean(on);
        if (global.GFXC_PEPPERSTONE_CHART && global.GFXC_PEPPERSTONE_CHART.refreshActive) {
          global.GFXC_PEPPERSTONE_CHART.refreshActive();
        }
      }
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
