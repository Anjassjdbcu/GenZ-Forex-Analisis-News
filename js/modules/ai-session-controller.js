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
  const TIMEFRAME = "M15";

  let tickTimer = null;
  let abortRun = false;
  let runToken = 0;
  let barEl = null;
  let ui = null;

  const state = {
    active: false,
    scanning: false,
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

      if (state.active) {
        if (Date.now() >= state.expiresAt) {
          expireSession(true);
        } else {
          startTicker();
          rehydrateSignalsFromState();
        }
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

  function extractCandles(rawObj) {
    if (Array.isArray(rawObj)) return rawObj;
    if (rawObj && Array.isArray(rawObj.candles)) return rawObj.candles;
    if (rawObj && Array.isArray(rawObj.data)) return rawObj.data;
    if (rawObj && Array.isArray(rawObj.bars)) return rawObj.bars;
    if (rawObj && rawObj.data && Array.isArray(rawObj.data.candles)) return rawObj.data.candles;
    return [];
  }

  async function collectIndicatorContext(sym) {
    try {
      let bars = [];
      const api = global.GFXC_PEPPERSTONE_CHART;
      if (api && typeof api.getLatestCandles === "function") {
        bars = extractCandles(api.getLatestCandles(sym, TIMEFRAME));
      }
      if (bars.length < 20 && typeof global.gfxcFetchOhlcCandles === "function") {
        const fetched = await global.gfxcFetchOhlcCandles(sym, TIMEFRAME, 120);
        if (Array.isArray(fetched)) bars = fetched;
      }
      if (bars.length < 20 || !global.GFXCChartLayers || typeof global.GFXCChartLayers.analyze !== "function") {
        return "[INDIKATOR CHART M15]\nData candle M15 lokal belum cukup; rujuk snapshot cTrader server.";
      }

      const norm = [];
      for (let i = 0; i < bars.length - 1; i++) {
        const b = bars[i];
        if (!b || typeof b !== "object") continue;
        const o = toNum(b.open ?? b.o);
        const h = toNum(b.high ?? b.h);
        const l = toNum(b.low ?? b.l);
        const c = toNum(b.close ?? b.c ?? b.bid ?? b.price);
        if (o === null || h === null || l === null || c === null) continue;
        norm.push({ time: i, open: o, high: h, low: l, close: c });
      }
      if (norm.length < 20) {
        return "[INDIKATOR CHART M15]\nCandle valid belum cukup.";
      }

      const pivotLen = norm.length >= 90 ? 5 : 4;
      const res = global.GFXCChartLayers.analyze(norm, {
        pivotLeft: pivotLen,
        pivotRight: pivotLen,
        maxEvents: 5,
        maxOb: 4,
        maxFvg: 4,
        maxSndEach: 2,
        maxRbs: 2,
        layers: { smc: true, fvg: true, snr: true, snd: true, rbs: true, sbr: false },
      });
      if (!res || !res.ok) return "[INDIKATOR CHART M15]\nAnalisis struktur lokal belum tersedia.";

      const dec = DECIMALS[sym] || 2;
      const fmt = (v) => (v !== null && v !== undefined && Number.isFinite(Number(v)) ? Number(v).toFixed(dec) : "-");
      const last = norm[norm.length - 1];
      const evs = (res.events || []).slice(-3).map((e) => e.type + " " + e.dir + "@" + fmt(e.price)).join(", ") || "-";
      const obs = (res.orderBlocks || []).slice(-2).map((z) => z.dir + " OB " + fmt(z.bottom) + "-" + fmt(z.top)).join(", ") || "-";
      const fvgs = (res.fvg || []).slice(-2).map((z) => z.dir + " FVG " + fmt(z.bottom) + "-" + fmt(z.top)).join(", ") || "-";
      const dem = res.snd && res.snd.demand && res.snd.demand[0]
        ? res.snd.demand[0].pattern + " " + fmt(res.snd.demand[0].bottom) + "-" + fmt(res.snd.demand[0].top) : "-";
      const sup = res.snd && res.snd.supply && res.snd.supply[0]
        ? res.snd.supply[0].pattern + " " + fmt(res.snd.supply[0].bottom) + "-" + fmt(res.snd.supply[0].top) : "-";
      const rbs = res.rbs && res.rbs[0] ? fmt(res.rbs[0].price) + " (" + res.rbs[0].status + ")" : "-";
      const snr = res.snr || {};

      return [
        "[INDIKATOR CHART M15 — CLOSED CANDLES]",
        "Pair: " + sym + " | Close M15: " + fmt(last.close) + " | Trend: " + res.trend,
        "SNR: S1=" + fmt(snr.support1) + " | S2=" + fmt(snr.support2) + " | R1=" + fmt(snr.resistance1) + " | R2=" + fmt(snr.resistance2),
        "Struktur: " + evs,
        "OB Aktif: " + obs,
        "FVG Aktif: " + fvgs,
        "SND: Demand=" + dem + " | Supply=" + sup,
        "RBS: " + rbs,
        "Instruksi Sinyal: Tahan 15 menit pada M15, rasio RR 1:" + (state.selectedRr || 1) + ". Jika konfluensi berita + chart lemah, keluarkan NO_TRADE/WAIT.",
      ].join("\n").slice(0, 1550);
    } catch (_) {
      return "[INDIKATOR CHART M15]\nGagal baca indikator lokal; gunakan data cTrader server.";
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

  async function buildStructuralFallback(sym, bridge) {
    try {
      let bars = [];
      const api = global.GFXC_PEPPERSTONE_CHART;
      if (api && typeof api.getLatestCandles === "function") {
        bars = extractCandles(api.getLatestCandles(sym, TIMEFRAME));
      }
      if (bars.length < 20 && typeof global.gfxcFetchOhlcCandles === "function") {
        const fetched = await global.gfxcFetchOhlcCandles(sym, TIMEFRAME, 120);
        if (Array.isArray(fetched)) bars = fetched;
      }
      if (bars.length < 20 || !global.GFXCChartLayers || typeof global.GFXCChartLayers.analyze !== "function") {
        return null;
      }

      const norm = [];
      for (let i = 0; i < bars.length - 1; i++) {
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

      const pivotLen = norm.length >= 90 ? 5 : 4;
      const res = global.GFXCChartLayers.analyze(norm, {
        pivotLeft: pivotLen,
        pivotRight: pivotLen,
        maxEvents: 5,
        maxOb: 4,
        maxFvg: 4,
        maxSndEach: 2,
        maxRbs: 2,
        layers: { smc: true, fvg: true, snr: true, snd: true, rbs: true, sbr: false },
      });
      if (!res || !res.ok) return null;

      const last = norm[norm.length - 1];
      const prev = norm[Math.max(0, norm.length - 6)];
      const entry = last.close;
      const snr = res.snr || {};
      const atr = toNum(res.atr) || Math.max(Math.abs(last.high - last.low), entry * 0.0015);
      const dec = DECIMALS[sym] || 2;
      const rrMul = Math.max(1, Math.min(5, Number(state.selectedRr) || 1));

      // Ambil bias berita KHUSUS pair terkait (hindari berita emas masuk ke BTC/USD)
      const pairNewsObj = bridge && bridge.pair_bias && bridge.pair_bias[sym] ? bridge.pair_bias[sym] : null;
      const newsBias = pairNewsObj
        ? (pairNewsObj.bias || "NEUTRAL")
        : ((sym === "XAU/USD" && bridge && bridge.news && bridge.news.bias) || "NEUTRAL");

      // Skor konfluensi terukur (Struktur + Momentum + Event SMC + Berita Pair)
      let score = 0;
      const reasons = [];
      if (res.trend === "bull") {
        score += 2;
        reasons.push("struktur M15 membentuk tren naik (bullish)");
      } else if (res.trend === "bear") {
        score -= 2;
        reasons.push("struktur M15 membentuk tren turun (bearish)");
      }

      if (last.close > prev.close) {
        score += 1;
        reasons.push("tekanan beli menguat di atas close " + prev.close.toFixed(dec));
      } else if (last.close < prev.close) {
        score -= 1;
        reasons.push("tekanan jual menekan di bawah close " + prev.close.toFixed(dec));
      }

      const lastEv = Array.isArray(res.events) && res.events.length ? res.events[res.events.length - 1] : null;
      if (lastEv && lastEv.type && lastEv.dir) {
        const evDirLow = String(lastEv.dir).toLowerCase();
        if (evDirLow.includes("bull")) {
          score += 1;
          reasons.push("terkonfirmasi " + lastEv.type + " bullish");
        } else if (evDirLow.includes("bear")) {
          score -= 1;
          reasons.push("terkonfirmasi " + lastEv.type + " bearish");
        }
      }

      if (newsBias === "BULLISH") score += 1;
      else if (newsBias === "BEARISH") score -= 1;

      const dir = score > 0 ? "BUY" : (score < 0 ? "SELL" : (last.close >= prev.close ? "BUY" : "SELL"));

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

      let newsClause = "sentimen berita " + sym.split("/")[0] + " masih netral";
      if (newsBias === "BULLISH" && dir === "BUY") newsClause = "sentimen berita mendukung arah naik";
      else if (newsBias === "BEARISH" && dir === "SELL") newsClause = "sentimen berita mendukung tekanan turun";
      else if (newsBias !== "NEUTRAL") newsClause = "struktur M15 lebih dominan dibanding berita yang berlawanan";

      const coreReason = reasons.length ? reasons.join(", ") : ("momentum M15 mengarah " + dir);
      const reasonText = "Reason: Arah " + dir + " karena " + coreReason + "; SL dijaga " + slNote + ", " + newsClause + ".";

      return {
        symbol: sym,
        timeframe: TIMEFRAME,
        direction: dir,
        direction_locked: dir,
        entry: Number(entry.toFixed(dec)),
        sl: Number(sl.toFixed(dec)),
        tp: Number(tp.toFixed(dec)),
        rr: rrMul,
        isLive: true,
        source: "Analisis M15",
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

    return {
      symbol: sym,
      timeframe: TIMEFRAME,
      direction: isLive ? dir : "WAIT",
      direction_locked: isLive ? dir : "NO_TRADE",
      entry,
      sl,
      tp,
      rr: Math.max(1, Math.min(5, Number(state.selectedRr) || 1)),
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

  function pushSignalsToDesk(list) {
    try {
      localStorage.setItem(STORE_SIG, JSON.stringify(list));
    } catch (_) {}
    try {
      global.dispatchEvent(new CustomEvent("gfxc:quick-signals", { detail: list }));
    } catch (_) {}
    list.forEach((sig) => {
      try {
        global.dispatchEvent(new CustomEvent("gfxc:unified-verdict", { detail: sig }));
      } catch (_) {}
    });
  }


  function getActiveLivePairs() {
    if (!state.active) return [];
    return PAIRS.filter((p) => state.verdicts[p] && state.verdicts[p].isLive);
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

  function updateLiveSignalKpi() {
    try {
      const valEl = findLiveSignalValueEl();
      if (!valEl) return;
      const livePairs = getActiveLivePairs();
      const shortNames = livePairs.map((p) => p.split("/")[0]);
      const nextText = shortNames.length > 0 ? shortNames.join(", ") + " Aktif" : "0 Aktif";
      if ((valEl.textContent || "").trim() !== nextText) {
        valEl.textContent = nextText;
      }
      const _hasLive = shortNames.length > 0;
      if (valEl.classList.contains("gf-pos") !== _hasLive) valEl.classList.toggle("gf-pos", _hasLive);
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

  function updateSentimentUi(verdict) {
    updateLiveSignalKpi();
    const el = document.getElementById("gfKpiSentiment");
    if (!el) return;
    if (!state.active || !verdict) {
      el.textContent = "Standby";
      el.className = "gf-kpi-val gf-num gf-accent";
      return;
    }
    const dir = verdict.direction || "WAIT";
    el.textContent = dir === "WAIT" ? "Netral" : dir;
    el.className = "gf-kpi-val gf-num " + (
      dir === "BUY" ? "gf-pos" : dir === "SELL" ? "gf-neg" : "gf-accent"
    );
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
    updateSentimentUi(state.verdicts["XAU/USD"] || null);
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
    state.startedAt = 0;
    state.expiresAt = 0;
    state.progress = "";
    state.status = "expired";
    state.message = "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.";
    state.verdicts = {};
    state.notes = {};
    saveSession();
    pushSignalsToDesk(buildWaitList());
    updateSentimentUi(null);
    if (!silent) renderBar();
  }

  function stopSession() {
    stopTicker();
    abortRun = true;
    runToken += 1;
    state.active = false;
    state.scanning = false;
    state.startedAt = 0;
    state.expiresAt = 0;
    state.progress = "";
    state.status = "stopped";
    state.message = "AI dimatikan. Tekan ON untuk sesi sinyal M15 baru.";
    state.verdicts = {};
    state.notes = {};
    saveSession();
    pushSignalsToDesk(buildWaitList());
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
    if (typeof global.runUnifiedAnalysis !== "function") {
      state.status = "error";
      state.message = "Engine analisis AI belum siap. Tunggu sebentar lalu tekan ON lagi.";
      renderBar();
      return;
    }

    abortRun = false;
    const myRun = ++runToken;
    state.active = false;
    state.scanning = true;
    state.status = "scanning";
    state.notes = {};
    state.verdicts = {};
    state.message = "Mengumpulkan berita Menu News & indikator M15...";
    renderBar();

    const newsText = collectNewsSummary();
    const results = [];
    const errors = [];

    const targetPairs = [state.selectedPair || PAIRS[0]];
    for (let i = 0; i < targetPairs.length; i++) {
      if (abortRun || myRun !== runToken) return;
      const sym = targetPairs[i];
      state.progress = targetPairs.length > 1 ? ((i + 1) + "/" + targetPairs.length) : sym;
      state.message = "Menganalisis " + sym + " M15 (News + Chart + cTrader) " + state.progress + "...";
      renderBar();

      const holidayReason = await detectHolidayClose(sym);
      if (abortRun || myRun !== runToken) return;
      if (holidayReason) {
        const closedSig = {
          symbol: sym,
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
        state.verdicts[sym] = closedSig;
        state.notes[sym] = closedSig.note;
        results.push(closedSig);
        continue;
      }

      const [bridge, chartCtx] = await Promise.all([
        fetchParallelBridge(),
        collectIndicatorContext(sym),
      ]);
      if (abortRun || myRun !== runToken) return;
      const parallelNews = formatParallelNews(bridge);
      const mergedNews = parallelNews ? (parallelNews + "\n\n" + newsText) : newsText;
      const combinedCtx = (mergedNews + "\n\n" + chartCtx).slice(0, 3450);
      let resp = null;
      try {
        resp = await global.runUnifiedAnalysis(sym, TIMEFRAME, combinedCtx);
      } catch (err) {
        resp = { ok: false, error: (err && err.message) || "Koneksi AI gagal." };
      }
      if (abortRun || myRun !== runToken) return;

      if (resp && resp.unified_verdict) {
        let norm = normalizeVerdict(resp.unified_verdict, sym);
        if (!norm.isLive) {
          const fb = await buildStructuralFallback(sym, bridge);
          if (fb) norm = fb;
        }
        state.verdicts[sym] = norm;
        if (norm.note) state.notes[sym] = norm.note;
        results.push(norm);
      } else {
        const errMsg = (resp && (resp.error || resp.message)) ? String(resp.error || resp.message) : (resp === null ? "Sesi/Anon key tidak terbaca (return null)" : "Status " + (resp && resp.status || "?") + " — tidak ada unified_verdict");
        errors.push(sym + ": " + errMsg.slice(0, 70));
        results.push({
          symbol: sym,
          timeframe: TIMEFRAME,
          direction: "WAIT",
          direction_locked: "NO_TRADE",
          entry: null,
          sl: null,
          tp: null,
          rr: Math.max(1, Math.min(5, Number(state.selectedRr) || 1)),
          isLive: false,
        });
      }
    }

    if (abortRun || myRun !== runToken) return;
    state.scanning = false;
    state.progress = "";

    const gotAny = Object.keys(state.verdicts).length > 0;
    if (!gotAny) {
      state.active = false;
      state.status = "error";
      state.message = errors.length ? errors[0] : "AI belum mengembalikan sinyal. Tetap OFF.";
      saveSession();
      renderBar();
      return;
    }

    state.startedAt = Date.now();
    state.expiresAt = state.startedAt + DURATION_MS;
    state.active = true;
    state.status = "active";

    const holidaySig = results.find((r) => r.direction === "NO TRADE" && /Tutup mendadak|Market tutup/i.test(r.source || ""));
    const liveCount = results.filter((r) => r.isLive).length;
    const summaryPart = holidaySig
      ? "No trade • " + holidaySig.source
      : liveCount > 0
      ? "Sinyal " + results.filter((r) => r.isLive).map((r) => r.symbol).join(", ") + " • aktif"
      : "Hasil konsensus WAIT • belum ada setup valid — otomatis OFF saat timer habis.";
    state.message = errors.length ? summaryPart + " (" + errors[0] + ")" : summaryPart;

    saveSession();
    pushSignalsToDesk(results);
    updateSentimentUi(state.verdicts["XAU/USD"] || results[0] || null);
    startTicker();
    renderBar();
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
        const updated = Object.assign({}, cur, { tp: newTp, rr: cleanRr });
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
    if (state.active) saveSession();
    pushSignalsToDesk(list);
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


  function syncActiveRowDom() {
    const active = state.selectedPair || PAIRS[0];
    const sig = state.verdicts && state.verdicts[active];
    if (!sig) return;
    if (sig.direction === "NO TRADE" && /Tutup mendadak|Market tutup/i.test(sig.source || "")) {
      document.querySelectorAll(".gfxc-hd-row").forEach((row) => {
        const pairEl = row.querySelector(".gfxc-hd-pair");
        if (!pairEl || pairEl.textContent.trim().toUpperCase() !== active) return;
        const dirEl = row.querySelector(".gfxc-hd-dir");
        if (dirEl) {
          dirEl.textContent = "NO TRADE";
          dirEl.classList.remove("gfxc-hd-dir--buy", "gfxc-hd-dir--sell");
          dirEl.classList.add("gfxc-hd-dir--wait");
        }
        const noteEl = row.querySelector(".gfxc-hd-note");
        if (noteEl) noteEl.textContent = sig.source;
      });
      return;
    }
    if (!sig.isLive || sig.entry == null || sig.sl == null || sig.tp == null) return;
    const dec = DECIMALS[active] || 2;
    const fmt = (v) => (v != null && Number.isFinite(Number(v)) ? Number(v).toFixed(dec) : "—");
    document.querySelectorAll(".gfxc-hd-row").forEach((row) => {
      const pairEl = row.querySelector(".gfxc-hd-pair");
      if (!pairEl || pairEl.textContent.trim().toUpperCase() !== active) return;
      const dirEl = row.querySelector(".gfxc-hd-dir");
      if (dirEl) {
        dirEl.textContent = sig.direction;
        dirEl.classList.remove("gfxc-hd-dir--wait", "gfxc-hd-dir--buy", "gfxc-hd-dir--sell");
        dirEl.classList.add(sig.direction === "BUY" ? "gfxc-hd-dir--buy" : "gfxc-hd-dir--sell");
      }
      const noteEl = row.querySelector(".gfxc-hd-note");
      if (noteEl) noteEl.textContent = sig.source || "STRUKTUR M15";
      const html = row.innerHTML
        .replace(/E\s*[-—–]\s*(?=<|\s|$)/g, "E " + fmt(sig.entry) + " ")
        .replace(/SL\s*[-—–]\s*(?=<|\s|$)/g, "SL " + fmt(sig.sl) + " ")
        .replace(/TP\s*[-—–]\s*(?=<|\s|$)/g, "TP " + fmt(sig.tp) + " ");
      if (html !== row.innerHTML) row.innerHTML = html;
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
      if (state.scanning) return;
      if (state.active) stopSession();
      else startSession();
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
  function restoreM15IfNeeded() {
    if (!state.active) return;
    if (Date.now() >= state.expiresAt) return;
    const active = state.selectedPair || PAIRS[0];
    const sig = state.verdicts && state.verdicts[active];
    if (!sig || !sig.isLive) return;
    const row = Array.from(document.querySelectorAll(".gfxc-hd-row")).find((r) => {
      const pEl = r.querySelector(".gfxc-hd-pair");
      return pEl && pEl.textContent.trim().toUpperCase() === active;
    });
    if (row && /WAIT|Menunggu data real/i.test(row.textContent || "")) {
      rehydrateSignalsFromState();
      syncActiveRowDom();
    }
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
    } else if (state.active) {
      const left = Math.max(0, state.expiresAt - Date.now());
      const pct = Math.max(0, Math.min(100, (left / DURATION_MS) * 100));
      barEl.classList.add("is-on");
      ui.btn.classList.add("is-on");
      ui.title.textContent = "AI M15 ON \u2022 " + formatCountdown(left);
      ui.btn.textContent = "OFF";
      ui.btn.setAttribute("aria-pressed", "true");
      ui.fill.style.width = pct.toFixed(1) + "%";
    } else {
      if (state.status === "error") barEl.classList.add("is-err");
      ui.title.textContent = state.status === "expired"
        ? "Selesai 15m \u2022 Auto OFF"
        : "AI M15: OFF";
      ui.btn.textContent = "ON";
      ui.btn.setAttribute("aria-pressed", "false");
      ui.fill.style.width = "0%";
    }

    const _livePairs = getActiveLivePairs();
    if (state.active && _livePairs.length > 0 && !/No trade/i.test(state.message || "")) {
      ui.msg.textContent = "Sinyal " + _livePairs.join(", ") + " • aktif";
    } else {
      ui.msg.textContent = state.message || "";
    }
    updateLiveSignalKpi();
    enhanceMarketSummary();

    const _activeSym = state.selectedPair || PAIRS[0];
    const _noteSyms = state.notes[_activeSym] ? [_activeSym] : PAIRS.filter((p) => state.notes[p]);
    const noteParts = _noteSyms
      .map((p) => formatCleanReason(p, state.notes[p], state.verdicts[p]))
      .filter(Boolean);
    if (state.active && noteParts.length) {
      ui.note.style.display = "block";
      ui.note.textContent = noteParts.join(" | ").slice(0, 480);
    } else {
      ui.note.style.display = "none";
      ui.note.textContent = "";
    }
  }

  function boot() {
    loadSession();
    const syncMount = () => {
      enhanceMarketSummary();
      updateLiveSignalKpi();
      if (ensureBarMounted()) {
        applyPairFilter();
        renderBar();
      }
    };
    syncMount();
    if (typeof MutationObserver !== "undefined" && document.body) {
      const obs = new MutationObserver(() => {
        const hasRow = Boolean(document.querySelector(".gfxc-hd-row"));
        if (hasRow && (!barEl || !barEl.isConnected)) {
          syncMount();
        } else if (hasRow) {
          applyPairFilter();
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
    setInterval(syncMount, 2500);
  }

  global.GFXCAiSession = {
    isActive: () => state.active,
    getActivePairs: () => getActiveLivePairs(),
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
