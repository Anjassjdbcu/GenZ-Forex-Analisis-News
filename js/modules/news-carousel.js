(() => {
  "use strict";

  const STYLE_ID = "gfxc-news-carousel-style";
  const CAROUSEL_ID = "gfxc-news-swiper-root";
  const CACHE_KEY = "gfxc_news_4plus1_cache_v11";
  const ONE_HOUR_MS = 60 * 60 * 1000;

  const AUTO_SB_URL = "https://hirlvprzhpdypjuzfsta.supabase.co";
  const AUTO_SB_ANON = "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T";
  const AUTO_APP_PROXY = "";

  let isMounting = false;

  const state = {
    loading: false,
    lastUpdatedTs: 0,
    feedSourcesActive: [],
    rawMacroNews: [
      {
        source: "FOREX FACTORY • CME FED",
        impact: "HIGH IMPACT",
        currency: "USD • XAU/USD",
        title: "Memuat Jadwal & Data Makro AS (CPI, PPI, NFP, PMI, FOMC)...",
        summary: "Menarik data kalender ekonomi real-time dan ekspektasi suku bunga The Fed penggerak Dolar AS serta Emas.",
      },
      {
        source: "BLOOMBERG • MARKETWATCH",
        impact: "USD & YIELDS",
        currency: "US10Y • DXY",
        title: "Memantau Pergerakan Dolar AS & Imbal Hasil Obligasi AS...",
        summary: "Menyaring berita ekonomi utama penggerak DXY dan pasangan mata uang mayor.",
      },
    ],
    rawGlobalNews: [
      {
        source: "OIL • GEOPOLITIK & KONFLIK",
        impact: "GLOBAL RISK",
        currency: "WTI • BRENT • GOLD",
        title: "Memantau Konflik Geopolitik & Harga Minyak Dunia...",
        summary: "Menyaring berita geopolitik, kebijakan energi OPEC, dan dampaknya ke aset safe-haven Emas.",
      },
      {
        source: "CRYPTO • COMMODITIES",
        impact: "MARKET PULSE",
        currency: "BTC • ETH • XAU",
        title: "Memantau Sentimen Pasar Crypto & Komoditas Global...",
        summary: "Menghubungkan sentimen risk-on / risk-off global dengan pergerakan kripto dan emas.",
      },
    ],
    aiSlides: [
      {
        id: "gemini",
        aiName: "Gemini 4 Hydrogen",
        roleBadge: "AI #1 • Makro, USD & Emas",
        engineUsed: "",
        keyStatus: "",
        aboutNews: "Menyinkronkan berita makro real-time untuk merangkum dampak ke Dolar AS (DXY) dan Emas (XAU/USD)...",
        items: [],
      },
      {
        id: "gpt",
        aiName: "GPT-6 Astra",
        roleBadge: "AI #2 • Forex, Crypto & Volatilitas",
        engineUsed: "",
        keyStatus: "",
        aboutNews: "Menyinkronkan berita pasar untuk memetakan volatilitas Forex, Crypto, dan Komoditas...",
        items: [],
      },
      {
        id: "claude",
        aiName: "Claude Latest",
        roleBadge: "AI #3 • Geopolitik, Konflik & Oil",
        engineUsed: "",
        keyStatus: "",
        aboutNews: "Menyinkronkan berita geopolitik, konflik global, dan harga minyak dunia...",
        items: [],
      },
      {
        id: "nvidia_reader",
        aiName: "NVIDIA Cabang Data",
        roleBadge: "AI #4 • Penyaring Feed Global",
        engineUsed: "",
        keyStatus: "",
        aboutNews: "Menyaring seluruh berita real-time dari Forex Factory, CME, Bloomberg, Oil, dan Crypto...",
        items: [],
      },
    ],
    masterSlide: {
      status: "Auto-Update 1 Jam • 6 AI",
      usdVerdict: "MENYELARASKAN DATA...",
      usdDirection: "NEUTRAL",
      usdReason: "Menganalisis data CPI, PPI, NFP, PMI, FOMC & kebijakan The Fed...",
      goldVerdict: "MENYELARASKAN DATA...",
      goldDirection: "NEUTRAL",
      goldReason: "Menganalisis arah DXY, imbal hasil obligasi AS, dan sentimen geopolitik/emas...",
      majorEvents: [
        {
          event: "CPI / PPI / NFP / PMI / FOMC",
          usdImpact: "PROSES AI",
          goldImpact: "PROSES AI",
          note: "Otomatis mendeteksi rilis berita besar dan menentukan apakah Good/Bad for USD serta Good/Bad for Gold.",
        },
      ],
      unifiedSummary:
        "Menunggu penyatuan laporan Slide 1 sampai Slide 4 oleh 2 Cabang AI NVIDIA (Nemotron Ultra 253B & Nemotron Super 49B v1.5).",
    },
  };

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #${CAROUSEL_ID} {
        width: 100%;
        height: calc(100dvh - 144px);
        min-height: 495px;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
      }

      .gfxc-news-track {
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
      .gfxc-news-track::-webkit-scrollbar {
        display: none;
        width: 0;
        height: 0;
      }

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
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border-radius: 20px;
        padding: 14px 14px 18px 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        overflow-y: auto;
        scrollbar-width: none;
      }
      .gfxc-news-slide::-webkit-scrollbar {
        display: none;
      }

      .gfxc-slide-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding-bottom: 8px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.12);
        flex-shrink: 0;
      }

      .gfxc-slide-title {
        font-size: 14px;
        font-weight: 800;
        letter-spacing: 0.2px;
      }

      .gfxc-slide-sub {
        font-size: 10px;
        opacity: 0.78;
        margin-top: 2px;
      }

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

      .gfxc-source-strip {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        flex-shrink: 0;
      }

      .gfxc-source-chip {
        font-size: 9.5px;
        font-weight: 700;
        padding: 2px 7px;
        border-radius: 6px;
        background: rgba(56, 189, 248, 0.14);
        color: #7dd3fc;
        border: 1px solid rgba(56, 189, 248, 0.28);
      }

      .gfxc-ai-about-box {
        background: linear-gradient(145deg, rgba(59, 130, 246, 0.16), rgba(15, 23, 42, 0.45));
        border: 1px solid rgba(96, 165, 250, 0.36);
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
        color: #93c5fd;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        flex-wrap: wrap;
      }

      .gfxc-ai-about-text {
        font-size: 12px;
        line-height: 1.5;
        font-weight: 500;
        white-space: pre-line;
      }

      .gfxc-key-note {
        font-size: 9.5px;
        opacity: 0.78;
        padding-top: 4px;
        border-top: 1px dashed rgba(255, 255, 255, 0.14);
      }

      .gfxc-news-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        flex: 1;
      }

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

      .gfxc-curr-tag {
        opacity: 0.85;
        font-weight: 600;
      }

      .gfxc-news-item-title {
        font-size: 12.5px;
        font-weight: 700;
        line-height: 1.38;
      }

      .gfxc-news-item-desc {
        font-size: 11px;
        line-height: 1.45;
        opacity: 0.85;
      }

      .gfxc-direction-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
        flex-shrink: 0;
      }

      .gfxc-dir-card {
        border-radius: 13px;
        padding: 10px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: rgba(15, 23, 42, 0.45);
      }

      .gfxc-dir-good {
        background: rgba(16, 185, 129, 0.16);
        border-color: rgba(52, 211, 153, 0.45);
      }

      .gfxc-dir-bad {
        background: rgba(239, 68, 68, 0.16);
        border-color: rgba(248, 113, 113, 0.45);
      }

      .gfxc-dir-asset {
        font-size: 10px;
        font-weight: 800;
        opacity: 0.85;
      }

      .gfxc-dir-verdict {
        font-size: 11.5px;
        font-weight: 800;
      }

      .gfxc-dir-good .gfxc-dir-verdict {
        color: #34d399;
      }

      .gfxc-dir-bad .gfxc-dir-verdict {
        color: #f87171;
      }

      .gfxc-dir-reason {
        font-size: 10.5px;
        line-height: 1.38;
        opacity: 0.86;
      }

      .gfxc-major-events-box {
        background: rgba(15, 23, 42, 0.38);
        border: 1px solid rgba(255, 255, 255, 0.11);
        border-radius: 13px;
        padding: 10px 11px;
        display: flex;
        flex-direction: column;
        gap: 7px;
        flex-shrink: 0;
      }

      .gfxc-major-row {
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        padding-top: 6px;
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .gfxc-major-row:first-child {
        border-top: none;
        padding-top: 0;
      }

      .gfxc-major-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        flex-wrap: wrap;
        font-size: 11px;
        font-weight: 700;
      }

      .gfxc-tag-row {
        display: flex;
        gap: 4px;
        flex-wrap: wrap;
      }

      .gfxc-mini-pill {
        font-size: 9.5px;
        font-weight: 800;
        padding: 2px 6px;
        border-radius: 5px;
        background: rgba(148, 163, 184, 0.2);
      }

      .gfxc-pill-good {
        background: rgba(16, 185, 129, 0.22);
        color: #6ee7b7;
      }

      .gfxc-pill-bad {
        background: rgba(239, 68, 68, 0.22);
        color: #fca5a5;
      }

      .gfxc-major-note {
        font-size: 10.5px;
        line-height: 1.4;
        opacity: 0.85;
      }

      .gfxc-nvidia-master-slot {
        background: linear-gradient(145deg, rgba(16, 185, 129, 0.16), rgba(6, 78, 59, 0.34));
        border: 1px solid rgba(52, 211, 153, 0.48);
        border-radius: 15px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 7px;
        flex: 1;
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

      .gfxc-nvidia-final-text {
        font-size: 11.8px;
        line-height: 1.52;
        font-weight: 500;
        white-space: pre-line;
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
      .gfxc-run-ai-btn:disabled {
        opacity: 0.6;
        cursor: wait;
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

  function restoreCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.lastUpdatedTs) {
        state.lastUpdatedTs = parsed.lastUpdatedTs;
        if (Array.isArray(parsed.feedSourcesActive)) state.feedSourcesActive = parsed.feedSourcesActive;
        if (Array.isArray(parsed.rawMacroNews) && parsed.rawMacroNews.length) state.rawMacroNews = parsed.rawMacroNews;
        if (Array.isArray(parsed.rawGlobalNews) && parsed.rawGlobalNews.length) state.rawGlobalNews = parsed.rawGlobalNews;
        if (Array.isArray(parsed.aiSlides) && parsed.aiSlides.length === 4) state.aiSlides = parsed.aiSlides;
        if (parsed.masterSlide) state.masterSlide = parsed.masterSlide;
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

  // PEMILAH KEY STRICT: Mengabaikan UUID (id) dan Timestamp (created_at) sepenuhnya!
  function extractPureApiKey(rawVal, colName = "", rowHint = "") {
    const v = String(rawVal || "").trim();
    if (!v || v.length < 20 || v.startsWith("TEMPEL_")) return null;

    const col = colName.toLowerCase();
    // Tolak kolom metadata seperti id, uuid, created_at, updated_at, user_id
    if (/^(id|uuid|user_id|created_at|updated_at|label|name|provider|service|model)$/.test(col)) {
      return null;
    }
    // Tolak format UUID standar (8-4-4-4-12) dan timestamp ISO
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) return null;
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) return null;

    const hint = `${col} ${rowHint}`.toLowerCase();

    if (v.startsWith("nvapi-")) return { provider: "nvidia", key: v };
    if (v.startsWith("sk-ant-")) return { provider: "claude", key: v };
    if (v.startsWith("AQ.") || v.startsWith("AIza")) return { provider: "gemini", key: v };
    if (v.startsWith("sk-or-")) return { provider: "openrouter", key: v };
    if (v.startsWith("gsk_")) return { provider: "groq", key: v };
    if (v.startsWith("xai-")) return { provider: "xai", key: v };
    if ((v.startsWith("sk-proj-") || v.startsWith("sk-")) && !v.startsWith("sk-ant-")) {
      return { provider: "openai", key: v };
    }

    // Jika kolom eksplisit bernama api_key / key_value / secret / token
    if (/key|token|secret/.test(col) && !v.includes(" ")) {
      if (hint.includes("nvidia")) return { provider: "nvidia", key: v };
      if (hint.includes("claude") || hint.includes("anthropic")) return { provider: "claude", key: v };
      if (hint.includes("gemini") || hint.includes("google")) return { provider: "gemini", key: v };
      if (hint.includes("openai") || hint.includes("gpt")) return { provider: "openai", key: v };
    }

    return null;
  }

  async function loadAllAiKeyPools() {
    const pools = {
      gemini: [],
      openai: [],
      claude: [],
      nvidia: [],
      openrouter: [],
      groq: [],
      xai: [],
      totalRows: 0,
    };

    const pushUnique = (provider, key) => {
      if (pools[provider] && !pools[provider].includes(key)) {
        pools[provider].push(key);
      }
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
        const res = await fetch(`${url.replace(/\/$/, "")}/rest/v1/ai_keys?select=*`, { headers });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) rows = data;
        }
      } catch (_) {}
    }

    pools.totalRows = rows.length;

    for (const row of rows) {
      const rowHint = Object.entries(row)
        .filter(([k]) => !/^(id|uuid|created_at|updated_at)$/.test(k.toLowerCase()))
        .map(([, v]) => String(v || ""))
        .join(" ");

      for (const [col, val] of Object.entries(row)) {
        const detected = extractPureApiKey(val, col, rowHint);
        if (detected) {
          pushUnique(detected.provider, detected.key);
        }
      }
    }

    return pools;
  }

  function isMarketRelevant(title, desc) {
    const text = `${title} ${desc}`.toLowerCase();
    // Tolak berita gosip sosial, selebriti, antariksa, pertambangan non-komoditas trading
    if (
      /elon musk|post on x|regrets them|asteroid|space mining|lithium extraction|rock types|celebrity|movie|football|soccer/i.test(
        text
      )
    ) {
      return false;
    }
    return /usd|dollar|dxy|fed|powell|fomc|cpi|ppi|nfp|pmi|payroll|jobs|unemployment|inflation|interest rate|yield|treasury|bond|gold|xau|silver|oil|brent|wti|opec|crude|war|conflict|sanction|tariff|iran|israel|russia|ukraine|ecb|boe|boj|snb|bank of england|swiss national bank|euro|yen|pound|crypto|bitcoin|btc|eth|solana|recession|central bank/i.test(
      text
    );
  }

  async function fetchRealTimeGlobalFeeds() {
    const activeSources = [];
    const macroItems = [];
    const globalItems = [];

    const rssFeeds = [
      {
        tag: "BLOOMBERG • MARKETS",
        bucket: "macro",
        url: "https://feeds.bloomberg.com/markets/news.rss",
      },
      {
        tag: "CNBC • FED & ECONOMY",
        bucket: "macro",
        url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258",
      },
      {
        tag: "MARKETWATCH • USD & BONDS",
        bucket: "macro",
        url: "https://feeds.content.dowjones.io/public/rss/mw_realtimeheadlines",
      },
      {
        tag: "FOREXLIVE • FX & GOLD",
        bucket: "macro",
        url: "https://www.forexlive.com/feed/news",
      },
      {
        tag: "OIL & GEOPOLITIK",
        bucket: "global",
        url: "https://oilprice.com/rss/main",
      },
      {
        tag: "CRYPTO GLOBAL",
        bucket: "global",
        url: "https://www.coindesk.com/arc/outboundfeeds/rss/",
      },
    ];

    await Promise.allSettled([
      (async () => {
        const ffProxies = [
          "https://api.allorigins.win/raw?url=" +
            encodeURIComponent("https://nfs.faireconomy.media/ff_calendar_thisweek.json"),
          "https://api.codetabs.com/v1/proxy/?quest=" +
            encodeURIComponent("https://nfs.faireconomy.media/ff_calendar_thisweek.json"),
        ];
        for (const proxyUrl of ffProxies) {
          try {
            const res = await fetch(proxyUrl);
            if (!res.ok) continue;
            const events = await res.json();
            if (!Array.isArray(events)) continue;

            const highEvents = events
              .filter(
                (ev) =>
                  /high|medium/i.test(ev.impact || "") &&
                  /USD|EUR|GBP|JPY|XAU|CAD/i.test(ev.country || "")
              )
              .slice(0, 8);

            if (highEvents.length) {
              activeSources.push("Forex Factory");
              activeSources.push("CME / Fed");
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

      ...rssFeeds.map(async (feed) => {
        try {
          const apiUrl = "https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(feed.url);
          const res = await fetch(apiUrl);
          if (!res.ok) return;
          const json = await res.json();
          const items = Array.isArray(json.items) ? json.items : [];
          const filtered = items
            .filter((it) => isMarketRelevant(it.title || "", it.description || ""))
            .slice(0, 3);
          if (!filtered.length) return;

          activeSources.push(feed.tag.split("•")[0].trim());
          filtered.forEach((it) => {
            const cleanDesc = String(it.description || "")
              .replace(/<[^>]*>/g, " ")
              .replace(/\s+/g, " ")
              .trim()
              .slice(0, 180);
            const entry = {
              source: feed.tag,
              impact: feed.bucket === "macro" ? "USD & RATES" : "GLOBAL & COMMODITY",
              currency: it.pubDate
                ? new Date(it.pubDate).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB"
                : "LIVE FEED",
              title: String(it.title || "").trim(),
              summary: cleanDesc || "Pembaruan berita pasar global real-time.",
            };
            if (feed.bucket === "macro") macroItems.push(entry);
            else globalItems.push(entry);
          });
        } catch (_) {}
      }),
    ]);

    state.feedSourcesActive = Array.from(new Set(activeSources));
    if (macroItems.length) state.rawMacroNews = macroItems.slice(0, 6);
    if (globalItems.length) state.rawGlobalNews = globalItems.slice(0, 6);
    return { macroItems: state.rawMacroNews, globalItems: state.rawGlobalNews };
  }

  // =========================================================================
  // CALLER AI (GEMINI, OPENAI, CLAUDE OAUTH/API, NVIDIA NIM VIA RELAY)
  // =========================================================================

  async function tryGeminiPool(geminiKeys, prompt, maxTokens = 320) {
    let lastErr = "Key Gemini tidak ada di ai_keys";
    for (const apiKey of geminiKeys) {
      const isVertexExpress = apiKey.startsWith("AQ.");
      const models = isVertexExpress
        ? ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-pro", "gemini-2.0-flash-001"]
        : ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash", "gemini-2.5-pro", "gemini-1.5-flash"];

      for (const model of models) {
        const urls = isVertexExpress
          ? [
              `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
              `https://aiplatform.googleapis.com/v1beta1/publishers/google/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
            ]
          : [
              `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
              `https://generativelanguage.googleapis.com/v1/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
            ];

        for (const url of urls) {
          try {
            const res = await fetch(url, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [{ role: "user", parts: [{ text: prompt }] }],
                generationConfig: { maxOutputTokens: maxTokens, temperature: 0.25 },
              }),
            });
            if (!res.ok) {
              let msg = `HTTP ${res.status}`;
              try {
                const errJ = await res.json();
                if (errJ?.error?.message) msg += ` (${errJ.error.message.slice(0, 48)})`;
              } catch (_) {}
              lastErr = msg;
              continue;
            }
            const data = await res.json();
            const txt = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
            if (txt) return { ok: true, text: txt, engine: `Gemini (${model})` };
          } catch (e) {
            lastErr = e?.message || "Network error";
          }
        }
      }
    }
    return { ok: false, error: lastErr };
  }

  async function tryOpenAiPool(openaiKeys, prompt, maxTokens = 320) {
    let lastErr = "Key OpenAI tidak ada di ai_keys";
    const models = ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4.1-nano", "gpt-4o"];
    for (const apiKey of openaiKeys) {
      for (const model of models) {
        try {
          const res = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model,
              messages: [{ role: "user", content: prompt }],
              max_tokens: maxTokens,
              temperature: 0.25,
            }),
          });
          if (!res.ok) {
            lastErr = res.status === 429 ? "Kuota/Saldo OpenAI habis (429)" : `HTTP ${res.status}`;
            if (res.status === 401 || res.status === 429) break;
            continue;
          }
          const data = await res.json();
          const txt = data.choices?.[0]?.message?.content?.trim();
          if (txt) return { ok: true, text: txt, engine: `OpenAI (${model})` };
        } catch (e) {
          lastErr = e?.message || "Network error";
        }
      }
    }
    return { ok: false, error: lastErr };
  }

  async function tryClaudePool(claudeKeys, prompt, maxTokens = 320) {
    let lastErr = "Key Claude tidak ada di ai_keys";
    const models = [
      "claude-3-5-haiku-latest",
      "claude-3-5-sonnet-latest",
      "claude-sonnet-4-20250514",
      "claude-3-haiku-20240307",
    ];
    for (const apiKey of claudeKeys) {
      const isOAuth = apiKey.startsWith("sk-ant-oat");
      const headers = isOAuth
        ? {
            Authorization: `Bearer ${apiKey}`,
            "anthropic-version": "2023-06-01",
            "anthropic-beta": "oauth-2025-04-20,claude-code-20250219,interleaved-thinking-2025-05-14",
            "anthropic-dangerous-direct-browser-access": "true",
            "Content-Type": "application/json",
          }
        : {
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
            "anthropic-dangerous-direct-browser-access": "true",
            "Content-Type": "application/json",
          };

      for (const model of models) {
        try {
          const res = await fetch("https://api.anthropic.com/v1/messages", {
            method: "POST",
            headers,
            body: JSON.stringify({
              model,
              max_tokens: maxTokens,
              messages: [{ role: "user", content: prompt }],
            }),
          });
          if (!res.ok) {
            lastErr = `HTTP ${res.status}`;
            if (res.status === 401 || res.status === 403) break;
            continue;
          }
          const data = await res.json();
          const txt = data.content?.[0]?.text?.trim();
          if (txt) return { ok: true, text: txt, engine: `Claude (${model})` };
        } catch (e) {
          lastErr = e?.message || "CORS/Network error";
        }
      }
    }
    return { ok: false, error: lastErr };
  }

  async function tryNvidiaPool(nvidiaKeys, models, systemPrompt, userPrompt, maxTokens = 550) {
    let lastErr = "Key NVIDIA tidak ada di ai_keys";
    const nimTarget = "https://integrate.api.nvidia.com/v1/chat/completions";
    const { url: sbUrl, anon: sbAnon } = resolveSupabaseCredentials();

    const endpoints = [];
    // 1. Proxy bawaan proyek jika ditemukan
    if (AUTO_APP_PROXY && !AUTO_APP_PROXY.startsWith("__INJECT_")) {
      endpoints.push({ url: AUTO_APP_PROXY, mode: "custom" });
    }
    // 2. Relay CORS POST aktif (corsproxy.io/?url=...)
    endpoints.push({ url: "https://corsproxy.io/?url=" + encodeURIComponent(nimTarget), mode: "nim" });
    // 3. Panggilan langsung
    endpoints.push({ url: nimTarget, mode: "nim" });

    for (const apiKey of nvidiaKeys) {
      for (const model of models) {
        for (const ep of endpoints) {
          try {
            const headers = {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json",
            };
            if (ep.url.includes(".supabase.co/functions/") && sbAnon) {
              headers.apikey = sbAnon;
            }

            const res = await fetch(ep.url, {
              method: "POST",
              headers,
              body: JSON.stringify({
                model,
                messages: [
                  { role: "system", content: systemPrompt },
                  { role: "user", content: userPrompt },
                ],
                temperature: 0.25,
                max_tokens: maxTokens,
              }),
            });
            if (!res.ok) {
              lastErr = `HTTP ${res.status}`;
              continue;
            }
            const json = await res.json();
            const text = json.choices?.[0]?.message?.content?.trim();
            if (text) return { ok: true, text, engine: `NVIDIA (${model.split("/").pop()})` };
          } catch (_) {
            lastErr = "NIM butuh proxy backend (CORS)";
          }
        }
      }
    }
    return { ok: false, error: lastErr };
  }

  async function tryExtraPool(pools, prompt, maxTokens = 320) {
    for (const orKey of pools.openrouter) {
      try {
        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${orKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "meta-llama/llama-3.3-70b-instruct:free",
            messages: [{ role: "user", content: prompt }],
            max_tokens: maxTokens,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const txt = data.choices?.[0]?.message?.content?.trim();
          if (txt) return { ok: true, text: txt, engine: "OpenRouter" };
        }
      } catch (_) {}
    }
    for (const gKey of pools.groq) {
      try {
        const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${gKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            messages: [{ role: "user", content: prompt }],
            max_tokens: maxTokens,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const txt = data.choices?.[0]?.message?.content?.trim();
          if (txt) return { ok: true, text: txt, engine: "Groq Llama 3.3" };
        }
      } catch (_) {}
    }
    for (const xKey of pools.xai) {
      try {
        const res = await fetch("https://api.x.ai/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${xKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "grok-3-mini",
            messages: [{ role: "user", content: prompt }],
            max_tokens: maxTokens,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          const txt = data.choices?.[0]?.message?.content?.trim();
          if (txt) return { ok: true, text: txt, engine: "xAI Grok" };
        }
      } catch (_) {}
    }
    return { ok: false, error: "" };
  }

  function buildSmartOfflineFallback(feeds, role) {
    const topMacro = feeds.macroItems[0];
    const topGlobal = feeds.globalItems[0];
    const mTitle = topMacro ? topMacro.title : "Jadwal data inflasi & ketenagakerjaan AS";
    const gTitle = topGlobal ? topGlobal.title : "Dinamika harga minyak dan geopolitik global";

    if (role === "gemini") {
      return `Sorotan utama makro saat ini tertuju pada "${mTitle}". Pelaku pasar mencermati rilis data ekonomi AS (CPI, PPI, NFP, PMI, FOMC) untuk membaca arah suku bunga The Fed. Jika data AS menguat, Dolar AS (DXY) berpotensi naik dan menekan Emas (XAU/USD); sebaliknya data AS yang melemah mendorong Emas naik.`;
    }
    if (role === "gpt") {
      return `Volatilitas pasar digerakkan oleh perkembangan "${mTitle}" serta sentimen global "${gTitle}". Pair mayor seperti EUR/USD dan GBP/USD cenderung bergerak reaktif menjelang sesi New York, sementara pasar Crypto mengikuti selera risiko (risk-on/risk-off) terhadap imbal hasil obligasi AS.`;
    }
    if (role === "claude") {
      return `Dari sisi geopolitik dan komoditas, perhatian tertuju pada "${gTitle}". Ketegangan geopolitik dan fluktuasi harga minyak mentah tetap menjadi katalis utama permintaan aset safe-haven seperti Emas dan Dolar AS saat ketidakpastian meningkat.`;
    }
    return `Penyaring data real-time menghimpun ${feeds.macroItems.length} berita makro/kalender ekonomi dan ${feeds.globalItems.length} berita komoditas/geopolitik/crypto dari sumber global aktif untuk dievaluasi arah dampaknya ke USD dan Emas.`;
  }

  function buildDeterministicMaster(feeds) {
    const allText = [...feeds.macroItems, ...feeds.globalItems]
      .map((x) => `${x.title} ${x.summary}`)
      .join(" ")
      .toLowerCase();

    const usdWeakSignals = (allText.match(/drop|cut|dovish|cool|slow|weak|fall|decline|unemployment rise/g) || []).length;
    const usdStrongSignals = (allText.match(/hike|hawkish|surge|hot|strong|beat|above forecast|inflation rise/g) || []).length;

    let usdDirection = "NEUTRAL";
    let usdVerdict = "NETRAL / MENUNGGU DATA";
    let usdReason = "Pasar menunggu rilis aktual CPI, PPI, NFP, PMI, atau pernyataan FOMC berikutnya.";
    let goldDirection = "NEUTRAL";
    let goldVerdict = "NETRAL / KONSOLIDASI";
    let goldReason = "Emas bergerak seimbang mengikuti arah imbal hasil obligasi AS dan sentimen geopolitik.";

    if (usdWeakSignals > usdStrongSignals) {
      usdDirection = "BEARISH";
      usdVerdict = "BAD FOR USD (Cenderung Melemah)";
      usdReason = "Data tenaga kerja/inflasi yang melandai menurunkan ekspektasi suku bunga ketat The Fed.";
      goldDirection = "BULLISH";
      goldVerdict = "GOOD FOR GOLD (Cenderung Naik)";
      goldReason = "Pelemahan Dolar AS dan potensi pelonggaran suku bunga mendukung kenaikan XAU/USD.";
    } else if (usdStrongSignals > usdWeakSignals) {
      usdDirection = "BULLISH";
      usdVerdict = "GOOD FOR USD (Cenderung Menguat)";
      usdReason = "Tekanan inflasi / data ekonomi AS yang kuat mendukung sikap hawkish The Fed.";
      goldDirection = "BEARISH";
      goldVerdict = "BAD FOR GOLD (Tertekan)";
      goldReason = "Penguatan DXY dan imbal hasil obligasi AS memberi tekanan jangka pendek pada Emas.";
    }

    const detectedEvents = feeds.macroItems.slice(0, 3).map((item) => ({
      event: item.title.slice(0, 58),
      usdImpact: usdDirection === "BEARISH" ? "BAD FOR USD" : usdDirection === "BULLISH" ? "GOOD FOR USD" : "PANTAU RILIS",
      goldImpact: goldDirection === "BULLISH" ? "GOOD FOR GOLD" : goldDirection === "BEARISH" ? "BAD FOR GOLD" : "PANTAU RILIS",
      note: item.summary.slice(0, 125),
    }));

    return {
      usdDirection,
      usdVerdict,
      usdReason,
      goldDirection,
      goldVerdict,
      goldReason,
      majorEvents: detectedEvents.length ? detectedEvents : state.masterSlide.majorEvents,
      unifiedSummary: `• Kondisi Dunia & Geopolitik/Oil: ${feeds.globalItems[0]?.title || "Pasar mencermati harga minyak dan stabilitas geopolitik global."}\n• Arah Dolar AS (DXY) & The Fed: ${usdVerdict} — ${usdReason}\n• Dampak ke Emas (XAU/USD), Forex & Crypto: ${goldVerdict} — ${goldReason}\n• Kesimpulan Praktis: Fokus pada rilis data high-impact AS (CPI, PPI, NFP, PMI, FOMC) sebelum membuka posisi besar.`,
    };
  }

  function hasPendingSummaries() {
    return state.aiSlides.some((s) =>
      /menyinkronkan|menyaring seluruh berita|ditolak|belum terbaca|menunggu respons/i.test(s.aboutNews)
    );
  }

  async function runHourlySixAiUpdate(force = false) {
    if (state.loading) return;
    if (
      !force &&
      !hasPendingSummaries() &&
      state.lastUpdatedTs &&
      Date.now() - state.lastUpdatedTs < ONE_HOUR_MS
    ) {
      return;
    }

    state.loading = true;
    renderCarouselContent();

    const [pools, feeds] = await Promise.all([loadAllAiKeyPools(), fetchRealTimeGlobalFeeds()]);

    const macroDigest = feeds.macroItems
      .map((m, i) => `${i + 1}. [${m.source} | ${m.currency}] ${m.title} — ${m.summary}`)
      .join("\n");

    const globalDigest = feeds.globalItems
      .map((g, i) => `${i + 1}. [${g.source} | ${g.currency}] ${g.title} — ${g.summary}`)
      .join("\n");

    const allNewsDigest = `BERITA MAKRO & KALENDER EKONOMI (FOREX FACTORY / CME / BLOOMBERG):\n${macroDigest}\n\nBERITA GLOBAL, OIL, GEOPOLITIK & CRYPTO:\n${globalDigest}`;

    async function runWithFailover(primaryRole, promptText) {
      let primaryRes = { ok: false, error: "" };

      if (primaryRole === "gemini") primaryRes = await tryGeminiPool(pools.gemini, promptText, 300);
      else if (primaryRole === "gpt") primaryRes = await tryOpenAiPool(pools.openai, promptText, 300);
      else if (primaryRole === "claude") primaryRes = await tryClaudePool(pools.claude, promptText, 300);
      else if (primaryRole === "nvidia") {
        primaryRes = await tryNvidiaPool(
          pools.nvidia,
          [
            "meta/llama-3.3-70b-instruct",
            "nvidia/llama-3.1-nemotron-70b-instruct",
            "nvidia/llama-3.3-nemotron-super-49b-v1.5",
          ],
          "Anda adalah NVIDIA Cabang Data untuk GenZ Forex. Jawab langsung dalam Bahasa Indonesia yang jelas.",
          promptText,
          300
        );
      }

      if (primaryRes.ok) {
        return { text: primaryRes.text, engine: primaryRes.engine, note: "Key Utama Aktif" };
      }

      const backups = [];
      if (primaryRole !== "gemini" && pools.gemini.length) {
        backups.push(() => tryGeminiPool(pools.gemini, promptText, 300));
      }
      if (primaryRole !== "nvidia" && pools.nvidia.length) {
        backups.push(() =>
          tryNvidiaPool(
            pools.nvidia,
            ["meta/llama-3.3-70b-instruct", "nvidia/llama-3.1-nemotron-70b-instruct"],
            "Anda adalah analis pasar GenZ Forex. Jawab langsung dalam Bahasa Indonesia.",
            promptText,
            300
          )
        );
      }
      if (primaryRole !== "gpt" && pools.openai.length) {
        backups.push(() => tryOpenAiPool(pools.openai, promptText, 300));
      }
      if (primaryRole !== "claude" && pools.claude.length) {
        backups.push(() => tryClaudePool(pools.claude, promptText, 300));
      }
      backups.push(() => tryExtraPool(pools, promptText, 300));

      for (const tryBackup of backups) {
        const bRes = await tryBackup();
        if (bRes.ok) {
          return {
            text: bRes.text,
            engine: bRes.engine,
            note: `Utama (${primaryRes.error}) → Auto-Failover ke ${bRes.engine}`,
          };
        }
      }

      return {
        text: buildSmartOfflineFallback(feeds, primaryRole),
        engine: "Smart Macro Engine",
        note: `Info Key: ${primaryRes.error || "Limit/CORS"}`,
      };
    }

    const prompts = {
      gemini: `Anda adalah Gemini 4 Hydrogen. Bacalah daftar berita ekonomi real-time berikut lalu ringkas dalam 3 kalimat bahasa Indonesia yang sangat jelas tentang: berita ini membahas apa saja, bagaimana perkembangan data AS (CPI/PPI/NFP/PMI/FOMC/The Fed), dan pengaruhnya terhadap Dolar AS (DXY) serta Emas (XAU/USD):\n\n${allNewsDigest}`,
      gpt: `Anda adalah GPT-6 Astra. Bacalah berita real-time berikut lalu jelaskan dalam 3 kalimat bahasa Indonesia yang mudah dipahami: inti berita pasar saat ini tentang apa, bagaimana dampaknya ke pasangan Forex utama, pasar Crypto, dan Komoditas:\n\n${allNewsDigest}`,
      claude: `Anda adalah Claude versi terbaru. Bacalah berita real-time berikut lalu jelaskan dalam 3 kalimat bahasa Indonesia yang mudah dipahami: situasi geopolitik, konflik global, dan pergerakan harga minyak (Oil) saat ini tentang apa, serta dampaknya ke sentimen risiko dunia dan Emas:\n\n${allNewsDigest}`,
      nvidia: `Anda adalah NVIDIA Cabang Data (AI #4) untuk GenZ Forex. Ringkas dalam 3 kalimat bahasa Indonesia yang jelas seluruh berita yang baru diambil dari Forex Factory, CME, Bloomberg, Oil, dan Crypto:\n\n${allNewsDigest}`,
    };

    const [res1, res2, res3, res4] = await Promise.all([
      runWithFailover("gemini", prompts.gemini),
      runWithFailover("gpt", prompts.gpt),
      runWithFailover("claude", prompts.claude),
      runWithFailover("nvidia", prompts.nvidia),
    ]);

    const results = [res1, res2, res3, res4];
    results.forEach((r, idx) => {
      state.aiSlides[idx].aboutNews = r.text;
      state.aiSlides[idx].engineUsed = r.engine;
      state.aiSlides[idx].keyStatus = r.note;
    });

    const translateItemsToIndo = async (itemsList) => {
      if (!itemsList.length) return itemsList;
      const rawJson = JSON.stringify(
        itemsList.slice(0, 3).map((x) => ({ title: x.title, summary: x.summary }))
      );
      const trPrompt = `Terjemahkan judul dan ringkasan berita finansial berikut ke Bahasa Indonesia yang natural dan jelas untuk trader. Balas HANYA JSON array [{"title":"...","summary":"..."}]:\n${rawJson}`;

      let trRes = await tryGeminiPool(pools.gemini, trPrompt, 420);
      if (!trRes.ok) {
        trRes = await tryNvidiaPool(
          pools.nvidia,
          ["meta/llama-3.3-70b-instruct", "nvidia/llama-3.1-nemotron-70b-instruct"],
          "Terjemahkan JSON berita finansial ke Bahasa Indonesia. Balas HANYA JSON array.",
          trPrompt,
          420
        );
      }
      if (!trRes.ok) trRes = await tryOpenAiPool(pools.openai, trPrompt, 420);
      if (!trRes.ok) trRes = await tryClaudePool(pools.claude, trPrompt, 420);
      if (!trRes.ok) trRes = await tryExtraPool(pools, trPrompt, 420);

      if (trRes.ok) {
        try {
          const m = trRes.text.match(/\[[\s\S]*\]/);
          if (m) {
            const arr = JSON.parse(m[0]);
            return itemsList.slice(0, 3).map((orig, i) => ({
              ...orig,
              title: arr[i]?.title || orig.title,
              summary: arr[i]?.summary || orig.summary,
            }));
          }
        } catch (_) {}
      }
      return itemsList.slice(0, 3);
    };

    const [indoMacro, indoGlobal] = await Promise.all([
      translateItemsToIndo(feeds.macroItems),
      translateItemsToIndo(feeds.globalItems),
    ]);

    state.aiSlides[0].items = indoMacro;
    state.aiSlides[1].items = [...indoMacro.slice(1, 3), ...indoGlobal.slice(0, 1)];
    state.aiSlides[2].items = indoGlobal;
    state.aiSlides[3].items = [indoMacro[0], indoGlobal[0], indoMacro[1]].filter(Boolean);

    const fourReports = state.aiSlides
      .map((s, idx) => `Slide ${idx + 1} (${s.aiName}): ${s.aboutNews}`)
      .join("\n\n");

    const masterPrompt = `Berdasarkan data berita real-time dan laporan 4 AI berikut:\n${fourReports}\n\nData Berita Asli:\n${allNewsDigest}\n\nBertindaklah sebagai 2 Cabang AI NVIDIA (Nemotron Ultra 253B + Super 49B v1.5) yang meluruskan dan menyatukan semua data. Hasilkan JSON persis dengan struktur ini dalam bahasa Indonesia yang super jelas:\n{\n  "usdDirection": "BULLISH atau BEARISH atau NEUTRAL",\n  "usdVerdict": "GOOD FOR USD (Menguat) atau BAD FOR USD (Melemah) atau NETRAL / MIXED",\n  "usdReason": "Alasan 1 kalimat singkat kenapa Good/Bad for USD",\n  "goldDirection": "BULLISH atau BEARISH atau NEUTRAL",\n  "goldVerdict": "GOOD FOR GOLD (Naik) atau BAD FOR GOLD (Turun) atau NETRAL / MIXED",\n  "goldReason": "Alasan 1 kalimat singkat kenapa Good/Bad for Gold",\n  "majorEvents": [\n    {\n      "event": "Nama news besar yang terdeteksi (misal CPI / PPI / NFP / PMI / FOMC / Fed)",\n      "usdImpact": "GOOD FOR USD atau BAD FOR USD atau MENUNGGU RILIS",\n      "goldImpact": "GOOD FOR GOLD atau BAD FOR GOLD atau MENUNGGU RILIS",\n      "note": "Penjelasan singkat 1 kalimat angka/dampak berita ini"\n    }\n  ],\n  "unifiedSummary": "Ringkasan akhir terpadu 4 poin singkat (Kondisi Dunia & Geopolitik/Oil, Arah USD & Suku Bunga, Arah Emas & Forex/Crypto, Kesimpulan Praktis) untuk pengguna yang malas membaca berita panjang."\n}`;

    let masterRes = await tryNvidiaPool(
      pools.nvidia,
      [
        "nvidia/llama-3.1-nemotron-ultra-253b-v1",
        "nvidia/llama-3.3-nemotron-super-49b-v1.5",
        "meta/llama-3.3-70b-instruct",
      ],
      "Anda adalah 2 Cabang AI NVIDIA untuk GenZ Forex. Balas HANYA JSON valid tanpa markdown.",
      masterPrompt,
      780
    );

    if (!masterRes.ok) masterRes = await tryGeminiPool(pools.gemini, masterPrompt, 780);
    if (!masterRes.ok) masterRes = await tryOpenAiPool(pools.openai, masterPrompt, 780);
    if (!masterRes.ok) masterRes = await tryClaudePool(pools.claude, masterPrompt, 780);
    if (!masterRes.ok) masterRes = await tryExtraPool(pools, masterPrompt, 780);

    const jam = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

    if (masterRes.ok) {
      try {
        const match = masterRes.text.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          state.masterSlide.status = `Update ${jam} WIB • ${masterRes.engine}`;
          if (parsed.usdDirection) state.masterSlide.usdDirection = String(parsed.usdDirection).toUpperCase();
          if (parsed.usdVerdict) state.masterSlide.usdVerdict = parsed.usdVerdict;
          if (parsed.usdReason) state.masterSlide.usdReason = parsed.usdReason;
          if (parsed.goldDirection) state.masterSlide.goldDirection = String(parsed.goldDirection).toUpperCase();
          if (parsed.goldVerdict) state.masterSlide.goldVerdict = parsed.goldVerdict;
          if (parsed.goldReason) state.masterSlide.goldReason = parsed.goldReason;
          if (Array.isArray(parsed.majorEvents) && parsed.majorEvents.length) {
            state.masterSlide.majorEvents = parsed.majorEvents.slice(0, 4);
          }
          if (parsed.unifiedSummary) {
            state.masterSlide.unifiedSummary = parsed.unifiedSummary;
          }
        }
      } catch (_) {
        Object.assign(state.masterSlide, buildDeterministicMaster(feeds));
        state.masterSlide.status = `Update ${jam} WIB • Auto-Synthesizer`;
      }
    } else {
      Object.assign(state.masterSlide, buildDeterministicMaster(feeds));
      state.masterSlide.status = `Update ${jam} WIB • Macro Engine`;
    }

    state.lastUpdatedTs = Date.now();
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

    const jamStr = state.lastUpdatedTs
      ? new Date(state.lastUpdatedTs).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB"
      : "Auto 1 Jam";

    const sourcesHtml = (
      state.feedSourcesActive.length
        ? state.feedSourcesActive
        : ["Forex Factory", "CME Group", "Bloomberg", "Oil & Geopolitik", "Crypto", "USD & Gold"]
    )
      .map((s) => `<span class="gfxc-source-chip">${escapeHtml(s)}</span>`)
      .join("");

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
        const fallbackList = idx % 2 === 0 ? state.rawMacroNews.slice(0, 3) : state.rawGlobalNews.slice(0, 3);
        const cardsList = slide.items && slide.items.length ? slide.items : fallbackList;

        return `
          <section class="gfxc-news-slide">
            <div class="gfxc-slide-head">
              <div>
                <div class="gfxc-slide-title">${escapeHtml(slide.aiName)}</div>
                <div class="gfxc-slide-sub">Update otomatis 1 jam (${escapeHtml(jamStr)}) • Geser ke samping →</div>
              </div>
              <span class="gfxc-ai-filter-pill">${escapeHtml(slide.roleBadge)}</span>
            </div>

            <div class="gfxc-source-strip">${sourcesHtml}</div>

            <div class="gfxc-ai-about-box">
              <div class="gfxc-ai-about-label">
                <span>Ringkasan ${escapeHtml(slide.aiName)} — Berita Tentang Apa:</span>
                ${slide.engineUsed ? `<span style="opacity:0.85;">${escapeHtml(slide.engineUsed)}</span>` : ""}
              </div>
              <div class="gfxc-ai-about-text">${escapeHtml(slide.aboutNews)}</div>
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
          <div class="gfxc-major-note">${escapeHtml(ev.note)}</div>
        </div>
      `
      )
      .join("");

    const masterSlideHtml = `
      <section class="gfxc-news-slide">
        <div class="gfxc-slide-head">
          <div>
            <div class="gfxc-slide-title">Perkumpulan Data &amp; 2 Cabang NVIDIA</div>
            <div class="gfxc-slide-sub">${escapeHtml(state.masterSlide.status)}</div>
          </div>
          <button id="gfxc-refresh-news-ai" class="gfxc-run-ai-btn" ${state.loading ? "disabled" : ""}>
            ${state.loading ? "Menyatukan..." : "Perbarui"}
          </button>
        </div>

        <div class="gfxc-direction-grid">
          <div class="gfxc-dir-card ${getDirClass(state.masterSlide.usdDirection)}">
            <div class="gfxc-dir-asset">ARAH DOLAR AS (USD / DXY)</div>
            <div class="gfxc-dir-verdict">${escapeHtml(state.masterSlide.usdVerdict)}</div>
            <div class="gfxc-dir-reason">${escapeHtml(state.masterSlide.usdReason)}</div>
          </div>
          <div class="gfxc-dir-card ${getDirClass(state.masterSlide.goldDirection)}">
            <div class="gfxc-dir-asset">ARAH EMAS (XAU/USD)</div>
            <div class="gfxc-dir-verdict">${escapeHtml(state.masterSlide.goldVerdict)}</div>
            <div class="gfxc-dir-reason">${escapeHtml(state.masterSlide.goldReason)}</div>
          </div>
        </div>

        <div class="gfxc-major-events-box">
          <div style="font-size:10px;font-weight:800;letter-spacing:0.3px;color:#fcd34d;">
            DETEKSI NEWS BESAR (CPI • PPI • NFP • PMI • FOMC)
          </div>
          ${majorEventsHtml}
        </div>

        <div id="gfxc-nvidia-final-summary" class="gfxc-nvidia-master-slot">
          <div class="gfxc-nvidia-header">
            <span class="gfxc-nvidia-badge">2 CABANG AI NVIDIA • KESIMPULAN TERPADU</span>
            <span style="font-size:9.5px;opacity:0.82;">Nemotron Ultra 253B + Super 49B v1.5</span>
          </div>
          <div class="gfxc-nvidia-final-text">${escapeHtml(state.masterSlide.unifiedSummary)}</div>
        </div>
      </section>
    `;

    root.innerHTML = `
      <div class="gfxc-news-track" aria-label="Slide Berita 4 Plus 1 AI">
        ${fourAiSlidesHtml}
        ${masterSlideHtml}
      </div>
    `;

    const btn = root.querySelector("#gfxc-refresh-news-ai");
    if (btn) {
      btn.onclick = () => runHourlySixAiUpdate(true);
    }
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

      if (touchesHeaderOrNav || touchesOtherTabs) {
        break;
      }
      candidate = parent;
    }

    return candidate;
  }

  function mountNewsCarouselSafely() {
    if (isMounting) return;
    isMounting = true;

    try {
      const newsPanel = findNewsContainer();
      if (!newsPanel) return;

      newsPanel.setAttribute("data-gfxc-news-host", "1");

      Array.from(newsPanel.children).forEach((child) => {
        if (child.id !== CAROUSEL_ID && child.style.display !== "none") {
          child.style.display = "none";
        }
      });

      if (!newsPanel.querySelector(`#${CAROUSEL_ID}`)) {
        newsPanel.style.paddingTop = "6px";
        newsPanel.style.paddingBottom = "84px";
        newsPanel.style.boxSizing = "border-box";

        const container = document.createElement("div");
        container.id = CAROUSEL_ID;
        newsPanel.appendChild(container);
        renderCarouselContent();
      }

      if (newsPanel.offsetParent !== null) {
        if (
          hasPendingSummaries() ||
          !state.lastUpdatedTs ||
          Date.now() - state.lastUpdatedTs >= ONE_HOUR_MS
        ) {
          runHourlySixAiUpdate(false);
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

    const observer = new MutationObserver(() => {
      if (!isMounting) {
        mountNewsCarouselSafely();
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style", "class", "hidden"],
    });

    setInterval(() => {
      runHourlySixAiUpdate(true);
    }, ONE_HOUR_MS);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
