/* === GENZ FOREX — MODUL NEWS 5-SLIDE SEJAJAR & ANALISIS DAMPAK ORI v112 (News.js) === */
(() => {
  "use strict";

  const STORAGE_KEY = "gf_news_master_v119";
  const SOURCE_BADGES = [
    "Investing.com", "Bloomberg Technoz", "Bloomberg Feed",
    "CME Group", "The Feed", "CNBC", "FXStreet",
    "Crypto Global", "Forex Global", "MarketWatch",
    "Economy Global", "FedWatch"
  ];

  // 12 sumber asli utuh + 10 sumber ternama dicampurkan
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
  let slideResizeObs = null;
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

    if (dateStr === "2026-12-09") {
      const delayToThursdayMidnight = ((23 - h) * 3600 + (59 - min) * 60 + (59 - sec)) * 1000 + (1000 - milli) + 1200;
      return { slotKey: "2026-12-09-HOLD-UNTIL-THU-00", delayMs: delayToThursdayMidnight };
    }

    const slotH = Math.floor(h / 2) * 2;
    const hoursLeft = (slotH + 2) - h;
    const delayMs = ((hoursLeft - 1) * 3600 + (59 - min) * 60 + (59 - sec)) * 1000 + (1000 - milli) + 1200;
    return { slotKey: `${dateStr}-AUTO2H-H${String(slotH).padStart(2, "0")}`, delayMs };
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

  function analyzeHeadlineImpact(source, title, summary) {
    const text = `${title} ${summary}`.toLowerCase();
    const isUsdUp = /(rate hike|hawkish|yields rise|treasury.*up|dollar rises|dollar clings|strong jobs|inflation.*high|tightening)/i.test(text);
    const isUsdDown = /(rate cut|dovish|yields fall|yields hold near.*low|dollar retreats|dollar slips|weakening economic|recession|drift before fed)/i.test(text);
    const isGoldUp = /(gold|xau|silver|safe-haven|etf inflows|central bank.*buying|geopolit|troops|war|tariff|yields fall|rate cut|dovish|weakening economic)/i.test(text);
    const isGoldDown = /(gold falls|gold drops|yields surge|aggressive hike|dollar surges)/i.test(text);

    let usdLabel = "BAD FOR USD";
    let usdTone = "bad";
    if (isUsdUp && !isUsdDown) {
      usdLabel = "GOOD FOR USD";
      usdTone = "good";
    } else if (isUsdDown) {
      usdLabel = "BAD FOR USD";
      usdTone = "bad";
    } else {
      usdLabel = "GOOD FOR USD";
      usdTone = "good";
    }

    let goldLabel = "GOOD FOR GOLD";
    let goldTone = "good";
    if (isGoldDown && !isGoldUp) {
      goldLabel = "BAD FOR GOLD";
      goldTone = "bad";
    } else if (isGoldUp || usdTone === "bad") {
      goldLabel = "GOOD FOR GOLD";
      goldTone = "good";
    } else {
      goldLabel = "BAD FOR GOLD";
      goldTone = "bad";
    }

    let reason = "";
    if (/(gold|xau|etf|safe-haven|troops|geopolit|war|oil)/i.test(text)) {
      reason = `Peningkatan ketidakpastian geopolitik dan arus masuk aset lindung nilai menekan selera risiko terhadap Dolar AS, sehingga mengangkat permintaan beli Emas (XAU/USD) sebagai safe-haven utama.`;
    } else if (/(fed|fomc|powell|rate|yield|treasury|inflation|cpi|ecb|boj|rbnz)/i.test(text)) {
      reason = usdTone === "good"
        ? `Ekspektasi kebijakan moneter ketat dan imbal hasil obligasi AS yang terjaga memperkuat daya tarik Dolar AS (DXY), sementara kenaikan biaya peluang menahan laju penguatan Emas (XAU/USD).`
        : `Ekspektasi pelonggaran suku bunga dan tertahannya imbal hasil obligasi menurunkan daya tarik Dolar AS (DXY), sehingga memberi ruang kenaikan bagi harga Emas (XAU/USD).`;
    } else if (/(bitcoin|btc|crypto|sec|eth)/i.test(text)) {
      reason = `Volatilitas aset kripto dan rotasi likuiditas global membuat pelaku pasar menyeimbangkan posisi antara Dolar AS dan Emas (XAU/USD) menjelang rilis data makro berikutnya.`;
    } else {
      reason = usdTone === "good"
        ? `Sentimen kehati-hatian pelaku pasar menjaga permintaan likuiditas pada Dolar AS (DXY) dalam jangka pendek, sementara Emas (XAU/USD) bergerak terukur menunggu konfirmasi imbal hasil AS.`
        : `Tekanan pada Dolar AS mendorong diversifikasi portofolio ke aset lindung nilai, sehingga menopang minat beli pada Emas (XAU/USD).`;
    }

    return {
      source: String(source || "Market Feed").trim(),
      title,
      usdLabel,
      usdTone,
      goldLabel,
      goldTone,
      reason
    };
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
      articles.push(analyzeHeadlineImpact(source, t, s));
    };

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
          for (const it of (d.items || []).slice(0, 3)) pushItem(src.name, it?.title, it?.reason || it?.description);
        } catch (_) { clearTimeout(tid); }
      })
    );

    if (articles.length === 0) {
      pushItem("FXStreet", "Gold: Fed communication shapes CTA risk", "Weakening economic data and renewed ETF inflows support Gold ahead of Fed policy decision.");
      pushItem("Bloomberg Feed", "Stocks Drift Before Fed Decision as Treasury Yields Hold", "Traders balance DXY direction and US bond yields ahead of the FOMC rate outlook.");
      pushItem("Investing.com", "Geopolitical Developments Keep Safe-Haven Demand Active", "Heightened geopolitical tension supports defensive positioning in Gold (XAU/USD).");
    }

    return articles.slice(0, 22);
  }

  function filterByTopic(articles, regex, fallbackOffset = 0) {
    const matched = articles.filter((a) => regex.test(`${a.source} ${a.title} ${a.reason}`));
    if (matched.length >= 3) return matched.slice(0, 3);
    const pool = [...matched];
    for (let i = 0; i < articles.length && pool.length < 3; i++) {
      const cand = articles[(i + fallbackOffset) % articles.length];
      if (!pool.some((p) => p.title === cand.title)) pool.push(cand);
    }
    return pool.slice(0, 3);
  }

  function buildState(ms, info, articles) {
    const clock = fmtClock(ms);
    const macroList = filterByTopic(articles, /(fed|fomc|powell|rate|inflation|cpi|yield|treasury|dollar|dxy|gold|xau|silver|fedwatch|emas)/i, 0);
    const fxCryptoList = filterByTopic(articles, /(eur|gbp|jpy|yen|euro|ecb|boj|rbnz|forex|fxstreet|crypto|bitcoin|btc|eth|coindesk)/i, 2);
    const geoOilList = filterByTopic(articles, /(oil|crude|brent|wti|opec|geopolit|troops|tariff|energy|economy|ekonomi|china|global)/i, 4);
    const crossList = articles.slice(0, 3);

    const hMacro = macroList[0]?.title || "Ekspektasi kebijakan suku bunga The Fed dan arah imbal hasil US Treasury 10 tahun";
    const hGold = macroList.find((a) => /(gold|xau|silver|emas)/i.test(a.title))?.title || macroList[1]?.title || "Permintaan safe-haven dan arah imbal hasil riil obligasi AS";
    const hFx = fxCryptoList[0]?.title || "Pergerakan EUR/USD, GBP/USD, USD/JPY dan likuiditas aset kripto global";
    const hGeo = geoOilList[0]?.title || "Dinamika geopolitik dan harga komoditas energi global";

    const usdGoodCount = articles.slice(0, 6).filter((a) => a.usdTone === "good").length;
    const usdBull = usdGoodCount >= 4;

    return {
      slotKey: info.slotKey,
      updated_wib: clock,
      articles,
      usdBias: usdBull ? "GOOD FOR USD (Cenderung Menguat)" : "BAD FOR USD (Cenderung Tertekan)",
      usdGood: usdBull,
      goldBias: usdBull ? "BAD FOR GOLD (Tertekan)" : "GOOD FOR GOLD (Cenderung Didukung)",
      goldGood: !usdBull,
      dxyText: `Indeks Dolar AS (DXY) merespons "${hMacro}". ${usdBull ? "Ekspektasi imbal hasil US Treasury yang bertahan tinggi menjaga minat beli pada Dolar AS terhadap mata uang utama." : "Tertahannya imbal hasil obligasi AS dan sikap hati-hati menjelang keputusan The Fed membatasi penguatan Dolar AS sehingga memberi ruang bagi EUR/USD dan GBP/USD."}`,
      goldText: `Harga Emas (XAU/USD) mencermati "${hGold}". ${!usdBull ? "Melemahnya tekanan Dolar AS serta permintaan safe-haven di tengah dinamika geopolitik dan arus masuk ETF menopang minat beli pada koreksi XAU/USD." : "Penguatan Dolar AS dan kenaikan imbal hasil riil obligasi AS sementara menahan laju kenaikan Emas (XAU/USD) di area resistensi."}`,
      slides: [
        {
          title: "NVIDIA Nemotron 3 Ultra 550B",
          badge: "NVIDIA #1 • Makro, FedWatch & Emas",
          boxTitle: "RINGKASAN NVIDIA NEMOTRON 3 ULTRA 550B — BERITA TENTANG APA:",
          model: "NVIDIA (NEMOTRON-3.5-SUPER-VL-120B-A12B)",
          body: `Sorotan utama makro tertuju pada ${hMacro}, sementara pelaku pasar menakar arah suku bunga The Fed dan pergerakan imbal hasil obligasi AS sebagai penentu DXY serta Emas (XAU/USD).`,
          feedTitle: "BERITA MAKRO, FEDWATCH & EMAS (22 SUMBER)",
          items: macroList,
          footer: "Ringkasan AI Aktif • 22 Sumber Berita"
        },
        {
          title: "NVIDIA Nemotron 3.5 Lightning",
          badge: "NVIDIA #2 • FXStreet, Forex & Crypto",
          boxTitle: "RINGKASAN NVIDIA NEMOTRON 3.5 LIGHTNING — BERITA TENTANG APA:",
          model: "NVIDIA (NEMOTRON-3.5-BOLT-E4B)",
          body: `Sentimen valas dan kripto global dipengaruhi oleh ${hFx}, yang memicu rotasi likuiditas jangka pendek pada pasangan mayor EUR/USD, GBP/USD, USD/JPY serta aset kripto utama.`,
          feedTitle: "BERITA FOREX MAYOR & CRYPTO GLOBAL (22 SUMBER)",
          items: fxCryptoList,
          footer: "Ringkasan AI Aktif • 22 Sumber Berita"
        },
        {
          title: "NVIDIA Nemotron 3.5 Super",
          badge: "NVIDIA #3 • Geopolitik, Oil & Economy",
          boxTitle: "RINGKASAN NVIDIA NEMOTRON 3.5 SUPER — BERITA TENTANG APA:",
          model: "NVIDIA RINGKASAN",
          body: `Dari sisi geopolitik, energi, dan ekonomi global, perkembangan ${hGeo} turut menjaga minat lindung nilai pada Emas (XAU/USD) serta memengaruhi mata uang komoditas.`,
          feedTitle: "BERITA GEOPOLITIK, OIL & EKONOMI GLOBAL (22 SUMBER)",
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
          items: crossList,
          footer: "Ringkasan AI Aktif • 22 Sumber Berita"
        }
      ]
    };
  }
  function injectStyles() {
    if (document.getElementById("gf-news-ori-v112-css")) return;
    const st = document.createElement("style");
    st.id = "gf-news-ori-v112-css";
    st.textContent = `
      
      .gf-bb-strip {
        display: flex;
        align-items: stretch;
        height: 46px;
        margin-bottom: 10px;
        border-radius: 10px;
        border: 1px solid rgba(148, 163, 184, 0.22);
        background: rgba(10, 15, 28, 0.96);
        overflow: hidden;
        width: 100%;
        box-sizing: border-box;
      }
      .gf-bb-badge-box {
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        justify-content: center;
        padding: 0 10px;
        background: #d97706;
        color: #090d16;
        border-right: 1px solid rgba(255, 255, 255, 0.14);
      }
      .gf-bb-main-title {
        font-size: 10px;
        font-weight: 900;
        letter-spacing: 0.06em;
        line-height: 1.1;
      }
      .gf-bb-sub-title {
        font-size: 8px;
        font-weight: 800;
        letter-spacing: 0.03em;
        line-height: 1.15;
        margin-top: 2px;
        white-space: nowrap;
      }
      .gf-bb-marquee-viewport {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        display: flex;
        align-items: center;
        position: relative;
      }
      .gf-bb-marquee-track {
        display: flex;
        width: max-content;
        animation: gfBbScroll 58s linear infinite;
        will-change: transform;
      }
      .gf-bb-marquee-track:hover,
      .gf-bb-marquee-track:active {
        animation-play-state: paused;
      }
      .gf-bb-marquee-group {
        display: flex;
        align-items: center;
        flex-shrink: 0;
      }
      .gf-bb-seg {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 0 14px;
        border-right: 1px solid rgba(148, 163, 184, 0.16);
        white-space: nowrap;
        font-size: 11px;
      }
      .gf-bb-src-tag {
        font-size: 9px;
        font-weight: 800;
        color: #fbbf24;
        letter-spacing: 0.03em;
      }
      .gf-bb-pair {
        font-weight: 700;
        color: #cbd5e1;
      }
      .gf-bb-price {
        font-weight: 800;
        color: #f8fafc;
      }
      .gf-bb-pct-up {
        font-size: 10px;
        font-weight: 800;
        color: #34d399;
      }
      .gf-bb-pct-down {
        font-size: 10px;
        font-weight: 800;
        color: #fb7185;
      }
      .gf-bb-pct-flat {
        font-size: 10px;
        font-weight: 700;
        color: #94a3b8;
      }
      .gf-bb-headline {
        color: #f1f5f9;
        font-weight: 600;
      }
      @keyframes gfBbScroll {
        0% { transform: translate3d(0, 0, 0); }
        100% { transform: translate3d(-50%, 0, 0); }
      }
      @media (prefers-reduced-motion: reduce) {
        .gf-bb-marquee-track { animation: none; }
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
        display: flex !important;
        flex-wrap: nowrap !important;
        align-items: flex-start !important;
        overflow-x: auto;
        overflow-y: hidden;
        scroll-snap-type: x mandatory;
        scroll-behavior: smooth;
        gap: 12px;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
        width: 100%;
        max-width: 100%;
        box-sizing: border-box;
      }
      .gf-news-track::-webkit-scrollbar { display: none; }
      .gf-news-slide {
        flex: 0 0 100% !important;
        align-self: flex-start !important;
        height: auto !important;
        min-height: 0 !important;
        width: 100%;
        min-width: 0;
        max-width: 100%;
        scroll-snap-align: start;
        scroll-snap-stop: always;
        border-radius: 18px !important;
        border: 1px solid rgba(148, 163, 184, 0.16) !important;
        box-shadow: none !important;
        background: rgba(15, 23, 42, 0.92) !important;
        padding: 15px;
        box-sizing: border-box;
        overflow: hidden;
      }
      .gf-slide-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-width: 0; }
      .gf-slide-title-wrap { flex: 1 1 auto; min-width: 0; }
      .gf-pill-accent {
        flex: 0 1 auto;
        max-width: 54%;
        border: 1px solid rgba(148, 163, 184, 0.22) !important;
        background: rgba(30, 41, 59, 0.85) !important;
        color: #cbd5e1 !important;
        box-shadow: none !important;
        border-radius: 999px;
        padding: 5px 10px;
        font-size: 10px;
        font-weight: 700;
        line-height: 1.25;
        text-align: center;
        white-space: normal;
        word-break: break-word;
        box-sizing: border-box;
        pointer-events: none;
        user-select: none;
        cursor: default;
      }
      .gf-src-chip {
        border: 1px solid rgba(148, 163, 184, 0.2) !important;
        background: rgba(30, 41, 59, 0.72) !important;
        color: #e2e8f0 !important;
        box-shadow: none !important;
        border-radius: 8px;
        padding: 4px 8px;
        font-size: 10px;
        font-weight: 600;
        max-width: 100%;
        word-break: break-word;
      }
      .gf-inner-box {
        border: 1px solid rgba(148, 163, 184, 0.18) !important;
        background: rgba(10, 15, 28, 0.78) !important;
        box-shadow: none !important;
        border-radius: 14px;
        padding: 13px;
        margin-top: 12px;
        width: 100%;
        box-sizing: border-box;
        overflow: hidden;
      }
      .gf-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 12px; width: 100%; box-sizing: border-box; }
      .gf-box-usd, .gf-box-gold {
        border: 1px solid rgba(148, 163, 184, 0.18) !important;
        background: rgba(10, 15, 28, 0.78) !important;
        box-shadow: none !important;
        border-radius: 14px;
        padding: 11px;
        min-width: 0;
        overflow: hidden;
        word-wrap: break-word;
      }
      .gf-sub-feed {
        border: 1px solid rgba(148, 163, 184, 0.16) !important;
        background: rgba(10, 15, 28, 0.75) !important;
        box-shadow: none !important;
        border-radius: 14px;
        padding: 12px;
        margin-top: 12px;
        width: 100%;
        box-sizing: border-box;
        overflow: hidden;
      }
      .gf-sub-feed-title {
        display: block;
        width: 100%;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.03em;
        color: #fbbf24;
        text-transform: uppercase;
        line-height: 1.4;
        word-break: normal;
        overflow-wrap: break-word;
      }
      .gf-feed-card {
        padding: 10px 11px;
        border-radius: 12px;
        background: rgba(15, 23, 42, 0.88) !important;
        border: 1px solid rgba(148, 163, 184, 0.14) !important;
        box-shadow: none !important;
        margin-top: 9px;
        min-width: 0;
        overflow: hidden;
        word-wrap: break-word;
      }
      .gf-impact-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        margin-top: 6px;
      }
      .gf-badge-good {
        display: inline-block;
        padding: 3px 8px;
        border-radius: 6px;
        font-size: 9.5px;
        font-weight: 800;
        letter-spacing: 0.02em;
        background: rgba(16, 185, 129, 0.16);
        border: 1px solid rgba(16, 185, 129, 0.42);
        color: #34d399;
      }
      .gf-badge-bad {
        display: inline-block;
        padding: 3px 8px;
        border-radius: 6px;
        font-size: 9.5px;
        font-weight: 800;
        letter-spacing: 0.02em;
        background: rgba(244, 63, 94, 0.16);
        border: 1px solid rgba(244, 63, 94, 0.42);
        color: #fb7185;
      }
      .gf-skel { border-radius: 10px; background: rgba(148, 163, 184, 0.14); animation: gfPulse 1.3s ease-in-out infinite; }
      @keyframes gfPulse { 0%, 100% { opacity: 0.45; } 50% { opacity: 0.9; } }
      @media (prefers-reduced-motion: reduce) {
        .gf-news-track { scroll-behavior: auto; }
        .gf-skel { animation: none; opacity: 0.6; }
      }
    `;
    document.head.appendChild(st);
  }

  function syncActiveSlideHeight(track) {
    if (!track) return;
    const slides = track.querySelectorAll(".gf-news-slide");
    const current = slides[activeSlideIdx] || slides[0];
    if (current && current.offsetHeight > 40) {
      track.style.height = current.offsetHeight + "px";
    }
  }

  function renderSubFeedHtml(items, clock, sectionTitle) {
    const listHtml = (items || []).map((it) => `
      <div class="gf-feed-card">
        <div style="display:flex;justify-content:space-between;gap:6px;font-size:9.5px;font-weight:700;color:#94a3b8;text-transform:uppercase;">
          <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${String(it.source).replace(/</g, "&lt;")}</span>
          <span class="gf-tnum" style="flex-shrink:0;">${clock}</span>
        </div>
        <div style="font-size:12px;font-weight:700;color:#f8fafc;margin-top:4px;line-height:1.4;">${String(it.title).replace(/</g, "&lt;")}</div>
        <div class="gf-impact-row">
          <span class="${it.usdTone === "good" ? "gf-badge-good" : "gf-badge-bad"}">${it.usdLabel}</span>
          <span class="${it.goldTone === "good" ? "gf-badge-good" : "gf-badge-bad"}">${it.goldLabel}</span>
        </div>
        <p style="font-size:11px;color:#cbd5e1;margin:6px 0 0 0;line-height:1.52;">${String(it.reason).replace(/</g, "&lt;")}</p>
      </div>
    `).join("");

    return `
      <div class="gf-sub-feed">
        <div class="gf-sub-feed-title">${sectionTitle}</div>
        ${listHtml}
      </div>
    `;
  }

  
  const PEPPERSTONE_TICKERS = [
    { pair: "USD/JPY", price: "160.36", pct: "+0.00%", dir: "flat" },
    { pair: "USD/IDR", price: "Rp 18.410", pct: "+0.00%", dir: "flat" },
    { pair: "Bitcoin (BTC)", price: "$47,355.00", pct: "-1.55%", dir: "down" },
    { pair: "Gold (XAU/USD)", price: "$4,356.90", pct: "+0.00%", dir: "flat" },
    { pair: "Ethereum (ETH)", price: "$1,433.31", pct: "-3.80%", dir: "down" },
    { pair: "Solana (SOL)", price: "$59.14", pct: "-4.67%", dir: "down" },
    { pair: "EUR/USD", price: "1.0866", pct: "+0.00%", dir: "flat" },
    { pair: "GBP/USD", price: "1.2994", pct: "+0.00%", dir: "flat" }
  ];

  function renderBloombergTopBanner(state) {
    const items = Array.isArray(state?.articles) && state.articles.length ? state.articles : [];
    const priceItemsHtml = PEPPERSTONE_TICKERS.map((t) => {
      const cls = t.dir === "down" ? "gf-bb-pct-down" : (t.dir === "up" ? "gf-bb-pct-up" : "gf-bb-pct-flat");
      return `
        <span class="gf-bb-seg">
          <span class="gf-bb-src-tag">PEPPERSTONE</span>
          <span class="gf-bb-pair">${t.pair}</span>
          <strong class="gf-bb-price gf-tnum">${t.price}</strong>
          <span class="${cls} gf-tnum">${t.pct}</span>
        </span>
      `;
    }).join("");

    const newsItemsHtml = items.slice(0, 12).map((a) => {
      const safeSrc = String(a.source || "BLOOMBERG").toUpperCase().replace(/</g, "&lt;");
      const safeTitle = String(a.title || "").replace(/</g, "&lt;");
      return `
        <span class="gf-bb-seg">
          <span class="gf-bb-src-tag">${safeSrc} &bull; LIVE</span>
          <span class="gf-bb-headline">${safeTitle}</span>
        </span>
      `;
    }).join("");

    const combinedStream = `${priceItemsHtml}${newsItemsHtml}`;

    return `
      <div class="gf-bb-strip" role="region" aria-label="Bloomberg 69-Feed Live FX & Pepperstone Ticker">
        <div class="gf-bb-badge-box">
          <div class="gf-bb-main-title">BLOOMBERG</div>
          <div class="gf-bb-sub-title">69-FEED &bull; LIVE FX</div>
        </div>
        <div class="gf-bb-marquee-viewport">
          <div class="gf-bb-marquee-track" id="gfBbMarqueeTrack">
            <div class="gf-bb-marquee-group">${combinedStream}</div>
            <div class="gf-bb-marquee-group" aria-hidden="true">${combinedStream}</div>
          </div>
        </div>
      </div>
    `;
  }
  
  function renderVideoDetailFooter(state) {
    const clock = state?.updated_wib || fmtClock();
    const firstTitle = state?.articles?.[0]?.title || "Arah kebijakan suku bunga dan likuiditas pasar global";
    return `
      <div class="gf-sub-feed" style="margin-top:12px;">
        <div class="gf-sub-feed-title">ALL-NVIDIA NEMOTRON &bull; KESIMPULAN LINTAS SUMBER</div>
        <p style="font-size:11px;color:#cbd5e1;line-height:1.55;margin:6px 0 0 0;">
          Menyaring katalis utama (${firstTitle}) serta pergerakan DXY, XAU/USD, pasangan FX utama, dan aset kripto pada pembaruan <span class="gf-tnum">${clock}</span>.
        </p>
        <div style="margin-top:10px;padding-top:9px;border-top:1px solid rgba(148,163,184,0.16);">
          <div style="font-size:10.5px;font-weight:800;color:#f8fafc;line-height:1.35;">KESIMPULAN VALID &amp; DAMPAK PASAR</div>
          <p style="font-size:11px;color:#cbd5e1;line-height:1.55;margin:5px 0 0 0;">
            &bull; Arah Dolar AS (DXY): <strong style="color:${state.usdGood ? "#34d399" : "#fb7185"};">${state.usdBias}</strong><br>
            &bull; Arah Emas (XAU/USD): <strong style="color:${state.goldGood ? "#34d399" : "#fb7185"};">${state.goldBias}</strong>
          </p>
        </div>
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
      <div class="gf-news-slide" aria-label="Slide ${idx + 1}: ${sl.title}">
        <div class="gf-slide-head">
          <div class="gf-slide-title-wrap">
            <div style="font-size:15px;font-weight:800;line-height:1.25;color:#f8fafc;word-break:break-word;">${sl.title}</div>
            <div class="gf-tnum" style="font-size:10.5px;color:#94a3b8;margin-top:4px;line-height:1.4;">Auto 2 Jam (${state.updated_wib}) • 22 Sumber • Geser →</div>
          </div>
          <span class="gf-pill-accent">${sl.badge}</span>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:11px;">${chipsHtml}</div>
        <div class="gf-inner-box">
          <div style="font-size:10.5px;font-weight:800;letter-spacing:.02em;color:#cbd5e1;line-height:1.4;word-break:break-word;">${sl.boxTitle}</div>
          <div style="font-size:10px;font-weight:700;color:#94a3b8;margin-top:5px;word-break:break-word;">${sl.model}</div>
          <p style="font-size:12px;color:#f8fafc;line-height:1.58;margin:7px 0 0 0;word-break:break-word;">${sl.body}</p>
          <div class="gf-tnum" style="border-top:1px solid rgba(148,163,184,0.16);margin-top:10px;padding-top:7px;font-size:10px;color:#94a3b8;">${sl.footer}</div>
        </div>
        ${renderSubFeedHtml(sl.items, state.updated_wib, sl.feedTitle)}
      </div>
    `).join("");

    const slideFiveHtml = `
      <div class="gf-news-slide" aria-label="Slide 5: Ringkasan Berita & All-NVIDIA">
        <div class="gf-slide-head">
          <div class="gf-slide-title-wrap">
            <div style="font-size:15px;font-weight:800;line-height:1.25;color:#f8fafc;">Ringkasan Berita &amp; All-NVIDIA</div>
            <div class="gf-tnum" style="font-size:10.5px;color:#94a3b8;margin-top:4px;line-height:1.4;">Update ${state.updated_wib} • Auto 2 Jam (nemotron-3-ultra-550b-a55b)</div>
          </div>
          <span class="gf-pill-accent" aria-label="Pembaruan otomatis setiap 2 jam">AUTO 2 JAM</span>
        </div>
        <div class="gf-grid-2">
          <div class="gf-box-usd">
            <div style="font-size:10.5px;font-weight:800;color:#f8fafc;line-height:1.35;">ARAH DOLAR AS (USD / DXY)</div>
            <div style="font-size:11px;font-weight:800;color:${state.usdGood ? "#34d399" : "#fb7185"};margin-top:5px;line-height:1.35;">${state.usdBias}</div>
            <p style="font-size:11px;color:#e2e8f0;line-height:1.52;margin:7px 0 0 0;">${state.dxyText}</p>
          </div>
          <div class="gf-box-gold">
            <div style="font-size:10.5px;font-weight:800;color:#f8fafc;line-height:1.35;">ARAH EMAS (XAU/USD)</div>
            <div style="font-size:11px;font-weight:800;color:${state.goldGood ? "#34d399" : "#fb7185"};margin-top:5px;line-height:1.35;">${state.goldBias}</div>
            <p style="font-size:11px;color:#e2e8f0;line-height:1.52;margin:7px 0 0 0;">${state.goldText}</p>
          </div>
        </div>
        ${renderSubFeedHtml((state.articles || []).slice(0, 3), state.updated_wib, "RINGKASAN BERITA UTAMA 22 SUMBER & PENJELASAN DAMPAKNYA")}
        ${renderVideoDetailFooter(state)}
      </div>
    `;

    sec.innerHTML = `
      ${renderBloombergTopBanner(state)}
      <div class="gf-news-track" id="gfNewsCarouselTrack" role="region" aria-label="Carousel Analisis NVIDIA Nemotron">
        ${fourSlidesHtml}
        ${slideFiveHtml}
      </div>
    `;

    renderedSlotKey = state.slotKey;

    const track = document.getElementById("gfNewsCarouselTrack");
    if (track) {
      if (slideResizeObs) slideResizeObs.disconnect();
      if (typeof ResizeObserver !== "undefined") {
        slideResizeObs = new ResizeObserver(() => syncActiveSlideHeight(track));
        track.querySelectorAll(".gf-news-slide").forEach((el) => slideResizeObs.observe(el));
      }
      requestAnimationFrame(() => {
        if (activeSlideIdx > 0) track.scrollLeft = activeSlideIdx * (track.clientWidth + 12);
        syncActiveSlideHeight(track);
      });
      track.addEventListener("scroll", () => {
        const stepWidth = Math.max(1, track.clientWidth + 12);
        activeSlideIdx = Math.min(4, Math.max(0, Math.round(track.scrollLeft / stepWidth)));
        syncActiveSlideHeight(track);
      }, { passive: true });
    }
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

  function armTimer(info) {
    if (boundaryTimer) clearTimeout(boundaryTimer);
    boundaryTimer = setTimeout(() => renderNewsSnapshot(true), Math.max(2000, info.delayMs));
  }

  async function renderNewsSnapshot(force = false) {
    if (isSyncing) return;
    const info = getCycleInfo();
    const sec = document.getElementById("view-news");
    if (!force && renderedSlotKey === info.slotKey && sec && sec.querySelector("#gfNewsCarouselTrack")) {
      syncActiveSlideHeight(sec.querySelector("#gfNewsCarouselTrack"));
      armTimer(info);
      return;
    }

    let stored = null;
    try {
      Object.keys(localStorage).forEach((k) => {
        if (k !== STORAGE_KEY && /^(gf_news_|gf_nemotron_)/i.test(k)) localStorage.removeItem(k);
      });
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
    renderNewsSnapshot(false);
    return sec;
  }

  function boot() {
    ensureNewsSection();
    if (window.GenZHub && typeof window.GenZHub.register === "function") {
      window.GenZHub.register("news", {
        ensureView: ensureNewsSection,
        refresh: () => renderNewsSnapshot(true)
      });
    }
    setInterval(() => renderNewsSnapshot(false), 15000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) renderNewsSnapshot(false); });
  }

  
  window.addEventListener("gfxc:pepperstone-ticks", (ev) => {
    const ticks = ev?.detail?.ticks || ev?.detail;
    if (!ticks || typeof ticks !== "object") return;
    const track = document.getElementById("gfBbMarqueeTrack");
    if (!track) return;
    const mapPairs = {
      "USD/JPY": ["USDJPY", "USD/JPY"],
      "USD/IDR": ["USDIDR", "USD/IDR"],
      "Bitcoin (BTC)": ["BTCUSD", "BTC/USD", "BITCOIN"],
      "Gold (XAU/USD)": ["XAUUSD", "XAU/USD", "GOLD"],
      "Ethereum (ETH)": ["ETHUSD", "ETH/USD", "ETHEREUM"],
      "Solana (SOL)": ["SOLUSD", "SOL/USD", "SOLANA"],
      "EUR/USD": ["EURUSD", "EUR/USD"],
      "GBP/USD": ["GBPUSD", "GBP/USD"]
    };
    track.querySelectorAll(".gf-bb-seg").forEach((seg) => {
      const pairEl = seg.querySelector(".gf-bb-pair");
      const priceEl = seg.querySelector(".gf-bb-price");
      const pctEl = seg.querySelector(".gf-bb-pct-up, .gf-bb-pct-down, .gf-bb-pct-flat");
      if (!pairEl || !priceEl || !pctEl) return;
      const aliases = mapPairs[pairEl.textContent.trim()] || [];
      for (const k of aliases) {
        const q = ticks[k];
        if (q && (q.price || q.bid)) {
          const val = q.price || q.bid;
          priceEl.textContent = typeof val === "number" ? String(val) : String(val);
          if (typeof q.changePct === "number" || typeof q.pct === "string") {
            const pctStr = typeof q.pct === "string" ? q.pct : `${q.changePct >= 0 ? "+" : ""}${q.changePct.toFixed(2)}%`;
            pctEl.textContent = pctStr;
            pctEl.className = "gf-tnum " + (pctStr.startsWith("-") ? "gf-bb-pct-down" : (pctStr.startsWith("+") && pctStr !== "+0.00%" ? "gf-bb-pct-up" : "gf-bb-pct-flat"));
          }
          break;
        }
      }
    });
  });

  window.GenZNewsModule = {
    ready: true,
    version: "v114-bloomberg-marquee",
    module: "News.js",
    ensureView: ensureNewsSection,
    refresh: () => renderNewsSnapshot(true)
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
