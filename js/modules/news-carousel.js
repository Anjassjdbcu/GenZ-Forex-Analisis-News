if (window.GenZNewsModule) { console.log("[News.js] Active 5-slide owner"); }
(() => {
  "use strict";

  const CAROUSEL_ID = "gfxc-news-swiper-root";
  const TICKER_ID = "gfxc-bloomberg-fixed-bar";
  const CACHE_KEY = window.GFXCNewsStore?.CACHE_KEY || "gfxc_news_all_nvidia_cache_v27";
  
const {
  gfxcDistributeBuckets,
  stripThinking,
  parseJsonSafely,
  deduplicateNews,
  buildSmartOfflineFallback,
  getDirClass,
} = window.GFXCNewsUtils;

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

  function isTwoHourRuleActive(nowTs = Date.now()) {
    return nowTs >= TWO_HOUR_RULE_START_TS;
  }

  function getActiveUpdateIntervalMs(nowTs = Date.now()) {
    return isTwoHourRuleActive(nowTs) ? TWO_HOURS_MS : ONE_HOUR_MS;
  }

  function getScheduleShortLabel(nowTs = Date.now()) {
    return isTwoHourRuleActive(nowTs) ? "Auto 2 Jam" : "Auto 2 Jam";
  }

  
  const DOMAIN_NVIDIA_MODELS = {
    macro: ["nvidia/nemotron-3-ultra-550b-a55b", "nvidia/nemotron-3.5-super-vl-120b-a12b", "nvidia/nemotron-3.5-lightning-30b-a3b"],
    fx_crypto: ["nvidia/nemotron-3.5-lightning-30b-a3b", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning", "nvidia/nemotron-3.5-super-vl-120b-a12b"],
    geopolitics: ["nvidia/nemotron-3.5-super-vl-120b-a12b", "nvidia/nemotron-3-ultra-550b-a55b", "nvidia/nemotron-3.5-lightning-30b-a3b"],
    filter: ["nvidia/nemotron-3.5-bolt-e4b", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning", "nvidia/nemotron-3.5-lightning-30b-a3b"],
    master: ["nvidia/nemotron-3.5-super-vl-120b-a12b", "nvidia/nemotron-3-ultra-550b-a55b", "nvidia/nemotron-3.5-lightning-30b-a3b"]
  };
  DOMAIN_NVIDIA_MODELS.volatility = DOMAIN_NVIDIA_MODELS.fx_crypto;
  DOMAIN_NVIDIA_MODELS.synthesizer = DOMAIN_NVIDIA_MODELS.master;

  let bybitWs = null;
  let wsReconnectTimer = null;
  // marqueeAnim dipindah ke js/modules/news-quotes.js

  // pendingQuotePaints dipindah ke js/modules/news-quotes.js
  // paintTimer dipindah ke js/modules/news-quotes.js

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
        roleBadge: "NVIDIA #4 • Bolt & Nano",
        engineUsed: "",
        keyStatus: "",
        aboutNews: "• Menunggu hasil rangkuman makro AS & The Fed.\n• Menunggu hasil rangkuman geopolitik & emas.\n• Menunggu hasil rangkuman yield, FX & komoditas.",
        items: [],
      },
    ],
    masterSlide: {
      status: `${getScheduleShortLabel()} • 12-Source All-NVIDIA NIM`,
      activeSynthesizerModel: "nvidia/nemotron-3.5-lightning-30b-a3b",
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
        "Menyusun ringkasan akhir dari hasil rangkuman Slide 4 untuk dampak USD, XAU/USD, dan pasar lainnya oleh keluarga NVIDIA Nemotron...",
      whyNemotron49B: "",
    },
  };

  // stripThinking dipindah ke js/modules/news-utils.js

  // parseJsonSafely dipindah ke js/modules/news-utils.js

  const {
    GFXC_PS_SYMBOLS,
    resolvePepperstoneSymbol,
    explainSingleNewsFallback,
    buildDeterministicMaster,
    MULTI_SOURCE_FEEDS,
  } = window.GFXCNewsHelpers;

  const {
    ensureBloombergFixedBar,
    fetchLiveBloombergTickerQuotes,
    updateTickerTrackOnly,
  } = window.GFXCNewsQuotes.createQuotesController({
    state,
    TICKER_ID,
    resolvePepperstoneSymbol: window.GFXCNewsHelpers.resolvePepperstoneSymbol,
  });

  const {
    getActiveNewsTier,
    isSourceAllowedForTier,
    getActiveUserAccessToken,
    loadNvidiaOnlyPools,
    fetchRealTimeGlobalFeeds,
    runNvidiaDomainTask,
    isValidText,
  } = window.GFXCNewsFeeds.createFeedsController({
    state,
    DOMAIN_NVIDIA_MODELS,
    MULTI_SOURCE_FEEDS,
    deduplicateNews,
    stripThinking,
    fetchLiveBloombergTickerQuotes,
    updateTickerTrackOnly,
  });

  const {
    injectStyles,
    scheduleSyncFlushLayout,
    badgeColor,
    renderCarouselContent,
    mountNewsCarouselSafely,
  } = window.GFXCNewsUi.createUiController({
    state,
    CAROUSEL_ID,
    TICKER_ID,
    ensureBloombergFixedBar,
    getActiveNewsTier,
    isSourceAllowedForTier,
    getActiveUserAccessToken,
    getDirClass,
    updateTickerTrackOnly,
    getScheduleShortLabel,
    getActiveUpdateIntervalMs,
    hasPendingSummaries: (...a) => hasPendingSummaries(...a),
    runScheduledAllNvidiaUpdate: (...a) => runScheduledAllNvidiaUpdate(...a),
  });

  const {
    hasPendingSummaries,
    restoreCache,
    syncRealtimeNemotronSlides,
    runScheduledAllNvidiaUpdate,
  } = window.GFXCNewsAi.createAiController({
    state,
    CACHE_KEY,
    gfxcDistributeBuckets,
    buildDeterministicMaster,
    buildSmartOfflineFallback,
    explainSingleNewsFallback,
    parseJsonSafely,
    fetchLiveBloombergTickerQuotes,
    updateTickerTrackOnly,
    getActiveNewsTier,
    getActiveUserAccessToken,
    fetchRealTimeGlobalFeeds,
    isValidText,
    loadNvidiaOnlyPools,
    runNvidiaDomainTask,
    badgeColor,
    renderCarouselContent,
    gfxcGetWib2hSlotKey,
    getActiveUpdateIntervalMs,
    getScheduleShortLabel,
  });


  // ensureBloombergFixedBar dipindah ke js/modules/news-quotes.js

  // flushQuoteDomPaints dipindah ke js/modules/news-quotes.js

  // updateQuoteEntry dipindah ke js/modules/news-quotes.js

// connectLiveBybitTickerStream dipindah ke js/modules/news-quotes.js

// GFXC_PS_URL dipindah ke js/modules/news-quotes.js
// GFXC_PS_ANON dipindah ke js/modules/news-quotes.js
// gfxcPsStreamsStarted dipindah ke js/modules/news-quotes.js
// gfxcPsPollRunning dipindah ke js/modules/news-quotes.js

// resolvePepperstoneSymbol dipindah ke js/modules/news-helpers.js

// extractCandlesArray dipindah ke js/modules/news-quotes.js

// fetchOnePepperstoneQuote dipindah ke js/modules/news-quotes.js

// startPepperstoneTickerStreams dipindah ke js/modules/news-quotes.js

// fetchLiveBloombergTickerQuotes dipindah ke js/modules/news-quotes.js

// buildBloombergTickerInnerHtml dipindah ke js/modules/news-quotes.js

  // updateTickerTrackOnly dipindah ke js/modules/news-quotes.js

  // deduplicateNews dipindah ke js/modules/news-utils.js

  // HANYA menarik 12 sumber BERITA AKTUAL (tanpa kalender rilis data Forex Factory)
  // buildSmartOfflineFallback dipindah ke js/modules/news-utils.js

  // explainSingleNewsFallback dipindah ke js/modules/news-helpers.js

  // buildDeterministicMaster dipindah ke js/modules/news-helpers.js

  // getDirClass dipindah ke js/modules/news-utils.js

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

    var _gfxcLastResizeW = window.innerWidth;
  window.addEventListener("resize", function () {
    var nw = window.innerWidth;
    if (Math.abs(nw - _gfxcLastResizeW) < 4) return;
    _gfxcLastResizeW = nw;
    scheduleSyncFlushLayout();
  }, { passive: true });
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


/* === GFXC_NEWS_PAGER_V1 === */
(function () {
  if (window.__GFXC_NEWS_PAGER_V1__) return;
  window.__GFXC_NEWS_PAGER_V1__ = true;

  var SHORT_LABELS = ["Ultra", "Lightning", "Super", "Bolt & Nano", "All NVIDIA"];
  var boundTrack = null;
  var scrollRaf = 0;
  var syncRaf = 0;

  function isViewVisible(el) {
    if (!el) return false;
    if (el.hidden || el.classList.contains("hidden")) return false;
    var st = window.getComputedStyle(el);
    return st.display !== "none" && st.visibility !== "hidden";
  }

  function syncBodyFlag() {
    var vn = document.getElementById("view-news");
    var open = isViewVisible(vn);
    if (document.body.classList.contains("gfxc-news-open") !== open) {
      document.body.classList.toggle("gfxc-news-open", open);
    }
  }

  function updatePagerUI(pager, idx, total) {
    if (!pager) return;
    var dots = pager.querySelectorAll(".gfxc-news-dot");
    for (var i = 0; i < dots.length; i++) {
      var on = i === idx;
      if (dots[i].classList.contains("is-active") !== on) {
        dots[i].classList.toggle("is-active", on);
        dots[i].setAttribute("aria-current", on ? "true" : "false");
      }
    }
    var cnt = pager.querySelector(".gfxc-news-pager-count");
    var label = (idx + 1) + "/" + total;
    if (cnt && cnt.textContent !== label) cnt.textContent = label;
    var activeDot = dots[idx];
    if (activeDot && activeDot.parentElement) {
      var wrap = activeDot.parentElement;
      if (wrap.scrollWidth > wrap.clientWidth) {
        var targetLeft = Math.max(0, activeDot.offsetLeft - (wrap.clientWidth - activeDot.offsetWidth) / 2);
        if (Math.abs(wrap.scrollLeft - targetLeft) > 4) {
          wrap.scrollTo({ left: targetLeft, behavior: "smooth" });
        }
      }
    }
  }

  function getSlideIndex(track) {
    var w = track.clientWidth || 1;
    var slides = track.querySelectorAll(":scope > .gfxc-news-slide");
    var maxIdx = Math.max(0, slides.length - 1);
    return Math.max(0, Math.min(maxIdx, Math.round(track.scrollLeft / w)));
  }

  function buildPager(track, slides) {
    var host = track.parentElement;
    if (!host) return null;
    if (!host.classList.contains("gfxc-has-pager")) host.classList.add("gfxc-has-pager");
    var old = host.querySelector(":scope > .gfxc-news-pager");
    if (old && old.getAttribute("data-count") === String(slides.length)) return old;
    if (old) old.remove();

    var bar = document.createElement("div");
    bar.className = "gfxc-news-pager";
    bar.setAttribute("role", "tablist");
    bar.setAttribute("aria-label", "Navigasi slide berita");
    bar.setAttribute("data-count", String(slides.length));

    var dotsWrap = document.createElement("div");
    dotsWrap.className = "gfxc-news-pager-dots";

    for (var i = 0; i < slides.length; i++) {
      (function (idx) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "gfxc-news-dot" + (idx === 0 ? " is-active" : "");
        btn.setAttribute("role", "tab");
        btn.setAttribute("aria-label", "Slide " + (idx + 1) + " dari " + slides.length);
        btn.textContent = SHORT_LABELS[idx] || ("Slide " + (idx + 1));
        btn.addEventListener("click", function () {
          var w = track.clientWidth || 0;
          if (w > 0) {
            track.scrollTo({ left: idx * w, behavior: "smooth" });
          } else if (slides[idx]) {
            slides[idx].scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
          }
          updatePagerUI(bar, idx, slides.length);
        });
        dotsWrap.appendChild(btn);
      })(i);
    }

    var count = document.createElement("span");
    count.className = "gfxc-news-pager-count";
    count.textContent = "1/" + slides.length;

    bar.appendChild(dotsWrap);
    bar.appendChild(count);
    host.insertBefore(bar, track);
    return bar;
  }

  function ensurePager() {
    syncBodyFlag();
    var root = document.getElementById("gfxc-news-swiper-root");
    if (!root) return;
    var track = root.querySelector(".gfxc-news-track");
    if (!track) return;
    var slides = track.querySelectorAll(":scope > .gfxc-news-slide");
    if (slides.length < 2) return;

    var bar = buildPager(track, slides);
    if (boundTrack !== track) {
      boundTrack = track;
      track.addEventListener("scroll", function () {
        if (scrollRaf) return;
        scrollRaf = window.requestAnimationFrame(function () {
          scrollRaf = 0;
          var curSlides = track.querySelectorAll(":scope > .gfxc-news-slide");
          if (curSlides.length < 2) return;
          var curBar = track.parentElement && track.parentElement.querySelector(":scope > .gfxc-news-pager");
          updatePagerUI(curBar, getSlideIndex(track), curSlides.length);
        });
      }, { passive: true });
    }
    updatePagerUI(bar, getSlideIndex(track), slides.length);
  }

  function scheduleEnsure() {
    if (syncRaf) return;
    syncRaf = window.requestAnimationFrame(function () {
      syncRaf = 0;
      ensurePager();
    });
  }

  function isPagerMutation(muts) {
    for (var i = 0; i < muts.length; i++) {
      var t = muts[i].target;
      if (!t || !(t.closest && t.closest(".gfxc-news-pager"))) return false;
    }
    return muts.length > 0;
  }

  function boot() {
    ensurePager();
    var vn = document.getElementById("view-news");
    if (vn && typeof MutationObserver === "function") {
      new MutationObserver(function (muts) {
        if (isPagerMutation(muts)) return;
        scheduleEnsure();
      }).observe(vn, {
        attributes: true,
        attributeFilter: ["class", "hidden", "style"],
        childList: true,
        subtree: true
      });
    } else if (document.body && typeof MutationObserver === "function") {
      new MutationObserver(function (muts) {
        if (isPagerMutation(muts)) return;
        scheduleEnsure();
      }).observe(document.body, { childList: true, subtree: true });
    }
    document.addEventListener("click", function (ev) {
      var btn = ev.target && ev.target.closest && ev.target.closest("[data-tab]");
      if (btn) window.setTimeout(scheduleEnsure, 80);
    }, { passive: true });
    window.addEventListener("orientationchange", function () {
      window.setTimeout(scheduleEnsure, 180);
    }, { passive: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
/* === /GFXC_NEWS_PAGER_V1 === */
