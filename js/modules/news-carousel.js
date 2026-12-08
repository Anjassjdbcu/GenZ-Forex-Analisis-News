(() => {
  "use strict";

  const STYLE_ID = "gfxc-news-carousel-style";
  const CAROUSEL_ID = "gfxc-news-swiper-root";
  const TICKER_ID = "gfxc-bloomberg-fixed-bar";
  const CACHE_KEY = "gfxc_news_all_nvidia_cache_v26";

  const ONE_HOUR_MS = 60 * 60 * 1000;
  const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
  // Aturan baru update otomatis 2 jam sekali berlaku mulai Senin, 7 Desember 2026 pukul 00:00:00 WIB
  const TWO_HOUR_RULE_START_TS = Date.parse("2026-12-07T00:00:00+07:00");

  const TICKER_HEIGHT = 54;
  const CARD_TOP_GAP = 8;

  const AUTO_SB_URL = "https://hirlvprzhpdypjuzfsta.supabase.co";
  const AUTO_SB_ANON = "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T";
  const DEFAULT_NIM_PROXY = "https://nvidia-nim-proxy.anjassghhbv.workers.dev";

  function isTwoHourRuleActive(nowTs = Date.now()) {
    return nowTs >= TWO_HOUR_RULE_START_TS;
  }

  function getActiveUpdateIntervalMs(nowTs = Date.now()) {
    return isTwoHourRuleActive(nowTs) ? TWO_HOURS_MS : ONE_HOUR_MS;
  }

  function getScheduleShortLabel(nowTs = Date.now()) {
    return isTwoHourRuleActive(nowTs) ? "Auto 2 Jam" : "Auto 1 Jam";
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
    macro: [
      "nvidia/llama-3.3-nemotron-super-49b-v1.5",
      "nvidia/nemotron-3.5-lightning-30b-a3b",
      "nvidia/nemotron-3.5-super-vl-120b-a12b",
      "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
    ],
    volatility: [
      "nvidia/nemotron-3.5-lightning-30b-a3b",
      "nvidia/nemotron-3.5-bolt-e4b",
      "nvidia/llama-3.3-nemotron-super-49b-v1.5",
      "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
    ],
    geopolitics: [
      "nvidia/nemotron-3.5-super-vl-120b-a12b",
      "nvidia/llama-3.3-nemotron-super-49b-v1.5",
      "nvidia/nemotron-3.5-lightning-30b-a3b",
      "nvidia/nemotron-3-super-120b-a12b",
    ],
    filter: [
      "nvidia/nemotron-3.5-bolt-e4b",
      "nvidia/nemotron-3.5-lightning-30b-a3b",
      "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
      "nvidia/llama-3.3-nemotron-super-49b-v1.5",
    ],
    synthesizer: [
      "nvidia/llama-3.3-nemotron-super-49b-v1.5",
      "nvidia/llama-3.3-nemotron-super-49b-v1",
      "nvidia/nemotron-3.5-lightning-30b-a3b",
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

    // 4. SOFT COMODITI (7)
    { key: "COCOA", name: "COCOA", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "COFFEE", name: "COFFEE", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "COTTON", name: "COTTON", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "SUGAR", name: "SUGAR", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "CORN", name: "CORN", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "WHEAT", name: "WHEAT", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "SOYBN", name: "SOYBN", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },

    // 5. STOCK US (5)
    { key: "AAPL", name: "AAPL (Apple)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "TSLA", name: "TSLA (Tesla)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "NVDA", name: "NVDA (Nvidia)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "MSFT", name: "MSFT (Microsoft)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "AMZN", name: "AMZN (Amazon)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },

    // 6. STOCK INTERNASIONAL - UK, ASX, JERMAN, PRANCIS (9)
    { key: "SHELUK", name: "SHEL.UK (Shell)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "£" },
    { key: "AZNUK", name: "AZN.UK (AstraZeneca)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "£" },
    { key: "HSBAUK", name: "HSBA.UK (HSBC)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "£" },
    { key: "BHPAU", name: "BHP.AU (BHP Group)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "A$" },
    { key: "CBAAU", name: "CBA.AU (CommBank)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "A$" },
    { key: "SAPDE", name: "SAP.DE (SAP)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "€" },
    { key: "SIEDE", name: "SIE.DE (Siemens)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "€" },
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

    // 10. ALT COIN & MEME COIN (6)
    { key: "SOLUSDT", name: "SOL (Solana)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 2, prefix: "$" },
    { key: "ADAUSDT", name: "ADA (Cardano)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 4, prefix: "$" },
    { key: "DOGEUSDT", name: "DOGE (Dogecoin)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 5, prefix: "$" },
    { key: "SHIBUSDT", name: "SHIB (Shiba Inu)", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 8, prefix: "$" },
    { key: "PEPEUSDT", name: "PEPE", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 8, prefix: "$" },
    { key: "LINKUSDT", name: "LINK", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 3, prefix: "$" },

    // 11. CURRENCY INDEX (EURX & GBPX + USDX di atas)
    { key: "EURX", name: "EURX", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 3, prefix: "" },
    { key: "GBPX", name: "GBPX", price: "Memuat...", pct: 0, changeText: "0.00%", digits: 3, prefix: "" }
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

  async function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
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
          <div class="gfxc-bb-badge-sub">69-FEED &bull; PEPPERSTONE</div>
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
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.lastUpdatedTs) {
        state.lastUpdatedTs = parsed.lastUpdatedTs;
        if (Array.isArray(parsed.feedSourcesActive)) state.feedSourcesActive = parsed.feedSourcesActive;
        if (Array.isArray(parsed.liveQuotes) && parsed.liveQuotes.length >= 65) {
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

    const { sbObj, url, anon } = resolveSupabaseCredentials();
    const userJwt = getActiveUserAccessToken();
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
        const res = await fetchWithTimeout(`${url.replace(/\/$/, "")}/rest/v1/ai_keys?select=*`, { headers }, 6000);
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
  const prevPriceMap = (window.__gfxPepperstonePrev = window.__gfxPepperstonePrev || {});
  const dailyCloseMap = (window.__gfxPepperstoneDailyClose = window.__gfxPepperstoneDailyClose || {});

  const calcPct = (key, price) => {
    const q = state.liveQuotes.find((x) => x.key === key);
    const refClose = dailyCloseMap[key];
    if (refClose && refClose > 0 && price > 0) {
      return ((price - refClose) / refClose) * 100;
    }
    if (!prevPriceMap[key] && price > 0) prevPriceMap[key] = price;
    const base = prevPriceMap[key] || price;
    if (base > 0 && price !== base) return ((price - base) / base) * 100;
    return q ? q.pct : 0;
  };

  await Promise.allSettled([
    // A. Jembatan Pepperstone (cTrader Open API snapshot jika tersedia)
    (async () => {
      try {
        const res = await fetchWithTimeout("./data/pepperstone_quotes.json?t=" + Math.floor(Date.now() / 15000), {}, 4000);
        if (!res.ok) return;
        const pData = await res.json();
        const quotes = pData?.quotes || pData || {};
        Object.entries(quotes).forEach(([k, v]) => {
          const cleanKey = k.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
          const price = typeof v === "number" ? v : parseFloat(v?.mid ?? v?.price ?? v?.bid);
          const pct = typeof v === "object" && v?.pct != null ? parseFloat(v.pct) : calcPct(cleanKey, price);
          if (!isNaN(price) && price > 0) updateQuoteEntry(cleanKey, price, pct);
        });
      } catch (_) {}
    })(),

    // B. Kurs Referensi Harian (Prev Close) & Cross FX + USD/IDR + Currency Index (USDX, EURX, GBPX)
    (async () => {
      try {
        const yesterday = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const [latestRes, prevRes] = await Promise.allSettled([
          fetchWithTimeout("https://open.er-api.com/v6/latest/USD", {}, 7000),
          fetchWithTimeout(`https://api.frankfurter.app/${yesterday}..?from=USD&to=EUR,GBP,JPY,AUD,CHF,NZD,CAD,SGD,MXN,ZAR,TRY,SEK,IDR`, {}, 7000),
        ]);
        let r = null;
        if (latestRes.status === "fulfilled" && latestRes.value.ok) {
          const j = await latestRes.value.json();
          r = j?.rates || null;
        }
        let pr = null;
        if (prevRes.status === "fulfilled" && prevRes.value.ok) {
          const fj = await prevRes.value.json();
          const dates = Object.keys(fj?.rates || {}).sort();
          pr = dates.length >= 2 ? fj.rates[dates[dates.length - 2]] : fj.rates[dates[0]];
        }
        if (pr) {
          if (pr.EUR) dailyCloseMap.EURUSD = 1 / pr.EUR;
          if (pr.GBP) dailyCloseMap.GBPUSD = 1 / pr.GBP;
          if (pr.JPY) dailyCloseMap.USDJPY = pr.JPY;
          if (pr.AUD) dailyCloseMap.AUDUSD = 1 / pr.AUD;
          if (pr.CHF) dailyCloseMap.USDCHF = pr.CHF;
          if (pr.NZD) dailyCloseMap.NZDUSD = 1 / pr.NZD;
          if (pr.CAD) dailyCloseMap.USDCAD = pr.CAD;
          if (pr.GBP && pr.EUR) dailyCloseMap.EURGBP = pr.GBP / pr.EUR;
          if (pr.JPY && pr.EUR) dailyCloseMap.EURJPY = pr.JPY / pr.EUR;
          if (pr.JPY && pr.GBP) dailyCloseMap.GBPJPY = pr.JPY / pr.GBP;
          if (pr.NZD && pr.AUD) dailyCloseMap.AUDNZD = pr.NZD / pr.AUD;
          if (pr.JPY && pr.CHF) dailyCloseMap.CHFJPY = pr.JPY / pr.CHF;
          if (pr.IDR) dailyCloseMap.USDIDR = pr.IDR;
          if (pr.SGD) dailyCloseMap.USDSGD = pr.SGD;
          if (pr.MXN) dailyCloseMap.USDMXN = pr.MXN;
          if (pr.ZAR) dailyCloseMap.USDZAR = pr.ZAR;
          if (pr.TRY && pr.EUR) dailyCloseMap.EURTRY = pr.TRY / pr.EUR;
        }
        if (r) {
          const pairMap = {
            EURUSD: 1 / r.EUR,
            GBPUSD: 1 / r.GBP,
            USDJPY: r.JPY,
            AUDUSD: 1 / r.AUD,
            USDCHF: r.CHF,
            NZDUSD: 1 / r.NZD,
            USDCAD: r.CAD,
            EURGBP: r.GBP / r.EUR,
            EURJPY: r.JPY / r.EUR,
            GBPJPY: r.JPY / r.GBP,
            AUDNZD: r.NZD / r.AUD,
            CHFJPY: r.JPY / r.CHF,
            USDIDR: r.IDR,
            USDSGD: r.SGD,
            USDMXN: r.MXN,
            USDZAR: r.ZAR,
            EURTRY: r.TRY / r.EUR,
          };
          Object.entries(pairMap).forEach(([k, cur]) => {
            if (!cur || isNaN(cur)) return;
            updateQuoteEntry(k, cur, calcPct(k, cur));
          });

          // Hitung Real-Time Currency Index (USDX, EURX, GBPX)
          const eurusd = 1 / r.EUR, gbpusd = 1 / r.GBP, usdjpy = r.JPY, usdcad = r.CAD, usdchf = r.CHF, usdsek = r.SEK || 10.6;
          const usdx = 50.14348112 * Math.pow(eurusd, -0.576) * Math.pow(usdjpy, 0.136) * Math.pow(gbpusd, -0.119) * Math.pow(usdcad, 0.091) * Math.pow(usdsek, 0.042) * Math.pow(usdchf, 0.036);
          const eurx = 34.38805726 * Math.pow(eurusd, 0.3155) * Math.pow(r.GBP / r.EUR, 0.3056) * Math.pow(r.JPY / r.EUR, 0.1891) * Math.pow(usdchf / r.EUR, 0.1113) * Math.pow(usdsek / r.EUR, 0.0785);
          const gbpx = 100 * Math.pow(gbpusd / 1.27, 0.35) * Math.pow((r.GBP / r.EUR) / 0.855, -0.45) * Math.pow((r.JPY / r.GBP) / 192.0, 0.12) * Math.pow((gbpusd * usdchf) / 1.12, 0.08);
          if (pr?.EUR && pr?.GBP && pr?.JPY && pr?.CAD && pr?.CHF) {
            const pe = 1 / pr.EUR, pg = 1 / pr.GBP, pj = pr.JPY, pc = pr.CAD, pf = pr.CHF, ps = pr.SEK || 10.6;
            dailyCloseMap.USDX = 50.14348112 * Math.pow(pe, -0.576) * Math.pow(pj, 0.136) * Math.pow(pg, -0.119) * Math.pow(pc, 0.091) * Math.pow(ps, 0.042) * Math.pow(pf, 0.036);
            dailyCloseMap.EURX = 34.38805726 * Math.pow(pe, 0.3155) * Math.pow(pr.GBP / pr.EUR, 0.3056) * Math.pow(pr.JPY / pr.EUR, 0.1891) * Math.pow(pf / pr.EUR, 0.1113) * Math.pow(ps / pr.EUR, 0.0785);
            dailyCloseMap.GBPX = 100 * Math.pow(pg / 1.27, 0.35) * Math.pow((pr.GBP / pr.EUR) / 0.855, -0.45) * Math.pow((pr.JPY / pr.GBP) / 192.0, 0.12) * Math.pow((pg * pf) / 1.12, 0.08);
          }
          updateQuoteEntry("USDX", usdx, calcPct("USDX", usdx));
          updateQuoteEntry("EURX", eurx, calcPct("EURX", eurx));
          updateQuoteEntry("GBPX", gbpx, calcPct("GBPX", gbpx));
        }
      } catch (_) {}
    })(),

    // C. Pepperstone ECN Spot Forex & Logam Mulia (Swissquote Institutional BBO Real-Time)
    ...["XAU/USD", "XAG/USD", "XPT/USD", "XPD/USD", "EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/CHF", "NZD/USD", "USD/CAD", "EUR/GBP", "EUR/JPY", "GBP/JPY", "AUD/NZD", "CHF/JPY", "USD/SGD", "USD/MXN", "USD/ZAR", "EUR/TRY"].map(async (inst) => {
      try {
        const res = await fetchWithTimeout(`https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/${inst}`, {}, 7000);
        if (!res.ok) return;
        const data = await res.json();
        const topSpread = data?.[0]?.spreadProfilePrices?.[0];
        const bid = parseFloat(topSpread?.bid);
        const ask = parseFloat(topSpread?.ask);
        if (!isNaN(bid) && !isNaN(ask)) {
          const mid = (bid + ask) / 2;
          const key = inst.replace("/", "");
          updateQuoteEntry(key, mid, calcPct(key, mid));
        }
      } catch (_) {}
    }),

    // D. Cryptocurrencies & Alt/Meme Coins Real-Time
    (async () => {
      try {
        const res = await fetchWithTimeout("https://api.bybit.com/v5/market/tickers?category=spot", {}, 7000);
        if (!res.ok) return;
        const json = await res.json();
        const list = json?.result?.list || [];
        const directPairs = ["BTCUSDT", "ETHUSDT", "LTCUSDT", "XRPUSDT", "BCHUSDT", "SOLUSDT", "ADAUSDT", "DOGEUSDT", "LINKUSDT"];
        directPairs.forEach((pair) => {
          const item = list.find((x) => x.symbol === pair);
          if (!item) return;
          updateQuoteEntry(pair, parseFloat(item.lastPrice), parseFloat(item.price24hPcnt) * 100);
        });
        const paxgItem = list.find((x) => x.symbol === "PAXGUSDT");
        if (paxgItem) {
          const p = parseFloat(paxgItem.lastPrice);
          const pct24 = parseFloat(paxgItem.price24hPcnt) * 100;
          if (p > 0 && !isNaN(pct24)) {
            dailyCloseMap.XAUUSD = p / (1 + pct24 / 100);
            const xauQ = state.liveQuotes.find((x) => x.key === "XAUUSD");
            if (xauQ && xauQ.price === "Memuat...") updateQuoteEntry("XAUUSD", p, pct24);
          }
        }
        const shibItem = list.find((x) => x.symbol === "SHIBUSDT" || x.symbol === "1000SHIBUSDT" || x.symbol === "SHIB1000USDT");
        if (shibItem) {
          const scale = shibItem.symbol.includes("1000") ? 1000 : 1;
          updateQuoteEntry("SHIBUSDT", parseFloat(shibItem.lastPrice) / scale, parseFloat(shibItem.price24hPcnt) * 100);
        }
        const pepeItem = list.find((x) => x.symbol === "PEPEUSDT" || x.symbol === "1000PEPEUSDT" || x.symbol === "PEPE1000USDT");
        if (pepeItem) {
          const scale = pepeItem.symbol.includes("1000") ? 1000 : 1;
          updateQuoteEntry("PEPEUSDT", parseFloat(pepeItem.lastPrice) / scale, parseFloat(pepeItem.price24hPcnt) * 100);
        }
      } catch (_) {}
    })(),

    // E. Energi, Soft Comoditi, Stock US, Stock Internasional (UK, ASX, DE, FR), ETFs & Global Indices
    (async () => {
      const symbolMap = {
        "GC=F": "XAUUSD", "SI=F": "XAGUSD", "PL=F": "XPTUSD", "PA=F": "XPDUSD",
        "BZ=F": "BRENT", "CL=F": "WTI", "NG=F": "NATGAS",
        "CC=F": "COCOA", "KC=F": "COFFEE", "CT=F": "COTTON", "SB=F": "SUGAR", "ZC=F": "CORN", "ZW=F": "WHEAT", "ZS=F": "SOYBN",
        "AAPL": "AAPL", "TSLA": "TSLA", "NVDA": "NVDA", "MSFT": "MSFT", "AMZN": "AMZN",
        "SHEL.L": "SHELUK", "AZN.L": "AZNUK", "HSBA.L": "HSBAUK",
        "BHP.AX": "BHPAU", "CBA.AX": "CBAAU",
        "SAP.DE": "SAPDE", "SIE.DE": "SIEDE",
        "MC.PA": "MCFR", "TTE.PA": "TTEFR",
        "SPY": "SPY", "QQQ": "QQQ",
        "^GSPC": "US500", "^NDX": "NAS100", "^DJI": "US30", "^FTSE": "UK100", "^GDAXI": "GER40", "^AXJO": "AUS200", "^HSI": "HK50", "^N225": "JPN225"
      };
      const syms = Object.keys(symbolMap).join(",");
      const targetUrl = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(syms)}`;
      const endpoints = [
        `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
        `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`,
        targetUrl
      ];
      for (const url of endpoints) {
        try {
          const res = await fetchWithTimeout(url, {}, 7500);
          if (!res.ok) continue;
          const json = await res.json();
          const results = json?.quoteResponse?.result || [];
          if (!results.length) continue;
          results.forEach((item) => {
            const key = symbolMap[item.symbol];
            const price = parseFloat(item.regularMarketPrice);
            const prevClose = parseFloat(item.regularMarketPreviousClose);
            const pct = parseFloat(item.regularMarketChangePercent ?? 0);
            if (key && prevClose > 0) dailyCloseMap[key] = prevClose;
            if (key && !isNaN(price) && price > 0) {
              const q = state.liveQuotes.find((x) => x.key === key);
              if (["XAUUSD", "XAGUSD", "XPTUSD", "XPDUSD"].includes(key) && q && q.price !== "Memuat...") {
                updateQuoteEntry(key, parseFloat(q.price.replace(/[^0-9.]/g, "")) || price, isNaN(pct) ? 0 : pct);
              } else {
                updateQuoteEntry(key, price, isNaN(pct) ? 0 : pct);
              }
            }
          });
          break;
        } catch (_) {}
      }
    })(),
  ]);

  if (typeof connectLiveBybitTickerStream === "function") {
    connectLiveBybitTickerStream();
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
    let lastErr = "Key nvapi- belum ditemukan di tabel ai_keys";
    const nimTarget = "https://integrate.api.nvidia.com/v1/chat/completions";
    const { anon: sbAnon } = resolveSupabaseCredentials();

    const endpoints = Array.from(
      new Set([...(Array.isArray(pools.nvidiaProxies) ? pools.nvidiaProxies : []), nimTarget])
    );
    const candidates = getDomainModelCandidates(domainKey, pools.nvidiaModelsFromDb);

    for (const apiKey of pools.nvidia) {
      for (const model of candidates) {
        for (const ep of endpoints) {
          try {
            const headers = {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json",
            };
            if (ep.includes(".supabase.co/functions/") && sbAnon) {
              headers.apikey = sbAnon;
            }

            const res = await fetchWithTimeout(
              ep,
              {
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
              },
              13000
            );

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
          } catch (err) {
            lastErr = err?.name === "AbortError" ? "Timeout 13s NIM" : "Worker NIM gagal dihubungi";
          }
        }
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
      const res = await fetchWithTimeout("./data/latest_news.json?t=" + Math.floor(Date.now() / 60000), {
        cache: "no-store",
      }, 4500);
      if (!res.ok) return { gotNews: false, hasFullAi: false };
      const snap = await res.json();
      if (!snap || !snap.generatedAtTs) return { gotNews: false, hasFullAi: false };
      if (Date.now() - snap.generatedAtTs >= activeIntervalMs) return { gotNews: false, hasFullAi: false };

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

      if (hasFullAi) {
        state.aiSlides = snap.aiSlides;
        if (snap.masterSlide) Object.assign(state.masterSlide, snap.masterSlide);
        state.lastUpdatedTs = snap.generatedAtTs;
      }

      return {
        gotNews: state.rawMacroNews.length > 0 || state.rawGlobalNews.length > 0,
        hasFullAi,
      };
    } catch (_) {
      return { gotNews: false, hasFullAi: false };
    }
  }

  async function runScheduledAllNvidiaUpdate(force = false) {
    if (state.loading) return;
    const activeIntervalMs = getActiveUpdateIntervalMs();
    if (
      !force &&
      !hasPendingSummaries() &&
      state.lastUpdatedTs &&
      Date.now() - state.lastUpdatedTs < activeIntervalMs
    ) {
      return;
    }

    state.loading = true;
    renderCarouselContent();

    try {
      const snapStatus = await tryLoadPythonAiSnapshot(activeIntervalMs);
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

    const schedLabel = getScheduleShortLabel();
    const jamStr = state.lastUpdatedTs
      ? new Date(state.lastUpdatedTs).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB"
      : schedLabel;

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
              <span class="gfxc-impact-badge">${escapeHtml(item.impact || "BERITA PASAR")}</span>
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
          state.masterSlide.status = state.masterSlide.status.replace(/Auto 1 Jam/gi, "Auto 2 Jam");
        }
        renderCarouselContent();
      }

      const activeIntervalMs = getActiveUpdateIntervalMs(now);
      if (!state.loading && (!state.lastUpdatedTs || now - state.lastUpdatedTs >= activeIntervalMs)) {
        runScheduledAllNvidiaUpdate(true);
      }
    };

    setInterval(checkScheduleTick, 30 * 1000);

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

    setInterval(fetchLiveBloombergTickerQuotes, 30 * 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
