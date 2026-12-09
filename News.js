/* === GENZ FOREX — JANTUNG MODUL NEWS TERPADU v108 (News.js) === */
(() => {
  "use strict";

  const STORAGE_KEY = "gf_news_master_v108";
  const SOURCE_BADGES = [
    "Investing.com", "Bloomberg Technoz", "Bloomberg Feed",
    "CME Group", "The Feed", "CNBC", "FXStreet",
    "Crypto Global", "Forex Global", "MarketWatch",
    "Economy Global", "FedWatch"
  ];

  // 12 sumber asli utuh di urutan utama + 10 sumber berita ternama dicampurkan
  const FEED_SOURCES = [
    { name: "Investing.com", url: "https://www.investing.com/rss/news.rss" },
    { name: "Bloomberg Technoz", url: "https://www.bloombergtechnoz.com/rss" },
    { name: "Bloomberg Feed", url: "https://feeds.bloomberg.com/markets/news.rss" },
    { name: "CME Group", url: "https://www.cmegroup.com/rss/market-insights.xml" },
    { name: "The Feed", url: "https://www.investing.com/rss/news_25.rss" },
    { name: "CNBC", url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664" },
    { name: "FXStreet", url: "https://www.fxstreet.com/rss/news" },
    { name: "Crypto Global", url: "https://www.investing.com/rss/news_301.rss" },
    { name: "Forex Global", url: "https://www.investing.com/rss/news_1.rss" },
    { name: "MarketWatch", url: "https://feeds.content.dowjones.io/public/rss/mw_topstories" },
    { name: "Economy Global", url: "https://www.investing.com/rss/news_14.rss" },
    { name: "FedWatch", url: "https://www.investing.com/rss/central_banks.rss" },
    { name: "Wall Street Journal", url: "https://feeds.a.dj.com/rss/RSSMarketsMain.xml" },
    { name: "Financial Times", url: "https://www.ft.com/rss/home" },
    { name: "Yahoo Finance", url: "https://finance.yahoo.com/news/rssindex" },
    { name: "ForexLive", url: "https://www.forexlive.com/feed/news" },
    { name: "Kitco Gold", url: "https://www.kitco.com/rss/KitcoNews.xml" },
    { name: "OilPrice", url: "https://oilprice.com/rss/main" },
    { name: "CoinDesk", url: "https://www.coindesk.com/arc/outboundfeeds/rss/" },
    { name: "Cointelegraph", url: "https://cointelegraph.com/rss" },
    { name: "Commodities Gold", url: "https://www.investing.com/rss/news_11.rss" },
    { name: "Kontan Ekonomi", url: "https://www.kontan.co.id/rss" }
  ];

  let boundaryTimer = null;
  let toastTimer = null;
  let isSyncing = false;
  let renderedSlotKey = "";
  let activeSlideIdx = 0;

  function getWibDate(ms = Date.now()) {
    const d = new Date(ms);
    return new Date(d.getTime() + d.getTimezoneOffset() * 60000 + 7 * 3600000);
  }

  function fmtClock(ms = Date.now()) {
    const w = getWibDate(ms);
    return `${String(w.getHours()).padStart(2, "0")}.${String(w.getMinutes()).padStart(2, "0")} WIB`;
  }

  function getCycleInfo(ms = Date.now()) {
    const w = getWibDate(ms);
    const y = w.getFullYear(), m = String(w.getMonth() + 1).padStart(2, "0"), d = String(w.getDate()).padStart(2, "0");
    const dateStr = `${y}-${m}-${d}`;
    const h = w.getHours(), min = w.getMinutes(), sec = w.getSeconds(), milli = w.getMilliseconds();

    if (dateStr === "2026-12-09" && h >= 21 && h <= 23) {
      const delayMs = ((59 - min) * 60 + (59 - sec)) * 1000 + (1000 - milli) + 1200;
      return { slotKey: `${dateStr}-TEST-H${String(h).padStart(2, "0")}`, delayMs };
    }
    const slotH = Math.floor(h / 2) * 2;
    const hoursLeft = (slotH + 2) - h;
    const delayMs = ((hoursLeft - 1) * 3600 + (59 - min) * 60 + (59 - sec)) * 1000 + (1000 - milli) + 1200;
    return { slotKey: `${dateStr}-2H-H${String(slotH).padStart(2, "0")}`, delayMs };
  }

  function cleanText(raw) {
    return String(raw || "")
      .replace(/<[^>]*>/g, " ")
      .replace(/\[[^\]]*\]/g, " ")
      .replace(/site:[^\s)"]+/gi, " ")
      .replace(/\s+-\s+[^-]+$/, "")
      .replace(/["“”]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function isRelevantMarketNews(title, summary) {
    const full = `${title} ${summary}`.toLowerCase();
    if (/\b(agricultura|gaúcha|edição|según|mercado de ações|lululemon|gamestop|piper sandler)\b/i.test(full)) return false;
    return /(fed|fomc|powell|rate|inflation|cpi|ppi|yield|treasury|dollar|dxy|gold|xau|silver|xag|eur|gbp|jpy|yen|euro|ecb|boj|rbnz|forex|crypto|bitcoin|btc|eth|oil|crude|opec|geopolit|tariff|economy|ekonomi|emas|rupiah|suku bunga|inflasi|bank sentral)/i.test(full);
  }

  function showDockSafeToast(msg) {
    if (!document.body) return;
    let el = document.getElementById("gf-news-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "gf-news-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function injectStyles() {
    if (document.getElementById("gf-news-unified-v108-css")) return;
    const st = document.createElement("style");
    st.id = "gf-news-unified-v108-css";
    st.textContent = `
      :root, [data-theme="dark"] {
        --gf-n-card: rgba(15, 23, 42, 0.92);
        --gf-n-sub: rgba(10, 16, 30, 0.72);
        --gf-n-border: rgba(148, 163, 184, 0.22);
        --gf-n-accent: #10b981;
        --gf-n-accent-soft: rgba(16, 185, 129, 0.14);
        --gf-n-accent-border: rgba(16, 185, 129, 0.38);
        --gf-n-text: #f8fafc;
        --gf-n-muted: #94a3b8;
      }
      [data-theme="sunset"] {
        --gf-n-card: rgba(32, 16, 36, 0.92);
        --gf-n-sub: rgba(22, 10, 26, 0.76);
        --gf-n-border: rgba(251, 146, 60, 0.26);
        --gf-n-accent: #fb923c;
        --gf-n-accent-soft: rgba(251, 146, 60, 0.15);
        --gf-n-accent-border: rgba(251, 146, 60, 0.42);
        --gf-n-text: #fff7ed;
        --gf-n-muted: #fdba74;
      }
      [data-theme="cyberpunk"] {
        --gf-n-card: rgba(10, 10, 26, 0.94);
        --gf-n-sub: rgba(6, 6, 18, 0.8);
        --gf-n-border: rgba(0, 245, 212, 0.28);
        --gf-n-accent: #00f5d4;
        --gf-n-accent-soft: rgba(0, 245, 212, 0.14);
        --gf-n-accent-border: rgba(0, 245, 212, 0.44);
        --gf-n-text: #f0fdfa;
        --gf-n-muted: #67e8f9;
      }
      #view-news {
        width: 100%;
        max-width: 100%;
        overflow-x: hidden;
        box-sizing: border-box;
        padding-bottom: calc(96px + env(safe-area-inset-bottom, 0px));
      }
      .gf-tnum { font-variant-numeric: tabular-nums; }
      .gf-news-track {
        display: flex;
        flex-wrap: nowrap;
        overflow-x: auto;
        scroll-snap-type: x mandatory;
        gap: 12px;
        scroll-behavior: smooth;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
        width: 100%;
        max-width: 100%;
        box-sizing: border-box;
      }
      .gf-news-track::-webkit-scrollbar { display: none; }
      .gf-news-slide {
        flex: 0 0 100%;
        width: 100%;
        min-width: 0;
        max-width: 100%;
        scroll-snap-align: start;
        border-radius: 18px;
        border: 1px solid var(--gf-n-border);
        background: var(--gf-n-card);
        padding: 15px;
        box-sizing: border-box;
        overflow: hidden;
        transition: border-color 180ms cubic-bezier(0.22, 1, 0.36, 1), background-color 180ms cubic-bezier(0.22, 1, 0.36, 1);
      }
      .gf-slide-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-width: 0; }
      .gf-slide-title-wrap { flex: 1 1 auto; min-width: 0; }
      .gf-pill-accent {
        flex: 0 1 auto;
        max-width: 54%;
        border: 1px solid var(--gf-n-accent-border);
        background: var(--gf-n-accent-soft);
        color: var(--gf-n-accent);
        border-radius: 999px;
        padding: 5px 10px;
        font-size: 10px;
        font-weight: 700;
        line-height: 1.25;
        text-align: center;
        white-space: normal;
        word-break: break-word;
        box-sizing: border-box;
      }
      .gf-src-chip {
        border: 1px solid var(--gf-n-accent-border);
        background: var(--gf-n-accent-soft);
        color: var(--gf-n-text);
        border-radius: 8px;
        padding: 4px 8px;
        font-size: 10px;
        font-weight: 600;
        max-width: 100%;
        word-break: break-word;
      }
      .gf-inner-box {
        border: 1px solid var(--gf-n-accent-border);
        background: var(--gf-n-sub);
        border-radius: 14px;
        padding: 13px;
        margin-top: 12px;
        width: 100%;
        box-sizing: border-box;
        overflow: hidden;
      }
      .gf-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 12px; width: 100%; box-sizing: border-box; }
      .gf-box-usd { border: 1px solid rgba(16, 185, 129, 0.38); background: rgba(6, 44, 38, 0.45); border-radius: 14px; padding: 10px; min-width: 0; overflow: hidden; word-wrap: break-word; }
      .gf-box-gold { border: 1px solid rgba(244, 63, 94, 0.38); background: rgba(54, 16, 28, 0.45); border-radius: 14px; padding: 10px; min-width: 0; overflow: hidden; word-wrap: break-word; }
      .gf-sub-feed { border: 1px solid var(--gf-n-border); background: var(--gf-n-sub); border-radius: 14px; padding: 11px; margin-top: 12px; width: 100%; box-sizing: border-box; overflow: hidden; }
      .gf-feed-card { padding: 9px 10px; border-radius: 10px; background: var(--gf-n-card); border: 1px solid var(--gf-n-border); margin-top: 8px; min-width: 0; overflow: hidden; word-wrap: break-word; }
      .gf-nav-bar { display: flex; align-items: center; justify-content: space-between; margin-top: 10px; padding: 0 2px; width: 100%; box-sizing: border-box; }
      .gf-dots { display: flex; align-items: center; gap: 6px; }
      .gf-dot {
        width: 8px; height: 8px; border-radius: 999px; border: none; padding: 0;
        background: rgba(148, 163, 184, 0.35); cursor: pointer;
        transition: transform 160ms cubic-bezier(0.22, 1, 0.36, 1), width 180ms cubic-bezier(0.22, 1, 0.36, 1), background-color 180ms ease;
      }
      .gf-dot.active { width: 22px; background: var(--gf-n-accent); }
      .gf-slide-btn {
        min-height: 36px;
        border: 1px solid var(--gf-n-border);
        background: var(--gf-n-card);
        color: var(--gf-n-text);
        border-radius: 999px;
        padding: 5px 13px;
        font-size: 11px;
        font-weight: 700;
        cursor: pointer;
        transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1), border-color 140ms ease;
      }
      .gf-slide-btn:active, [data-gf-force-news]:active { transform: scale(0.96); }
      .gf-slide-btn:focus-visible, .gf-dot:focus-visible, [data-gf-force-news]:focus-visible { outline: 2px solid var(--gf-n-accent); outline-offset: 2px; }
      .gf-skel { border-radius: 10px; background: rgba(148, 163, 184, 0.14); animation: gfPulse 1.3s ease-in-out infinite; }
      @keyframes gfPulse { 0%, 100% { opacity: 0.45; } 50% { opacity: 0.9; } }
      #gf-news-toast {
        position: fixed; left: 50%; bottom: calc(92px + env(safe-area-inset-bottom, 0px));
        transform: translate(-50%, 10px); opacity: 0; pointer-events: none; z-index: 90;
        padding: 7px 14px; border-radius: 999px; font-size: 11px; font-weight: 700;
        background: var(--gf-n-card); color: var(--gf-n-accent); border: 1px solid var(--gf-n-accent-border);
        transition: opacity 180ms cubic-bezier(0.22, 1, 0.36, 1), transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
      }
      #gf-news-toast.show { opacity: 1; transform: translate(-50%, 0); }
      @media (prefers-reduced-motion: reduce) {
        .gf-news-track { scroll-behavior: auto; }
        .gf-skel { animation: none; opacity: 0.6; }
        .gf-slide-btn, .gf-dot, #gf-news-toast { transition: none; }
      }
    `;
    document.head.appendChild(st);
  }

  function renderSkeleton(sec) {
    if (!sec || sec.querySelector("#gfNewsCarouselTrack")) return;
    injectStyles();
    sec.setAttribute("aria-busy", "true");
    sec.innerHTML = `
      <div class="gf-news-slide" aria-label="Memuat ringkasan berita">
        <div class="gf-skel" style="height:20px;width:58%;"></div>
        <div class="gf-skel" style="height:12px;width:42%;margin-top:8px;"></div>
        <div class="gf-skel" style="height:110px;width:100%;margin-top:14px;"></div>
        <div class="gf-skel" style="height:140px;width:100%;margin-top:12px;"></div>
      </div>
    `;
  }

  async function fetchFreshArticles() {
    const articles = [];
    const seen = new Set();
    const pushItem = (source, title, summary) => {
      const t = cleanText(title);
      const s = cleanText(summary || "").slice(0, 210);
      if (t.length < 15 || !isRelevantMarketNews(t, s)) return;
      const key = t.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      articles.push({ source: String(source || "Market Feed").trim(), title: t, summary: s });
    };

    try {
      const r = await fetch("./data/latest_news.json?t=" + Math.floor(Date.now() / 60000), { cache: "no-store" });
      if (r.ok) {
        const d = await r.json();
        const arr = d?.articles || d?.news || d?.items || [];
        if (Array.isArray(arr)) {
          for (const it of arr.slice(0, 10)) pushItem(it.source || "NVIDIA DIGEST", it.title || it.headline, it.summary || it.description);
        }
      }
    } catch (_) {}

    await Promise.allSettled(
      FEED_SOURCES.map(async (src) => {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 4500);
        try {
          const url = "https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(src.url);
          const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
          clearTimeout(tid);
          if (!res.ok) return;
          const d = await res.json();
          for (const it of (d.items || []).slice(0, 3)) pushItem(src.name, it?.title, it?.description);
        } catch (_) { clearTimeout(tid); }
      })
    );

    return articles.slice(0, 24);
  }

  function filterByTopic(articles, regex, fallbackOffset = 0) {
    const matched = articles.filter((a) => regex.test(`${a.source} ${a.title} ${a.summary}`));
    if (matched.length >= 3) return matched.slice(0, 4);
    return [...matched, ...articles.slice(fallbackOffset, fallbackOffset + 4)].slice(0, 4);
  }

  function buildState(ms, info, articles) {
    const clock = fmtClock(ms);
    const macroList = filterByTopic(articles, /(fed|fomc|powell|rate|inflation|cpi|yield|treasury|dollar|dxy|gold|xau|silver|fedwatch|emas)/i, 0);
    const fxCryptoList = filterByTopic(articles, /(eur|gbp|jpy|yen|euro|ecb|boj|rbnz|forex|fxstreet|crypto|bitcoin|btc|eth|coindesk)/i, 2);
    const geoOilList = filterByTopic(articles, /(oil|crude|brent|wti|opec|geopolit|tariff|energy|economy|ekonomi|china|global)/i, 4);
    const crossList = articles.slice(0, 4);

    const hMacro = macroList[0]?.title || "Ekspektasi kebijakan suku bunga The Fed dan pergerakan imbal hasil US Treasury 10 tahun";
    const hGold = macroList.find((a) => /(gold|xau|silver|emas)/i.test(a.title))?.title || macroList[1]?.title || "Permintaan safe-haven dan arah imbal hasil riil obligasi AS";
    const hFx = fxCryptoList[0]?.title || "Pergerakan EUR/USD, GBP/USD, USD/JPY dan likuiditas aset kripto global";
    const hGeo = geoOilList[0]?.title || "Dinamika harga energi global dan sentimen risiko lintas kawasan";

    const joined = macroList.map((a) => `${a.title} ${a.summary}`).join(" ").toLowerCase();
    const usdBull = /dollar clings|dollar rises|dxy.*peak|hawkish|fed rate|yields rise|menguat/i.test(joined);

    return {
      slotKey: info.slotKey,
      updated_wib: clock,
      articles,
      usdBias: usdBull ? "GOOD FOR USD (Cenderung Menguat)" : "NETRAL / KONSOLIDASI",
      goldBias: usdBull ? "BAD FOR GOLD (Tertekan)" : "GOOD FOR GOLD (Cenderung Didukung)",
      dxyText: `Indeks Dolar AS (DXY) mencermati perkembangan ${hMacro}, sementara pelaku pasar menakar arah suku bunga The Fed dan imbal hasil US Treasury tenor 10 tahun. Selama ekspektasi kebijakan moneter AS tetap ketat, pasangan EUR/USD dan USD/JPY bergerak dalam rentang teknikal terukur.`,
      goldText: `Harga emas global (XAU/USD) merespons ${hGold} serta arah pergerakan Dolar AS. Selama imbal hasil riil obligasi AS tidak melonjak tajam, minat beli pada area koreksi teknikal tetap terjaga sebagai aset lindung nilai.`,
      slides: [
        {
          title: "NVIDIA Nemotron 3 Ultra 550B",
          badge: "NVIDIA #1 • Makro, FedWatch & Emas",
          boxTitle: "RINGKASAN NVIDIA NEMOTRON 3 ULTRA 550B — BERITA TENTANG APA:",
          model: "NVIDIA (NEMOTRON-3.5-SUPER-VL-120B-A12B)",
          body: `Sorotan utama makro tertuju pada ${hMacro}, sementara pelaku pasar menunggu arah kebijakan suku bunga The Fed dan pergerakan imbal hasil obligasi AS sebagai penentu DXY serta Emas (XAU/USD).`,
          feedTitle: "BERITA MAKRO, FEDWATCH & EMAS (22 SUMBER)",
          feedTag: "MAKRO & EMAS",
          items: macroList,
          footer: "Ringkasan AI Aktif • 22 Sumber Berita"
        },
        {
          title: "NVIDIA Nemotron 3.5 Lightning",
          badge: "NVIDIA #2 • FXStreet, Forex & Crypto",
          boxTitle: "RINGKASAN NVIDIA NEMOTRON 3.5 LIGHTNING — BERITA TENTANG APA:",
          model: "NVIDIA (NEMOTRON-3.5-BOLT-E4B)",
          body: `Sentimen valas dan kripto global dipengaruhi oleh ${hFx}, yang memicu rotasi likuiditas jangka pendek pada pasangan mayor EUR/USD, GBP/USD, USD/JPY serta Bitcoin.`,
          feedTitle: "BERITA FOREX MAYOR & CRYPTO GLOBAL",
          feedTag: "FOREX & CRYPTO",
          items: fxCryptoList,
          footer: "Ringkasan AI Aktif • 22 Sumber Berita"
        },
        {
          title: "NVIDIA Nemotron 3.5 Super",
          badge: "NVIDIA #3 • Geopolitik, Oil & Economy",
          boxTitle: "RINGKASAN NVIDIA NEMOTRON 3.5 SUPER — BERITA TENTANG APA:",
          model: "NVIDIA RINGKASAN",
          body: `Dari sisi geopolitik, komoditas energi, dan ekonomi global, perkembangan ${hGeo} turut menjaga minat lindung nilai pada Emas (XAU/USD) serta mata uang komoditas.`,
          feedTitle: "BERITA GEOPOLITIK, OIL & EKONOMI GLOBAL",
          feedTag: "GEO & OIL",
          items: geoOilList,
          footer: "22 Sumber Berita Terhubung"
        },
        {
          title: "NVIDIA Nemotron Bolt & Nano",
          badge: "NVIDIA #4 • Intisari Lintas 22 Sumber",
          boxTitle: "RINGKASAN NVIDIA NEMOTRON BOLT & NANO — BERITA TENTANG APA:",
          model: "NVIDIA (NEMOTRON-3.5-BOLT-E4B)",
          body: `Intisari lintas sumber menyoroti ${hMacro} dan ${hFx}. Pelaku pasar mencermati konfirmasi struktur harga pada level kunci sebelum eksekusi di sesi aktif.`,
          feedTitle: "INTISARI LINTAS 22 SUMBER & SESI AKTIF",
          feedTag: "INTISARI KILAT",
          items: crossList,
          footer: "Ringkasan AI Aktif • 22 Sumber Berita"
        }
      ]
    };
  }

  function renderSubFeedHtml(items, clock, sectionTitle, tagLabel) {
    const listHtml = (items || []).map((it) => `
      <div class="gf-feed-card">
        <div style="display:flex;justify-content:space-between;gap:6px;font-size:9.5px;font-weight:700;color:#fbbf24;text-transform:uppercase;">
          <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${String(it.source).replace(/</g, "&lt;")}</span>
          <span class="gf-tnum" style="color:var(--gf-n-muted);flex-shrink:0;">${clock}</span>
        </div>
        <div style="font-size:11.5px;font-weight:700;color:var(--gf-n-text);margin-top:3px;line-height:1.4;">${String(it.title).replace(/</g, "&lt;")}</div>
        ${it.summary ? `<p style="font-size:10.5px;color:#cbd5e1;margin:4px 0 0 0;line-height:1.5;">${String(it.summary).replace(/</g, "&lt;")}</p>` : ""}
      </div>
    `).join("");

    return `
      <div class="gf-sub-feed">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;">
          <div style="font-size:10px;font-weight:800;letter-spacing:.03em;color:#fbbf24;text-transform:uppercase;min-width:0;word-break:break-word;">${sectionTitle}</div>
          <span style="flex-shrink:0;border:1px solid rgba(244,63,94,.4);background:rgba(244,63,94,.14);color:#fda4af;border-radius:999px;padding:2px 8px;font-size:9px;font-weight:800;">${tagLabel}</span>
        </div>
        ${listHtml}
      </div>
    `;
  }

  function renderUI(state) {
    const sec = document.getElementById("view-news");
    if (!sec || !state) return;
    injectStyles();
    sec.setAttribute("aria-busy", "false");
    sec.setAttribute("data-gf-news-owner", "News.js");

    const chipsHtml = SOURCE_BADGES.map((s) => `<span class="gf-src-chip">${s}</span>`).join("");

    const fourSlidesHtml = state.slides.map((sl, idx) => `
      <div class="gf-news-slide" role="tabpanel" aria-label="Slide ${idx + 1}: ${sl.title}">
        <div class="gf-slide-head">
          <div class="gf-slide-title-wrap">
            <div style="font-size:15px;font-weight:800;line-height:1.25;color:var(--gf-n-text);word-break:break-word;">${sl.title}</div>
            <div class="gf-tnum" style="font-size:10.5px;color:var(--gf-n-muted);margin-top:4px;line-height:1.4;">Auto 2 Jam (${state.updated_wib}) • 22 Sumber • Geser →</div>
          </div>
          <span class="gf-pill-accent">${sl.badge}</span>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:11px;">${chipsHtml}</div>
        <div class="gf-inner-box">
          <div style="font-size:10.5px;font-weight:800;letter-spacing:.02em;color:var(--gf-n-accent);line-height:1.4;word-break:break-word;">${sl.boxTitle}</div>
          <div style="font-size:10px;font-weight:700;color:var(--gf-n-accent);opacity:.88;margin-top:5px;word-break:break-word;">${sl.model}</div>
          <p style="font-size:12px;color:var(--gf-n-text);line-height:1.58;margin:7px 0 0 0;word-break:break-word;">${sl.body}</p>
          <div class="gf-tnum" style="border-top:1px solid var(--gf-n-border);margin-top:10px;padding-top:7px;font-size:10px;color:var(--gf-n-muted);">${sl.footer}</div>
        </div>
        ${renderSubFeedHtml(sl.items, state.updated_wib, sl.feedTitle, sl.feedTag)}
      </div>
    `).join("");

    const slideFiveHtml = `
      <div class="gf-news-slide" role="tabpanel" aria-label="Slide 5: Ringkasan Berita & All-NVIDIA">
        <div class="gf-slide-head">
          <div class="gf-slide-title-wrap">
            <div style="font-size:15px;font-weight:800;line-height:1.25;color:var(--gf-n-text);">Ringkasan Berita &amp; All-NVIDIA</div>
            <div class="gf-tnum" style="font-size:10.5px;color:var(--gf-n-muted);margin-top:4px;line-height:1.4;">Update ${state.updated_wib} • Auto 2 Jam (nemotron-3-ultra-550b-a55b)</div>
          </div>
          <button type="button" data-gf-force-news class="gf-pill-accent" style="cursor:pointer;flex-shrink:0;min-height:32px;">AUTO 2 JAM</button>
        </div>
        <div class="gf-grid-2">
          <div class="gf-box-usd">
            <div style="font-size:10.5px;font-weight:800;color:#f8fafc;line-height:1.35;">ARAH DOLAR AS (USD / DXY)</div>
            <div style="font-size:11.5px;font-weight:800;color:#34d399;margin-top:5px;line-height:1.3;">${state.usdBias}</div>
            <p style="font-size:11px;color:#e2e8f0;line-height:1.55;margin:7px 0 0 0;">${state.dxyText}</p>
          </div>
          <div class="gf-box-gold">
            <div style="font-size:10.5px;font-weight:800;color:#f8fafc;line-height:1.35;">ARAH EMAS (XAU/USD)</div>
            <div style="font-size:11.5px;font-weight:800;color:${state.goldBias.includes("GOOD") ? "#34d399" : "#fb7185"};margin-top:5px;line-height:1.3;">${state.goldBias}</div>
            <p style="font-size:11px;color:#e2e8f0;line-height:1.55;margin:7px 0 0 0;">${state.goldText}</p>
          </div>
        </div>
        ${renderSubFeedHtml((state.articles || []).slice(0, 5), state.updated_wib, "RINGKASAN BERITA UTAMA 22 SUMBER & PENJELASAN DAMPAKNYA", "ALL-NVIDIA")}
      </div>
    `;

    sec.innerHTML = `
      <div class="gf-news-track" id="gfNewsCarouselTrack" role="region" aria-label="Carousel Analisis NVIDIA Nemotron">
        ${fourSlidesHtml}
        ${slideFiveHtml}
      </div>
      <div class="gf-nav-bar">
        <button type="button" class="gf-slide-btn" id="gfSlidePrev" aria-label="Slide sebelumnya">← Prev</button>
        <div class="gf-dots" id="gfNewsCarouselDots" role="tablist" aria-label="Pilih slide analisis">
          <button type="button" role="tab" class="gf-dot" data-slide-idx="0" aria-label="Slide 1"></button>
          <button type="button" role="tab" class="gf-dot" data-slide-idx="1" aria-label="Slide 2"></button>
          <button type="button" role="tab" class="gf-dot" data-slide-idx="2" aria-label="Slide 3"></button>
          <button type="button" role="tab" class="gf-dot" data-slide-idx="3" aria-label="Slide 4"></button>
          <button type="button" role="tab" class="gf-dot" data-slide-idx="4" aria-label="Slide 5"></button>
        </div>
        <button type="button" class="gf-slide-btn" id="gfSlideNext" aria-label="Slide berikutnya">Next →</button>
      </div>
    `;

    renderedSlotKey = state.slotKey;

    const track = document.getElementById("gfNewsCarouselTrack");
    const dots = Array.from(document.querySelectorAll("#gfNewsCarouselDots .gf-dot"));
    const updateDots = (idx) => dots.forEach((d, i) => {
      const active = i === idx;
      d.classList.toggle("active", active);
      d.setAttribute("aria-selected", active ? "true" : "false");
    });

    const goSlide = (idx, smooth = true) => {
      if (!track) return;
      activeSlideIdx = Math.min(4, Math.max(0, idx));
      track.scrollTo({ left: activeSlideIdx * track.clientWidth, behavior: smooth ? "smooth" : "auto" });
      updateDots(activeSlideIdx);
    };

    if (track && dots.length) {
      updateDots(activeSlideIdx);
      if (activeSlideIdx > 0) requestAnimationFrame(() => goSlide(activeSlideIdx, false));
      track.addEventListener("scroll", () => {
        const w = Math.max(1, track.clientWidth);
        activeSlideIdx = Math.min(4, Math.max(0, Math.round(track.scrollLeft / w)));
        updateDots(activeSlideIdx);
      }, { passive: true });
      dots.forEach((d) => {
        d.addEventListener("click", () => goSlide(Number(d.dataset.slideIdx || 0)));
        d.addEventListener("keydown", (e) => {
          if (e.key === "ArrowRight") goSlide(activeSlideIdx + 1);
          else if (e.key === "ArrowLeft") goSlide(activeSlideIdx - 1);
        });
      });
      const prev = document.getElementById("gfSlidePrev");
      const next = document.getElementById("gfSlideNext");
      if (prev) prev.addEventListener("click", () => goSlide(activeSlideIdx - 1));
      if (next) next.addEventListener("click", () => goSlide(activeSlideIdx + 1));
    }

    const btn = sec.querySelector("[data-gf-force-news]");
    if (btn) btn.addEventListener("click", () => renderNewsSnapshot(true, true));
  }

  function armTimer(info) {
    if (boundaryTimer) clearTimeout(boundaryTimer);
    boundaryTimer = setTimeout(() => renderNewsSnapshot(true, false), Math.max(2000, info.delayMs));
  }

  async function renderNewsSnapshot(force = false, manual = false) {
    if (isSyncing) return;
    const info = getCycleInfo();
    const sec = document.getElementById("view-news");
    if (!force && renderedSlotKey === info.slotKey && sec && sec.querySelector("#gfNewsCarouselTrack")) {
      armTimer(info);
      return;
    }

    let stored = null;
    try {
      ["gf_news_module_cycle_v1", "gf_news_module_cycle_v2", "gf_news_5slide_v3", "gf_news_5slide_v4", "gf_news_master_5slide_v106", "gf_news_unified_5slide_v107"].forEach((k) => localStorage.removeItem(k));
      stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    } catch (_) {}

    if (!force && stored && stored.slotKey === info.slotKey && Array.isArray(stored.slides) && stored.slides.length === 4) {
      renderUI(stored);
      armTimer(info);
      return;
    }

    isSyncing = true;
    if (sec && !sec.querySelector("#gfNewsCarouselTrack")) renderSkeleton(sec);
    try {
      const articles = await fetchFreshArticles();
      const next = buildState(Date.now(), info, articles);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch (_) {}
      renderUI(next);
      armTimer(getCycleInfo());
      window.dispatchEvent(new CustomEvent("gfxc:news-updated", { detail: next }));
      if (manual) showDockSafeToast(`Berita diperbarui (${next.updated_wib})`);
    } finally {
      isSyncing = false;
    }
  }

  function ensureNewsSection() {
    let sec = document.getElementById("view-news");
    if (!sec) {
      const main = document.querySelector("main") || document.body;
      sec = document.createElement("section");
      sec.id = "view-news";
      sec.className = "hidden space-y-3";
      main.appendChild(sec);
    }
    renderNewsSnapshot(false, false);
    return sec;
  }

  function boot() {
    ensureNewsSection();
    if (window.GenZHub && typeof window.GenZHub.register === "function") {
      window.GenZHub.register("news", {
        ensureView: ensureNewsSection,
        refresh: () => renderNewsSnapshot(true, true)
      });
    }
    setInterval(() => renderNewsSnapshot(false, false), 15000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) renderNewsSnapshot(false, false); });
  }

  window.GenZNewsModule = {
    ready: true,
    version: "v108-all-skills",
    module: "News.js",
    ensureView: ensureNewsSection,
    refresh: () => renderNewsSnapshot(true, true)
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
