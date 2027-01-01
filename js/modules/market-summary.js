/* GenZ Forex — Pergerakan Market Module (Opsi A: Micro Wave & Sentiment) */
(function (global) {
  "use strict";

  const STORE_ACTIVE = "gfxc_ms_active_pair_v1";
  const DEFAULT_ORDER = ["BTC/USD", "XAU/USD", "EUR/USD"];

  const PAIR_META = {
    "BTC/USD": { dec: 0, prefix: "$" },
    "XAU/USD": { dec: 2, prefix: "$" },
    "EUR/USD": { dec: 4, prefix: "" },
    "GBP/USD": { dec: 4, prefix: "" },
    "USD/JPY": { dec: 3, prefix: "" },
    "XAG/USD": { dec: 3, prefix: "$" },
  };

  const state = {
    el: null,
    bound: false,
    onSelect: null,
    active: "XAU/USD",
    order: DEFAULT_ORDER.slice(),
    timeframe: "",
    data: {},
  };

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normTf(raw) {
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

  function normSym(raw) {
    const clean = String(raw || "").toUpperCase().replace(/[^A-Z0-9/]/g, "");
    if (PAIR_META[clean]) return clean;
    const flat = clean.replace(/\//g, "");
    if (flat.length === 6) {
      const s = flat.slice(0, 3) + "/" + flat.slice(3);
      if (PAIR_META[s]) return s;
    }
    return "";
  }

  function num(v) {
    const n = parseFloat(String(v == null ? "" : v).replace(/,/g, ""));
    return Number.isFinite(n) ? n : null;
  }

  function fmtPrice(sym, price) {
    if (price == null || price <= 0) return "\u2014";
    const meta = PAIR_META[sym] || { dec: 2, prefix: "" };
    const dec = sym === "BTC/USD" && price < 1000 ? 2 : meta.dec;
    return meta.prefix + price.toLocaleString("en-US", {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    });
  }

  function fmtChange(pct) {
    if (pct == null) return { txt: "\u2014", cls: "" };
    const sign = pct > 0 ? "+" : "";
    const txt = sign + pct.toFixed(Math.abs(pct) >= 1 ? 1 : 2) + "%";
    const cls = pct > 0 ? "gfxc-ms-chg--up" : pct < 0 ? "gfxc-ms-chg--down" : "";
    return { txt, cls };
  }

  function buildSparkSvg(sym, idx, points, tone, isActive) {
    const gradId = "gfxcMsGrad" + idx;
    const color = tone === "down"
      ? "#fb7185"
      : isActive
        ? "#22d3ee"
        : tone === "up"
          ? "#34d399"
          : "#64748b";

    if (!Array.isArray(points) || points.length < 2) {
      return (
        '<svg class="gfxc-ms-chart" viewBox="0 0 100 32" '
        + 'preserveAspectRatio="none" aria-hidden="true">'
        + '<line x1="2" y1="18" x2="98" y2="18" stroke="' + color + '" '
        + 'stroke-opacity="0.35" stroke-width="1.3" stroke-dasharray="3 3" />'
        + "</svg>"
      );
    }

    const clean = points.map((p) => Number(p)).filter((p) => Number.isFinite(p));
    if (clean.length < 2) return buildSparkSvg(sym, idx, [], tone, isActive);

    const min = Math.min.apply(null, clean);
    const max = Math.max.apply(null, clean);
    const span = max - min;
    const coords = clean.map((p, i) => {
      const x = (i / (clean.length - 1)) * 100;
      const y = span <= 0 ? 16 : 27 - ((p - min) / span) * 21;
      return [x, y];
    });

    let line = "M " + coords[0][0].toFixed(2) + "," + coords[0][1].toFixed(2);
    for (let i = 0; i < coords.length - 1; i++) {
      const a = coords[i];
      const b = coords[i + 1];
      const mx = ((a[0] + b[0]) / 2).toFixed(2);
      const my = ((a[1] + b[1]) / 2).toFixed(2);
      line += " Q " + a[0].toFixed(2) + "," + a[1].toFixed(2)
        + " " + mx + "," + my;
    }
    const last = coords[coords.length - 1];
    line += " T " + last[0].toFixed(2) + "," + last[1].toFixed(2);
    const area = line + " L 100,32 L 0,32 Z";

    const dot = isActive
      ? '<circle cx="' + last[0].toFixed(2) + '" cy="' + last[1].toFixed(2)
        + '" r="2.6" fill="' + color + '" />'
      : "";

    return (
      '<svg class="gfxc-ms-chart" viewBox="0 0 100 32" '
      + 'preserveAspectRatio="none" aria-hidden="true">'
      + "<defs>"
      + '<linearGradient id="' + gradId + '" x1="0" y1="0" x2="0" y2="1">'
      + '<stop offset="0%" stop-color="' + color + '" stop-opacity="0.34"/>'
      + '<stop offset="100%" stop-color="' + color + '" stop-opacity="0.0"/>'
      + "</linearGradient>"
      + "</defs>"
      + '<path d="' + area + '" fill="url(#' + gradId + ')" />'
      + '<path d="' + line + '" fill="none" stroke="' + color + '" '
      + 'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />'
      + dot
      + "</svg>"
    );
  }

  function normEntry(raw) {
    if (!raw || typeof raw !== "object") return null;
    const price = num(raw.price != null ? raw.price : raw.last);
    const changePct = num(
      raw.changePct != null ? raw.changePct : raw.change24h
    );
    let buyPct = num(raw.buyPct != null ? raw.buyPct : raw.sentimentBuyPct);
    if (buyPct != null) buyPct = Math.max(0, Math.min(100, Math.round(buyPct)));
    const sparkline = Array.isArray(raw.sparkline)
      ? raw.sparkline.filter((v) => Number.isFinite(Number(v))).slice(-40)
      : [];
    return { price, changePct, buyPct, sparkline };
  }

  function mergeEntry(sym, entry) {
    if (!entry) return;
    const prev = state.data[sym] || {};
    const next = Object.assign({}, prev);
    if (entry.price != null) next.price = entry.price;
    if (entry.changePct != null) next.changePct = entry.changePct;
    if (entry.buyPct != null) next.buyPct = entry.buyPct;
    if (Array.isArray(entry.sparkline) && entry.sparkline.length >= 2) {
      next.sparkline = entry.sparkline;
    }
    state.data[sym] = next;
  }

  function ingestPayload(payload, silent) {
    if (!payload) return;
    if (Array.isArray(payload)) {
      payload.forEach((item) => {
        if (!item || typeof item !== "object") return;
        const sym = normSym(item.symbol || item.pair);
        if (!sym) return;
        const entry = normEntry(item);
        if (entry) mergeEntry(sym, entry);
      });
    } else if (typeof payload === "object") {
      if (payload.__timeframe) {
        const _t = normTf(payload.__timeframe);
        if (_t) state.timeframe = _t;
      }
      Object.keys(payload).forEach((k) => {
        const sym = normSym(k);
        if (!sym) return;
        const entry = normEntry(payload[k]);
        if (entry) mergeEntry(sym, entry);
      });
    }
    if (!silent) render();
  }

  const MS_NEWS_URL = "./data/parallel-context.json";
  const MS_NEWS_TTL_MS = 5 * 60 * 1000;
  const MS_BARS_FETCH_TTL_MS = 45 * 1000;
  const msState = {
    booted: false,
    newsFetchedAt: 0,
    newsInflight: false,
    pairBias: null,
    newsUpdatedAt: "",
    barsCache: {},
    barsFetchAt: {},
    barsInflight: {},
    smcCache: {},
  };

  function extractMsCandles(rawObj) {
    if (Array.isArray(rawObj)) return rawObj;
    if (!rawObj || typeof rawObj !== "object") return [];
    if (Array.isArray(rawObj.candles)) return rawObj.candles;
    if (Array.isArray(rawObj.bars)) return rawObj.bars;
    if (Array.isArray(rawObj.data)) return rawObj.data;
    if (rawObj.data && typeof rawObj.data === "object") {
      if (Array.isArray(rawObj.data.candles)) return rawObj.data.candles;
      if (Array.isArray(rawObj.data.bars)) return rawObj.data.bars;
      if (Array.isArray(rawObj.data.data)) return rawObj.data.data;
    }
    return [];
  }

  function msTf() {
    const raw = normTf(state.timeframe);
    if (!raw || raw === "AUTO") return "M15";
    return raw;
  }

  function msToNum(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function calcMsEma(closes, period) {
    if (!Array.isArray(closes) || closes.length < period) return null;
    const k = 2 / (period + 1);
    let ema = 0;
    for (let i = 0; i < period; i++) ema += closes[i];
    ema /= period;
    for (let i = period; i < closes.length; i++) {
      ema = closes[i] * k + ema * (1 - k);
    }
    return ema;
  }

  function calcMsAtr(bars, period) {
    if (!Array.isArray(bars) || bars.length < period + 1) return null;
    let sum = 0;
    const start = Math.max(1, bars.length - period);
    let cnt = 0;
    for (let i = start; i < bars.length; i++) {
      const h = bars[i].high;
      const l = bars[i].low;
      const pc = bars[i - 1].close;
      sum += Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
      cnt++;
    }
    return cnt > 0 ? sum / cnt : null;
  }

  function refreshParallelNewsCtx(force) {
    if (msState.newsInflight) return;
    if (!force && msState.newsFetchedAt && Date.now() - msState.newsFetchedAt < MS_NEWS_TTL_MS) return;
    if (typeof fetch !== "function") return;
    msState.newsInflight = true;
    const url = MS_NEWS_URL + "?t=" + Math.floor(Date.now() / 60000);
    fetch(url, { cache: "no-store" })
      .then((res) => (res && res.ok ? res.json() : null))
      .then((json) => {
        if (json && typeof json === "object") {
          msState.pairBias = json.pair_bias && typeof json.pair_bias === "object" ? json.pair_bias : null;
          msState.newsUpdatedAt = String(json.updated_at || "");
          msState.newsFetchedAt = Date.now();
          try { scheduleRender(); } catch (_) { render(); }
        }
      })
      .catch(() => {})
      .finally(() => {
        msState.newsInflight = false;
        if (!msState.newsFetchedAt) msState.newsFetchedAt = Date.now() - MS_NEWS_TTL_MS + 30000;
      });
  }

  function getMsBars(sym) {
    const tf = msTf();
    const key = sym + "__" + tf;
    let bars = [];
    let stale = false;
    const api = global.GFXC_PEPPERSTONE_CHART;
    if (api && typeof api.getLatestCandles === "function") {
      const cands = [sym, String(sym || "").replace(/\//g, "")];
      for (let i = 0; i < cands.length; i++) {
        const raw = api.getLatestCandles(cands[i], tf);
        const list = extractMsCandles(raw);
        if (list.length >= 20) {
          bars = list;
          const fa = raw && typeof raw === "object" ? Number(raw.fetchedAt || 0) : 0;
          if (fa > 0 && Date.now() - fa > 60000) stale = true;
          break;
        }
      }
    }
    const localHit = msState.barsCache[key];
    if (bars.length < 20 && localHit && Array.isArray(localHit.bars) && localHit.bars.length >= 20) {
      bars = localHit.bars;
      if (Date.now() - localHit.ts > 60000) stale = true;
    }
    if ((bars.length < 20 || stale) && !msState.barsInflight[key] && typeof global.gfxcFetchOhlcCandles === "function") {
      const lastTry = msState.barsFetchAt[key] || 0;
      if (Date.now() - lastTry >= MS_BARS_FETCH_TTL_MS && !document.hidden) {
        msState.barsInflight[key] = true;
        msState.barsFetchAt[key] = Date.now();
        Promise.resolve(global.gfxcFetchOhlcCandles(sym, tf, 100))
          .then((fetched) => {
            const list = extractMsCandles(fetched);
            if (list.length >= 20) {
              msState.barsCache[key] = { ts: Date.now(), bars: list };
              try { scheduleRender(); } catch (_) { render(); }
            }
          })
          .catch(() => {})
          .finally(() => {
            msState.barsInflight[key] = false;
          });
      }
    }
    return bars;
  }

  function evalSmcSnapshot(sym, bars) {
    const tf = msTf();
    const closedLen = bars.length > 21 ? bars.length - 1 : bars.length;
    const norm = [];
    for (let i = 0; i < closedLen; i++) {
      const b = bars[i];
      if (!b || typeof b !== "object") continue;
      const o = msToNum(b.open ?? b.o);
      const h = msToNum(b.high ?? b.h);
      const l = msToNum(b.low ?? b.l);
      const c = msToNum(b.close ?? b.c ?? b.bid ?? b.price);
      if (o === null || h === null || l === null || c === null) continue;
      norm.push({ time: i, open: o, high: h, low: l, close: c, rawTs: b.time ?? b.ts ?? i });
    }
    if (norm.length < 20) return null;
    const lastClosed = norm[norm.length - 1];
    const cacheKey = sym + "__" + tf;
    const sig = norm.length + "|" + lastClosed.rawTs + "|" + lastClosed.close;
    const cached = msState.smcCache[cacheKey];
    if (cached && cached.sig === sig) return cached;

    let res = null;
    if (global.GFXCChartLayers && typeof global.GFXCChartLayers.analyze === "function") {
      try {
        const pivotLen = norm.length >= 90 ? 5 : 4;
        res = global.GFXCChartLayers.analyze(
          norm.map((x) => ({ time: x.time, open: x.open, high: x.high, low: x.low, close: x.close })),
          {
            pivotLeft: pivotLen,
            pivotRight: pivotLen,
            maxEvents: 10,
            maxOb: 6,
            maxFvg: 4,
            maxSndEach: 2,
            maxRbs: 2,
            layers: { smc: true, fvg: true, snr: true, snd: true, rbs: true, sbr: false },
          }
        );
      } catch (_) {
        res = null;
      }
    }
    const closes = norm.map((x) => x.close);
    const ema9 = calcMsEma(closes, 9);
    const ema21 = calcMsEma(closes, 21);
    const atr = calcMsAtr(norm, 14) || Math.max(Math.abs(lastClosed.high - lastClosed.low), 1e-6);
    const boxLen = Math.min(12, norm.length - 2);
    const box = norm.slice(norm.length - 1 - boxLen, norm.length - 1);
    let boxHigh = -Infinity;
    let boxLow = Infinity;
    for (let i = 0; i < box.length; i++) {
      if (box[i].high > boxHigh) boxHigh = box[i].high;
      if (box[i].low < boxLow) boxLow = box[i].low;
    }
    const snap = { sig, res, ema9, ema21, atr, lastClosed, boxHigh, boxLow };
    msState.smcCache[cacheKey] = snap;
    return snap;
  }

  function ensureMeterLoops() {
    if (msState.booted) return;
    msState.booted = true;
    refreshParallelNewsCtx(true);
    setInterval(() => {
      if (!document.hidden) refreshParallelNewsCtx(false);
    }, MS_NEWS_TTL_MS);
    setInterval(() => {
      if (document.hidden) return;
      state.order.forEach((sym) => getMsBars(sym));
    }, 30000);
  }

  function computePairMeter(sym, d) {
    ensureMeterLoops();
    const sources = [];
    let delta = 0;

    // 1. News Bias dari pipeline Rust + Python (data/parallel-context.json, 0 token AI)
    let newsDelta = 0;
    const pb = msState.pairBias && msState.pairBias[sym];
    if (pb && typeof pb === "object") {
      const bullS = Math.max(0, msToNum(pb.bull_score) || 0);
      const bearS = Math.max(0, msToNum(pb.bear_score) || 0);
      const total = bullS + bearS;
      if (total > 0) {
        const norm = (bullS - bearS) / total;
        const conf = Math.min(1, total / 6);
        newsDelta = norm * conf * 10;
      }
      sources.push("News " + (pb.bias || "NEUTRAL"));
    }

    // 2. Chart Pepperstone + Indikator SMC (real-time, 0 token AI)
    const bars = getMsBars(sym);
    const snap = bars.length >= 20 ? evalSmcSnapshot(sym, bars) : null;
    const rawLast = bars.length ? bars[bars.length - 1] : null;
    const psLive = rawLast ? msToNum(rawLast.close ?? rawLast.c ?? rawLast.bid ?? rawLast.price) : null;
    const livePx = (d && num(d.price) != null && num(d.price) > 0)
      ? num(d.price)
      : (psLive != null && psLive > 0 ? psLive : (snap ? snap.lastClosed.close : null));

    let chartDelta = 0;
    if (snap && livePx !== null) {
      const res = snap.res;
      const atr = Math.max(snap.atr || 0, livePx * 0.0002, 1e-9);
      let smcScore = 0;

      if (res && res.ok) {
        // Trend struktur utama
        if (res.trend === "bull") smcScore += 10;
        else if (res.trend === "bear") smcScore -= 10;

        // 2 event BOS/CHoCH terakhir
        const evs = Array.isArray(res.events) ? res.events.slice(-2) : [];
        let evPts = 0;
        for (let i = 0; i < evs.length; i++) {
          const w = i === evs.length - 1 ? 6 : 3;
          const ed = String((evs[i] && evs[i].dir) || "").toLowerCase();
          if (ed.indexOf("bull") !== -1) evPts += w;
          else if (ed.indexOf("bear") !== -1) evPts -= w;
        }
        smcScore += Math.max(-8, Math.min(8, evPts));

        // Reaksi zona OB / FVG / Supply-Demand aktif dekat harga live
        let zonePts = 0;
        const obs = Array.isArray(res.orderBlocks) ? res.orderBlocks.slice(-4) : [];
        for (let i = obs.length - 1; i >= 0; i--) {
          const z = obs[i];
          const top = msToNum(z && z.top);
          const bot = msToNum(z && z.bottom);
          const zd = String((z && z.dir) || "").toLowerCase();
          if (top === null || bot === null) continue;
          if (zd.indexOf("bull") !== -1 && livePx >= bot && livePx - top <= atr * 2.5) { zonePts += 4; break; }
          if (zd.indexOf("bear") !== -1 && livePx <= top && bot - livePx <= atr * 2.5) { zonePts -= 4; break; }
        }
        const fvgs = Array.isArray(res.fvg) ? res.fvg.slice(-4) : [];
        for (let i = fvgs.length - 1; i >= 0; i--) {
          const z = fvgs[i];
          const top = msToNum(z && z.top);
          const bot = msToNum(z && z.bottom);
          const zd = String((z && z.dir) || "").toLowerCase();
          if (top === null || bot === null) continue;
          const mid = (top + bot) / 2;
          if (Math.abs(livePx - mid) <= atr * 2.5) {
            if (zd.indexOf("bull") !== -1) { zonePts += 4; break; }
            if (zd.indexOf("bear") !== -1) { zonePts -= 4; break; }
          }
        }
        smcScore += Math.max(-8, Math.min(8, zonePts));
      }

      // Momentum EMA9 vs EMA21
      let emaPts = 0;
      if (snap.ema9 !== null && snap.ema21 !== null) {
        if (livePx > snap.ema9 && snap.ema9 > snap.ema21) emaPts = 5;
        else if (livePx < snap.ema9 && snap.ema9 < snap.ema21) emaPts = -5;
        else if (livePx > snap.ema21) emaPts = 2;
        else if (livePx < snap.ema21) emaPts = -2;
      }

      // Dorongan live & breakout rentang 12 candle
      let momPts = 0;
      if (snap.ema9 !== null) {
        momPts += Math.max(-1, Math.min(1, (livePx - snap.ema9) / (atr * 2))) * 4;
      }
      if (isFinite(snap.boxHigh) && livePx > snap.boxHigh + atr * 0.08) momPts += 4;
      else if (isFinite(snap.boxLow) && livePx < snap.boxLow - atr * 0.08) momPts -= 4;

      chartDelta = Math.max(-32, Math.min(32, smcScore + emaPts + momPts));
      sources.push("Chart " + msTf() + " + SMC");
    }

    // 3. Kontribusi ringan persentase harian (atau fallback jika candle belum termuat)
    const chg = d && num(d.changePct) != null ? num(d.changePct) : 0;
    const chgDelta = snap
      ? Math.max(-2, Math.min(2, chg * 1.5))
      : Math.max(-10, Math.min(10, chg * 3));

    if (!snap && !pb && d && d.buyPct != null && Number.isFinite(Number(d.buyPct))) {
      const ext = Math.max(5, Math.min(95, Math.round(Number(d.buyPct))));
      return { bullPct: ext, bearPct: 100 - ext, tip: "Bull " + ext + "% / Bear " + (100 - ext) + "% • Feed" };
    }

    delta = newsDelta + chartDelta + chgDelta;
    const bullPct = Math.max(5, Math.min(95, Math.round(50 + delta)));
    const bearPct = 100 - bullPct;
    const srcTxt = sources.length ? sources.join(" + ") : "Harga Live";
    return {
      bullPct,
      bearPct,
      tip: "Bull " + bullPct + "% vs Bear " + bearPct + "% • " + srcTxt,
    };
  }

  function _patchMsNode(live, next) {
    if (!live || !next || live.nodeType !== next.nodeType) return false;
    if (live.nodeType === 3) {
      if (live.nodeValue !== next.nodeValue) live.nodeValue = next.nodeValue;
      return true;
    }
    if (live.nodeType !== 1) return true;
    if (live.tagName !== next.tagName) return false;
    if (live.tagName.toLowerCase() === "svg") {
      if (live.outerHTML !== next.outerHTML && live.parentNode) {
        live.parentNode.replaceChild(next.cloneNode(true), live);
      }
      return true;
    }
    const la = live.attributes;
    for (let i = la.length - 1; i >= 0; i--) {
      const name = la[i].name;
      if (next.hasAttribute(name)) continue;
      if (name === "data-gfxc-pm-fixed") continue;
      if (name === "class") {
        const keep = Array.prototype.filter.call(live.classList, (c) => c.indexOf("gfxc-pm-") === 0).join(" ");
        if (keep) {
          if (live.getAttribute("class") !== keep) live.setAttribute("class", keep);
        } else {
          live.removeAttribute("class");
        }
        continue;
      }
      live.removeAttribute(name);
    }
    const na = next.attributes;
    for (let i = 0; i < na.length; i++) {
      const name = na[i].name;
      let val = na[i].value;
      if (name === "class") {
        const extra = Array.prototype.filter.call(live.classList, (c) => c.indexOf("gfxc-pm-") === 0);
        if (extra.length) {
          const parts = val ? val.split(/\s+/) : [];
          for (let k = 0; k < extra.length; k++) {
            if (parts.indexOf(extra[k]) === -1) parts.push(extra[k]);
          }
          val = parts.join(" ");
        }
      }
      if (live.getAttribute(name) !== val) live.setAttribute(name, val);
    }
    if (live.childNodes.length !== next.childNodes.length) return false;
    for (let i = 0; i < live.childNodes.length; i++) {
      if (!_patchMsNode(live.childNodes[i], next.childNodes[i])) return false;
    }
    return true;
  }

  function _patchMsHtml(el, html) {
    if (!el.firstElementChild || !el.querySelector(".gfxc-ms-wrap")) {
      el.innerHTML = html;
      return;
    }
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    if (el.childNodes.length !== tmp.childNodes.length) {
      el.innerHTML = html;
      return;
    }
    for (let i = 0; i < el.childNodes.length; i++) {
      if (!_patchMsNode(el.childNodes[i], tmp.childNodes[i])) {
        el.innerHTML = html;
        return;
      }
    }
  }

  function render() {
    if (!state.el) return;
    const liveCount = state.order.filter((sym) => {
      const d = state.data[sym];
      return d && d.price != null && d.price > 0;
    }).length;
    const isLive = liveCount > 0;
    const pillCls = isLive ? "gfxc-ms-pill" : "gfxc-ms-pill gfxc-ms-pill--idle";
    const tfLbl = state.timeframe || "AUTO";
    const pillTxt = isLive ? "LIVE \u2022 " + tfLbl : "STANDBY \u2022 " + tfLbl;

    const tilesHtml = state.order.map((sym, idx) => {
      const d = state.data[sym] || {};
      const isActive = sym === state.active;
      const chg = fmtChange(d.changePct);
      const tone = d.changePct > 0 ? "up" : d.changePct < 0 ? "down" : "idle";

      const meter = computePairMeter(sym, d);
      const bullPct = meter.bullPct;
      const bearPct = meter.bearPct;
      const meterTip = meter.tip;

      return (
        '<button type="button" class="gfxc-ms-tile'
        + (isActive ? " is-active" : "") + '" '
        + 'data-ms-sym="' + esc(sym) + '" '
        + 'aria-pressed="' + (isActive ? "true" : "false") + '">'
        + '<div class="gfxc-ms-top">'
        + '<span class="gfxc-ms-sym notranslate" translate="no">' + esc(sym) + "</span>"
        + '<span class="gfxc-ms-chg ' + chg.cls + '">' + esc(chg.txt) + "</span>"
        + "</div>"
        + '<div class="gfxc-ms-price notranslate" translate="no">' + esc(fmtPrice(sym, d.price)) + "</div>"
        + buildSparkSvg(sym, idx, d.sparkline, tone, isActive)
        + '<div class="gfxc-ms-sent gfxc-ms-sent--split" title="' + esc(meterTip) + '">'
          + '<span class="gfxc-ms-side gfxc-ms-side--bull" style="flex:' + bullPct + ' 1 0%">'
            + '<span class="gfxc-ms-line gfxc-ms-line--bull"></span>'
            + '<span class="gfxc-ms-num gfxc-ms-num--bull">' + bullPct + '</span>'
          + '</span>'
          + '<span class="gfxc-ms-side gfxc-ms-side--bear" style="flex:' + bearPct + ' 1 0%">'
            + '<span class="gfxc-ms-num gfxc-ms-num--bear">' + bearPct + '</span>'
            + '<span class="gfxc-ms-line gfxc-ms-line--bear"></span>'
          + '</span>'
        + '</div>'
        + "</button>"
      );
    }).join("");

    const _nextMsHtml =
      '<div class="gfxc-ms-wrap" aria-label="Pergerakan Market">'
      + '<div class="gfxc-ms-head">'
      + '<h3 class="gfxc-ms-title">Pergerakan Market</h3>'
      + '<span class="' + pillCls + '"><span class="gfxc-ms-dot"></span>'
      + esc(pillTxt) + "</span></div>"
      + '<div class="gfxc-ms-grid">' + tilesHtml + "</div>"
      + "</div>";
    _patchMsHtml(state.el, _nextMsHtml);
  }

  function selectPair(rawSym, emitEvent) {
    const sym = normSym(rawSym);
    if (!sym) return;
    state.active = sym;
    try {
      global.localStorage.setItem(STORE_ACTIVE, sym);
      if (emitEvent) global.localStorage.setItem("genz_active_pair", sym);
    } catch (_) {}
    render();
    if (emitEvent) {
      if (typeof state.onSelect === "function") {
        try {
          state.onSelect(sym);
        } catch (_) {}
      }
      global.dispatchEvent(new CustomEvent("gfxc:pair-select", {
        detail: { symbol: sym, source: "market-summary" },
      }));
    }
  }

  const MS_RENDER_INTERVAL_MS = 1500;
  let msLastRender = 0;
  let msRenderTimer = null;
  function scheduleRender() {
    const now = Date.now();
    const wait = MS_RENDER_INTERVAL_MS - (now - msLastRender);
    if (wait <= 0) {
      if (msRenderTimer) {
        clearTimeout(msRenderTimer);
        msRenderTimer = null;
      }
      msLastRender = now;
      render();
    } else if (!msRenderTimer) {
      msRenderTimer = setTimeout(() => {
        msRenderTimer = null;
        msLastRender = Date.now();
        render();
      }, wait);
    }
  }

  function bindEvents() {
    if (state.bound) return;
    state.bound = true;

    state.el.addEventListener("click", (ev) => {
      const btn = ev.target.closest("[data-ms-sym]");
      if (!btn) return;
      selectPair(btn.getAttribute("data-ms-sym"), true);
    });

    global.addEventListener("gfxc:timeframe-select", (ev) => {
      if (!ev || !ev.detail) return;
      const t = normTf(ev.detail.timeframe || ev.detail.tf);
      if (t && t !== state.timeframe) {
        state.timeframe = t;
        render();
      }
    });

    global.addEventListener("gfxc:market-summary", (ev) => {
      if (!ev || !ev.detail) return;
      ingestPayload(ev.detail, true);
      scheduleRender();
    });

    global.addEventListener("gfxc:pair-select", (ev) => {
      if (!ev || !ev.detail || ev.detail.source === "market-summary") return;
      selectPair(ev.detail.symbol || ev.detail.pair, false);
    });
  }

  global.gfxcSetMarketSummaryTimeframe = function (tf) {
    const t = normTf(tf);
    if (!t) return;
    state.timeframe = t;
    render();
  };

  global.gfxcUpdateMarketSummary = function (payload) {
    ingestPayload(payload, true);
    scheduleRender();
  };

  global.gfxcGetMarketMeter = function (sym) { return computePairMeter(normSym(sym), state.data[normSym(sym)] || {}); };

  global.gfxcMountMarketSummary = function (opts) {
    const o = opts || {};
    state.el = o.el || document.querySelector("[data-gfxc-market-summary]");
    if (!state.el) return false;
    if (typeof o.onSelect === "function") state.onSelect = o.onSelect;
    if (Array.isArray(o.pairs) && o.pairs.length) {
      state.order = o.pairs.map(normSym).filter(Boolean).slice(0, 3);
    }
    try {
      const saved = normSym(global.localStorage.getItem("genz_active_pair") || global.localStorage.getItem(STORE_ACTIVE));
      if (saved && state.order.indexOf(saved) >= 0) state.active = saved;
    } catch (_) {}
    try {
      const cc = global.GFXCChartContainers;
      const st = cc && typeof cc.getState === "function" ? cc.getState() : null;
      const t0 = normTf(
        global.__GFXC_ACTIVE_TF__
        || (st && st.activeTimeframe)
        || global.localStorage.getItem("gfxc_active_tf")
      );
      if (t0) state.timeframe = t0;
    } catch (_) {}
    if (global.__GFXC_MARKET_SUMMARY__) {
      ingestPayload(global.__GFXC_MARKET_SUMMARY__, true);
    }
    render();
    bindEvents();
    return true;
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      global.gfxcMountMarketSummary();
    });
  } else {
    global.gfxcMountMarketSummary();
  }
})(window);
