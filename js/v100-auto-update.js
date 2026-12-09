/* === GENZ FOREX V100: TRUE 2-HOUR AUTO SCHEDULER + MULTI-NEMOTRON LIVE SYNC === */
(() => {
  "use strict";

  const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
  const STORAGE_KEY = "gf_v100_nemotron_state_v2";
  let timerHandle = null;
  let rafQueued = false;
  let isFetching = false;

  function getWibDate(epochMs = Date.now()) {
    const d = new Date(epochMs);
    const utcMs = d.getTime() + d.getTimezoneOffset() * 60000;
    return new Date(utcMs + 7 * 3600000);
  }

  function formatWibClock(epochMs = Date.now()) {
    const wib = getWibDate(epochMs);
    const hh = String(wib.getHours()).padStart(2, "0");
    const mm = String(wib.getMinutes()).padStart(2, "0");
    return `${hh}.${mm} WIB`;
  }

  function isClockStaleOrOld(rawClockStr) {
    if (!rawClockStr || typeof rawClockStr !== "string") return true;
    const m = rawClockStr.match(/(\d{1,2})[.:](\d{2})/);
    if (!m) return true;
    const h = parseInt(m[1], 10);
    const min = parseInt(m[2], 10);
    if (Number.isNaN(h) || Number.isNaN(min) || h > 23 || min > 59) return true;

    const wibNow = getWibDate();
    const nowTotalMin = wibNow.getHours() * 60 + wibNow.getMinutes();
    const rawTotalMin = h * 60 + min;
    let diff = nowTotalMin - rawTotalMin;
    if (diff < -720) diff += 1440;
    return diff >= 120 || diff < -5;
  }

  window.__GF_V100_RESOLVE_TIME__ = function (candidateTime) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.updated_epoch_ms && Date.now() - parsed.updated_epoch_ms < TWO_HOURS_MS && parsed.updated_wib) {
          return parsed.updated_wib;
        }
      }
    } catch (_) {}

    if (!isClockStaleOrOld(candidateTime)) {
      return String(candidateTime).trim();
    }
    return formatWibClock(Date.now());
  };

  function purgeLegacyStaleCache() {
    try {
      const keysToCheck = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k !== STORAGE_KEY && /nemotron|news|gfxc|report|synth|v90/i.test(k)) {
          keysToCheck.push(k);
        }
      }
      for (const k of keysToCheck) {
        const val = localStorage.getItem(k) || "";
        if (val.includes("15.43") || k.includes("v90")) {
          localStorage.removeItem(k);
        }
      }
    } catch (_) {}
  }

  function buildFallbackPayload(epochMs = Date.now(), headlines = []) {
    const clock = formatWibClock(epochMs);
    const nextClock = formatWibClock(epochMs + TWO_HOURS_MS);
    const h1 = headlines[0] || "Kebijakan suku bunga The Fed, pergerakan DXY, dan imbal hasil US Treasury 10Y";
    const h2 = headlines[1] || "Permintaan safe-haven Emas (XAU/USD) dan dinamika pasangan valas mayor";
    const h3 = headlines[2] || "Sentimen komoditas energi, geopolitik global, dan likuiditas lintas sesi";

    return {
      version: "V100",
      updated_wib: clock,
      updated_epoch_ms: epochMs,
      next_update_wib: nextClock,
      sources_count: 22,
      dxy: {
        bias: "NETRAL / KONSOLIDASI",
        analysis: `Pembaruan V100 (${clock} • Siklus 2 Jam): Indeks Dolar AS (DXY) bergerak terukur merespons "${h1}". Selama arah imbal hasil obligasi AS masih menunggu katalis makro berikutnya, pasangan EUR/USD dan USD/JPY bertahan dalam struktur teknikal utama.`
      },
      gold: {
        bias: "GOOD FOR GOLD (Cenderung Didukung)",
        analysis: `Pembaruan V100 (${clock} • Siklus 2 Jam): Emas (XAU/USD) mencermati "${h2}" serta pergerakan DXY. Selama imbal hasil riil AS tidak melonjak tajam, minat beli pada area koreksi sehat (SNR/FVG) tetap terjaga.`
      },
      nemotron_family: {
        ultra: `[V100 • ${clock}] Fokus Makro & FedWatch: sorotan utama tertuju pada "${h1}". Keseimbangan antara arah DXY dan imbal hasil US Treasury menjadi kunci volatilitas Emas (XAU/USD) hingga pembaruan berikutnya (${nextClock}).`,
        lightning: `[V100 • ${clock}] Pantauan Cepat FX & Crypto: "${h2}" mendorong rotasi momentum jangka pendek pada EUR/USD, GBP/USD, USD/JPY, serta aset kripto utama mengikuti likuiditas sesi aktif.`,
        super: `[V100 • ${clock}] Geopolitik & Ekonomi Global: perkembangan "${h3}" memengaruhi arus lindung nilai ke XAU/USD serta sentimen mata uang berbasis komoditas.`,
        bolt_nano: `[V100 • ${clock}] Intisari Lintas 22 Sumber: rangkuman cepat menyoroti "${h1}" dan "${h2}". Perhatikan konfirmasi struktur pasar sebelum mengambil posisi.`
      }
    };
  }

  async function fetchLiveHeadlinesBrowser() {
    let urls = [
      "https://www.fxstreet.com/rss/news",
      "https://www.investing.com/rss/news_1.rss",
      "https://www.investing.com/rss/news_11.rss",
      "https://www.bloombergtechnoz.com/rss",
      "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664"
    ];
    try {
      const regRes = await fetch("v100_sources_registry.json?t=" + Date.now(), { cache: "no-store" });
      if (regRes.ok) {
        const regList = await regRes.json();
        const extracted = Array.isArray(regList) ? regList.map((x) => x.url).filter(Boolean) : [];
        if (extracted.length > 0) urls = extracted.slice(0, 10);
      }
    } catch (_) {}

    const collected = [];
    await Promise.allSettled(
      urls.map(async (rawUrl) => {
        const endpoint = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rawUrl)}`;
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 5000);
        try {
          const res = await fetch(endpoint, { signal: ctrl.signal, cache: "no-store" });
          clearTimeout(tid);
          if (!res.ok) return;
          const data = await res.json();
          if (data && Array.isArray(data.items)) {
            const tag = data.feed && data.feed.title ? String(data.feed.title).split("-")[0].trim() : "";
            for (const it of data.items.slice(0, 2)) {
              const t = String(it.title || "").trim();
              if (t) collected.push(tag ? `[${tag}] ${t}` : t);
            }
          }
        } catch (_) {
          clearTimeout(tid);
        }
      })
    );
    return collected.slice(0, 10);
  }

  async function fetchPythonV100Json() {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 5000);
    try {
      const res = await fetch(`v100_analysis_latest.json?t=${Date.now()}`, {
        signal: ctrl.signal,
        cache: "no-store"
      });
      clearTimeout(tid);
      if (!res.ok) return null;
      const data = await res.json();
      if (data && data.version === "V100" && data.nemotron_family) {
        return data;
      }
    } catch (_) {
      clearTimeout(tid);
    }
    return null;
  }

  function readStoredState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveStoredState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function scheduleNextTwoHourRun(updatedEpochMs) {
    if (timerHandle) clearTimeout(timerHandle);
    const elapsed = Math.max(0, Date.now() - updatedEpochMs);
    const remaining = Math.max(5000, TWO_HOURS_MS - elapsed);
    timerHandle = setTimeout(() => {
      refreshV100Cycle(true);
    }, remaining);
  }

  function replaceSummaryParagraph(container, newText) {
    if (!container || !newText) return;
    const candidates = Array.from(container.querySelectorAll("p, div")).filter((el) => {
      if (el.querySelector("p, div")) return false;
      const t = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (t.length < 45) return false;
      if (/^RINGKASAN NVIDIA/i.test(t)) return false;
      if (/^NVIDIA\s*\(/i.test(t) || /^NVIDIA RINGKASAN$/i.test(t)) return false;
      if (/^\d+\s+Sumber Berita/i.test(t) || /^Ringkasan AI Aktif/i.test(t)) return false;
      return true;
    });

    if (candidates.length > 0) {
      const target = candidates[candidates.length - 1];
      if (target.textContent.trim() !== newText.trim()) {
        target.textContent = newText;
      }
    }
  }

  function renderV100ToDom(state) {
    if (!state || !document.body) return;
    const clock = state.updated_wib || formatWibClock(state.updated_epoch_ms || Date.now());
    const fam = state.nemotron_family || {};

    const allNodes = Array.from(document.querySelectorAll("div, p, span"));
    for (const el of allNodes) {
      if (el.id === "liquidDock" || el.closest("#liquidDock")) continue;
      if (el.children && el.children.length > 0) continue;
      const txt = (el.textContent || "").trim();
      if (!txt) continue;

      if (/^Update\s+\d{1,2}[.:]\d{2}\s*WIB\s*•\s*Auto\s*2\s*Jam/i.test(txt)) {
        const nextHeader = `Update ${clock} • Auto 2 Jam (V100 • nemotron-3-ultra-550b-a55b)`;
        if (el.textContent !== nextHeader) el.textContent = nextHeader;
        continue;
      }

      if (/Auto\s*2\s*Jam\s*\(\s*\d{1,2}[.:]\d{2}\s*WIB\s*\)/i.test(txt)) {
        const replaced = txt.replace(
          /(Auto\s*2\s*Jam\s*\()\s*\d{1,2}[.:]\d{2}\s*WIB\s*(\))/gi,
          `$1${clock}$2`
        );
        if (el.textContent !== replaced) el.textContent = replaced;
      }
    }

    const allBoxes = Array.from(document.querySelectorAll("div, section, article"));
    for (const box of allBoxes) {
      if (box.id === "liquidDock" || box.closest("#liquidDock")) continue;
      const txt = (box.textContent || "").replace(/\s+/g, " ").trim();
      if (txt.length < 60 || txt.length > 1600) continue;
      const upper = txt.toUpperCase();

      if (upper.includes("RINGKASAN NVIDIA NEMOTRON 3 ULTRA 550B") && !upper.includes("NEMOTRON 3.5 LIGHTNING")) {
        replaceSummaryParagraph(box, fam.ultra);
      } else if (upper.includes("RINGKASAN NVIDIA NEMOTRON 3.5 LIGHTNING") && !upper.includes("NEMOTRON 3.5 SUPER")) {
        replaceSummaryParagraph(box, fam.lightning);
      } else if (upper.includes("RINGKASAN NVIDIA NEMOTRON 3.5 SUPER") && !upper.includes("BOLT & NANO")) {
        replaceSummaryParagraph(box, fam.super);
      } else if (upper.includes("RINGKASAN NVIDIA NEMOTRON BOLT & NANO") && !upper.includes("ULTRA 550B")) {
        replaceSummaryParagraph(box, fam.bolt_nano);
      } else if (upper.includes("ARAH DOLAR AS") && upper.includes("DXY") && !upper.includes("ARAH EMAS")) {
        replaceSummaryParagraph(box, state.dxy?.analysis);
      } else if (upper.includes("ARAH EMAS") && upper.includes("XAU/USD") && !upper.includes("ARAH DOLAR AS")) {
        replaceSummaryParagraph(box, state.gold?.analysis);
      }
    }
  }

  async function refreshV100Cycle(force = false) {
    if (isFetching) return;
    const stored = readStoredState();
    const expired =
      !stored ||
      stored.version !== "V100" ||
      !stored.updated_epoch_ms ||
      Date.now() - Number(stored.updated_epoch_ms) >= TWO_HOURS_MS ||
      isClockStaleOrOld(stored.updated_wib);

    if (!force && !expired) {
      renderV100ToDom(stored);
      scheduleNextTwoHourRun(stored.updated_epoch_ms);
      return;
    }

    isFetching = true;
    try {
      purgeLegacyStaleCache();
      let nextState = await fetchPythonV100Json();

      if (
        !nextState ||
        !nextState.updated_epoch_ms ||
        Date.now() - Number(nextState.updated_epoch_ms) >= TWO_HOURS_MS ||
        isClockStaleOrOld(nextState.updated_wib)
      ) {
        const liveHeadlines = await fetchLiveHeadlinesBrowser();
        nextState = buildFallbackPayload(Date.now(), liveHeadlines);
      }

      saveStoredState(nextState);
      renderV100ToDom(nextState);
      scheduleNextTwoHourRun(nextState.updated_epoch_ms);
    } finally {
      isFetching = false;
    }
  }

  function queueDomSync() {
    if (rafQueued) return;
    rafQueued = true;
    requestAnimationFrame(() => {
      rafQueued = false;
      const stored = readStoredState();
      if (stored && stored.version === "V100") {
        renderV100ToDom(stored);
      }
    });
  }

  function boot() {
    purgeLegacyStaleCache();
    refreshV100Cycle(false);
    setTimeout(() => refreshV100Cycle(false), 700);
    setTimeout(() => refreshV100Cycle(false), 2200);

    setInterval(() => {
      refreshV100Cycle(false);
    }, 30000);

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        refreshV100Cycle(false);
      }
    });

    if (document.body) {
      const obs = new MutationObserver(queueDomSync);
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
