/* ==========================================================================
   GENZ FOREX — SELF-HEALING BERANDA PLACEMENT & TERMINAL BRIDGE
   ========================================================================== */
(function () {
  "use strict";

  const PAIR_PRESETS = {
    "XAU/USD": { base: 2928.50, spread: 14.0, decimals: 2, pipSize: 0.1 },
    "BTC/USD": { base: 96420.0, spread: 850.0, decimals: 1, pipSize: 1.0 },
    "EUR/USD": { base: 1.0845, spread: 0.0045, decimals: 4, pipSize: 0.0001 },
    "GBP/USD": { base: 1.2680, spread: 0.0052, decimals: 4, pipSize: 0.0001 },
    "USD/JPY": { base: 152.40, spread: 0.65, decimals: 2, pipSize: 0.01 }
  };

  const terminalState = {
    activePair: "BTC/USD",
    winCount: 0,
    lossCount: 0,
    netPips: 0,
    activeSignal: null,
    candles: [],
    livePrice: 96420.0,
    isSpeaking: false,
    speechSeconds: 0,
    speechTimerId: null,
    isMutatingDom: false
  };

  const HERO_TEMPLATE = "<div class=\"gf-card gf-hero-card gf-beranda-slot\" id=\"gfBerandaHeroCard\">\n  <div class=\"gf-hero-top\">\n    <div class=\"gf-hero-id-wrap\">\n      <h2 class=\"gf-hero-title\" id=\"gfHeroTitle\">DEVELOPER &bull; ELITE PRO TERMINAL</h2>\n      <p class=\"gf-hero-sub\" id=\"gfHeroSub\">ID: GZ-48CD6 &bull; Active: VIP Access &bull; Menunggu Feed Pepperstone</p>\n    </div>\n    <span class=\"gf-badge-vip\" id=\"gfHeroBadge\">DEVELOPER VIP</span>\n  </div>\n\n  <div class=\"gf-kpi-grid\">\n    <div class=\"gf-kpi-box\">\n      <span class=\"gf-kpi-label\">WIN RATE</span>\n      <strong class=\"gf-kpi-val gf-num\" id=\"gfKpiWinRate\">0%</strong>\n    </div>\n    <div class=\"gf-kpi-box\">\n      <span class=\"gf-kpi-label\">NET PIPS</span>\n      <strong class=\"gf-kpi-val gf-num\" id=\"gfKpiNetPips\">0 Pips</strong>\n    </div>\n    <div class=\"gf-kpi-box\">\n      <span class=\"gf-kpi-label\">LIVE SINYAL</span>\n      <strong class=\"gf-kpi-val gf-num\" id=\"gfKpiLiveSignal\">0 Aktif</strong>\n    </div>\n    <div class=\"gf-kpi-box\">\n      <span class=\"gf-kpi-label\">AI SENTIMENT</span>\n      <strong class=\"gf-kpi-val gf-num gf-accent\" id=\"gfKpiSentiment\">Standby</strong>\n      <span class=\"gf-kpi-pair\" id=\"gfKpiPair\">(BTC/USD)</span>\n    </div>\n  </div>\n\n  <div class=\"gf-snr-strip\" id=\"gfLiveSnrBox\">\n    <div class=\"gf-snr-head\">\n      <span id=\"gfSnrPairLabel\">SETUP AI CHART &bull; BTC/USD</span>\n      <span class=\"gf-snr-status\" id=\"gfSnrStatus\">Pepperstone Belum Terhubung</span>\n    </div>\n    <div class=\"gf-snr-levels gf-num\">\n      <div><span>SL</span><strong class=\"gf-neg\" id=\"gfValSl\">--</strong></div>\n      <div><span>TP</span><strong class=\"gf-pos\" id=\"gfValTp\">--</strong></div>\n      <div><span>Support 1</span><strong class=\"gf-accent\" id=\"gfValS1\">--</strong></div>\n      <div><span>Resistance 1</span><strong class=\"gf-gold\" id=\"gfValR1\">--</strong></div>\n    </div>\n  </div>\n</div>";
  const RADAR_TEMPLATE = "<div class=\"gf-card gf-radar-card gf-beranda-slot\" id=\"gfBerandaRadarCard\">\n  <div class=\"gf-card-head-row\">\n    <span class=\"gf-section-title\">MARKET SESSION RADAR ORBIT</span>\n    <span class=\"gf-pill-active\" id=\"gfSessionBadge\">LONDON ORBIT ACTIVE</span>\n  </div>\n\n  <div class=\"gf-radar-stage\">\n    <svg class=\"gf-radar-svg\" viewBox=\"0 0 260 260\" role=\"img\" aria-label=\"Radar Sesi Pasar London New York Sydney\">\n      <defs>\n        <radialGradient id=\"gfRadarGlow\" cx=\"50%\" cy=\"50%\" r=\"50%\">\n          <stop offset=\"0%\" stop-color=\"var(--radar-core)\" stop-opacity=\"0.28\"/>\n          <stop offset=\"100%\" stop-color=\"var(--radar-core)\" stop-opacity=\"0\"/>\n        </radialGradient>\n      </defs>\n      <circle cx=\"130\" cy=\"130\" r=\"112\" fill=\"url(#gfRadarGlow)\"/>\n      <circle cx=\"130\" cy=\"130\" r=\"108\" class=\"gf-ring\"/>\n      <circle cx=\"130\" cy=\"130\" r=\"78\" class=\"gf-ring\"/>\n      <circle cx=\"130\" cy=\"130\" r=\"46\" class=\"gf-ring\"/>\n      <line x1=\"130\" y1=\"16\" x2=\"130\" y2=\"244\" class=\"gf-axis\"/>\n      <line x1=\"16\" y1=\"130\" x2=\"244\" y2=\"130\" class=\"gf-axis\"/>\n\n      <path d=\"M 48 85 A 94 94 0 0 1 135 36\" class=\"gf-arc-london\"/>\n      <path d=\"M 115 48 A 82 82 0 0 1 208 115\" class=\"gf-arc-ny\"/>\n      <path d=\"M 192 175 A 78 78 0 0 1 72 182\" class=\"gf-arc-sydney\"/>\n\n      <g class=\"gf-radar-sweep\">\n        <line x1=\"130\" y1=\"130\" x2=\"215\" y2=\"62\" class=\"gf-sweep-line\"/>\n      </g>\n\n      <circle cx=\"84\" cy=\"54\" r=\"4.5\" class=\"gf-node-cyan\"/>\n      <text x=\"58\" y=\"42\" class=\"gf-radar-label\">London</text>\n\n      <circle cx=\"168\" cy=\"64\" r=\"4.5\" class=\"gf-node-gold\"/>\n      <text x=\"142\" y=\"48\" class=\"gf-radar-label gf-label-gold\">New York</text>\n\n      <circle cx=\"182\" cy=\"192\" r=\"4\" class=\"gf-node-gold\"/>\n      <text x=\"192\" y=\"196\" class=\"gf-radar-label\">Sydney</text>\n\n      <circle cx=\"130\" cy=\"130\" r=\"4\" class=\"gf-node-cyan\"/>\n    </svg>\n\n    <div class=\"gf-radar-stat\">\n      <strong class=\"gf-num\" id=\"gfRadarPairTitle\">BTC/USD</strong>\n      <span id=\"gfRadarModeSub\">Radar Sesi Aktif &bull; Sync Chart</span>\n      <small class=\"gf-radar-note\">Memantau jam likuiditas utama London, New York, dan Sydney secara otomatis.</small>\n    </div>\n  </div>\n</div>";

  function getBerandaRoot() {
    return (
      document.getElementById("view-home") ||
      document.getElementById("view-beranda") ||
      document.querySelector("section[id*='home'], section[id*='beranda']")
    );
  }

  function ensureBerandaModulesPlaced() {
    if (terminalState.isMutatingDom) return;
    const berandaRoot = getBerandaRoot();
    if (!berandaRoot) return;

    terminalState.isMutatingDom = true;
    try {
      // Bersihkan jika ada elemen nyasar di luar Beranda (misal di #view-menu)
      document.querySelectorAll("#gfBerandaHeroCard, .gf-hero-card").forEach((el) => {
        if (!berandaRoot.contains(el)) el.remove();
      });
      document.querySelectorAll("#gfBerandaRadarCard, .gf-radar-card").forEach((el) => {
        if (!berandaRoot.contains(el)) el.remove();
      });
      document.querySelectorAll(".gf-mode-grid, [data-set-theme]").forEach((node) => {
        if (!node.closest("header, nav")) {
          const block = node.closest(".gf-section-block") || node;
          block.remove();
        }
      });

      // Pertahankan hanya 1 instance masing-masing di Beranda
      const allHeros = berandaRoot.querySelectorAll("#gfBerandaHeroCard");
      for (let i = 1; i < allHeros.length; i++) allHeros[i].remove();
      const allRadars = berandaRoot.querySelectorAll("#gfBerandaRadarCard");
      for (let i = 1; i < allRadars.length; i++) allRadars[i].remove();

      let heroEl = document.getElementById("gfBerandaHeroCard");
      if (!heroEl) {
        const wrap = document.createElement("div");
        wrap.innerHTML = HERO_TEMPLATE;
        heroEl = wrap.firstElementChild;
      }

      let radarEl = document.getElementById("gfBerandaRadarCard");
      if (!radarEl) {
        const wrap = document.createElement("div");
        wrap.innerHTML = RADAR_TEMPLATE;
        radarEl = wrap.firstElementChild;
      }

      const directChildren = Array.from(berandaRoot.children).filter(
        (el) => el.id !== "gfBerandaHeroCard" && el.id !== "gfBerandaRadarCard"
      );

      const welcomeCard = directChildren.find((el) => /Selamat datang|welcome/i.test(el.textContent || ""));
      const ringkasanCard = directChildren.find((el) => /RINGKASAN MARKET/i.test(el.textContent || ""));
      const sinyalCepatCard = directChildren.find((el) => /SINYAL CEPAT/i.test(el.textContent || ""));

      // 1. Tepat di bawah ucapan Selamat Datang
      if (welcomeCard) {
        if (welcomeCard.nextElementSibling !== heroEl) {
          welcomeCard.insertAdjacentElement("afterend", heroEl);
        }
      } else if (directChildren.length > 0) {
        if (directChildren[0].nextElementSibling !== heroEl) {
          directChildren[0].insertAdjacentElement("afterend", heroEl);
        }
      } else if (!berandaRoot.contains(heroEl)) {
        berandaRoot.appendChild(heroEl);
      }

      // 2. Di bawah Ringkasan Market & di atas Sinyal Cepat
      if (ringkasanCard) {
        if (ringkasanCard.nextElementSibling !== radarEl) {
          ringkasanCard.insertAdjacentElement("afterend", radarEl);
        }
      } else if (sinyalCepatCard) {
        if (sinyalCepatCard.previousElementSibling !== radarEl) {
          sinyalCepatCard.insertAdjacentElement("beforebegin", radarEl);
        }
      } else if (!berandaRoot.contains(radarEl)) {
        berandaRoot.appendChild(radarEl);
      }
    } finally {
      terminalState.isMutatingDom = false;
    }
  }

  function getCurrentHourKey() {
    const d = new Date();
    return d.getUTCFullYear() + "-" + d.getUTCMonth() + "-" + d.getUTCDate() + "-" + d.getUTCHours();
  }

  function getLatestNemotronSummary() {
    try {
      let bestText = "";
      let bestTime = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("gf_news_2h_slot_")) {
          const item = JSON.parse(localStorage.getItem(k) || "{}");
          if (item && item.body && (item.savedAt || 0) >= bestTime) {
            bestTime = item.savedAt || 0;
            const parsed = JSON.parse(item.body);
            const raw =
              parsed.summary ||
              parsed.ringkasan ||
              (parsed.choices && parsed.choices[0] && parsed.choices[0].message && parsed.choices[0].message.content) ||
              "";
            if (raw) {
              bestText = String(raw).replace(/[#*_>]/g, "").replace(/\s+/g, " ").trim();
            }
          }
        }
      }
      return bestText;
    } catch (_) {
      return "";
    }
  }

  function normalizePairName(raw) {
    const clean = String(raw || "").toUpperCase().replace(/[^A-Z/]/g, "");
    if (/XAU|GOLD/.test(clean)) return "XAU/USD";
    if (/BTC|BITCOIN/.test(clean)) return "BTC/USD";
    if (/EURUSD|EUR\/USD/.test(clean)) return "EUR/USD";
    if (/GBPUSD|GBP\/USD/.test(clean)) return "GBP/USD";
    if (/USDJPY|USD\/JPY/.test(clean)) return "USD/JPY";
    if (clean.includes("/") && clean.length >= 6 && clean.length <= 8) return clean;
    return "";
  }

  function detectPairFromStorageOrChart() {
    try {
      const stored =
        localStorage.getItem("genz_active_pair") ||
        localStorage.getItem("gf_active_pair") ||
        localStorage.getItem("selectedPair") ||
        "";
      const fromStorage = normalizePairName(stored);
      if (fromStorage) return fromStorage;

      const chartView = document.getElementById("view-chart");
      if (chartView) {
        const activeEl = chartView.querySelector(".active, [aria-selected='true'], [aria-pressed='true'], select");
        if (activeEl) {
          const val = activeEl.value || activeEl.textContent || "";
          const fromEl = normalizePairName(val);
          if (fromEl) return fromEl;
        }
      }
    } catch (_) {}
    return terminalState.activePair || "BTC/USD";
  }

  function seedCandlesForPair(pair) {
    const preset = PAIR_PRESETS[pair] || { base: 100.0, spread: 1.0, decimals: 2, pipSize: 0.01 };
    const list = [];
    let cursor = preset.base - preset.spread * 0.18;
    for (let i = 0; i < 18; i++) {
      const step = (Math.sin(i * 0.85) + (i % 3 === 0 ? 0.55 : -0.25)) * (preset.spread * 0.06);
      const open = cursor;
      const close = open + step;
      const high = Math.max(open, close) + preset.spread * 0.035;
      const low = Math.min(open, close) - preset.spread * 0.035;
      list.push({ open, close, high, low });
      cursor = close;
    }
    terminalState.candles = list;
    terminalState.livePrice = cursor;
  }

  function renderLiveMiniChart() {
    const layer = document.getElementById("gfLiveCandlesLayer");
    const emaPath = document.getElementById("gfLiveEmaPath");
    if (!layer || !emaPath || !terminalState.candles.length) return;

    const pair = terminalState.activePair;
    const preset = PAIR_PRESETS[pair] || { decimals: 2 };
    const candles = terminalState.candles;

    let minP = Infinity;
    let maxP = -Infinity;
    candles.forEach((c) => {
      if (c.low < minP) minP = c.low;
      if (c.high > maxP) maxP = c.high;
    });
    const range = Math.max(maxP - minP, 0.0001);
    const toY = (price) => 108 - ((price - minP) / range) * 94;

    let svgHtml = "";
    const emaPoints = [];
    let ema = candles[0].close;

    candles.forEach((c, idx) => {
      const x = 12 + idx * 19;
      const yOpen = toY(c.open);
      const yClose = toY(c.close);
      const yHigh = toY(c.high);
      const yLow = toY(c.low);
      const isUp = c.close >= c.open;
      const cls = isUp ? "gf-c-up" : "gf-c-down";
      const bodyTop = Math.min(yOpen, yClose);
      const bodyH = Math.max(Math.abs(yClose - yOpen), 2.5);

      svgHtml +=
        '<line x1="' + (x + 3) + '" y1="' + yHigh.toFixed(1) + '" x2="' + (x + 3) + '" y2="' + yLow.toFixed(1) + '" stroke="' + (isUp ? "#34d399" : "#fb7185") + '" stroke-width="1.2"/>' +
        '<rect x="' + x + '" y="' + bodyTop.toFixed(1) + '" width="6.5" height="' + bodyH.toFixed(1) + '" rx="1" class="' + cls + '"/>';

      ema = ema * 0.72 + c.close * 0.28;
      emaPoints.push((idx === 0 ? "M " : "L ") + (x + 3) + " " + toY(ema).toFixed(1));
    });

    layer.innerHTML = svgHtml;
    emaPath.setAttribute("d", emaPoints.join(" "));

    const highEl = document.getElementById("gfAxisHigh");
    const liveEl = document.getElementById("gfAxisLive");
    const lowEl = document.getElementById("gfAxisLow");
    if (highEl) highEl.textContent = maxP.toFixed(preset.decimals);
    if (liveEl) liveEl.textContent = terminalState.livePrice.toFixed(preset.decimals);
    if (lowEl) lowEl.textContent = minP.toFixed(preset.decimals);
  }

  function stepLiveCandleMotion(externalPrice) {
    const pair = terminalState.activePair;
    const preset = PAIR_PRESETS[pair] || { spread: 1.0, decimals: 2 };
    if (!terminalState.candles.length) seedCandlesForPair(pair);

    const last = terminalState.candles[terminalState.candles.length - 1];
    const delta =
      typeof externalPrice === "number"
        ? externalPrice - last.close
        : (Math.random() - 0.48) * (preset.spread * 0.045);

    const nextClose = typeof externalPrice === "number" ? externalPrice : last.close + delta;
    last.close = nextClose;
    if (nextClose > last.high) last.high = nextClose;
    if (nextClose < last.low) last.low = nextClose;
    terminalState.livePrice = nextClose;

    if (Math.random() < 0.22 && typeof externalPrice !== "number") {
      terminalState.candles.shift();
      terminalState.candles.push({
        open: nextClose,
        close: nextClose,
        high: nextClose,
        low: nextClose
      });
    }

    renderLiveMiniChart();
  }

  function setActiveStreamPair(pairName) {
    const normalized = normalizePairName(pairName) || "BTC/USD";
    const changed = terminalState.activePair !== normalized;
    terminalState.activePair = normalized;
    if (changed || !terminalState.candles.length) {
      seedCandlesForPair(normalized);
    }
    renderLiveMiniChart();

    const badge = document.getElementById("gfStreamPairBadge");
    const ticker = document.getElementById("gfLiveTickerText");
    const kpiPair = document.getElementById("gfKpiPair");
    const radarTitle = document.getElementById("gfRadarPairTitle");
    const snrPair = document.getElementById("gfSnrPairLabel");

    if (badge) badge.textContent = normalized;
    if (ticker) ticker.textContent = "LIVE STREAM: " + normalized + " • SINKRON HALAMAN CHART & NEMOTRON";
    if (kpiPair) kpiPair.textContent = "(" + normalized + ")";
    if (radarTitle) radarTitle.textContent = normalized;
    if (snrPair && !terminalState.activeSignal) {
      snrPair.textContent = "SETUP AI CHART • " + normalized;
    }
  }

  function refreshKpiAndSnrDisplay() {
    const total = terminalState.winCount + terminalState.lossCount;
    const winRate = total > 0 ? ((terminalState.winCount / total) * 100).toFixed(1) + "%" : "0%";
    const netSign = terminalState.netPips > 0 ? "+" : "";
    const netText = netSign + Math.round(terminalState.netPips) + " Pips";
    const activeCount = terminalState.activeSignal ? "1 Aktif" : "0 Aktif";

    const wrEl = document.getElementById("gfKpiWinRate");
    const npEl = document.getElementById("gfKpiNetPips");
    const lsEl = document.getElementById("gfKpiLiveSignal");

    if (wrEl) wrEl.textContent = winRate;
    if (npEl) {
      npEl.textContent = netText;
      npEl.className = "gf-kpi-val gf-num " + (terminalState.netPips > 0 ? "gf-pos" : terminalState.netPips < 0 ? "gf-neg" : "");
    }
    if (lsEl) lsEl.textContent = activeCount;

    const sig = terminalState.activeSignal;
    const preset = PAIR_PRESETS[(sig && sig.pair) || terminalState.activePair] || { decimals: 2 };
    const slEl = document.getElementById("gfValSl");
    const tpEl = document.getElementById("gfValTp");
    const s1El = document.getElementById("gfValS1");
    const r1El = document.getElementById("gfValR1");
    const statusEl = document.getElementById("gfSnrStatus");
    const pairEl = document.getElementById("gfSnrPairLabel");

    if (sig) {
      if (pairEl) pairEl.textContent = "LIVE SINYAL • " + sig.pair + " (" + sig.direction + ")";
      if (statusEl) statusEl.textContent = "Aktif Jam Ini (1 S1 / 1 R1)";
      if (slEl) slEl.textContent = Number(sig.sl).toFixed(preset.decimals);
      if (tpEl) tpEl.textContent = Number(sig.tp).toFixed(preset.decimals);
      if (s1El) s1El.textContent = Number(sig.support1).toFixed(preset.decimals);
      if (r1El) r1El.textContent = Number(sig.resistance1).toFixed(preset.decimals);
    } else {
      if (pairEl) pairEl.textContent = "SETUP AI CHART • " + terminalState.activePair;
      if (statusEl) statusEl.textContent = "Pepperstone Belum Terhubung";
      if (slEl) slEl.textContent = "--";
      if (tpEl) tpEl.textContent = "--";
      if (s1El) s1El.textContent = "--";
      if (r1El) r1El.textContent = "--";
    }
  }

  window.GenZSignalBridge = {
    getNemotronSummary: getLatestNemotronSummary,

    setChartAiSignal: function (payload) {
      if (!payload || !payload.pair) return;
      const pair = normalizePairName(payload.pair) || terminalState.activePair;
      terminalState.activeSignal = {
        pair: pair,
        direction: String(payload.direction || "BUY").toUpperCase(),
        entry: Number(payload.entry),
        sl: Number(payload.sl),
        tp: Number(payload.tp),
        support1: Number(payload.support1),
        resistance1: Number(payload.resistance1),
        hourKey: getCurrentHourKey()
      };
      setActiveStreamPair(pair);
      refreshKpiAndSnrDisplay();
    },

    onPepperstoneTick: function (pair, price) {
      const normalized = normalizePairName(pair);
      const numPrice = Number(price);
      if (!normalized || Number.isNaN(numPrice)) return;

      if (normalized === terminalState.activePair) {
        stepLiveCandleMotion(numPrice);
      }

      const sig = terminalState.activeSignal;
      if (!sig || sig.pair !== normalized) return;

      if (sig.hourKey !== getCurrentHourKey()) {
        terminalState.activeSignal = null;
        refreshKpiAndSnrDisplay();
        return;
      }

      const preset = PAIR_PRESETS[normalized] || { pipSize: 0.1 };
      const isBuy = sig.direction === "BUY";
      const hitTp = isBuy ? numPrice >= sig.tp : numPrice <= sig.tp;
      const hitSl = isBuy ? numPrice <= sig.sl : numPrice >= sig.sl;

      if (hitTp) {
        const gainedPips = Math.abs(sig.tp - sig.entry) / preset.pipSize;
        terminalState.winCount += 1;
        terminalState.netPips += gainedPips;
        terminalState.activeSignal = null;
        refreshKpiAndSnrDisplay();
        showSingleToast("TP Tersentuh! +" + Math.round(gainedPips) + " Pips");
      } else if (hitSl) {
        const lostPips = Math.abs(sig.entry - sig.sl) / preset.pipSize;
        terminalState.lossCount += 1;
        terminalState.netPips -= lostPips;
        terminalState.activeSignal = null;
        refreshKpiAndSnrDisplay();
        showSingleToast("SL Tersentuh! -" + Math.round(lostPips) + " Pips");
      }
    }
  };

  function buildSpokenBriefingText() {
    const pair = terminalState.activePair;
    const preset = PAIR_PRESETS[pair] || { decimals: 2 };
    const priceStr = terminalState.livePrice.toFixed(preset.decimals);
    const nemotronText = getLatestNemotronSummary();

    if (nemotronText) {
      const clipped = nemotronText.slice(0, 220);
      return "Pembaruan AI GenZ Forex untuk " + pair + " di harga " + priceStr + ". Ringkasan Nemotron: " + clipped;
    }

    const first = terminalState.candles[0];
    const last = terminalState.candles[terminalState.candles.length - 1];
    const trend =
      first && last && last.close > first.open
        ? "cenderung menguat bertahap"
        : first && last && last.close < first.open
        ? "mengalami tekanan koreksi"
        : "bergerak dalam fase konsolidasi";

    return (
      "Pembaruan Live Stream Hub untuk " + pair + ". " +
      "Saat ini harga berada di sekitar level " + priceStr + " dan " + trend + ". " +
      "Menunggu sinkronisasi penuh pusat harga Pepperstone untuk mengaktifkan perhitungan otomatis Stop Loss, Take Profit, serta Support 1 dan Resistance 1."
    );
  }

  function stopAiVoiceBriefing() {
    const playBtn = document.getElementById("gfToggleBriefing");
    const waveBars = document.getElementById("gfWaveBars");
    const statusText = document.getElementById("gfAudioStatusText");

    terminalState.isSpeaking = false;
    clearInterval(terminalState.speechTimerId);
    if (waveBars) waveBars.classList.remove("is-playing");
    if (playBtn) playBtn.innerHTML = "&#9654;";
    if (statusText) statusText.textContent = "Suara AI Siap";

    try {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    } catch (_) {}
  }

  function toggleAiVoiceBriefing() {
    if (terminalState.isSpeaking) {
      stopAiVoiceBriefing();
      showSingleToast("Suara AI dihentikan");
      return;
    }

    const playBtn = document.getElementById("gfToggleBriefing");
    const waveBars = document.getElementById("gfWaveBars");
    const statusText = document.getElementById("gfAudioStatusText");
    const timerEl = document.getElementById("gfAudioTimer");

    terminalState.isSpeaking = true;
    terminalState.speechSeconds = 0;
    if (waveBars) waveBars.classList.add("is-playing");
    if (playBtn) playBtn.innerHTML = "&#10074;&#10074;";
    if (statusText) statusText.textContent = "AI Berbicara...";

    clearInterval(terminalState.speechTimerId);
    terminalState.speechTimerId = setInterval(() => {
      terminalState.speechSeconds += 1;
      const mins = Math.floor(terminalState.speechSeconds / 60);
      const secs = String(terminalState.speechSeconds % 60).padStart(2, "0");
      if (timerEl) timerEl.textContent = mins + ":" + secs + " / AI";
    }, 1000);

    const script = buildSpokenBriefingText();

    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(script);
        utter.lang = "id-ID";
        utter.rate = 1.02;
        utter.pitch = 1.0;

        const voices = window.speechSynthesis.getVoices();
        const idVoice = voices.find((v) => /id[-_]ID/i.test(v.lang));
        if (idVoice) utter.voice = idVoice;

        utter.onend = () => stopAiVoiceBriefing();
        utter.onerror = () => stopAiVoiceBriefing();

        window.speechSynthesis.speak(utter);
        showSingleToast("Membacakan analisis " + terminalState.activePair);
        return;
      } catch (_) {}
    }

    showSingleToast(script.slice(0, 90) + "...");
    setTimeout(stopAiVoiceBriefing, 8000);
  }

  function resolveUserProfile() {
    try {
      const cached = JSON.parse(localStorage.getItem("genz_profile_cache") || "{}");
      const rawName = String(cached.username || "").trim();
      const email = String(cached.email || "").trim().toLowerCase();
      const userId = String(cached.id || "").trim();
      const rawPlan = String(cached.paket || cached.package || cached.plan || cached.tier || "").trim();

      const isDev = email === "anjassghhbv@gmail.com" || /^developer$/i.test(rawName);
      const displayName = (rawName || (isDev ? "Developer" : "Trader")).toUpperCase();
      const shortId = userId ? "GZ-" + userId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 5).toUpperCase() : "GZ-48CD6";

      let tierBadge = "FREE ACCESS";
      let accessText = "Active: Free Access • Menunggu Feed Pepperstone";

      if (isDev) {
        tierBadge = "DEVELOPER VIP";
        accessText = "Active: VIP Access • Menunggu Feed Pepperstone";
      } else if (/vip|ultimate|elite/i.test(rawPlan) || cached.is_vip) {
        tierBadge = "VIP ACCESS";
        accessText = "Active: VIP Access • Menunggu Feed Pepperstone";
      } else if (/pro|premium/i.test(rawPlan) || cached.is_pro) {
        tierBadge = "PRO ACCESS";
        accessText = "Active: Pro Access • Menunggu Feed Pepperstone";
      } else if (/basic|starter/i.test(rawPlan)) {
        tierBadge = "BASIC ACCESS";
        accessText = "Active: Basic Access • Menunggu Feed Pepperstone";
      }

      const titleEl = document.getElementById("gfHeroTitle");
      const subEl = document.getElementById("gfHeroSub");
      const badgeEl = document.getElementById("gfHeroBadge");

      if (titleEl && (rawName || isDev)) titleEl.textContent = displayName + " • ELITE PRO TERMINAL";
      if (subEl) subEl.textContent = "ID: " + shortId + " • " + accessText;
      if (badgeEl) badgeEl.textContent = tierBadge;

      return { displayName, shortId, tierBadge, accessText };
    } catch (_) {
      return {
        displayName: "DEVELOPER",
        shortId: "GZ-48CD6",
        tierBadge: "DEVELOPER VIP",
        accessText: "Active: VIP Access • Menunggu Feed Pepperstone"
      };
    }
  }

  function updateMarketOrbitSession() {
    const badge = document.getElementById("gfSessionBadge");
    if (!badge) return;
    const utcHour = new Date().getUTCHours();
    let label = "SYDNEY / ASIA ORBIT";
    if (utcHour >= 13 && utcHour < 16) label = "LONDON-NY OVERLAP";
    else if (utcHour >= 8 && utcHour < 16) label = "LONDON ORBIT ACTIVE";
    else if (utcHour >= 16 && utcHour < 21) label = "NEW YORK ORBIT ACTIVE";
    badge.textContent = label;
  }

  function showSingleToast(message) {
    document.querySelectorAll(".toast, [id*='toast']:not(#gfMiniToast)").forEach((el) => {
      el.style.display = "none";
    });

    let toast = document.getElementById("gfMiniToast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "gfMiniToast";
      Object.assign(toast.style, {
        position: "fixed",
        left: "50%",
        bottom: "94px",
        transform: "translateX(-50%)",
        background: "rgba(10, 18, 30, 0.96)",
        color: "#2dd4bf",
        border: "1px solid rgba(45, 212, 191, 0.5)",
        padding: "8px 15px",
        borderRadius: "999px",
        fontSize: "12px",
        fontWeight: "700",
        maxWidth: "88vw",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
        boxShadow: "0 10px 25px rgba(0, 0, 0, 0.55)",
        zIndex: "9999",
        pointerEvents: "none",
        transition: "opacity 0.2s ease"
      });
      document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.style.opacity = "1";
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => { toast.style.opacity = "0"; }, 2400);
  }

  function openHubDrawer(title, bodyHtml) {
    let backdrop = document.getElementById("gfHubDrawer");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "gfHubDrawer";
      backdrop.className = "gf-drawer-backdrop";
      backdrop.innerHTML =
        '<div class="gf-drawer-card" role="dialog" aria-modal="true">' +
          '<div class="gf-drawer-head">' +
            '<strong id="gfDrawerTitle"></strong>' +
            '<button type="button" class="gf-drawer-close" id="gfDrawerClose">Tutup ✕</button>' +
          '</div>' +
          '<div id="gfDrawerBody"></div>' +
        '</div>';
      document.body.appendChild(backdrop);
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.classList.remove("is-open");
      });
      document.getElementById("gfDrawerClose").addEventListener("click", () => {
        backdrop.classList.remove("is-open");
      });
    }
    document.getElementById("gfDrawerTitle").textContent = title;
    document.getElementById("gfDrawerBody").innerHTML = bodyHtml;
    backdrop.classList.add("is-open");
  }

  function handleQuickTool(action) {
    const profile = resolveUserProfile();

    if (action === "news") {
      if (window.GenZHub && typeof window.GenZHub.switchTab === "function") {
        window.GenZHub.switchTab("news");
      } else {
        document.getElementById("nav-news")?.click();
      }
      return;
    }

    if (action === "paket") {
      openHubDrawer(
        "Paket Sinyal VIP & Status Akses",
        '<div class="gf-drawer-box">' +
          '<div style="font-weight:800;color:var(--accent-gold);">Status Akun: ' + profile.tierBadge + '</div>' +
          '<div style="color:var(--accent-pos);margin-top:3px;">● ' + profile.accessText + '</div>' +
        '</div>' +
        '<div class="gf-drawer-box">' +
          '<strong>Alur Otomatis Terminal:</strong><br>' +
          '&bull; Ringkasan Berita AI Nemotron (Siklus 2 Jam)<br>' +
          '&bull; Transfer ke AI Chart (SL, TP, Support 1 &amp; Resistance 1)<br>' +
          '&bull; Sinkronisasi Live Feed Pepperstone ke Win Rate &amp; Net Pips' +
        '</div>'
      );
      return;
    }

    if (action === "cs") {
      openHubDrawer(
        "Priority CS 24/7 (VIP Support)",
        '<div class="gf-drawer-box">' +
          '<div style="font-weight:800;color:var(--accent-primary);">Jalur Bantuan Prioritas Aktif</div>' +
          '<div style="margin-top:4px;">Bantuan integrasi Pepperstone, paket VIP/Pro, dan sinkronisasi indikator TradingView.</div>' +
        '</div>' +
        '<div class="gf-drawer-box">Kontak Resmi: <strong style="color:var(--accent-gold);">support@zainstore.my.id</strong></div>'
      );
    }
  }

  function syncAllBerandaState() {
    ensureBerandaModulesPlaced();
    resolveUserProfile();
    setActiveStreamPair(detectPairFromStorageOrChart());
    refreshKpiAndSnrDisplay();
    updateMarketOrbitSession();
  }

  function initHubInteractions() {
    syncAllBerandaState();

    // Kunci posisi ulang setelah splash screen & rendering profil selesai
    [350, 1000, 2200, 3500].forEach((ms) => setTimeout(syncAllBerandaState, ms));
    window.addEventListener("load", syncAllBerandaState);

    // Self-healing MutationObserver pada Beranda jika skrip lain merender ulang ucapan
    const berandaRoot = getBerandaRoot();
    if (berandaRoot && typeof MutationObserver !== "undefined") {
      let debounceTimer = null;
      const obs = new MutationObserver(() => {
        if (terminalState.isMutatingDom) return;
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(syncAllBerandaState, 60);
      });
      obs.observe(berandaRoot, { childList: true, subtree: true });
    }

    setInterval(() => stepLiveCandleMotion(), 1400);
    setInterval(updateMarketOrbitSession, 60000);

    // Sinkronkan pair saat pengguna klik pair di Beranda atau halaman Chart
    const handlePairSelection = (e) => {
      const picked = normalizePairName(e.target && (e.target.value || e.target.textContent));
      if (picked) {
        try { localStorage.setItem("genz_active_pair", picked); } catch (_) {}
        setActiveStreamPair(picked);
        refreshKpiAndSnrDisplay();
      }
    };

    if (berandaRoot) {
      berandaRoot.addEventListener("click", handlePairSelection);
    }

    const chartView = document.getElementById("view-chart");
    if (chartView) {
      chartView.addEventListener("click", handlePairSelection);
      chartView.addEventListener("change", handlePairSelection);
    }

    const playBtn = document.getElementById("gfToggleBriefing");
    if (playBtn) {
      playBtn.addEventListener("click", toggleAiVoiceBriefing);
    }

    document.querySelectorAll(".gf-tool-chip[data-hub-action]").forEach((chip) => {
      chip.addEventListener("click", () => {
        handleQuickTool(chip.getAttribute("data-hub-action"));
      });
    });

    const navMenu = document.getElementById("nav-menu");
    if (navMenu) {
      navMenu.addEventListener("click", () => {
        if (document.body) document.body.setAttribute("data-active-tab", "menu");
        const sec = document.getElementById("view-menu");
        if (sec) sec.classList.remove("hidden");
        setActiveStreamPair(detectPairFromStorageOrChart());
      });
    }

    const navHome = document.getElementById("nav-home") || document.getElementById("nav-beranda");
    if (navHome) {
      navHome.addEventListener("click", () => {
        if (document.body) document.body.setAttribute("data-active-tab", "home");
        syncAllBerandaState();
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initHubInteractions);
  } else {
    initHubInteractions();
  }
})();
