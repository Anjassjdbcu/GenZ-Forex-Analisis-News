/* ==========================================================================
   GFXC News Quotes & Bloomberg Ticker Controller
   Diekstrak dari js/modules/news-carousel.js:
   - startSmoothMarqueeLoop
   - ensureBloombergFixedBar
   - flushQuoteDomPaints
   - updateQuoteEntry
   - connectLiveBybitTickerStream
   - extractCandlesArray
   - fetchOnePepperstoneQuote
   - startPepperstoneTickerStreams
   - fetchLiveBloombergTickerQuotes
   - buildBloombergTickerInnerHtml
   - updateTickerTrackOnly
   ========================================================================== */
(function (global) {
  "use strict";

  function createQuotesController(deps) {
    const { state, TICKER_ID, resolvePepperstoneSymbol } = deps || {};
    if (!state || typeof TICKER_ID !== "string" || typeof resolvePepperstoneSymbol !== "function") {
      throw new Error("GFXCNewsQuotes: deps.state, TICKER_ID, dan resolvePepperstoneSymbol wajib disediakan.");
    }

    const marqueeAnim = {
      offsetX: 0,
      lastFrameTs: 0,
      paused: false,
      running: false,
      speedPxPerSec: 46,
    };

    const pendingQuotePaints = new Map();

    let paintTimer = null;

    const GFXC_PS_URL = "https://hirlvprzhpdypjuzfsta.supabase.co/functions/v1/pepperstone-chart";

    const GFXC_PS_ANON = "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T";

    let gfxcPsStreamsStarted = false;

    let gfxcPsPollRunning = false;

    function startSmoothMarqueeLoop() {
      if (marqueeAnim.running) return;
      marqueeAnim.running = true;

      const tick = (now) => {
        if (!marqueeAnim.lastFrameTs) marqueeAnim.lastFrameTs = now;
        const dt = Math.min(0.05, (now - marqueeAnim.lastFrameTs) / 1000);
        marqueeAnim.lastFrameTs = now;

        const bar = document.getElementById(TICKER_ID);
        const track = bar ? bar.querySelector(".gfxc-bb-track") : null;

        if (bar && bar.style.display !== "none" && track && !marqueeAnim.paused) {
          const halfWidth = track.scrollWidth / 2;
          if (halfWidth > 0) {
            marqueeAnim.offsetX -= marqueeAnim.speedPxPerSec * dt;
            if (Math.abs(marqueeAnim.offsetX) >= halfWidth) {
              marqueeAnim.offsetX += halfWidth;
            }
            track.style.transform = `translate3d(${marqueeAnim.offsetX.toFixed(2)}px, 0, 0)`;
          }
        }

        requestAnimationFrame(tick);
      };

      requestAnimationFrame(tick);
    }

    function ensureBloombergFixedBar() {
      let bar = document.getElementById(TICKER_ID);
      if (!bar) {
        bar = document.createElement("div");
        bar.id = TICKER_ID;
        bar.setAttribute("role", "region");
        bar.setAttribute("aria-label", "Bloomberg Live Market Ticker");
        bar.innerHTML = `
          <div class="gfxc-bb-badge">
            <div class="gfxc-bb-badge-top">
              <span class="gfxc-bb-dot"></span>
              <span>BLOOMBERG</span>
            </div>
            <div class="gfxc-bb-badge-sub">69-FEED &bull; ACTIVE</div>
          </div>
          <div class="gfxc-bb-viewport">
            <div class="gfxc-bb-track">
              ${buildBloombergTickerInnerHtml()}
            </div>
          </div>
        `;

        bar.addEventListener("touchstart", () => { marqueeAnim.paused = true; }, { passive: true });
        bar.addEventListener("touchend", () => { marqueeAnim.paused = false; }, { passive: true });
        bar.addEventListener("mouseenter", () => { marqueeAnim.paused = true; });
        bar.addEventListener("mouseleave", () => { marqueeAnim.paused = false; });

        document.body.appendChild(bar);
        startSmoothMarqueeLoop();
      }
      return bar;
    }

    function flushQuoteDomPaints() {
      paintTimer = null;
      const bar = document.getElementById(TICKER_ID);
      if (!bar || !pendingQuotePaints.size) return;

      pendingQuotePaints.forEach((q, key) => {
        bar.querySelectorAll(`[data-q-price="${key}"]`).forEach((el) => {
          if (el.textContent !== q.price) el.textContent = q.price;
        });
        bar.querySelectorAll(`[data-q-pct="${key}"]`).forEach((el) => {
          const arrow = q.pct < 0 ? "▼" : q.pct > 0 ? "▲" : "•";
          const nextTxt = `${arrow} ${q.changeText}`;
          const nextCls = `gfxc-bb-row-bot ${q.pct < 0 ? "gfxc-bb-neg" : q.pct > 0 ? "gfxc-bb-pos" : "gfxc-bb-flat"}`;
          if (el.textContent !== nextTxt) el.textContent = nextTxt;
          if (el.className !== nextCls) el.className = nextCls;
        });
      });
      pendingQuotePaints.clear();
    }

      
let _gfxcMsDirty = {};
let _gfxcMsTimer = null;
function _gfxcPushMsTick(q, key, price, pct) {
  try {
    const hay = [
      q && q.symbol, q && q.label, q && q.name,
      q && q.pair, q && q.psSym, key
    ].map((v) => String(v || "").toUpperCase().replace(/\s+/g, "")).join("|");
    let sym = "";
    if (hay.includes("XAU") || hay.includes("GOLD")) sym = "XAU/USD";
    else if (hay.includes("BTC") || hay.includes("BITCOIN")) sym = "BTC/USD";
    else if (hay.includes("EUR/JPY") || hay.includes("EURJPY")) return;
    else if (hay.includes("EUR/USD") || hay.includes("EURUSD")) sym = "EUR/USD";
    else if (String(key || "").toUpperCase() === "EUR") sym = "EUR/USD";
    if (!sym) return;

    if (!window.__GFXC_MS_TICKS__) window.__GFXC_MS_TICKS__ = {};
    const buf = Array.isArray(window.__GFXC_MS_TICKS__[sym])
      ? window.__GFXC_MS_TICKS__[sym]
      : (window.__GFXC_MS_TICKS__[sym] = []);
    if (!buf.length || buf[buf.length - 1] !== price) {
      buf.push(price);
      if (buf.length > 40) buf.splice(0, buf.length - 40);
    }

    const entry = { price: price, changePct: pct };
    const _tf = window.__GFXC_ACTIVE_TF__ || "";
    if (_tf) entry.timeframe = _tf;
    const _bars = _tf && window.__GFXC_MS_BARS__ && window.__GFXC_MS_BARS__[_tf]
      && window.__GFXC_MS_BARS__[_tf][sym];
    if (Array.isArray(_bars) && _bars.length >= 2) {
      entry.sparkline = _bars.slice(-24).slice(0, -1).concat([price]);
    } else if ((!window.__GFXC_MS_TICK_TF__ || window.__GFXC_MS_TICK_TF__ === _tf) && buf.length >= 2) {
      entry.sparkline = buf.slice();
    }
    const prevAll = window.__GFXC_MARKET_SUMMARY__ || {};
    prevAll[sym] = Object.assign({}, prevAll[sym], entry);
    window.__GFXC_MARKET_SUMMARY__ = prevAll;

    _gfxcMsDirty[sym] = entry;
    const flush = () => {
      const batch = _gfxcMsDirty;
      _gfxcMsDirty = {};
      if (!Object.keys(batch).length) return;
      if (typeof window.gfxcUpdateMarketSummary === "function") {
        window.gfxcUpdateMarketSummary(batch);
      } else {
        window.dispatchEvent(new CustomEvent("gfxc:market-summary", { detail: batch }));
      }
    };
    if (!_gfxcMsTimer) {
      flush();
      _gfxcMsTimer = setTimeout(() => {
        _gfxcMsTimer = null;
        if (Object.keys(_gfxcMsDirty).length) flush();
      }, 350);
    }
  } catch (_) {}
}

function updateQuoteEntry(key, lastPriceNum, pctNum) {
      const q = state.liveQuotes.find((item) => item.key === key);
      if (!q || typeof lastPriceNum !== "number" || isNaN(lastPriceNum) || lastPriceNum <= 0) return;

      if (typeof q.refPrice === "number" && q.refPrice > 0) {
        pctNum = ((lastPriceNum - q.refPrice) / q.refPrice) * 100;
      } else if (typeof pctNum === "number" && !isNaN(pctNum) && pctNum !== 0) {
        q.refPrice = lastPriceNum / (1 + pctNum / 100);
      }

      const safePct = typeof pctNum === "number" && !isNaN(pctNum) ? pctNum : 0;
    _gfxcPushMsTick(q, key, lastPriceNum, safePct);
      const formattedNum =
        q.digits === 0
          ? Math.round(lastPriceNum).toLocaleString("id-ID")
          : lastPriceNum.toLocaleString("en-US", {
              minimumFractionDigits: q.digits,
              maximumFractionDigits: q.digits,
            });

      q.price = `${q.prefix || ""}${formattedNum}`;
      q.pct = safePct;
      const sign = safePct > 0 ? "+" : "";
      q.changeText = `${sign}${safePct.toFixed(2)}%`;

      pendingQuotePaints.set(q.key, q);
      if (!paintTimer) paintTimer = setTimeout(flushQuoteDomPaints, 35);
    }

    function connectLiveBybitTickerStream() {
      return;
    }

    
function _gfxcMsTs(x) {
  const v = x && (x.time ?? x.t ?? x.timestamp ?? x.date ?? x.datetime);
  if (typeof v === "number" && isFinite(v)) return v;
  if (typeof v === "string") {
    const tr = v.trim();
    if (/^\d{10,14}$/.test(tr)) return Number(tr);
    const ms = Date.parse(tr);
    return isFinite(ms) ? ms : 0;
  }
  return 0;
}

function _gfxcMsSymOf(q, key) {
  const hay = [
    q && q.symbol, q && q.label, q && q.name,
    q && q.pair, q && q.psSym, key
  ].map((v) => String(v || "").toUpperCase().replace(/\s+/g, "")).join("|");
  if (hay.includes("XAU") || hay.includes("GOLD")) return "XAU/USD";
  if (hay.includes("BTC") || hay.includes("BITCOIN")) return "BTC/USD";
  if (hay.includes("EUR/JPY") || hay.includes("EURJPY")) return "";
  if (hay.includes("EUR/USD") || hay.includes("EURUSD")) return "EUR/USD";
  if (String(key || "").toUpperCase() === "EUR") return "EUR/USD";
  return "";
}

const _GFXC_TF_MAP = {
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
const _GFXC_TF_BTN_RE = /^(?:M1|M5|M15|M30|H1|H4|D1|W1|MN|1M|5M|15M|30M|1H|4H|1D|1W)$/i;
let _gfxcMsActiveTf = "";
let _gfxcMsReqSeq = 0;
let _gfxcMsFetchTimer = null;
let _gfxcMsRefreshTimer = null;
let _gfxcMsClickTf = "";
let _gfxcMsClickTs = 0;

function _gfxcNormTf(raw) {
  const k = String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
  return _GFXC_TF_MAP[k] || "";
}

function _gfxcDetectChartTf() {
  try {
    const cc = window.GFXCChartContainers;
    const st = cc && typeof cc.getState === "function" ? cc.getState() : null;
    const fromState = _gfxcNormTf(st && st.activeTimeframe);
    if (fromState) return fromState;
  } catch (_) {}
  try {
    const activePair = String(localStorage.getItem("genz_active_pair") || "").toUpperCase();
    const nodes = document.querySelectorAll("[data-timeframe]");
    let fallbackTf = "";
    for (const el of nodes) {
      const tf = _gfxcNormTf(el.getAttribute("data-timeframe"));
      if (!tf) continue;
      if (!fallbackTf) fallbackTf = tf;
      const sym = String(el.getAttribute("data-symbol") || el.getAttribute("data-pair") || "").toUpperCase();
      if (activePair && sym && sym === activePair) return tf;
    }
    if (fallbackTf) return fallbackTf;
  } catch (_) {}
  try {
    const saved = _gfxcNormTf(localStorage.getItem("gfxc_active_tf"));
    if (saved) return saved;
  } catch (_) {}
  return "H1";
}

function _gfxcTfRefreshMs(tf) {
  if (tf === "M1" || tf === "M5") return 60000;
  if (tf === "M15" || tf === "M30") return 120000;
  return 300000;
}

function _gfxcEmitMsBatch(batch) {
  if (typeof window.gfxcUpdateMarketSummary === "function") {
    window.gfxcUpdateMarketSummary(batch);
  } else {
    window.dispatchEvent(new CustomEvent("gfxc:market-summary", { detail: batch }));
  }
}

async function _gfxcFetchMsTf(tf) {
  try {
    if (document.hidden || !tf) return;
    if (typeof resolvePepperstoneSymbol !== "function") return;
    if (!state || !Array.isArray(state.liveQuotes)) return;
    const seq = ++_gfxcMsReqSeq;
    const headers = {
      apikey: GFXC_PS_ANON,
      Authorization: `Bearer ${GFXC_PS_ANON}`,
      "Content-Type": "application/json",
    };
    const seen = new Set();
    const batch = { __timeframe: tf };
    let countOk = 0;

    for (const q of state.liveQuotes) {
      const sym = _gfxcMsSymOf(q, q && q.key);
      if (!sym || seen.has(sym)) continue;
      const psSym = resolvePepperstoneSymbol(q);
      if (!psSym) continue;
      seen.add(sym);
      try {
        const url =
          `${GFXC_PS_URL}?symbol=${encodeURIComponent(psSym)}`
          + `&timeframe=${encodeURIComponent(tf)}&count=24`;
        const res = await fetchWithTimeout(url, { method: "GET", headers }, 5000);
        if (seq !== _gfxcMsReqSeq) return;
        if (!res.ok) continue;
        const json = await res.json();
        if (seq !== _gfxcMsReqSeq) return;
        const bars = extractCandlesArray(json)
          .slice()
          .sort((a, b) => _gfxcMsTs(a) - _gfxcMsTs(b));
        const closes = bars
          .map((b) => parseFloat(b.close ?? b.c ?? b.bid ?? b.price))
          .filter((n) => isFinite(n) && n > 0)
          .slice(-24);
        if (closes.length >= 2) {
          if (!window.__GFXC_MS_BARS__) window.__GFXC_MS_BARS__ = {};
          if (!window.__GFXC_MS_BARS__[tf]) window.__GFXC_MS_BARS__[tf] = {};
          window.__GFXC_MS_BARS__[tf][sym] = closes;

          const prev = window.__GFXC_MARKET_SUMMARY__ || {};
          const prevSym = prev[sym] || {};
          const liveSeries = (prevSym.price != null && prevSym.price > 0)
            ? closes.slice(0, -1).concat([prevSym.price])
            : closes;
          const entry = { timeframe: tf, sparkline: liveSeries };
          if (prevSym.price == null) entry.price = closes[closes.length - 1];
          prev[sym] = Object.assign({}, prevSym, entry);
          window.__GFXC_MARKET_SUMMARY__ = prev;
          batch[sym] = entry;
          countOk += 1;
        }
      } catch (_) {}
    }

    if (seq === _gfxcMsReqSeq && countOk > 0) {
      _gfxcEmitMsBatch(batch);
    }
  } catch (_) {}
}

function _gfxcScheduleRefresh(tf) {
  if (_gfxcMsRefreshTimer) clearInterval(_gfxcMsRefreshTimer);
  _gfxcMsRefreshTimer = setInterval(() => {
    if (_gfxcMsActiveTf) _gfxcFetchMsTf(_gfxcMsActiveTf);
  }, _gfxcTfRefreshMs(tf));
}

function _gfxcSyncMsTf(rawTf, forceFetch) {
  const tf = _gfxcNormTf(rawTf) || _gfxcDetectChartTf();
  if (!tf) return;
  const changed = tf !== _gfxcMsActiveTf;
  _gfxcMsActiveTf = tf;
  window.__GFXC_ACTIVE_TF__ = tf;
  try { localStorage.setItem("gfxc_active_tf", tf); } catch (_) {}

  if (changed) {
    window.__GFXC_MS_TICKS__ = {};
    window.__GFXC_MS_TICK_TF__ = tf;
    window.dispatchEvent(new CustomEvent("gfxc:timeframe-select", {
      detail: { timeframe: tf, source: "news-quotes" },
    }));
    const cached = window.__GFXC_MS_BARS__ && window.__GFXC_MS_BARS__[tf];
    if (cached && Object.keys(cached).length) {
      const fastBatch = { __timeframe: tf };
      for (const sym of Object.keys(cached)) {
        fastBatch[sym] = { timeframe: tf, sparkline: cached[sym] };
      }
      _gfxcEmitMsBatch(fastBatch);
    }
    _gfxcScheduleRefresh(tf);
  }

  if (changed || forceFetch) {
    if (_gfxcMsFetchTimer) clearTimeout(_gfxcMsFetchTimer);
    _gfxcMsFetchTimer = setTimeout(() => _gfxcFetchMsTf(tf), changed ? 100 : 20);
  }
}

function _gfxcCheckChartTf() {
  let detected = _gfxcDetectChartTf();
  if (_gfxcMsClickTf && Date.now() - _gfxcMsClickTs < 400) {
    const cc = window.GFXCChartContainers;
    const st = cc && typeof cc.getState === "function" ? cc.getState() : null;
    const stateTf = _gfxcNormTf(st && st.activeTimeframe);
    if (!stateTf || stateTf === _gfxcMsActiveTf) detected = _gfxcMsClickTf;
  }
  if (detected && detected !== _gfxcMsActiveTf) {
    _gfxcSyncMsTf(detected, true);
  }
}

window.gfxcSyncMarketSummaryTf = (tf) => _gfxcSyncMsTf(tf, true);
window.gfxcFetchOhlcCandles = async function (rawSym, rawTf, count) {
  try {
    if (document.hidden) return null;
    if (typeof resolvePepperstoneSymbol !== "function") return null;
    const symTxt = String(rawSym || "").trim();
    const symKey = symTxt.replace(/[^A-Z0-9]/gi, "").toUpperCase();
    if (!symKey) return null;
    const tf = _gfxcNormTf(rawTf) || _gfxcDetectChartTf() || "H1";
    const cnt = Math.max(30, Math.min(200, Number(count) || 120));

    let psSym = "";
    if (state && Array.isArray(state.liveQuotes)) {
      for (const q of state.liveQuotes) {
        const qSym = String(_gfxcMsSymOf(q, q && q.key) || "").replace(/[^A-Z0-9]/gi, "").toUpperCase();
        if (qSym && qSym === symKey) {
          psSym = resolvePepperstoneSymbol(q) || "";
          break;
        }
      }
    }
    if (!psSym) {
      psSym = resolvePepperstoneSymbol({ symbol: symTxt, key: symTxt, pair: symTxt }) || symKey;
    }

    const headers = {
      apikey: GFXC_PS_ANON,
      Authorization: `Bearer ${GFXC_PS_ANON}`,
      "Content-Type": "application/json",
    };
    const url =
      `${GFXC_PS_URL}?symbol=${encodeURIComponent(psSym)}`
      + `&timeframe=${encodeURIComponent(tf)}&count=${cnt}`;
    const res = await fetchWithTimeout(url, { method: "GET", headers }, 6000);
    if (!res.ok) return null;
    const json = await res.json();
    const bars = extractCandlesArray(json)
      .slice()
      .sort((a, b) => _gfxcMsTs(a) - _gfxcMsTs(b))
      .map((b, i) => ({
        time: b.time ?? b.t ?? b.timestamp ?? b.date ?? b.datetime ?? i,
        open: Number(b.open ?? b.o),
        high: Number(b.high ?? b.h),
        low: Number(b.low ?? b.l),
        close: Number(b.close ?? b.c ?? b.bid ?? b.price),
      }))
      .filter((b) => isFinite(b.open) && isFinite(b.high) && isFinite(b.low) && isFinite(b.close));
    return bars.length >= 18 ? bars : null;
  } catch (_) {
    return null;
  }
};
window.addEventListener("gfxc:timeframe-select", (ev) => {
  if (!ev || !ev.detail || ev.detail.source === "news-quotes") return;
  const tf = _gfxcNormTf(ev.detail.timeframe || ev.detail.tf);
  if (tf) _gfxcSyncMsTf(tf, true);
});
document.addEventListener("click", (ev) => {
  const el = ev.target && ev.target.closest
    ? ev.target.closest("[data-timeframe],[data-tf],[data-interval],button")
    : null;
  if (!el) return;
  if (el.closest("#liquidDock,[data-gfxc-market-summary],[data-gfxc-lot-calc],[data-gfxc-quick-signals]")) return;
  const attrTf = _gfxcNormTf(
    el.getAttribute("data-timeframe")
    || el.getAttribute("data-tf")
    || el.getAttribute("data-interval")
  );
  const txt = String(el.textContent || "").trim();
  const txtTf = _GFXC_TF_BTN_RE.test(txt) ? _gfxcNormTf(txt) : "";
  const hit = attrTf || (el.closest("#view-chart") ? txtTf : "");
  if (hit) {
    _gfxcMsClickTf = hit;
    _gfxcMsClickTs = Date.now();
    setTimeout(_gfxcCheckChartTf, 90);
    setTimeout(_gfxcCheckChartTf, 280);
  }
});
document.addEventListener("change", (ev) => {
  if (!ev.target || !ev.target.closest || !ev.target.closest("#view-chart")) return;
  setTimeout(_gfxcCheckChartTf, 90);
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) _gfxcCheckChartTf();
});

_gfxcMsActiveTf = _gfxcDetectChartTf();
window.__GFXC_ACTIVE_TF__ = _gfxcMsActiveTf;
window.__GFXC_MS_TICK_TF__ = _gfxcMsActiveTf;
setTimeout(() => _gfxcSyncMsTf(_gfxcDetectChartTf(), true), 400);
setInterval(_gfxcCheckChartTf, 1000);

function extractCandlesArray(json) {
      if (Array.isArray(json)) return json;
      if (Array.isArray(json?.candles)) return json.candles;
      if (Array.isArray(json?.data)) return json.data;
      if (Array.isArray(json?.bars)) return json.bars;
      return [];
    }

    async function fetchOnePepperstoneQuote(psSym, qItem) {
      const headers = {
        apikey: GFXC_PS_ANON,
        Authorization: `Bearer ${GFXC_PS_ANON}`,
        "Content-Type": "application/json",
      };
      const now = Date.now();
      const needRefRefresh = !qItem.refPrice || !qItem.refFetchedAt || (now - qItem.refFetchedAt > 180000);

      if (needRefRefresh) {
        try {
          const d1Url = `${GFXC_PS_URL}?symbol=${encodeURIComponent(psSym)}&timeframe=D1&count=3`;
          const resD1 = await fetchWithTimeout(d1Url, { method: "GET", headers }, 5000);
          if (resD1.ok) {
            const jsonD1 = await resD1.json();
            const _gfxcBarTs = (x) => {
        const v = x?.time ?? x?.t ?? x?.timestamp ?? x?.date ?? x?.datetime;
        if (typeof v === "number" && isFinite(v)) return v;
        if (typeof v === "string") {
          const tr = v.trim();
          if (/^\d+(?:\.\d+)?$/.test(tr)) return Number(tr);
          const ms = Date.parse(tr);
          return isFinite(ms) ? ms : 0;
        }
        return 0;
      };
      const bars = extractCandlesArray(jsonD1).slice().sort((a, b) => _gfxcBarTs(a) - _gfxcBarTs(b));
            if (bars.length > 0) {
              const lastBar = bars[bars.length - 1];
              const prevBar = bars.length >= 2 ? bars[bars.length - 2] : lastBar;
              const prevClose = parseFloat(
                bars.length >= 2
                  ? (prevBar.close ?? prevBar.c ?? prevBar.open ?? prevBar.o)
                  : (lastBar.open ?? lastBar.o ?? lastBar.close ?? lastBar.c)
              );
              const lastClose = parseFloat(lastBar.close ?? lastBar.c ?? lastBar.bid ?? lastBar.price);
              if (!isNaN(prevClose) && prevClose > 0) {
                qItem.refPrice = prevClose;
                qItem.refFetchedAt = now;
              }
              if (!isNaN(lastClose) && lastClose > 0) {
                const pct = qItem.refPrice ? ((lastClose - qItem.refPrice) / qItem.refPrice) * 100 : 0;
                return { price: lastClose, pct };
              }
            }
          }
        } catch (_) {}
      }

      try {
        const m1Url = `${GFXC_PS_URL}?symbol=${encodeURIComponent(psSym)}&timeframe=M1&count=1`;
        const resM1 = await fetchWithTimeout(m1Url, { method: "GET", headers }, 4000);
        if (resM1.ok) {
          const jsonM1 = await resM1.json();
          const bars = extractCandlesArray(jsonM1);
          if (bars.length > 0) {
            const b = bars[bars.length - 1];
            const liveClose = parseFloat(b.close ?? b.c ?? b.bid ?? b.price);
            if (!isNaN(liveClose) && liveClose > 0) {
              if (!qItem.refPrice) {
                const openRef = parseFloat(b.open ?? b.o ?? liveClose);
                if (!isNaN(openRef) && openRef > 0) qItem.refPrice = openRef;
              }
              const pct = qItem.refPrice ? ((liveClose - qItem.refPrice) / qItem.refPrice) * 100 : 0;
              return { price: liveClose, pct };
            }
          }
          const directPrice = parseFloat(jsonM1?.bid ?? jsonM1?.price ?? jsonM1?.last ?? jsonM1?.close);
          if (!isNaN(directPrice) && directPrice > 0) {
            const pct = qItem.refPrice ? ((directPrice - qItem.refPrice) / qItem.refPrice) * 100 : 0;
            return { price: directPrice, pct };
          }
        }
      } catch (_) {}

      return null;
    }

    function startPepperstoneTickerStreams() {
      if (gfxcPsStreamsStarted) return;
      gfxcPsStreamsStarted = true;

      const priorityPairs = [
        "XAU/USD",
        "XAG/USD",
        "EUR/USD",
        "GBP/USD",
        "USD/JPY",
        "USD/CHF",
        "AUD/USD",
        "USD/CAD",
        "NZD/USD",
        "EUR/JPY",
        "GBP/JPY",
        "BTC/USD",
        "ETH/USD",
        "SOL",
        "XRP/USD",
        "NAS100",
        "US30",
        "US500",
      ];

      priorityPairs.forEach((psSym) => {
        const targetItem = state.liveQuotes.find((q) => resolvePepperstoneSymbol(q).toUpperCase() === psSym.toUpperCase());
        if (!targetItem) return;

        const openSse = async () => {
          if (document.hidden) {
            setTimeout(openSse, 5000);
            return;
          }
          try {
            const streamUrl = `${GFXC_PS_URL}?action=stream&symbol=${encodeURIComponent(psSym)}`;
            const res = await fetch(streamUrl, {
              method: "GET",
              headers: {
                apikey: GFXC_PS_ANON,
                Authorization: `Bearer ${GFXC_PS_ANON}`,
                Accept: "text/event-stream",
              },
            });
            if (!res.ok || !res.body) {
              setTimeout(openSse, 4000);
              return;
            }
            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let buf = "";
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              if (document.hidden) {
                try { await reader.cancel(); } catch (_) {}
                break;
              }
              buf += decoder.decode(value, { stream: true });
              const lines = buf.split("\n");
              buf = lines.pop() || "";
              for (const raw of lines) {
                const line = raw.trim();
                if (!line.startsWith("data:")) continue;
                try {
                  const evt = JSON.parse(line.slice(5).trim());
                  if (evt && evt.ok && evt.type === "tick" && typeof evt.bid === "number" && evt.bid > 0) {
                    const livePct = targetItem.refPrice
                      ? ((evt.bid - targetItem.refPrice) / targetItem.refPrice) * 100
                      : (targetItem.pct || 0);
                    updateQuoteEntry(targetItem.key, evt.bid, livePct);
                  }
                } catch (_) {}
              }
            }
          } catch (_) {}
          setTimeout(openSse, 3000);
        };

        openSse();
      });
    }

    async function fetchLiveBloombergTickerQuotes() {
      document.querySelectorAll(".gfxc-bb-badge-sub").forEach((el) => {
        el.textContent = "69-FEED • ACTIVE";
      });

      startPepperstoneTickerStreams();

      if (gfxcPsPollRunning) return;
      gfxcPsPollRunning = true;

      try {
        const queue = [...state.liveQuotes];
        const workers = Array.from({ length: 12 }, async () => {
          while (queue.length > 0) {
            const q = queue.shift();
            if (!q) break;
            const psSym = resolvePepperstoneSymbol(q);
            const quote = await fetchOnePepperstoneQuote(psSym, q);
            if (quote && quote.price > 0) {
              updateQuoteEntry(q.key, quote.price, quote.pct);
            }
          }
        });
        await Promise.allSettled(workers);
      } finally {
        gfxcPsPollRunning = false;
      }
    }

    function buildBloombergTickerInnerHtml() {
        const quoteItems = state.liveQuotes.map((q) => {
          const cls = q.pct < 0 ? "gfxc-bb-neg" : q.pct > 0 ? "gfxc-bb-pos" : "gfxc-bb-flat";
          const arrow = q.pct < 0 ? "▼" : q.pct > 0 ? "▲" : "•";
          return `
            <div class="gfxc-bb-card">
              <div class="gfxc-bb-row-top">
                <span class="gfxc-bb-name">${escapeHtml(q.name)}</span>
                <span class="gfxc-bb-price" data-q-price="${escapeHtml(q.key)}">${escapeHtml(q.price)}</span>
              </div>
              <div class="gfxc-bb-row-bot ${cls}" data-q-pct="${escapeHtml(q.key)}">${arrow} ${escapeHtml(q.changeText)}</div>
            </div>
          `;
        });

        const headlineSource = [
          ...(state.aiSlides[0]?.items?.length ? state.aiSlides[0].items : state.rawMacroNews),
          ...(state.aiSlides[2]?.items?.length ? state.aiSlides[2].items : state.rawGlobalNews),
        ].slice(0, 5);

        const newsItems = headlineSource.map(
          (n) => `
            <div class="gfxc-bb-card gfxc-bb-card-news">
              <div class="gfxc-bb-row-top">
                <span class="gfxc-bb-news-src">${escapeHtml((n.source || "BLOOMBERG").split("•")[0].trim())} • LIVE</span>
              </div>
              <div class="gfxc-bb-row-bot">
                <span class="gfxc-bb-news-title">${escapeHtml(n.title)}</span>
              </div>
            </div>
          `
        );

        const combined = [...quoteItems, ...newsItems];
        const trackEl = document.querySelector("#" + TICKER_ID + " .gfxc-bb-track");
      if (trackEl) trackEl.style.animationDuration = Math.max(160, combined.length * 2.8) + "s";
      return [...combined, ...combined].join("");
      }

    function updateTickerTrackOnly() {
      const bar = ensureBloombergFixedBar();
      const track = bar.querySelector(".gfxc-bb-track");
      if (track) {
        track.innerHTML = buildBloombergTickerInnerHtml();
      }
    }

    return {
      startSmoothMarqueeLoop,
      ensureBloombergFixedBar,
      flushQuoteDomPaints,
      updateQuoteEntry,
      connectLiveBybitTickerStream,
      extractCandlesArray,
      fetchOnePepperstoneQuote,
      startPepperstoneTickerStreams,
      fetchLiveBloombergTickerQuotes,
      buildBloombergTickerInnerHtml,
      updateTickerTrackOnly,
    };
  }

  global.GFXCNewsQuotes = { createQuotesController };
})(typeof window !== "undefined" ? window : globalThis);
