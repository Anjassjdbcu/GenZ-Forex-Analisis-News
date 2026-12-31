/* GenZ Forex — Modular AI Chart Pattern Layers (Pure JS, Anti-Repaint)
 * Layer siap: SMC (BOS/CHoCH/OB), FVG, SNR (S1-S2 / R1-R2), SND, RBS.
 * SBR sengaja ditunda (deferred).
 */
(function (global) {
  "use strict";

  const DEFAULT_OPTS = {
    pivotLeft: 3,
    pivotRight: 3,
    atrPeriod: 14,
    minGapAtr: 0.15,
    impulseAtr: 1.4,
    baseBodyAtr: 0.65,
    minBodyRatio: 0.55,
    clusterAtr: 0.35,
    rbsBreakAtr: 0.1,
    rbsTolAtr: 0.25,
    rbsFailAtr: 0.35,
    maxEvents: 12,
    maxOb: 4,
    maxFvg: 6,
    maxSndEach: 3,
    maxRbs: 4,
    layers: {
      smc: true,
      fvg: true,
      snr: true,
      snd: true,
      rbs: true,
      sbr: false,
    },
  };

  function parseTs(v) {
    if (typeof v === "number" && isFinite(v)) return v;
    if (typeof v === "string") {
      const s = v.trim();
      if (/^\d{10,14}$/.test(s)) return Number(s);
      const ms = Date.parse(s);
      if (isFinite(ms)) return ms;
    }
    return null;
  }

  function normCandles(raw) {
    if (!Array.isArray(raw)) return [];
    const out = [];
    let allTs = true;
    for (let i = 0; i < raw.length; i++) {
      const b = raw[i];
      if (!b || typeof b !== "object") continue;
      const o = Number(b.open ?? b.o);
      const h = Number(b.high ?? b.h);
      const l = Number(b.low ?? b.l);
      const c = Number(b.close ?? b.c ?? b.bid ?? b.price);
      if (!isFinite(o) || !isFinite(h) || !isFinite(l) || !isFinite(c)) continue;
      const time = b.time ?? b.t ?? b.timestamp ?? b.date ?? b.datetime ?? i;
      const ts = parseTs(time);
      if (ts === null) allTs = false;
      out.push({ idx: out.length, time, ts, o, h, l, c });
    }
    if (allTs && out.length > 1) out.sort((a, b) => a.ts - b.ts);
    for (let i = 0; i < out.length; i++) out[i].idx = i;
    return out;
  }

  function calcAtr(bars, period) {
    const n = bars.length;
    const tr = new Array(n).fill(0);
    const atr = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      const hiLo = Math.max(bars[i].h - bars[i].l, 0);
      if (i === 0) tr[i] = hiLo;
      else {
        const pc = bars[i - 1].c;
        tr[i] = Math.max(hiLo, Math.abs(bars[i].h - pc), Math.abs(bars[i].l - pc));
      }
      const start = Math.max(0, i - period + 1);
      let sum = 0;
      for (let j = start; j <= i; j++) sum += tr[j];
      atr[i] = sum / (i - start + 1) || hiLo || 1e-6;
    }
    return atr;
  }

  function findPivots(bars, left, right) {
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
          if (nb.h >= cur.h) isH = false;
          if (nb.l <= cur.l) isL = false;
        } else {
          if (nb.h > cur.h) isH = false;
          if (nb.l < cur.l) isL = false;
        }
        if (!isH && !isL) break;
      }
      if (isH) highs.push({ idx: i, confirmedAt: i + right, time: cur.time, price: cur.h });
      if (isL) lows.push({ idx: i, confirmedAt: i + right, time: cur.time, price: cur.l });
    }
    return { highs, lows };
  }

  function detectSmc(bars, pivots, o) {
    const events = [];
    const obs = [];
    const hMap = new Map();
    const lMap = new Map();
    pivots.highs.forEach((p) => hMap.set(p.confirmedAt, p));
    pivots.lows.forEach((p) => lMap.set(p.confirmedAt, p));

    let trend = 0;
    let lastSH = null;
    let lastSL = null;
    let shBroken = false;
    let slBroken = false;

    for (let i = 0; i < bars.length; i++) {
      const b = bars[i];
      if (hMap.has(i)) { lastSH = hMap.get(i); shBroken = false; }
      if (lMap.has(i)) { lastSL = lMap.get(i); slBroken = false; }

      for (const ob of obs) {
        if (ob.mitigated) continue;
        if (ob.dir === "bull") {
          if (b.l <= ob.top) ob.tested = true;
          if (b.c < ob.bottom) { ob.mitigated = true; ob.mitigatedAt = i; }
        } else {
          if (b.h >= ob.bottom) ob.tested = true;
          if (b.c > ob.top) { ob.mitigated = true; ob.mitigatedAt = i; }
        }
      }

      if (lastSH && !shBroken && b.c > lastSH.price) {
        const type = trend === -1 ? "CHoCH" : "BOS";
        trend = 1;
        shBroken = true;
        events.push({
          type, dir: "bull", price: lastSH.price,
          fromIdx: lastSH.idx, fromTime: lastSH.time, idx: i, time: b.time,
        });
        for (let k = i - 1; k >= Math.max(0, lastSH.idx); k--) {
          if (bars[k].c < bars[k].o) {
            obs.push({
              dir: "bull", idx: k, time: bars[k].time, createdAt: i,
              top: bars[k].h, bottom: bars[k].l, mid: (bars[k].h + bars[k].l) / 2,
              tested: false, mitigated: false,
            });
            break;
          }
        }
      } else if (lastSL && !slBroken && b.c < lastSL.price) {
        const type = trend === 1 ? "CHoCH" : "BOS";
        trend = -1;
        slBroken = true;
        events.push({
          type, dir: "bear", price: lastSL.price,
          fromIdx: lastSL.idx, fromTime: lastSL.time, idx: i, time: b.time,
        });
        for (let k = i - 1; k >= Math.max(0, lastSL.idx); k--) {
          if (bars[k].c > bars[k].o) {
            obs.push({
              dir: "bear", idx: k, time: bars[k].time, createdAt: i,
              top: bars[k].h, bottom: bars[k].l, mid: (bars[k].h + bars[k].l) / 2,
              tested: false, mitigated: false,
            });
            break;
          }
        }
      }
    }

    const activeObs = obs.filter((x) => !x.mitigated).slice(-o.maxOb);
    return {
      trend: trend === 1 ? "bull" : trend === -1 ? "bear" : "neutral",
      events: events.slice(-o.maxEvents),
      orderBlocks: activeObs,
    };
  }

  function detectFvg(bars, atr, o) {
    const zones = [];
    for (let i = 2; i < bars.length; i++) {
      const a = bars[i - 2];
      const c = bars[i];
      const minGap = o.minGapAtr * atr[i];
      if (c.l - a.h >= minGap) {
        zones.push({
          dir: "bull", idx: i - 1, time: bars[i - 1].time,
          top: c.l, bottom: a.h, mid: (c.l + a.h) / 2,
          partial: false, mitigated: false,
        });
      } else if (a.l - c.h >= minGap) {
        zones.push({
          dir: "bear", idx: i - 1, time: bars[i - 1].time,
          top: a.l, bottom: c.h, mid: (a.l + c.h) / 2,
          partial: false, mitigated: false,
        });
      }
    }
    for (const z of zones) {
      for (let k = z.idx + 2; k < bars.length; k++) {
        const b = bars[k];
        if (z.dir === "bull") {
          if (b.l <= z.bottom) { z.mitigated = true; z.mitigatedAt = k; break; }
          if (b.l < z.top) z.partial = true;
        } else {
          if (b.h >= z.top) { z.mitigated = true; z.mitigatedAt = k; break; }
          if (b.h > z.bottom) z.partial = true;
        }
      }
    }
    return zones.filter((z) => !z.mitigated).slice(-o.maxFvg);
  }

  function detectSnd(bars, atr, o) {
    const demand = [];
    const supply = [];
    const minDup = 0.3 * (atr[atr.length - 1] || 0);

    function nearExisting(list, mid) {
      return list.some((z) => Math.abs((z.top + z.bottom) / 2 - mid) < minDup);
    }

    for (let i = 2; i < bars.length; i++) {
      const imp = bars[i];
      const aVal = atr[i] || 1e-6;
      const impBody = Math.abs(imp.c - imp.o);
      const impRng = Math.max(imp.h - imp.l, 1e-9);
      if (impBody < o.impulseAtr * aVal || impBody / impRng < o.minBodyRatio) continue;

      let baseStart = i;
      for (let j = i - 1; j >= Math.max(0, i - 3); j--) {
        if (Math.abs(bars[j].c - bars[j].o) <= o.baseBodyAtr * aVal) baseStart = j;
        else break;
      }
      if (baseStart === i) continue;

      const base = bars.slice(baseStart, i);
      const lead = baseStart > 0 ? bars[baseStart - 1] : null;
      const isBull = imp.c > imp.o;

      let top;
      let bottom;
      let pattern;
      if (isBull) {
        bottom = Math.min(...base.map((b) => b.l));
        top = Math.max(...base.map((b) => Math.max(b.o, b.c)));
        pattern = lead && lead.c > lead.o ? "RBR" : "DBR";
      } else {
        top = Math.max(...base.map((b) => b.h));
        bottom = Math.min(...base.map((b) => Math.min(b.o, b.c)));
        pattern = lead && lead.c < lead.o ? "DBD" : "RBD";
      }
      if (top <= bottom) continue;

      let touches = 0;
      let broken = false;
      for (let k = i + 1; k < bars.length; k++) {
        const b = bars[k];
        if (isBull) {
          if (b.c < bottom) { broken = true; break; }
          if (b.l <= top) touches += 1;
        } else {
          if (b.c > top) { broken = true; break; }
          if (b.h >= bottom) touches += 1;
        }
      }
      if (broken) continue;

      const zone = {
        type: isBull ? "demand" : "supply",
        pattern,
        idx: baseStart,
        time: bars[baseStart].time,
        top,
        bottom,
        touches,
        status: touches === 0 ? "fresh" : "tested",
      };
      const mid = (top + bottom) / 2;
      if (isBull && !nearExisting(demand, mid)) demand.push(zone);
      if (!isBull && !nearExisting(supply, mid)) supply.push(zone);
    }

    const last = bars[bars.length - 1].c;
    const byDist = (a, b) => Math.abs((a.top + a.bottom) / 2 - last) - Math.abs((b.top + b.bottom) / 2 - last);
    return {
      demand: demand.sort(byDist).slice(0, o.maxSndEach),
      supply: supply.sort(byDist).slice(0, o.maxSndEach),
    };
  }

  function detectSnr(bars, pivots, atr, o) {
    const last = bars[bars.length - 1].c;
    const tol = o.clusterAtr * (atr[atr.length - 1] || 1e-6);
    const pts = pivots.highs.concat(pivots.lows).sort((a, b) => a.price - b.price);
    const clusters = [];

    for (const p of pts) {
      const hit = clusters.find((c) => Math.abs(c.price - p.price) <= tol);
      if (hit) {
        hit.price = (hit.price * hit.touches + p.price) / (hit.touches + 1);
        hit.touches += 1;
        if (p.idx > hit.lastIdx) { hit.lastIdx = p.idx; hit.time = p.time; }
      } else {
        clusters.push({ price: p.price, touches: 1, lastIdx: p.idx, time: p.time });
      }
    }

    const supports = clusters.filter((c) => c.price < last).sort((a, b) => b.price - a.price);
    const resistances = clusters.filter((c) => c.price > last).sort((a, b) => a.price - b.price);
    return {
      supports: supports.slice(0, 4),
      resistances: resistances.slice(0, 4),
      support1: supports[0] ? supports[0].price : null,
      support2: supports[1] ? supports[1].price : null,
      resistance1: resistances[0] ? resistances[0].price : null,
      resistance2: resistances[1] ? resistances[1].price : null,
    };
  }

  function detectRbs(bars, pivots, atr, o) {
    const last = bars[bars.length - 1].c;
    const out = [];
    for (const sh of pivots.highs) {
      const lvl = sh.price;
      let brokenAt = -1;
      for (let k = sh.confirmedAt; k < bars.length; k++) {
        if (bars[k].c > lvl + o.rbsBreakAtr * atr[k]) {
          brokenAt = k;
          break;
        }
      }
      if (brokenAt < 0) continue;

      let retests = 0;
      let lastRetestIdx = null;
      let invalidated = false;
      for (let m = brokenAt + 1; m < bars.length; m++) {
        const tol = o.rbsTolAtr * atr[m];
        if (bars[m].c < lvl - o.rbsFailAtr * atr[m]) {
          invalidated = true;
          break;
        }
        if (bars[m].l <= lvl + tol && bars[m].c >= lvl - tol) {
          retests += 1;
          lastRetestIdx = m;
        }
      }
      if (invalidated) continue;
      if (out.some((x) => Math.abs(x.price - lvl) <= 0.25 * (atr[atr.length - 1] || 0))) continue;

      out.push({
        role: "RBS",
        price: lvl,
        swingIdx: sh.idx,
        brokenAt,
        brokenTime: bars[brokenAt].time,
        retests,
        lastRetestIdx,
        status: retests > 0 ? "retested" : "flipped",
      });
    }
    return out
      .sort((a, b) => Math.abs(a.price - last) - Math.abs(b.price - last))
      .slice(0, o.maxRbs);
  }

  function analyze(rawCandles, userOpts) {
    const o = Object.assign({}, DEFAULT_OPTS, userOpts || {});
    const ly = Object.assign({}, DEFAULT_OPTS.layers, (userOpts && userOpts.layers) || {});
    const bars = normCandles(rawCandles);
    if (bars.length < o.pivotLeft + o.pivotRight + 5) {
      return {
        ok: false,
        count: bars.length,
        trend: "neutral",
        events: [],
        orderBlocks: [],
        fvg: [],
        snd: { demand: [], supply: [] },
        snr: { supports: [], resistances: [], support1: null, support2: null, resistance1: null, resistance2: null },
        rbs: [],
        sbr: [],
      };
    }
    const atr = calcAtr(bars, o.atrPeriod);
    const pivots = findPivots(bars, o.pivotLeft, o.pivotRight);
    const smc = ly.smc ? detectSmc(bars, pivots, o) : { trend: "neutral", events: [], orderBlocks: [] };
    const fvg = ly.fvg ? detectFvg(bars, atr, o) : [];
    const snd = ly.snd ? detectSnd(bars, atr, o) : { demand: [], supply: [] };
    const snr = ly.snr
      ? detectSnr(bars, pivots, atr, o)
      : { supports: [], resistances: [], support1: null, support2: null, resistance1: null, resistance2: null };
    const rbs = ly.rbs ? detectRbs(bars, pivots, atr, o) : [];

    return {
      ok: true,
      count: bars.length,
      lastPrice: bars[bars.length - 1].c,
      atr: atr[atr.length - 1],
      trend: smc.trend,
      events: smc.events,
      orderBlocks: smc.orderBlocks,
      fvg,
      snd,
      snr,
      rbs,
      sbr: [], // ditunda sesuai permintaan
    };
  }

  global.GFXCChartLayers = { analyze, normCandles, DEFAULT_OPTS };
})(typeof window !== "undefined" ? window : globalThis);
