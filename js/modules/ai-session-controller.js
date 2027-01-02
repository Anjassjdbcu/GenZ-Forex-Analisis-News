/* GenZ Forex — Saklar Sesi AI 1-Siklus M15 (Auto-OFF setelah 15 menit)
 * Default OFF. Indikator chart tetap murni JS.
 * Saat ON: ambil rangkuman Menu News + indikator chart M15 lokal ->
 * panggil window.runUnifiedAnalysis(sym, "M15", ctx) berurutan (server tarik cTrader).
 * Setelah 15 menit: otomatis OFF sendiri & reset sinyal ke WAIT.
 */
(function (global) {
  "use strict";

  const STORE_SESSION = "gfxc_ai_session_v1";
  const STORE_SIG = "gfxc_quick_signals_v1";
  const STORE_RR = "gfxc_rr_ratio_v1";
  const DURATION_MS = 15 * 60 * 1000;
  const PAIRS = ["XAU/USD", "EUR/USD", "BTC/USD"];
  const DECIMALS = { "XAU/USD": 2, "EUR/USD": 4, "BTC/USD": 2 };
  const PIP_SIZE = { "XAU/USD": 0.1, "EUR/USD": 0.0001, "GBP/USD": 0.0001, "USD/JPY": 0.01, "XAG/USD": 0.01, "BTC/USD": 1 };

  function calcPips(sym, a, b) {
    const nA = toNum(a);
    const nB = toNum(b);
    const s = String(sym || "").toUpperCase();
    const ps = PIP_SIZE[s] || (s.includes("JPY") ? 0.01 : s.includes("BTC") ? 1 : s.includes("XAU") ? 0.1 : 0.0001);
    if (nA === null || nB === null || nA <= 0 || nB <= 0 || !ps) return null;
    const dist = Math.abs(nA - nB) / ps;
    return Number.isFinite(dist) && dist > 0 ? Math.round(dist) : null;
  }

  function parseAccuracyVal(val) {
    const n = toNum(val);
    if (n === null || n <= 0) return null;
    const pct = n <= 1 ? n * 100 : n;
    if (!Number.isFinite(pct) || pct <= 0) return null;
    return Math.max(35, Math.min(95, Math.round(pct)));
  }

  function calcAccuracyFromScore(score, opts) {
    const o = opts || {};
    const abs = Math.abs(Number(score) || 0);
    if (abs < 2) return null;
    let pct = 40 + abs * 6;
    if (o.newsAligned) pct += 3;
    if (o.newsConflict) pct -= 5;
    if (o.isBreakout) pct += 2;
    return Math.max(45, Math.min(89, Math.round(pct)));
  }

  function estimateAccuracyFromNote(note) {
    const txt = String(note || "").toLowerCase();
    if (!txt) return null;
    let hits = 0;
    if (/breakout|breakdown|menembus/.test(txt)) hits += 2;
    if (/tren\s*m15\s*(bullish|bearish|naik|turun)|struktur\s*m15\s*(bullish|bearish|naik|turun)/.test(txt)) hits += 2;
    if (/konfirmasi\s*(bos|choch|mss|smc|bull|bear)/.test(txt)) hits += 1;
    if (/momentum\s*dorong/.test(txt)) hits += 1;
    if (/\bob\b|order\s*block/.test(txt)) hits += 1;
    if (/\bfvg\b|fair\s*value/.test(txt)) hits += 1;
    if (/demand|supply/.test(txt)) hits += 1;
    if (/\brbs\b|\bsbr\b|support|resistance/.test(txt)) hits += 1;
    if (/didukung\s*sentimen\s*berita/.test(txt)) hits += 1;
    const conflict = /berita\s*berlawanan|dibanding\s*sentimen\s*berita/.test(txt);
    if (hits < 2) return null;
    return calcAccuracyFromScore(hits, { newsConflict: conflict });
  }

  function hydrateMissingSignalMetrics() {
    let changed = false;
    PAIRS.forEach((sym) => {
      const v = state.verdicts && state.verdicts[sym];
      if (!v || !v.isLive || (v.direction !== "BUY" && v.direction !== "SELL")) return;
      if (v.entry != null && v.tp != null && (v.tpPips == null || v.tpPips <= 0)) {
        const tpP = calcPips(sym, v.entry, v.tp);
        if (tpP !== null) { v.tpPips = tpP; changed = true; }
      }
      if (v.entry != null && v.sl != null && (v.slPips == null || v.slPips <= 0)) {
        const slP = calcPips(sym, v.entry, v.sl);
        if (slP !== null) { v.slPips = slP; changed = true; }
      }
      if (v.accuracy == null || v.accuracy <= 0) {
        const est = estimateAccuracyFromNote(state.notes[sym] || v.note || "");
        if (est !== null) { v.accuracy = est; changed = true; }
      }
    });
    if (changed && (state.active || state.status === "expired")) {
      saveSession();
    }
    return changed;
  }

  function mergeStoredSignalsWithVerdicts() {
    let base = [];
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_SIG) || "null");
      if (Array.isArray(saved)) base = saved.slice();
    } catch (_) {}
    const bySym = new Map();
    base.forEach((x) => {
      if (x && typeof x === "object" && x.symbol) bySym.set(String(x.symbol).toUpperCase(), Object.assign({}, x));
    });
    let touched = false;
    PAIRS.forEach((sym) => {
      const v = state.verdicts && state.verdicts[sym];
      if (!v || !v.isLive) return;
      const prev = bySym.get(sym) || {};
      const merged = Object.assign({}, prev, v, {
        note: state.notes[sym] || v.note || prev.note || "",
      });
      if (merged.entry != null && merged.tp != null && (merged.tpPips == null || merged.tpPips <= 0)) {
        merged.tpPips = calcPips(sym, merged.entry, merged.tp);
      }
      if (merged.entry != null && merged.sl != null && (merged.slPips == null || merged.slPips <= 0)) {
        merged.slPips = calcPips(sym, merged.entry, merged.sl);
      }
      if (merged.accuracy == null || merged.accuracy <= 0) {
        const est = estimateAccuracyFromNote(merged.note);
        if (est !== null) merged.accuracy = est;
      }
      bySym.set(sym, merged);
      touched = true;
    });
    if (!touched) return;
    const outList = [];
    base.forEach((x) => {
      const key = x && x.symbol ? String(x.symbol).toUpperCase() : "";
      if (key && bySym.has(key)) {
        outList.push(bySym.get(key));
        bySym.delete(key);
      }
    });
    bySym.forEach((val) => outList.push(val));
    pushSignalsToDesk(outList.slice(0, 4));
  }
  const TIMEFRAME = "M15";

  let tickTimer = null;
  let abortRun = false;
  let runToken = 0;
  let barEl = null;
  let ui = null;

  const state = {
    active: false,
    scanning: false,
    reconciling: false,
    startedAt: 0,
    expiresAt: 0,
    status: "idle", // idle | scanning | active | expired | stopped | error
    message: "AI nonaktif. Tekan ON untuk 1 sesi sinyal M15.",
    notes: {},
    verdicts: {},
    progress: "",
    selectedPair: "XAU/USD",
    selectedRr: 1,
  };

  function toNum(v) {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function formatCountdown(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const mm = String(Math.floor(total / 60)).padStart(2, "0");
    const ss = String(total % 60).padStart(2, "0");
    return mm + ":" + ss;
  }

  function hasLoginToken() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || "";
        if (!/^sb-.*-auth-token$/i.test(k)) continue;
        const parsed = JSON.parse(localStorage.getItem(k) || "null");
        const tok = parsed && (parsed.access_token || (parsed.currentSession && parsed.currentSession.access_token));
        if (tok) return true;
      }
    } catch (_) {}
    return false;
  }

  function loadSession() {
    try {
      const savedRr = Number(localStorage.getItem(STORE_RR));
      if (Number.isInteger(savedRr) && savedRr >= 1 && savedRr <= 5) state.selectedRr = savedRr;
      const raw = JSON.parse(localStorage.getItem(STORE_SESSION) || "null");
      if (!raw || typeof raw !== "object") return;
      state.active = Boolean(raw.active);
      state.startedAt = Number(raw.startedAt) || 0;
      state.expiresAt = Number(raw.expiresAt) || 0;
      state.status = String(raw.status || "idle");
      state.message = String(raw.message || state.message);
      state.notes = raw.notes && typeof raw.notes === "object" ? raw.notes : {};
      state.verdicts = raw.verdicts && typeof raw.verdicts === "object" ? raw.verdicts : {};

      hydrateMissingSignalMetrics();
      if (state.active) {
        if (Date.now() >= state.expiresAt) {
          expireSession(true);
          mergeStoredSignalsWithVerdicts();
        } else {
          startTicker();
          rehydrateSignalsFromState();
        }
      } else if (state.status === "expired") {
        mergeStoredSignalsWithVerdicts();
      }
    } catch (_) {}
  }

  function saveSession() {
    try {
      localStorage.setItem(STORE_SESSION, JSON.stringify({
        active: state.active,
        startedAt: state.startedAt,
        expiresAt: state.expiresAt,
        status: state.status,
        message: state.message,
        notes: state.notes,
        verdicts: state.verdicts,
      }));
    } catch (_) {}
  }

  function stripHtml(txt) {
    return String(txt || "")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }


  async function fetchParallelBridge() {
    try {
      const res = await fetch("data/parallel-context.json?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    }
  }

  function formatParallelNews(bridge) {
    if (!bridge || !bridge.news || !Array.isArray(bridge.news.slides) || !bridge.news.slides.length) {
      return "";
    }
    const lines = bridge.news.slides.slice(0, 5).map(
      (x) => "Slide " + x.slide + ": " + x.title + (x.impact ? " [" + x.impact + "]" : "")
    );
    return "[PIPELINE PARALEL RUST+PYTHON — NEWS SLIDE 1-5]\n"
      + "Bias News: " + (bridge.news.bias || "NEUTRAL")
      + " | Aligned: " + (bridge.aligned ? "YA" : "TIDAK") + "\n- "
      + lines.join("\n- ");
  }

  function collectNewsSummary() {
    const items = [];
    const seen = new Set();
    const pushItem = (txt) => {
      const clean = stripHtml(txt);
      if (!clean || clean.length < 18) return;
      const key = clean.toLowerCase().slice(0, 64);
      if (seen.has(key)) return;
      seen.add(key);
      items.push(clean.slice(0, 220));
    };

    // 1. Cek global news store jika ada
    const globals = [
      global.__GFXC_NEWS__,
      global.GFXC_NEWS_ITEMS,
      global.GFXCNewsItems,
      global.newsItems,
    ];
    for (const src of globals) {
      if (Array.isArray(src)) {
        src.slice(0, 10).forEach((x) => {
          if (!x) return;
          pushItem((x.title || x.headline || "") + (x.summary || x.description ? " — " + (x.summary || x.description) : ""));
        });
      }
    }

    // 2. Baca langsung dari DOM Menu News (#view-news)
    try {
      const root = document.getElementById("view-news");
      if (root) {
        const nodes = root.querySelectorAll("article, [data-news-item], .news-card, .gf-news-card, .gfxc-news-card, h3, h4");
        for (let i = 0; i < nodes.length && items.length < 8; i++) {
          const el = nodes[i];
          const t = el.textContent || "";
          if (t.length >= 20 && t.length <= 420) pushItem(t);
        }
      }
    } catch (_) {}

    // 3. Fallback localStorage cache berita
    if (items.length < 3) {
      try {
        for (let i = 0; i < localStorage.length && items.length < 8; i++) {
          const k = localStorage.key(i) || "";
          if (!/news|feed|rss|macro/i.test(k)) continue;
          if (/gfxc_ai_session|gfxc_quick_signals|gfxc_risk_calc/i.test(k)) continue;
          const val = JSON.parse(localStorage.getItem(k) || "null");
          const arr = Array.isArray(val) ? val : (val && Array.isArray(val.items) ? val.items : (val && Array.isArray(val.articles) ? val.articles : null));
          if (!arr) continue;
          arr.slice(0, 8).forEach((x) => {
            if (x && typeof x === "object") {
              pushItem((x.title || x.headline || "") + (x.impact ? " [" + x.impact + "]" : ""));
            }
          });
        }
      } catch (_) {}
    }

    if (!items.length) {
      return "[RANGKUMAN BERITA MENU NEWS]\n(Belum ada berita termuat di Menu News saat tombol ON ditekan; gunakan konteks pasar & data cTrader server.)";
    }
    return ("[RANGKUMAN BERITA MENU NEWS]\n- " + items.slice(0, 7).join("\n- ")).slice(0, 1650);
  }

  const CT_SNAP_TTL_MS = 15000;
  const _ctSnapCache = new Map();

  function getSbAuthToken() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || "";
        if (!/^sb-.*-auth-token$/i.test(k)) continue;
        const parsed = JSON.parse(localStorage.getItem(k) || "null");
        const tok = parsed && (parsed.access_token || (parsed.currentSession && parsed.currentSession.access_token));
        if (tok) return String(tok);
      }
    } catch (_) {}
    return "";
  }

  function getSbConfig() {
    const cfg = global.APP_CONFIG && global.APP_CONFIG.supabase;
    if (!cfg || !cfg.url || !cfg.anonKey) return null;
    return { url: String(cfg.url).replace(/\/+$/, ""), anonKey: String(cfg.anonKey) };
  }

  async function fetchCtraderSnapshot(sym) {
    const key = String(sym || "").trim().toUpperCase() + "__" + TIMEFRAME;
    const hit = _ctSnapCache.get(key);
    if (hit && Date.now() - hit.ts < hit.ttl) return hit.snap;
    const cfg = getSbConfig();
    const tok = getSbAuthToken();
    if (!cfg || !tok) return null;
    const url = cfg.url + "/functions/v1/ctrader-snapshot";
    const ctrl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (_) {} }, 3500) : null;
    try {
      const req = fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: cfg.anonKey,
          Authorization: "Bearer " + tok,
        },
        body: JSON.stringify({ symbol: sym, timeframe: TIMEFRAME }),
        signal: ctrl ? ctrl.signal : undefined,
      });
      const res = await Promise.race([
        req,
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 3600)),
      ]);
      if (timer) clearTimeout(timer);
      if (!res || !res.ok) {
        const denyTtl = res && (res.status === 400 || res.status === 403) ? 60000 : 12000;
        _ctSnapCache.set(key, { ts: Date.now(), ttl: denyTtl, snap: null });
        return null;
      }
      const json = await res.json().catch(() => null);
      const snap = json && json.ok && json.snapshot ? json.snapshot : null;
      _ctSnapCache.set(key, { ts: Date.now(), ttl: CT_SNAP_TTL_MS, snap });
      return snap;
    } catch (_) {
      if (timer) clearTimeout(timer);
      _ctSnapCache.set(key, { ts: Date.now(), ttl: 10000, snap: null });
      return null;
    }
  }

  function fmtSnapZone(z) {
    if (z === null || z === undefined) return "";
    if (typeof z === "number") return Number.isFinite(z) ? String(z) : "";
    if (typeof z === "string") return z;
    if (typeof z !== "object") return "";
    const lo = toNum(z.bottom ?? z.low ?? z.min);
    const hi = toNum(z.top ?? z.high ?? z.max);
    const px = toNum(z.price ?? z.level ?? z.value);
    const dir = String(z.dir || z.direction || z.type || z.pattern || "").trim();
    if (lo !== null && hi !== null) return (dir ? dir + " " : "") + lo + "-" + hi;
    if (px !== null) return (dir ? dir + " " : "") + px;
    return dir;
  }

  function fmtSnapList(v) {
    if (Array.isArray(v)) return v.slice(-2).map(fmtSnapZone).filter(Boolean).join(", ");
    return fmtSnapZone(v);
  }

  function extractCandles(rawObj) {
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

  async function getPepperstoneBars(sym) {
    let bars = [];
    let stale = false;
    const api = global.GFXC_PEPPERSTONE_CHART;
    if (api && typeof api.getLatestCandles === "function") {
      const cands = [sym, String(sym || "").replace(/\//g, "")];
      for (let i = 0; i < cands.length; i++) {
        const raw = api.getLatestCandles(cands[i], TIMEFRAME);
        const list = extractCandles(raw);
        if (list.length >= 20) {
          bars = list;
          const fa = raw && typeof raw === "object" ? Number(raw.fetchedAt || 0) : 0;
          if (fa > 0 && Date.now() - fa > 25000) stale = true;
          break;
        }
      }
    }
    if ((bars.length < 20 || stale) && typeof global.gfxcFetchOhlcCandles === "function") {
      try {
        const fetched = await global.gfxcFetchOhlcCandles(sym, TIMEFRAME, 120);
        const list = extractCandles(fetched);
        if (list.length >= 20) bars = list;
      } catch (_) {}
    }
    return bars;
  }

  function resolveLiveQuote(bars, ctSnap, lastClosed) {
    const lastRaw = Array.isArray(bars) && bars.length ? bars[bars.length - 1] : null;
    const psOpen = lastRaw ? toNum(lastRaw.open ?? lastRaw.o) : null;
    const psHigh = lastRaw ? toNum(lastRaw.high ?? lastRaw.h) : null;
    const psLow = lastRaw ? toNum(lastRaw.low ?? lastRaw.l) : null;
    const psClose = lastRaw ? toNum(lastRaw.close ?? lastRaw.c ?? lastRaw.bid ?? lastRaw.price) : null;
    const refPx = psClose ?? (lastClosed ? lastClosed.close : null);
    const ctPx = ctSnap ? toNum(ctSnap.price) : null;
    const ctFresh = Boolean(ctSnap && ctPx !== null && ctPx > 0 && ctSnap.fresh !== false);
    const ctAligned = Boolean(ctFresh && refPx !== null && refPx > 0 && Math.abs(ctPx - refPx) / refPx <= 0.015);
    const price = ctAligned ? ctPx : refPx;
    const source = ctAligned && psClose !== null
      ? "Pepperstone + cTrader LIVE"
      : (ctFresh && !ctAligned && psClose !== null
        ? "Pepperstone LIVE (selisih cTrader)"
        : (psClose !== null ? "Pepperstone LIVE" : (ctFresh ? "cTrader LIVE" : "CLOSED")));
    return {
      price: price !== null && price > 0 ? price : (lastClosed ? lastClosed.close : 0),
      open: psOpen !== null ? psOpen : (lastClosed ? lastClosed.close : 0),
      high: psHigh !== null ? Math.max(psHigh, price || 0) : (price || 0),
      low: psLow !== null ? Math.min(psLow, price || psLow) : (price || 0),
      psClose,
      ctPx: ctFresh ? ctPx : null,
      ctAligned,
      ctSpread: ctSnap ? toNum(ctSnap.spread_pips) : null,
      ctAge: ctSnap ? toNum(ctSnap.age_sec) : null,
      ctFresh,
      source,
    };
  }

  function filterReasonsByDir(list, dir) {
    if (!Array.isArray(list) || !list.length) return list;
    const d = String(dir || "").toUpperCase();
    if (d !== "BUY" && d !== "SELL") return list;
    const oppRe = d === "SELL"
      ? /(bullish|dorong naik|dukungan bullish|reaksi bullish|breakout live di atas)/i
      : /(bearish|dorong turun|tekanan bearish|reaksi bearish|breakdown live di bawah)/i;
    const kept = list.filter((x) => !oppRe.test(String(x || "")));
    return kept.length ? kept : list;
  }

  async function collectIndicatorContext(sym, ctSnap) {
    try {
      const bars = await getPepperstoneBars(sym);
      const liveCt = ctSnap !== undefined ? ctSnap : await fetchCtraderSnapshot(sym);
      const dec = DECIMALS[sym] || 2;
      const fmt = (v) => (v !== null && v !== undefined && Number.isFinite(Number(v)) ? Number(v).toFixed(dec) : "-");
      const lines = [];

      if (bars.length >= 20 && global.GFXCChartLayers && typeof global.GFXCChartLayers.analyze === "function") {
        const closedLen = bars.length > 21 ? bars.length - 1 : bars.length;
        const norm = [];
        for (let i = 0; i < closedLen; i++) {
          const b = bars[i];
          if (!b || typeof b !== "object") continue;
          const o = toNum(b.open ?? b.o);
          const h = toNum(b.high ?? b.h);
          const l = toNum(b.low ?? b.l);
          const c = toNum(b.close ?? b.c ?? b.bid ?? b.price);
          if (o === null || h === null || l === null || c === null) continue;
          norm.push({ time: i, open: o, high: h, low: l, close: c });
        }
        if (norm.length >= 20) {
          const pivotLen = norm.length >= 90 ? 5 : 4;
          const res = global.GFXCChartLayers.analyze(norm, {
            pivotLeft: pivotLen,
            pivotRight: pivotLen,
            maxEvents: 10,
            maxOb: 6,
            maxFvg: 4,
            maxSndEach: 2,
            maxRbs: 2,
            layers: { smc: true, fvg: true, snr: true, snd: true, rbs: true, sbr: false },
          });
          if (res && res.ok) {
            const last = norm[norm.length - 1];
            const lq = resolveLiveQuote(bars, liveCt, last);
            const evs = (res.events || []).slice(-4).map((e) => e.type + " " + e.dir + "@" + fmt(e.price)).join(", ") || "-";
            const obs = (res.orderBlocks || []).slice(-3).map((z) => z.dir + " OB " + fmt(z.bottom) + "-" + fmt(z.top)).join(", ") || "-";
            const fvgs = (res.fvg || []).slice(-3).map((z) => z.dir + " FVG " + fmt(z.bottom) + "-" + fmt(z.top)).join(", ") || "-";
            const dem = res.snd && res.snd.demand && res.snd.demand[0]
              ? res.snd.demand[0].pattern + " " + fmt(res.snd.demand[0].bottom) + "-" + fmt(res.snd.demand[0].top) : "-";
            const sup = res.snd && res.snd.supply && res.snd.supply[0]
              ? res.snd.supply[0].pattern + " " + fmt(res.snd.supply[0].bottom) + "-" + fmt(res.snd.supply[0].top) : "-";
            const rbs = res.rbs && res.rbs[0] ? fmt(res.rbs[0].price) + " (" + res.rbs[0].source + ")" : "-";
            const snr = res.snr || {};
            const boxLen = Math.min(12, norm.length - 2);
            const box = norm.slice(norm.length - 1 - boxLen, norm.length - 1);
            let bHi = -Infinity, bLo = Infinity;
            for (let i = 0; i < box.length; i++) {
              if (box[i].high > bHi) bHi = box[i].high;
              if (box[i].low < bLo) bLo = box[i].low;
            }
            let brk = "dalam rentang";
            if (isFinite(bHi) && lq.price > bHi) brk = "SUDAH TEMBUS ATAS rentang lama " + fmt(bHi);
            else if (isFinite(bLo) && lq.price < bLo) brk = "SUDAH TEMBUS BAWAH rentang lama " + fmt(bLo);

            lines.push("[MENU CHART PEPPERSTONE M15 - SYNC LIVE]");
            lines.push("Pair: " + sym + " | Harga Live: " + fmt(lq.price) + " (" + lq.source + ") | Close M15 Terakhir: " + fmt(last.close) + " | Trend: " + res.trend);
            lines.push("Candle Aktif M15: O=" + fmt(lq.open) + " H=" + fmt(lq.high) + " L=" + fmt(lq.low) + " C=" + fmt(lq.psClose ?? last.close));
            lines.push("Rentang 12 Candle Sebelum: " + fmt(bLo) + "-" + fmt(bHi) + " | Status Live: " + brk);
            lines.push("SNR: S1=" + fmt(snr.support1) + " | S2=" + fmt(snr.support2) + " | R1=" + fmt(snr.resistance1) + " | R2=" + fmt(snr.resistance2));
            lines.push("Struktur: " + evs);
            lines.push("OB Aktif: " + obs);
            lines.push("FVG Aktif: " + fvgs);
            lines.push("SND: Demand=" + dem + " | Supply=" + sup);
            lines.push("RBS: " + rbs);
          }
        }
      }

      if (liveCt) {
        const ind = liveCt.indicators || {};
        const csum = liveCt.candles_summary || {};
        const csSnr = ind.snr || {};
        const csSnd = ind.snd || {};
        lines.push("[CTRADER SNAPSHOT M15]");
        lines.push(
          "Price=" + fmt(liveCt.price) +
          " Bid=" + fmt(liveCt.bid) +
          " Ask=" + fmt(liveCt.ask) +
          " SpreadPips=" + (liveCt.spread_pips ?? "-") +
          " Age=" + (liveCt.age_sec ?? "-") + "s" +
          " Fresh=" + (liveCt.fresh !== false ? "YA" : "STALE")
        );
        if (ind.structure_trend || ind.ema20 !== undefined || ind.atr14 !== undefined) {
          lines.push(
            "Trend=" + (ind.structure_trend || "-") +
            " EMA20=" + fmt(ind.ema20) +
            " EMA50=" + fmt(ind.ema50) +
            " ATR14=" + fmt(ind.atr14) +
            (csum.change_pct_12 !== undefined ? " Chg12=" + csum.change_pct_12 + "%" : "")
          );
          lines.push(
            "SNR: S=" + (fmtSnapList(csSnr.support) || "-") +
            " R=" + (fmtSnapList(csSnr.resistance) || "-") +
            " | BOS=" + (fmtSnapList(ind.bos) || "-") +
            " CHoCH=" + (fmtSnapList(ind.choch) || "-")
          );
          lines.push(
            "OB=" + (fmtSnapList(ind.ob) || "-") +
            " | FVG=" + (fmtSnapList(ind.fvg) || "-") +
            " | Dem=" + (fmtSnapList(csSnd.demand) || "-") +
            " Sup=" + (fmtSnapList(csSnd.supply) || "-")
          );
        }
      } else {
        lines.push("[CTRADER SNAPSHOT M15] Tidak tersedia untuk sesi/tier ini; gunakan Menu Chart Pepperstone LIVE.");
      }

      if (!lines.length) {
        return "[INDIKATOR CHART M15]\nData candle M15 lokal belum cukup; rujuk snapshot cTrader bila ada.";
      }
      lines.push("Aturan Sinyal & Reason: Tahan 15 menit pada M15, rasio RR 1:" + (state.selectedRr || 1) + ". Rujuk Harga Live terbaru & level yang sesuai arah; jangan tulis rentang lama belum ditembus jika Harga Live sudah melewatinya, dan jangan campur alasan berlawanan arah.");
      return lines.join("\n").slice(0, 2300);
    } catch (_) {
      return "[INDIKATOR CHART M15]\nGagal baca indikator lokal; gunakan data cTrader.";
    }
  }

  async function detectHolidayClose(sym) {
    // Crypto tetap buka 24/7 saat hari libur bank/Tahun Baru
    if (/^BTC\//i.test(String(sym || ""))) return null;

    const now = new Date();
    const day = now.getDay(); // 0=Minggu, 6=Sabtu
    if (day === 0 || day === 6) {
      return "Market tutup akhir pekan";
    }
    const mm = now.getMonth() + 1;
    const dd = now.getDate();

    // 1. Cek tanggal libur global tetap (Tahun Baru & Natal)
    if (mm === 1 && dd === 1) {
      return "Tutup mendadak karna tahun baru";
    }
    if (mm === 12 && dd === 25) {
      return "Tutup mendadak karna Natal";
    }

    // 2. Cek event libur/tutup mendadak dari data/latest_calendar.json
    try {
      const res = await fetch("data/latest_calendar.json?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) return null;
      const cal = await res.json();
      const arr = Array.isArray(cal) ? cal : (cal.events || cal.items || cal.data || []);
      const todayIso = now.toISOString().slice(0, 10);
      const hit = arr.find((ev) => {
        if (!ev || typeof ev !== "object") return false;
        const dStr = String(ev.date || ev.time || ev.datetime || "");
        if (dStr && !dStr.includes(todayIso)) return false;
        const txt = String(ev.title || ev.event || ev.name || ev.description || "").toLowerCase();
        return /new year|tahun baru|bank holiday|market closed|holiday|libur|christmas|natal|good friday/.test(txt);
      });
      if (hit) {
        const title = String(hit.title || hit.event || hit.name || "Event Kalender").trim();
        if (/new year|tahun baru/i.test(title)) return "Tutup mendadak karna tahun baru";
        return "Tutup mendadak karna " + title.slice(0, 42);
      }
    } catch (_) {}

    return null;
  }

  function calcAtrLocal(candles, len) {
    const start = Math.max(1, candles.length - len);
    let sum = 0;
    let cnt = 0;
    for (let i = start; i < candles.length; i++) {
      const c = candles[i];
      const p = candles[i - 1];
      const tr = Math.max(c.high - c.low, Math.abs(c.high - p.close), Math.abs(c.low - p.close));
      if (Number.isFinite(tr)) {
        sum += tr;
        cnt += 1;
      }
    }
    return cnt > 0 ? sum / cnt : 0;
  }

  function withTimeout(promise, ms) {
    return new Promise((resolve) => {
      let done = false;
      const timer = setTimeout(() => {
        if (!done) {
          done = true;
          resolve({ ok: false, timeout: true, error: "Batas waktu AI habis" });
        }
      }, ms);
      Promise.resolve(promise).then(
        (val) => {
          if (!done) {
            done = true;
            clearTimeout(timer);
            resolve(val);
          }
        },
        (err) => {
          if (!done) {
            done = true;
            clearTimeout(timer);
            resolve({ ok: false, error: (err && err.message) || "Koneksi AI gagal" });
          }
        }
      );
    });
  }

  async function buildStructuralFallback(sym, bridge, ctSnap) {
    try {
      let bars = [];
      bars = await getPepperstoneBars(sym);
      if (bars.length < 20 || !global.GFXCChartLayers || typeof global.GFXCChartLayers.analyze !== "function") {
        return null;
      }

      const norm = [];
      const _bsClosedLen = bars.length > 21 ? bars.length - 1 : bars.length;
    for (let i = 0; i < _bsClosedLen; i++) {
        const b = bars[i];
        if (!b || typeof b !== "object") continue;
        const o = toNum(b.open ?? b.o);
        const h = toNum(b.high ?? b.h);
        const l = toNum(b.low ?? b.l);
        const c = toNum(b.close ?? b.c ?? b.bid ?? b.price);
        if (o === null || h === null || l === null || c === null) continue;
        norm.push({ time: i, open: o, high: h, low: l, close: c });
      }
      if (norm.length < 20) return null;
    const liveQuote = resolveLiveQuote(bars, ctSnap, norm[norm.length - 1]);

      const pivotLen = norm.length >= 90 ? 5 : 4;
      const res = global.GFXCChartLayers.analyze(norm, {
        pivotLeft: pivotLen,
        pivotRight: pivotLen,
        maxEvents: 10,
        maxOb: 6,
        maxFvg: 4,
        maxSndEach: 2,
        maxRbs: 2,
        layers: { smc: true, fvg: true, snr: true, snd: true, rbs: true, sbr: false },
      });
      if (!res || !res.ok) return null;

      const last = norm[norm.length - 1];
      const prev5 = norm[Math.max(0, norm.length - 6)];
      const entry = (liveQuote && liveQuote.price > 0) ? liveQuote.price : last.close;
      const snr = res.snr || {};
      const atr = toNum(res.atr) || calcAtrLocal(norm.slice(0, -1), 14) || Math.max(Math.abs(last.high - last.low), entry * 0.0015);
      const dec = DECIMALS[sym] || 2;
      const rrMul = Math.max(1, Math.min(5, Number(state.selectedRr) || 1));

      // --- Deteksi Sideways & Breakout Momentum pada 12 candle tertutup terakhir ---
      const boxLen = Math.min(12, norm.length - 2);
      const box = norm.slice(norm.length - 1 - boxLen, norm.length - 1);
      let boxHigh = -Infinity;
      let boxLow = Infinity;
      for (let i = 0; i < box.length; i++) {
        if (box[i].high > boxHigh) boxHigh = box[i].high;
        if (box[i].low < boxLow) boxLow = box[i].low;
      }
      const boxRange = boxHigh - boxLow;
      const netMove = Math.abs(box[box.length - 1].close - box[0].open);
      const efficiency = boxRange > 0 ? netMove / boxRange : 0;
      const isSidewaysBox = boxRange > 0 && ((efficiency < 0.38 && boxRange <= atr * 4.5) || boxRange <= atr * 2.4);

      const lastBody = Math.abs(last.close - last.open);
      const lastRange = Math.max(1e-9, last.high - last.low);
      const bodyRatio = lastBody / lastRange;
      const breakBuf = atr * 0.08;
      const bullBreakout = last.close > boxHigh + breakBuf && last.close > last.open && bodyRatio >= 0.5 && lastBody >= atr * 0.65;
      const bearBreakout = last.close < boxLow - breakBuf && last.close < last.open && bodyRatio >= 0.5 && lastBody >= atr * 0.65;

      // --- Bias berita khusus per pair ---
      const pairNewsObj = bridge && bridge.pair_bias && bridge.pair_bias[sym] ? bridge.pair_bias[sym] : null;
      const newsBias = pairNewsObj
        ? (pairNewsObj.bias || "NEUTRAL")
        : ((sym === "XAU/USD" && bridge && bridge.news && bridge.news.bias) || "NEUTRAL");

      // --- Skor konfluensi lengkap: Trend + SMC + Momentum + OB + FVG + SND + RBS + News ---
      const _livePx = (liveQuote && liveQuote.price > 0) ? liveQuote.price : last.close;
      const _liveOp = (liveQuote && liveQuote.open > 0) ? liveQuote.open : last.close;
      const liveBullBreak = isFinite(boxHigh) && _livePx > boxHigh + breakBuf && (_livePx > _liveOp || _livePx > last.close);
      const liveBearBreak = isFinite(boxLow) && _livePx < boxLow - breakBuf && (_livePx < _liveOp || _livePx < last.close);
      const liveBreakNote = liveBullBreak
        ? "breakout live di atas " + boxHigh.toFixed(dec) + " (harga " + _livePx.toFixed(dec) + ")"
        : (liveBearBreak
          ? "breakdown live di bawah " + boxLow.toFixed(dec) + " (harga " + _livePx.toFixed(dec) + ")"
          : "");
      let score = 0;
      const reasons = [];
      if (liveBullBreak) {
        score += 2;
        reasons.push(liveBreakNote);
      } else if (liveBearBreak) {
        score -= 2;
        reasons.push(liveBreakNote);
      }

      if (res.trend === "bull") {
        score += 2;
        reasons.push("tren M15 bullish");
      } else if (res.trend === "bear") {
        score -= 2;
        reasons.push("tren M15 bearish");
      }

      const lastEv = Array.isArray(res.events) && res.events.length ? res.events[res.events.length - 1] : null;
      if (lastEv && lastEv.type && lastEv.dir) {
        const evDirLow = String(lastEv.dir).toLowerCase();
        if (evDirLow.includes("bull")) {
          score += 1;
          reasons.push("konfirmasi " + lastEv.type + " bullish");
        } else if (evDirLow.includes("bear")) {
          score -= 1;
          reasons.push("konfirmasi " + lastEv.type + " bearish");
        }
      }

      if (last.close - prev5.close > atr * 0.5) {
        score += 1;
        reasons.push("momentum dorong naik di atas " + prev5.close.toFixed(dec));
      } else if (prev5.close - last.close > atr * 0.5) {
        score -= 1;
        reasons.push("momentum dorong turun di bawah " + prev5.close.toFixed(dec));
      }

      const obs = Array.isArray(res.orderBlocks) ? res.orderBlocks : [];
      for (let i = obs.length - 1; i >= 0; i--) {
        const z = obs[i];
        const top = toNum(z && z.top);
        const bot = toNum(z && z.bottom);
        const dLow = String((z && z.dir) || "").toLowerCase();
        if (top === null || bot === null) continue;
        if (dLow.includes("bull") && entry >= bot && entry - top <= atr * 2.5) {
          score += 1;
          reasons.push("reaksi Bullish OB " + bot.toFixed(dec) + "–" + top.toFixed(dec));
          break;
        }
        if (dLow.includes("bear") && entry <= top && bot - entry <= atr * 2.5) {
          score -= 1;
          reasons.push("reaksi Bearish OB " + bot.toFixed(dec) + "–" + top.toFixed(dec));
          break;
        }
      }

      const fvgs = Array.isArray(res.fvg) ? res.fvg : [];
      for (let i = fvgs.length - 1; i >= 0; i--) {
        const z = fvgs[i];
        const top = toNum(z && z.top);
        const bot = toNum(z && z.bottom);
        const dLow = String((z && z.dir) || "").toLowerCase();
        if (top === null || bot === null) continue;
        const mid = (top + bot) / 2;
        if (Math.abs(entry - mid) <= atr * 2.5) {
          if (dLow.includes("bull")) {
            score += 1;
            reasons.push("dukungan Bullish FVG");
            break;
          }
          if (dLow.includes("bear")) {
            score -= 1;
            reasons.push("tekanan Bearish FVG");
            break;
          }
        }
      }

      const dem0 = res.snd && Array.isArray(res.snd.demand) && res.snd.demand[0];
      const sup0 = res.snd && Array.isArray(res.snd.supply) && res.snd.supply[0];
      if (dem0 && toNum(dem0.top) !== null && entry >= toNum(dem0.bottom) && entry - toNum(dem0.top) <= atr * 1.2) {
        score += 1;
        reasons.push("harga dekat area Demand");
      } else if (sup0 && toNum(sup0.bottom) !== null && entry <= toNum(sup0.top) && toNum(sup0.bottom) - entry <= atr * 1.2) {
        score -= 1;
        reasons.push("harga dekat area Supply");
      }

      const rbs0 = Array.isArray(res.rbs) && res.rbs[0];
      if (rbs0 && toNum(rbs0.price) !== null && entry >= toNum(rbs0.price) && entry - toNum(rbs0.price) <= atr * 1.5) {
        score += 1;
        reasons.push("tertahan di RBS " + Number(rbs0.price).toFixed(dec));
      }

      if (newsBias === "BULLISH") score += 1;
      else if (newsBias === "BEARISH") score -= 1;

      // --- Aturan Kejujuran: Sideways tanpa momentum = NO TRADE ---
      if (isSidewaysBox && !bullBreakout && !bearBreakout && !liveBullBreak && !liveBearBreak) {
        return {
          symbol: sym,
          timeframe: TIMEFRAME,
          direction: "NO TRADE",
          direction_locked: "NO_TRADE",
          entry: null,
          sl: null,
          tp: null,
          rr: rrMul,
          isLive: false,
          isSideways: true,
          source: "Sideways • Tunggu Momentum",
          note: "Reason: Market sedang sideways di rentang " + boxLow.toFixed(dec) + "–" + boxHigh.toFixed(dec) + " tanpa dorongan breakout valid • tunggu penembusan di atas " + boxHigh.toFixed(dec) + " atau di bawah " + boxLow.toFixed(dec) + ".",
          updatedAt: Date.now(),
        };
      }

      let dir = null;
      let srcLabel = "Analisis M15";
      if (isSidewaysBox && (bullBreakout || bearBreakout)) {
        const brkDir = bullBreakout ? "BUY" : "SELL";
        if ((brkDir === "BUY" && score <= -3) || (brkDir === "SELL" && score >= 3)) {
          return {
            symbol: sym,
            timeframe: TIMEFRAME,
            direction: "NO TRADE",
            direction_locked: "NO_TRADE",
            entry: null,
            sl: null,
            tp: null,
            rr: rrMul,
            isLive: false,
            isSideways: true,
            source: "Sideways • Konflik Arah",
            note: "Reason: Breakout awal melawan tekanan indikator M15 yang masih kuat • menunggu konfirmasi lanjutan.",
            updatedAt: Date.now(),
          };
        }
        dir = brkDir;
        srcLabel = "Breakout M15";
        reasons.unshift(
          brkDir === "BUY"
            ? "momentum breakout menembus atas sideways " + boxHigh.toFixed(dec)
            : "momentum breakout menembus bawah sideways " + boxLow.toFixed(dec)
        );
      } else {
        if (Math.abs(score) < 2) {
          return {
            symbol: sym,
            timeframe: TIMEFRAME,
            direction: "NO TRADE",
            direction_locked: "NO_TRADE",
            entry: null,
            sl: null,
            tp: null,
            rr: rrMul,
            isLive: false,
            isSideways: true,
            source: "Konsolidasi • Sinyal Lemah",
            note: "Reason: Sinyal indikator dan berita belum cukup searah • skor konfluensi " + score + " • menunggu momentum lebih jelas.",
            updatedAt: Date.now(),
          };
        }
        dir = score > 0 ? "BUY" : "SELL";
      }

      let slDist = Math.max(atr * 1.15, entry * 0.0008);
      let sl = dir === "BUY" ? entry - slDist : entry + slDist;
      let slNote = "jarak volatilitas ATR M15";

      if (dir === "BUY" && toNum(snr.support1) !== null && snr.support1 < entry) {
        const d = entry - snr.support1;
        if (d >= atr * 0.4 && d <= atr * 3.0) {
          sl = snr.support1;
          slNote = "dekat Support S1 " + Number(sl).toFixed(dec);
        }
      } else if (dir === "SELL" && toNum(snr.resistance1) !== null && snr.resistance1 > entry) {
        const d = snr.resistance1 - entry;
        if (d >= atr * 0.4 && d <= atr * 3.0) {
          sl = snr.resistance1;
          slNote = "dekat Resistance R1 " + Number(sl).toFixed(dec);
        }
      }

      const finalDist = Math.abs(entry - sl);
      const tp = dir === "BUY" ? entry + finalDist * rrMul : entry - finalDist * rrMul;

      let newsClause = "sentimen berita " + sym.split("/")[0] + " netral";
      if (newsBias === "BULLISH" && dir === "BUY") newsClause = "didukung sentimen berita naik";
      else if (newsBias === "BEARISH" && dir === "SELL") newsClause = "didukung sentimen berita turun";
      else if (newsBias !== "NEUTRAL") newsClause = "struktur M15 lebih dominan dibanding berita berlawanan";

      const reasonText = "Reason: Arah " + dir + " karena " + filterReasonsByDir(reasons.slice(0, 4), dir).join(", ") + "; SL dijaga " + slNote + ", " + newsClause + ".";

      const _entryFixed = Number(entry.toFixed(dec));
      const _slFixed = Number(sl.toFixed(dec));
      const _tpFixed = Number(tp.toFixed(dec));
      const _acc = calcAccuracyFromScore(score, {
        newsAligned: (newsBias === "BULLISH" && dir === "BUY") || (newsBias === "BEARISH" && dir === "SELL"),
        newsConflict: newsBias !== "NEUTRAL" && ((newsBias === "BULLISH" && dir === "SELL") || (newsBias === "BEARISH" && dir === "BUY")),
        isBreakout: Boolean(liveBullBreak || liveBearBreak || (isSidewaysBox && (bullBreakout || bearBreakout))),
      });
      return {
        symbol: sym,
        timeframe: TIMEFRAME,
        direction: dir,
        direction_locked: dir,
        entry: _entryFixed,
        sl: _slFixed,
        tp: _tpFixed,
        rr: rrMul,
        accuracy: _acc,
        tpPips: calcPips(sym, _entryFixed, _tpFixed),
        slPips: calcPips(sym, _entryFixed, _slFixed),
        isLive: true,
        isSideways: false,
        source: srcLabel,
        note: reasonText,
        updatedAt: Date.now(),
      };
    } catch (_) {
      return null;
    }
  }

  function normalizeVerdict(raw, sym) {
    const v = raw && typeof raw === "object" ? raw : {};
    const dec = DECIMALS[sym] || 2;
    const rawDir = String(v.direction_locked || v.direction || v.signal || v.action || "WAIT").trim().toUpperCase();
    const dir = (rawDir === "BUY" || rawDir === "LONG") ? "BUY"
      : (rawDir === "SELL" || rawDir === "SHORT") ? "SELL"
      : "WAIT";

    let entry = toNum(v.entry ?? v.entry_price ?? v.price);
    let sl = toNum(v.sl ?? v.stop_loss);
    let tp = toNum(v.tp ?? v.tp1 ?? v.take_profit);
    let isLive = false;

    if ((dir === "BUY" || dir === "SELL") && entry !== null && sl !== null && Math.abs(entry - sl) > 0) {
      const dist = Math.abs(entry - sl);
      entry = Number(entry.toFixed(dec));
      sl = Number(sl.toFixed(dec));
      const rrMul = Math.max(1, Math.min(5, Number(state.selectedRr) || 1));
      tp = Number((dir === "BUY" ? entry + dist * rrMul : entry - dist * rrMul).toFixed(dec));
      isLive = true;
    } else if (dir === "BUY" || dir === "SELL") {
      entry = null;
      sl = null;
      tp = null;
    } else {
      entry = null;
      sl = null;
      tp = null;
    }

    let note = stripHtml(
      v.reason || v.summary || v.rationale || v.consensus_note || v.verdict_text || v.message || ""
    ).slice(0, 220);
    note = note
      .replace(/Fallback saat konsensus AI NO_TRADE\.?/gi, "")
      .replace(/Arah belum serentak:[^.]*\.?/gi, "")
      .replace(/Status:\s*No\s*Trade\s*\([^)]*\)\.?/gi, "")
      .replace(/^Reason:\s*/i, "")
      .trim();
    if (note) note = "Reason: " + note;

    const _aiAccRaw = parseAccuracyVal(
      v.accuracy ?? v.confidence ?? v.probability ?? v.win_prob ?? v.score_pct ?? v.confluence_pct
    );
    const _modelAgree = toNum(v.models_agree ?? v.consensus_count);
    const _modelTotal = toNum(v.models_total);
    const _agreeAcc = (_modelAgree !== null && _modelTotal !== null && _modelTotal > 0)
      ? Math.max(45, Math.min(88, Math.round(45 + (_modelAgree / _modelTotal) * 35)))
      : null;
    const _normAcc = isLive ? (_aiAccRaw ?? _agreeAcc ?? estimateAccuracyFromNote(note)) : null;

    return {
      symbol: sym,
      timeframe: TIMEFRAME,
      direction: isLive ? dir : "WAIT",
      direction_locked: isLive ? dir : "NO_TRADE",
      entry,
      sl,
      tp,
      rr: Math.max(1, Math.min(5, Number(state.selectedRr) || 1)),
      accuracy: _normAcc,
      tpPips: isLive ? calcPips(sym, entry, tp) : null,
      slPips: isLive ? calcPips(sym, entry, sl) : null,
      isLive,
      note,
      updatedAt: Date.now(),
    };
  }

  function buildWaitList() {
    return PAIRS.map((symbol) => ({
      symbol,
      direction: "WAIT",
      direction_locked: "NO_TRADE",
      timeframe: TIMEFRAME,
      entry: null,
      sl: null,
      tp: null,
      rr: Math.max(1, Math.min(5, Number(state.selectedRr) || 1)),
      isLive: false,
    }));
  }

  function _sigPos(v) {
    const n = parseFloat(String(v == null ? "" : v).replace(/,/g, ""));
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function _sigHasLevels(s) {
    return Boolean(s && _sigPos(s.entry) > 0 && _sigPos(s.sl) > 0 && _sigPos(s.tp) > 0);
  }

  function _sigIsDir(s) {
    const d = String((s && s.direction) || "").toUpperCase();
    return d === "BUY" || d === "SELL";
  }

  function _readStoredSignals() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORE_SIG) || "null");
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function pushSignalsToDesk(list, opts) {
    const o = opts || {};
    const incoming = Array.isArray(list) ? list.filter((x) => x && typeof x === "object") : [];
    let outList;
    if (o.replace) {
      outList = incoming.map((s) => Object.assign({}, s, { timeframe: TIMEFRAME }));
    } else {
      const map = {};
      const put = (item, allowOverwriteLive) => {
        if (!item || typeof item !== "object") return;
        const sym = String(item.symbol || item.pair || "").trim().toUpperCase();
        if (!sym) return;
        const next = Object.assign({}, item, { symbol: sym, timeframe: TIMEFRAME });
        const prev = map[sym];
        if (prev && _sigIsDir(prev) && _sigHasLevels(prev)) {
          if (!_sigIsDir(next)) {
            if (!allowOverwriteLive) return;
          } else if (!_sigHasLevels(next)) {
            if (String(next.direction).toUpperCase() === String(prev.direction).toUpperCase()) {
              next.entry = prev.entry;
              next.sl = prev.sl;
              next.tp = prev.tp;
              if (!next.rr && prev.rr) next.rr = prev.rr;
              if (!next.tpPips && prev.tpPips) next.tpPips = prev.tpPips;
              if (!next.slPips && prev.slPips) next.slPips = prev.slPips;
              if (!next.accuracy && prev.accuracy) next.accuracy = prev.accuracy;
              if (!next.note && prev.note) next.note = prev.note;
            } else {
              return;
            }
          }
        }
        map[sym] = next;
      };
      _readStoredSignals().forEach((s) => put(s, false));
      PAIRS.forEach((sym) => {
        if (state.verdicts && state.verdicts[sym]) put(state.verdicts[sym], false);
      });
      incoming.forEach((s) => put(s, Boolean(o.allowClear)));
      outList = PAIRS.map((sym) => map[sym] || {
        symbol: sym,
        direction: "WAIT",
        direction_locked: "NO_TRADE",
        timeframe: TIMEFRAME,
        entry: null,
        sl: null,
        tp: null,
        rr: Math.max(1, Math.min(5, Number(state.selectedRr) || 1)),
        isLive: false,
      });
      Object.keys(map).forEach((sym) => {
        if (PAIRS.indexOf(sym) === -1 && outList.length < 4) outList.push(map[sym]);
      });
    }
    try {
      localStorage.setItem(STORE_SIG, JSON.stringify(outList));
    } catch (_) {}
    if (typeof global.gfxcSetQuickSignals === "function") {
      try {
        global.gfxcSetQuickSignals(outList, {
          replace: Boolean(o.replace),
          allowClear: Boolean(o.allowClear),
        });
      } catch (_) {}
    }
    try {
      global.dispatchEvent(new CustomEvent("gfxc:quick-signals", { detail: outList }));
    } catch (_) {}
    if (!o.replace) {
      incoming.forEach((sig) => {
        if (!sig || typeof sig !== "object") return;
        const tagged = Object.assign({}, sig, { timeframe: TIMEFRAME });
        if (!_sigIsDir(tagged) && !o.allowClear) return;
        try {
          global.dispatchEvent(new CustomEvent("gfxc:unified-verdict", { detail: tagged }));
        } catch (_) {}
      });
    }
  }


  function getActiveLivePairs() {
    if (!state.active) return [];
    return PAIRS.filter((p) => state.verdicts[p] && state.verdicts[p].isLive);
  }

  function getVisibleLivePairs() {
    if (!state.active && state.status !== "expired") return [];
    const fromState = PAIRS.filter((p) => {
      const v = state.verdicts && state.verdicts[p];
      return v && (v.direction === "BUY" || v.direction === "SELL");
    });
    if (fromState.length > 0) return fromState;
    if (state.status === "expired") {
      try {
        const saved = JSON.parse(localStorage.getItem(STORE_SIG) || "null");
        if (Array.isArray(saved)) {
          return PAIRS.filter((p) =>
            saved.some((x) => x && String(x.symbol || "").toUpperCase() === p && (x.direction === "BUY" || x.direction === "SELL"))
          );
        }
      } catch (_) {}
    }
    return [];
  }

  function findLiveSignalValueEl() {
    const ids = ["gfKpiLiveSignal", "gfKpiLive", "gfKpiSignals", "gfKpiActive"];
    for (let i = 0; i < ids.length; i++) {
      const el = document.getElementById(ids[i]);
      if (el) return el;
    }
    const boxes = document.querySelectorAll(".gf-kpi, .kpi-card, .gfxc-kpi, div");
    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      if (!box.children || box.children.length > 4) continue;
      let lbl = null;
      for (let j = 0; j < box.children.length; j++) {
        const c = box.children[j];
        if (c.children.length === 0 && /^LIVE\s+SINYAL$/i.test((c.textContent || "").trim())) {
          lbl = c;
          break;
        }
      }
      if (!lbl) continue;
      const val = box.querySelector(".gf-kpi-val") || lbl.nextElementSibling;
      if (val && val !== lbl) return val;
    }
    return null;
  }

  function getQuickSignalSummary() {
    try {
      const canShow = state.active || state.status === "expired";
      if (!canShow) return null;
      const pref = state.selectedPair || PAIRS[0];
      let sym = null;
      let sig = state.verdicts && state.verdicts[pref];
      if (sig && sig.isLive && (sig.direction === "BUY" || sig.direction === "SELL")) {
        sym = pref;
      } else if (sig && sig.direction === "NO TRADE") {
        return null;
      } else {
        for (let i = 0; i < PAIRS.length; i++) {
          const p = PAIRS[i];
          const v = state.verdicts && state.verdicts[p];
          if (v && v.isLive && (v.direction === "BUY" || v.direction === "SELL")) {
            sym = p;
            sig = v;
            break;
          }
        }
      }
      // Fallback aman ke STORE_SIG jika state.verdicts belum terisi saat sesi expired
      if (!sig) {
        try {
          const saved = JSON.parse(localStorage.getItem(STORE_SIG) || "null");
          if (Array.isArray(saved)) {
            const match = saved.find((x) => x && x.symbol === pref && (x.direction === "BUY" || x.direction === "SELL"))
              || saved.find((x) => x && (x.direction === "BUY" || x.direction === "SELL"));
            if (match) {
              sym = match.symbol;
              sig = match;
            }
          }
        } catch (_) {}
      }
      if (!sig || !sym) return null;
      const tpPips = (sig.tpPips != null && sig.tpPips > 0) ? Math.round(Number(sig.tpPips)) : calcPips(sym, sig.entry, sig.tp);
      const slPips = (sig.slPips != null && sig.slPips > 0) ? Math.round(Number(sig.slPips)) : calcPips(sym, sig.entry, sig.sl);
      const noteTxt = state.notes[sym] || sig.note || "";
      const accRaw = parseAccuracyVal(sig.accuracy ?? sig.confidence);
      const accuracy = accRaw !== null ? accRaw : estimateAccuracyFromNote(noteTxt);
      return {
        symbol: sym,
        direction: sig.direction,
        entry: sig.entry,
        sl: sig.sl,
        tp: sig.tp,
        rr: Number(sig.rr) || state.selectedRr || 1,
        accuracy,
        tpPips,
        slPips,
        isLive: Boolean(sig.isLive || sig.direction === "BUY" || sig.direction === "SELL"),
        isPreserved: !state.active && state.status === "expired",
      };
    } catch (_) {
      return null;
    }
  }

  function updateAccuracyAndPipsKpi() {
    try {
      const qs = getQuickSignalSummary();
      const wrEl = document.getElementById("gfKpiWinRate");
      const npEl = document.getElementById("gfKpiNetPips");
      if (wrEl && qs && qs.accuracy != null && qs.accuracy > 0) {
        const nextWr = Math.round(qs.accuracy) + "%";
        if ((wrEl.textContent || "").trim() !== nextWr) wrEl.textContent = nextWr;
        const wrCls = "gf-kpi-val gf-num" + (qs.accuracy >= 70 ? " gf-pos" : qs.accuracy >= 55 ? " gf-accent" : "");
        if (wrEl.className !== wrCls) wrEl.className = wrCls;
        const wrTip = "Akurasi " + qs.symbol + " " + qs.direction + " (konfluensi M15/AI)";
        if (wrEl.title !== wrTip) wrEl.title = wrTip;
      }
      if (npEl && qs && qs.tpPips != null && qs.tpPips > 0) {
        const nextNp = "TP " + Math.round(qs.tpPips).toLocaleString("en-US") + " Pips";
        if ((npEl.textContent || "").trim() !== nextNp) npEl.textContent = nextNp;
        const npCls = "gf-kpi-val gf-num gf-pos";
        if (npEl.className !== npCls) npEl.className = npCls;
        const npTip = "Target TP " + qs.symbol + " " + qs.direction + " (1:" + (qs.rr || 1) + ")";
        if (npEl.title !== npTip) npEl.title = npTip;
      }
    } catch (_) {}
  }

  function updateLiveSignalKpi(skipSentiment) {
    try {
      const valEl = findLiveSignalValueEl();
      if (valEl) {
        const livePairs = getVisibleLivePairs();
        const shortNames = livePairs.map((p) => p.split("/")[0]);
        const nextText = shortNames.length > 0 ? shortNames.join(", ") + " Aktif" : "0 Aktif";
        if ((valEl.textContent || "").trim() !== nextText) {
          valEl.textContent = nextText;
        }
        const _hasLive = shortNames.length > 0;
        if (valEl.classList.contains("gf-pos") !== _hasLive) valEl.classList.toggle("gf-pos", _hasLive);
      }
      updateAccuracyAndPipsKpi();
      if (!skipSentiment && typeof applySentimentDom === "function") {
        applySentimentDom(getQuickSignalSummary());
      }
    } catch (_) {}
  }

  function enhanceMarketSummary() {
    try {
      const nodes = document.querySelectorAll("h1, h2, h3, h4, span, div");
      for (let i = 0; i < nodes.length; i++) {
        const el = nodes[i];
        if (el.children.length > 0) continue;
        const txt = (el.textContent || "").trim();
        if (!/^RINGKASAN\s+MARKET$|^PERGERAKAN\s+MARKET$/i.test(txt)) continue;
        if (el.dataset.gfxcPmFixed !== "1") {
          el.dataset.gfxcPmFixed = "1";
          if (/^RINGKASAN\s+MARKET$/i.test(txt)) {
            el.textContent = "Pergerakan Market";
          }
        }
        const head = el.parentElement;
        if (head && !head.classList.contains("gfxc-pm-head")) {
          head.classList.add("gfxc-pm-head");
        }
        const strip = head ? head.nextElementSibling : null;
        if (strip && /BTC\/USD|XAU\/USD|EUR\/USD/.test(strip.textContent || "")) {
          strip.classList.add("gfxc-pm-strip");
          for (let k = 0; k < strip.children.length; k++) {
            strip.children[k].classList.add("gfxc-pm-card");
          }
        }
        break;
      }
    } catch (_) {}
  }

  function formatCleanReason(sym, rawNote, verdict) {
    let txt = String(rawNote || "").trim();
    if (!txt) return "";
    // Konversi otomatis note lama dari localStorage agar kata Fallback langsung hilang
    if (/Fallback saat konsensus|^STRUKTUR M15\b|:\s*STRUKTUR M15\b/i.test(txt)) {
      const v = verdict || {};
      const dir = (v.direction === "BUY" || v.direction === "SELL") ? v.direction : (/SELL/i.test(txt) ? "SELL" : "BUY");
      const dec = DECIMALS[sym] || 2;
      const trendWord = /bear/i.test(txt) ? "turun (bearish)" : (/bull/i.test(txt) ? "naik (bullish)" : "bergerak mengikuti momentum");
      const slBit = v.sl != null ? "; SL dijaga di " + Number(v.sl).toFixed(dec) : "";
      const newsBit = /News:\s*BULLISH/i.test(txt) && dir === "SELL"
        ? ", struktur M15 lebih dominan dibanding sentimen berita"
        : (/News:\s*BEARISH/i.test(txt) && dir === "BUY"
          ? ", struktur M15 lebih dominan dibanding sentimen berita"
          : ", selaras dengan kondisi M15 saat ini");
      return "Reason: Arah " + dir + " karena struktur M15 " + trendWord + slBit + newsBit + ".";
    }
    txt = txt
      .replace(/Fallback saat konsensus AI NO_TRADE\.?/gi, "")
      .replace(/Arah belum serentak:[^.]*\.?/gi, "")
      .replace(/^Reason:\s*/i, "")
      .trim();
    return txt ? "Reason: " + txt : "";
  }

  function applySentimentDom(target) {
    try {
      const el = document.getElementById("gfKpiSentiment");
      if (!el) return;
      const pairEl = document.getElementById("gfKpiPair");
      const canShow = state.active || state.status === "expired";
      if (!target || !canShow || target.direction === "NO TRADE") {
        if ((el.textContent || "").trim() !== "Standby") el.textContent = "Standby";
        if (el.className !== "gf-kpi-val gf-num gf-accent") el.className = "gf-kpi-val gf-num gf-accent";
        return;
      }
      const dir = (target.direction === "BUY" || target.direction === "SELL") ? target.direction : "WAIT";
      const nextTxt = dir === "WAIT" ? "Netral" : dir;
      const nextCls = "gf-kpi-val gf-num " + (
        dir === "BUY" ? "gf-pos" : dir === "SELL" ? "gf-neg" : "gf-accent"
      );
      if ((el.textContent || "").trim() !== nextTxt) el.textContent = nextTxt;
      if (el.className !== nextCls) el.className = nextCls;
      if (pairEl && target.symbol && (dir === "BUY" || dir === "SELL")) {
        const nextPair = "(" + target.symbol + ")";
        if ((pairEl.textContent || "").trim() !== nextPair) pairEl.textContent = nextPair;
      }
    } catch (_) {}
  }

  function updateSentimentUi(verdict) {
    updateLiveSignalKpi(true);
    const canShow = state.active || state.status === "expired";
    const target = (verdict && verdict.direction)
      ? verdict
      : (canShow ? getQuickSignalSummary() : null);
    applySentimentDom(target);
  }

  function rehydrateSignalsFromState() {
    const list = PAIRS.map((sym) => state.verdicts[sym] || {
      symbol: sym,
      direction: "WAIT",
      direction_locked: "NO_TRADE",
      timeframe: TIMEFRAME,
      entry: null,
      sl: null,
      tp: null,
      rr: Math.max(1, Math.min(5, Number(state.selectedRr) || 1)),
      isLive: false,
    });
    pushSignalsToDesk(list);
    updateSentimentUi();
  }

  function stopTicker() {
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
  }

  function expireSession(silent) {
    stopTicker();
    abortRun = true;
    runToken += 1;
    state.active = false;
    state.scanning = false;
    state.reconciling = false;
    state.startedAt = 0;
    state.expiresAt = 0;
    state.progress = "";
    state.status = "expired";
    state.message = "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.";
    saveSession();
    updateSentimentUi();
    emitSessionState();
    if (!silent) renderBar();
  }

  function stopSession() {
    stopTicker();
    abortRun = true;
    runToken += 1;
    state.active = false;
    state.scanning = false;
    state.reconciling = false;
    state.startedAt = 0;
    state.expiresAt = 0;
    state.progress = "";
    state.status = "stopped";
    state.message = "AI dimatikan. Tekan ON untuk sesi sinyal M15 baru.";
    state.verdicts = {};
    state.notes = {};
    saveSession();
    pushSignalsToDesk(buildWaitList(), { replace: true });
    updateSentimentUi(null);
    renderBar();
  }

  function startTicker() {
    stopTicker();
    tickTimer = setInterval(() => {
      if (!state.active) {
        stopTicker();
        return;
      }
      const left = state.expiresAt - Date.now();
      if (left <= 0) {
        expireSession(false);
        return;
      }
      renderBar();
    }, 1000);
  }

  async function startSession() {
    if (state.scanning) return;
    if (!hasLoginToken()) {
      state.status = "error";
      state.message = "Login dulu untuk mengaktifkan AI.";
      renderBar();
      return;
    }

    abortRun = false;
    const myRun = ++runToken;
    const targetPair = state.selectedPair || PAIRS[0];
    state.active = false;
    state.scanning = true;
    state.reconciling = false;
    state.progress = targetPair;
    state.status = "scanning";
    state.notes = {};
    state.verdicts = {};
    state.message = "Membaca " + targetPair + " M15, berita, dan status market...";
    renderBar();

    // 1. Cek libur / akhir pekan terlebih dahulu
    const holidayReason = await detectHolidayClose(targetPair);
    if (abortRun || myRun !== runToken) return;
    if (holidayReason) {
      const closedSig = {
        symbol: targetPair,
        timeframe: TIMEFRAME,
        direction: "NO TRADE",
        direction_locked: "NO_TRADE",
        entry: null,
        sl: null,
        tp: null,
        rr: Math.max(1, Math.min(5, Number(state.selectedRr) || 1)),
        isLive: false,
        source: holidayReason,
        note: "NO TRADE • " + holidayReason,
        updatedAt: Date.now(),
      };
      state.verdicts[targetPair] = closedSig;
      state.notes[targetPair] = closedSig.note;
      state.scanning = false;
      state.progress = "";
      state.startedAt = Date.now();
      state.expiresAt = state.startedAt + DURATION_MS;
      state.active = true;
      state.status = "active";
      emitSessionState();
      state.message = "No trade • " + holidayReason;
      saveSession();
      pushSignalsToDesk([closedSig], { allowClear: true });
      updateSentimentUi(closedSig);
      startTicker();
      renderBar();
      return;
    }

    // 2. Tahap 1 Cepat (< 300ms): ambil paralel parallel-context.json + indikator chart M15
    const newsText = collectNewsSummary();
    const [bridge, ctSnap] = await Promise.all([
      fetchParallelBridge(),
      fetchCtraderSnapshot(targetPair),
    ]);
    const chartCtx = await collectIndicatorContext(targetPair, ctSnap);
    if (abortRun || myRun !== runToken) return;

    const instantSig = await buildStructuralFallback(targetPair, bridge, ctSnap);
    if (abortRun || myRun !== runToken) return;

    state.scanning = false;
    state.progress = "";

    const canCallAi = typeof global.runUnifiedAnalysis === "function";
    if (instantSig) {
      state.verdicts[targetPair] = instantSig;
      const _dataTag = (ctSnap && ctSnap.fresh !== false) ? "Data: Pepperstone + cTrader LIVE" : "Data: Pepperstone LIVE";
      if (instantSig.note) state.notes[targetPair] = /Data:\s*Pepperstone/i.test(instantSig.note) ? instantSig.note : instantSig.note + " [" + _dataTag + "]";
      state.startedAt = Date.now();
      state.expiresAt = state.startedAt + DURATION_MS;
      state.active = true;
      state.status = "active";
      emitSessionState();
      if (instantSig.direction === "NO TRADE") {
        state.message = "No trade • " + instantSig.source;
      } else {
        state.message = canCallAi
          ? "Sinyal " + targetPair + " • konfirmasi AI..."
          : "Sinyal " + targetPair + " • aktif";
      }
      saveSession();
      pushSignalsToDesk([instantSig]);
      updateSentimentUi(instantSig);
      startTicker();
      renderBar();
    }

    // 3. Tahap 2 Paralel di latar belakang: konfirmasi AI Proxy (timeout 10s)
    if (!canCallAi) {
      if (!instantSig) {
        state.status = "error";
        state.message = "Data M15 belum cukup untuk analisis.";
        renderBar();
      }
      return;
    }

    if (instantSig && instantSig.isSideways && !instantSig.liveBreakout) {
      // Tetap jujur NO TRADE saat sideways tanpa breakout valid
      return;
    }

    state.reconciling = true;
    const parallelNews = formatParallelNews(bridge);
    const mergedNews = parallelNews ? (parallelNews + "\n\n" + newsText) : newsText;
    const combinedCtx = (mergedNews + "\n\n" + chartCtx).slice(0, 4200);

    const resp = await withTimeout(
      global.runUnifiedAnalysis(targetPair, TIMEFRAME, combinedCtx),
      10000
    );
    if (abortRun || myRun !== runToken) return;
    state.reconciling = false;

    if (resp && resp.unified_verdict) {
      const aiNorm = normalizeVerdict(resp.unified_verdict, targetPair);
      if (aiNorm.isLive) {
        aiNorm.source = "AI + M15";
        if ((aiNorm.accuracy == null || aiNorm.accuracy <= 0) && instantSig && instantSig.accuracy > 0 && instantSig.direction === aiNorm.direction) {
          aiNorm.accuracy = instantSig.accuracy;
        } else if (aiNorm.accuracy == null || aiNorm.accuracy <= 0) {
          aiNorm.accuracy = estimateAccuracyFromNote(aiNorm.note) || 64;
        }
        aiNorm.tpPips = calcPips(targetPair, aiNorm.entry, aiNorm.tp);
        aiNorm.slPips = calcPips(targetPair, aiNorm.entry, aiNorm.sl);
        state.verdicts[targetPair] = aiNorm;
        const _aiTag = (ctSnap && ctSnap.fresh !== false) ? "Data: Pepperstone + cTrader LIVE" : "Data: Pepperstone LIVE";
        if (aiNorm.note) state.notes[targetPair] = /Data:\s*Pepperstone/i.test(aiNorm.note) ? aiNorm.note : aiNorm.note + " [" + _aiTag + "]";
        else if (instantSig && instantSig.note && !state.notes[targetPair]) state.notes[targetPair] = instantSig.note;
        if (!aiNorm.note && state.notes[targetPair]) aiNorm.note = state.notes[targetPair];
        state.message = "Sinyal " + targetPair + " • aktif";
        saveSession();
        pushSignalsToDesk([aiNorm]);
        updateSentimentUi(aiNorm);
        renderBar();
        return;
      }
    }

    if (instantSig) {
      state.message = instantSig.direction === "NO TRADE"
        ? "No trade • " + instantSig.source
        : "Sinyal " + targetPair + " • aktif";
      saveSession();
      renderBar();
    } else {
      state.active = false;
      state.status = "error";
      state.message = (resp && resp.error) ? String(resp.error).slice(0, 90) : "Data M15 belum tersedia.";
      saveSession();
      renderBar();
    }
  }

  function injectStyles() {
    if (document.getElementById("gfxcAiSessionStyles")) return;
    const st = document.createElement("style");
    st.id = "gfxcAiSessionStyles";
    st.textContent = [
      ".gfxc-ai-bar{margin:8px 0 10px;padding:9px 11px;border-radius:11px;background:rgba(15,23,42,.72);border:1px solid rgba(148,163,184,.18);display:flex;flex-direction:column;gap:6px;font-family:inherit;}",
      ".gfxc-ai-bar-top{display:flex;align-items:center;justify-content:space-between;gap:10px;}",
      ".gfxc-ai-bar-info{display:flex;align-items:center;gap:7px;min-width:0;font-size:11.5px;font-weight:600;color:#cbd5e1;}",
      ".gfxc-ai-dot{width:8px;height:8px;border-radius:50%;flex:0 0 8px;background:#64748b;}",
      ".gfxc-ai-bar.is-on .gfxc-ai-dot{background:#10b981;box-shadow:0 0 8px rgba(16,185,129,.75);}",
      ".gfxc-ai-bar.is-scan .gfxc-ai-dot{background:#f59e0b;box-shadow:0 0 8px rgba(245,158,11,.7);}",
      ".gfxc-ai-bar.is-err .gfxc-ai-dot{background:#ef4444;}",
      ".gfxc-ai-title{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}",
      ".gfxc-ai-toggle{min-width:68px;height:30px;padding:0 12px;border-radius:999px;border:1px solid rgba(148,163,184,.28);background:#1e293b;color:#e2e8f0;font-size:11px;font-weight:700;letter-spacing:.04em;cursor:pointer;flex:0 0 auto;transition:background .18s,border-color .18s,color .18s;}",
      ".gfxc-ai-toggle.is-on{background:#059669;border-color:#10b981;color:#ecfdf5;}",
      ".gfxc-ai-toggle.is-scan{background:#b45309;border-color:#f59e0b;color:#fffbeb;cursor:wait;}",
      ".gfxc-ai-track{height:2px;width:100%;background:rgba(148,163,184,.16);border-radius:999px;overflow:hidden;}",
      ".gfxc-ai-fill{height:100%;width:0%;background:linear-gradient(90deg,#10b981,#eab308);transition:width .5s linear;}",
      ".gfxc-ai-msg{font-size:10.5px;line-height:1.35;color:#94a3b8;}",
      ".gfxc-ai-bar.is-err .gfxc-ai-msg{color:#fca5a5;}",
      ".gfxc-ai-note{font-size:10px;line-height:1.35;color:#6ee7b7;border-top:1px solid rgba(148,163,184,.12);padding-top:4px;}",
      ".gfxc-pair-tabs{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:2px;}",
      ".gfxc-pair-tab{height:28px;border-radius:8px;border:1px solid rgba(148,163,184,.2);background:rgba(15,23,42,.55);color:#94a3b8;font-size:11px;font-weight:700;cursor:pointer;}",
      ".gfxc-rr-btn{display:inline-flex;align-items:center;justify-content:center;padding:2px 8px;border-radius:6px;border:1px solid rgba(250,204,21,.45);background:rgba(250,204,21,.12);color:#fde047;font-size:11px;font-weight:700;cursor:pointer;line-height:1.2;}",
      ".gfxc-rr-btn:active{transform:scale(.95);}",
      ".gfxc-pm-head{padding-left:14px!important;padding-right:14px!important;box-sizing:border-box!important;}",
      ".gfxc-pm-strip{padding-left:12px!important;padding-right:12px!important;box-sizing:border-box!important;max-width:100%!important;}",
      ".gfxc-pm-card{padding-left:10px!important;padding-right:10px!important;box-sizing:border-box!important;}",
      ".gfxc-pair-tab.is-active{background:rgba(16,185,129,.18);border-color:#10b981;color:#ecfdf5;}",
      ".gfxc-hd-row.gfxc-row-hidden{display:none!important;}",
      "nav.bottom-nav, .bottom-nav, #bottomNav{background:rgba(7,12,24,.94)!important;backdrop-filter:blur(16px)!important;-webkit-backdrop-filter:blur(16px)!important;}",
    ].join("");
    document.head.appendChild(st);
  }



  function applyRrToSignals(rr) {
    const cleanRr = Math.max(1, Math.min(5, Number(rr) || 1));
    state.selectedRr = cleanRr;
    try { localStorage.setItem(STORE_RR, String(cleanRr)); } catch (_) {}

    const list = PAIRS.map((sym) => {
      const cur = state.verdicts[sym];
      if (cur && cur.isLive && cur.entry != null && cur.sl != null && (cur.direction === "BUY" || cur.direction === "SELL")) {
        const dec = DECIMALS[sym] || 2;
        const dist = Math.abs(cur.entry - cur.sl);
        const newTp = Number((cur.direction === "BUY" ? cur.entry + dist * cleanRr : cur.entry - dist * cleanRr).toFixed(dec));
        const updated = Object.assign({}, cur, {
          tp: newTp,
          rr: cleanRr,
          tpPips: calcPips(sym, cur.entry, newTp),
          slPips: calcPips(sym, cur.entry, cur.sl),
        });
        state.verdicts[sym] = updated;
        return updated;
      }
      if (cur) {
        const updated = Object.assign({}, cur, { rr: cleanRr });
        state.verdicts[sym] = updated;
        return updated;
      }
      return {
        symbol: sym, direction: "WAIT", direction_locked: "NO_TRADE",
        timeframe: TIMEFRAME, entry: null, sl: null, tp: null, rr: cleanRr, isLive: false,
      };
    });
    if (state.active || state.status === "expired") saveSession();
    pushSignalsToDesk(list);
    updateLiveSignalKpi();
    enhanceRrButtons();
    syncActiveRowDom();
    restoreM15IfNeeded();
  }

  function enhanceRrButtons() {
    const rrLabel = "1:" + (state.selectedRr || 1);
    document.querySelectorAll(".gfxc-hd-row").forEach((row) => {
      const spans = row.querySelectorAll("span, div, b, strong");
      for (let i = spans.length - 1; i >= 0; i--) {
        const el = spans[i];
        if (el.children.length > 0) continue;
        const txt = (el.textContent || "").trim();
        if (/^1:[1-5]$/.test(txt)) {
          if (txt !== rrLabel) el.textContent = rrLabel;
          if (!el.dataset.rrBound) {
            el.dataset.rrBound = "1";
            el.classList.add("gfxc-rr-btn");
            el.setAttribute("role", "button");
            el.setAttribute("tabindex", "0");
            el.setAttribute("title", "Ketuk untuk ubah rasio Risk/Reward (1:1 sampai 1:5)");
            el.addEventListener("click", (ev) => {
              ev.stopPropagation();
              ev.preventDefault();
              const next = state.selectedRr >= 5 ? 1 : (state.selectedRr || 1) + 1;
              applyRrToSignals(next);
            });
          }
          break;
        }
      }
    });
  }


  function _buildSignalLookup() {
    const map = {};
    _readStoredSignals().forEach((s) => {
      if (!s || typeof s !== "object") return;
      const sym = String(s.symbol || s.pair || "").trim().toUpperCase();
      if (sym && _sigIsDir(s) && _sigHasLevels(s)) map[sym] = s;
    });
    PAIRS.forEach((sym) => {
      const v = state.verdicts && state.verdicts[sym];
      if (!v || typeof v !== "object") return;
      if (_sigIsDir(v) && _sigHasLevels(v)) {
        map[sym] = v;
      } else if (!map[sym] && String(v.direction || "").toUpperCase() === "NO TRADE") {
        map[sym] = v;
      }
    });
    return map;
  }

  function _fmtRowPrice(v, dec) {
    const n = _sigPos(v);
    if (!n) return "—";
    return n.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }

  function _setMetricCell(row, sel, lbl, valStr) {
    const el = row.querySelector(sel);
    if (!el) return;
    const nextHtml = '<span class="gfxc-hd-m-lbl">' + lbl + "</span>" + valStr;
    if (el.innerHTML !== nextHtml) el.innerHTML = nextHtml;
  }

  function syncActiveRowDom() {
    const map = _buildSignalLookup();
    document.querySelectorAll(".gfxc-hd-row").forEach((row) => {
      const pairEl = row.querySelector(".gfxc-hd-pair");
      const sym = pairEl ? pairEl.textContent.trim().toUpperCase() : "";
      if (!sym) return;
      const sig = map[sym];
      if (!sig) return;
      const dirUp = String(sig.direction || "").toUpperCase();
      const dirEl = row.querySelector(".gfxc-hd-dir");
      if (dirUp === "NO TRADE") {
        if (dirEl && dirEl.textContent !== "NO TRADE") dirEl.textContent = "NO TRADE";
        if (dirEl) {
          dirEl.classList.remove("gfxc-hd-dir--buy", "gfxc-hd-dir--sell");
          dirEl.classList.add("gfxc-hd-dir--wait");
        }
        const noteEl = row.querySelector(".gfxc-hd-note");
        if (noteEl) noteEl.textContent = sig.source || "No trade";
        _setMetricCell(row, ".gfxc-hd-m:not(.gfxc-hd-sl):not(.gfxc-hd-tp)", "E", "—");
        _setMetricCell(row, ".gfxc-hd-sl", "SL", "—");
        _setMetricCell(row, ".gfxc-hd-tp", "TP", "—");
        return;
      }
      if (!_sigIsDir(sig) || !_sigHasLevels(sig)) return;
      const dec = DECIMALS[sym] || 2;
      if (dirEl) {
        if (dirEl.textContent !== dirUp) dirEl.textContent = dirUp;
        dirEl.classList.remove("gfxc-hd-dir--wait", "gfxc-hd-dir--buy", "gfxc-hd-dir--sell");
        dirEl.classList.add(dirUp === "BUY" ? "gfxc-hd-dir--buy" : "gfxc-hd-dir--sell");
      }
      _setMetricCell(row, ".gfxc-hd-m:not(.gfxc-hd-sl):not(.gfxc-hd-tp)", "E", _fmtRowPrice(sig.entry, dec));
      _setMetricCell(row, ".gfxc-hd-sl", "SL", _fmtRowPrice(sig.sl, dec));
      _setMetricCell(row, ".gfxc-hd-tp", "TP", _fmtRowPrice(sig.tp, dec));
      const rrEl = row.querySelector(".gfxc-hd-rr");
      if (rrEl) {
        const rrNum = Number(sig.rr) || Number(state.selectedRr) || 1;
        const rrTxt = "1:" + (Number.isInteger(rrNum) ? String(rrNum) : rrNum.toFixed(1));
        if (rrEl.textContent !== rrTxt) rrEl.textContent = rrTxt;
      }
    });
  }

  function applyPairFilter() {
    const active = state.selectedPair || PAIRS[0];
    document.querySelectorAll(".gfxc-hd-row").forEach((row) => {
      const pairEl = row.querySelector(".gfxc-hd-pair");
      const sym = pairEl ? pairEl.textContent.trim().toUpperCase() : "";
      if (!sym) return;
      row.classList.toggle("gfxc-row-hidden", sym !== active);
    });
    if (barEl) {
      barEl.querySelectorAll(".gfxc-pair-tab").forEach((btn) => {
        const isAct = btn.getAttribute("data-pair") === active;
        btn.classList.toggle("is-active", isAct);
        btn.setAttribute("aria-pressed", isAct ? "true" : "false");
      });
    }
  }

  function ensureBarMounted() {
    if (barEl && barEl.isConnected) return true;
    const row = document.querySelector(".gfxc-hd-row");
    const sigContainer = row ? row.parentElement : null;
    if (!sigContainer || !sigContainer.parentElement) return false;

    injectStyles();
    barEl = document.createElement("div");
    barEl.className = "gfxc-ai-bar";
    barEl.id = "gfxcAiSessionBar";
    barEl.innerHTML = [
      '<div class="gfxc-ai-bar-top">',
      '  <div class="gfxc-ai-bar-info"><span class="gfxc-ai-dot"></span><span class="gfxc-ai-title">AI M15: OFF</span></div>',
      '  <button type="button" class="gfxc-ai-toggle" aria-pressed="false">ON</button>',
      '</div>',
      '<div class="gfxc-pair-tabs">'
      + PAIRS.map((p) => '<button type="button" class="gfxc-pair-tab" data-pair="' + p + '">' + p + '</button>').join('')
      + '</div>',
      '<div class="gfxc-ai-track"><div class="gfxc-ai-fill"></div></div>',
      '<div class="gfxc-ai-msg"></div>',
      '<div class="gfxc-ai-note" style="display:none;"></div>',
    ].join("");

    // Pasang sebagai sibling sebelum daftar sinyal supaya tidak ikut terhapus saat renderSignals()
    sigContainer.parentElement.insertBefore(barEl, sigContainer);

    ui = {
      title: barEl.querySelector(".gfxc-ai-title"),
      btn: barEl.querySelector(".gfxc-ai-toggle"),
      fill: barEl.querySelector(".gfxc-ai-fill"),
      msg: barEl.querySelector(".gfxc-ai-msg"),
      note: barEl.querySelector(".gfxc-ai-note"),
    };
    ui.btn.addEventListener("click", () => {
      if (state.scanning || state.active) return;
      startSession();
    });
    barEl.querySelectorAll(".gfxc-pair-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = btn.getAttribute("data-pair");
        if (!p) return;
        state.selectedPair = p;
        applyPairFilter();
        renderBar();
      });
    });
    applyPairFilter();
    return true;
  }


  /* gfxc-m15-restore: jaga sinyal M15 tetap muncul saat balik dari Chart/TF lain */
  let _lastRestorePersistTs = 0;

  function _rowMissingLevels(row) {
    if (!row) return false;
    if (/WAIT|Menunggu data real/i.test(row.textContent || "")) return true;
    const cells = [
      row.querySelector(".gfxc-hd-m:not(.gfxc-hd-sl):not(.gfxc-hd-tp)"),
      row.querySelector(".gfxc-hd-sl"),
      row.querySelector(".gfxc-hd-tp"),
    ];
    return cells.some((el) => {
      if (!el) return true;
      const clone = el.cloneNode(true);
      const lbl = clone.querySelector(".gfxc-hd-m-lbl");
      if (lbl) lbl.remove();
      const txt = String(clone.textContent || "").trim();
      return !txt || !/d/.test(txt);
    });
  }

  function restoreM15IfNeeded() {
    const isProtected = (state.active && Date.now() < state.expiresAt) || state.status === "expired";
    if (!isProtected) return;
    const map = _buildSignalLookup();
    const liveSyms = PAIRS.filter((sym) => map[sym] && _sigIsDir(map[sym]) && _sigHasLevels(map[sym]));
    if (!liveSyms.length) return;

    liveSyms.forEach((sym) => {
      if (!state.verdicts[sym] || !_sigIsDir(state.verdicts[sym]) || !_sigHasLevels(state.verdicts[sym])) {
        state.verdicts[sym] = Object.assign({}, map[sym], { timeframe: TIMEFRAME });
      }
    });

    let needHeal = false;
    document.querySelectorAll(".gfxc-hd-row").forEach((row) => {
      const pEl = row.querySelector(".gfxc-hd-pair");
      const sym = pEl ? pEl.textContent.trim().toUpperCase() : "";
      if (!sym || !map[sym] || !_sigIsDir(map[sym]) || !_sigHasLevels(map[sym])) return;
      if (_rowMissingLevels(row)) needHeal = true;
    });

    if (needHeal) {
      syncActiveRowDom();
      const now = Date.now();
      if (now - _lastRestorePersistTs > 400) {
        _lastRestorePersistTs = now;
        const fullList = PAIRS.map((sym) => map[sym] || state.verdicts[sym] || {
          symbol: sym,
          direction: "WAIT",
          direction_locked: "NO_TRADE",
          timeframe: TIMEFRAME,
          entry: null,
          sl: null,
          tp: null,
          rr: Math.max(1, Math.min(5, Number(state.selectedRr) || 1)),
          isLive: false,
        });
        if (typeof global.gfxcSetQuickSignals === "function") {
          try { global.gfxcSetQuickSignals(fullList); } catch (_) {}
        }
        try { localStorage.setItem(STORE_SIG, JSON.stringify(fullList)); } catch (_) {}
        syncActiveRowDom();
        applyPairFilter();
        enhanceRrButtons();
      }
    }
  }

  function emitSessionState() {
    try {
      global.dispatchEvent(new CustomEvent("gfxc:session-state", {
        detail: { active: state.active, status: state.status },
      }));
    } catch (_) {}
  }

  function setBtnLocked(btn, locked, tip) {
    if (!btn) return;
    if (btn.disabled !== locked) btn.disabled = locked;
    if (locked) {
      if (btn.getAttribute("aria-disabled") !== "true") btn.setAttribute("aria-disabled", "true");
      if (btn.style.opacity !== "0.58") btn.style.opacity = "0.58";
      if (btn.style.cursor !== "not-allowed") btn.style.cursor = "not-allowed";
    } else {
      if (btn.hasAttribute("aria-disabled")) btn.removeAttribute("aria-disabled");
      if (btn.style.opacity !== "") btn.style.opacity = "";
      if (btn.style.cursor !== "") btn.style.cursor = "";
    }
    if (btn.title !== tip) btn.title = tip;
  }

  function renderBar() {
    if (!ensureBarMounted() || !ui) return;
    applyPairFilter();
    enhanceRrButtons();

    barEl.classList.remove("is-on", "is-scan", "is-err");
    ui.btn.classList.remove("is-on", "is-scan");

    if (state.scanning) {
      barEl.classList.add("is-scan");
      ui.btn.classList.add("is-scan");
      ui.title.textContent = "Menganalisis M15 " + (state.progress || "...");
      ui.btn.textContent = "...";
      ui.btn.setAttribute("aria-pressed", "true");
      ui.fill.style.width = "100%";
      setBtnLocked(ui.btn, true, "Sedang menganalisis, tunggu selesai.");
    } else if (state.active) {
      const left = Math.max(0, state.expiresAt - Date.now());
      const pct = Math.max(0, Math.min(100, (left / DURATION_MS) * 100));
      barEl.classList.add("is-on");
      ui.btn.classList.add("is-on");
      ui.title.textContent = "AI M15 ON \u2022 " + formatCountdown(left);
      ui.btn.textContent = "OFF";
      ui.btn.setAttribute("aria-pressed", "true");
      ui.fill.style.width = pct.toFixed(1) + "%";
      setBtnLocked(ui.btn, true, "Terkunci hingga waktu jeda habis (otomatis OFF).");
    } else {
      if (state.status === "error") barEl.classList.add("is-err");
      ui.title.textContent = state.status === "expired"
        ? "Selesai 15m \u2022 Auto OFF"
        : "AI M15: OFF";
      ui.btn.textContent = "ON";
      ui.btn.setAttribute("aria-pressed", "false");
      ui.fill.style.width = "0%";
      setBtnLocked(ui.btn, false, "Aktifkan sesi analisis M15 baru.");
    }

    const _livePairs = getActiveLivePairs();
    if (state.active && _livePairs.length > 0 && !/No trade|konfirmasi AI/i.test(state.message || "")) {
      ui.msg.textContent = "Sinyal " + _livePairs.join(", ") + " • aktif";
    } else {
      ui.msg.textContent = state.message || "";
    }
    updateLiveSignalKpi();
    enhanceMarketSummary();

    const _activeSym = state.selectedPair || PAIRS[0];
    const _getRawNote = (p) => state.notes[p] || (state.verdicts[p] && state.verdicts[p].note) || "";
    const _rawActiveNote = _getRawNote(_activeSym);
    const noteParts = _rawActiveNote
      ? [formatCleanReason(_activeSym, _rawActiveNote, state.verdicts[_activeSym])].filter(Boolean)
      : [];
    const _showReason = (state.active || state.status === "expired") && noteParts.length > 0;
    if (_showReason) {
      if (ui.note.style.display !== "block") ui.note.style.display = "block";
      const _nextNoteTxt = noteParts.join(" | ").slice(0, 480);
      if (ui.note.textContent !== _nextNoteTxt) ui.note.textContent = _nextNoteTxt;
      const _nextOp = state.active ? "" : "0.88";
      if (ui.note.style.opacity !== _nextOp) ui.note.style.opacity = _nextOp;
    } else {
      if (ui.note.style.display !== "none") ui.note.style.display = "none";
      if (ui.note.textContent !== "") ui.note.textContent = "";
      if (ui.note.style.opacity !== "") ui.note.style.opacity = "";
    }
  }

  function boot() {
    loadSession();
    emitSessionState();
    const syncMount = () => {
      enhanceMarketSummary();
      updateLiveSignalKpi();
      if (ensureBarMounted()) {
        applyPairFilter();
        restoreM15IfNeeded();
        renderBar();
      } else {
        restoreM15IfNeeded();
      }
    };
    syncMount();
    if (typeof document !== "undefined" && !global.__gfxcPairReasonClickBound) {
      global.__gfxcPairReasonClickBound = true;
      document.addEventListener("click", (ev) => {
        if (!barEl || !barEl.contains(ev.target)) return;
        const btn = ev.target && ev.target.closest ? ev.target.closest("button") : ev.target;
        const txt = ((btn && btn.textContent) || "").trim().toUpperCase();
        if (PAIRS.indexOf(txt) !== -1) {
          setTimeout(() => {
            if (barEl && ui) {
              restoreM15IfNeeded();
              renderBar();
            }
          }, 0);
        }
      }, false);
    }
    if (!global.__gfxcTfRestoreBound) {
      global.__gfxcTfRestoreBound = true;
      const scheduleRestore = () => {
        try { restoreM15IfNeeded(); } catch (_) {}
        [80, 260, 650].forEach((ms) => setTimeout(() => {
          try { restoreM15IfNeeded(); } catch (_) {}
        }, ms));
      };
      global.addEventListener("gfxc:timeframe-select", scheduleRestore);
      global.addEventListener("gfxc:pair-select", () => setTimeout(() => {
        try { restoreM15IfNeeded(); } catch (_) {}
      }, 60));
      global.addEventListener("gfxc:quick-signals", () => setTimeout(() => {
        try { restoreM15IfNeeded(); } catch (_) {}
      }, 40));
      global.addEventListener("gfxc:unified-verdict", () => setTimeout(() => {
        try { restoreM15IfNeeded(); } catch (_) {}
      }, 40));
      global.addEventListener("pageshow", scheduleRestore);
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) scheduleRestore();
      });
    }
    if (typeof MutationObserver !== "undefined" && document.body) {
      let obsTimer = null;
      let obsBusy = false;
      const obs = new MutationObserver((mutations) => {
        if (obsBusy) return;
        const onlyNoise = mutations.every((mt) => {
          const el = mt.target && mt.target.nodeType === 1 ? mt.target : (mt.target && mt.target.parentElement);
          if (!el) return true;
          if (barEl && barEl.contains(el)) return true;
          return Boolean(el.closest && el.closest("[data-gfxc-market-summary], .gfxc-pm-strip, [data-ms-sym], [class*=gfxc-ms-], #gfxcMarketSummary, #gfKpiLiveSignal, #gfKpiWinRate, #gfKpiNetPips, #gfKpiSentiment, #gfKpiPair"));
        });
        if (onlyNoise) return;
        clearTimeout(obsTimer);
        obsTimer = setTimeout(() => {
          const hasRow = Boolean(document.querySelector(".gfxc-hd-row"));
          if (!hasRow) return;
          obsBusy = true;
          try {
            if (!barEl || !barEl.isConnected) {
              syncMount();
            } else {
              applyPairFilter();
              restoreM15IfNeeded();
            }
          } finally {
            setTimeout(() => { obsBusy = false; }, 120);
          }
        }, 250);
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
    setInterval(syncMount, 2500);
  }

  global.GFXCAiSession = {
    isActive: () => state.active,
    getActivePairs: () => getActiveLivePairs(),
    getDisplayLivePairs: () => getVisibleLivePairs(),
    getQuickSignalSummary: () => getQuickSignalSummary(),
    isScanning: () => state.scanning,
    getState: () => Object.assign({}, state),
    start: startSession,
    stop: stopSession,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(typeof window !== "undefined" ? window : globalThis);
