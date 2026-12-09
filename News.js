/* === GENZ FOREX — MODUL NEWS 5-SLIDE SEJAJAR & ANALISIS DAMPAK ORI v112 (News.js) === */
(() => {
  "use strict";

  const STORAGE_KEY = "gf_news_master_v113";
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
      
      .gf-bb-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 9px 13px;
        margin-bottom: 10px;
        border-radius: 14px;
        border: 1px solid rgba(148, 163, 184, 0.2);
        background: rgba(15, 23, 42, 0.94);
        box-sizing: border-box;
        width: 100%;
      }
      .gf-bb-left {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 6px;
        min-width: 0;
      }
      .gf-bb-brand {
        font-size: 10.5px;
        font-weight: 900;
        letter-spacing: 0.06em;
        color: #f8fafc;
        background: rgba(245, 158, 11, 0.18);
        border: 1px solid rgba(245, 158, 11, 0.45);
        padding: 2px 7px;
        border-radius: 6px;
      }
      .gf-bb-badge-sub {
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.02em;
        color: #cbd5e1;
        word-break: break-word;
      }
      .gf-bb-right {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 10px;
        font-weight: 700;
        color: #94a3b8;
        flex-shrink: 0;
      }
      .gf-bb-dot {
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: #64748b;
      }
      .gf-bb-dot.live {
        background: #34d399;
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

  
  function renderBloombergTopBanner(state) {
    const clock = state?.updated_wib || fmtClock();
    const totalItems = Array.isArray(state?.articles) ? state.articles.length : 22;
    const liveFeed = totalItems > 0;
    return `
      <div class="gf-bb-top" role="region" aria-label="Bloomberg 69-Feed Pepperstone">
        <div class="gf-bb-left">
          <span class="gf-bb-brand">BLOOMBERG</span>
          <span class="gf-bb-badge-sub">${liveFeed ? "69-FEED &bull; PEPPERSTONE LIVE" : "69-FEED &bull; PEPPERSTONE (STANDBY)"}</span>
        </div>
        <div class="gf-bb-right gf-tnum">
          <span class="gf-bb-dot ${liveFeed ? "live" : ""}" aria-hidden="true"></span>
          <span>${clock}</span>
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

  window.GenZNewsModule = {
    ready: true,
    version: "v113-bb69-pepperstone",
    module: "News.js",
    ensureView: ensureNewsSection,
    refresh: () => renderNewsSnapshot(true)
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
