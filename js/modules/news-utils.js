/* ==========================================================================
   GFXC News Pure Utilities
   Diekstrak dari js/modules/news-carousel.js:
   - gfxcDistributeBuckets
   - stripThinking
   - parseJsonSafely
   - deduplicateNews
   - buildSmartOfflineFallback
   - getDirClass
   ========================================================================== */
(function (global) {
  "use strict";

  function gfxcDistributeBuckets(snap) {
    const keys = ["nemotron_1_ultra", "nemotron_2_lightning", "nemotron_3_super", "nemotron_4_bolt_nano"];
    const rawBuckets = keys.map((k) => {
      const b = snap && snap.slides && snap.slides[k];
      return Array.isArray(b && b.items) ? b.items.slice() : [];
    });
    const usedIds = new Set();
    rawBuckets.forEach((arr) => arr.forEach((it) => { if (it && it.id) usedIds.add(it.id); }));

    // Kumpulkan sisa berita unik dari snap.items jika ada slide yang kosong
    const allItems = Array.isArray(snap && snap.items) ? snap.items : [];
    const extras = allItems.filter((it) => it && (!it.id || !usedIds.has(it.id)));

    // Jika sebuah slide kosong, pinjam 1-2 berita unik dari slide yang paling padat agar tidak pernah blank
    for (let i = 0; i < 4; i++) {
      if (rawBuckets[i].length === 0 && extras.length > 0) {
        rawBuckets[i].push(extras.shift());
      }
      if (rawBuckets[i].length === 0) {
        let richest = -1, maxLen = 1;
        for (let j = 0; j < 4; j++) {
          if (j !== i && rawBuckets[j].length > maxLen) {
            maxLen = rawBuckets[j].length;
            richest = j;
          }
        }
        if (richest !== -1) rawBuckets[i].push(rawBuckets[richest].pop());
      }
    }
    return rawBuckets;
  }

  function stripThinking(raw) { if (window.GFXC_ANTI_SLOP) raw = window.GFXC_ANTI_SLOP.clean(String(raw || ""));
    return String(raw || "")
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
  }

  function parseJsonSafely(rawText) {
    const clean = stripThinking(rawText);
    try {
      const parsed = JSON.parse(clean); return window.GFXC_ANTI_SLOP ? window.GFXC_ANTI_SLOP.cleanPayload(parsed) : parsed;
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

  function getDirClass(dir, verdict) {
    const classify = (raw) => {
      const s = String(raw || "").trim();
      if (!s) return "";
      const hasGood = /\b(GOOD\s+FOR|MENGUAT|BULLISH)\b/i.test(s);
      const hasBad = /\b(BAD\s+FOR|MELEMAH|BEARISH|TURUN)\b/i.test(s);
      if (hasGood && !hasBad) return "gfxc-dir-good";
      if (hasBad && !hasGood) return "gfxc-dir-bad";
      if (/\b(NETRAL|NEUTRAL|MIXED|SIDEWAYS|MENYUSUN)\b/i.test(s)) return "gfxc-dir-neutral";
      if (/\bGOOD\b/i.test(s) && !/\bBAD\b/i.test(s)) return "gfxc-dir-good";
      if (/\bBAD\b/i.test(s) && !/\bGOOD\b/i.test(s)) return "gfxc-dir-bad";
      return "";
    };
    return classify(verdict) || classify(dir) || "gfxc-dir-neutral";
  }

  global.GFXCNewsUtils = {
    gfxcDistributeBuckets,
    stripThinking,
    parseJsonSafely,
    deduplicateNews,
    buildSmartOfflineFallback,
    getDirClass,
  };
})(typeof window !== "undefined" ? window : globalThis);
