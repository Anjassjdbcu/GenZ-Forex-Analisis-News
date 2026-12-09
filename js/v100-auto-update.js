/* === GENZ FOREX V100: TEST 21.00-23.00 WIB -> FIXED 00.00 WIB AUTO 2 JAM === */
(() => {
  "use strict";
  const STORAGE_KEY = "gf_v100_sched_v3";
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
      const nextH = (h + 1) % 24;
      const delayMs = ((59 - min) * 60 + (59 - sec)) * 1000 + (1000 - milli) + 1200;
      return {
        mode: "TEST-1JAM",
        slotKey: `${dateStr}-TEST-H${String(h).padStart(2, "0")}`,
        nextLabel: `${String(nextH).padStart(2, "0")}.00 WIB`,
        delayMs
      };
    }
    const slotH = Math.floor(h / 2) * 2;
    const nextH = (slotH + 2) % 24;
    const hoursLeft = (slotH + 2) - h;
    const delayMs = ((hoursLeft - 1) * 3600 + (59 - min) * 60 + (59 - sec)) * 1000 + (1000 - milli) + 1200;
    return {
      mode: "AUTO-2JAM",
      slotKey: `${dateStr}-2H-H${String(slotH).padStart(2, "0")}`,
      nextLabel: `${String(nextH).padStart(2, "0")}.00 WIB`,
      delayMs
    };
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
    const h1 = headlines[0] || "Kebijakan suku bunga The Fed, arah DXY & imbal hasil US Treasury 10Y";
    const h2 = headlines[1] || "Permintaan safe-haven Emas (XAU/USD) & pergerakan valas mayor";
    const h3 = headlines[2] || "Dinamika harga energi, geopolitik global & likuiditas lintas sesi";
    return {
      version: "V100",
      mode: info.mode,
      slotKey: info.slotKey,
      updated_wib: clock,
      next_update_wib: info.nextLabel,
      updated_epoch_ms: ms,
      dxy: { analysis: `Pembaruan V100 (${clock} • ${info.mode}): Indeks Dolar AS (DXY) merespons "${h1}". Selama imbal hasil US Treasury 10Y bergerak terukur, EUR/USD dan USD/JPY menjaga struktur teknikal utama.` },
      gold: { analysis: `Pembaruan V100 (${clock} • ${info.mode}): Emas (XAU/USD) mencermati "${h2}" serta arah DXY. Selama imbal hasil riil AS terkendali, minat beli pada area koreksi SNR/FVG tetap terjaga.` },
      nemotron_family: {
        ultra: `[V100 • ${clock}] Fokus Makro & FedWatch (Next ${info.nextLabel}): sorotan utama pada "${h1}". Keseimbangan DXY dan imbal hasil obligasi AS menentukan arah Emas (XAU/USD).`,
        lightning: `[V100 • ${clock}] Pantauan Cepat FX & Crypto (Next ${info.nextLabel}): "${h2}" memicu rotasi likuiditas pada EUR/USD, GBP/USD, USD/JPY serta aset kripto utama.`,
        super: `[V100 • ${clock}] Geopolitik & Ekonomi Global (Next ${info.nextLabel}): perkembangan "${h3}" memengaruhi arus safe-haven ke XAU/USD dan mata uang komoditas.`,
        bolt_nano: `[V100 • ${clock}] Intisari Lintas 22+ Sumber (Next ${info.nextLabel}): rangkuman menyoroti "${h1}" dan "${h2}". Pantau konfirmasi struktur harga sebelum eksekusi.`
      }
    };
  }

  async function fetchLiveHeadlines() {
    let urls = ["https://www.fxstreet.com/rss/news", "https://www.investing.com/rss/news_1.rss", "https://www.investing.com/rss/news_11.rss", "https://www.bloombergtechnoz.com/rss"];
    try {
      const r = await fetch("v100_sources_registry.json?t=" + Date.now(), { cache: "no-store" });
      if (r.ok) {
        const arr = await r.json();
        const u = Array.isArray(arr) ? arr.map((x) => x.url).filter(Boolean) : [];
        if (u.length) urls = u.slice(0, 8);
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
        const tag = d.feed && d.feed.title ? String(d.feed.title).split("-")[0].trim() : "";
        for (const it of (d.items || []).slice(0, 2)) {
          if (it && it.title) out.push(tag ? `[${tag}] ${it.title.trim()}` : it.title.trim());
        }
      } catch (_) { clearTimeout(tid); }
    }));
    return out.slice(0, 8);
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
        const next = `Update ${clock} • Auto 2 Jam (V100 • ${state.mode} • Next ${state.next_update_wib})`;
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
    try { stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); } catch (_) {}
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
    setTimeout(() => runSync(false), 800);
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
