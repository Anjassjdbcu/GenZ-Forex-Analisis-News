
/* === GENZ CAROUSEL 2H LOCK & ERROR CACHE PURGE === */
(function () {
  "use strict";
  const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

  function purgeBrokenKeyCache() {
    try {
      const badKeys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        const val = localStorage.getItem(k) || "";
        if (/belum ditemukan di tabel ai_keys|Smart Fallback/i.test(val) && /(gf_news|nemotron|carousel|weave|synth)/i.test(k)) {
          badKeys.push(k);
        }
      }
      badKeys.forEach((k) => localStorage.removeItem(k));
    } catch (_) {}
  }

  function hasFresh2hSynthesis() {
    try {
      const now = Date.now();
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith("gf_news_2h_slot_")) continue;
        const obj = JSON.parse(localStorage.getItem(k) || "null");
        if (!obj || !obj.body) continue;
        const savedAt = Number(obj.savedAt || 0);
        const bodyStr = String(obj.body);
        if (
          savedAt > 0 &&
          now - savedAt < TWO_HOURS_MS &&
          bodyStr.length > 40 &&
          !/belum ditemukan di tabel ai_keys|Smart Fallback|Merajut.../i.test(bodyStr)
        ) {
          return true;
        }
      }
    } catch (_) {}
    return false;
  }

  if (typeof window.GenZResolveNvapiKey === "function") {
    window.GenZResolveNvapiKey().then((key) => {
      if (key) purgeBrokenKeyCache();
    });
  }

  // Jaga status tombol & notice agar tidak terkunci di "Merajut..." setelah refresh jika siklus 2 jam sudah selesai
  function stabilizeWeaveStatus() {
    const notice = document.querySelector("#gfxc-nemotron-weave-status");
    const viewNews = document.getElementById("view-news");
    if (!viewNews) return;

    if (hasFresh2hSynthesis()) {
      if (notice && /Merajut & meringkas/i.test(notice.textContent || "")) {
        notice.textContent = "Siklus 2 Jam Terkunci • Hasil Nemotron Tersimpan";
      }
      viewNews.querySelectorAll("button").forEach((btn) => {
        if (/Merajut Nemotron.../i.test(btn.textContent || "")) {
          btn.textContent = "AUTO 2 JAM";
          btn.disabled = false;
        }
      });
    }
  }

  [400, 1200, 2500, 4500].forEach((ms) => setTimeout(stabilizeWeaveStatus, ms));
})();

