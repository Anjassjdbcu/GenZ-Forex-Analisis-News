if (window.GenZNewsModule) { console.log("[News.js] Active 5-slide owner"); }
(() => {
  "use strict";

  const STYLE_ID = "gfxc-news-carousel-style";
  const CAROUSEL_ID = "gfxc-news-swiper-root";
  const TICKER_ID = "gfxc-bloomberg-fixed-bar";
  const CACHE_KEY = "gfxc_news_all_nvidia_cache_v26";
  function gfxcInferDirection(verdict, bias) {
    const pick = (s) => {
      const t = String(s || "").toUpperCase();
      if (/\b(BULLISH|BULL|NAIK|MENGUAT|BUY|POSITIF|POSITIVE|UPSIDE|UPTREND)\b/.test(t)) return "BULLISH";
      if (/\b(BEARISH|BEAR|TURUN|MELEMAH|SELL|NEGATIF|NEGATIVE|DOWNSIDE|DOWNTREND)\b/.test(t)) return "BEARISH";
      return "";
    };
    return pick(verdict) || pick(bias) || "NEUTRAL";
  }

  
function gfxcDistributeBuckets(snap) {
  const keys = ["nemotron_1_ultra", "nemotron_2_lightning", "nemotron_3_super", "nemotron_4_bolt_nano"];
  const rawBuckets = keys.map((k) => {
    const b = snap && snap.slides && snap.slides[k];
    return Array.isArray(b && b.items) ? b.items.slice() : [];
  });
  const usedIds = new Set();
  rawBuckets.forEach((arr) => arr.forEach((it) => { if (it && it.id) usedIds.add(it.id); }));

  // Kumpulkan sisa berita unik dari snap.items jika ada slide yang kosong
  const allItems = Array.isArray(snap && snap.items) ? snap.items : [];
  const extras = allItems.filter((it) => it && (!it.id || !usedIds.has(it.id)));

  // Jika sebuah slide kosong, pinjam 1-2 berita unik dari slide yang paling padat agar tidak pernah blank
  for (let i = 0; i < 4; i++) {
    if (rawBuckets[i].length === 0 && extras.length > 0) {
      rawBuckets[i].push(extras.shift());
    }
    if (rawBuckets[i].length === 0) {
      let richest = -1, maxLen = 1;
      for (let j = 0; j < 4; j++) {
        if (j !== i && rawBuckets[j].length > maxLen) {
          maxLen = rawBuckets[j].length;
          richest = j;
        }
      }
      if (richest !== -1) rawBuckets[i].push(rawBuckets[richest].pop());
    }
  }
  return rawBuckets;
}

function gfxcApplyConsensusToMaster(snap) {
    const cons = snap && (snap.consensus || (snap.slides && snap.slides.nemotron_5_consensus));
    if (!state.masterSlide || !cons || !cons.gold || !cons.usd) return false;
    const label = cons.slot_label || snap.slot_label || "";
    state.masterSlide.status = label ? `Auto 2 Jam (${label})` : "Auto 2 Jam";
    state.masterSlide.usdVerdict = cons.usd.verdict || cons.usd.bias || "NETRAL";
    state.masterSlide.usdDirection = gfxcInferDirection(cons.usd.verdict, cons.usd.bias);
    state.masterSlide.usdReason = cons.usd.explanation || cons.usd.bias || state.masterSlide.usdReason;
    state.masterSlide.goldVerdict = cons.gold.verdict || cons.gold.bias || "NETRAL";
    state.masterSlide.goldDirection = gfxcInferDirection(cons.gold.verdict, cons.gold.bias);
    state.masterSlide.goldReason = cons.gold.explanation || cons.gold.bias || state.masterSlide.goldReason;
    return true;
  }
  function gfxcParseWibTimestamp(raw) {
    if (typeof raw === "number" && Number.isFinite(raw)) return raw;
    if (!raw || typeof raw !== "string") return 0;
    const m = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?/);
    if (!m) {
      const f = Date.parse(raw);
      return Number.isFinite(f) ? f : 0;
    }
    const ts = Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || "00"}+07:00`);
    return Number.isFinite(ts) ? ts : 0;
  }
  function gfxcGetWib2hSlotKey(nowMs = Date.now()) {
    const wib = new Date(nowMs + 7 * 60 * 60 * 1000);
    const y = wib.getUTCFullYear();
    const m = String(wib.getUTCMonth() + 1).padStart(2, "0");
    const d = String(wib.getUTCDate()).padStart(2, "0");
    const slotHour = Math.floor(wib.getUTCHours() / 2) * 2;
    return y + "-" + m + "-" + d + "-" + String(slotHour).padStart(2, "0");
  }
  function gfxcGetWib2hNextDelayMs(nowMs = Date.now()) {
    const wib = new Date(nowMs + 7 * 60 * 60 * 1000);
    const h = wib.getUTCHours();
    const slotHour = Math.floor(h / 2) * 2;
    const elapsedMs = ((h - slotHour) * 3600 + wib.getUTCMinutes() * 60 + wib.getUTCSeconds()) * 1000 + wib.getUTCMilliseconds();
    return Math.max(2000, 2 * 60 * 60 * 1000 - elapsedMs + 1000);
  }

  const ONE_HOUR_MS = 2 * 60 * 60 * 1000;
  const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
  // Aturan baru update otomatis 2 jam sekali berlaku mulai Senin, 7 Desember 2026 pukul 00:00:00 WIB
  const TWO_HOUR_RULE_START_TS = Date.parse("2026-12-07T00:00:00+07:00");

  const TICKER_HEIGHT = 54;
  const CARD_TOP_GAP = 8;

  const AUTO_SB_URL = "https://hirlvprzhpdypjuzfsta.supabase.co";
  const AUTO_SB_ANON = "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T";
  const DEFAULT_NIM_PROXY = "https://hirlvprzhpdypjuzfsta.supabase.co/functions/v1/ai-proxy";

  function isTwoHourRuleActive(nowTs = Date.now()) {
    return nowTs >= TWO_HOUR_RULE_START_TS;
  }

  function getActiveUpdateIntervalMs(nowTs = Date.now()) {
    return isTwoHourRuleActive(nowTs) ? TWO_HOURS_MS : ONE_HOUR_MS;
  }

  function getScheduleShortLabel(nowTs = Date.now()) {
    return isTwoHourRuleActive(nowTs) ? "Auto 2 Jam" : "Auto 2 Jam";
  }

  
const GF_PRO_SOURCES = new Set([
  "investing.com",
  "bloomberg feed",
  "cme group",
  "cnbc",
  "fxstreet",
  "marketwatch",
]);

function getActiveNewsTier() {
  if (typeof window.GenzGetUserPackage === "function") {
    return window.GenzGetUserPackage();
  }
  return {
    tier: "unsubscribed",
    label: "BELUM BERLANGGANAN • TERKUNCI",
    unlimited: false,
    locked: true,
    maxSources: 0,
    maxArticles: 0,
    nemotronLevel: "locked",
  };
}

function isSourceAllowedForTier(sourceLabel, pkg) {
  if (!pkg || pkg.locked) return false;
  if (pkg.unlimited || pkg.tier === "developer" || pkg.tier === "eksklusif") return true;
  if (pkg.tier !== "pro") return false;
  const raw = String(sourceLabel || "").trim().toLowerCase();
  if (!raw) return false;
  if (GF_PRO_SOURCES.has(raw)) return true;
  const segments = raw.split("•").map((s) => s.trim()).filter(Boolean);
  return segments.some((seg) =>
    GF_PRO_SOURCES.has(seg) ||
    /\b(investing(?:\.com)?|bloomberg(?!\s+technoz)|cme(?:\s+group)?|cnbc(?!\s+indonesia)|fxstreet|marketwatch)\b/.test(seg)
  );
}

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
    macro: ["nvidia/nemotron-3-ultra-550b-a55b", "nvidia/nemotron-3.5-super-v1-120b-a12b", "nvidia/nemotron-3.5-lightning-30b-a3b"],
    fx_crypto: ["nvidia/nemotron-3.5-lightning-30b-a3b", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning", "nvidia/nemotron-3.5-super-v1-120b-a12b"],
    geopolitics: ["nvidia/nemotron-3.5-super-v1-120b-a12b", "nvidia/nemotron-3-ultra-550b-a55b", "nvidia/nemotron-3.5-lightning-30b-a3b"],
    filter: ["nvidia/nemotron-3.5-bolt-e4b", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning", "nvidia/nemotron-3.5-lightning-30b-a3b"],
    master: ["nvidia/nemotron-3.5-super-v1-120b-a12b", "nvidia/nemotron-3-ultra-550b-a55b", "nvidia/nemotron-3.5-lightning-30b-a3b"]
  };
  DOMAIN_NVIDIA_MODELS.volatility = DOMAIN_NVIDIA_MODELS.fx_crypto;
  DOMAIN_NVIDIA_MODELS.synthesizer = DOMAIN_NVIDIA_MODELS.master;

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
    // 1. FOREX (18)
    { key: "EURUSD", name: "EUR/USD", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 5, prefix: "" },
    { key: "GBPUSD", name: "GBP/USD", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 5, prefix: "" },
    { key: "USDJPY", name: "USD/JPY", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 3, prefix: "" },
    { key: "AUDUSD", name: "AUD/USD", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 5, prefix: "" },
    { key: "USDCHF", name: "USD/CHF", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 5, prefix: "" },
    { key: "NZDUSD", name: "NZD/USD", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 5, prefix: "" },
    { key: "USDCAD", name: "USD/CAD", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 5, prefix: "" },
    { key: "EURGBP", name: "EUR/GBP", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 5, prefix: "" },
    { key: "EURJPY", name: "EUR/JPY", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 3, prefix: "" },
    { key: "GBPJPY", name: "GBP/JPY", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 3, prefix: "" },
    { key: "AUDNZD", name: "AUD/NZD", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 5, prefix: "" },
    { key: "CHFJPY", name: "CHF/JPY", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 3, prefix: "" },
    { key: "USDIDR", name: "USD/IDR", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 0, prefix: "Rp " },
    { key: "USDX", name: "USDX", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 3, prefix: "" },
    { key: "USDSGD", name: "USD/SGD", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 5, prefix: "" },
    { key: "USDMXN", name: "USD/MXN", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 4, prefix: "" },
    { key: "USDZAR", name: "USD/ZAR", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 4, prefix: "" },
    { key: "EURTRY", name: "EUR/TRY", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 4, prefix: "" },

    // 2. COMODITI (4)
    { key: "XAUUSD", name: "XAU/USD (Emas)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "XAGUSD", name: "XAG/USD (Perak)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 3, prefix: "$" },
    { key: "XPTUSD", name: "Platinum (XPT)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "XPDUSD", name: "Palladium (XPD)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },

    // 3. ENERGI (3)
    { key: "BRENT", name: "BRENT (Minyak Brent)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "WTI", name: "WTI (Minyak AS)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "NATGAS", name: "NATGAS (Gas Alam)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 3, prefix: "$" },

    // 4. SOFT COMODITI (6)
    { key: "COCOA", name: "COCOA", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "COFFEE", name: "COFFEE", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "COTTON", name: "COTTON", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "SUGAR", name: "SUGAR", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "CORN", name: "CORN", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "WHEAT", name: "WHEAT", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
// 5. STOCK US (5)
    { key: "AAPL", name: "AAPL (Apple)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "TSLA", name: "TSLA (Tesla)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "NVDA", name: "NVDA (Nvidia)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "MSFT", name: "MSFT (Microsoft)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "AMZN", name: "AMZN (Amazon)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },

    // 6. STOCK INTERNASIONAL - ASX & PRANCIS (4)
{ key: "BHPAU", name: "BHP.AU (BHP Group)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "A$" },
    { key: "CBAAU", name: "CBA.AU (CommBank)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "A$" },
{ key: "MCFR", name: "MC.FR (LVMH)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "€" },
    { key: "TTEFR", name: "TTE.FR (TotalEnergies)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "€" },

    // 7. ETFs (2)
    { key: "SPY", name: "SPY (S&P 500 ETF)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "QQQ", name: "QQQ (Nasdaq ETF)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },

    // 8. INDICES GLOBAL UTAMA (8)
    { key: "US500", name: "US500 (S&P 500)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "" },
    { key: "NAS100", name: "NAS100 (Nasdaq)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "" },
    { key: "US30", name: "US30 (Dow Jones)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "" },
    { key: "UK100", name: "UK100 (FTSE)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "" },
    { key: "GER40", name: "GER40 (DAX)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "" },
    { key: "AUS200", name: "AUS200", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "" },
    { key: "HK50", name: "HK50", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "" },
    { key: "JPN225", name: "JPN225 (Nikkei)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "" },

    // 9. CRYPTOCURRENCIES (5)
    { key: "BTCUSDT", name: "BTC/USD (Bitcoin)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "ETHUSDT", name: "ETH/USD (Ethereum)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "LTCUSDT", name: "LTC/USD (Litecoin)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "XRPUSDT", name: "XRP/USD (Ripple)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 4, prefix: "$" },
    { key: "BCHUSDT", name: "BCH/USD", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },

    // 10. ALT COIN & MEME COIN (3)
    { key: "SOLUSDT", name: "SOL (Solana)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "ADAUSDT", name: "ADA (Cardano)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 4, prefix: "$" },
{ key: "LINKUSDT", name: "LINK", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 3, prefix: "$" },

    // 11. CURRENCY INDEX (EURX & GBPX + USDX di atas)
    { key: "EURX", name: "EURX", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 3, prefix: "" }
  ],
    rawMacroNews: [
      {
        source: "INVESTING.COM • CME FEDWATCH",
        impact: "BERITA MAKRO",
        currency: "USD • XAU/USD",
        title: "Menarik Berita Makro AS, Kebijakan The Fed & Imbal Hasil Obligasi...",
        summary: "Mengumpulkan artikel berita terkini dari Investing.com, CME Group, FedWatch, Bloomberg, CNBC, dan MarketWatch.",
      },
    ],
    rawGlobalNews: [
      {
        source: "FXSTREET • ECONOMY GLOBAL",
        impact: "BERITA PASAR",
        currency: "EUR/USD • XAU/USD",
        title: "Menarik Berita Pasar Valas, Kripto & Geopolitik Global...",
        summary: "Mengumpulkan artikel berita terkini dari FXStreet, Forex Global, Crypto Global, Economy Global, dan The Feed.",
      },
    ],
    aiSlides: [
      {
        id: "macro",
        aiName: "NVIDIA Nemotron 3 Ultra 550B",
        roleBadge: "NVIDIA #1 • Makro, FedWatch & Emas",
        engineUsed: "",
        keyStatus: "",
        aboutNews: "Menyusun ringkasan berita makro AS, arah suku bunga The Fed, DXY, dan XAU/USD dari 12 sumber berita...",
        items: [],
      },
      {
        id: "volatility",
        aiName: "NVIDIA Nemotron 3.5 Lightning",
        roleBadge: "NVIDIA #2 • FXStreet, Forex & Crypto Global",
        engineUsed: "",
        keyStatus: "",
        aboutNews: "Menyusun ringkasan berita pergerakan pair Forex mayor dan aset Crypto global...",
        items: [],
      },
      {
        id: "geopolitics",
        aiName: "NVIDIA Nemotron 3.5 Super",
        roleBadge: "NVIDIA #3 • Geopolitik, Oil & Economy Global",
        engineUsed: "",
        keyStatus: "",
        aboutNews: "Menyusun ringkasan berita geopolitik, harga minyak dunia, dan dampaknya terhadap permintaan Emas...",
        items: [],
      },
      {
        id: "filter",
        aiName: "NVIDIA Nemotron Bolt & Nano",
        roleBadge: "NVIDIA #4 • Intisari Lintas 12 Sumber",
        engineUsed: "",
        keyStatus: "",
        aboutNews: "Merangkum intisari berita paling penting yang terkonfirmasi di lintas media finansial hari ini...",
        items: [],
      },
    ],
    masterSlide: {
      status: `${getScheduleShortLabel()} • 12-Source All-NVIDIA NIM`,
      activeSynthesizerModel: "Llama-3.3-Nemotron-Super-49B",
      usdVerdict: "MENYUSUN RINGKASAN...",
      usdDirection: "NEUTRAL",
      usdReason: "Menyusun penjelasan dampak berita makro terhadap Dolar AS (DXY)...",
      goldVerdict: "MENYUSUN RINGKASAN...",
      goldDirection: "NEUTRAL",
      goldReason: "Menyusun penjelasan dampak berita makro & geopolitik terhadap Emas (XAU/USD)...",
      majorEvents: [
        {
          event: "Merangkum Berita Utama 12 Sumber",
          usdImpact: "ANALISIS AI",
          goldImpact: "ANALISIS AI",
          note: "Menyusun ringkasan berita utama beserta penjelasan dampaknya terhadap Dolar AS dan Emas.",
        },
      ],
      correlationMap:
        "Menyusun peta hubungan antar-berita makro, kebijakan suku bunga The Fed, harga energi, dan pergerakan DXY serta XAU/USD...",
      unifiedSummary:
        "Menyusun ringkasan menyeluruh dari 12 sumber berita finansial dan geopolitik oleh Llama-3.3-Nemotron-Super-49B...",
      whyNemotron49B:
        "Llama-3.3-Nemotron-Super-49B dipilih sebagai perajut akhir setelah penyaringan 12 sumber berita oleh Nemotron 3.5 Bolt/Lightning, bedah makro Nemotron 3 Ultra 550B, dan analisis ekonomi global Nemotron 3.5 Super karena memiliki penalaran multi-dokumen yang presisi untuk memverifikasi konsensus antar-sumber tanpa halusinasi.",
    },
  };

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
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
  padding-bottom: calc(116px + env(safe-area-inset-bottom, 0px)) !important; /* gfxc-news-bottom-safe */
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
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding-bottom: 8px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.12);
        flex-shrink: 0;
      }
      .gfxc-slide-title { font-size: 14px; font-weight: 800; letter-spacing: 0.2px; }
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
.gfxc-dir-neutral { background: #000000; border-color: rgba(255, 255, 255, 0.22); }
.gfxc-dir-neutral .gfxc-dir-verdict { color: #e2e8f0; }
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
    `;
    document.head.appendChild(style);
  }

  function formatRichText(str) {
    return escapeHtml(str)
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>");
  }

  function stripThinking(raw) { if (window.GFXC_ANTI_SLOP) raw = window.GFXC_ANTI_SLOP.clean(String(raw || ""));
    return String(raw || "")
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
  }

  function parseJsonSafely(rawText) {
    const clean = stripThinking(rawText);
    try {
      const parsed = JSON.parse(clean); return window.GFXC_ANTI_SLOP ? window.GFXC_ANTI_SLOP.cleanPayload(parsed) : parsed;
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
    return globalThis.GenzUtils.getTopHeaderBottom({ excludeId: TICKER_ID, respectNoTopHeader: true });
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

    const _topHdr = document.querySelector('.app-header, [data-gz-full-topbar="1"]');
    const _isTopHdrHidden = document.body.classList.contains('gz-no-top-header') || !_topHdr || _topHdr.offsetParent === null || getComputedStyle(_topHdr).display === 'none';
    const headerBottom = _isTopHdrHidden ? 0 : getTopHeaderBottom();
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

  function hasPendingSummaries() {
    const slidePending = state.aiSlides.some((s) =>
      /menyusun ringkasan|merangkum intisari|python-filter|pending-browser-ai|menyinkronkan/i.test(
        `${s.aboutNews || ""} ${s.engineUsed || ""}`
      )
    );
    const masterPending = /menyusun ringkasan|menyusun penjelasan|menyusun peta|menyelaraskan data/i.test(
      `${state.masterSlide.usdVerdict} ${state.masterSlide.goldVerdict} ${state.masterSlide.unifiedSummary}`
    );
    return slidePending || masterPending;
  }

  function restoreCache() {
    try {
      if (!getActiveUserAccessToken()) {
        return false;
      }
      ["gfxc_news_all_nvidia_cache_v21", "gfxc_news_all_nvidia_cache_v22", "gfxc_news_all_nvidia_cache_v23", "gfxc_news_all_nvidia_cache_v24", "gfxc_news_all_nvidia_cache_v25"].forEach((k) => {
        try { localStorage.removeItem(k); } catch (_) {}
      });
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw && /belum ditemukan|Smart Fallback|HTTP 410/i.test(raw)) {
        localStorage.removeItem(CACHE_KEY);
        return false;
      }
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.lastUpdatedTs) {
        const curSlot = gfxcGetWib2hSlotKey();
        if ((parsed.slotKey && parsed.slotKey !== curSlot) || Date.now() - parsed.lastUpdatedTs >= 2 * 60 * 60 * 1000) {
          return false;
        }
        state.slotKey = parsed.slotKey || curSlot;
        state.lastUpdatedTs = parsed.lastUpdatedTs;
        if (Array.isArray(parsed.feedSourcesActive)) state.feedSourcesActive = parsed.feedSourcesActive;
        if (Array.isArray(parsed.liveQuotes) && parsed.liveQuotes.length >= 55) {
        state.liveQuotes = parsed.liveQuotes;
      }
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
      if (!getActiveUserAccessToken()) return;
      if (/belum ditemukan|Smart Fallback|HTTP 410/i.test(JSON.stringify(state.aiSlides || []))) return;
      const curSlot = gfxcGetWib2hSlotKey();
      state.slotKey = curSlot;
      try { localStorage.setItem("gfxc_last_auto2h_slot", curSlot); } catch (_) {}
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          slotKey: gfxcGetWib2hSlotKey(),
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
          const tok = parsed?.access_token || parsed?.currentSession?.access_token || parsed?.session?.access_token || "";
          if (typeof tok === "string" && tok.split(".").length === 3 && tok !== AUTO_SB_ANON) return tok;
        }
      }
    } catch (_) {}
    return "";
  }

  function resolveSupabaseCredentials() {
    const sbObj = findGlobalSupabaseClient();
    const url =
      window.SUPABASE_URL ||
      sbObj?.supabaseUrl ||
      (AUTO_SB_URL && !AUTO_SB_URL.startsWith("__INJECT_") ? AUTO_SB_URL : "");
    const anon =
      window.SUPABASE_ANON_KEY ||
      sbObj?.supabaseKey ||
      (AUTO_SB_ANON && !AUTO_SB_ANON.startsWith("__INJECT_") ? AUTO_SB_ANON : "");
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

    const { url, anon } = resolveSupabaseCredentials();
    const userJwt = getActiveUserAccessToken();
    const proxyUrl = url
      ? `${url.replace(/\/+$/, "")}/functions/v1/ai-proxy`
      : DEFAULT_NIM_PROXY;

    pools.nvidiaProxies = [proxyUrl];
    pools.nvidia = userJwt && anon ? ["__AI_PROXY__"] : [];
    pools.totalRows = 0;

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
  if (!q || typeof lastPriceNum !== "number" || isNaN(lastPriceNum) || lastPriceNum <= 0) return;

  if (typeof q.refPrice === "number" && q.refPrice > 0) {
    pctNum = ((lastPriceNum - q.refPrice) / q.refPrice) * 100;
  } else if (typeof pctNum === "number" && !isNaN(pctNum) && pctNum !== 0) {
    q.refPrice = lastPriceNum / (1 + pctNum / 100);
  }

  const safePct = typeof pctNum === "number" && !isNaN(pctNum) ? pctNum : 0;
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

const GFXC_PS_URL = "https://hirlvprzhpdypjuzfsta.supabase.co/functions/v1/pepperstone-chart";
const GFXC_PS_ANON = "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T";
const GFXC_PS_SYMBOLS = ["BTC/USD", "ETH/USD", "LTC/USD", "XRP/USD", "BCH/USD", "EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/CHF", "NZD/USD", "USD/CAD", "EUR/GBP", "EUR/JPY", "GBP/JPY", "AUD/NZD", "CHF/JPY", "USD/IDR", "USD/SGD", "USD/MXN", "USD/ZAR", "EUR/TRY", "AAPL", "TSLA", "NVDA", "MSFT", "AMZN", "XAU/USD", "XAG/USD", "XPT/USD", "XPD/USD", "BRENT", "WTI", "NATGAS", "COCOA", "COFFEE", "COTTON", "SUGAR", "CORN", "WHEAT", "BHP.AU", "CBA.AU", "MC.FR", "TTE.FR", "SPY", "QQQ", "US500", "NAS100", "US30", "UK100", "GER40", "AUS200", "HK50", "JPN225", "SOL", "ADA", "LINK", "USDX", "EURX"];
let gfxcPsStreamsStarted = false;
let gfxcPsPollRunning = false;

function resolvePepperstoneSymbol(q) {
  const rawKey = String(q.key || "").trim();
  const normKey = rawKey.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  const labelHead = String(q.name || "").split("(")[0].trim();
  const normLabel = labelHead.replace(/[^A-Za-z0-9]/g, "").toUpperCase();

  const aliasMap = {
    USDX: "USDX",
    DXY: "USDX",
    EURX: "EURX",
    GBPX: "GBPX",
    XAUUSD: "XAU/USD",
    XAGUSD: "XAG/USD",
    XPTUSD: "XPT/USD",
    XPDUSD: "XPD/USD",
    UKOIL: "BRENT",
    BRENT: "BRENT",
    USOIL: "WTI",
    WTI: "WTI",
    NATGAS: "NATGAS",
  };
  if (aliasMap[normKey]) {
    const target = aliasMap[normKey];
    const hit = GFXC_PS_SYMBOLS.find((s) => s.toUpperCase() === target.toUpperCase());
    if (hit) return hit;
  }

  for (const sym of GFXC_PS_SYMBOLS) {
    if (sym.toUpperCase() === rawKey.toUpperCase() || sym.toUpperCase() === labelHead.toUpperCase()) return sym;
    const normSym = sym.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    if (normSym === normKey || (normLabel && normSym === normLabel)) return sym;
  }

  if (normKey.endsWith("USDT")) {
    const base = normKey.slice(0, -4);
    for (const sym of GFXC_PS_SYMBOLS) {
      const normSym = sym.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
      if (normSym === base || normSym === base + "USD") return sym;
    }
  }
  return labelHead || rawKey;
}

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
        const bars = extractCandlesArray(jsonD1);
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

  function isMarketRelevant(title, desc, skipKeywordCheck = false) {
    const text = `${title} ${desc}`.toLowerCase();
    if (
      /elon musk|post on x|regrets them|asteroid|space mining|lithium extraction|rock types|celebrity|movie|football|soccer|sepak bola|liga|artis|gosip|bank holiday|aktual:\s*menunggu rilis/i.test(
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

  async function fetchRssItemsDual(feedUrl) {
    try {
      const apiUrl = "https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(feedUrl);
      const res = await fetchWithTimeout(apiUrl, {}, 7500);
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
      const res = await fetchWithTimeout(proxyUrl, {}, 7500);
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

  // HANYA menarik 12 sumber BERITA AKTUAL (tanpa kalender rilis data Forex Factory)
  async function fetchRealTimeGlobalFeeds() {
    const activeSources = [];
    const macroItems = [];
    const globalItems = [];

    const multiSourceFeeds = [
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
      {
        label: "Bloomberg Feed",
        tag: "BLOOMBERG FEED • MARKETS",
        bucket: "macro",
        urls: [
          "https://feeds.bloomberg.com/markets/news.rss",
          "https://news.google.com/rss/search?q=site:bloomberg.com+(dollar+OR+treasury+OR+gold+OR+fed)&hl=en-US&gl=US&ceid=US:en",
        ],
      },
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
      {
        label: "FedWatch",
        tag: "FEDWATCH • FOMC RATE ODDS",
        bucket: "macro",
        trusted: true,
        urls: [
          "https://news.google.com/rss/search?q=(%22CME+FedWatch%22+OR+%22FedWatch%22+OR+%22FOMC+rate%22+OR+%22Fed+rate+cut%22)&hl=en-US&gl=US&ceid=US:en",
        ],
      },
      {
        label: "CNBC",
        tag: "CNBC • FED & ECONOMY",
        bucket: "macro",
        urls: [
          "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258",
          "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664",
        ],
      },
      {
        label: "MarketWatch",
        tag: "MARKETWATCH • USD & BONDS",
        bucket: "macro",
        urls: [
          "https://feeds.content.dowjones.io/public/rss/mw_realtimeheadlines",
          "https://feeds.content.dowjones.io/public/rss/mw_topstories",
        ],
      },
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
      {
        label: "Forex Global",
        tag: "FOREX GLOBAL • LIVE FX",
        bucket: "global",
        urls: [
          "https://www.forexlive.com/feed/news",
          "https://www.investing.com/rss/news_1.rss",
        ],
      },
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

      ...multiSourceFeeds.map(async (src) => {
        for (const url of src.urls) {
          const rawList = await fetchRssItemsDual(url);
          if (!rawList.length) continue;

          const filtered = rawList
            .filter((it) => isMarketRelevant(it.title, it.description, Boolean(src.trusted)))
            .slice(0, 3);

          if (!filtered.length) continue;

          activeSources.push(src.label);
          filtered.forEach((it) => {
            const cleanTitle = it.title.replace(/\s+-\s+[^-]+$/, "").trim();
            const cleanDesc = (it.description || "")
              .replace(/\s+-\s+[^-]+$/, "")
              .trim()
              .slice(0, 240);

            const entry = {
              source: src.tag,
              impact: src.bucket === "macro" ? "BERITA MAKRO" : "BERITA PASAR",
              currency: it.pubDate
                ? new Date(it.pubDate).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB"
                : "LIVE NEWS",
              title: cleanTitle,
              summary:
                cleanDesc && cleanDesc.toLowerCase() !== cleanTitle.toLowerCase()
                  ? cleanDesc
                  : `Laporan pasar terkini dari ${src.label}: ${cleanTitle}.`,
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

  async function runNvidiaDomainTask(domainKey, pools, systemPrompt, userPrompt, maxTokens = 1400) {
    const { url, anon: sbAnon } = resolveSupabaseCredentials();
    const userJwt = getActiveUserAccessToken();
    if (!userJwt || !sbAnon) {
      return { ok: false, error: "Login diperlukan untuk ringkasan AI." };
    }

    const proxyEp =
      (Array.isArray(pools?.nvidiaProxies) && pools.nvidiaProxies.find((u) => String(u).includes("/functions/v1/ai-proxy"))) ||
      (url ? `${url.replace(/\/+$/, "")}/functions/v1/ai-proxy` : DEFAULT_NIM_PROXY);

    let lastErr = "AI Proxy gagal dihubungi";
    const candidates = getDomainModelCandidates(domainKey, pools?.nvidiaModelsFromDb || []);

    for (const model of candidates) {
      try {
        const res = await fetchWithTimeout(
          proxyEp,
          {
            method: "POST",
            headers: {
              apikey: sbAnon,
              Authorization: `Bearer ${userJwt}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userPrompt },
              ],
              temperature: 0.2,
              max_tokens: maxTokens,
            }),
          },
          21000
        );

        if (!res.ok) {
          lastErr = `HTTP ${res.status}`;
          if (res.status === 401 || res.status === 403) {
            return { ok: false, error: "Sesi login diperlukan untuk ringkasan AI." };
          }
          if (res.status === 404 || res.status === 410) {
            deadSlugCache.add(model);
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
      } catch (err) {
        lastErr = err?.name === "AbortError" ? "Timeout 21s AI Proxy" : "AI Proxy gagal dihubungi";
      }
    }
    return { ok: false, error: lastErr };
  }

  function buildSmartOfflineFallback(feeds, domainKey) {
    const m0 = feeds.macroItems[0]?.title || "arah kebijakan suku bunga The Fed";
    const m1 = feeds.macroItems[1]?.title || "pergerakan imbal hasil obligasi AS";
    const g0 = feeds.globalItems[0]?.title || "dinamika pasar valas, minyak, dan kripto";
    const g1 = feeds.globalItems[1]?.title || "permintaan aset lindung nilai global";

    if (domainKey === "macro") {
      return `Berita makro utama dari Investing.com, CME FedWatch, Bloomberg, CNBC, dan MarketWatch menyoroti "${m0}" serta "${m1}". Kedua kabar ini menentukan ekspektasi suku bunga The Fed, kekuatan Dolar AS (DXY), dan arah pergerakan Emas (XAU/USD).`;
    }
    if (domainKey === "volatility") {
      return `Laporan FXStreet, Forex Global, dan Crypto Global menggarisbawahi perkembangan "${g0}" dan "${g1}". Pergeseran selera risiko dari berita tersebut memicu fluktuasi pada pasangan mata uang utama (EUR/USD, USD/JPY) serta pasar kripto.`;
    }
    if (domainKey === "geopolitics") {
      return `Dari sisi geopolitik dan komoditas energi, Economy Global dan Bloomberg Technoz menyoroti "${g0}". Risiko geopolitik serta pergerakan harga minyak mentah turut menjaga minat investor terhadap aset safe-haven Emas (XAU/USD).`;
    }
    return `Intisari berita terpenting lintas 12 sumber hari ini merangkum "${m0}", perkembangan makro pada "${m1}", serta sentimen pasar global dalam "${g0}".`;
  }

  function explainSingleNewsFallback(item) {
    const t = `${item.title} ${item.summary}`.toLowerCase();
    if (/cut|cuts|dovish|drop|fall|slow|cool|soft|unemployment|pemangkasan|melemah/i.test(t)) {
      return `Berita "${item.title}" (${item.source}) mengindikasikan perlambatan data ekonomi atau peluang pelonggaran kebijakan suku bunga yang cenderung menekan Dolar AS (DXY) dan mendukung kenaikan harga Emas (XAU/USD).`;
    }
    if (/jump|jumps|hike|hawkish|surge|hot|inflation|rise|war|oil|menguat|melonjak/i.test(t)) {
      return `Laporan "${item.title}" (${item.source}) mencerminkan tekanan harga/geopolitik yang meningkatkan volatilitas pasar serta mendorong investor mencari aset lindung nilai seperti Emas dan Dolar AS.`;
    }
    return `Berita "${item.title}" dari ${item.source} menjadi perhatian pelaku pasar karena memengaruhi sentimen likuiditas global dan arah pergerakan DXY serta XAU/USD.`;
  }

  function buildDeterministicMaster(feeds) {
    const newsPool = [...feeds.macroItems.slice(0, 2), ...feeds.globalItems.slice(0, 2)];
    const allText = newsPool.map((x) => `${x.title} ${x.summary}`).join(" ").toLowerCase();

    const usdWeakSignals = (allText.match(/drop|cut|cuts|dovish|cool|slow|soft|weak|fall|decline|unemployment/g) || []).length;
    const usdStrongSignals = (allText.match(/hike|hawkish|surge|hot|strong|beat|inflation rise|jumps/g) || []).length;

    let usdDirection = "NEUTRAL";
    let usdVerdict = "NETRAL / MIXED";
    let usdReason = `Dolar AS bergerak fluktuatif menimbang berita "${feeds.macroItems[0]?.title || "kebijakan suku bunga The Fed"}" dan ekspektasi CME FedWatch.`;
    let goldDirection = "BULLISH";
    let goldVerdict = "GOOD FOR GOLD (Cenderung Didukung)";
    let goldReason = `Permintaan safe-haven dari berita "${feeds.globalItems[0]?.title || "dinamika geopolitik & komoditas"}" menjaga minat beli pada XAU/USD.`;

    if (usdWeakSignals > usdStrongSignals) {
      usdDirection = "BEARISH";
      usdVerdict = "BAD FOR USD (Cenderung Melemah)";
      usdReason = `Sinyal perlambatan pada berita "${feeds.macroItems[0]?.title || "data tenaga kerja AS"}" menekan yield obligasi AS dan melemahkan DXY.`;
      goldDirection = "BULLISH";
      goldVerdict = "GOOD FOR GOLD (Cenderung Naik)";
      goldReason = "Melemahnya Dolar AS dan turunnya imbal hasil obligasi AS mendorong penguatan Emas (XAU/USD).";
    } else if (usdStrongSignals > usdWeakSignals) {
      usdDirection = "BULLISH";
      usdVerdict = "GOOD FOR USD (Cenderung Menguat)";
      usdReason = `Tekanan inflasi pada berita "${feeds.macroItems[0]?.title || "ekonomi AS"}" mendukung sikap ketat The Fed dan menguatkan DXY.`;
      goldDirection = "BEARISH";
      goldVerdict = "BAD FOR GOLD (Tertekan)";
      goldReason = "Penguatan DXY dan kenaikan imbal hasil obligasi AS memberi tekanan jangka pendek pada Emas.";
    }

    const summarizedNews = newsPool.slice(0, 4).map((item) => ({
      event: item.title,
      usdImpact: usdDirection === "BEARISH" ? "BAD FOR USD" : usdDirection === "BULLISH" ? "GOOD FOR USD" : "NETRAL",
      goldImpact: goldDirection === "BULLISH" ? "GOOD FOR GOLD" : goldDirection === "BEARISH" ? "BAD FOR GOLD" : "NETRAL",
      note: explainSingleNewsFallback(item),
    }));

    return {
      usdDirection,
      usdVerdict,
      usdReason,
      goldDirection,
      goldVerdict,
      goldReason,
      majorEvents: summarizedNews,
      correlationMap: `Hubungan Lintas Berita: Perkembangan makro pada "${feeds.macroItems[0]?.title || "kebijakan The Fed"}" berinteraksi langsung dengan sentimen global dan harga komoditas pada "${feeds.globalItems[0]?.title || "pasar energi & valas"}", yang bersama-sama menentukan arah DXY dan XAU/USD.`,
      unifiedSummary: `• Ringkasan Berita Utama: ${feeds.macroItems[0]?.title || "Pasar menyoroti arah kebijakan suku bunga The Fed."} menjadi fokus utama pelaku pasar.\n• Geopolitik & Komoditas: ${feeds.globalItems[0]?.title || "Dinamika geopolitik dan harga minyak mentah memengaruhi sentimen risiko global."}\n• Pengaruh ke USD, Emas & Forex: ${usdVerdict} untuk Dolar AS, sementara ${goldVerdict} untuk pergerakan XAU/USD.\n• Kesimpulan Praktis Trader: Perhatikan konfirmasi arah DXY dan imbal hasil obligasi AS sebelum mengambil posisi.`,
    };
  }

  function isValidText(val, minLen = 10) {
    const s = String(val || "").trim();
    if (s.length < minLen) return false;
    if (/menyusun ringkasan|menyusun penjelasan|menyusun peta|menyelaraskan data|python-filter|verifikasi silang python/i.test(s)) return false;
    if (minLen >= 45 && !/[.!?]$/.test(s) && s.split(/\s+/).length < 8) return false;
    return true;
  }

  async function tryLoadPythonAiSnapshot(activeIntervalMs) {
    try {
      if (!getActiveUserAccessToken()) return { gotNews: false, hasFullAi: false };
      const res = await fetchWithTimeout("./data/nemotron_family.json?t=" + Math.floor(Date.now() / 60000), {
        cache: "no-store",
      }, 4500);
      if (!res.ok) return { gotNews: false, hasFullAi: false };
      const snap = await res.json();
      const _snapTs = gfxcParseWibTimestamp(
        (snap && snap.generatedAtTs) ||
        (snap && snap.updated_at_wib) ||
        (snap && snap.consensus && snap.consensus.updated_at_wib) ||
        ""
      );
      if (!snap || !_snapTs) return { gotNews: false, hasFullAi: false };
      const snapAgeMs = Date.now() - _snapTs;
      const snapGraceMs = 35 * 60 * 1000;
      if (snapAgeMs >= activeIntervalMs + snapGraceMs) return { gotNews: false, hasFullAi: false };
      const isWithinGrace = snapAgeMs >= activeIntervalMs;
      if (!Array.isArray(snap.rawMacroNews) && Array.isArray(snap.items) && snap.items.length) {
        snap.rawMacroNews = snap.items;
      }

      if (Array.isArray(snap.feedSourcesActive)) state.feedSourcesActive = snap.feedSourcesActive;
      if (Array.isArray(snap.rawMacroNews) && snap.rawMacroNews.length) {
        state.rawMacroNews = snap.rawMacroNews.filter((x) => !/forex factory|menunggu rilis/i.test(`${x.source} ${x.summary}`));
      }
      if (Array.isArray(snap.rawGlobalNews) && snap.rawGlobalNews.length) {
        state.rawGlobalNews = snap.rawGlobalNews.filter((x) => !/forex factory|menunggu rilis/i.test(`${x.source} ${x.summary}`));
      }

      const hasFullAi = Boolean(
        snap.hasFullAi &&
        Array.isArray(snap.aiSlides) &&
        snap.aiSlides.length === 4 &&
        snap.aiSlides.every((s) => s.engineUsed && !/python-filter|pending|fallback/i.test(s.engineUsed))
      );

      const _pkgSnap = getActiveNewsTier();
    const _tierPack = snap?.tier_packages?.[_pkgSnap.tier];
    if (_tierPack && Array.isArray(_tierPack.articles) && _tierPack.articles.length) {
      state.rawMacroNews = _tierPack.articles.slice(0, _pkgSnap.maxArticles);
    }
      const hasAnySlideItems = Boolean(
        snap.slides &&
        ["nemotron_1_ultra", "nemotron_2_lightning", "nemotron_3_super", "nemotron_4_bolt_nano"].some(
          (k) => Array.isArray(snap.slides[k]?.items) && snap.slides[k].items.length > 0
        )
      );
      const hasNemotronFamily = Boolean(
        snap.slides &&
        (hasAnySlideItems || (Array.isArray(snap.items) && snap.items.length > 0)) &&
        snap.consensus &&
        snap.consensus.gold &&
        snap.consensus.usd
      );
      const isSnapshotUsable = hasFullAi || hasNemotronFamily;

      if (hasFullAi) {
        state.aiSlides = snap.aiSlides;
        if (snap.masterSlide) Object.assign(state.masterSlide, snap.masterSlide);
      } else if (hasNemotronFamily) {
        const _distBuckets = gfxcDistributeBuckets(snap);
        const _mapKeys = ["nemotron_1_ultra", "nemotron_2_lightning", "nemotron_3_super", "nemotron_4_bolt_nano"];
        const _engTag = snap.engine_meta?.ai_nim_used ? "Rust + Python + NVIDIA NIM" : "Rust + Python Verified";
        _mapKeys.forEach((bk, bi) => {
          const b = snap.slides && snap.slides[bk];
          const bItems = _distBuckets[bi] || [];
          if (state.aiSlides[bi] && bItems.length) {
            state.aiSlides[bi].items = bItems.map((it) => ({
              title: it.title || "",
              summary: it.summary || "",
              source: it.source || "Market Feed",
              impact: it.pillar || it.impact || "BERITA PASAR",
              currency: it.currency || `${it.usd_impact || "NETRAL USD"} • ${it.gold_impact || "NETRAL GOLD"}`,
            }));
            state.aiSlides[bi].engineUsed = _engTag;
            state.aiSlides[bi].aboutNews = `${bItems.length} berita lolos saring ketat (${_engTag}) dari ${(b && b.repo) || "repo sumber"}.`;
          }
        });
        if (state.masterSlide) {
          if (!gfxcApplyConsensusToMaster(snap)) {
            state.masterSlide.status = snap.slot_label ? `Auto 2 Jam (${snap.slot_label})` : "Auto 2 Jam";
          }
          if (Array.isArray(snap.majorEvents) && snap.majorEvents.length) {
            state.masterSlide.majorEvents = snap.majorEvents;
          }
          if (snap.correlationMap) {
            state.masterSlide.correlationMap = snap.correlationMap;
          } else if (snap.consensus?.gold && snap.consensus?.usd) {
            state.masterSlide.correlationMap = `Konsensus ${_engTag} menilai XAU/USD: ${snap.consensus.gold.verdict} (skor ${snap.consensus.gold.score}) dan USD/DXY: ${snap.consensus.usd.verdict} (skor ${snap.consensus.usd.score}).`;
          }
          if (snap.unifiedSummary) {
            state.masterSlide.unifiedSummary = snap.unifiedSummary;
          } else if (snap.engine_meta) {
            const em = snap.engine_meta;
            state.masterSlide.unifiedSummary = `Pipeline memeriksa ${em.raw_count || 0} artikel dari 4 repo, meloloskan ${em.accepted_count || 0} berita relevan, membuang ${em.dropped_irrelevant || 0} berita tak relevan/noise dan ${em.dropped_duplicate || 0} duplikat.`;
          }
        }
      }

      if (isSnapshotUsable) {
        state.lastUpdatedTs = _snapTs;
        try {
          if (typeof gfxcGetWib2hSlotKey === "function") {
            const _slotNow = gfxcGetWib2hSlotKey();
            state.slotKey = _slotNow;
            localStorage.setItem("gfxc_last_auto2h_slot", _slotNow);
          }
        } catch (_) {}
      }

      return {
        gotNews: state.rawMacroNews.length > 0 || state.rawGlobalNews.length > 0 || hasNemotronFamily,
        hasFullAi: isSnapshotUsable,
        isNemotronFamily: hasNemotronFamily,
        isWithinGrace,
        generatedAtTs: _snapTs,
      };
    } catch (_) {
      return { gotNews: false, hasFullAi: false };
    }
  }

  async function runScheduledAllNvidiaUpdate(force = false) {
    const _nowTs = Date.now();
    if (state.loading) {
      if (_nowTs - (state._loadingStartedAt || 0) < 90000) return;
      state.loading = false;
    }
    const _activePkg = getActiveNewsTier();
    if (!getActiveUserAccessToken() || _activePkg.locked) {
      await fetchLiveBloombergTickerQuotes();
      state.loading = false;
      renderCarouselContent();
      return;
    }
    const activeIntervalMs = getActiveUpdateIntervalMs();
    const _lastTs = Number(state.lastUpdatedTs || 0);
    const _curSlot = typeof gfxcGetWib2hSlotKey === "function" ? gfxcGetWib2hSlotKey() : "";
    const _savedSlot = (() => { try { return localStorage.getItem("gfxc_last_auto2h_slot") || ""; } catch (_) { return ""; } })();
    const _hasFreshTs = Boolean(_lastTs && _nowTs - _lastTs < activeIntervalMs);
    const _sameSlot = Boolean(_curSlot && _savedSlot && _curSlot === _savedSlot);
    const _liveCooldownUntil = (() => { try { return Number(localStorage.getItem("gfxc_auto2h_live_retry_after") || 0); } catch (_) { return 0; } })();

    if (!force && _hasFreshTs && (_sameSlot || !hasPendingSummaries())) {
      return;
    }

    const _preSnap = await tryLoadPythonAiSnapshot(activeIntervalMs);
    if (!force && _preSnap.hasFullAi) {
      if (!_preSnap.isWithinGrace || !_lastTs || _lastTs !== _preSnap.generatedAtTs) {
        await fetchLiveBloombergTickerQuotes();
        updateTickerTrackOnly();
        saveCache();
        renderCarouselContent();
        if (_preSnap.isNemotronFamily && typeof syncRealtimeNemotronSlides === "function") {
          setTimeout(syncRealtimeNemotronSlides, 0);
        }
      }
      state.loading = false;
      return;
    }

    if (!force && _liveCooldownUntil > _nowTs && (_lastTs || _preSnap.gotNews)) {
      return;
    }

    try { localStorage.setItem("gfxc_auto2h_live_retry_after", String(_nowTs + 15 * 60 * 1000)); } catch (_) {}
    state._loadingStartedAt = _nowTs;
    state.loading = true;
    renderCarouselContent();

    try {
      const snapStatus = _preSnap;
      if (!force && snapStatus.hasFullAi) {
        await fetchLiveBloombergTickerQuotes();
        updateTickerTrackOnly();
        state.loading = false;
        saveCache();
        renderCarouselContent();
        return;
      }

      const [pools, feeds] = await Promise.all([
        loadNvidiaOnlyPools(),
        snapStatus.gotNews
          ? fetchLiveBloombergTickerQuotes().then(() => ({
              macroItems: state.rawMacroNews,
              globalItems: state.rawGlobalNews,
            }))
          : fetchRealTimeGlobalFeeds(),
      ]);

      const macroDigest = feeds.macroItems
        .slice(0, 6)
        .map((m, i) => `${i + 1}. [${m.source}] ${m.title} — ${m.summary}`)
        .join("\n");

      const globalDigest = feeds.globalItems
        .slice(0, 6)
        .map((g, i) => `${i + 1}. [${g.source}] ${g.title} — ${g.summary}`)
        .join("\n");

      const allNewsDigest = `BERITA MAKRO & BANK SENTRAL:\n${macroDigest}\n\nBERITA VALAS, KRIPTO & GEOPOLITIK:\n${globalDigest}`;

      const tasks = [
        {
          idx: 0,
          domain: "macro",
          sys: "Anda adalah jurnalis dan analis makroekonomi GenZ Forex. Ringkas isi berita makro berikut dalam 3 kalimat Bahasa Indonesia yang jelas dan informatif untuk trader.",
          prompt: `Ringkas berita makro AS, arah suku bunga The Fed, DXY, dan Emas (XAU/USD) dari daftar berita berikut:\n\n${allNewsDigest}`,
          maxTokens: 2400,
        },
        {
          idx: 1,
          domain: "volatility",
          sys: "Anda adalah analis pasar Forex & Crypto GenZ Forex. Ringkas isi berita valas & kripto berikut dalam 3 kalimat Bahasa Indonesia yang jelas.",
          prompt: `Ringkas berita pergerakan Forex mayor (EUR/USD, GBP/USD, USD/JPY, USD/IDR) dan Crypto (BTC/ETH/SOL) dari daftar berikut:\n\n${allNewsDigest}`,
          maxTokens: 2200,
        },
        {
          idx: 2,
          domain: "geopolitics",
          sys: "Anda adalah analis geopolitik & komoditas GenZ Forex. Ringkas berita geopolitik, energi, dan safe-haven Emas dalam 3 kalimat Bahasa Indonesia.",
          prompt: `Ringkas berita geopolitik, harga minyak dunia, dan dampaknya terhadap Emas (XAU/USD) dari daftar berikut:\n\n${allNewsDigest}`,
          maxTokens: 2200,
        },
        {
          idx: 3,
          domain: "filter",
          sys: "Anda adalah editor berita utama GenZ Forex. Rangkum 3 poin/kalimat intisari berita paling penting yang terkonfirmasi di lintas media hari ini dalam Bahasa Indonesia (JANGAN menyebut kata Python atau jumlah berita).",
          prompt: `Rangkum intisari berita paling krusial lintas 12 sumber berita berikut:\n\n${allNewsDigest}`,
          maxTokens: 2200,
        },
      ];

      const slideResults = await Promise.all(
        tasks.map((t) => runNvidiaDomainTask(t.domain, pools, t.sys, t.prompt, t.maxTokens))
      );

      slideResults.forEach((res, i) => {
        const domain = tasks[i].domain;
        if (res.ok && isValidText(res.text, 55)) {
          state.aiSlides[i].aboutNews = res.text;
          state.aiSlides[i].engineUsed = res.engine;
          state.aiSlides[i].keyStatus = `Ringkasan AI Aktif • 12 Sumber Berita`;
        } else {
          state.aiSlides[i].aboutNews = buildSmartOfflineFallback(feeds, domain);
          state.aiSlides[i].engineUsed = "NVIDIA Ringkasan";
          state.aiSlides[i].keyStatus = `12 Sumber Berita Terhubung`;
        }
      });

      const translateItemsToIndo = async (itemsList) => {
        if (!itemsList.length) return itemsList;
        const rawJson = JSON.stringify(
          itemsList.slice(0, 4).map((x) => ({ title: x.title, summary: x.summary }))
        );
        const trPrompt = `Terjemahkan dan ringkas judul serta isi berita finansial berikut ke Bahasa Indonesia yang natural dan jelas (pertahankan istilah pasar seperti The Fed, FOMC, DXY, XAU/USD). Balas HANYA JSON array [{"title":"...","summary":"..."}]:\n${rawJson}`;

        const trRes = await runNvidiaDomainTask(
          "filter",
          pools,
          "Terjemahkan JSON berita finansial ke Bahasa Indonesia yang jelas. Balas HANYA JSON array valid.",
          trPrompt,
          1100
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
      state.aiSlides[3].items = [...indoMacro.slice(2, 4), ...indoGlobal.slice(0, 2)].slice(0, 4);

      const fourReports = state.aiSlides
        .map((s, idx) => `Ringkasan ${idx + 1} (${s.aiName}): ${s.aboutNews}`)
        .join("\n\n");

      const masterPrompt = `Anda adalah NVIDIA Llama-3.3-Nemotron-Super-49B untuk GenZ Forex.
Tugas Anda adalah MERINGKAS BERITA UTAMA dari 12 sumber berikut dan MENJELASKAN dampaknya terhadap Dolar AS (USD/DXY) dan Emas (XAU/USD) dalam Bahasa Indonesia yang jelas dan mendalam (JANGAN membuat jadwal kalender atau menulis kata Python/detik proses).

Ringkasan 4 Cabang:
${fourReports}

Daftar Berita Aktual:
${allNewsDigest}

Balas HANYA JSON valid persis seperti struktur ini:
{
  "usdDirection": "BULLISH atau BEARISH atau NEUTRAL",
  "usdVerdict": "GOOD FOR USD (Menguat) atau BAD FOR USD (Melemah) atau NETRAL / MIXED",
  "usdReason": "Penjelasan 1-2 kalimat kenapa berita hari ini Good/Bad for USD",
  "goldDirection": "BULLISH atau BEARISH atau NEUTRAL",
  "goldVerdict": "GOOD FOR GOLD (Naik) atau BAD FOR GOLD (Turun) atau NETRAL / MIXED",
  "goldReason": "Penjelasan 1-2 kalimat kenapa berita hari ini Good/Bad for Gold",
  "majorEvents": [
    {
      "event": "Judul berita utama dalam Bahasa Indonesia yang jelas",
      "usdImpact": "GOOD FOR USD atau BAD FOR USD atau NETRAL",
      "goldImpact": "GOOD FOR GOLD atau BAD FOR GOLD atau NETRAL",
      "note": "Ringkasan isi berita tersebut dan penjelasan 2 kalimat kenapa berdampak terhadap USD dan Emas"
    }
  ],
  "correlationMap": "Penjelasan 2-3 kalimat hubungan antar-berita makro, geopolitik, harga minyak, DXY, dan XAU/USD.",
  "unifiedSummary": "Ringkasan berita & penjelasan lengkap dalam 4 poin (• Inti Berita Makro, • Berita Geopolitik & Komoditas, • Pengaruh ke USD, Emas & Forex, • Kesimpulan Praktis Trader)."
}`;

      const masterRes = await runNvidiaDomainTask(
        "synthesizer",
        pools,
        "Anda adalah NVIDIA Llama-3.3-Nemotron-Super-49B untuk GenZ Forex. Balas HANYA objek JSON valid tanpa teks tambahan.",
        masterPrompt,
        2400
      );

      const guaranteedMaster = buildDeterministicMaster({ macroItems: indoMacro, globalItems: indoGlobal });
      const parsedMaster = masterRes.ok ? parseJsonSafely(masterRes.text) : null;

      if (parsedMaster && typeof parsedMaster === "object") {
        if (isValidText(parsedMaster.usdDirection)) guaranteedMaster.usdDirection = String(parsedMaster.usdDirection).toUpperCase();
        if (isValidText(parsedMaster.usdVerdict)) guaranteedMaster.usdVerdict = parsedMaster.usdVerdict;
        if (isValidText(parsedMaster.usdReason)) guaranteedMaster.usdReason = parsedMaster.usdReason;
        if (isValidText(parsedMaster.goldDirection)) guaranteedMaster.goldDirection = String(parsedMaster.goldDirection).toUpperCase();
        if (isValidText(parsedMaster.goldVerdict)) guaranteedMaster.goldVerdict = parsedMaster.goldVerdict;
        if (isValidText(parsedMaster.goldReason)) guaranteedMaster.goldReason = parsedMaster.goldReason;

        if (Array.isArray(parsedMaster.majorEvents) && parsedMaster.majorEvents.length) {
          const validEvents = parsedMaster.majorEvents
            .filter((ev) => ev && isValidText(ev.event))
            .slice(0, 4)
            .map((ev) => ({
              event: ev.event,
              usdImpact: isValidText(ev.usdImpact) ? ev.usdImpact : guaranteedMaster.majorEvents[0]?.usdImpact || "NETRAL",
              goldImpact: isValidText(ev.goldImpact) ? ev.goldImpact : guaranteedMaster.majorEvents[0]?.goldImpact || "NETRAL",
              note: isValidText(ev.note) ? ev.note : explainSingleNewsFallback({ title: ev.event, summary: "", source: "12 Feed" }),
            }));
          if (validEvents.length) guaranteedMaster.majorEvents = validEvents;
        }

        if (isValidText(parsedMaster.correlationMap)) {
          guaranteedMaster.correlationMap = parsedMaster.correlationMap;
        }
        if (isValidText(parsedMaster.unifiedSummary)) {
          guaranteedMaster.unifiedSummary = parsedMaster.unifiedSummary;
        }
      }

      const nowTs = Date.now();
      const jam = new Date(nowTs).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
      const schedTag = getScheduleShortLabel(nowTs);
      const modelTag = masterRes.rawModel || "llama-3.3-nemotron-super-49b-v1.5";

      Object.assign(state.masterSlide, guaranteedMaster);
      state.masterSlide.activeSynthesizerModel = modelTag;
      state.masterSlide.status = `Update ${jam} WIB • ${schedTag} (${modelTag})`;
      state.lastUpdatedTs = nowTs;
    } finally {
      state.loading = false;
      saveCache();
      renderCarouselContent();
    }
  }

  function getDirClass(dir, verdict) {
    const classify = (raw) => {
      const s = String(raw || "").trim();
      if (!s) return "";
      const hasGood = /\b(GOOD\s+FOR|MENGUAT|BULLISH)\b/i.test(s);
      const hasBad = /\b(BAD\s+FOR|MELEMAH|BEARISH|TURUN)\b/i.test(s);
      if (hasGood && !hasBad) return "gfxc-dir-good";
      if (hasBad && !hasGood) return "gfxc-dir-bad";
      if (/\b(NETRAL|NEUTRAL|MIXED|SIDEWAYS|MENYUSUN)\b/i.test(s)) return "gfxc-dir-neutral";
      if (/\bGOOD\b/i.test(s) && !/\bBAD\b/i.test(s)) return "gfxc-dir-good";
      if (/\bBAD\b/i.test(s) && !/\bGOOD\b/i.test(s)) return "gfxc-dir-bad";
      return "";
    };
    return classify(verdict) || classify(dir) || "gfxc-dir-neutral";
  }

  function getPillClass(txt) {
    if (/\bGOOD\b/i.test(txt || "")) return "gfxc-pill-good";
    if (/\bBAD\b/i.test(txt || "")) return "gfxc-pill-bad";
    return "";
  }

  function renderCarouselContent() {
    const root = document.getElementById(CAROUSEL_ID);
    if (!root) return;
  if (!getActiveUserAccessToken()) {
    updateTickerTrackOnly();
    const _swRoot = document.getElementById("gfxc-news-swiper-root") || document.getElementById("view-news");
    if (_swRoot) {
      _swRoot.querySelectorAll("[data-gfxc-realtime-list='1'], [data-gfxc-realtime-consensus='1']").forEach((el) => el.remove());
    }
    root.innerHTML = `
      <section class="gfxc-news-slide" style="padding:20px 14px;text-align:center;border:1px solid rgba(148,163,184,0.28);background:rgba(15,23,42,0.92);">
        <div style="font-size:26px;line-height:1;margin-bottom:8px;">🔒</div>
        <div style="font-size:14px;font-weight:800;color:#f8fafc;margin-bottom:6px;">Login Diperlukan</div>
        <div style="font-size:12px;line-height:1.5;color:#cbd5e1;">Masuk ke akun Anda untuk mengakses berita pasar dan analisis AI.</div>
      </section>
    `;
    return;
  }
  const _gatePkg = getActiveNewsTier();
  if (_gatePkg.locked) {
    updateTickerTrackOnly();
    const lockedChipsHtml = ALL_12_FEED_LABELS.map((s) =>
      `<span class="gfxc-source-chip" style="opacity:0.42;">🔒 ${escapeHtml(s)}</span>`
    ).join("");
    const reasonText = _gatePkg.tier === "pemula"
      ? "Akun Anda aktif di <b>Paket Pemula</b>. Sesuai ketentuan paket, seluruh fitur <b>News, Kalender, Kalkulator, AI Scanner &amp; SNR/SND terkunci</b>."
      : "Akun Anda <b>belum berlangganan</b> paket aktif. Silakan aktifkan <b>Paket Pro</b> atau <b>Paket Eksklusif</b> untuk membuka akses News &amp; Keluarga NVIDIA Nemotron.";
    root.innerHTML = `
      <section class="gfxc-news-slide" style="padding:16px 14px;border:1px solid rgba(244,63,94,0.42);background:linear-gradient(180deg,rgba(15,23,42,0.97),rgba(9,13,22,0.99));">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 11px;margin-bottom:12px;border-radius:10px;background:rgba(244,63,94,0.15);border:1px solid rgba(244,63,94,0.45);color:#fda4af;font-size:11px;font-weight:800;">
          <span>🔒 ${escapeHtml(_gatePkg.label)}</span>
          <span>0 / 12 SUMBER</span>
        </div>
        <div style="text-align:center;padding:12px 6px 14px;">
          <div style="font-size:30px;line-height:1;margin-bottom:8px;">🔒</div>
          <div style="font-size:15px;font-weight:800;color:#f8fafc;margin-bottom:6px;">Akses News &amp; NVIDIA Nemotron Terkunci</div>
          <div style="font-size:12px;line-height:1.55;color:#cbd5e1;margin-bottom:14px;">${reasonText}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">
            <button type="button" onclick="window.openPaketCheckout ? window.openPaketCheckout('pro') : document.querySelector('[data-tab=paket]')?.click()" style="padding:10px 10px;border-radius:10px;border:none;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-weight:800;font-size:11.5px;cursor:pointer;">Buka Paket Pro<br><span style="font-size:10px;font-weight:600;opacity:0.92;">6 Sumber • Nemotron Stabil</span></button>
            <button type="button" onclick="window.openPaketCheckout ? window.openPaketCheckout('eksklusif') : document.querySelector('[data-tab=paket]')?.click()" style="padding:10px 10px;border-radius:10px;border:none;background:linear-gradient(135deg,#f59e0b,#d97706);color:#0f172a;font-weight:800;font-size:11.5px;cursor:pointer;">Ambil Eksklusif<br><span style="font-size:10px;font-weight:700;opacity:0.92;">12 Sumber • Ultra 550B</span></button>
          </div>
        </div>
        <div style="font-size:10.5px;font-weight:700;color:#94a3b8;margin-bottom:6px;text-transform:uppercase;letter-spacing:0.4px;">12 Sumber Berita Terkunci:</div>
        <div class="gfxc-source-strip">${lockedChipsHtml}</div>
      </section>
    `;
    return;
  }

    updateTickerTrackOnly();

    const schedLabel = getScheduleShortLabel();
    const jamStr = state.lastUpdatedTs
      ? new Date(state.lastUpdatedTs).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB"
      : schedLabel;

    const activePkg = getActiveNewsTier();
  const activeSet = new Set(state.feedSourcesActive.map((x) => x.toLowerCase()));
  const badgeColor = activePkg.tier === "developer"
    ? "rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.42);color:#6ee7b7"
    : activePkg.tier === "eksklusif"
    ? "rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.42);color:#fcd34d"
    : activePkg.tier === "pro"
    ? "rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.42);color:#7dd3fc"
    : "rgba(244,63,94,0.14);border:1px solid rgba(244,63,94,0.42);color:#fda4af";

  const tierBannerHtml = `<div style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 11px;margin-bottom:8px;border-radius:10px;background:${badgeColor};font-size:11px;font-weight:800;">
    <span>${escapeHtml(activePkg.label)}</span>
    ${activePkg.tier === "pemula"
      ? `<button type="button" onclick="window.openPaketCheckout ? window.openPaketCheckout('pro') : document.querySelector('[data-tab=paket]')?.click()" style="padding:4px 10px;border-radius:7px;border:none;background:#10b981;color:#052e16;font-weight:800;font-size:10.5px;cursor:pointer;">Buka Pro / Eksklusif</button>`
      : `<span>${activePkg.unlimited ? "UNLIMITED • 12 SUMBER" : activePkg.maxSources + " SUMBER AKTIF"}</span>`}
  </div>`;

  const sourcesHtml = tierBannerHtml + ALL_12_FEED_LABELS.map((s) => {
    const allowed = isSourceAllowedForTier(s, activePkg);
    const isLive = allowed && activeSet.has(s.toLowerCase());
    return `<span class="gfxc-source-chip ${isLive ? "gfxc-source-chip-live" : ""}" style="${allowed ? "" : "opacity:0.45;"}">${allowed ? "" : "🔒 "}${escapeHtml(s)}</span>`;
  }).join("");

    const renderNewsCards = (list) => {
    const pkgLimit = getActiveNewsTier();
    const filteredBySource = (list || []).filter((it) => isSourceAllowedForTier(it.source, pkgLimit));
    if (pkgLimit.tier === "pro" && !filteredBySource.length && (list || []).length > 0) {
      return `<div style="padding:12px;border-radius:12px;background:rgba(15,23,42,0.75);border:1px dashed rgba(56,189,248,0.35);font-size:11px;color:#cbd5e1;text-align:center;">Sumber pada slide ini khusus <b>Paket Eksklusif</b> (12 sumber penuh).</div>`;
    }
    const sourcePool = filteredBySource.length ? filteredBySource : (list || []);
    const cardsHtml = sourcePool.slice(0, pkgLimit.maxArticles)
      .map(
          (item) => `
          <div class="gfxc-news-item-card">
            <div class="gfxc-news-meta">
              <span class="gfxc-impact-badge">${escapeHtml(item.impact || "BERITA PASAR")}</span>
              <span class="gfxc-curr-tag">${escapeHtml(item.source || "LIVE")} • ${escapeHtml(item.currency || "")}</span>
            </div>
            <div class="gfxc-news-item-title">${escapeHtml(item.title)}</div>
            <div class="gfxc-news-item-desc">${escapeHtml(item.summary)}</div>
          </div>
        `
        )
      .join("");
    if (pkgLimit.tier === "pemula") {
      return cardsHtml + `<div style="margin-top:10px;padding:12px;border-radius:12px;background:rgba(15,23,42,0.9);border:1px dashed rgba(56,189,248,0.45);text-align:center;">
        <div style="font-size:12px;font-weight:800;color:#f8fafc;margin-bottom:4px;">🔒 10 Sumber Berita & Keluarga NVIDIA Nemotron Terkunci</div>
        <div style="font-size:11px;color:#94a3b8;margin-bottom:8px;">Akun Anda saat ini memakai <b>Paket Pemula</b>. Aktifkan <b>Paket Pro</b> (6 Sumber + Nemotron Stabil) atau <b>Eksklusif</b> (12 Sumber Real-Time + Ultra 550B).</div>
        <button type="button" onclick="window.openPaketCheckout ? window.openPaketCheckout('pro') : document.querySelector('[data-tab=paket]')?.click()" style="padding:7px 14px;border-radius:9px;border:none;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-weight:800;font-size:11.5px;cursor:pointer;">Upgrade Paket Sekarang</button>
      </div>`;
    }
    return cardsHtml;
  };

    const fourAiSlidesHtml = state.aiSlides
      .map((slide, idx) => {
        const fallbackList = idx === 0 ? state.rawMacroNews.slice(0, 6) : idx === 1 ? state.rawGlobalNews.slice(0, 5) : [];
        const cardsList = slide.items && slide.items.length ? slide.items : fallbackList;

        return `
          <section class="gfxc-news-slide">
            <div class="gfxc-slide-head">
              <div>
                <div class="gfxc-slide-title">${escapeHtml(slide.aiName)}</div>
                <div class="gfxc-slide-sub">${escapeHtml(schedLabel)} (${escapeHtml(jamStr)}) • 12 Sumber • Geser →</div>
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

    const masterBadgeLabel = state.loading ? "MERANGKUM..." : schedLabel.toUpperCase();

    const masterSlideHtml = `
      <section class="gfxc-news-slide">
        <div class="gfxc-slide-head">
          <div>
            <div class="gfxc-slide-title">Ringkasan Berita &amp; All-NVIDIA</div>
            <div class="gfxc-slide-sub">${escapeHtml(state.masterSlide.status)}</div>
          </div>
          <span class="gfxc-ai-filter-pill">${escapeHtml(masterBadgeLabel)}</span>
        </div>

        <div class="gfxc-direction-grid">
          <div class="gfxc-dir-card ${getDirClass(state.masterSlide.usdDirection, state.masterSlide.usdVerdict)}">
            <div class="gfxc-dir-asset">ARAH DOLAR AS (USD / DXY)</div>
            <div class="gfxc-dir-verdict">${escapeHtml(state.masterSlide.usdVerdict)}</div>
            <div class="gfxc-dir-reason">${formatRichText(state.masterSlide.usdReason)}</div>
          </div>
          <div class="gfxc-dir-card ${getDirClass(state.masterSlide.goldDirection, state.masterSlide.goldVerdict)}">
            <div class="gfxc-dir-asset">ARAH EMAS (XAU/USD)</div>
            <div class="gfxc-dir-verdict">${escapeHtml(state.masterSlide.goldVerdict)}</div>
            <div class="gfxc-dir-reason">${formatRichText(state.masterSlide.goldReason)}</div>
          </div>
        </div>

        <div class="gfxc-major-events-box">
          <div style="font-size:10px;font-weight:800;letter-spacing:0.3px;color:#fcd34d;">
            RINGKASAN BERITA UTAMA 12 SUMBER &amp; PENJELASAN DAMPAKNYA
          </div>
          ${majorEventsHtml}
        </div>

        <div id="gfxc-nvidia-final-summary" class="gfxc-nvidia-master-slot">
          <div class="gfxc-nvidia-header">
            <span class="gfxc-nvidia-badge">ALL-NVIDIA NEMOTRON • RANGKUMAN BERITA 12 SUMBER</span>
            <span style="font-size:9.5px;opacity:0.86;">Ultra 550B + Lightning + Super 120B + Super 49B</span>
          </div>

          <div class="gfxc-sub-section-title">Hubungan Lintas Berita (Llama-3.3-Nemotron-Super-49B)</div>
          <div class="gfxc-nvidia-final-text">${formatRichText(state.masterSlide.correlationMap)}</div>

          <div class="gfxc-sub-section-title">Ringkasan Berita &amp; Penjelasan Lengkap</div>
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
        const activeIntervalMs = getActiveUpdateIntervalMs();
        if (
          hasPendingSummaries() ||
          !state.lastUpdatedTs ||
          Date.now() - state.lastUpdatedTs >= activeIntervalMs
        ) {
          runScheduledAllNvidiaUpdate(false);
        }
      }
    } finally {
      isMounting = false;
    }
  }

  function setupDynamicScheduleWatcher() {
    let wasTwoHourMode = isTwoHourRuleActive();

    const checkScheduleTick = () => {
      const now = Date.now();
      const nowTwoHourMode = isTwoHourRuleActive(now);

      if (nowTwoHourMode && !wasTwoHourMode) {
        wasTwoHourMode = true;
        if (state.masterSlide.status) {
          state.masterSlide.status = state.masterSlide.status.replace(/Auto 2 Jam/gi, "Auto 2 Jam");
        }
        renderCarouselContent();
      }

      const activeIntervalMs = getActiveUpdateIntervalMs(now);
      if (state.loading && now - (state._loadingStartedAt || 0) >= 90000) {
        state.loading = false;
        try { renderCarouselContent(); } catch (_) {}
      }
      const _curSlot = typeof gfxcGetWib2hSlotKey === "function" ? gfxcGetWib2hSlotKey() : "";
      const _savedSlot = (() => { try { return localStorage.getItem("gfxc_last_auto2h_slot") || ""; } catch (_) { return ""; } })();
      const _dueByTime = !state.lastUpdatedTs || now - Number(state.lastUpdatedTs) >= activeIntervalMs;
      const _dueBySlot = Boolean(_curSlot && _savedSlot && _curSlot !== _savedSlot);
      if (!state.loading && (_dueByTime || _dueBySlot)) {
        runScheduledAllNvidiaUpdate(false);
      }
    };

    setInterval(() => { if (!document.hidden) checkScheduleTick(); }, 30 * 1000);

    const msUntilMondayMidnight = TWO_HOUR_RULE_START_TS - Date.now();
    if (msUntilMondayMidnight > 0 && msUntilMondayMidnight <= 24 * 60 * 60 * 1000) {
      setTimeout(checkScheduleTick, msUntilMondayMidnight + 250);
    }
  }

  function init() {
    injectStyles();
    restoreCache();
    mountNewsCarouselSafely();
    fetchLiveBloombergTickerQuotes();
    setupDynamicScheduleWatcher();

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

    setInterval(() => { if (!document.hidden) fetchLiveBloombergTickerQuotes(); }, 3000);
  }

  window.addEventListener("gf:package-changed", function () {
    try { renderCarouselContent(); } catch (err) { console.warn("[NewsCarousel] render:", err); }
    try { runScheduledAllNvidiaUpdate(false); } catch (err) { console.warn("[NewsCarousel] update:", err); }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  /* Keep News.js v112 as primary owner of #view-news */
  if (window.GenZNewsModule && window.GenZNewsModule.ready) { window.GenZNewsCarousel = window.GenZNewsModule; }

  /* GFXC_REALTIME_4REPO_NEMOTRON_BRIDGE_V1 (merged-scope) */
  const SLIDE_KEYS = [
    "nemotron_1_ultra",
    "nemotron_2_lightning",
    "nemotron_3_super",
    "nemotron_4_bolt_nano"
  ];

  function badgeColor(tag) {
    const t = String(tag || "").toUpperCase();
    if (t.includes("GOOD")) return "background:rgba(8,153,129,0.22);color:#34d399;border:1px solid rgba(52,211,153,0.45);";
    if (t.includes("BAD")) return "background:rgba(242,54,69,0.22);color:#fb7185;border:1px solid rgba(251,113,133,0.45);";
    return "background:rgba(148,163,184,0.18);color:#cbd5e1;border:1px solid rgba(148,163,184,0.35);";
  }

  function purgeOldSlotCaches(currentSlot) {
    try {
      const legacyKeys = [
        "gfxc_news_all_nvidia_cache_v21",
        "gfxc_news_all_nvidia_cache_v22",
        "gfxc_news_all_nvidia_cache_v23",
        "gfxc_news_all_nvidia_cache_v24",
        "gfxc_news_all_nvidia_cache_v25"
      ];
      legacyKeys.forEach((k) => {
        try { localStorage.removeItem(k); } catch (_) {}
      });
      const rawActive = localStorage.getItem(CACHE_KEY);
      if (rawActive) {
        const parsedActive = JSON.parse(rawActive);
        if (parsedActive && parsedActive.slotKey && parsedActive.slotKey !== currentSlot) {
          localStorage.removeItem(CACHE_KEY);
        }
      }
    } catch (_) {}
  }

  async function syncRealtimeNemotronSlides() {
    const root = document.getElementById("gfxc-news-swiper-root") || document.getElementById("view-news");
    if (!root) return;
    const slot = typeof gfxcGetWib2hSlotKey === "function" ? gfxcGetWib2hSlotKey() : String(Math.floor((Date.now() + 7 * 3600000) / 7200000));
    purgeOldSlotCaches(slot);

    if (!getActiveUserAccessToken() || getActiveNewsTier().locked) {
      root.querySelectorAll("[data-gfxc-realtime-list='1'], [data-gfxc-realtime-consensus='1']").forEach((el) => el.remove());
      root.querySelectorAll(".gfxc-news-slide, .swiper-slide, [data-nemotron-slide]").forEach((slideEl) => {
        Array.from(slideEl.children).forEach((ch) => {
          const txt = (ch.textContent || "").toLowerCase();
          if (txt.includes("swiss national bank") || txt.includes("0.8890 francs") || txt.includes("uk inflation") || txt.includes("menarik berita pasar valas") || txt.includes("menarik berita makro as")) {
            ch.style.display = "none";
          }
        });
      });
      // Jangan hapus CACHE_KEY & gfxc_last_auto2h_slot agar auth async tidak mereset siklus
      return;
    }

    let payload = null;
    try {
      const res = await fetchWithTimeout(`./data/nemotron_family.json?slot=${encodeURIComponent(slot)}&t=${Math.floor(Date.now() / 300000)}`, { cache: "no-store" }, 6000);
      if (res.ok) payload = await res.json();
    } catch (_) {}

    if (!payload || !payload.slides) return;
    const snapTs = gfxcParseWibTimestamp(
      payload.generatedAtTs ||
      payload.updated_at_wib ||
      (payload.consensus && payload.consensus.updated_at_wib) ||
      ""
    );
    const snapSig = `${snapTs || payload.slot_label || slot}|${(payload.consensus && payload.consensus.updated_at_wib) || ""}`;

    const slideNodes = Array.from(root.querySelectorAll(".gfxc-news-slide, .swiper-slide, [data-nemotron-slide]"));
    if (!slideNodes.length) return;

    // Isi Slide #1 - #4 masing-masing dengan berita khusus repo-nya (anti duplikasi)
    SLIDE_KEYS.forEach((key, idx) => {
      const slideEl = slideNodes[idx];
      const bucket = payload.slides[key];
      if (!slideEl || !bucket || !Array.isArray(bucket.items) || !bucket.items.length) return;
      if (slideEl.querySelector(".gfxc-news-list") && state.aiSlides[idx] && Array.isArray(state.aiSlides[idx].items) && state.aiSlides[idx].items.length) return;

      let host = slideEl.querySelector("[data-gfxc-realtime-list='1']");
      if (!host) {
        // Sembunyikan kartu fallback statis lama di dalam slide ini
        Array.from(slideEl.children).forEach((ch) => {
          const txt = (ch.textContent || "").toLowerCase();
          if (txt.includes("swiss national bank") || txt.includes("0.8890 francs") || txt.includes("uk inflation") || txt.includes("menarik berita pasar valas") || txt.includes("menarik berita makro as")) {
            ch.style.display = "none";
          }
        });
        host = document.createElement("div");
        host.setAttribute("data-gfxc-realtime-list", "1");
        host.style.cssText = "display:flex;flex-direction:column;gap:10px;margin-top:10px;";
        slideEl.appendChild(host);
      }

      if (host.getAttribute("data-gfxc-snap-sig") === snapSig && host.children.length === bucket.items.length) return;
      host.setAttribute("data-gfxc-snap-sig", snapSig);
      host.innerHTML = bucket.items.map((item) => `
        <article style="padding:12px 14px;border-radius:14px;background:rgba(15,23,42,0.84);border:1px solid rgba(56,189,248,0.22);">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
            <span style="font-size:10px;font-weight:800;letter-spacing:0.4px;color:#38bdf8;text-transform:uppercase;">${escapeHtml(item.pillar || bucket.subtitle)}</span>
            <span style="font-size:10px;color:#94a3b8;">${escapeHtml(item.published_wib || payload.slot_label)}</span>
          </div>
          <h4 style="margin:0 0 6px 0;font-size:13.5px;font-weight:700;line-height:1.38;color:#f8fafc;">${escapeHtml(item.title)}</h4>
          <p style="margin:0 0 8px 0;font-size:12px;line-height:1.48;color:#cbd5e1;">${escapeHtml(item.summary)}</p>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
            <span style="font-size:10px;color:#94a3b8;">Sumber: ${escapeHtml(item.source)}</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <span style="font-size:10px;font-weight:800;padding:2px 8px;border-radius:999px;${badgeColor(item.usd_impact)}">${escapeHtml(item.usd_impact)}</span>
              <span style="font-size:10px;font-weight:800;padding:2px 8px;border-radius:999px;${badgeColor(item.gold_impact)}">${escapeHtml(item.gold_impact)}</span>
            </div>
          </div>
        </article>
      `).join("");
    });

    // Isi Slide #5 (All-NVIDIA) dengan Arah Emas & Arah USD Real-Time Hari Ini
    let consensusSlide = slideNodes[4] || slideNodes[slideNodes.length - 1];
    const cons = payload.consensus || payload.slides.nemotron_5_consensus;
    if (cons && cons.gold && cons.usd && state.masterSlide) {
      const _masterPending = /MENYUSUN/i.test(`${state.masterSlide.usdVerdict || ""} ${state.masterSlide.goldVerdict || ""} ${state.masterSlide.usdReason || ""} ${state.masterSlide.goldReason || ""}`);
      if (_masterPending || (snapTs > 0 && Number(state.lastUpdatedTs || 0) !== snapTs)) {
        if (gfxcApplyConsensusToMaster(payload)) {
          if (snapTs > 0) state.lastUpdatedTs = snapTs;
          try { if (typeof saveCache === "function") saveCache(); } catch (_) {}
          try {
            if (typeof renderCarouselContent === "function") {
              renderCarouselContent();
              const freshSlides = Array.from(root.querySelectorAll(".gfxc-news-slide, .swiper-slide, [data-nemotron-slide]"));
              if (freshSlides.length) consensusSlide = freshSlides[4] || freshSlides[freshSlides.length - 1];
            }
          } catch (_) {}
        }
      }
    }
    if (consensusSlide && cons && cons.gold && cons.usd) {
      let cHost = consensusSlide.querySelector("[data-gfxc-realtime-consensus='1']");
      if (!cHost) {
        cHost = document.createElement("div");
        cHost.setAttribute("data-gfxc-realtime-consensus", "1");
        cHost.style.cssText = "display:flex;flex-direction:column;gap:10px;margin-top:10px;";
        consensusSlide.appendChild(cHost);
      }
      if (cHost.getAttribute("data-gfxc-snap-sig") !== snapSig || !cHost.children.length) {
        cHost.setAttribute("data-gfxc-snap-sig", snapSig);
        cHost.innerHTML = `
          <div style="padding:13px 14px;border-radius:14px;background:rgba(15,23,42,0.9);border:1px solid rgba(250,204,21,0.35);">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
              <strong style="font-size:12px;letter-spacing:0.5px;color:#facc15;">ARAH EMAS (XAU/USD) • REAL-TIME HARI INI</strong>
              <span style="font-size:10px;font-weight:800;padding:3px 9px;border-radius:999px;${badgeColor(cons.gold.verdict)}">${escapeHtml(cons.gold.verdict)}</span>
            </div>
            <div style="font-size:11px;font-weight:700;color:#e2e8f0;margin-bottom:4px;">Bias: ${escapeHtml(cons.gold.bias)} • Slot ${escapeHtml(cons.slot_label || payload.slot_label || "")}${cons.updated_at_wib ? " • Update " + escapeHtml(cons.updated_at_wib) : ""}</div>
            <p style="margin:0;font-size:12px;line-height:1.5;color:#cbd5e1;">${escapeHtml(cons.gold.explanation)}</p>
          </div>
          <div style="padding:13px 14px;border-radius:14px;background:rgba(15,23,42,0.9);border:1px solid rgba(56,189,248,0.35);">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
              <strong style="font-size:12px;letter-spacing:0.5px;color:#38bdf8;">ARAH DOLAR AS (USD / DXY) • REAL-TIME HARI INI</strong>
              <span style="font-size:10px;font-weight:800;padding:3px 9px;border-radius:999px;${badgeColor(cons.usd.verdict)}">${escapeHtml(cons.usd.verdict)}</span>
            </div>
            <div style="font-size:11px;font-weight:700;color:#e2e8f0;margin-bottom:4px;">Bias: ${escapeHtml(cons.usd.bias)} • Slot ${escapeHtml(cons.slot_label || payload.slot_label || "")} • Update ${escapeHtml(cons.updated_at_wib || payload.updated_at_wib || "")}</div>
            <p style="margin:0;font-size:12px;line-height:1.5;color:#cbd5e1;">${escapeHtml(cons.usd.explanation)}</p>
          </div>
        `;
      }
    }

    try {
      const existingRaw = localStorage.getItem(CACHE_KEY);
      const existing = existingRaw ? JSON.parse(existingRaw) : null;
      const effectiveTs = snapTs > 0 ? snapTs : (Number(state.lastUpdatedTs || 0) || Date.now());
      if (!existing || existing.slotKey !== slot || (snapTs > 0 && Number(existing.lastUpdatedTs || 0) !== snapTs)) {
        localStorage.setItem("gfxc_last_auto2h_slot", slot);
        state.slotKey = slot;
        state.lastUpdatedTs = effectiveTs;
        if (typeof saveCache === "function") {
          saveCache();
        }
      }
    } catch (_) {}
  }

  const startRealtimeBridge = () => {
    setTimeout(syncRealtimeNemotronSlides, 450);
    setInterval(() => { if (!document.hidden) syncRealtimeNemotronSlides(); }, 600000);
  };
  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", startRealtimeBridge);
  } else {
    startRealtimeBridge();
  }
  document.addEventListener("click", (e) => {
    if (e.target && e.target.closest("#nav-news, [data-view='news'], .liquid-tab")) {
      setTimeout(syncRealtimeNemotronSlides, 250);
    }
  }, true);
})();

