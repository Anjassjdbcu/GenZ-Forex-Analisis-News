(() => {
  "use strict";

  const STYLE_ID = "gfxc-news-carousel-style";
  const CAROUSEL_ID = "gfxc-news-swiper-root";
  const CACHE_KEY = "gfxc_news_6ai_cache_v5";
  const ONE_HOUR_MS = 60 * 60 * 1000;

  let isMounting = false;

  const state = {
    loading: false,
    lastUpdatedTs: 0,
    feedSourcesActive: [],
    slide1News: [
      {
        source: "FOREX FACTORY • CME FED",
        impact: "HIGH IMPACT",
        currency: "USD • XAU/USD",
        title: "Menarik Jadwal & Data Makro Utama (CPI / NFP / FOMC / PPI)...",
        summary: "Mengambil data kalender ekonomi real-time dan ekspektasi suku bunga The Fed penggerak Dolar AS (DXY) serta Emas.",
      },
      {
        source: "BLOOMBERG • MARKETWATCH",
        impact: "USD & BONDS",
        currency: "US10Y • EUR/USD",
        title: "Memantau Imbal Hasil Obligasi AS & Arus Likuiditas Dolar...",
        summary: "Menyaring berita utama sesi London dan New York yang memengaruhi arah pair mayor.",
      },
    ],
    slide2News: [
      {
        source: "OIL • GEOPOLITIK & KONFLIK",
        impact: "GLOBAL RISK",
        currency: "WTI • BRENT • GOLD",
        title: "Memantau Konflik Geopolitik, Harga Minyak & Aset Safe-Haven...",
        summary: "Menyaring perkembangan geopolitik global, pasokan energi/minyak dunia, dan permintaan emas.",
      },
      {
        source: "CRYPTO • COMMODITIES",
        impact: "MARKET PULSE",
        currency: "BTC • ETH • XAU",
        title: "Memantau Sentimen Pasar Crypto & Komoditas Global...",
        summary: "Menghubungkan sentimen risk-on / risk-off global dengan pergerakan aset kripto dan komoditas.",
      },
    ],
    fourAiSummaries: [
      {
        id: "gemini",
        name: "AI 1 • Gemini 4 Hydrogen",
        badge: "DXY & Emas",
        text: "Menunggu sinkronisasi berita real-time untuk merangkum korelasi Dolar AS (DXY) dan XAU/USD.",
      },
      {
        id: "gpt",
        name: "AI 2 • GPT-6 Astra",
        badge: "Volatilitas",
        text: "Menunggu sinkronisasi berita real-time untuk memetakan dampak volatilitas ke forex, crypto, dan komoditas.",
      },
      {
        id: "claude",
        name: "AI 3 • Claude Latest",
        badge: "Geopolitik & Risiko",
        text: "Menunggu sinkronisasi berita real-time untuk membaca sentimen konflik global, minyak, dan aset aman.",
      },
      {
        id: "nvidia_data",
        name: "AI 4 • NVIDIA Cabang Data",
        badge: "Filter Real-Time",
        text: "Menyaring seluruh berita dari Forex Factory, CME, Bloomberg, Oil, dan Crypto sebelum diringkas.",
      },
    ],
    nvidiaBranch: {
      status: "Auto-Update 1 Jam • 6 AI",
      finalSummary:
        "Sedang menyiapkan ringkasan berita global otomatis. Seluruh berita penting dari Forex Factory, CME Group, Bloomberg, minyak, geopolitik, crypto, dan Dolar AS akan diringkas oleh 4 AI lalu disatukan oleh 2 cabang AI NVIDIA di kotak ini.",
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
        min-height: 490px;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
      }

      /* 3 Slide geser horizontal full layar tanpa scrollbar & tanpa angka 1/3 */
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

      .gfxc-news-list {
        display: flex;
        flex-direction: column;
        gap: 9px;
        flex: 1;
      }

      .gfxc-news-item-card {
        background: rgba(15, 23, 42, 0.38);
        border: 1px solid rgba(255, 255, 255, 0.11);
        border-radius: 14px;
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 6px;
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
        font-size: 13px;
        font-weight: 700;
        line-height: 1.38;
      }

      .gfxc-news-item-desc {
        font-size: 11.5px;
        line-height: 1.48;
        opacity: 0.86;
      }

      .gfxc-4ai-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
        flex-shrink: 0;
      }
      @media (max-width: 390px) {
        .gfxc-4ai-grid {
          grid-template-columns: 1fr;
        }
      }

      .gfxc-ai-mini-card {
        background: rgba(15, 23, 42, 0.38);
        border: 1px solid rgba(255, 255, 255, 0.11);
        border-radius: 12px;
        padding: 10px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .gfxc-ai-mini-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 4px;
        font-size: 10.5px;
        font-weight: 700;
      }

      .gfxc-ai-mini-sub {
        font-size: 9.5px;
        opacity: 0.72;
      }

      .gfxc-ai-mini-body {
        font-size: 11px;
        line-height: 1.42;
        opacity: 0.9;
      }

      .gfxc-nvidia-master-slot {
        background: linear-gradient(145deg, rgba(16, 185, 129, 0.16), rgba(6, 78, 59, 0.34));
        border: 1px solid rgba(52, 211, 153, 0.48);
        border-radius: 15px;
        padding: 13px;
        display: flex;
        flex-direction: column;
        gap: 8px;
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
        letter-spacing: 0.3px;
      }

      .gfxc-nvidia-models {
        font-size: 10px;
        opacity: 0.85;
        line-height: 1.4;
      }

      .gfxc-nvidia-final-text {
        font-size: 12px;
        line-height: 1.55;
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
        if (Array.isArray(parsed.slide1News) && parsed.slide1News.length) state.slide1News = parsed.slide1News;
        if (Array.isArray(parsed.slide2News) && parsed.slide2News.length) state.slide2News = parsed.slide2News;
        if (Array.isArray(parsed.fourAiSummaries) && parsed.fourAiSummaries.length === 4) {
          state.fourAiSummaries = parsed.fourAiSummaries;
        }
        if (parsed.nvidiaBranch) state.nvidiaBranch = parsed.nvidiaBranch;
        if (Array.isArray(parsed.feedSourcesActive)) state.feedSourcesActive = parsed.feedSourcesActive;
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
          slide1News: state.slide1News,
          slide2News: state.slide2News,
          fourAiSummaries: state.fourAiSummaries,
          nvidiaBranch: state.nvidiaBranch,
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
            .filter((ev) => /high|medium/i.test(ev.impact || "") && /USD|EUR|GBP|JPY|XAU|CAD/i.test(ev.country || ""))
            .slice(0, 6);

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
                summary: `Forecast: ${ev.forecast || "-"} | Previous: ${ev.previous || "-"}. Data makro penggerak Dolar AS (DXY), CME FedWatch, dan XAU/USD.`,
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
              .slice(0, 170);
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
    return { macroItems, globalItems };
  }

  async function callNvidiaBranch(nvidiaSingleKey, models, systemPrompt, userPrompt, maxTokens = 520) {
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
    const models = ["gemini-4-hydrogen", "gemini-3.5-pro", "gemini-2.5-pro", "gemini-2.5-flash"];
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
    const models = ["gpt-6-astra", "gpt-5", "gpt-4.1", "gpt-4o-mini"];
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
            max_tokens: 220,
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
    const models = ["claude-sonnet-4-6", "claude-opus-4-6", "claude-3-5-sonnet-latest", "claude-3-5-haiku-latest"];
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
            max_tokens: 220,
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

  async function runHourlySixAiUpdate(force = false) {
    if (state.loading) return;
    if (!force && state.lastUpdatedTs && Date.now() - state.lastUpdatedTs < ONE_HOUR_MS) {
      return;
    }

    state.loading = true;
    renderCarouselContent();

    const [keys, feeds] = await Promise.all([loadAiKeys(), fetchRealTimeGlobalFeeds()]);
    const geminiKey = keys.gemini_api_key || "";
    const openaiKey = keys.openai_api_key || "";
    const claudeKey = keys.claude_api_key || "";
    const nvidiaSingleKey = keys.nvidia_api_key || "";

    const rawMacroText = feeds.macroItems
      .slice(0, 6)
      .map((m) => `- [${m.source}] ${m.title} (${m.summary})`)
      .join("\n");

    const rawGlobalText = feeds.globalItems
      .slice(0, 6)
      .map((g) => `- [${g.source}] ${g.title} (${g.summary})`)
      .join("\n");

    if (nvidiaSingleKey) {
      const todayStr = new Date().toLocaleString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });

      const filteredJsonRaw = await callNvidiaBranch(
        nvidiaSingleKey,
        [
          "nvidia/llama-3.1-nemotron-ultra-253b-v1",
          "nvidia/llama-3.3-nemotron-super-49b-v1.5",
          "meta/llama-3.3-70b-instruct",
        ],
        "Anda adalah NVIDIA Cabang Data & Penyaring Berita Global untuk GenZ Forex. Terjemahkan dan jelaskan berita ekonomi dunia (Forex Factory, CME/Fed, Bloomberg, Oil, Geopolitik/Konflik, Crypto, Komoditas, Dolar AS) ke bahasa Indonesia yang sangat jelas bagi orang awam sekalipun. Balas HANYA JSON valid.",
        `Waktu sekarang: ${todayStr} WIB\n\nData Makro & USD:\n${rawMacroText || "Fokus data makro AS, CME FedWatch, DXY, XAU/USD"}\n\nData Global, Oil, Geopolitik & Crypto:\n${rawGlobalText || "Fokus harga minyak, geopolitik global, emas, dan crypto"}\n\nHasilkan JSON objek dengan format persis:\n{"slide1":[{"source":"FOREX FACTORY • CME","impact":"HIGH IMPACT","currency":"USD • XAU/USD","title":"...","summary":"Penjelasan singkat dampak ke Dolar AS & Emas"}],"slide2":[{"source":"BLOOMBERG • OIL • CRYPTO","impact":"GLOBAL & KONFLIK","currency":"OIL • GOLD • BTC","title":"...","summary":"Penjelasan singkat dampak geopolitik, minyak, komoditas & crypto"}]}\nMasing-masing slide berisi 3 item berita terpenting.`,
        750
      );

      if (filteredJsonRaw) {
        try {
          const match = filteredJsonRaw.match(/\{[\s\S]*\}/);
          if (match) {
            const parsed = JSON.parse(match[0]);
            if (Array.isArray(parsed.slide1) && parsed.slide1.length) {
              state.slide1News = parsed.slide1.slice(0, 4);
            }
            if (Array.isArray(parsed.slide2) && parsed.slide2.length) {
              state.slide2News = parsed.slide2.slice(0, 4);
            }
          }
        } catch (_) {}
      } else {
        if (feeds.macroItems.length) state.slide1News = feeds.macroItems.slice(0, 4);
        if (feeds.globalItems.length) state.slide2News = feeds.globalItems.slice(0, 4);
      }
    } else {
      if (feeds.macroItems.length) state.slide1News = feeds.macroItems.slice(0, 4);
      if (feeds.globalItems.length) state.slide2News = feeds.globalItems.slice(0, 4);
    }

    const digestForAi = [
      ...state.slide1News.map((n) => `[Makro/USD] ${n.title}: ${n.summary}`),
      ...state.slide2News.map((n) => `[Global/Oil/Crypto] ${n.title}: ${n.summary}`),
    ].join("\n");

    await Promise.allSettled([
      (async () => {
        if (!geminiKey) return;
        const txt = await callGemini4Hydrogen(
          geminiKey,
          `Anda adalah Gemini 4 Hydrogen. Jelaskan dalam 2 kalimat sederhana bahasa Indonesia dampak berita ini terhadap Dolar AS (DXY) dan Emas (XAU/USD):\n${digestForAi}`
        );
        if (txt) state.fourAiSummaries[0].text = txt;
      })(),

      (async () => {
        if (!openaiKey) return;
        const txt = await callGpt6Astra(
          openaiKey,
          `Anda adalah GPT-6 Astra. Ringkas dalam 2 kalimat bahasa Indonesia yang mudah dipahami arah pergerakan Forex, Crypto, dan Komoditas dari berita ini:\n${digestForAi}`
        );
        if (txt) state.fourAiSummaries[1].text = txt;
      })(),

      (async () => {
        if (!claudeKey) return;
        const txt = await callClaudeLatest(
          claudeKey,
          `Anda adalah Claude versi terbaru. Ringkas dalam 2 kalimat bahasa Indonesia pengaruh geopolitik, konflik, dan harga minyak (Oil) terhadap sentimen pasar dunia:\n${digestForAi}`
        );
        if (txt) state.fourAiSummaries[2].text = txt;
      })(),

      (async () => {
        if (!nvidiaSingleKey) return;
        const txt = await callNvidiaBranch(
          nvidiaSingleKey,
          ["nvidia/llama-3.1-nemotron-ultra-253b-v1", "meta/llama-3.3-70b-instruct"],
          "Anda adalah NVIDIA Cabang Data (AI ke-4). Berikan kesimpulan 2 kalimat bahasa Indonesia dari seluruh sumber berita real-time yang baru Anda saring.",
          digestForAi,
          200
        );
        if (txt) state.fourAiSummaries[3].text = txt;
      })(),
    ]);

    const fourSummariesText = state.fourAiSummaries
      .map((a) => `- ${a.name} (${a.badge}): ${a.text}`)
      .join("\n");

    if (nvidiaSingleKey) {
      const branch1 = await callNvidiaBranch(
        nvidiaSingleKey,
        ["nvidia/llama-3.1-nemotron-ultra-253b-v1", "meta/llama-3.3-70b-instruct"],
        "Anda adalah Cabang Ringkas NVIDIA #1 (Global Market Synthesizer). Satukan dan validasi silang analisis dari Gemini 4 Hydrogen, GPT-6 Astra, Claude Latest, dan NVIDIA Cabang Data agar mencakup Dolar AS, Forex, Emas, Minyak/Geopolitik, dan Crypto.",
        `Berita Terkini:\n${digestForAi}\n\nRingkasan 4 AI:\n${fourSummariesText}`,
        480
      );

      const branch2 = await callNvidiaBranch(
        nvidiaSingleKey,
        [
          "nvidia/llama-3.3-nemotron-super-49b-v1.5",
          "nvidia/llama-3.1-nemotron-ultra-253b-v1",
          "meta/llama-3.3-70b-instruct",
        ],
        "Anda adalah Cabang Ringkas NVIDIA #2 (Penjelas Utama GenZ Forex). Tuliskan ringkasan berita global bahasa Indonesia yang super jelas, santai, dan langsung ke inti agar siapa pun yang malas membaca berita panjang langsung paham kondisi dunia dan pasar saat ini.",
        `Hasil Sintesis Cabang NVIDIA #1:\n${branch1 || fourSummariesText}\n\nSusun dalam format rapi:\n• Kondisi Dunia & Geopolitik/Oil:\n• Arah Dolar AS (DXY) & Suku Bunga:\n• Dampak ke Emas (XAU/USD), Forex & Crypto:\n• Kesimpulan Praktis Hari Ini:`,
        460
      );

      const finalText = branch2 || branch1;
      if (finalText) {
        const jam = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
        state.nvidiaBranch.status = `Update ${jam} WIB • 6 AI`;
        state.nvidiaBranch.finalSummary = finalText;
      }
    }

    state.lastUpdatedTs = Date.now();
    state.loading = false;
    saveCache();
    renderCarouselContent();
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

    const renderFourAi = () =>
      state.fourAiSummaries
        .map(
          (ai) => `
          <div class="gfxc-ai-mini-card">
            <div class="gfxc-ai-mini-head">
              <span>${escapeHtml(ai.name)}</span>
              <span class="gfxc-ai-mini-sub">${escapeHtml(ai.badge)}</span>
            </div>
            <div class="gfxc-ai-mini-body">${escapeHtml(ai.text)}</div>
          </div>
        `
        )
        .join("");

    root.innerHTML = `
      <div class="gfxc-news-track" aria-label="Slide Berita AI">
        <!-- SLIDE 1 (FULL LAYAR): Makro, Dolar AS, Forex Factory & CME -->
        <section class="gfxc-news-slide">
          <div class="gfxc-slide-head">
            <div>
              <div class="gfxc-slide-title">Berita Makro &amp; Dolar AS</div>
              <div class="gfxc-slide-sub">Update otomatis tiap 1 jam (${escapeHtml(jamStr)}) • Geser ke samping →</div>
            </div>
            <span class="gfxc-ai-filter-pill">AI Filtered</span>
          </div>
          <div class="gfxc-source-strip">${sourcesHtml}</div>
          <div class="gfxc-news-list">
            ${renderNewsCards(state.slide1News)}
          </div>
        </section>

        <!-- SLIDE 2 (FULL LAYAR): Geopolitik, Konflik, Oil, Komoditas & Crypto -->
        <section class="gfxc-news-slide">
          <div class="gfxc-slide-head">
            <div>
              <div class="gfxc-slide-title">Geopolitik, Oil, Komoditas &amp; Crypto</div>
              <div class="gfxc-slide-sub">Penjelasan AI pasar global • Geser ke ringkasan 6 AI →</div>
            </div>
            <span class="gfxc-ai-filter-pill">Global Feed</span>
          </div>
          <div class="gfxc-news-list">
            ${renderNewsCards(state.slide2News)}
          </div>
        </section>

        <!-- SLIDE 3 (FULL LAYAR / TERAKHIR): Ringkasan 4 AI + 2 Cabang NVIDIA -->
        <section class="gfxc-news-slide">
          <div class="gfxc-slide-head">
            <div>
              <div class="gfxc-slide-title">Intisari Dunia &amp; Pasar (6 AI)</div>
              <div class="gfxc-slide-sub">4 AI + 2 Cabang Terbaik NVIDIA</div>
            </div>
            <button id="gfxc-refresh-news-ai" class="gfxc-run-ai-btn" ${state.loading ? "disabled" : ""}>
              ${state.loading ? "Meringkas..." : "Perbarui"}
            </button>
          </div>

          <div class="gfxc-4ai-grid">
            ${renderFourAi()}
          </div>

          <div id="gfxc-nvidia-final-summary" class="gfxc-nvidia-master-slot">
            <div class="gfxc-nvidia-header">
              <span class="gfxc-nvidia-badge">CABANG 2 AI NVIDIA • RINGKASAN TERPADU</span>
              <span style="font-size:10px;opacity:0.85;">${escapeHtml(state.nvidiaBranch.status)}</span>
            </div>
            <div class="gfxc-nvidia-models">
              Cabang 1: NVIDIA Nemotron Ultra 253B • Cabang 2: NVIDIA Nemotron Super 49B v1.5
            </div>
            <div class="gfxc-nvidia-final-text">${escapeHtml(state.nvidiaBranch.finalSummary)}</div>
          </div>
        </section>
      </div>
    `;

    const btn = root.querySelector("#gfxc-refresh-news-ai");
    if (btn) {
      btn.onclick = () => runHourlySixAiUpdate(true);
    }
  }

  function findNewsContainer() {
    // 1. Cek jika sudah pernah ditandai sebagai wadah News
    const existingHost = document.querySelector('[data-gfxc-news-host="1"]');
    if (existingHost) return existingHost;

    // 2. Cari teks penanda khusus tab News
    const allNodes = Array.from(document.querySelectorAll("div, section, article, h1, h2, h3, p"));
    const marker = allNodes.find(
      (el) =>
        el.children.length <= 2 &&
        (/kalender ekonomi\s*&\s*news/i.test((el.textContent || "").trim()) ||
          /slot berita high impact/i.test((el.textContent || "").trim()))
    );
    if (!marker) return null;

    // 3. Naik ke pembungkus panel tab News, BERHENTI sebelum menyentuh header atas, nav bawah, atau tab lain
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

      // Sembunyikan elemen placeholder lama TANPA menghapusnya dari DOM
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

      // Jalankan sinkronisasi 6 AI saat tab News dibuka
      if (newsPanel.offsetParent !== null) {
        if (!state.lastUpdatedTs || Date.now() - state.lastUpdatedTs >= ONE_HOUR_MS) {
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
