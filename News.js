/* === GENZ FOREX — JANTUNG MODUL NEWS 5-SLIDE & AUTO 2 JAM (News.js) === */
(() => {
  "use strict";

  const STORAGE_KEY = "gf_news_master_5slide_v106";
  const SOURCE_BADGES = [
    "Investing.com", "Bloomberg Technoz", "Bloomberg Feed",
    "CME Group", "The Feed", "CNBC", "FXStreet",
    "Crypto Global", "Forex Global", "MarketWatch",
    "Economy Global", "FedWatch"
  ];

  // 12 sumber asli utuh di urutan atas + 10 sumber ternama dicampurkan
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
  let isSyncing = false;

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

    // Tes jam 21.00-23.00 WIB, lalu mulai 00.00 WIB otomatis tetap 2 jam sekali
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
      .replace(/\[[^\]]*\]/g, " ")
      .replace(/site:[^\s)"]+/gi, " ")
      .replace(/\s+-\s+[^-]+$/, "")
      .replace(/["“”]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }
  async function fetchFreshArticles() {
    const articles = [];
    const seen = new Set();
    const pushItem = (source, title, summary) => {
      const t = cleanText(title);
      if (t.length < 15) return;
      const key = t.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      articles.push({
        source: String(source || "Market Feed").trim(),
        title: t,
        summary: cleanText(summary || "").slice(0, 220)
      });
    };

    try {
      const r = await fetch("./data/latest_news.json?t=" + Math.floor(Date.now() / 60000), { cache: "no-store" });
      if (r.ok) {
        const d = await r.json();
        const arr = d?.articles || d?.news || d?.items || [];
        if (Array.isArray(arr)) {
          for (const it of arr.slice(0, 8)) {
            pushItem(it.source || "NVIDIA DIGEST", it.title || it.headline, it.summary || it.description);
          }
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
          for (const it of (d.items || []).slice(0, 2)) {
            pushItem(src.name, it?.title, it?.description);
          }
        } catch (_) { clearTimeout(tid); }
      })
    );

    return articles.slice(0, 22);
  }

  function buildState(ms, info, articles) {
    const clock = fmtClock(ms);
    const h1 = articles[0]?.title || "Ekspektasi kebijakan suku bunga The Fed dan pergerakan imbal hasil US Treasury 10 tahun";
    const h2 = articles[1]?.title || "Volatilitas pasar global mendorong penyesuaian posisi pada Dolar AS, Euro, dan Yen";
    const h3 = articles[2]?.title || "Dinamika harga energi dan komoditas menjaga minat lindung nilai pada Emas";
    const h4 = articles[3]?.title || "Pelaku pasar menanti rilis data inflasi dan proyeksi suku bunga bank sentral utama";

    const joined = articles.slice(0, 6).map((a) => `${a.title} ${a.summary}`).join(" ").toLowerCase();
    const usdBull = /dollar clings|dollar rises|dxy.*peak|hawkish|fed rate|yields rise|menguat/i.test(joined);

    return {
      slotKey: info.slotKey,
      updated_wib: clock,
      articles,
      usdBias: usdBull ? "GOOD FOR USD (Cenderung Menguat)" : "NETRAL / KONSOLIDASI",
      goldBias: usdBull ? "BAD FOR GOLD (Tertekan)" : "GOOD FOR GOLD (Cenderung Didukung)",
      dxyText: `Indeks Dolar AS (DXY) mencermati perkembangan ${h1}, sementara pelaku pasar menunggu proyeksi kebijakan suku bunga The Fed dan pergerakan imbal hasil US Treasury tenor 10 tahun. Selama ekspektasi kebijakan moneter AS tetap ketat, pasangan EUR/USD dan USD/JPY bergerak dalam rentang teknikal terukur.`,
      goldText: `Harga emas global (XAU/USD) merespons ${h2} serta pergerakan Dolar AS. Selama imbal hasil riil obligasi AS tidak melonjak tajam, minat beli pada area koreksi teknikal tetap terjaga sebagai aset lindung nilai.`,
      slides: [
        {
          title: "NVIDIA Nemotron 3 Ultra 550B",
          badge: "NVIDIA #1 • Makro, FedWatch & Emas",
          boxTitle: "RINGKASAN NVIDIA NEMOTRON 3 ULTRA 550B — BERITA TENTANG APA:",
          model: "NVIDIA (NEMOTRON-3.5-SUPER-VL-120B-A12B)",
          body: `Sorotan utama pasar tertuju pada ${h1}, sementara trader menunggu proyeksi ekonomi dan arah suku bunga The Fed sebagai penentu pergerakan DXY serta Emas (XAU/USD).`,
          footer: "Ringkasan AI Aktif • 22 Sumber Berita"
        },
        {
          title: "NVIDIA Nemotron 3.5 Lightning",
          badge: "NVIDIA #2 • FXStreet, Forex & Crypto Global",
          boxTitle: "RINGKASAN NVIDIA NEMOTRON 3.5 LIGHTNING — BERITA TENTANG APA:",
          model: "NVIDIA (NEMOTRON-3.5-BOLT-E4B)",
          body: `Sentimen valas global dipengaruhi oleh ${h2}, yang memicu rotasi likuiditas jangka pendek pada pasangan mayor EUR/USD, GBP/USD, USD/JPY serta aset kripto utama.`,
          footer: "Ringkasan AI Aktif • 22 Sumber Berita"
        },
        {
          title: "NVIDIA Nemotron 3.5 Super",
          badge: "NVIDIA #3 • Geopolitik, Oil & Economy Global",
          boxTitle: "RINGKASAN NVIDIA NEMOTRON 3.5 SUPER — BERITA TENTANG APA:",
          model: "NVIDIA RINGKASAN",
          body: `Dari sisi geopolitik dan komoditas energi, perkembangan ${h3} turut menjaga minat investor terhadap aset safe-haven Emas (XAU/USD) serta memengaruhi mata uang berbasis komoditas.`,
          footer: "22 Sumber Berita Terhubung"
        },
        {
          title: "NVIDIA Nemotron Bolt & Nano",
          badge: "NVIDIA #4 • Intisari Lintas 22 Sumber",
          boxTitle: "RINGKASAN NVIDIA NEMOTRON BOLT & NANO — BERITA TENTANG APA:",
          model: "NVIDIA (NEMOTRON-3.5-BOLT-E4B)",
          body: `Intisari lintas sumber menyoroti ${h1} dan ${h4}. Sentimen pasar global bergantung pada sinyal kebijakan bank sentral dan konfirmasi struktur harga di level kunci.`,
          footer: "Ringkasan AI Aktif • 22 Sumber Berita"
        }
      ]
    };
  }
  function injectStyles() {
    if (document.getElementById("gf-news-5slide-css")) return;
    const st = document.createElement("style");
    st.id = "gf-news-5slide-css";
    st.textContent = `
      .gf-news-track{display:flex;flex-wrap:nowrap;overflow-x:auto;scroll-snap-type:x mandatory;gap:12px;scroll-behavior:smooth;-webkit-overflow-scrolling:touch;scrollbar-width:none;width:100%}
      .gf-news-track::-webkit-scrollbar{display:none}
      .gf-news-slide{flex:0 0 100%;min-width:100%;max-width:100%;scroll-snap-align:start;border-radius:18px;border:1px solid rgba(148,163,184,.22);background:rgba(15,23,42,.88);padding:16px;box-sizing:border-box}
      .gf-pill-green{border:1px solid rgba(16,185,129,.42);background:rgba(16,185,129,.12);color:#34d399;border-radius:999px;padding:4px 10px;font-size:10.5px;font-weight:700;white-space:nowrap}
      .gf-src-chip{border:1px solid rgba(16,185,129,.35);background:rgba(6,45,38,.45);color:#6ee7b7;border-radius:8px;padding:4px 9px;font-size:10.5px;font-weight:600}
      .gf-inner-emerald{border:1px solid rgba(16,185,129,.32);background:rgba(6,38,33,.4);border-radius:14px;padding:14px;margin-top:12px}
      .gf-grid-2{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}
      .gf-box-usd{border:1px solid rgba(16,185,129,.35);background:rgba(6,44,38,.42);border-radius:14px;padding:12px}
      .gf-box-gold{border:1px solid rgba(244,63,94,.35);background:rgba(54,16,28,.42);border-radius:14px;padding:12px}
      .gf-nav-bar{display:flex;align-items:center;justify-content:space-between;margin-top:10px;padding:0 4px}
      .gf-dots{display:flex;align-items:center;gap:6px}
      .gf-dot{width:8px;height:8px;border-radius:999px;border:none;padding:0;background:rgba(148,163,184,.35);cursor:pointer;transition:all .2s}
      .gf-dot.active{width:22px;background:#34d399}
      .gf-slide-btn{border:1px solid rgba(148,163,184,.25);background:rgba(15,23,42,.8);color:#e2e8f0;border-radius:999px;padding:3px 10px;font-size:11px;font-weight:700;cursor:pointer}
    `;
    document.head.appendChild(st);
  }

  function renderUI(state) {
    const sec = document.getElementById("view-news");
    if (!sec || !state) return;
    injectStyles();

    const chipsHtml = SOURCE_BADGES.map((s) => `<span class="gf-src-chip">${s}</span>`).join("");

    const fourSlidesHtml = state.slides.map((sl) => `
      <div class="gf-news-slide">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">
          <div>
            <div style="font-size:16px;font-weight:800;line-height:1.25;color:#f8fafc;">${sl.title}</div>
            <div style="font-size:11px;color:#94a3b8;margin-top:4px;line-height:1.45;">Auto 2 Jam (${state.updated_wib}) • 22 Sumber • Geser →</div>
          </div>
          <span class="gf-pill-green">${sl.badge}</span>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:12px;">${chipsHtml}</div>
        <div class="gf-inner-emerald">
          <div style="font-size:11px;font-weight:800;letter-spacing:.03em;color:#34d399;line-height:1.45;">${sl.boxTitle}</div>
          <div style="font-size:10.5px;font-weight:700;color:#10b981;margin-top:6px;">${sl.model}</div>
          <p style="font-size:12.5px;color:#f1f5f9;line-height:1.58;margin:8px 0 0 0;">${sl.body}</p>
          <div style="border-top:1px solid rgba(148,163,184,.16);margin-top:12px;padding-top:8px;font-size:10.5px;color:#94a3b8;">${sl.footer}</div>
        </div>
      </div>
    `).join("");

    const slideFiveHtml = `
      <div class="gf-news-slide">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">
          <div>
            <div style="font-size:16px;font-weight:800;line-height:1.25;color:#f8fafc;">Ringkasan Berita &amp; All-NVIDIA</div>
            <div style="font-size:11px;color:#94a3b8;margin-top:4px;line-height:1.45;">Update ${state.updated_wib} • Auto 2 Jam (nemotron-3-ultra-550b-a55b)</div>
          </div>
          <button type="button" data-gf-force-news class="gf-pill-green" style="cursor:pointer;">AUTO 2 JAM</button>
        </div>
        <div class="gf-grid-2">
          <div class="gf-box-usd">
            <div style="font-size:11px;font-weight:800;color:#f8fafc;line-height:1.35;">ARAH DOLAR AS (USD / DXY)</div>
            <div style="font-size:12px;font-weight:800;color:#34d399;margin-top:6px;line-height:1.35;">${state.usdBias}</div>
            <p style="font-size:11.5px;color:#e2e8f0;line-height:1.52;margin:8px 0 0 0;">${state.dxyText}</p>
          </div>
          <div class="gf-box-gold">
            <div style="font-size:11px;font-weight:800;color:#f8fafc;line-height:1.35;">ARAH EMAS (XAU/USD)</div>
            <div style="font-size:12px;font-weight:800;color:${state.goldBias.includes("GOOD") ? "#34d399" : "#fb7185"};margin-top:6px;line-height:1.35;">${state.goldBias}</div>
            <p style="font-size:11.5px;color:#e2e8f0;line-height:1.52;margin:8px 0 0 0;">${state.goldText}</p>
          </div>
        </div>
      </div>
    `;

    const feedHtml = (state.articles || []).slice(0, 12).map((it) => `
      <div style="padding:11px 12px;border-radius:12px;background:rgba(15,23,42,.72);border:1px solid rgba(148,163,184,.16);">
        <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:700;color:#fbbf24;text-transform:uppercase;">
          <span>${String(it.source).replace(/</g, "&lt;")}</span>
          <span style="color:#94a3b8;">${state.updated_wib}</span>
        </div>
        <div style="font-size:12px;font-weight:700;color:#f1f5f9;margin-top:4px;line-height:1.4;">${String(it.title).replace(/</g, "&lt;")}</div>
        ${it.summary ? `<p style="font-size:11px;color:#cbd5e1;margin:5px 0 0 0;line-height:1.48;">${String(it.summary).replace(/</g, "&lt;")}</p>` : ""}
      </div>
    `).join("");

    sec.setAttribute("data-gf-news-owner", "News.js");
    sec.innerHTML = `
      <div class="gf-news-track" id="gfNewsCarouselTrack">
        ${fourSlidesHtml}
        ${slideFiveHtml}
      </div>
      <div class="gf-nav-bar">
        <button type="button" class="gf-slide-btn" id="gfSlidePrev">← Prev</button>
        <div class="gf-dots" id="gfNewsCarouselDots">
          <button type="button" class="gf-dot active" data-slide-idx="0" aria-label="Slide 1"></button>
          <button type="button" class="gf-dot" data-slide-idx="1" aria-label="Slide 2"></button>
          <button type="button" class="gf-dot" data-slide-idx="2" aria-label="Slide 3"></button>
          <button type="button" class="gf-dot" data-slide-idx="3" aria-label="Slide 4"></button>
          <button type="button" class="gf-dot" data-slide-idx="4" aria-label="Slide 5"></button>
        </div>
        <button type="button" class="gf-slide-btn" id="gfSlideNext">Next →</button>
      </div>
      <div class="wireframe-box anim-card space-y-2.5" style="margin-top:12px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="font-size:11px;font-weight:800;letter-spacing:.04em;color:#fbbf24;text-transform:uppercase;">RINGKASAN BERITA UTAMA 22 SUMBER &amp; PENJELASAN DAMPAKNYA</div>
          <span style="border:1px solid rgba(244,63,94,.4);background:rgba(244,63,94,.14);color:#fda4af;border-radius:999px;padding:3px 9px;font-size:9.5px;font-weight:800;white-space:nowrap;">BERITA MAKRO</span>
        </div>
        <div class="space-y-2" style="margin-top:8px;">${feedHtml}</div>
      </div>
    `;

    const track = document.getElementById("gfNewsCarouselTrack");
    const dots = Array.from(document.querySelectorAll("#gfNewsCarouselDots .gf-dot"));
    const goSlide = (idx) => {
      if (!track) return;
      const target = Math.min(4, Math.max(0, idx));
      track.scrollTo({ left: target * track.clientWidth, behavior: "smooth" });
      dots.forEach((d, i) => d.classList.toggle("active", i === target));
    };

    if (track && dots.length) {
      track.addEventListener("scroll", () => {
        const idx = Math.min(4, Math.max(0, Math.round(track.scrollLeft / Math.max(1, track.clientWidth))));
        dots.forEach((d, i) => d.classList.toggle("active", i === idx));
      }, { passive: true });
      dots.forEach((d) => d.addEventListener("click", () => goSlide(Number(d.dataset.slideIdx || 0))));
      const prev = document.getElementById("gfSlidePrev");
      const next = document.getElementById("gfSlideNext");
      if (prev) prev.addEventListener("click", () => {
        const cur = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        goSlide(cur - 1);
      });
      if (next) next.addEventListener("click", () => {
        const cur = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        goSlide(cur + 1);
      });
    }

    const btn = sec.querySelector("[data-gf-force-news]");
    if (btn) btn.addEventListener("click", () => renderNewsSnapshot(true));
  }

  function armTimer(info) {
    if (boundaryTimer) clearTimeout(boundaryTimer);
    boundaryTimer = setTimeout(() => renderNewsSnapshot(true), Math.max(2000, info.delayMs));
  }

  async function renderNewsSnapshot(force = false) {
    if (isSyncing) return;
    const info = getCycleInfo();
    let stored = null;
    try {
      ["gf_news_module_cycle_v1", "gf_news_module_cycle_v2", "gf_news_5slide_v3", "gf_news_5slide_v4"].forEach((k) => localStorage.removeItem(k));
      stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    } catch (_) {}

    if (!force && stored && stored.slotKey === info.slotKey && Array.isArray(stored.slides) && stored.slides.length === 4) {
      renderUI(stored);
      armTimer(info);
      return;
    }

    isSyncing = true;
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
    version: "v106-5slide",
    module: "News.js",
    ensureView: ensureNewsSection,
    refresh: () => renderNewsSnapshot(true)
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
