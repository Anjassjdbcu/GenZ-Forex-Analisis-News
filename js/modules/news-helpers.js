/* ==========================================================================
   GFXC News Helpers & Feed Catalog
   Diekstrak dari js/modules/news-carousel.js:
   - GFXC_PS_SYMBOLS & resolvePepperstoneSymbol
   - explainSingleNewsFallback & buildDeterministicMaster
   - MULTI_SOURCE_FEEDS (katalog feed RSS global)
   ========================================================================== */
(function (global) {
  "use strict";

  const GFXC_PS_SYMBOLS = ["BTC/USD", "ETH/USD", "LTC/USD", "XRP/USD", "BCH/USD", "EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/CHF", "NZD/USD", "USD/CAD", "EUR/GBP", "EUR/JPY", "GBP/JPY", "AUD/NZD", "CHF/JPY", "USD/IDR", "USD/SGD", "USD/MXN", "USD/ZAR", "EUR/TRY", "AAPL", "TSLA", "NVDA", "MSFT", "AMZN", "XAU/USD", "XAG/USD", "XPT/USD", "XPD/USD", "BRENT", "WTI", "NATGAS", "COCOA", "COFFEE", "COTTON", "SUGAR", "CORN", "WHEAT", "BHP.AU", "CBA.AU", "MC.FR", "TTE.FR", "SPY", "QQQ", "US500", "NAS100", "US30", "UK100", "GER40", "AUS200", "HK50", "JPN225", "SOL", "ADA", "LINK", "USDX", "EURX"];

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
      usdImpact: item.usdImpact || item.usd_impact || (usdDirection === "BEARISH" ? "BAD FOR USD" : usdDirection === "BULLISH" ? "GOOD FOR USD" : "NETRAL"),
      goldImpact: item.goldImpact || item.gold_impact || (goldDirection === "BULLISH" ? "GOOD FOR GOLD" : goldDirection === "BEARISH" ? "BAD FOR GOLD" : "NETRAL"),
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

  const MULTI_SOURCE_FEEDS = [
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

  global.GFXCNewsHelpers = {
    GFXC_PS_SYMBOLS,
    resolvePepperstoneSymbol,
    explainSingleNewsFallback,
    buildDeterministicMaster,
    MULTI_SOURCE_FEEDS,
  };
})(typeof window !== "undefined" ? window : globalThis);
