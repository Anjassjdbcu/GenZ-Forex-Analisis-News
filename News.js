/* === GENZ FOREX — MODUL NEWS TERPADU (News.js) === */
(() => {
  "use strict";

  const STORAGE_KEY = "gf_news_module_cycle_v1";
  const FEED_SOURCES = [
    { name: "FXStreet", url: "https://www.fxstreet.com/rss/news" },
    { name: "Investing Forex", url: "https://www.investing.com/rss/news_1.rss" },
    { name: "Investing Commodities", url: "https://www.investing.com/rss/news_11.rss" },
    { name: "CNBC Finance", url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664" },
    { name: "MarketWatch", url: "https://feeds.content.dowjones.io/public/rss/mw_topstories" },
    { name: "Bloomberg Technoz", url: "https://www.bloombergtechnoz.com/rss" }
  ];

  let boundaryTimer = null;
  let rafQueued = false;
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
    const y = w.getFullYear();
    const m = String(w.getMonth() + 1).padStart(2, "0");
    const d = String(w.getDate()).padStart(2, "0");
    const dateStr = `${y}-${m}-${d}`;
    const h = w.getHours();
    const min = w.getMinutes();
    const sec = w.getSeconds();
    const milli = w.getMilliseconds();

    // Uji coba tiap jam pada 21.00-23.00 WIB, lalu mulai 00.00 WIB otomatis tetap 2 jam sekali
    if (dateStr === "2026-12-09" && h >= 21 && h <= 23) {
      const delayMs = ((59 - min) * 60 + (59 - sec)) * 1000 + (1000 - milli) + 1200;
      return { slotKey: `${dateStr}-TEST-H${String(h).padStart(2, "0")}`, delayMs };
    }

    const slotH = Math.floor(h / 2) * 2;
    const hoursLeft = (slotH + 2) - h;
    const delayMs = ((hoursLeft - 1) * 3600 + (59 - min) * 60 + (59 - sec)) * 1000 + (1000 - milli) + 1200;
    return { slotKey: `${dateStr}-2H-H${String(slotH).padStart(2, "0")}`, delayMs };
  }

  function cleanHeadline(raw) {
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
    const seenTitles = new Set();

    const pushItem = (source, title, summary) => {
      const cleanT = cleanHeadline(title);
      if (cleanT.length < 15) return;
      const key = cleanT.toLowerCase();
      if (seenTitles.has(key)) return;
      seenTitles.add(key);
      articles.push({
        source: String(source || "Market Feed").trim(),
        title: cleanT,
        summary: cleanHeadline(summary || "").slice(0, 220)
      });
    };

    try {
      const localRes = await fetch("./data/latest_news.json?t=" + Math.floor(Date.now() / 60000), { cache: "no-store" });
      if (localRes.ok) {
        const data = await localRes.json();
        const list = data?.articles || data?.news || data?.items || [];
        if (Array.isArray(list)) {
          for (const it of list.slice(0, 8)) {
            pushItem(it.source || "AI NVIDIA DIGEST", it.title || it.headline, it.summary || it.description);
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
        } catch (_) {
          clearTimeout(tid);
        }
      })
    );

    return articles.slice(0, 12);
  }

  function buildCycleState(ms, info, articles) {
    const clock = fmtClock(ms);
    const h1 = articles[0]?.title || "Ekspektasi kebijakan suku bunga The Fed dan pergerakan imbal hasil US Treasury 10 tahun";
    const h2 = articles[1]?.title || "Volatilitas pasar global mendorong penyesuaian posisi pada Dolar AS, Euro, dan Yen";
    const h3 = articles[2]?.title || "Dinamika pasar komoditas dan sentimen risiko global menjaga minat lindung nilai pada Emas";

    return {
      slotKey: info.slotKey,
      updated_wib: clock,
      updated_epoch_ms: ms,
      articles,
      dxy: `Indeks Dolar AS (DXY) mencermati perkembangan ${h1}, sementara pelaku pasar menakar arah suku bunga The Fed dan pergerakan imbal hasil US Treasury tenor 10 tahun. Selama ekspektasi kebijakan moneter AS bertahan ketat, pasangan EUR/USD dan USD/JPY bergerak dalam rentang teknikal terukur.`,
      gold: `Harga emas global (XAU/USD) merespons ${h2} serta arah pergerakan Dolar AS. Selama imbal hasil riil obligasi AS tidak melonjak tajam, minat beli pada area koreksi teknikal tetap terjaga sebagai aset lindung nilai.`,
      nemotron: {
        ultra: `Sorotan utama pasar tertuju pada ${h1}, sementara trader menunggu proyeksi kebijakan suku bunga The Fed dan arah imbal hasil obligasi AS sebagai penentu pergerakan DXY serta Emas (XAU/USD).`,
        lightning: `Sentimen valas global dipengaruhi oleh ${h2}, yang memicu rotasi likuiditas jangka pendek pada pasangan mayor EUR/USD, GBP/USD, USD/JPY serta aset kripto utama.`,
        super: `Dari sisi ekonomi global dan komoditas, perkembangan ${h3} turut memengaruhi arus lindung nilai ke Emas (XAU/USD) serta sensitivitas mata uang berbasis komoditas.`,
        bolt_nano: `Intisari lintas sumber menyoroti ${h1} dan ${h2}. Pelaku pasar mencermati konfirmasi struktur harga pada level kunci sebelum mengambil posisi di sesi aktif.`
      }
    };
  }
  function replaceCardBody(container, text) {
    if (!container || !text) return;
    const nodes = Array.from(container.querySelectorAll("p, div")).filter((el) => {
      if (el.querySelector("p, div")) return false;
      const t = (el.textContent || "").replace(/\s+/g, " ").trim();
      return t.length >= 45 && !/^(RINGKASAN NVIDIA|NVIDIA\s*\(|NVIDIA RINGKASAN|\d+\s+Sumber|Ringkasan AI)/i.test(t);
    });
    if (nodes.length) {
      const target = nodes[nodes.length - 1];
      if (target.textContent.trim() !== text.trim()) target.textContent = text;
    }
  }

  function syncNewsAndNemotronDom(state) {
    if (!state || !document.body) return;
    const clock = state.updated_wib;
    const nem = state.nemotron || {};

    for (const el of document.querySelectorAll("div, p, span")) {
      if (el.id === "liquidDock" || el.closest("#liquidDock") || el.children.length) continue;
      const txt = (el.textContent || "").trim();
      if (/^Update\s+\d{1,2}[.:]\d{2}\s*WIB\s*•\s*Auto\s*2\s*Jam/i.test(txt)) {
        const next = `Update ${clock} • Auto 2 Jam (nemotron-3-ultra-550b-a55b)`;
        if (el.textContent !== next) el.textContent = next;
      } else if (/Auto\s*2\s*Jam\s*\(\s*\d{1,2}[.:]\d{2}\s*WIB\s*\)/i.test(txt)) {
        const next = txt.replace(/(Auto\s*2\s*Jam\s*\()\s*\d{1,2}[.:]\d{2}\s*WIB\s*(\))/gi, `$1${clock}$2`);
        if (el.textContent !== next) el.textContent = next;
      }
    }

    for (const box of document.querySelectorAll("div, section, article")) {
      if (box.id === "liquidDock" || box.closest("#liquidDock")) continue;
      const up = (box.textContent || "").replace(/\s+/g, " ").trim().toUpperCase();
      if (up.length < 60 || up.length > 1600) continue;

      if (up.includes("RINGKASAN NVIDIA NEMOTRON 3 ULTRA 550B") && !up.includes("LIGHTNING")) replaceCardBody(box, nem.ultra);
      else if (up.includes("RINGKASAN NVIDIA NEMOTRON 3.5 LIGHTNING") && !up.includes("SUPER")) replaceCardBody(box, nem.lightning);
      else if (up.includes("RINGKASAN NVIDIA NEMOTRON 3.5 SUPER") && !up.includes("BOLT")) replaceCardBody(box, nem.super);
      else if (up.includes("RINGKASAN NVIDIA NEMOTRON BOLT & NANO") && !up.includes("ULTRA")) replaceCardBody(box, nem.bolt_nano);
      else if (up.includes("ARAH DOLAR AS") && up.includes("DXY") && !up.includes("ARAH EMAS")) replaceCardBody(box, state.dxy);
      else if (up.includes("ARAH EMAS") && up.includes("XAU/USD") && !up.includes("ARAH DOLAR")) replaceCardBody(box, state.gold);
    }
  }

  function renderFeedList(state) {
    const sec = document.getElementById("view-news");
    if (!sec || !state) return;

    let listBox = sec.querySelector("#gfxc-news-module-feed");
    if (!listBox) {
      listBox = document.createElement("div");
      listBox.id = "gfxc-news-module-feed";
      listBox.className = "space-y-2 mt-2";
      const targetBox = sec.querySelector(".wireframe-box:last-child") || sec;
      targetBox.appendChild(listBox);
    }

    const badge = sec.querySelector("[data-news-sync-clock]");
    if (badge) badge.textContent = `Update ${state.updated_wib} • Auto 2 Jam`;

    const items = Array.isArray(state.articles) ? state.articles : [];
    if (!items.length) return;

    listBox.innerHTML = items
      .slice(0, 8)
      .map((it) => {
        const title = String(it.title || "Update Pasar Global").replace(/</g, "&lt;");
        const src = String(it.source || "AI NVIDIA DIGEST").replace(/</g, "&lt;");
        const summary = String(it.summary || "").replace(/</g, "&lt;");
        return `<div class="p-3 rounded-xl bg-slate-900/70 border border-slate-700/50 space-y-1">
          <div class="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-amber-400">
            <span>${src}</span>
            <span class="text-slate-400">${state.updated_wib}</span>
          </div>
          <div class="text-xs font-semibold text-slate-100">${title}</div>
          ${summary ? `<p class="text-[11px] text-slate-300 leading-relaxed">${summary}</p>` : ""}
        </div>`;
      })
      .join("");
  }

  function armExactTimer(info) {
    if (boundaryTimer) clearTimeout(boundaryTimer);
    boundaryTimer = setTimeout(() => renderNewsSnapshot(true), Math.max(2000, info.delayMs));
  }

  async function renderNewsSnapshot(force = false) {
    if (isSyncing) return;
    const info = getCycleInfo();
    let stored = null;
    try {
      stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    } catch (_) {}

    if (!force && stored && stored.slotKey === info.slotKey && Array.isArray(stored.articles)) {
      renderFeedList(stored);
      syncNewsAndNemotronDom(stored);
      armExactTimer(info);
      return;
    }

    isSyncing = true;
    try {
      const articles = await fetchFreshArticles();
      const nextState = buildCycleState(Date.now(), info, articles);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
      } catch (_) {}
      renderFeedList(nextState);
      syncNewsAndNemotronDom(nextState);
      armExactTimer(getCycleInfo());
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
      sec.innerHTML = `
        <div class="wireframe-box anim-card space-y-2.5">
          <div class="flex items-center justify-between">
            <div class="text-[11px] font-bold uppercase tracking-wider theme-muted">FEED BERITA MAKRO & VALAS</div>
            <span data-news-sync-clock class="text-[10px] font-semibold text-emerald-400">Auto 2 Jam</span>
          </div>
          <div id="gfxc-news-module-feed" class="space-y-2 mt-2"></div>
        </div>
      `;
      main.appendChild(sec);
    }
    renderNewsSnapshot(false);
    return sec;
  }

  function boot() {
    ensureNewsSection();
    if (window.GenZHub) {
      window.GenZHub.register("news", {
        ensureView: ensureNewsSection,
        refresh: () => renderNewsSnapshot(true)
      });
    }

    setTimeout(() => renderNewsSnapshot(false), 700);
    setInterval(() => renderNewsSnapshot(false), 15000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) renderNewsSnapshot(false);
    });

    if (document.body) {
      new MutationObserver(() => {
        if (rafQueued) return;
        rafQueued = true;
        requestAnimationFrame(() => {
          rafQueued = false;
          try {
            const s = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
            if (s) syncNewsAndNemotronDom(s);
          } catch (_) {}
        });
      }).observe(document.body, { childList: true, subtree: true });
    }
  }

  window.GenZNewsModule = {
    ready: true,
    module: "News.js",
    refresh: () => renderNewsSnapshot(true)
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
