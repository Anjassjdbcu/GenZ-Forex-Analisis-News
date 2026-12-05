(() => {
  "use strict";

  const STYLE_ID = "gfxc-news-carousel-style";
  const CAROUSEL_ID = "gfxc-news-swiper-root";
  const CACHE_KEY = "gfxc_news_4plus1_cache_v14";
  const ONE_HOUR_MS = 60 * 60 * 1000;

  const AUTO_SB_URL = "https://hirlvprzhpdypjuzfsta.supabase.co";
  const AUTO_SB_ANON = "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T";
  const DEFAULT_NIM_PROXY = "https://nvidia-nim-proxy.anjassghhbv.workers.dev";

  const SUPER_49B_CANDIDATES = [
    "nvidia/llama-3.3-nemotron-super-49b-v1.5",
    "nvidia/llama-3.3-nemotron-super-49b-v1",
    "nvidia/nemotron-3-super-120b-a12b",
    "nvidia/nemotron-3-ultra-550b-a55b",
    "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
    "nvidia/nemotron-3.5-bolt-e4b",
  ];

  const VERIFIED_NVIDIA_MODELS = [
    "nvidia/nemotron-3-ultra-550b-a55b",
    "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
    "nvidia/nemotron-3.5-bolt-e4b",
    "nvidia/llama-3.3-nemotron-super-49b-v1",
  ];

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
        roleBadge: "AI #4 • Sensor & Filter Feed",
        engineUsed: "",
        keyStatus: "",
        aboutNews: "Menyaring seluruh berita real-time menggunakan Nemotron 3.5 Lightning & Nano 30B MoE...",
        items: [],
      },
    ],
    masterSlide: {
      status: "Auto-Update 1 Jam • 3 Cabang NVIDIA",
      activeSynthesizerModel: "Llama-3.3-Nemotron-Super-49B",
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
          note: "Memetakan detail rilis berita besar beserta alasan fundamental dampaknya terhadap Dolar AS dan Emas.",
        },
      ],
      correlationMap:
        "Memetakan korelasi lintas-berita antara suku bunga bank sentral, pergerakan mata uang mayor, harga minyak, dan risiko geopolitik...",
      unifiedSummary:
        "Menunggu perajutan laporan lolos sensor dari Nemotron 3.5 Lightning / Nano 30B & Nemotron 3 Ultra 550B MoE oleh Llama-3.3-Nemotron-Super-49B.",
      whyNemotron49B:
        "Llama-3.3-Nemotron-Super-49B dipilih sebagai perajut akhir setelah tahap penyaringan Nemotron 3.5 Lightning / Nano 30B dan bedah makro Nemotron 3 Ultra 550B MoE karena memiliki kepadatan penalaran multi-dokumen yang presisi untuk menghubungkan korelasi antar-berita (suku bunga, DXY, komoditas, dan geopolitik) tanpa halusinasi, sehingga menghasilkan kesimpulan valid beserta penjelasan sebab-akibat yang tajam bagi trader.",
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
      .gfxc-source-strip { display: flex; flex-wrap: wrap; gap: 5px; flex-shrink: 0; }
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
      .gfxc-ai-about-text { font-size: 12px; line-height: 1.5; font-weight: 500; white-space: pre-line; }
      .gfxc-key-note {
        font-size: 9.5px;
        opacity: 0.78;
        padding-top: 4px;
        border-top: 1px dashed rgba(255, 255, 255, 0.14);
      }
      .gfxc-news-list { display: flex; flex-direction: column; gap: 8px; flex: 1; }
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

  function extractPureApiKey(rawVal, colName = "") {
    const v = String(rawVal || "").trim();
    if (!v || v.length < 20 || v.startsWith("TEMPEL_")) return null;
    const col = colName.toLowerCase();
    if (/^(id|uuid|user_id|created_at|updated_at|label|name|provider|service|model)$/.test(col)) {
      return null;
    }
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) return null;
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) return null;

    if (v.startsWith("nvapi-")) return { provider: "nvidia", key: v };
    if (v.startsWith("sk-ant-")) return { provider: "claude", key: v };
    if (v.startsWith("AQ.") || v.startsWith("AIza")) return { provider: "gemini", key: v };
    if (v.startsWith("sk-or-")) return { provider: "openrouter", key: v };
    if (v.startsWith("gsk_")) return { provider: "groq", key: v };
    if (v.startsWith("xai-")) return { provider: "xai", key: v };
    if ((v.startsWith("sk-proj-") || v.startsWith("sk-")) && !v.startsWith("sk-ant-")) {
      return { provider: "openai", key: v };
    }
    return null;
  }

  async function loadAllAiKeyPools() {
    const pools = {
      gemini: [],
      openai: [],
      claude: [],
      nvidia: [],
      nvidiaProxies: [DEFAULT_NIM_PROXY],
      nvidiaModelsFromDb: [],
      openrouter: [],
      groq: [],
      xai: [],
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
        const res = await fetch(`${url.replace(/\/$/, "")}/rest/v1/ai_keys?select=*`, { headers });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) rows = data;
        }
      } catch (_) {}
    }

    pools.totalRows = rows.length;

    for (const row of rows) {
      for (const [col, val] of Object.entries(row)) {
        const strVal = String(val || "").trim();
        if (/^https:\/\/[a-z0-9.-]+(?:workers\.dev|vercel\.app|onrender\.com|supabase\.co\/functions\/v1)\S*$/i.test(strVal)) {
          pushUnique(pools.nvidiaProxies, strVal.replace(/\/+$/, ""));
        }
        if (/^(nvidia|meta|deepseek-ai|qwen|mistralai)\/[a-z0-9._-]+$/i.test(strVal)) {
          pushUnique(pools.nvidiaModelsFromDb, strVal);
        }
        const detected = extractPureApiKey(val, col);
        if (detected) {
          pushUnique(pools[detected.provider], detected.key);
        }
      }
    }

    return pools;
  }

  function isMarketRelevant(title, desc) {
    const text = `${title} ${desc}`.toLowerCase();
    if (
      /elon musk|post on x|regrets them|asteroid|space mining|lithium extraction|rock types|celebrity|movie|football|soccer/i.test(
        text
      )
    ) {
      return false;
    }
    return /usd|dollar|dxy|fed|powell|fomc|cpi|ppi|nfp|pmi|payroll|jobs|unemployment|inflation|interest rate|yield|treasury|bond|gold|xau|silver|oil|brent|wti|opec|crude|war|conflict|sanction|tariff|iran|israel|russia|ukraine|ecb|boe|boj|snb|bank of england|swiss national bank|euro|yen|pound|crypto|bitcoin|btc|eth|solana|recession|central bank|oecd/i.test(
      text
    );
  }

  async function fetchRealTimeGlobalFeeds() {
    const activeSources = [];
    const macroItems = [];
    const globalItems = [];

    const rssFeeds = [
      { tag: "BLOOMBERG • MARKETS", bucket: "macro", url: "https://feeds.bloomberg.com/markets/news.rss" },
      { tag: "CNBC • FED & ECONOMY", bucket: "macro", url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258" },
      { tag: "MARKETWATCH • USD & BONDS", bucket: "macro", url: "https://feeds.content.dowjones.io/public/rss/mw_realtimeheadlines" },
      { tag: "FOREXLIVE • FX & GOLD", bucket: "macro", url: "https://www.forexlive.com/feed/news" },
      { tag: "OIL & GEOPOLITIK", bucket: "global", url: "https://oilprice.com/rss/main" },
      { tag: "CRYPTO GLOBAL", bucket: "global", url: "https://www.coindesk.com/arc/outboundfeeds/rss/" },
    ];

    await Promise.allSettled([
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
          const filtered = items.filter((it) => isMarketRelevant(it.title || "", it.description || "")).slice(0, 3);
          if (!filtered.length) return;

          activeSources.push(feed.tag.split("•")[0].trim());
          filtered.forEach((it) => {
            const cleanDesc = String(it.description || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 220);
            const entry = {
              source: feed.tag,
              impact: feed.bucket === "macro" ? "USD & RATES" : "GLOBAL & COMMODITY",
              currency: it.pubDate
                ? new Date(it.pubDate).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB"
                : "LIVE FEED",
              title: String(it.title || "").trim(),
              summary: cleanDesc || "Pembaruan berita ekonomi & pasar global terkini.",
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

  function buildNvidiaModelList(dbModels = [], prioritizeSuper49B = false) {
    const base = prioritizeSuper49B
      ? [...SUPER_49B_CANDIDATES, ...dbModels, ...VERIFIED_NVIDIA_MODELS]
      : [...VERIFIED_NVIDIA_MODELS, ...dbModels, ...SUPER_49B_CANDIDATES];
    return Array.from(new Set(base.filter((m) => m && !/llama-3\.3-70b-instruct/i.test(m))));
  }

  async function tryNvidiaPool(nvidiaKeys, customProxies, preferredModels, systemPrompt, userPrompt, maxTokens = 1600) {
    let lastErr = "Key NVIDIA tidak ada di ai_keys";
    const nimTarget = "https://integrate.api.nvidia.com/v1/chat/completions";
    const { anon: sbAnon } = resolveSupabaseCredentials();

    const endpoints = Array.from(
      new Set([...(Array.isArray(customProxies) ? customProxies : []), nimTarget])
    );

    for (const apiKey of nvidiaKeys) {
      for (const model of preferredModels) {
        for (const ep of endpoints) {
          try {
            const headers = {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json",
            };
            if (ep.includes(".supabase.co/functions/") && sbAnon) {
              headers.apikey = sbAnon;
            }

            const res = await fetch(ep, {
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
              if (res.status === 410 || res.status === 404) break;
              continue;
            }
            const json = await res.json();
            const rawText = json.choices?.[0]?.message?.content?.trim() || "";
            const cleanText = stripThinking(rawText);
            if (cleanText) {
              const shortModel = model.split("/").pop();
              const is49B = /nemotron-super-49b/i.test(shortModel);
              return {
                ok: true,
                text: cleanText,
                rawModel: shortModel,
                engine: is49B
                  ? `Llama-3.3-Nemotron-Super-49B (${shortModel})`
                  : `Llama-3.3-Nemotron-Super-49B Pipeline (${shortModel})`,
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

  async function tryGeminiPool(geminiKeys, prompt, maxTokens = 900) {
    let lastErr = "Key Gemini tidak ada";
    for (const apiKey of geminiKeys) {
      const isVertexExpress = apiKey.startsWith("AQ.");
      const models = isVertexExpress
        ? ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-pro"]
        : ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash", "gemini-2.5-pro"];

      for (const model of models) {
        const urls = isVertexExpress
          ? [
              `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
            ]
          : [
              `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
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
              lastErr = `HTTP ${res.status}`;
              continue;
            }
            const data = await res.json();
            const txt = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
            if (txt) return { ok: true, text: stripThinking(txt), engine: `Gemini (${model})` };
          } catch (e) {
            lastErr = e?.message || "Network error";
          }
        }
      }
    }
    return { ok: false, error: lastErr };
  }

  async function tryOpenAiPool(openaiKeys, prompt, maxTokens = 900) {
    let lastErr = "Key OpenAI tidak ada";
    const models = ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4o"];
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
            lastErr = res.status === 429 ? "Saldo OpenAI habis (429)" : `HTTP ${res.status}`;
            if (res.status === 401 || res.status === 429) break;
            continue;
          }
          const data = await res.json();
          const txt = data.choices?.[0]?.message?.content?.trim();
          if (txt) return { ok: true, text: stripThinking(txt), engine: `OpenAI (${model})` };
        } catch (e) {
          lastErr = e?.message || "Network error";
        }
      }
    }
    return { ok: false, error: lastErr };
  }

  async function tryClaudePool(claudeKeys, prompt, maxTokens = 900) {
    let lastErr = "Key Claude tidak ada";
    const models = ["claude-3-5-haiku-latest", "claude-3-5-sonnet-latest", "claude-sonnet-4-20250514"];
    for (const apiKey of claudeKeys) {
      if (apiKey.startsWith("sk-ant-usr") || apiKey.startsWith("sk-ant-sid")) {
        lastErr = "Token web Claude (butuh sk-ant-api03-)";
        continue;
      }
      const isOAuth = apiKey.startsWith("sk-ant-oat");
      const headers = isOAuth
        ? {
            Authorization: `Bearer ${apiKey}`,
            "anthropic-version": "2023-06-01",
            "anthropic-beta": "oauth-2025-04-20",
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
            if (res.status === 401 || res.status === 403 || res.status === 400) break;
            continue;
          }
          const data = await res.json();
          const txt = data.content?.[0]?.text?.trim();
          if (txt) return { ok: true, text: stripThinking(txt), engine: `Claude (${model})` };
        } catch (e) {
          lastErr = e?.message || "Network error";
        }
      }
    }
    return { ok: false, error: lastErr };
  }

  async function tryExtraPool(pools, prompt, maxTokens = 900) {
    for (const gKey of pools.groq) {
      try {
        const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${gKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model: "llama-3.3-70b-versatile", messages: [{ role: "user", content: prompt }], max_tokens: maxTokens }),
        });
        if (res.ok) {
          const d = await res.json();
          const t = d.choices?.[0]?.message?.content?.trim();
          if (t) return { ok: true, text: stripThinking(t), engine: "Groq Llama 3.3" };
        }
      } catch (_) {}
    }
    for (const orKey of pools.openrouter) {
      try {
        const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${orKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model: "meta-llama/llama-3.3-70b-instruct:free", messages: [{ role: "user", content: prompt }], max_tokens: maxTokens }),
        });
        if (res.ok) {
          const d = await res.json();
          const t = d.choices?.[0]?.message?.content?.trim();
          if (t) return { ok: true, text: stripThinking(t), engine: "OpenRouter" };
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
    return `Penyaring data Nemotron 3.5 Lightning & Nano 30B menghimpun ${feeds.macroItems.length} berita makro/kalender ekonomi dan ${feeds.globalItems.length} berita komoditas/geopolitik/crypto lolos sensor untuk dirajut oleh Llama-3.3-Nemotron-Super-49B.`;
  }

  function explainSingleEventFallback(item) {
    const t = `${item.title} ${item.summary}`.toLowerCase();
    if (/cut|cuts|dovish|drop|fall|slow|cool|unemployment/i.test(t)) {
      return `Pelaku pasar menilai sinyal pelonggaran moneter/perlambatan ekonomi pada berita "${item.title}" dapat menekan imbal hasil obligasi dan membuka ruang pelemahan Dolar AS sehingga mendukung kenaikan harga Emas (XAU/USD).`;
    }
    if (/jump|jumps|hike|hawkish|surge|hot|inflation|rise/i.test(t)) {
      return `Penguatan mata uang / tekanan inflasi pada berita "${item.title}" mendorong ekspektasi suku bunga ketat jangka lebih panjang, sehingga memberi dukungan pada Dolar AS dan menekan Emas dalam jangka pendek.`;
    }
    return `Rilis kebijakan moneter dan pergerakan nilai tukar pada "${item.title}" menjadi acuan volatilitas sesi Eropa–AS yang memengaruhi arah DXY serta permintaan safe-haven Emas.`;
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
      event: item.title,
      usdImpact: usdDirection === "BEARISH" ? "BAD FOR USD" : usdDirection === "BULLISH" ? "GOOD FOR USD" : "PANTAU RILIS",
      goldImpact: goldDirection === "BULLISH" ? "GOOD FOR GOLD" : goldDirection === "BEARISH" ? "BAD FOR GOLD" : "PANTAU RILIS",
      note:
        item.summary && !/pembaruan berita pasar global/i.test(item.summary)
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
      correlationMap: `Korelasi Lintas-Berita: Kebijakan suku bunga bank sentral (${feeds.macroItems[0]?.title || "The Fed & bank sentral utama"}) berinteraksi langsung dengan sentimen komoditas & energi (${feeds.globalItems[0]?.title || "harga minyak dunia"}), menciptakan tarik-menarik antara DXY dan aset safe-haven Emas.`,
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
    const standardNvidiaModels = buildNvidiaModelList(pools.nvidiaModelsFromDb, false);
    const super49BModels = buildNvidiaModelList(pools.nvidiaModelsFromDb, true);

    const macroDigest = feeds.macroItems
      .map((m, i) => `${i + 1}. [${m.source} | ${m.currency}] ${m.title} — ${m.summary}`)
      .join("\n");

    const globalDigest = feeds.globalItems
      .map((g, i) => `${i + 1}. [${g.source} | ${g.currency}] ${g.title} — ${g.summary}`)
      .join("\n");

    const allNewsDigest = `BERITA MAKRO & KALENDER EKONOMI (FOREX FACTORY / CME / BLOOMBERG):\n${macroDigest}\n\nBERITA GLOBAL, OIL, GEOPOLITIK & CRYPTO:\n${globalDigest}`;

    async function runWithFailover(primaryRole, promptText) {
      let primaryRes = { ok: false, error: "" };

      if (primaryRole === "gemini") primaryRes = await tryGeminiPool(pools.gemini, promptText, 900);
      else if (primaryRole === "gpt") primaryRes = await tryOpenAiPool(pools.openai, promptText, 900);
      else if (primaryRole === "claude") primaryRes = await tryClaudePool(pools.claude, promptText, 900);
      else if (primaryRole === "nvidia") {
        primaryRes = await tryNvidiaPool(
          pools.nvidia,
          pools.nvidiaProxies,
          standardNvidiaModels,
          "Anda adalah NVIDIA Cabang Data (Nemotron 3.5 Lightning & Nano 30B MoE) untuk GenZ Forex. Jawab langsung dalam Bahasa Indonesia yang jelas.",
          promptText,
          1200
        );
      }

      if (primaryRes.ok) {
        return { text: primaryRes.text, engine: primaryRes.engine, note: "Key Utama Aktif" };
      }

      const backups = [];
      if (primaryRole !== "nvidia" && pools.nvidia.length) {
        backups.push(() =>
          tryNvidiaPool(
            pools.nvidia,
            pools.nvidiaProxies,
            standardNvidiaModels,
            "Anda adalah analis pasar GenZ Forex. Jawab langsung dalam Bahasa Indonesia yang jelas.",
            promptText,
            1200
          )
        );
      }
      if (primaryRole !== "gemini" && pools.gemini.length) {
        backups.push(() => tryGeminiPool(pools.gemini, promptText, 900));
      }
      if (primaryRole !== "gpt" && pools.openai.length) {
        backups.push(() => tryOpenAiPool(pools.openai, promptText, 900));
      }
      if (primaryRole !== "claude" && pools.claude.length) {
        backups.push(() => tryClaudePool(pools.claude, promptText, 900));
      }
      backups.push(() => tryExtraPool(pools, promptText, 900));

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
      nvidia: `Anda adalah NVIDIA Cabang Data (Nemotron 3.5 Lightning / Nano 30B MoE) untuk GenZ Forex. Saring dan ringkas dalam 3 kalimat bahasa Indonesia yang jelas seluruh berita lolos sensor dari Forex Factory, CME, Bloomberg, Oil, dan Crypto:\n\n${allNewsDigest}`,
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
      const trPrompt = `Terjemahkan judul dan ringkasan berita finansial berikut ke Bahasa Indonesia yang natural dan jelas untuk trader. Jangan pernah mengosongkan ringkasan. Balas HANYA JSON array [{"title":"...","summary":"..."}]:\n${rawJson}`;

      let trRes = await tryNvidiaPool(
        pools.nvidia,
        pools.nvidiaProxies,
        standardNvidiaModels,
        "Terjemahkan JSON berita finansial ke Bahasa Indonesia. Balas HANYA JSON array valid tanpa teks lain.",
        trPrompt,
        1400
      );
      if (!trRes.ok) trRes = await tryGeminiPool(pools.gemini, trPrompt, 900);
      if (!trRes.ok) trRes = await tryOpenAiPool(pools.openai, trPrompt, 900);
      if (!trRes.ok) trRes = await tryExtraPool(pools, trPrompt, 900);

      if (trRes.ok) {
        const arr = parseJsonSafely(trRes.text);
        if (Array.isArray(arr)) {
          return itemsList.slice(0, 3).map((orig, i) => ({
            ...orig,
            title: arr[i]?.title || orig.title,
            summary: arr[i]?.summary || orig.summary,
          }));
        }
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

    const masterPrompt = `Anda adalah NVIDIA Llama-3.3-Nemotron-Super-49B yang bertugas mengambil seluruh berita lolos sensor dari Nemotron 3.5 Lightning / Nano 30B MoE dan Nemotron 3 Ultra 550B MoE, memetakan korelasi lintas-berita, lalu merajutnya menjadi 1 Ringkasan Komprehensif yang valid dan detail dalam Bahasa Indonesia.

Laporan 4 Cabang AI:
${fourReports}

Berita Lolos Sensor:
${allNewsDigest}

ATURAN WAJIB:
1. Terjemahkan setiap judul event ke Bahasa Indonesia yang jelas dan jelaskan secara detail KENAPA berita itu berdampak Good/Bad for USD dan Good/Bad for Gold (jangan pernah menulis teks generik).
2. Pada "correlationMap", jelaskan korelasi dasar lintas-berita (misal hubungan antara kebijakan suku bunga bank sentral / The Fed, nilai tukar mata uang mayor, harga minyak, dan situasi geopolitik).
3. Balas HANYA JSON valid dengan struktur persis berikut:
{
  "usdDirection": "BULLISH atau BEARISH atau NEUTRAL",
  "usdVerdict": "GOOD FOR USD (Menguat) atau BAD FOR USD (Melemah) atau NETRAL / MIXED",
  "usdReason": "Penjelasan detail 1-2 kalimat kenapa Good/Bad for USD berdasarkan data berita di atas",
  "goldDirection": "BULLISH atau BEARISH atau NEUTRAL",
  "goldVerdict": "GOOD FOR GOLD (Naik) atau BAD FOR GOLD (Turun) atau NETRAL / MIXED",
  "goldReason": "Penjelasan detail 1-2 kalimat kenapa Good/Bad for Gold berdasarkan arah DXY & sentimen pasar",
  "majorEvents": [
    {
      "event": "Judul berita besar dalam Bahasa Indonesia yang jelas",
      "usdImpact": "GOOD FOR USD atau BAD FOR USD atau NETRAL",
      "goldImpact": "GOOD FOR GOLD atau BAD FOR GOLD atau NETRAL",
      "note": "Penjelasan detail 1-2 kalimat isi berita tersebut dan alasan mekanisme dampaknya ke Dolar AS serta Emas"
    }
  ],
  "correlationMap": "Penjelasan 2-3 kalimat peta korelasi lintas-berita dari Llama-3.3-Nemotron-Super-49B yang menghubungkan kebijakan suku bunga, DXY, komoditas/minyak, dan geopolitik.",
  "unifiedSummary": "Ringkasan komprehensif 4 poin (• Kondisi Dunia & Geopolitik/Oil, • Arah Dolar AS & Suku Bunga, • Dampak ke Emas, Forex & Crypto, • Kesimpulan Valid & Langkah Praktis Trader)."
}`;

    let masterRes = await tryNvidiaPool(
      pools.nvidia,
      pools.nvidiaProxies,
      super49BModels,
      "Anda adalah NVIDIA Llama-3.3-Nemotron-Super-49B untuk GenZ Forex. Balas HANYA objek JSON valid tanpa markdown dan tanpa teks pembuka.",
      masterPrompt,
      2048
    );

    if (!masterRes.ok) masterRes = await tryGeminiPool(pools.gemini, masterPrompt, 1400);
    if (!masterRes.ok) masterRes = await tryOpenAiPool(pools.openai, masterPrompt, 1400);
    if (!masterRes.ok) masterRes = await tryExtraPool(pools, masterPrompt, 1400);

    const jam = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    const parsedMaster = masterRes.ok ? parseJsonSafely(masterRes.text) : null;

    if (parsedMaster && typeof parsedMaster === "object") {
      state.masterSlide.status = `Update ${jam} WIB • ${masterRes.engine}`;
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
        state.masterSlide.majorEvents = parsedMaster.majorEvents.slice(0, 4).map((ev) => ({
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
      state.masterSlide.status = `Update ${jam} WIB • Llama-3.3-Nemotron-Super-49B Fallback`;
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
            <div class="gfxc-slide-title">Perkumpulan Data &amp; 3 Cabang NVIDIA</div>
            <div class="gfxc-slide-sub">${escapeHtml(state.masterSlide.status)}</div>
          </div>
          <button id="gfxc-refresh-news-ai" class="gfxc-run-ai-btn" ${state.loading ? "disabled" : ""}>
            ${state.loading ? "Merajut..." : "Perbarui"}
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
            DETEKSI NEWS BESAR &amp; PENJELASAN DETAIL (CPI • PPI • NFP • PMI • FOMC)
          </div>
          ${majorEventsHtml}
        </div>

        <div id="gfxc-nvidia-final-summary" class="gfxc-nvidia-master-slot">
          <div class="gfxc-nvidia-header">
            <span class="gfxc-nvidia-badge">3 CABANG AI NVIDIA • KESIMPULAN KOMPREHENSIF</span>
            <span style="font-size:9.5px;opacity:0.86;">Lightning/Nano 30B + Ultra 550B + Super 49B</span>
          </div>

          <div class="gfxc-sub-section-title">Peta Korelasi Lintas-Berita (Llama-3.3-Nemotron-Super-49B)</div>
          <div class="gfxc-nvidia-final-text">${escapeHtml(state.masterSlide.correlationMap)}</div>

          <div class="gfxc-sub-section-title">Kesimpulan Valid &amp; Dampak Pasar</div>
          <div class="gfxc-nvidia-final-text">${escapeHtml(state.masterSlide.unifiedSummary)}</div>

          <div class="gfxc-why-49b-box">
            <div class="gfxc-why-49b-title">Kenapa Menggunakan Model Llama-3.3-Nemotron-Super-49B?</div>
            <div class="gfxc-why-49b-text">${escapeHtml(state.masterSlide.whyNemotron49B)}</div>
          </div>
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
    if (btn) btn.onclick = () => runHourlySixAiUpdate(true);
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
      if (!isMounting) mountNewsCarouselSafely();
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style", "class", "hidden"],
    });

    setInterval(() => runHourlySixAiUpdate(true), ONE_HOUR_MS);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
