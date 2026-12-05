(() => {
  "use strict";

  const STYLE_ID = "gfxc-news-carousel-style";
  const CAROUSEL_ID = "gfxc-news-swiper-root";
  const CACHE_KEY = "gfxc_news_4plus1_cache_v6";
  const ONE_HOUR_MS = 60 * 60 * 1000;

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
        title: "Menarik Data CPI, PPI, NFP, PMI & FOMC Real-Time...",
        summary: "Mengambil jadwal serta angka aktual/forecast kalender ekonomi AS dan ekspektasi suku bunga CME FedWatch.",
      },
      {
        source: "BLOOMBERG • MARKETWATCH",
        impact: "USD & YIELDS",
        currency: "US10Y • DXY",
        title: "Memantau Pergerakan Dolar AS & Imbal Hasil Obligasi...",
        summary: "Menyaring berita ekonomi utama penggerak DXY dan pasangan mata uang mayor.",
      },
    ],
    rawGlobalNews: [
      {
        source: "OIL • GEOPOLITIK & KONFLIK",
        impact: "GLOBAL RISK",
        currency: "WTI • BRENT • GOLD",
        title: "Memantau Konflik Geopolitik & Harga Minyak Dunia...",
        summary: "Menyaring berita geopolitik, ketegangan kawasan, dan dampaknya ke aset safe-haven Emas.",
      },
      {
        source: "CRYPTO • COMMODITIES",
        impact: "MARKET PULSE",
        currency: "BTC • ETH • XAU",
        title: "Memantau Pasar Crypto & Komoditas Global...",
        summary: "Menghubungkan sentimen risk-on / risk-off global dengan crypto dan komoditas.",
      },
    ],
    aiSlides: [
      {
        id: "gemini",
        aiName: "Gemini 4 Hydrogen",
        roleBadge: "AI #1 • Makro, USD & Emas",
        aboutNews: "Sedang membaca berita real-time dan meringkas inti berita makro, kebijakan The Fed, serta dampaknya ke Dolar AS dan Emas...",
        items: [],
      },
      {
        id: "gpt",
        aiName: "GPT-6 Astra",
        roleBadge: "AI #2 • Forex, Crypto & Volatilitas",
        aboutNews: "Sedang membaca berita real-time dan meringkas inti berita penggerak volatilitas Forex, Crypto, dan Komoditas...",
        items: [],
      },
      {
        id: "claude",
        aiName: "Claude Latest",
        roleBadge: "AI #3 • Geopolitik, Konflik & Oil",
        aboutNews: "Sedang membaca berita real-time dan meringkas inti berita geopolitik, konflik global, harga minyak, dan risiko pasar...",
        items: [],
      },
      {
        id: "nvidia_reader",
        aiName: "NVIDIA Cabang Data",
        roleBadge: "AI #4 • Penyaring Feed Global",
        aboutNews: "Sedang menyaring seluruh berita dari Forex Factory, CME Group, Bloomberg, Oil, dan Crypto...",
        items: [],
      },
    ],
    masterSlide: {
      status: "Auto-Update 1 Jam • 6 AI",
      usdVerdict: "NETRAL • MENUNGGU DATA",
      usdDirection: "NEUTRAL", // BULLISH | BEARISH | NEUTRAL
      usdReason: "Menyelaraskan data CPI, PPI, NFP, PMI, FOMC & pernyataan The Fed...",
      goldVerdict: "NETRAL • MENUNGGU DATA",
      goldDirection: "NEUTRAL", // BULLISH | BEARISH | NEUTRAL
      goldReason: "Menyelaraskan arah DXY, imbal hasil obligasi AS, dan sentimen geopolitik/emas...",
      majorEvents: [
        {
          event: "CPI / PPI / NFP / PMI / FOMC",
          usdImpact: "CEK OTOMATIS",
          goldImpact: "CEK OTOMATIS",
          note: "Otomatis mendeteksi rilis berita besar dan menentukan apakah Good/Bad for USD serta Good/Bad for Gold.",
        },
      ],
      unifiedSummary:
        "Wadah perkumpulan data aktif. 2 Cabang AI terbaik NVIDIA (Nemotron Ultra 253B & Nemotron Super 49B v1.5) akan meluruskan dan menyatukan seluruh ringkasan dari Slide 1 (Gemini 4 Hydrogen), Slide 2 (GPT-6 Astra), Slide 3 (Claude Latest), dan Slide 4 (NVIDIA Cabang Data) di sini.",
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

      /* 4 + 1 Slide geser horizontal full layar tanpa scrollbar & tanpa angka 1/5 */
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

      /* Kotak Ringkasan "Berita Tentang Apa" per AI */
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
      }

      .gfxc-ai-about-text {
        font-size: 12px;
        line-height: 1.5;
        font-weight: 500;
        white-space: pre-line;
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

      /* Slide +1: Kotak Arah USD & Emas Otomatis */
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

      /* Daftar News Besar (CPI, PPI, NFP, PMI, FOMC) */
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

      /* Wadah Penyatuan 2 Cabang NVIDIA */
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

  function getSbClient() {
    if (window.GenzDB?.sb) return window.GenzDB.sb;
    if (window.supabaseClient) return window.supabaseClient;
    if (window.sb && typeof window.sb.auth === "object") return window.sb;
    if (window.supabase?.createClient && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
      return window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
    }
    return null;
  }

  async function waitForSupabase(maxMs = 7000) {
    const start = Date.now();
    while (Date.now() - start < maxMs) {
      const sb = getSbClient();
      if (sb) return sb;
      await new Promise((r) => setTimeout(r, 150));
    }
    return null;
  }

  async function loadAiKeys() {
    const sb = await waitForSupabase();
    const keys = {};
    if (!sb) return keys;
    try {
      const { data } = await sb.from("ai_keys").select("id, api_key");
      if (Array.isArray(data)) {
        data.forEach((row) => {
          if (row.id && row.api_key && !String(row.api_key).startsWith("TEMPEL_")) {
            keys[row.id] = String(row.api_key).trim();
          }
        });
      }
    } catch (_) {}
    return keys;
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
        try {
          const proxyUrl =
            "https://api.allorigins.win/raw?url=" +
            encodeURIComponent("https://nfs.faireconomy.media/ff_calendar_thisweek.json");
          const res = await fetch(proxyUrl);
          if (!res.ok) return;
          const events = await res.json();
          if (!Array.isArray(events)) return;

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
                summary: `Actual: ${ev.actual || "Menunggu"} | Forecast: ${ev.forecast || "-"} | Previous: ${ev.previous || "-"}`,
              });
            });
          }
        } catch (_) {}
      })(),

      ...rssFeeds.map(async (feed) => {
        try {
          const apiUrl = "https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(feed.url);
          const res = await fetch(apiUrl);
          if (!res.ok) return;
          const json = await res.json();
          const items = Array.isArray(json.items) ? json.items.slice(0, 3) : [];
          if (!items.length) return;

          activeSources.push(feed.tag.split("•")[0].trim());
          items.forEach((it) => {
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

  async function callNvidiaBranch(nvidiaSingleKey, models, systemPrompt, userPrompt, maxTokens = 550) {
    for (const model of models) {
      try {
        const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${nvidiaSingleKey}`,
            "Content-Type": "application/json",
          },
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
        if (!res.ok) continue;
        const json = await res.json();
        const text = json.choices?.[0]?.message?.content?.trim();
        if (text) return text;
      } catch (_) {}
    }
    return "";
  }

  async function callGemini4Hydrogen(apiKey, prompt) {
    const models = [
      "gemini-4-hydrogen",
      "gemini-3.5-pro",
      "gemini-2.5-pro",
      "gemini-2.5-flash",
      "gemini-2.0-flash",
    ];
    for (const model of models) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
            }),
          }
        );
        if (!res.ok) continue;
        const data = await res.json();
        const txt = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (txt) return txt;
      } catch (_) {}
    }
    return "";
  }

  async function callGpt6Astra(apiKey, prompt) {
    const models = ["gpt-6-astra", "gpt-5", "gpt-4.1-mini", "gpt-4o-mini", "gpt-4o"];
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
            max_tokens: 280,
          }),
        });
        if (!res.ok) continue;
        const data = await res.json();
        const txt = data.choices?.[0]?.message?.content?.trim();
        if (txt) return txt;
      } catch (_) {}
    }
    return "";
  }

  async function callClaudeLatest(apiKey, prompt) {
    const models = [
      "claude-sonnet-4-6",
      "claude-opus-4-6",
      "claude-3-5-sonnet-latest",
      "claude-3-5-haiku-latest",
      "claude-3-haiku-20240307",
    ];
    for (const model of models) {
      try {
        const res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
            "anthropic-dangerous-direct-browser-access": "true",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            max_tokens: 280,
            messages: [{ role: "user", content: prompt }],
          }),
        });
        if (!res.ok) continue;
        const data = await res.json();
        const txt = data.content?.[0]?.text?.trim();
        if (txt) return txt;
      } catch (_) {}
    }
    return "";
  }

  function hasPendingSummaries() {
    return state.aiSlides.some((s) => /sedang membaca|sedang menyaring/i.test(s.aboutNews));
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

    const [keys, feeds] = await Promise.all([loadAiKeys(), fetchRealTimeGlobalFeeds()]);
    const geminiKey = keys.gemini_api_key || "";
    const openaiKey = keys.openai_api_key || "";
    const claudeKey = keys.claude_api_key || "";
    const nvidiaSingleKey = keys.nvidia_api_key || "";

    const macroDigest = feeds.macroItems
      .map((m, i) => `${i + 1}. [${m.source} | ${m.currency}] ${m.title} — ${m.summary}`)
      .join("\n");

    const globalDigest = feeds.globalItems
      .map((g, i) => `${i + 1}. [${g.source} | ${g.currency}] ${g.title} — ${g.summary}`)
      .join("\n");

    const allNewsDigest = `BERITA MAKRO & KALENDER EKONOMI (FOREX FACTORY / CME / BLOOMBERG):\n${macroDigest}\n\nBERITA GLOBAL, OIL, GEOPOLITIK & CRYPTO:\n${globalDigest}`;

    // Tetapkan daftar kartu berita per slide
    state.aiSlides[0].items = feeds.macroItems.slice(0, 3);
    state.aiSlides[1].items = [...feeds.macroItems.slice(1, 3), ...feeds.globalItems.slice(2, 4)].slice(0, 3);
    state.aiSlides[2].items = feeds.globalItems.slice(0, 3);
    state.aiSlides[3].items = [feeds.macroItems[0], feeds.globalItems[0], feeds.macroItems[1]].filter(Boolean);

    // 4 AI MASING-MASING MEMBACA & MERINGKAS BERITA TENTANG APA (Slide 1 - Slide 4)
    await Promise.allSettled([
      // Slide 1: Gemini 4 Hydrogen
      (async () => {
        if (!geminiKey) {
          state.aiSlides[0].aboutNews = "API key Gemini belum terbaca dari Supabase.";
          return;
        }
        const txt = await callGemini4Hydrogen(
          geminiKey,
          `Anda adalah Gemini 4 Hydrogen. Bacalah daftar berita ekonomi real-time berikut lalu ringkas dalam 3 kalimat bahasa Indonesia yang sangat jelas tentang: berita ini membahas apa saja, bagaimana perkembangan data AS (CPI/PPI/NFP/PMI/FOMC/The Fed), dan pengaruhnya terhadap Dolar AS (DXY) serta Emas (XAU/USD):\n\n${allNewsDigest}`
        );
        if (txt) state.aiSlides[0].aboutNews = txt;
      })(),

      // Slide 2: GPT-6 Astra
      (async () => {
        if (!openaiKey) {
          state.aiSlides[1].aboutNews = "API key GPT belum terbaca dari Supabase.";
          return;
        }
        const txt = await callGpt6Astra(
          openaiKey,
          `Anda adalah GPT-6 Astra. Bacalah berita real-time berikut lalu jelaskan dalam 3 kalimat bahasa Indonesia yang mudah dipahami: inti berita pasar saat ini tentang apa, bagaimana dampaknya ke pasangan Forex utama, pasar Crypto, dan Komoditas:\n\n${allNewsDigest}`
        );
        if (txt) state.aiSlides[1].aboutNews = txt;
      })(),

      // Slide 3: Claude Latest
      (async () => {
        if (!claudeKey) {
          state.aiSlides[2].aboutNews = "API key Claude belum terbaca dari Supabase.";
          return;
        }
        const txt = await callClaudeLatest(
          claudeKey,
          `Anda adalah Claude versi terbaru. Bacalah berita real-time berikut lalu jelaskan dalam 3 kalimat bahasa Indonesia yang mudah dipahami: situasi geopolitik, konflik global, dan pergerakan harga minyak (Oil) saat ini tentang apa, serta dampaknya ke sentimen risiko dunia dan Emas:\n\n${allNewsDigest}`
        );
        if (txt) state.aiSlides[2].aboutNews = txt;
      })(),

      // Slide 4: NVIDIA Cabang Data (AI #4)
      (async () => {
        if (!nvidiaSingleKey) {
          state.aiSlides[3].aboutNews = "API key NVIDIA belum terbaca dari Supabase.";
          return;
        }
        const txt = await callNvidiaBranch(
          nvidiaSingleKey,
          [
            "nvidia/llama-3.1-nemotron-ultra-253b-v1",
            "nvidia/llama-3.3-nemotron-super-49b-v1.5",
            "nvidia/llama-3.1-nemotron-70b-instruct",
            "meta/llama-3.3-70b-instruct",
          ],
          "Anda adalah NVIDIA Cabang Data (AI #4) untuk GenZ Forex. Ringkas dalam 3 kalimat bahasa Indonesia yang jelas seluruh berita yang baru diambil dari Forex Factory, CME, Bloomberg, Oil, dan Crypto.",
          allNewsDigest,
          260
        );
        if (txt) state.aiSlides[3].aboutNews = txt;
      })(),
    ]);

    // SLIDE +1 (SLIDE 5): 2 CABANG TERBAIK NVIDIA MELURUSKAN, MENYATUKAN & MENENTUKAN ARAH OTOMATIS USD & EMAS
    const fourReports = state.aiSlides
      .map((s, idx) => `Slide ${idx + 1} (${s.aiName}): ${s.aboutNews}`)
      .join("\n\n");

    if (nvidiaSingleKey) {
      // Cabang NVIDIA #1: Meluruskan & menyilangkan seluruh data 4 AI + kalender makro
      const branch1Straightened = await callNvidiaBranch(
        nvidiaSingleKey,
        [
          "nvidia/llama-3.1-nemotron-ultra-253b-v1",
          "nvidia/llama-3.1-nemotron-70b-instruct",
          "meta/llama-3.3-70b-instruct",
        ],
        "Anda adalah Cabang NVIDIA #1 (Global Market Fact-Checker & Synthesizer). Luruskan jika ada perbedaan antar 4 AI, satukan seluruh data berita global, dan evaluasi data ekonomi besar seperti CPI, PPI, NFP, PMI, FOMC.",
        `Data Berita Real-Time:\n${allNewsDigest}\n\nRingkasan 4 AI:\n${fourReports}`,
        520
      );

      // Cabang NVIDIA #2: Menghasilkan JSON terstruktur berisi arah otomatis USD, Emas, rincian CPI/PPI/NFP/PMI/FOMC, dan kesimpulan akhir
      const branch2JsonRaw = await callNvidiaBranch(
        nvidiaSingleKey,
        [
          "nvidia/llama-3.3-nemotron-super-49b-v1.5",
          "nvidia/llama-3.1-nemotron-ultra-253b-v1",
          "meta/llama-3.3-70b-instruct",
        ],
        "Anda adalah Cabang NVIDIA #2 (Executive Market Summarizer GenZ Forex). Balas HANYA JSON valid tanpa markdown.",
        `Berdasarkan data berita dan sintesis Cabang NVIDIA #1 berikut:\n${branch1Straightened || fourReports}\n\nData Berita Asli:\n${allNewsDigest}\n\nHasilkan JSON persis dengan struktur ini dalam bahasa Indonesia yang super jelas:\n{\n  "usdDirection": "BULLISH atau BEARISH atau NEUTRAL",\n  "usdVerdict": "GOOD FOR USD (Menguat) atau BAD FOR USD (Melemah) atau NETRAL / MIXED",\n  "usdReason": "Alasan 1 kalimat singkat kenapa Good/Bad for USD",\n  "goldDirection": "BULLISH atau BEARISH atau NEUTRAL",\n  "goldVerdict": "GOOD FOR GOLD (Naik) atau BAD FOR GOLD (Turun) atau NETRAL / MIXED",\n  "goldReason": "Alasan 1 kalimat singkat kenapa Good/Bad for Gold",\n  "majorEvents": [\n    {\n      "event": "Nama news besar yang terdeteksi (misal CPI / PPI / NFP / PMI / FOMC / Fed)",\n      "usdImpact": "GOOD FOR USD atau BAD FOR USD atau MENUNGGU RILIS",\n      "goldImpact": "GOOD FOR GOLD atau BAD FOR GOLD atau MENUNGGU RILIS",\n      "note": "Penjelasan singkat 1 kalimat angka/dampak berita ini"\n    }\n  ],\n  "unifiedSummary": "Ringkasan akhir terpadu 4 poin singkat (Kondisi Dunia & Geopolitik/Oil, Arah USD & Suku Bunga, Arah Emas & Forex/Crypto, Kesimpulan Praktis) untuk pengguna yang malas membaca berita panjang."\n}`,
        780
      );

      if (branch2JsonRaw) {
        try {
          const match = branch2JsonRaw.match(/\{[\s\S]*\}/);
          if (match) {
            const parsed = JSON.parse(match[0]);
            const jam = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
            state.masterSlide.status = `Update ${jam} WIB • 6 AI Aktif`;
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
          if (branch1Straightened) {
            state.masterSlide.unifiedSummary = branch1Straightened;
          }
        }
      } else if (branch1Straightened) {
        state.masterSlide.unifiedSummary = branch1Straightened;
      }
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
        : ["Forex Factory", "CME Group", "Bloomberg TV", "Oil & Geopolitik", "Crypto", "USD & Gold"]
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

    // Render 4 Slide AI (masing-masing AI 1 slide)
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

            <!-- Ringkasan Inti Berita Menurut AI Ini -->
            <div class="gfxc-ai-about-box">
              <div class="gfxc-ai-about-label">Ringkasan ${escapeHtml(slide.aiName)} — Berita Tentang Apa:</div>
              <div class="gfxc-ai-about-text">${escapeHtml(slide.aboutNews)}</div>
            </div>

            <!-- Berita Real-Time yang Dibaca AI Ini -->
            <div class="gfxc-news-list">
              ${renderNewsCards(cardsList)}
            </div>
          </section>
        `;
      })
      .join("");

    // Render Rincian News Besar (CPI, PPI, NFP, PMI, FOMC)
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

    // Render +1 Slide Terakhir (Perkumpulan Data + 2 Cabang NVIDIA + Arah Otomatis USD & Emas)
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

        <!-- Keterangan Otomatis Arah Dolar AS & Emas -->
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

        <!-- Penjelasan Otomatis News Besar (CPI, PPI, NFP, PMI, FOMC) -->
        <div class="gfxc-major-events-box">
          <div style="font-size:10px;font-weight:800;letter-spacing:0.3px;color:#fcd34d;">
            DETEKSI NEWS BESAR (CPI • PPI • NFP • PMI • FOMC)
          </div>
          ${majorEventsHtml}
        </div>

        <!-- Wadah Penyatuan Akhir oleh 2 Cabang Terbaik NVIDIA -->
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
