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

      let sentLbl = "\u2014 WAIT";
      let sentCls = "";
      let barCls = "";
      let barW = 0;

      if (d.buyPct != null) {
        if (d.buyPct >= 50) {
          sentLbl = d.buyPct + "% BUY";
          sentCls = "gfxc-ms-sent-lbl--up";
          barCls = isActive ? "gfxc-ms-bar-fill--active" : "gfxc-ms-bar-fill--up";
          barW = d.buyPct;
        } else {
          const sellPct = 100 - d.buyPct;
          sentLbl = sellPct + "% SELL";
          sentCls = "gfxc-ms-sent-lbl--down";
          barCls = "gfxc-ms-bar-fill--down";
          barW = sellPct;
        }
      }

      return (
        '<button type="button" class="gfxc-ms-tile'
        + (isActive ? " is-active" : "") + '" '
        + 'data-ms-sym="' + esc(sym) + '" '
        + 'aria-pressed="' + (isActive ? "true" : "false") + '">'
        + '<div class="gfxc-ms-top">'
        + '<span class="gfxc-ms-sym">' + esc(sym) + "</span>"
        + '<span class="gfxc-ms-chg ' + chg.cls + '">' + esc(chg.txt) + "</span>"
        + "</div>"
        + '<div class="gfxc-ms-price">' + esc(fmtPrice(sym, d.price)) + "</div>"
        + buildSparkSvg(sym, idx, d.sparkline, tone, isActive)
        + '<div class="gfxc-ms-sent">'
        + '<span class="gfxc-ms-sent-lbl ' + sentCls + '">'
        + esc(sentLbl) + "</span>"
        + '<span class="gfxc-ms-bar">'
        + '<span class="gfxc-ms-bar-fill ' + barCls + '" '
        + 'style="width:' + barW + '%"></span>'
        + "</span></div>"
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
