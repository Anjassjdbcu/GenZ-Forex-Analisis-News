/* GenZ Forex — Home Desk Module (Opsi 3: Watchlist + Lot Calc) */
(function (global) {
  "use strict";

  const STORE_CALC = "gfxc_risk_calc_v1";
  const STORE_SIG = "gfxc_quick_signals_v1";

  const PAIRS = {
    "XAU/USD": { dec: 2, pipSize: 0.1, pipVal: 10, unit: "pips", sl: 50 },
    "EUR/USD": { dec: 4, pipSize: 0.0001, pipVal: 10, unit: "pips", sl: 20 },
    "GBP/USD": { dec: 4, pipSize: 0.0001, pipVal: 10, unit: "pips", sl: 25 },
    "USD/JPY": {
      dec: 3, pipSize: 0.01, pipVal: 6.67,
      unit: "pips", sl: 25, jpyDynamic: true,
    },
    "XAG/USD": { dec: 3, pipSize: 0.01, pipVal: 50, unit: "pips", sl: 30 },
    "BTC/USD": { dec: 2, pipSize: 1, pipVal: 1, unit: "poin", sl: 500 },
  };

  const DEFAULT_SIGNALS = [
    { symbol: "XAU/USD", direction: "WAIT", timeframe: "M15", rr: 1 },
    { symbol: "EUR/USD", direction: "WAIT", timeframe: "M15", rr: 1 },
    { symbol: "BTC/USD", direction: "WAIT", timeframe: "M15", rr: 1 },
  ];

  const state = {
    sigEl: null,
    calcEl: null,
    bound: false,
    signals: DEFAULT_SIGNALS.slice(),
    calc: {
      symbol: "XAU/USD",
      balance: 1000,
      riskPct: 1.0,
      sl: 50,
      rr: 2,
      refPrice: 0,
    },
  };

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normSym(raw) {
    const clean = String(raw || "").toUpperCase().replace(/[^A-Z0-9/]/g, "");
    if (PAIRS[clean]) return clean;
    const flat = clean.replace(/\//g, "");
    if (flat.length === 6) {
      const s = flat.slice(0, 3) + "/" + flat.slice(3);
      if (PAIRS[s]) return s;
    }
    return "XAU/USD";
  }

  function num(v, fb) {
    const n = parseFloat(String(v == null ? "" : v).replace(/,/g, ""));
    return Number.isFinite(n) ? n : fb;
  }

  function fmtPrice(v, dec) {
    const n = Number(v);
    if (!Number.isFinite(n) || n <= 0) return "—";
    return n.toLocaleString("en-US", {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    });
  }

  function fmtMoney(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return "$0.00";
    return "$" + n.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  function fmtRr(rr) {
    const n = Number(rr);
    if (!Number.isFinite(n) || n <= 0) return "—";
    const s = Number.isInteger(n) ? String(n) : n.toFixed(1);
    return "1:" + s;
  }

  function normSignal(item) {
    if (!item || typeof item !== "object") return null;
    const symbol = normSym(item.symbol || item.pair);
    const dirRaw = String(
      item.direction || item.action || item.signal || item.bias || "WAIT"
    ).toUpperCase();
    let direction = "WAIT";
    if (dirRaw.includes("BUY") || dirRaw.includes("BULL")) direction = "BUY";
    else if (dirRaw.includes("SELL") || dirRaw.includes("BEAR")) {
      direction = "SELL";
    }
    const cfg = PAIRS[symbol] || PAIRS["XAU/USD"];
    const entry = num(item.entry, 0);
    const sl = num(item.sl || item.stopLoss, 0);
    const tp = num(item.tp || item.takeProfit, 0);
    let rr = num(item.rr, 0);
    if (!rr && entry > 0 && sl > 0 && tp > 0 && entry !== sl) {
      rr = Math.abs(tp - entry) / Math.abs(entry - sl);
    }
    const isLive = direction === "BUY" || direction === "SELL";
    let tpPips = num(item.tpPips ?? item.tp_pips, 0);
    if ((!tpPips || tpPips <= 0) && isLive && entry > 0 && tp > 0 && cfg.pipSize > 0) {
      tpPips = Math.round(Math.abs(tp - entry) / cfg.pipSize);
    }
    let slPips = num(item.slPips ?? item.sl_pips, 0);
    if ((!slPips || slPips <= 0) && isLive && entry > 0 && sl > 0 && cfg.pipSize > 0) {
      slPips = Math.round(Math.abs(entry - sl) / cfg.pipSize);
    }
    const rawAcc = num(item.accuracy ?? item.confidence ?? item.win_prob, 0);
    const accNorm = rawAcc > 0 && rawAcc <= 1 ? Math.round(rawAcc * 100) : Math.round(rawAcc);
    const accuracy = (isLive && accNorm > 0 && accNorm <= 100) ? Math.max(1, Math.min(95, accNorm)) : 0;
    return {
      symbol,
      direction,
      entry,
      sl,
      tp,
      rr: rr > 0 ? rr : 2,
      tpPips: isLive && tpPips > 0 ? Math.round(tpPips) : 0,
      slPips: isLive && slPips > 0 ? Math.round(slPips) : 0,
      accuracy,
      note: typeof item.note === "string" ? item.note : "",
      timeframe: String(item.timeframe || item.tf || "M15").toUpperCase(),
      isLive,
    };
  }

  function loadStored() {
    try {
      const c = JSON.parse(global.localStorage.getItem(STORE_CALC) || "null");
      if (c && typeof c === "object") {
        state.calc.symbol = normSym(c.symbol);
        state.calc.balance = Math.max(0, num(c.balance, 1000));
        state.calc.riskPct = Math.max(0, Math.min(25, num(c.riskPct, 1.0)));
        state.calc.sl = Math.max(0, num(c.sl, PAIRS[state.calc.symbol].sl));
        state.calc.rr = Math.max(0.5, num(c.rr, 2));
        state.calc.refPrice = Math.max(0, num(c.refPrice, 0));
      }
      const s = JSON.parse(global.localStorage.getItem(STORE_SIG) || "null");
      if (Array.isArray(s) && s.length) {
        const cleaned = s.map(normSignal).filter(Boolean).slice(0, 4);
        if (cleaned.length) state.signals = cleaned;
      }
    } catch (_) {
      // Abaikan jika storage terkunci
    }
    if (Array.isArray(global.__GFXC_QUICK_SIGNALS__)) {
      const cleaned = global.__GFXC_QUICK_SIGNALS__
        .map(normSignal)
        .filter(Boolean)
        .slice(0, 4);
      if (cleaned.length) state.signals = cleaned;
    } else if (global.__GFXC_UNIFIED_VERDICT__) {
      ingestVerdict(global.__GFXC_UNIFIED_VERDICT__, true);
    }
  }

  function saveCalc() {
    try {
      global.localStorage.setItem(STORE_CALC, JSON.stringify(state.calc));
    } catch (_) {}
  }

  function hasSigLevels(s) {
    return Boolean(s && num(s.entry, 0) > 0 && num(s.sl, 0) > 0 && num(s.tp, 0) > 0);
  }

  function isSessionProtected() {
    try {
      const api = global.GFXCAiSession;
      if (api) {
        if (typeof api.isActive === "function" && api.isActive()) return true;
        if (typeof api.getState === "function") {
          const st = api.getState();
          if (st && (st.active || st.status === "expired")) return true;
        }
      }
    } catch (_) {}
    try {
      const raw = JSON.parse(global.localStorage.getItem("gfxc_ai_session_v1") || "null");
      if (raw && (raw.active || raw.status === "expired")) return true;
    } catch (_) {}
    return false;
  }

  function mergeOneSignal(prev, parsed, opts) {
    const o = opts || {};
    if (prev && prev.isLive && hasSigLevels(prev)) {
      if (!parsed.isLive) {
        if (!o.allowClear && isSessionProtected()) return prev;
        if (!o.allowClear) return prev;
      } else if (!hasSigLevels(parsed)) {
        if (parsed.direction === prev.direction) {
          return Object.assign({}, parsed, {
            entry: prev.entry,
            sl: prev.sl,
            tp: prev.tp,
            rr: parsed.rr || prev.rr,
            tpPips: parsed.tpPips || prev.tpPips,
            slPips: parsed.slPips || prev.slPips,
            accuracy: parsed.accuracy || prev.accuracy,
            note: parsed.note || prev.note,
            timeframe: "M15",
          });
        }
        return prev;
      }
    }
    return Object.assign({}, parsed, { timeframe: "M15" });
  }

  function ingestVerdict(v, silent) {
    /* GFXC_M15_LOCK_GUARD */
    if (!v || typeof v !== "object") return;
    const rawTf = String(v.timeframe || v.tf || "").trim().toUpperCase();
    if (rawTf && rawTf !== "M15") return;
    if (!rawTf) {
      const activeChartTf = String(global.__GFXC_ACTIVE_TF__ || "").trim().toUpperCase();
      if (isSessionProtected() || (activeChartTf && activeChartTf !== "M15")) return;
    }
    const parsed = normSignal(Object.assign({}, v, { timeframe: "M15" }));
    if (!parsed) return;
    const prevIdx = state.signals.findIndex((x) => x.symbol === parsed.symbol);
    const prev = prevIdx >= 0 ? state.signals[prevIdx] : null;
    const merged = mergeOneSignal(prev, parsed, { allowClear: false });
    if (merged === prev && prev) return;
    if (prevIdx >= 0) state.signals[prevIdx] = merged;
    else if (state.signals.length < 4) state.signals.push(merged);
    else return;
    try {
      global.localStorage.setItem(STORE_SIG, JSON.stringify(state.signals));
    } catch (_) {}
    if (!silent) renderSignals();
  }

  function computeRisk() {
    const cfg = PAIRS[state.calc.symbol] || PAIRS["XAU/USD"];
    const bal = Math.max(0, num(state.calc.balance, 0));
    const pct = Math.max(0, Math.min(25, num(state.calc.riskPct, 0)));
    const sl = Math.max(0, num(state.calc.sl, 0));
    const rr = Math.max(0.5, num(state.calc.rr, 2));
    const pipVal = cfg.jpyDynamic && state.calc.refPrice > 0
      ? 1000 / state.calc.refPrice
      : cfg.pipVal;
    const budget = bal * (pct / 100);
    if (bal <= 0 || pct <= 0 || sl <= 0 || pipVal <= 0) {
      return {
        cfg, pipVal, budget, lot: 0, riskUsd: 0, profitUsd: 0,
        underMin: false, invalid: true,
      };
    }
    const rawLot = budget / (sl * pipVal);
    // Bulat ke bawah dengan epsilon agar 0.02 tepat tidak turun jadi 0.01
    const lot = Math.floor((rawLot + 1e-9) * 100) / 100;
    const underMin = rawLot > 0 && lot < 0.01;
    const riskUsd = lot * sl * pipVal;
    const profitUsd = riskUsd * rr;
    return {
      cfg, pipVal, budget, lot, riskUsd, profitUsd,
      underMin, invalid: false,
    };
  }

  function renderSignals() {
    if (!global.__gfxcHdSessBound && typeof global.addEventListener === "function") {
      global.__gfxcHdSessBound = true;
      global.addEventListener("gfxc:session-state", () => {
        try { renderSignals(); } catch (_) {}
      });
    }
    if (!state.sigEl) return;
    const _sessApi = global.GFXCAiSession;
    const _sessOn = !_sessApi || typeof _sessApi.isActive !== "function" || _sessApi.isActive();
    const activeCount = _sessOn ? state.signals.filter((s) => s.isLive).length : 0;
    const badgeCls = activeCount > 0
      ? "gfxc-hd-pill"
      : "gfxc-hd-pill gfxc-hd-pill--idle";
    const badgeTxt = activeCount > 0
      ? "LIVE \u2022 " + activeCount + " AKTIF"
      : "STANDBY \u2022 " + state.signals.length + " PAIR";
    const tf = state.signals[0] ? state.signals[0].timeframe : "M15";

    const rowsHtml = state.signals.map((sig, i) => {
      const cfg = PAIRS[sig.symbol] || PAIRS["XAU/USD"];
      const dirCls = sig.direction === "BUY"
        ? "gfxc-hd-dir--buy"
        : sig.direction === "SELL"
          ? "gfxc-hd-dir--sell"
          : "gfxc-hd-dir--wait";
      const calcTpPips = sig.tpPips > 0
        ? sig.tpPips
        : (sig.isLive && sig.entry > 0 && sig.tp > 0 && cfg.pipSize > 0
          ? Math.round(Math.abs(sig.tp - sig.entry) / cfg.pipSize)
          : 0);
      const accCls = sig.accuracy >= 70 ? "gfxc-hd-acc gfxc-hd-acc--hi" : "gfxc-hd-acc";
      const metaChips = sig.isLive
        ? ((sig.accuracy > 0 ? '<span class="' + accCls + '">Akurasi ' + esc(sig.accuracy) + "%</span>" : "")
          + (calcTpPips > 0 ? '<span class="gfxc-hd-tp-pips">TP ' + esc(calcTpPips.toLocaleString("en-US")) + " Pips</span>" : ""))
        : '<span class="gfxc-hd-note">Menunggu data real</span>';
      const eStr = fmtPrice(sig.entry, cfg.dec);
      const slStr = fmtPrice(sig.sl, cfg.dec);
      const tpStr = fmtPrice(sig.tp, cfg.dec);
      return (
        '<button type="button" class="gfxc-hd-row" data-sig-idx="' + i + '">'
        + '<div class="gfxc-hd-row-top">'
        + '<span class="gfxc-hd-pair">' + esc(sig.symbol) + "</span>"
        + '<span class="gfxc-hd-dir ' + dirCls + '">'
        + esc(sig.direction) + "</span>"
        + metaChips
        + "</div>"
        + '<div class="gfxc-hd-metrics">'
        + '<span class="gfxc-hd-m"><span class="gfxc-hd-m-lbl">E</span>'
        + esc(eStr) + "</span>"
        + '<span class="gfxc-hd-m gfxc-hd-sl">'
        + '<span class="gfxc-hd-m-lbl">SL</span>' + esc(slStr) + "</span>"
        + '<span class="gfxc-hd-m gfxc-hd-tp">'
        + '<span class="gfxc-hd-m-lbl">TP</span>' + esc(tpStr) + "</span>"
        + '<span class="gfxc-hd-rr">' + esc(fmtRr(sig.rr)) + "</span>"
        + "</div>"
        + "</button>"
      );
    }).join("");

    state.sigEl.innerHTML =
      '<div class="gfxc-hd-card" aria-label="Sinyal Cepat">'
      + '<div class="gfxc-hd-head">'
      + '<h3 class="gfxc-hd-title">Sinyal Cepat</h3>'
      + '<div class="gfxc-hd-badges">'
      + '<span class="' + badgeCls + '"><span class="gfxc-hd-dot"></span>'
      + esc(badgeTxt) + "</span>"
      + '<span class="gfxc-hd-tf">' + esc(tf) + "</span>"
      + "</div></div>"
      + '<div class="gfxc-hd-list">' + rowsHtml + "</div>"
      + "</div>";
  }

  function updateCalcReadout() {
    if (!state.calcEl) return;
    const r = computeRisk();
    const lotEl = state.calcEl.querySelector("[data-hd-lot]");
    const riskEl = state.calcEl.querySelector("[data-hd-risk]");
    const profEl = state.calcEl.querySelector("[data-hd-prof]");
    const warnEl = state.calcEl.querySelector("[data-hd-warn]");
    const unitEl = state.calcEl.querySelector("[data-hd-unit]");
    const metaEl = state.calcEl.querySelector("[data-hd-meta]");

    if (unitEl) unitEl.textContent = r.cfg.unit;
    if (lotEl) {
      lotEl.textContent = r.lot.toFixed(2) + " LOT";
      lotEl.classList.toggle("gfxc-hd-lot-val--warn", r.underMin);
    }
    if (riskEl) {
      riskEl.textContent = fmtMoney(r.underMin ? r.budget : r.riskUsd);
    }
    if (profEl) {
      profEl.textContent = fmtMoney(r.profitUsd);
    }
    if (warnEl) {
      if (r.underMin) {
        warnEl.hidden = false;
        warnEl.textContent =
          "Di bawah min. 0.01 lot untuk batas risiko "
          + fmtMoney(r.budget) + ".";
      } else {
        warnEl.hidden = true;
        warnEl.textContent = "";
      }
    }
    if (metaEl) {
      const approx = r.cfg.jpyDynamic && state.calc.refPrice <= 0 ? "~" : "";
      metaEl.textContent =
        "Nilai/" + (r.cfg.unit === "poin" ? "poin" : "pip")
        + " " + approx + fmtMoney(r.pipVal)
        + " \u2022 " + fmtRr(state.calc.rr);
    }
    global.__GFXC_RISK_CALC__ = {
      symbol: state.calc.symbol,
      balance: state.calc.balance,
      riskPct: state.calc.riskPct,
      sl: state.calc.sl,
      unit: r.cfg.unit,
      lot: r.lot,
      riskUsd: r.riskUsd,
      profitUsd: r.profitUsd,
      rr: state.calc.rr,
    };
  }

  function renderCalc() {
    if (!state.calcEl) return;
    const cfg = PAIRS[state.calc.symbol] || PAIRS["XAU/USD"];
    const opts = Object.keys(PAIRS).map((sym) => {
      const sel = sym === state.calc.symbol ? " selected" : "";
      return '<option value="' + esc(sym) + '"' + sel + ">"
        + esc(sym) + "</option>";
    }).join("");

    state.calcEl.innerHTML =
      '<div class="gfxc-hd-card" aria-label="Kalkulator Lot dan Risiko">'
      + '<div class="gfxc-hd-head">'
      + '<h3 class="gfxc-hd-title">Kalkulator Lot &amp; Risiko</h3>'
      + '<div class="gfxc-hd-select-wrap">'
      + '<select class="gfxc-hd-select" data-hd-pair '
      + 'aria-label="Pilih Pair">' + opts + "</select>"
      + '<svg class="gfxc-hd-caret" width="12" height="12" '
      + 'viewBox="0 0 24 24" fill="none" stroke="currentColor" '
      + 'stroke-width="2.2"><path d="M6 9l6 6 6-6"/></svg>'
      + "</div></div>"
      + '<div class="gfxc-hd-grid">'
      + '<label class="gfxc-hd-field">'
      + '<span class="gfxc-hd-label">Saldo</span>'
      + '<span class="gfxc-hd-input-wrap">'
      + '<span class="gfxc-hd-affix">$</span>'
      + '<input class="gfxc-hd-input" type="number" inputmode="decimal" '
      + 'min="0" step="any" data-hd-bal value="' + esc(state.calc.balance)
      + '" aria-label="Saldo Akun USD">'
      + "</span></label>"
      + '<label class="gfxc-hd-field">'
      + '<span class="gfxc-hd-label">Risiko</span>'
      + '<span class="gfxc-hd-input-wrap">'
      + '<input class="gfxc-hd-input" type="number" inputmode="decimal" '
      + 'min="0.1" max="25" step="0.1" data-hd-pct value="'
      + esc(state.calc.riskPct) + '" aria-label="Risiko Persen">'
      + '<span class="gfxc-hd-affix">%</span>'
      + "</span></label>"
      + '<label class="gfxc-hd-field">'
      + '<span class="gfxc-hd-label">Stop Loss</span>'
      + '<span class="gfxc-hd-input-wrap">'
      + '<input class="gfxc-hd-input" type="number" inputmode="decimal" '
      + 'min="1" step="any" data-hd-sl value="' + esc(state.calc.sl)
      + '" aria-label="Jarak Stop Loss">'
      + '<span class="gfxc-hd-affix" data-hd-unit>' + esc(cfg.unit)
      + "</span></span></label>"
      + "</div>"
      + '<div class="gfxc-hd-readout" data-hd-readout>'
      + '<div class="gfxc-hd-lot-col">'
      + '<span class="gfxc-hd-lot-lbl">Lot Optimal</span>'
      + '<span class="gfxc-hd-lot-val notranslate" translate="no" data-hd-lot>0.00 LOT</span>'
      + "</div>"
      + '<div class="gfxc-hd-stats">'
      + '<span>Risiko Maks: <strong data-hd-risk>$0.00</strong></span>'
      + '<span>Est. Profit: <strong data-hd-prof>$0.00</strong></span>'
      + "</div></div>"
      + '<p class="gfxc-hd-warn" data-hd-warn hidden></p>'
      + '<div class="gfxc-hd-foot">'
      + '<span class="gfxc-hd-meta" data-hd-meta></span>'
      + '<button type="button" class="gfxc-hd-sync" data-hd-sync>'
      + '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" '
      + 'stroke="currentColor" stroke-width="2">'
      + '<circle cx="12" cy="12" r="7"/>'
      + '<path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'
      + '<circle cx="12" cy="12" r="1.5"/></svg>'
      + '<span data-hd-sync-txt>Sync Chart</span></button>'
      + "</div></div>";

    updateCalcReadout();
  }

  function applySignalToCalc(sig) {
    if (!sig) return;
    const cfg = PAIRS[sig.symbol] || PAIRS["XAU/USD"];
    state.calc.symbol = sig.symbol;
    state.calc.rr = sig.rr > 0 ? sig.rr : 2;
    if (sig.entry > 0) state.calc.refPrice = sig.entry;
    if (sig.entry > 0 && sig.sl > 0 && sig.entry !== sig.sl) {
      const dist = Math.abs(sig.entry - sig.sl) / cfg.pipSize;
      state.calc.sl = Math.max(1, Math.round(dist * 10) / 10);
    } else {
      state.calc.sl = cfg.sl;
    }
    saveCalc();
    renderCalc();
    const box = state.calcEl && state.calcEl.querySelector("[data-hd-readout]");
    if (box) {
      box.classList.add("gfxc-hd-readout--pulse");
      setTimeout(() => box.classList.remove("gfxc-hd-readout--pulse"), 600);
    }
  }

  function bindEvents() {
    if (state.bound) return;
    state.bound = true;

    if (state.sigEl) {
      state.sigEl.addEventListener("click", (ev) => {
        const btn = ev.target.closest("[data-sig-idx]");
        if (!btn) return;
        const idx = parseInt(btn.getAttribute("data-sig-idx"), 10);
        applySignalToCalc(state.signals[idx]);
      });
    }

    if (state.calcEl) {
      state.calcEl.addEventListener("change", (ev) => {
        if (ev.target.matches("[data-hd-pair]")) {
          const sym = normSym(ev.target.value);
          state.calc.symbol = sym;
          state.calc.sl = PAIRS[sym].sl;
          state.calc.refPrice = 0;
          saveCalc();
          updateCalcReadout();
          const slIn = state.calcEl.querySelector("[data-hd-sl]");
          if (slIn) slIn.value = String(state.calc.sl);
        }
      });

      state.calcEl.addEventListener("input", (ev) => {
        if (ev.target.matches("[data-hd-bal]")) {
          state.calc.balance = Math.max(0, num(ev.target.value, 0));
        } else if (ev.target.matches("[data-hd-pct]")) {
          state.calc.riskPct = Math.max(0, Math.min(25, num(ev.target.value, 0)));
        } else if (ev.target.matches("[data-hd-sl]")) {
          state.calc.sl = Math.max(0, num(ev.target.value, 0));
        } else {
          return;
        }
        saveCalc();
        updateCalcReadout();
      });

      state.calcEl.addEventListener("click", (ev) => {
        const btn = ev.target.closest("[data-hd-sync]");
        if (!btn) return;
        saveCalc();
        updateCalcReadout();
        global.dispatchEvent(new CustomEvent("gfxc:risk-sync", {
          detail: global.__GFXC_RISK_CALC__,
        }));
        const txt = btn.querySelector("[data-hd-sync-txt]");
        btn.classList.add("gfxc-hd-sync--ok");
        if (txt) txt.textContent = "Tersinkron";
        setTimeout(() => {
          btn.classList.remove("gfxc-hd-sync--ok");
          if (txt) txt.textContent = "Sync Chart";
        }, 1500);
      });
    }

    global.addEventListener("gfxc:unified-verdict", (ev) => {
      if (ev && ev.detail) ingestVerdict(ev.detail, false);
    });
    global.addEventListener("gfxc:quick-signals", (ev) => {
      if (ev && Array.isArray(ev.detail)) {
        global.gfxcSetQuickSignals(ev.detail);
      }
    });
  }

  global.gfxcSetQuickSignals = function (list, opts) {
    if (!Array.isArray(list)) return;
    const o = opts || {};
    const prevJson = JSON.stringify(state.signals);
    let next;
    if (o.replace) {
      const cleaned = list
        .map((item) => normSignal(item && typeof item === "object" ? Object.assign({}, item, { timeframe: "M15" }) : item))
        .filter(Boolean)
        .slice(0, 4);
      next = cleaned.length ? cleaned : DEFAULT_SIGNALS.slice();
    } else {
      const order = [];
      const map = {};
      const seed = (Array.isArray(state.signals) && state.signals.length ? state.signals : DEFAULT_SIGNALS);
      seed.forEach((s) => {
        if (!s || !s.symbol) return;
        const sym = normSym(s.symbol);
        if (!map[sym]) order.push(sym);
        map[sym] = s;
      });
      DEFAULT_SIGNALS.forEach((d) => {
        if (!map[d.symbol]) {
          order.push(d.symbol);
          map[d.symbol] = Object.assign({}, d);
        }
      });
      list.forEach((raw) => {
        if (!raw || typeof raw !== "object") return;
        const rawTf = String(raw.timeframe || raw.tf || "").trim().toUpperCase();
        if (rawTf && rawTf !== "M15") return;
        const parsed = normSignal(Object.assign({}, raw, { timeframe: "M15" }));
        if (!parsed) return;
        const prev = map[parsed.symbol] || null;
        if (!prev && order.length < 4) order.push(parsed.symbol);
        if (map[parsed.symbol] !== undefined || order.indexOf(parsed.symbol) !== -1) {
          map[parsed.symbol] = mergeOneSignal(prev, parsed, { allowClear: Boolean(o.allowClear) });
        }
      });
      next = order.slice(0, 4).map((sym) => map[sym]).filter(Boolean);
      if (!next.length) next = DEFAULT_SIGNALS.slice();
    }
    state.signals = next;
    try {
      global.localStorage.setItem(STORE_SIG, JSON.stringify(next));
    } catch (_) {}
    const nextJson = JSON.stringify(next);
    const domCorrupt = Boolean(
      state.sigEl
      && next.some((s) => s.isLive && hasSigLevels(s))
      && /Menunggu data real/i.test(state.sigEl.textContent || "")
    );
    if (o.replace || o.allowClear || prevJson !== nextJson || domCorrupt || !state.sigEl || !state.sigEl.querySelector(".gfxc-hd-row")) {
      renderSignals();
    }
  };

  global.gfxcMountHomeDesk = function (opts) {
    const o = opts || {};
    state.sigEl = o.signalsEl
      || document.querySelector("[data-gfxc-quick-signals]");
    state.calcEl = o.calcEl
      || document.querySelector("[data-gfxc-lot-calc]");
    if (!state.sigEl && !state.calcEl) return false;
    if (typeof document !== "undefined" && !document.getElementById("gfxcHdMetaStyles")) {
      const st = document.createElement("style");
      st.id = "gfxcHdMetaStyles";
      st.textContent = [
        ".gfxc-hd-row-top{flex-wrap:wrap;row-gap:4px;}",
        ".gfxc-hd-acc{display:inline-flex;align-items:center;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:700;line-height:1.2;font-variant-numeric:tabular-nums;white-space:nowrap;border:1px solid rgba(234,179,8,.32);background:rgba(234,179,8,.10);color:#fde047;}",
        ".gfxc-hd-acc--hi{border-color:rgba(16,185,129,.34);background:rgba(16,185,129,.12);color:#6ee7b7;}",
        ".gfxc-hd-tp-pips{display:inline-flex;align-items:center;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:700;line-height:1.2;font-variant-numeric:tabular-nums;white-space:nowrap;border:1px solid rgba(56,189,248,.28);background:rgba(56,189,248,.10);color:#bae6fd;}",
      ].join("");
      document.head.appendChild(st);
    }
    loadStored();
    renderSignals();
    renderCalc();
    bindEvents();
    return true;
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      global.gfxcMountHomeDesk();
    });
  } else {
    global.gfxcMountHomeDesk();
  }
})(window);