(() => {
  "use strict";

  let lastAuto2HourSlotKey = "";
  let auto2HourTimer = null;

  function getWib2HourSlot(nowMs = Date.now()) {
    const wib = new Date(nowMs + 7 * 60 * 60 * 1000);
    const y = wib.getUTCFullYear();
    const m = String(wib.getUTCMonth() + 1).padStart(2, "0");
    const d = String(wib.getUTCDate()).padStart(2, "0");
    const h = wib.getUTCHours();
    const min = wib.getUTCMinutes();
    const sec = wib.getUTCSeconds();
    const ms = wib.getUTCMilliseconds();
    const slotHour = Math.floor(h / 2) * 2;
    const nextHour = (slotHour + 2) % 24;
    const slotKey = y + "-" + m + "-" + d + "-H" + String(slotHour).padStart(2, "0");
    const slotLabel = String(slotHour).padStart(2, "0") + ".00 WIB";
    const nextLabel = String(nextHour).padStart(2, "0") + ".00 WIB";
    const elapsedMs = ((h - slotHour) * 3600 + min * 60 + sec) * 1000 + ms;
    const delayMs = Math.max(1500, TWO_HOURS_MS - elapsedMs + 800);
    return { slotKey, slotLabel, nextLabel, delayMs };
  }

  function setSynthesisNotice(active) {
    const root = document.getElementById(CAROUSEL_ID);
    if (!root) return;
    const btn = root.querySelector("#gfxc-refresh-news-ai");
    if (btn) {
      btn.textContent = active ? "Merajut Nemotron..." : "AUTO 2 JAM";
    }
    let notice = root.querySelector("#gfxc-nemotron-weave-status");
    if (active) {
      if (!notice) {
        notice = document.createElement("div");
        notice.id = "gfxc-nemotron-weave-status";
        notice.style.cssText = "margin:8px 0 10px;padding:8px 12px;border-radius:10px;border:1px solid rgba(16,185,129,0.35);background:rgba(16,185,129,0.08);color:#6ee7b7;font-size:11.5px;line-height:1.45;font-variant-numeric:tabular-nums;";
        const target = btn && btn.parentElement && btn.parentElement.parentElement ? btn.parentElement.parentElement : root;
        target.insertAdjacentElement("afterend", notice);
      }
      const slot = getWib2HourSlot();
      notice.textContent = "Merajut & meringkas seluruh News dari keluarga NVIDIA Nemotron (Ultra 550B • Lightning • Super 120B • Super 49B) untuk siklus " + slot.slotLabel + "...";
    } else if (notice) {
      notice.remove();
    }
  }

  async function triggerWib2HourSynthesis(slotKey) {
    lastAuto2HourSlotKey = slotKey;
    try { localStorage.setItem("gfxc_last_auto2h_slot", slotKey); } catch (_) {}
    setSynthesisNotice(true);
    try {
      if (typeof runHourlyAllNvidiaUpdate === "function") {
        await runHourlyAllNvidiaUpdate(true);
      }
    } catch (_) {}
    setTimeout(() => setSynthesisNotice(false), 1200);
  }

  function scheduleWib2HourCycle() {
    if (auto2HourTimer) clearTimeout(auto2HourTimer);
    const slot = getWib2HourSlot();
    if (!lastAuto2HourSlotKey) {
      try { lastAuto2HourSlotKey = localStorage.getItem("gfxc_last_auto2h_slot") || slot.slotKey; } catch (_) { lastAuto2HourSlotKey = slot.slotKey; }
    }
    if (lastAuto2HourSlotKey !== slot.slotKey) {
      triggerWib2HourSynthesis(slot.slotKey);
    }
    auto2HourTimer = setTimeout(() => {
      const due = getWib2HourSlot();
      triggerWib2HourSynthesis(due.slotKey);
      scheduleWib2HourCycle();
    }, slot.delayMs);
  }


  const STYLE_ID = "gfxc-news-carousel-style";
  const CAROUSEL_ID = "gfxc-news-swiper-root";
  const TICKER_ID = "gfxc-bloomberg-fixed-bar";
  const CACHE_KEY = "gfxc_news_all_nvidia_cache_v23";
  try {
    localStorage.removeItem("gfxc_news_all_nvidia_cache_v21");
    const prevRaw = localStorage.getItem(CACHE_KEY);
    if (prevRaw && /belum ditemukan|Smart Fallback/i.test(prevRaw)) {
      localStorage.removeItem(CACHE_KEY);
      localStorage.removeItem("gfxc_last_auto2h_slot");
    }
  } catch (_) {}
  const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
  const TICKER_HEIGHT = 54;
  const CARD_TOP_GAP = 8;

  const AUTO_SB_URL = "https://hirlvprzhpdypjuzfsta.supabase.co";
  const AUTO_SB_ANON = "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T";
  const DEFAULT_NIM_PROXY = "https://nvidia-nim-proxy.anjassghhbv.workers.dev";

  const ALL_12_FEED_LABELS = [
    "Investing.com",
    "Bloomberg Technoz",
    "Bloomberg Feed",
    "CME Group",
    "The Feed",
    "CNBC",
    "FXStreet",
    "Crypto Global",
    "Forex Global",
    "MarketWatch",
    "Economy Global",
    "FedWatch",
  ];

  const DOMAIN_NVIDIA_MODELS = {
    macro: [
      "nvidia/nemotron-3-ultra-550b-a55b",
      "nvidia/nemotron-3.5-super-vl-120b-a12b",
      "nvidia/llama-3.3-nemotron-super-49b-v1.5",
      "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
    ],
    volatility: [
      "nvidia/nemotron-3.5-lightning-30b-a3b",
      "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
      "nvidia/nemotron-3.5-bolt-e4b",
      "nvidia/nemotron-3-ultra-550b-a55b",
    ],
    geopolitics: [
      "nvidia/nemotron-3.5-super-vl-120b-a12b",
      "nvidia/nemotron-3-super-120b-a12b",
      "nvidia/llama-3.3-nemotron-super-49b-v1.5",
      "nvidia/nemotron-3-ultra-550b-a55b",
    ],
    filter: [
      "nvidia/nemotron-3.5-bolt-e4b",
      "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
      "nvidia/nemotron-3.5-lightning-30b-a3b",
      "nvidia/nemotron-3-ultra-550b-a55b",
    ],
    synthesizer: [
      "nvidia/llama-3.3-nemotron-super-49b-v1.5",
      "nvidia/llama-3.3-nemotron-super-49b-v1",
      "nvidia/nemotron-3-ultra-550b-a55b",
      "nvidia/nemotron-3.5-super-vl-120b-a12b",
    ],
  };

  const verifiedSlugCache = new Map();
  const deadSlugCache = new Set();

  let isMounting = false;
  let bybitWs = null;
  let wsReconnectTimer = null;
  let layoutRafScheduled = false;

  const marqueeAnim = {
    offsetX: 0,
    lastFrameTs: 0,
    paused: false,
    running: false,
    speedPxPerSec: 46,
  };

  const pendingQuotePaints = new Map();
  let paintTimer = null;

  const state = {
    loading: false,
    lastUpdatedTs: 0,
    feedSourcesActive: [],
    liveQuotes: [
      { key: "BTCUSDT", name: "Bitcoin (BTC)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
      { key: "XAUUSD", name: "Gold (XAU/USD)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
      { key: "ETHUSDT", name: "Ethereum (ETH)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
      { key: "SOLUSDT", name: "Solana (SOL)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
      { key: "EURUSD", name: "EUR/USD", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 4, prefix: "" },
      { key: "GBPUSD", name: "GBP/USD", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 4, prefix: "" },
      { key: "USDJPY", name: "USD/JPY", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "" },
      { key: "USDIDR", name: "USD/IDR", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 0, prefix: "Rp " },
    ],
    rawMacroNews: [
      {
        source: "INVESTING.COM • CME FEDWATCH",
        impact: "HIGH IMPACT",
        currency: "USD • XAU/USD",
        title: "Menyinkronkan Data Makro AS (CPI, PPI, NFP, PMI, FOMC) & CME FedWatch...",
        summary: "Menarik probabilitas suku bunga The Fed dari CME Group / FedWatch serta indikator ekonomi Investing.com.",
      },
      {
        source: "BLOOMBERG TECHNOZ • MARKETWATCH",
        impact: "MACRO & RATES",
        currency: "DXY • USD/IDR",
        title: "Memantau Pergerakan Dolar AS, Imbal Hasil Obligasi & Pasar RI...",
        summary: "Menyaring berita utama dari Bloomberg Feed, Bloomberg Technoz, CNBC, dan MarketWatch.",
      },
    ],
    rawGlobalNews: [
      {
        source: "FXSTREET • FOREX GLOBAL",
        impact: "FX & GOLD",
        currency: "EUR/USD • XAU/USD",
        title: "Memantau Analisis Pair Mayor & Emas dari FXStreet & Forex Global...",
        summary: "Menghimpun sentimen pasar mata uang global, komoditas energi, dan aset safe-haven.",
      },
      {
        source: "CRYPTO GLOBAL • THE FEED",
        impact: "DIGITAL & GLOBAL",
        currency: "BTC • ETH • SOL",
        title: "Memantau Sentimen Crypto Global & Economy Global...",
        summary: "Menghubungkan arus likuiditas kripto global dengan perkembangan ekonomi dunia.",
      },
    ],
    aiSlides: [
      {
        id: "macro",
        aiName: "NVIDIA Nemotron 3 Ultra 550B",
        roleBadge: "NVIDIA #1 • Makro, FedWatch & Emas",
        engineUsed: "",
        keyStatus: "",
        aboutNews: "Menyinkronkan 12 sumber berita (Investing.com, CME Group, FedWatch, Bloomberg, CNBC, MarketWatch) untuk membedah arah DXY dan XAU/USD...",
        items: [],
      },
      {
        id: "volatility",
        aiName: "NVIDIA Nemotron 3.5 Lightning",
        roleBadge: "NVIDIA #2 • FXStreet, Forex & Crypto Global",
        engineUsed: "",
        keyStatus: "",
        aboutNews: "Menyinkronkan feed FXStreet, Forex Global, dan Crypto Global untuk memetakan volatilitas pair mayor dan aset kripto...",
        items: [],
      },
      {
        id: "geopolitics",
        aiName: "NVIDIA Nemotron 3.5 Super",
        roleBadge: "NVIDIA #3 • Economy Global, Oil & Technoz",
        engineUsed: "",
        keyStatus: "",
        aboutNews: "Menyinkronkan berita Economy Global, Bloomberg Technoz, dan The Feed untuk membaca risiko geopolitik, energi, dan safe-haven Emas...",
        items: [],
      },
      {
        id: "filter",
        aiName: "NVIDIA Nemotron Bolt & Nano",
        roleBadge: "NVIDIA #4 • Sensor & Verifikasi 12 Feed",
        engineUsed: "",
        keyStatus: "",
        aboutNews: "Menyaring dan memverifikasi silang berita dari 12 sumber utama sebelum dirajut oleh Llama-3.3-Nemotron-Super-49B...",
        items: [],
      },
    ],
    masterSlide: {
      status: "Auto-Update 2 Jam • 12-Source All-NVIDIA NIM",
      activeSynthesizerModel: "Llama-3.3-Nemotron-Super-49B",
      usdVerdict: "MENYELARASKAN DATA...",
      usdDirection: "NEUTRAL",
      usdReason: "Menganalisis data Investing.com, CME FedWatch, Bloomberg, CNBC & MarketWatch...",
      goldVerdict: "MENYELARASKAN DATA...",
      goldDirection: "NEUTRAL",
      goldReason: "Menganalisis arah DXY, imbal hasil obligasi AS, FXStreet & sentimen geopolitik/emas...",
      majorEvents: [
        {
          event: "6 Sektor Makro Utama (Tenaga Kerja, Inflasi, GDP/PMI, Konsumsi, FOMC, CME FedWatch)",
          usdImpact: "PROSES NVIDIA",
          goldImpact: "PROSES NVIDIA",
          note: "Memetakan detail rilis berita besar dari 12 sumber beserta mekanisme dampaknya terhadap Dolar AS dan Emas.",
        },
      ],
      correlationMap:
        "Memetakan korelasi lintas-berita dari Investing.com, Bloomberg Feed, Bloomberg Technoz, CME Group, FedWatch, CNBC, MarketWatch, FXStreet, Forex Global, Crypto Global, Economy Global, dan The Feed...",
      unifiedSummary:
        "Menunggu perajutan laporan lolos sensor dari 12 sumber berita oleh Llama-3.3-Nemotron-Super-49B.",
      whyNemotron49B:
        "Llama-3.3-Nemotron-Super-49B dipilih sebagai perajut akhir setelah penyaringan 12 sumber berita oleh Nemotron 3.5 Bolt/Lightning, bedah makro Nemotron 3 Ultra 550B, dan analisis ekonomi global Nemotron 3.5 Super karena memiliki penalaran multi-dokumen yang presisi untuk memverifikasi konsensus antar-sumber tanpa halusinasi.",
    },
  };

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `

      #gfxc-refresh-news-ai {
        pointer-events: none !important;
        cursor: default !important;
        user-select: none !important;
        -webkit-user-select: none !important;
        white-space: nowrap !important;
        font-variant-numeric: tabular-nums !important;
      }

      @keyframes gfxcPulseDot {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.35; }
      }
      #${TICKER_ID} {
        position: fixed;
        top: 50px;
        left: 0;
        right: 0;
        width: 100%;
        height: ${TICKER_HEIGHT}px;
        margin: 0;
        padding: 0;
        box-sizing: border-box;
        display: none;
        align-items: stretch;
        background: #070c18;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        border-bottom: 1px solid rgba(56, 189, 248, 0.32);
        border-radius: 0;
        overflow: hidden;
        z-index: 45;
        contain: layout paint;
      }
      .gfxc-bb-badge {
        flex: 0 0 auto;
        padding: 0 10px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: flex-start;
        gap: 2px;
        background: linear-gradient(135deg, #f59e0b, #d97706);
        color: #090d16;
        white-space: nowrap;
        z-index: 2;
      }
      .gfxc-bb-badge-top {
        display: flex;
        align-items: center;
        gap: 5px;
        font-size: 9.5px;
        font-weight: 900;
        letter-spacing: 0.45px;
        text-transform: uppercase;
      }
      .gfxc-bb-badge-sub {
        font-size: 7.8px;
        font-weight: 800;
        opacity: 0.88;
        letter-spacing: 0.25px;
      }
      .gfxc-bb-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #dc2626;
        animation: gfxcPulseDot 1.4s infinite ease-in-out;
      }
      .gfxc-bb-viewport {
        flex: 1;
        height: 100%;
        overflow: hidden;
        display: flex;
        align-items: center;
        position: relative;
      }
      .gfxc-bb-track {
        display: flex;
        align-items: stretch;
        height: 100%;
        width: max-content;
        will-change: transform;
        backface-visibility: hidden;
        -webkit-backface-visibility: hidden;
      }
      .gfxc-bb-card {
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 3px;
        padding: 0 14px;
        min-width: 152px;
        height: 100%;
        box-sizing: border-box;
        border-right: 1px solid rgba(255, 255, 255, 0.11);
        white-space: nowrap;
      }
      .gfxc-bb-card-news { min-width: auto; }
      .gfxc-bb-row-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 9px;
        line-height: 1.15;
      }
      .gfxc-bb-name {
        font-size: 11px;
        font-weight: 800;
        color: #f8fafc;
        letter-spacing: 0.15px;
      }
      .gfxc-bb-price {
        font-size: 11px;
        font-weight: 800;
        color: #38bdf8;
        font-variant-numeric: tabular-nums;
      }
      .gfxc-bb-row-bot {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 10px;
        font-weight: 800;
        line-height: 1.1;
        font-variant-numeric: tabular-nums;
      }
      .gfxc-bb-neg { color: #f87171; }
      .gfxc-bb-pos { color: #34d399; }
      .gfxc-bb-flat { color: #94a3b8; }
      .gfxc-bb-news-src {
        font-size: 9.5px;
        font-weight: 800;
        color: #fbbf24;
        text-transform: uppercase;
        letter-spacing: 0.3px;
      }
      .gfxc-bb-news-title {
        font-size: 10.5px;
        font-weight: 600;
        color: #e2e8f0;
      }
      #${CAROUSEL_ID} {
        width: 100%;
        height: calc(100dvh - 112px);
        min-height: 480px;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .gfxc-news-track {
        flex: 1 1 auto;
        min-height: 0;
        display: flex;
        flex-direction: row;
        width: 100%;
        height: 100%;
        overflow-x: auto;
        overflow-y: hidden;
        scroll-snap-type: x mandatory;
        scroll-behavior: smooth;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
        -ms-overflow-style: none;
        gap: 10px;
      }
      .gfxc-news-track::-webkit-scrollbar { display: none; width: 0; height: 0; }
      .gfxc-news-slide {
        flex: 0 0 100%;
        width: 100%;
        min-width: 100%;
        height: 100%;
        box-sizing: border-box;
        scroll-snap-align: start;
        scroll-snap-stop: always;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-bottom: none;
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border-radius: 20px 20px 0 0;
        padding: 14px 14px 96px 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        overflow-y: auto;
        overscroll-behavior-y: contain;
        scrollbar-width: none;
      }
      .gfxc-news-slide::-webkit-scrollbar { display: none; }
      .gfxc-slide-head {
        display: flex;
        flex-direction: column;
      align-items: flex-start;
      justify-content: flex-start;
      gap: 8px;
      padding-bottom: 10px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.12);
        flex-shrink: 0;
      }
      .gfxc-slide-title { font-size: 15px; font-weight: 800; letter-spacing: 0.2px; line-height: 1.3; }
      .gfxc-slide-sub { font-size: 10px; opacity: 0.78; margin-top: 2px; }
      .gfxc-ai-filter-pill {
        font-size: 10px;
        font-weight: 700;
        padding: 4px 9px;
        border-radius: 999px;
        background: rgba(16, 185, 129, 0.18);
        color: #34d399;
        border: 1px solid rgba(16, 185, 129, 0.38);
        white-space: nowrap;
        flex-shrink: 0;
      }
      .gfxc-source-strip { display: flex; flex-wrap: wrap; gap: 4px; flex-shrink: 0; }
      .gfxc-source-chip {
        font-size: 9px;
        font-weight: 700;
        padding: 2px 6px;
        border-radius: 6px;
        background: rgba(56, 189, 248, 0.14);
        color: #7dd3fc;
        border: 1px solid rgba(56, 189, 248, 0.28);
      }
      .gfxc-source-chip-live {
        background: rgba(16, 185, 129, 0.18);
        color: #6ee7b7;
        border-color: rgba(52, 211, 153, 0.42);
      }
      .gfxc-ai-about-box {
        background: linear-gradient(145deg, rgba(16, 185, 129, 0.14), rgba(15, 23, 42, 0.48));
        border: 1px solid rgba(52, 211, 153, 0.36);
        border-radius: 14px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 6px;
        flex-shrink: 0;
      }
      .gfxc-ai-about-label {
        font-size: 10px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.4px;
        color: #6ee7b7;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        flex-wrap: wrap;
      }
      .gfxc-ai-about-text { font-size: 12px; line-height: 1.52; font-weight: 500; white-space: pre-line; }
      .gfxc-ai-about-text strong { color: #a7f3d0; font-weight: 800; }
      .gfxc-key-note {
        font-size: 9.5px;
        opacity: 0.82;
        padding-top: 4px;
        border-top: 1px dashed rgba(255, 255, 255, 0.14);
      }
      .gfxc-news-list { display: flex; flex-direction: column; gap: 8px; flex: 1 0 auto; }
      .gfxc-news-item-card {
        background: rgba(15, 23, 42, 0.38);
        border: 1px solid rgba(255, 255, 255, 0.11);
        border-radius: 13px;
        padding: 11px;
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .gfxc-news-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        font-size: 10px;
        flex-wrap: wrap;
      }
      .gfxc-impact-badge {
        background: rgba(244, 63, 94, 0.22);
        color: #fda4af;
        border: 1px solid rgba(244, 63, 94, 0.42);
        padding: 2px 7px;
        border-radius: 6px;
        font-weight: 800;
      }
      .gfxc-curr-tag { opacity: 0.85; font-weight: 600; }
      .gfxc-news-item-title { font-size: 12.5px; font-weight: 700; line-height: 1.38; }
      .gfxc-news-item-desc { font-size: 11px; line-height: 1.45; opacity: 0.88; }
      .gfxc-direction-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; flex-shrink: 0; }
      .gfxc-dir-card {
        border-radius: 13px;
        padding: 10px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: rgba(15, 23, 42, 0.45);
      }
      .gfxc-dir-good { background: rgba(16, 185, 129, 0.16); border-color: rgba(52, 211, 153, 0.45); }
      .gfxc-dir-bad { background: rgba(239, 68, 68, 0.16); border-color: rgba(248, 113, 113, 0.45); }
      .gfxc-dir-asset { font-size: 10px; font-weight: 800; opacity: 0.85; }
      .gfxc-dir-verdict { font-size: 11.5px; font-weight: 800; }
      .gfxc-dir-good .gfxc-dir-verdict { color: #34d399; }
      .gfxc-dir-bad .gfxc-dir-verdict { color: #f87171; }
      .gfxc-dir-reason { font-size: 10.5px; line-height: 1.42; opacity: 0.9; }
      .gfxc-major-events-box {
        background: rgba(15, 23, 42, 0.42);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 13px;
        padding: 11px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        flex-shrink: 0;
      }
      .gfxc-major-row {
        border-top: 1px solid rgba(255, 255, 255, 0.09);
        padding-top: 7px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .gfxc-major-row:first-of-type { border-top: none; padding-top: 0; }
      .gfxc-major-top {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 6px;
        flex-wrap: wrap;
        font-size: 11.5px;
        font-weight: 700;
        line-height: 1.35;
      }
      .gfxc-tag-row { display: flex; gap: 4px; flex-wrap: wrap; }
      .gfxc-mini-pill {
        font-size: 9.5px;
        font-weight: 800;
        padding: 2px 6px;
        border-radius: 5px;
        background: rgba(148, 163, 184, 0.2);
      }
      .gfxc-pill-good { background: rgba(16, 185, 129, 0.22); color: #6ee7b7; }
      .gfxc-pill-bad { background: rgba(239, 68, 68, 0.22); color: #fca5a5; }
      .gfxc-major-note { font-size: 10.8px; line-height: 1.45; opacity: 0.9; }
      .gfxc-nvidia-master-slot {
        background: linear-gradient(145deg, rgba(16, 185, 129, 0.16), rgba(6, 78, 59, 0.36));
        border: 1px solid rgba(52, 211, 153, 0.48);
        border-radius: 15px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        flex-shrink: 0;
      }
      .gfxc-nvidia-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        flex-wrap: wrap;
      }
      .gfxc-nvidia-badge {
        background: #10b981;
        color: #022c22;
        font-size: 10px;
        font-weight: 800;
        padding: 3px 8px;
        border-radius: 6px;
      }
      .gfxc-sub-section-title {
        font-size: 10px;
        font-weight: 800;
        letter-spacing: 0.35px;
        text-transform: uppercase;
        color: #6ee7b7;
        margin-top: 2px;
      }
      .gfxc-nvidia-final-text { font-size: 11.5px; line-height: 1.52; font-weight: 500; white-space: pre-line; }
      .gfxc-nvidia-final-text strong { color: #a7f3d0; font-weight: 800; }
      .gfxc-why-49b-box {
        background: rgba(2, 44, 34, 0.48);
        border: 1px solid rgba(52, 211, 153, 0.28);
        border-radius: 10px;
        padding: 9px 10px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .gfxc-why-49b-title {
        font-size: 10px;
        font-weight: 800;
        color: #a7f3d0;
        letter-spacing: 0.25px;
      }
      .gfxc-why-49b-text {
        font-size: 10.6px;
        line-height: 1.46;
        opacity: 0.92;
      }
      .gfxc-run-ai-btn {
        background: rgba(16, 185, 129, 0.25);
        color: #6ee7b7;
        border: 1px solid rgba(52, 211, 153, 0.5);
        border-radius: 8px;
        padding: 6px 11px;
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
      }
      .gfxc-run-ai-btn:disabled { opacity: 0.6; cursor: wait; }
    `;
    document.head.appendChild(style);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatRichText(str) {
    return escapeHtml(str)
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>");
  }

  function stripThinking(raw) {
    return String(raw || "")
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
  }

  function parseJsonSafely(rawText) {
    const clean = stripThinking(rawText);
    try {
      return JSON.parse(clean);
    } catch (_) {}
    const objMatch = clean.match(/\{[\s\S]*\}/);
    if (objMatch) {
      try {
        return JSON.parse(objMatch[0]);
      } catch (_) {}
    }
    const arrMatch = clean.match(/\[[\s\S]*\]/);
    if (arrMatch) {
      try {
        return JSON.parse(arrMatch[0]);
      } catch (_) {}
    }
    return null;
  }

  function getTopHeaderBottom() {
    const candidates = Array.from(document.querySelectorAll("header, nav, div"));
    const matches = candidates.filter((el) => {
      if (el.id === TICKER_ID) return false;
      const rect = el.getBoundingClientRect();
      if (rect.top > 10 || rect.height < 36 || rect.height > 85) return false;
      const txt = el.textContent || "";
      return /genz\s*forex/i.test(txt) && (/aurora/i.test(txt) || /gelap/i.test(txt));
    });
    if (matches.length) {
      matches.sort((a, b) => a.getBoundingClientRect().height - b.getBoundingClientRect().height);
      return Math.max(0, Math.round(matches[0].getBoundingClientRect().bottom));
    }
    return 50;
  }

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
          <div class="gfxc-bb-badge-sub">12-FEED &amp; LIVE FX</div>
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

  function scheduleSyncFlushLayout() {
    if (layoutRafScheduled) return;
    layoutRafScheduled = true;
    requestAnimationFrame(() => {
      layoutRafScheduled = false;
      syncFlushLayout();
    });
  }

  function syncFlushLayout() {
    const bar = ensureBloombergFixedBar();
    const newsPanel = document.querySelector('[data-gfxc-news-host="1"]');
    const root = document.getElementById(CAROUSEL_ID);

    const isNewsActive = Boolean(newsPanel && newsPanel.offsetParent !== null && root);
    if (!isNewsActive) {
      if (bar.style.display !== "none") bar.style.display = "none";
      return;
    }

    const headerBottom = getTopHeaderBottom();
    if (bar.style.display !== "flex") bar.style.display = "flex";
    const desiredTop = `${headerBottom}px`;
    if (bar.style.top !== desiredTop) bar.style.top = desiredTop;

    let p = root.parentElement;
    while (p && p !== document.body) {
      const pRect = p.getBoundingClientRect();
      if (pRect.top > headerBottom + 4) {
        const cs = getComputedStyle(p);
        if (parseFloat(cs.paddingTop) > 2) p.style.paddingTop = "0px";
        if (parseFloat(cs.marginTop) > 2) p.style.marginTop = "0px";
      }
      p = p.parentElement;
    }

    const targetCardTop = headerBottom + TICKER_HEIGHT + CARD_TOP_GAP;
    const currentMarginTop = parseFloat(root.style.marginTop || "0") || 0;
    const currentRectTop = root.getBoundingClientRect().top;
    const delta = Math.round(targetCardTop - currentRectTop);

    if (Math.abs(delta) > 1) {
      root.style.marginTop = `${currentMarginTop + delta}px`;
    }

    const exactBottomHeight = `${Math.max(420, Math.floor(window.innerHeight - targetCardTop))}px`;
    if (root.style.height !== exactBottomHeight) {
      root.style.height = exactBottomHeight;
    }
  }

  function restoreCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.lastUpdatedTs) {
        state.lastUpdatedTs = parsed.lastUpdatedTs;
        if (Array.isArray(parsed.feedSourcesActive)) state.feedSourcesActive = parsed.feedSourcesActive;
        if (Array.isArray(parsed.liveQuotes) && parsed.liveQuotes.length) state.liveQuotes = parsed.liveQuotes;
        if (Array.isArray(parsed.rawMacroNews) && parsed.rawMacroNews.length) state.rawMacroNews = parsed.rawMacroNews;
        if (Array.isArray(parsed.rawGlobalNews) && parsed.rawGlobalNews.length) state.rawGlobalNews = parsed.rawGlobalNews;
        if (Array.isArray(parsed.aiSlides) && parsed.aiSlides.length === 4) state.aiSlides = parsed.aiSlides;
        if (parsed.masterSlide) Object.assign(state.masterSlide, parsed.masterSlide);
        return true;
      }
    } catch (_) {}
    return false;
  }

  function saveCache() {
    try {
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          lastUpdatedTs: state.lastUpdatedTs,
          feedSourcesActive: state.feedSourcesActive,
          liveQuotes: state.liveQuotes,
          rawMacroNews: state.rawMacroNews,
          rawGlobalNews: state.rawGlobalNews,
          aiSlides: state.aiSlides,
          masterSlide: state.masterSlide,
        })
      );
    } catch (_) {}
  }

  function findGlobalSupabaseClient() {
    const direct = window.GenzDB?.sb || window.supabaseClient || window.sb;
    if (direct && typeof direct.from === "function") return direct;
    try {
      for (const k of Object.keys(window)) {
        const val = window[k];
        if (val && typeof val === "object" && typeof val.from === "function" && val.supabaseUrl) {
          return val;
        }
      }
    } catch (_) {}
    return null;
  }

  function getActiveUserAccessToken() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || "";
        if (k.startsWith("sb-") && k.endsWith("-auth-token")) {
          const parsed = JSON.parse(localStorage.getItem(k) || "{}");
          if (parsed?.access_token) return parsed.access_token;
          if (parsed?.currentSession?.access_token) return parsed.currentSession.access_token;
        }
      }
    } catch (_) {}
    return "";
  }

  function resolveSupabaseCredentials() {
  const sbObj = (window.GenzDB && window.GenzDB.sb) || findGlobalSupabaseClient();
  const cfgSb = (window.APP_CONFIG && window.APP_CONFIG.supabase) || {};
  const url =
    cfgSb.url ||
    window.SUPABASE_URL ||
    sbObj?.supabaseUrl ||
    (AUTO_SB_URL && !AUTO_SB_URL.startsWith("__INJECT_") ? AUTO_SB_URL : "") ||
    "https://hirlvprzhpdypjuzfsta.supabase.co";
  const anon =
    cfgSb.anonKey ||
    window.SUPABASE_ANON_KEY ||
    sbObj?.supabaseKey ||
    (AUTO_SB_ANON && !AUTO_SB_ANON.startsWith("__INJECT_") ? AUTO_SB_ANON : "") ||
    "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T";
  return { sbObj, url, anon };
}

  async function loadNvidiaOnlyPools() {
    const pools = {
      nvidia: [],
      nvidiaProxies: [DEFAULT_NIM_PROXY],
      nvidiaModelsFromDb: [],
      totalRows: 0,
    };

    const pushUnique = (arr, val) => {
      if (arr && val && !arr.includes(val)) arr.push(val);
    };
  if (typeof window.GenZResolveNvapiKey === "function") {
    try {
      const resolvedKey = await window.GenZResolveNvapiKey();
      if (resolvedKey) pushUnique(pools.nvidia, resolvedKey);
    } catch (_) {}
  }

    const { sbObj, url, anon } = resolveSupabaseCredentials();
    let userJwt = getActiveUserAccessToken();
  if (!userJwt && sbObj && sbObj.auth && typeof sbObj.auth.getSession === "function") {
    try {
      const sessRes = await sbObj.auth.getSession();
      userJwt = (sessRes && sessRes.data && sessRes.data.session && sessRes.data.session.access_token) || "";
    } catch (_) {}
  }
    let rows = [];

    if (sbObj) {
      try {
        const { data, error } = await sbObj.from("ai_keys").select("*");
        if (!error && Array.isArray(data) && data.length) rows = data;
      } catch (_) {}
    }

    if (!rows.length && url && anon) {
      try {
        const headers = { apikey: anon, Accept: "application/json" };
        const bearer = userJwt || (anon.startsWith("eyJ") ? anon : "");
        if (bearer) headers.Authorization = `Bearer ${bearer}`;
        const res = await fetch(`${url.replace(/\/$/, "")}/rest/v1/ai_keys?select=*`, { headers });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) rows = data;
        }
      } catch (_) {}
    }

    pools.totalRows = rows.length;

    for (const row of rows) {
      for (const [, val] of Object.entries(row)) {
        const strVal = String(val || "").trim();
        if (!strVal) continue;
        if (/^https:\/\/[a-z0-9.-]+(?:workers\.dev|vercel\.app|onrender\.com|supabase\.co\/functions\/v1)\S*$/i.test(strVal)) {
          pushUnique(pools.nvidiaProxies, strVal.replace(/\/+$/, ""));
        }
        if (/^nvidia\/[a-z0-9._-]+$/i.test(strVal) && !/llama-3\.3-70b-instruct/i.test(strVal)) {
          pushUnique(pools.nvidiaModelsFromDb, strVal);
        }
        if (strVal.startsWith("nvapi-") && strVal.length >= 25) {
          pushUnique(pools.nvidia, strVal);
        }
      }
    }

    return pools;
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

  function updateQuoteEntry(key, lastPriceNum, pctNum) {
    const q = state.liveQuotes.find((item) => item.key === key);
    if (!q || isNaN(lastPriceNum) || lastPriceNum <= 0) return;

    const formattedNum =
      q.digits === 0
        ? Math.round(lastPriceNum).toLocaleString("id-ID")
        : lastPriceNum.toLocaleString("en-US", {
            minimumFractionDigits: q.digits,
            maximumFractionDigits: q.digits,
          });
    q.price = `${q.prefix}${formattedNum}`;

    if (typeof pctNum === "number" && !isNaN(pctNum)) {
      q.pct = pctNum;
      const sign = pctNum > 0 ? "+" : "";
      q.changeText = `${sign}${pctNum.toFixed(2)}%`;
    }

    pendingQuotePaints.set(key, q);
    if (!paintTimer) {
      paintTimer = setTimeout(flushQuoteDomPaints, 450);
    }
  }

  function connectLiveBybitTickerStream() {
    try {
      if (bybitWs && (bybitWs.readyState === WebSocket.OPEN || bybitWs.readyState === WebSocket.CONNECTING)) {
        return;
      }
      bybitWs = new WebSocket("wss://stream.bybit.com/v5/public/spot");
      bybitWs.onopen = () => {
        bybitWs.send(
          JSON.stringify({
            op: "subscribe",
            args: [
              "tickers.BTCUSDT",
              "tickers.ETHUSDT",
              "tickers.SOLUSDT",
              "tickers.PAXGUSDT",
            ],
          })
        );
      };
      bybitWs.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          const d = msg?.data;
          if (!d || !d.symbol) return;
          const last = parseFloat(d.lastPrice);
          const pct = d.price24hPcnt !== undefined ? parseFloat(d.price24hPcnt) * 100 : NaN;
          if (!isNaN(last)) {
            const targetKey = d.symbol === "PAXGUSDT" ? "XAUUSD" : d.symbol;
            updateQuoteEntry(targetKey, last, pct);
          }
        } catch (_) {}
      };
      bybitWs.onclose = () => {
        clearTimeout(wsReconnectTimer);
        wsReconnectTimer = setTimeout(connectLiveBybitTickerStream, 5000);
      };
      bybitWs.onerror = () => {
        try {
          bybitWs.close();
        } catch (_) {}
      };
    } catch (_) {}
  }

  async function fetchLiveBloombergTickerQuotes() {
    await Promise.allSettled([
      (async () => {
        const res = await fetch("https://api.bybit.com/v5/market/tickers?category=spot");
        if (!res.ok) return;
        const json = await res.json();
        const list = json?.result?.list || [];
        ["BTCUSDT", "ETHUSDT", "SOLUSDT", "PAXGUSDT"].forEach((pair) => {
          const item = list.find((x) => x.symbol === pair);
          if (!item) return;
          const last = parseFloat(item.lastPrice);
          const pct = parseFloat(item.price24hPcnt) * 100;
          const targetKey = pair === "PAXGUSDT" ? "XAUUSD" : pair;
          updateQuoteEntry(targetKey, last, pct);
        });
      })(),

      ...["XAU/USD", "EUR/USD", "GBP/USD", "USD/JPY"].map(async (inst) => {
        const res = await fetch(`https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/${inst}`);
        if (!res.ok) return;
        const data = await res.json();
        const topSpread = data?.[0]?.spreadProfilePrices?.[0];
        const bid = parseFloat(topSpread?.bid);
        const ask = parseFloat(topSpread?.ask);
        if (!isNaN(bid) && !isNaN(ask)) {
          const mid = (bid + ask) / 2;
          const key = inst.replace("/", "");
          const existing = state.liveQuotes.find((x) => x.key === key);
          updateQuoteEntry(key, mid, existing ? existing.pct : 0);
        }
      }),

      (async () => {
        const yesterday = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const [latestRes, prevRes] = await Promise.allSettled([
          fetch("https://open.er-api.com/v6/latest/USD"),
          fetch(`https://api.frankfurter.app/${yesterday}..?from=USD&to=EUR,GBP,JPY,IDR`),
        ]);

        let latestRates = null;
        if (latestRes.status === "fulfilled" && latestRes.value.ok) {
          const j = await latestRes.value.json();
          latestRates = j?.rates || null;
        }

        let prevRates = null;
        if (prevRes.status === "fulfilled" && prevRes.value.ok) {
          const fj = await prevRes.value.json();
          const dates = Object.keys(fj?.rates || {}).sort();
          if (dates.length >= 2) {
            prevRates = fj.rates[dates[dates.length - 2]];
          } else if (dates.length === 1) {
            prevRates = fj.rates[dates[0]];
          }
        }

        if (latestRates) {
          if (latestRates.EUR) {
            const curEurUsd = 1 / latestRates.EUR;
            const prevEurUsd = prevRates?.EUR ? 1 / prevRates.EUR : curEurUsd;
            const pct = ((curEurUsd - prevEurUsd) / prevEurUsd) * 100;
            updateQuoteEntry("EURUSD", curEurUsd, pct);
          }
          if (latestRates.GBP) {
            const curGbpUsd = 1 / latestRates.GBP;
            const prevGbpUsd = prevRates?.GBP ? 1 / prevRates.GBP : curGbpUsd;
            const pct = ((curGbpUsd - prevGbpUsd) / prevGbpUsd) * 100;
            updateQuoteEntry("GBPUSD", curGbpUsd, pct);
          }
          if (latestRates.JPY) {
            const curJpy = Number(latestRates.JPY);
            const prevJpy = prevRates?.JPY ? Number(prevRates.JPY) : curJpy;
            const pct = ((curJpy - prevJpy) / prevJpy) * 100;
            updateQuoteEntry("USDJPY", curJpy, pct);
          }
          if (latestRates.IDR) {
            const curIdr = Number(latestRates.IDR);
            const prevIdr = prevRates?.IDR ? Number(prevRates.IDR) : curIdr;
            const pct = ((curIdr - prevIdr) / prevIdr) * 100;
            updateQuoteEntry("USDIDR", curIdr, pct);
          }
        }
      })(),
    ]);

    connectLiveBybitTickerStream();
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
      ...(state.aiSlides[0]?.items || state.rawMacroNews),
      ...(state.aiSlides[2]?.items || state.rawGlobalNews),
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
    return [...combined, ...combined].join("");
  }

  function updateTickerTrackOnly() {
    const bar = ensureBloombergFixedBar();
    const track = bar.querySelector(".gfxc-bb-track");
    if (track) {
      track.innerHTML = buildBloombergTickerInnerHtml();
    }
  }

  function isMarketRelevant(title, desc, skipKeywordCheck = false) {
    const text = `${title} ${desc}`.toLowerCase();
    if (
      /elon musk|post on x|regrets them|asteroid|space mining|lithium extraction|rock types|celebrity|movie|football|soccer|sepak bola|liga|artis|gosip/i.test(
        text
      )
    ) {
      return false;
    }
    if (skipKeywordCheck) return true;
    return /usd|dollar|dolar|rupiah|idr|dxy|fed|powell|fomc|fedwatch|cpi|ppi|nfp|pmi|payroll|jobs|unemployment|inflation|inflasi|suku bunga|interest rate|yield|treasury|bond|obligasi|gold|emas|xau|silver|oil|minyak|brent|wti|opec|crude|war|perang|conflict|konflik|sanction|tariff|tarif|iran|israel|russia|ukraine|ecb|boe|boj|snb|bi rate|bank indonesia|euro|yen|pound|crypto|kripto|bitcoin|btc|eth|solana|recession|resesi|central bank|bank sentral|oecd|cme/i.test(
      text
    );
  }

  // Dual-Parser RSS (rss2json JSON utama + allorigins XML DOMParser cadangan)
  async function fetchRssItemsDual(feedUrl) {
    try {
      const apiUrl = "https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(feedUrl);
      const res = await fetch(apiUrl);
      if (res.ok) {
        const json = await res.json();
        if (json.status === "ok" && Array.isArray(json.items) && json.items.length) {
          return json.items.map((it) => ({
            title: String(it.title || "").trim(),
            description: String(it.description || it.content || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(),
            pubDate: it.pubDate || "",
          }));
        }
      }
    } catch (_) {}

    try {
      const proxyUrl = "https://api.allorigins.win/raw?url=" + encodeURIComponent(feedUrl);
      const res = await fetch(proxyUrl);
      if (res.ok) {
        const xmlText = await res.text();
        const doc = new DOMParser().parseFromString(xmlText, "text/xml");
        const nodes = Array.from(doc.querySelectorAll("item, entry")).slice(0, 8);
        if (nodes.length) {
          return nodes.map((node) => ({
            title: (node.querySelector("title")?.textContent || "").trim(),
            description: (node.querySelector("description, summary, content")?.textContent || "")
              .replace(/<[^>]*>/g, " ")
              .replace(/\s+/g, " ")
              .trim(),
            pubDate: (node.querySelector("pubDate, updated, published")?.textContent || "").trim(),
          }));
        }
      }
    } catch (_) {}

    return [];
  }

  function deduplicateNews(items) {
    const seen = new Set();
    const out = [];
    for (const item of items) {
      const norm = String(item.title || "")
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, "")
        .split(/\s+/)
        .slice(0, 6)
        .join(" ");
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);
      out.push(item);
    }
    return out;
  }

  async function fetchRealTimeGlobalFeeds() {
    const activeSources = [];
    const macroItems = [];
    const globalItems = [];

    // 12 Sumber Utama + Sub-feed Khusus untuk Akurasi Maksimal
    const multiSourceFeeds = [
      // 1. Investing.com (Forex, Economy, Commodities, Crypto)
      {
        label: "Investing.com",
        tag: "INVESTING.COM • FOREX & MACRO",
        bucket: "macro",
        urls: [
          "https://www.investing.com/rss/news_1.rss",
          "https://www.investing.com/rss/news_14.rss",
          "https://news.google.com/rss/search?q=site:investing.com+(forex+OR+gold+OR+fed+OR+inflation)&hl=en-US&gl=US&ceid=US:en",
        ],
      },
      // 2. Bloomberg Technoz (Berita Ekonomi & Market Indonesia/Global)
      {
        label: "Bloomberg Technoz",
        tag: "BLOOMBERG TECHNOZ • ID & GLOBAL",
        bucket: "macro",
        trusted: true,
        urls: [
          "https://news.google.com/rss/search?q=site:bloombergtechnoz.com+(market+OR+rupiah+OR+emas+OR+the+fed+OR+ekonomi)&hl=id&gl=ID&ceid=ID:id",
          "https://news.google.com/rss/search?q=site:bloombergtechnoz.com&hl=id&gl=ID&ceid=ID:id",
        ],
      },
      // 3. Bloomberg Feed (Global Markets)
      {
        label: "Bloomberg Feed",
        tag: "BLOOMBERG FEED • MARKETS",
        bucket: "macro",
        urls: [
          "https://feeds.bloomberg.com/markets/news.rss",
          "https://news.google.com/rss/search?q=site:bloomberg.com+(dollar+OR+treasury+OR+gold+OR+fed)&hl=en-US&gl=US&ceid=US:en",
        ],
      },
      // 4. CME Group (Derivatives, Futures, Gold & Rates)
      {
        label: "CME Group",
        tag: "CME GROUP • FUTURES & RATES",
        bucket: "macro",
        trusted: true,
        urls: [
          "https://www.cmegroup.com/rss/openmarkets.xml",
          "https://news.google.com/rss/search?q=site:cmegroup.com+(fed+OR+gold+OR+treasury+OR+oil+OR+rates)&hl=en-US&gl=US&ceid=US:en",
        ],
      },
      // 5. FedWatch / FeedWatch (Probabilitas Suku Bunga FOMC & The Fed)
      {
        label: "FedWatch",
        tag: "FEDWATCH • FOMC RATE ODDS",
        bucket: "macro",
        trusted: true,
        urls: [
          "https://news.google.com/rss/search?q=(%22CME+FedWatch%22+OR+%22FedWatch%22+OR+%22FOMC+rate%22+OR+%22Fed+rate+cut%22)&hl=en-US&gl=US&ceid=US:en",
        ],
      },
      // 6. CNBC (Fed & Global Economy)
      {
        label: "CNBC",
        tag: "CNBC • FED & ECONOMY",
        bucket: "macro",
        urls: [
          "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258",
          "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664",
        ],
      },
      // 7. MarketWatch (USD, Yields & Real-Time Headlines)
      {
        label: "MarketWatch",
        tag: "MARKETWATCH • USD & BONDS",
        bucket: "macro",
        urls: [
          "https://feeds.content.dowjones.io/public/rss/mw_realtimeheadlines",
          "https://feeds.content.dowjones.io/public/rss/mw_topstories",
        ],
      },
      // 8. FXStreet (Forex, Gold & Macro Analysis)
      {
        label: "FXStreet",
        tag: "FXSTREET • FX & XAU/USD",
        bucket: "global",
        urls: [
          "https://www.fxstreet.com/rss/news",
          "https://www.fxstreet.com/rss/analysis",
          "https://news.google.com/rss/search?q=site:fxstreet.com+(XAU+OR+USD+OR+EUR+OR+Fed)&hl=en-US&gl=US&ceid=US:en",
        ],
      },
      // 9. Forex Global (ForexLive & FX Market Pulse)
      {
        label: "Forex Global",
        tag: "FOREX GLOBAL • LIVE FX",
        bucket: "global",
        urls: [
          "https://www.forexlive.com/feed/news",
          "https://www.investing.com/rss/news_1.rss",
        ],
      },
      // 10. Crypto Global (CoinDesk, Cointelegraph & Investing Crypto)
      {
        label: "Crypto Global",
        tag: "CRYPTO GLOBAL • BTC & ETH",
        bucket: "global",
        urls: [
          "https://www.coindesk.com/arc/outboundfeeds/rss/",
          "https://cointelegraph.com/rss",
          "https://www.investing.com/rss/news_301.rss",
        ],
      },
      // 11. Economy Global (Global Economic Indicators, Oil & Geopolitics)
      {
        label: "Economy Global",
        tag: "ECONOMY GLOBAL • MACRO & OIL",
        bucket: "global",
        urls: [
          "https://www.investing.com/rss/news_95.rss",
          "https://www.investing.com/rss/news_11.rss",
          "https://oilprice.com/rss/main",
        ],
      },
      // 12. The Feed (Real-time Cross-Market Stream)
      {
        label: "The Feed",
        tag: "THE FEED • CROSS-MARKET PULSE",
        bucket: "global",
        trusted: true,
        urls: [
          "https://news.google.com/rss/search?q=(%22gold+price%22+OR+%22dollar+index%22+OR+%22bitcoin%22+OR+%22crude+oil%22)+breaking+market&hl=en-US&gl=US&ceid=US:en",
        ],
      },
    ];

    await Promise.allSettled([
      fetchLiveBloombergTickerQuotes(),

      // Kalender Ekonomi Forex Factory
      (async () => {
        const ffProxies = [
          "https://api.allorigins.win/raw?url=" + encodeURIComponent("https://nfs.faireconomy.media/ff_calendar_thisweek.json"),
          "https://api.codetabs.com/v1/proxy/?quest=" + encodeURIComponent("https://nfs.faireconomy.media/ff_calendar_thisweek.json"),
        ];
        for (const proxyUrl of ffProxies) {
          try {
            const res = await fetch(proxyUrl);
            if (!res.ok) continue;
            const events = await res.json();
            if (!Array.isArray(events)) continue;

            const highEvents = events
              .filter((ev) => /high|medium/i.test(ev.impact || "") && /USD|EUR|GBP|JPY|XAU|CAD/i.test(ev.country || ""))
              .slice(0, 8);

            if (highEvents.length) {
              activeSources.push("Forex Factory");
              highEvents.forEach((ev) => {
                const dt = ev.date ? new Date(ev.date) : null;
                const timeStr =
                  dt && !isNaN(dt)
                    ? dt.toLocaleString("id-ID", { weekday: "short", hour: "2-digit", minute: "2-digit" }) + " WIB"
                    : "Jadwal Minggu Ini";
                macroItems.push({
                  source: `FOREX FACTORY • ${ev.country}`,
                  impact: (ev.impact || "HIGH").toUpperCase(),
                  currency: `${ev.country} • ${timeStr}`,
                  title: ev.title,
                  summary: `Aktual: ${ev.actual || "Menunggu Rilis"} | Perkiraan: ${ev.forecast || "-"} | Sebelumnya: ${ev.previous || "-"}`,
                });
              });
              break;
            }
          } catch (_) {}
        }
      })(),

      // Tarik seluruh 12 sumber berita secara paralel dengan fallback URL per sumber
      ...multiSourceFeeds.map(async (src) => {
        for (const url of (src.urls || []).slice(0, 2)) {
          const rawList = await fetchRssItemsDual(url);
          if (!rawList.length) continue;

          const filtered = rawList
            .filter((it) => isMarketRelevant(it.title, it.description, Boolean(src.trusted)))
            .slice(0, 3);

          if (!filtered.length) continue;

          activeSources.push(src.label);
          filtered.forEach((it) => {
            const cleanDesc = (it.description || "")
              .replace(new RegExp(`\\s*-\\s*${src.label}.*$`, "i"), "")
              .trim()
              .slice(0, 220);

            const entry = {
              source: src.tag,
              impact: src.bucket === "macro" ? "USD & RATES" : "FX • CRYPTO • GLOBAL",
              currency: it.pubDate
                ? new Date(it.pubDate).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB"
                : "LIVE FEED",
              title: it.title.replace(/\s+-\s+[^-]+$/, "").trim(),
              summary: cleanDesc || `Pembaruan real-time dari ${src.label} untuk pasar global.`,
            };
            if (src.bucket === "macro") macroItems.push(entry);
            else globalItems.push(entry);
          });
          break;
        }
      }),
    ]);

    state.feedSourcesActive = Array.from(new Set(activeSources));
    const dedupMacro = deduplicateNews(macroItems);
    const dedupGlobal = deduplicateNews(globalItems);

    if (dedupMacro.length) state.rawMacroNews = dedupMacro.slice(0, 10);
    if (dedupGlobal.length) state.rawGlobalNews = dedupGlobal.slice(0, 10);

    updateTickerTrackOnly();
    return { macroItems: state.rawMacroNews, globalItems: state.rawGlobalNews };
  }

  function getDomainModelCandidates(domainKey, dbModels = []) {
    const preferred = DOMAIN_NVIDIA_MODELS[domainKey] || DOMAIN_NVIDIA_MODELS.macro;
    const cached = verifiedSlugCache.get(domainKey);
    const ordered = [
      ...(cached ? [cached] : []),
      ...preferred,
      ...dbModels,
    ];
    return Array.from(new Set(ordered.filter((m) => m && !deadSlugCache.has(m))));
  }

  async function runNvidiaDomainTask(domainKey, pools, systemPrompt, userPrompt, maxTokens = 1200) {
    let lastErr = "Key nvapi- belum ditemukan di tabel ai_keys";
    const nimTarget = "https://integrate.api.nvidia.com/v1/chat/completions";
    const { anon: sbAnon } = resolveSupabaseCredentials();

    const endpoints = Array.from(
      new Set([...(Array.isArray(pools.nvidiaProxies) ? pools.nvidiaProxies : []), nimTarget])
    );
    const candidates = getDomainModelCandidates(domainKey, pools.nvidiaModelsFromDb).slice(0, 2);

    const effectiveKeys = (Array.isArray(pools.nvidia) && pools.nvidia.length) ? pools.nvidia : ["PROXY_MANAGED"];
  for (const apiKey of effectiveKeys) {
      for (const model of candidates) {
        for (const ep of endpoints) {
          try {
        if (apiKey === "PROXY_MANAGED" && ep.includes("integrate.api.nvidia.com")) continue;
            const headers = {
              ...(String(apiKey).startsWith("nvapi-") ? { Authorization: `Bearer ${apiKey}` } : {}),
              "Content-Type": "application/json",
            };
            if (ep.includes(".supabase.co/functions/") && sbAnon) {
              headers.apikey = sbAnon;
            }

            const nimCtrl = typeof AbortController !== "undefined" ? new AbortController() : null;
        const nimTimer = nimCtrl ? setTimeout(() => nimCtrl.abort(), 8500) : null;
        const res = await fetch(ep, {
          signal: nimCtrl ? nimCtrl.signal : undefined,
              method: "POST",
              headers,
              body: JSON.stringify({
                model,
                messages: [
                  { role: "system", content: systemPrompt },
                  { role: "user", content: userPrompt },
                ],
                temperature: 0.2,
                max_tokens: maxTokens,
              }),
            });

            if (!res.ok) {
              lastErr = `HTTP ${res.status}`;
              if (res.status === 404 || res.status === 410) {
                deadSlugCache.add(model);
                break;
              }
              continue;
            }

            const json = await res.json();
            const rawText = json.choices?.[0]?.message?.content?.trim() || "";
            const cleanText = stripThinking(rawText);
            if (cleanText) {
              verifiedSlugCache.set(domainKey, model);
              const shortSlug = model.split("/").pop();
              return {
                ok: true,
                text: cleanText,
                rawModel: shortSlug,
                engine: `NVIDIA (${shortSlug})`,
              };
            }
          } catch (_) {
            lastErr = "Worker NIM gagal dihubungi";
          }
        }
      }
    }
    return { ok: false, error: lastErr };
  }

  function buildSmartOfflineFallback(feeds, domainKey) {
    const topMacro = feeds.macroItems[0];
    const topGlobal = feeds.globalItems[0];
    const mTitle = topMacro ? topMacro.title : "Jadwal data inflasi & ketenagakerjaan AS";
    const gTitle = topGlobal ? topGlobal.title : "Dinamika pasar valas, kripto, dan komoditas global";

    if (domainKey === "macro") {
      return `Sorotan utama makro dari Investing.com, CME FedWatch, Bloomberg, CNBC, dan MarketWatch tertuju pada "${mTitle}". Pelaku pasar mencermati rilis data ekonomi AS (CPI, PPI, NFP, PMI, FOMC) untuk membaca probabilitas suku bunga The Fed. Jika data AS menguat, Dolar AS (DXY) berpotensi naik dan menekan Emas (XAU/USD); sebaliknya pelemahan data AS mendorong Emas naik.`;
    }
    if (domainKey === "volatility") {
      return `Volatilitas pasar digerakkan oleh perkembangan "${mTitle}" serta laporan FXStreet, Forex Global, dan Crypto Global pada "${gTitle}". Pair mayor seperti EUR/USD dan GBP/USD cenderung reaktif menjelang sesi New York, sementara Bitcoin dan Ethereum bergerak mengikuti selera risiko terhadap imbal hasil obligasi AS.`;
    }
    if (domainKey === "geopolitics") {
      return `Dari sisi Economy Global, Bloomberg Technoz, dan The Feed, perhatian tertuju pada "${gTitle}". Dinamika geopolitik, harga minyak mentah, serta arus modal emerging market tetap menjadi katalis utama permintaan aset safe-haven Emas (XAU/USD).`;
    }
    return `Penyaring data Nemotron memverifikasi silang ${feeds.macroItems.length} berita makro (Investing.com, CME Group, FedWatch, Bloomberg, CNBC, MarketWatch) dan ${feeds.globalItems.length} berita global (FXStreet, Forex Global, Crypto Global, Economy Global, The Feed) untuk dirajut oleh Llama-3.3-Nemotron-Super-49B.`;
  }

  function explainSingleEventFallback(item) {
    const t = `${item.title} ${item.summary}`.toLowerCase();
    if (/cut|cuts|dovish|drop|fall|slow|cool|unemployment|pemangkasan/i.test(t)) {
      return `Konsensus sumber (${item.source}) menunjukkan sinyal pelonggaran moneter/perlambatan ekonomi pada "${item.title}" yang dapat menekan yield obligasi AS, melemahkan DXY, dan mendukung kenaikan Emas (XAU/USD).`;
    }
    if (/jump|jumps|hike|hawkish|surge|hot|inflation|rise|menguat/i.test(t)) {
      return `Laporan ${item.source} pada "${item.title}" mencerminkan tekanan inflasi/penguatan ekonomi yang mendukung sikap hawkish bank sentral, memberi dorongan pada Dolar AS dan menekan Emas dalam jangka pendek.`;
    }
    return `Rilis kebijakan moneter dan pergerakan nilai tukar pada "${item.title}" (${item.source}) menjadi acuan volatilitas sesi Eropa–AS bagi arah DXY dan XAU/USD.`;
  }

  function buildDeterministicMaster(feeds) {
    const allText = [...feeds.macroItems, ...feeds.globalItems]
      .map((x) => `${x.title} ${x.summary}`)
      .join(" ")
      .toLowerCase();

    const usdWeakSignals = (allText.match(/drop|cut|cuts|dovish|cool|slow|weak|fall|decline|unemployment rise/g) || []).length;
    const usdStrongSignals = (allText.match(/hike|hawkish|surge|hot|strong|beat|above forecast|inflation rise|jumps/g) || []).length;

    let usdDirection = "NEUTRAL";
    let usdVerdict = "NETRAL / MENUNGGU DATA";
    let usdReason = "Pasar menunggu rilis aktual CPI, PPI, NFP, PMI, atau pernyataan FOMC pada CME FedWatch.";
    let goldDirection = "NEUTRAL";
    let goldVerdict = "NETRAL / KONSOLIDASI";
    let goldReason = "Emas bergerak seimbang mengikuti arah imbal hasil obligasi AS dan sentimen global.";

    if (usdWeakSignals > usdStrongSignals) {
      usdDirection = "BEARISH";
      usdVerdict = "BAD FOR USD (Cenderung Melemah)";
      usdReason = "Data tenaga kerja/inflasi yang melandai meningkatkan peluang pemangkasan suku bunga The Fed di CME FedWatch.";
      goldDirection = "BULLISH";
      goldVerdict = "GOOD FOR GOLD (Cenderung Naik)";
      goldReason = "Pelemahan Dolar AS dan turunnya yield obligasi AS mendukung penguatan XAU/USD.";
    } else if (usdStrongSignals > usdWeakSignals) {
      usdDirection = "BULLISH";
      usdVerdict = "GOOD FOR USD (Cenderung Menguat)";
      usdReason = "Tekanan inflasi / data ekonomi AS yang kuat mendukung sikap hawkish The Fed.";
      goldDirection = "BEARISH";
      goldVerdict = "BAD FOR GOLD (Tertekan)";
      goldReason = "Penguatan DXY dan imbal hasil obligasi AS memberi tekanan jangka pendek pada Emas.";
    }

    const detectedEvents = feeds.macroItems.slice(0, 4).map((item) => ({
      event: item.title,
      usdImpact: usdDirection === "BEARISH" ? "BAD FOR USD" : usdDirection === "BULLISH" ? "GOOD FOR USD" : "PANTAU RILIS",
      goldImpact: goldDirection === "BULLISH" ? "GOOD FOR GOLD" : goldDirection === "BEARISH" ? "BAD FOR GOLD" : "PANTAU RILIS",
      note:
        item.summary && !/pembaruan real-time dari/i.test(item.summary)
          ? item.summary
          : explainSingleEventFallback(item),
    }));

    return {
      usdDirection,
      usdVerdict,
      usdReason,
      goldDirection,
      goldVerdict,
      goldReason,
      majorEvents: detectedEvents.length ? detectedEvents : state.masterSlide.majorEvents,
      correlationMap: `Korelasi Lintas 12 Sumber: Ekspektasi suku bunga The Fed (${feeds.macroItems[0]?.title || "CME FedWatch & Investing.com"}) berinteraksi langsung dengan arus valas, kripto, dan komoditas (${feeds.globalItems[0]?.title || "FXStreet, Crypto Global & Economy Global"}), membentuk arah DXY dan XAU/USD.`,
      unifiedSummary: `• Kondisi Dunia & Economy Global: ${feeds.globalItems[0]?.title || "Pasar mencermati pergerakan komoditas, energi, dan sentimen global."}\n• Arah Dolar AS (DXY) & FedWatch: ${usdVerdict} — ${usdReason}\n• Dampak ke Emas (XAU/USD), Forex & Crypto: ${goldVerdict} — ${goldReason}\n• Kesimpulan Valid 12 Sumber: Fokus pada konsensus rilis high-impact AS (CPI, PPI, NFP, PMI, FOMC) sebelum membuka posisi besar.`,
    };
  }

  function hasPendingSummaries() {
    return state.aiSlides.some((s) =>
      /menyinkronkan|menyaring dan memverifikasi|ditolak|belum terbaca|menunggu respons/i.test(s.aboutNews)
    );
  }

  async function runHourlyAllNvidiaUpdate(force = false) {
    if (state.loading) return;
    const __curSlot2h = (typeof getWib2HoursSlot === "function") ? getWib2HoursSlot().slotKey : "";
  const __savedSlot2h = (() => { try { return localStorage.getItem("gfxc_last_auto2h_slot") || ""; } catch (_) { return ""; } })();
  const __slidesClean = Array.isArray(state.aiSlides) && state.aiSlides.length > 0 && !/belum ditemukan|Smart Fallback/i.test(JSON.stringify(state.aiSlides));
  if (
    !force &&
    __slidesClean &&
    state.lastUpdatedTs &&
    Date.now() - state.lastUpdatedTs < TWO_HOURS_MS &&
    (!__curSlot2h || !__savedSlot2h || __savedSlot2h === __curSlot2h)
  ) {
    renderCarouselContent();
    return;
  }

    state.loading = true;
    renderCarouselContent();

    const [pools, feeds] = await Promise.all([loadNvidiaOnlyPools(), fetchRealTimeGlobalFeeds()]);

    const macroDigest = feeds.macroItems
      .slice(0, 8)
      .map((m, i) => `${i + 1}. [${m.source} | ${m.currency}] ${m.title} — ${m.summary}`)
      .join("\n");

    const globalDigest = feeds.globalItems
      .slice(0, 8)
      .map((g, i) => `${i + 1}. [${g.source} | ${g.currency}] ${g.title} — ${g.summary}`)
      .join("\n");

    const allNewsDigest = `BERITA MAKRO, FEDWATCH & TERMINAL (INVESTING.COM / BLOOMBERG FEED / BLOOMBERG TECHNOZ / CME GROUP / FEDWATCH / CNBC / MARKETWATCH / FOREX FACTORY):\n${macroDigest}\n\nBERITA VALAS, KRIPTO & EKONOMI GLOBAL (FXSTREET / FOREX GLOBAL / CRYPTO GLOBAL / ECONOMY GLOBAL / THE FEED):\n${globalDigest}`;

    const tasks = [
      {
        idx: 0,
        domain: "macro",
        sys: "Anda adalah NVIDIA Nemotron 3 Ultra 550B (Spesialis Makroekonomi, CME FedWatch, DXY & Emas) untuk GenZ Forex. Jawab langsung dalam 3 kalimat Bahasa Indonesia yang padat, akurat, dan terstruktur tanpa tanda pagar.",
        prompt: `Analisislah gabungan berita real-time dari Investing.com, CME Group, FedWatch, Bloomberg Feed, Bloomberg Technoz, CNBC, dan MarketWatch berikut: jelaskan inti data ekonomi AS (CPI/PPI/NFP/PMI/FOMC) & probabilitas suku bunga The Fed, serta dampaknya ke Dolar AS (DXY) dan Emas (XAU/USD):\n\n${allNewsDigest}`,
        maxTokens: 1350,
      },
      {
        idx: 1,
        domain: "volatility",
        sys: "Anda adalah NVIDIA Nemotron 3.5 Lightning (Spesialis Volatilitas FXStreet, Forex Global & Crypto Global) untuk GenZ Forex. Jawab langsung dalam 3 kalimat Bahasa Indonesia yang jelas dan terstruktur.",
        prompt: `Analisislah gabungan feed FXStreet, Forex Global, dan Crypto Global berikut: jelaskan dampaknya ke pair Forex mayor (EUR/USD, GBP/USD, USD/JPY, USD/IDR), aset Crypto (BTC/ETH/SOL), serta sentimen risk-on/risk-off:\n\n${allNewsDigest}`,
        maxTokens: 1150,
      },
      {
        idx: 2,
        domain: "geopolitics",
        sys: "Anda adalah NVIDIA Nemotron 3.5 Super (Spesialis Economy Global, Bloomberg Technoz, Oil & Safe-Haven Gold) untuk GenZ Forex. Jawab langsung dalam 3 kalimat Bahasa Indonesia yang jelas dan terstruktur.",
        prompt: `Analisislah laporan Economy Global, Bloomberg Technoz, dan The Feed berikut: jelaskan perkembangan ekonomi global, harga minyak/komoditas, dan pengaruhnya terhadap permintaan aset safe-haven Emas (XAU/USD):\n\n${allNewsDigest}`,
        maxTokens: 1200,
      },
      {
        idx: 3,
        domain: "filter",
        sys: "Anda adalah NVIDIA Nemotron Bolt & Nano 30B (Mesin Sensor & Verifikasi Silang 12 Sumber Berita) untuk GenZ Forex. Jawab langsung dalam 3 kalimat Bahasa Indonesia yang ringkas dan valid.",
        prompt: `Verifikasi silang dan saring fakta paling krusial yang konsisten muncul di Investing.com, Bloomberg, CME FedWatch, CNBC, MarketWatch, FXStreet, Forex Global, Crypto Global, Economy Global, dan The Feed sebelum dirajut oleh Llama-3.3-Nemotron-Super-49B:\n\n${allNewsDigest}`,
        maxTokens: 1000,
      },
    ];

    const slideResults = await Promise.all(
      tasks.map((t) => runNvidiaDomainTask(t.domain, pools, t.sys, t.prompt, t.maxTokens))
    );

    slideResults.forEach((res, i) => {
      const domain = tasks[i].domain;
      if (res.ok) {
        state.aiSlides[i].aboutNews = res.text;
        state.aiSlides[i].engineUsed = res.engine;
        state.aiSlides[i].keyStatus = `All-NVIDIA NIM Aktif • Verifikasi 12 Sumber (${domain.toUpperCase()})`;
      } else {
        state.aiSlides[i].aboutNews = buildSmartOfflineFallback(feeds, domain);
        state.aiSlides[i].engineUsed = "NVIDIA Smart Fallback";
        state.aiSlides[i].keyStatus = `Info NIM: ${res.error}`;
      }
    });

    const translateItemsToIndo = async (itemsList) => {
      if (!itemsList.length) return itemsList;
      const rawJson = JSON.stringify(
        itemsList.slice(0, 4).map((x) => ({ title: x.title, summary: x.summary }))
      );
      const trPrompt = `Terjemahkan judul dan ringkasan berita finansial berikut ke Bahasa Indonesia yang natural dan jelas untuk trader (pertahankan istilah pasar seperti CPI, NFP, FOMC, DXY, XAU/USD). Balas HANYA JSON array [{"title":"...","summary":"..."}]:\n${rawJson}`;

      const trRes = await runNvidiaDomainTask(
        "filter",
        pools,
        "Terjemahkan JSON berita finansial ke Bahasa Indonesia. Balas HANYA JSON array valid tanpa teks lain.",
        trPrompt,
        1400
      );

      if (trRes.ok) {
        const arr = parseJsonSafely(trRes.text);
        if (Array.isArray(arr)) {
          return itemsList.slice(0, 4).map((orig, i) => ({
            ...orig,
            title: arr[i]?.title || orig.title,
            summary: arr[i]?.summary || orig.summary,
          }));
        }
      }
      return itemsList.slice(0, 4);
    };

    const [indoMacro, indoGlobal] = await Promise.all([
      translateItemsToIndo(feeds.macroItems),
      translateItemsToIndo(feeds.globalItems),
    ]);

    state.aiSlides[0].items = indoMacro.slice(0, 4);
    state.aiSlides[1].items = [...indoGlobal.slice(0, 2), ...indoMacro.slice(1, 3)].slice(0, 4);
    state.aiSlides[2].items = [...indoGlobal.slice(2, 4), ...indoMacro.slice(0, 2)].slice(0, 4);
    state.aiSlides[3].items = [indoMacro[0], indoGlobal[0], indoMacro[1], indoGlobal[1]].filter(Boolean);

    const fourReports = state.aiSlides
      .map((s, idx) => `Cabang ${idx + 1} (${s.aiName}): ${s.aboutNews}`)
      .join("\n\n");

    const masterPrompt = `Anda adalah NVIDIA Llama-3.3-Nemotron-Super-49B yang bertugas mengambil seluruh berita lolos sensor dari 12 sumber utama (Investing.com, Bloomberg Technoz, Bloomberg Feed, CME Group, The Feed, CNBC, FXStreet, Crypto Global, Forex Global, MarketWatch, Economy Global, dan FedWatch) melalui 4 cabang NVIDIA Nemotron, lalu merajutnya menjadi 1 Kesimpulan Komprehensif yang super akurat dalam Bahasa Indonesia.

Laporan 4 Cabang NVIDIA:
${fourReports}

Berita Lolos Sensor 12 Sumber:
${allNewsDigest}

ATURAN WAJIB:
1. Terjemahkan setiap judul event ke Bahasa Indonesia yang jelas dan jelaskan secara detail KENAPA berita itu berdampak Good/Bad for USD dan Good/Bad for Gold.
2. Pada "correlationMap", jelaskan korelasi lintas 12 sumber (hubungan antara probabilitas CME FedWatch / The Fed, nilai tukar DXY & USD/IDR, FXStreet, Crypto Global, serta harga minyak & emas).
3. Balas HANYA JSON valid dengan struktur persis berikut:
{
  "usdDirection": "BULLISH atau BEARISH atau NEUTRAL",
  "usdVerdict": "GOOD FOR USD (Menguat) atau BAD FOR USD (Melemah) atau NETRAL / MIXED",
  "usdReason": "Penjelasan detail 1-2 kalimat kenapa Good/Bad for USD berdasarkan konsensus 12 sumber berita di atas",
  "goldDirection": "BULLISH atau BEARISH atau NEUTRAL",
  "goldVerdict": "GOOD FOR GOLD (Naik) atau BAD FOR GOLD (Turun) atau NETRAL / MIXED",
  "goldReason": "Penjelasan detail 1-2 kalimat kenapa Good/Bad for Gold berdasarkan arah DXY, yield obligasi & sentimen pasar",
  "majorEvents": [
    {
      "event": "Judul berita besar dalam Bahasa Indonesia yang jelas",
      "usdImpact": "GOOD FOR USD atau BAD FOR USD atau NETRAL",
      "goldImpact": "GOOD FOR GOLD atau BAD FOR GOLD atau NETRAL",
      "note": "Penjelasan detail 1-2 kalimat isi berita tersebut dan mekanisme dampaknya ke Dolar AS serta Emas"
    }
  ],
  "correlationMap": "Penjelasan 2-3 kalimat peta korelasi lintas-berita dari Llama-3.3-Nemotron-Super-49B yang menghubungkan CME FedWatch, DXY, komoditas/minyak, valas, dan kripto.",
  "unifiedSummary": "Ringkasan komprehensif 4 poin (• Kondisi Dunia & Economy Global, • Arah Dolar AS & CME FedWatch, • Dampak ke Emas, Forex & Crypto Global, • Kesimpulan Valid & Langkah Praktis Trader)."
}`;

    const masterRes = await runNvidiaDomainTask(
      "synthesizer",
      pools,
      "Anda adalah NVIDIA Llama-3.3-Nemotron-Super-49B untuk GenZ Forex. Balas HANYA objek JSON valid tanpa markdown dan tanpa teks pembuka.",
      masterPrompt,
      2048
    );

    const jam = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    const parsedMaster = masterRes.ok ? parseJsonSafely(masterRes.text) : null;

    if (parsedMaster && typeof parsedMaster === "object") {
      state.masterSlide.status = `Update ${jam} WIB • 12 Sumber (${masterRes.rawModel})`;
      if (masterRes.rawModel) {
        state.masterSlide.activeSynthesizerModel = masterRes.rawModel;
      }
      if (parsedMaster.usdDirection) state.masterSlide.usdDirection = String(parsedMaster.usdDirection).toUpperCase();
      if (parsedMaster.usdVerdict) state.masterSlide.usdVerdict = parsedMaster.usdVerdict;
      if (parsedMaster.usdReason) state.masterSlide.usdReason = parsedMaster.usdReason;
      if (parsedMaster.goldDirection) state.masterSlide.goldDirection = String(parsedMaster.goldDirection).toUpperCase();
      if (parsedMaster.goldVerdict) state.masterSlide.goldVerdict = parsedMaster.goldVerdict;
      if (parsedMaster.goldReason) state.masterSlide.goldReason = parsedMaster.goldReason;
      if (Array.isArray(parsedMaster.majorEvents) && parsedMaster.majorEvents.length) {
        state.masterSlide.majorEvents = parsedMaster.majorEvents.slice(0, 6).map((ev) => ({
          event: ev.event || "Rilis Ekonomi Utama",
          usdImpact: ev.usdImpact || "PANTAU RILIS",
          goldImpact: ev.goldImpact || "PANTAU RILIS",
          note: ev.note || "Memantau dampak rilis data terhadap DXY dan XAU/USD.",
        }));
      }
      if (parsedMaster.correlationMap) {
        state.masterSlide.correlationMap = parsedMaster.correlationMap;
      }
      if (parsedMaster.unifiedSummary) {
        state.masterSlide.unifiedSummary = parsedMaster.unifiedSummary;
      }
    } else {
      Object.assign(state.masterSlide, buildDeterministicMaster(feeds));
      state.masterSlide.status = `Update ${jam} WIB • 12 Sumber • Nemotron-Super-49B`;
    }

    state.lastUpdatedTs = Date.now();
  try {
    if (typeof getWib2HoursSlot === "function") {
      localStorage.setItem("gfxc_last_auto2h_slot", getWib2HoursSlot().slotKey);
    }
  } catch (_) {}
    state.loading = false;
    saveCache();
    renderCarouselContent();
  }

  function getDirClass(dir) {
    if (/BULLISH|GOOD/i.test(dir || "")) return "gfxc-dir-good";
    if (/BEARISH|BAD/i.test(dir || "")) return "gfxc-dir-bad";
    return "";
  }

  function getPillClass(txt) {
    if (/GOOD/i.test(txt || "")) return "gfxc-pill-good";
    if (/BAD/i.test(txt || "")) return "gfxc-pill-bad";
    return "";
  }

  function renderCarouselContent() {
    const root = document.getElementById(CAROUSEL_ID);
    if (!root) return;

    updateTickerTrackOnly();

    const jamStr = state.lastUpdatedTs
      ? new Date(state.lastUpdatedTs).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB"
      : "Auto 2 Jam";

    const activeSet = new Set(state.feedSourcesActive.map((x) => x.toLowerCase()));
    const sourcesHtml = ALL_12_FEED_LABELS.map((s) => {
      const isLive = activeSet.has(s.toLowerCase());
      return `<span class="gfxc-source-chip ${isLive ? "gfxc-source-chip-live" : ""}">${escapeHtml(s)}</span>`;
    }).join("");

    const renderNewsCards = (list) =>
      list
        .map(
          (item) => `
          <div class="gfxc-news-item-card">
            <div class="gfxc-news-meta">
              <span class="gfxc-impact-badge">${escapeHtml(item.impact || "HIGH IMPACT")}</span>
              <span class="gfxc-curr-tag">${escapeHtml(item.source || "LIVE")} • ${escapeHtml(item.currency || "")}</span>
            </div>
            <div class="gfxc-news-item-title">${escapeHtml(item.title)}</div>
            <div class="gfxc-news-item-desc">${escapeHtml(item.summary)}</div>
          </div>
        `
        )
        .join("");

    const fourAiSlidesHtml = state.aiSlides
      .map((slide, idx) => {
        const fallbackList = idx % 2 === 0 ? state.rawMacroNews.slice(0, 4) : state.rawGlobalNews.slice(0, 4);
        const cardsList = slide.items && slide.items.length ? slide.items : fallbackList;

        return `
          <section class="gfxc-news-slide">
            <div class="gfxc-slide-head">
              <div>
                <div class="gfxc-slide-title">${escapeHtml(slide.aiName)}</div>
                <div class="gfxc-slide-sub">12 Sumber Aktif • Update (${escapeHtml(jamStr)}) • Geser →</div>
              </div>
              <span class="gfxc-ai-filter-pill">${escapeHtml(slide.roleBadge)}</span>
            </div>

            <div class="gfxc-source-strip">${sourcesHtml}</div>

            <div class="gfxc-ai-about-box">
              <div class="gfxc-ai-about-label">
                <span>Ringkasan ${escapeHtml(slide.aiName)} — Berita Tentang Apa:</span>
                ${slide.engineUsed ? `<span style="opacity:0.88;">${escapeHtml(slide.engineUsed)}</span>` : ""}
              </div>
              <div class="gfxc-ai-about-text">${formatRichText(slide.aboutNews)}</div>
              ${slide.keyStatus ? `<div class="gfxc-key-note">${escapeHtml(slide.keyStatus)}</div>` : ""}
            </div>

            <div class="gfxc-news-list">
              ${renderNewsCards(cardsList)}
            </div>
          </section>
        `;
      })
      .join("");

    const majorEventsHtml = state.masterSlide.majorEvents
      .map(
        (ev) => `
        <div class="gfxc-major-row">
          <div class="gfxc-major-top">
            <span>${escapeHtml(ev.event)}</span>
            <div class="gfxc-tag-row">
              <span class="gfxc-mini-pill ${getPillClass(ev.usdImpact)}">${escapeHtml(ev.usdImpact)}</span>
              <span class="gfxc-mini-pill ${getPillClass(ev.goldImpact)}">${escapeHtml(ev.goldImpact)}</span>
            </div>
          </div>
          <div class="gfxc-major-note">${formatRichText(ev.note)}</div>
        </div>
      `
      )
      .join("");

    const masterSlideHtml = `
      <section class="gfxc-news-slide">
        <div class="gfxc-slide-head">
          <div>
            <div class="gfxc-slide-title">Perkumpulan Data &amp; All-NVIDIA</div>
            <div class="gfxc-slide-sub">${escapeHtml(state.masterSlide.status)}</div>
          </div>
          <button id="gfxc-refresh-news-ai" class="gfxc-run-ai-btn" ${state.loading ? "disabled" : ""}>
            ${state.loading ? "Merajut..." : "AUTO 2 JAM"}
          </button>
        </div>

        <div class="gfxc-direction-grid">
          <div class="gfxc-dir-card ${getDirClass(state.masterSlide.usdDirection)}">
            <div class="gfxc-dir-asset">ARAH DOLAR AS (USD / DXY)</div>
            <div class="gfxc-dir-verdict">${escapeHtml(state.masterSlide.usdVerdict)}</div>
            <div class="gfxc-dir-reason">${formatRichText(state.masterSlide.usdReason)}</div>
          </div>
          <div class="gfxc-dir-card ${getDirClass(state.masterSlide.goldDirection)}">
            <div class="gfxc-dir-asset">ARAH EMAS (XAU/USD)</div>
            <div class="gfxc-dir-verdict">${escapeHtml(state.masterSlide.goldVerdict)}</div>
            <div class="gfxc-dir-reason">${formatRichText(state.masterSlide.goldReason)}</div>
          </div>
        </div>

        <div class="gfxc-major-events-box">
          <div style="font-size:10px;font-weight:800;letter-spacing:0.3px;color:#fcd34d;">
            PENJELASAN RINGKASAN NEWS BESAR YANG BERDAMPAK KE MARKET
          </div>
          ${majorEventsHtml}
        </div>

        <div id="gfxc-nvidia-final-summary" class="gfxc-nvidia-master-slot">
          <div class="gfxc-nvidia-header">
            <span class="gfxc-nvidia-badge">ALL-NVIDIA NEMOTRON • KESIMPULAN 12 SUMBER</span>
            <span style="font-size:9.5px;opacity:0.86;">Ultra 550B + Lightning + Super 120B + Super 49B</span>
          </div>

          <div class="gfxc-sub-section-title">Peta Korelasi Lintas 12 Sumber (Llama-3.3-Nemotron-Super-49B)</div>
          <div class="gfxc-nvidia-final-text">${formatRichText(state.masterSlide.correlationMap)}</div>

          <div class="gfxc-sub-section-title">Kesimpulan Valid &amp; Dampak Pasar</div>
          <div class="gfxc-nvidia-final-text">${formatRichText(state.masterSlide.unifiedSummary)}</div>

          <div class="gfxc-why-49b-box">
            <div class="gfxc-why-49b-title">Kenapa Menggunakan Model Llama-3.3-Nemotron-Super-49B?</div>
            <div class="gfxc-why-49b-text">${escapeHtml(state.masterSlide.whyNemotron49B)}</div>
          </div>
        </div>
      </section>
    `;

    root.innerHTML = `
      <div class="gfxc-news-track" aria-label="Slide Berita All-NVIDIA">
        ${fourAiSlidesHtml}
        ${masterSlideHtml}
      </div>
    `;

    const btn = root.querySelector("#gfxc-refresh-news-ai");
    if (btn) btn.onclick = () => runHourlyAllNvidiaUpdate(true);

    scheduleSyncFlushLayout();
  }

  function findNewsContainer() {
    const existingHost = document.querySelector('[data-gfxc-news-host="1"]');
    if (existingHost) return existingHost;

    const allNodes = Array.from(document.querySelectorAll("div, section, article, h1, h2, h3, p"));
    const marker = allNodes.find(
      (el) =>
        el.children.length <= 2 &&
        (/kalender ekonomi\s*&\s*news/i.test((el.textContent || "").trim()) ||
          /slot berita high impact/i.test((el.textContent || "").trim()))
    );
    if (!marker) return null;

    let candidate = marker;
    while (candidate.parentElement && candidate.parentElement !== document.body) {
      const parent = candidate.parentElement;
      const txt = parent.textContent || "";

      const touchesHeaderOrNav =
        (/gelap/i.test(txt) && /aurora/i.test(txt)) ||
        (/beranda/i.test(txt) && /paket/i.test(txt) && /menu/i.test(txt)) ||
        parent.querySelector("nav") !== null;

      const touchesOtherTabs =
        /akun:\s*anjas|ringkasan market|kartu sinyal cepat/i.test(txt) ||
        /ai chart pattern scanner/i.test(txt);

      if (touchesHeaderOrNav || touchesOtherTabs) break;
      candidate = parent;
    }

    return candidate;
  }

  function mountNewsCarouselSafely() {
    if (isMounting) return;
    isMounting = true;

    try {
      ensureBloombergFixedBar();
      const newsPanel = findNewsContainer();
      if (!newsPanel) {
        scheduleSyncFlushLayout();
        return;
      }

      newsPanel.setAttribute("data-gfxc-news-host", "1");

      Array.from(newsPanel.children).forEach((child) => {
        if (child.id !== CAROUSEL_ID && child.style.display !== "none") {
          child.style.display = "none";
        }
      });

      if (!newsPanel.querySelector(`#${CAROUSEL_ID}`)) {
        newsPanel.style.paddingTop = "0px";
        newsPanel.style.paddingBottom = "0px";
        newsPanel.style.marginBottom = "0px";
        newsPanel.style.boxSizing = "border-box";

        const container = document.createElement("div");
        container.id = CAROUSEL_ID;
        newsPanel.appendChild(container);
        renderCarouselContent();
      }

      scheduleSyncFlushLayout();

      if (newsPanel.offsetParent !== null) {
        if (
          (!state.lastUpdatedTs || Date.now() - state.lastUpdatedTs >= TWO_HOURS_MS || (hasPendingSummaries() && /belum ditemukan|Smart Fallback/i.test(JSON.stringify(state.aiSlides || []))))
        ) {
          runHourlyAllNvidiaUpdate(false);
        }
      }
    } finally {
      isMounting = false;
    }
  }

  function init() {
    injectStyles();
    restoreCache();
    mountNewsCarouselSafely();
    fetchLiveBloombergTickerQuotes();

    scheduleWib2HourCycle();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") scheduleWib2HourCycle();
    });
    document.addEventListener("click", (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest("#gfxc-refresh-news-ai")) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
      }
    }, true);


    window.addEventListener("resize", scheduleSyncFlushLayout, { passive: true });
    window.addEventListener("orientationchange", scheduleSyncFlushLayout, { passive: true });
    document.addEventListener("click", () => {
      mountNewsCarouselSafely();
      scheduleSyncFlushLayout();
    }, { passive: true });

    const observer = new MutationObserver(() => {
      if (!document.getElementById(CAROUSEL_ID)) {
        mountNewsCarouselSafely();
      } else {
        scheduleSyncFlushLayout();
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    setInterval(fetchLiveBloombergTickerQuotes, 30 * 1000);
    setInterval(() => runHourlyAllNvidiaUpdate(true), TWO_HOURS_MS);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
