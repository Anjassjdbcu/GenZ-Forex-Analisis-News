/* === GENZ FOREX V100: CLEAN DIRECT NEWS SUMMARY + 2H AUTO SYNC === */
(() => {
  "use strict";
  const STORAGE_KEY = "gf_v100_clean_v4";
  let boundaryTimer = null;
  let rafQueued = false;
  let isFetching = false;

  function getWibDate(ms = Date.now()) {
    const d = new Date(ms);
    return new Date(d.getTime() + d.getTimezoneOffset() * 60000 + 7 * 3600000);
  }

  function fmtClock(ms = Date.now()) {
    const w = getWibDate(ms);
    return `${String(w.getHours()).padStart(2, "0")}.${String(w.getMinutes()).padStart(2, "0")} WIB`;
  }

  function getScheduleInfo(ms = Date.now()) {
    const w = getWibDate(ms);
    const y = w.getFullYear(), m = String(w.getMonth() + 1).padStart(2, "0"), d = String(w.getDate()).padStart(2, "0");
    const dateStr = `${y}-${m}-${d}`;
    const h = w.getHours(), min = w.getMinutes(), sec = w.getSeconds(), milli = w.getMilliseconds();
    const isTestWindow = dateStr === "2026-12-09" && h >= 21 && h <= 23;
    if (isTestWindow) {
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

  window.__GF_V100_RESOLVE_TIME__ = function () {
    try {
      const s = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      const info = getScheduleInfo();
      if (s && s.slotKey === info.slotKey && s.updated_wib) return s.updated_wib;
    } catch (_) {}
    return fmtClock();
  };
  function buildPayload(ms, info, headlines) {
    const clock = fmtClock(ms);
    const h1 = cleanHeadline(headlines[0]) || "Ekspektasi kebijakan suku bunga The Fed dan pergerakan imbal hasil US Treasury 10 tahun";
    const h2 = cleanHeadline(headlines[1]) || "Volatilitas pasar global mendorong penyesuaian posisi pada Dolar AS, Euro, dan Yen";
    const h3 = cleanHeadline(headlines[2]) || "Dinamika pasar komoditas dan sentimen risiko global menjaga minat lindung nilai pada Emas";
    return {
      version: "V100",
      slotKey: info.slotKey,
      updated_wib: clock,
      updated_epoch_ms: ms,
      dxy: {
        analysis: `Indeks Dolar AS (DXY) mencermati perkembangan ${h1}, sementara pelaku pasar menakar arah suku bunga The Fed dan pergerakan imbal hasil US Treasury tenor 10 tahun. Selama ekspektasi kebijakan moneter AS bertahan ketat, pasangan EUR/USD dan USD/JPY bergerak dalam rentang teknikal terukur.`
      },
      gold: {
        analysis: `Harga emas global (XAU/USD) merespons ${h2} serta arah pergerakan Dolar AS. Selama imbal hasil riil obligasi AS tidak melonjak tajam, minat beli pada area koreksi teknikal tetap terjaga sebagai aset lindung nilai.`
      },
      nemotron_family: {
        ultra: `Sorotan utama pasar tertuju pada ${h1}, sementara trader menunggu proyeksi kebijakan suku bunga The Fed dan arah imbal hasil obligasi AS sebagai penentu pergerakan DXY serta Emas (XAU/USD).`,
        lightning: `Sentimen valas global dipengaruhi oleh ${h2}, yang memicu rotasi likuiditas jangka pendek pada pasangan mayor EUR/USD, GBP/USD, USD/JPY serta aset kripto utama.`,
        super: `Dari sisi ekonomi global dan komoditas, perkembangan ${h3} turut memengaruhi arus lindung nilai ke Emas (XAU/USD) serta sensitivitas mata uang berbasis komoditas.`,
        bolt_nano: `Intisari lintas sumber menyoroti ${h1} dan ${h2}. Pelaku pasar mencermati konfirmasi struktur harga pada level kunci sebelum mengambil posisi di sesi aktif.`
      }
    };
  }

  async function fetchLiveHeadlines() {
    let urls = ["https://www.fxstreet.com/rss/news", "https://www.investing.com/rss/news_1.rss", "https://www.investing.com/rss/news_11.rss", "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664"];
    try {
      const r = await fetch("v100_sources_registry.json?t=" + Date.now(), { cache: "no-store" });
      if (r.ok) {
        const arr = await r.json();
        const u = Array.isArray(arr) ? arr.map((x) => x.url).filter((x) => x && !x.includes("news.google.com")) : [];
        if (u.length) urls = u.slice(0, 6);
      }
    } catch (_) {}
    const out = [];
    await Promise.allSettled(urls.map(async (u) => {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 4500);
      try {
        const res = await fetch("https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(u), { signal: ctrl.signal, cache: "no-store" });
        clearTimeout(tid);
        if (!res.ok) return;
        const d = await res.json();
        for (const it of (d.items || []).slice(0, 2)) {
          const clean = cleanHeadline(it && it.title);
          if (clean.length > 15) out.push(clean);
        }
      } catch (_) { clearTimeout(tid); }
    }));
    return out.slice(0, 6);
  }

  function replaceBoxText(container, newText) {
    if (!container || !newText) return;
    const list = Array.from(container.querySelectorAll("p, div")).filter((el) => {
      if (el.querySelector("p, div")) return false;
      const t = (el.textContent || "").replace(/\s+/g, " ").trim();
      return t.length >= 45 && !/^(RINGKASAN NVIDIA|NVIDIA\s*\(|NVIDIA RINGKASAN|\d+\s+Sumber|Ringkasan AI)/i.test(t);
    });
    if (list.length) {
      const target = list[list.length - 1];
      if (target.textContent.trim() !== newText.trim()) target.textContent = newText;
    }
  }

  function renderDom(state) {
    if (!state || !document.body) return;
    const clock = state.updated_wib;
    const fam = state.nemotron_family || {};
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
      if (up.includes("RINGKASAN NVIDIA NEMOTRON 3 ULTRA 550B") && !up.includes("LIGHTNING")) replaceBoxText(box, fam.ultra);
      else if (up.includes("RINGKASAN NVIDIA NEMOTRON 3.5 LIGHTNING") && !up.includes("SUPER")) replaceBoxText(box, fam.lightning);
      else if (up.includes("RINGKASAN NVIDIA NEMOTRON 3.5 SUPER") && !up.includes("BOLT")) replaceBoxText(box, fam.super);
      else if (up.includes("RINGKASAN NVIDIA NEMOTRON BOLT & NANO") && !up.includes("ULTRA")) replaceBoxText(box, fam.bolt_nano);
      else if (up.includes("ARAH DOLAR AS") && up.includes("DXY") && !up.includes("ARAH EMAS")) replaceBoxText(box, state.dxy?.analysis);
      else if (up.includes("ARAH EMAS") && up.includes("XAU/USD") && !up.includes("ARAH DOLAR")) replaceBoxText(box, state.gold?.analysis);
    }
  }

  function armExactTimer(info) {
    if (boundaryTimer) clearTimeout(boundaryTimer);
    boundaryTimer = setTimeout(() => runSync(true), Math.max(2000, info.delayMs));
  }

  async function runSync(force = false) {
    if (isFetching) return;
    const info = getScheduleInfo();
    let stored = null;
    try {
      localStorage.removeItem("gf_v100_sched_v3");
      stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    } catch (_) {}
    if (!force && stored && stored.slotKey === info.slotKey && stored.version === "V100") {
      renderDom(stored);
      armExactTimer(info);
      return;
    }
    isFetching = true;
    try {
      const headlines = await fetchLiveHeadlines();
      const nextState = buildPayload(Date.now(), info, headlines);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState)); } catch (_) {}
      renderDom(nextState);
      armExactTimer(getScheduleInfo());
    } finally {
      isFetching = false;
    }
  }

  function boot() {
    runSync(false);
    setTimeout(() => runSync(false), 700);
    setInterval(() => runSync(false), 15000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) runSync(false); });
    if (document.body) {
      new MutationObserver(() => {
        if (rafQueued) return;
        rafQueued = true;
        requestAnimationFrame(() => {
          rafQueued = false;
          try {
            const s = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
            if (s && s.version === "V100") renderDom(s);
          } catch (_) {}
        });
      }).observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
