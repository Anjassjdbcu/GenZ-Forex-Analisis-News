/* === GENZ FOREX V90: AUTO 2-HOUR WIB SYNC FOR ALL NEMOTRON SLIDES & NEWS === */
(() => {
  "use strict";

  const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
  const STORAGE_KEY = "gf_v90_nemotron_family_state";
  let rafScheduled = false;

  function getWibNow() {
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    return new Date(utcMs + 7 * 3600000);
  }

  function formatWibClock(wibDate) {
    const hh = String(wibDate.getHours()).padStart(2, "0");
    const mm = String(wibDate.getMinutes()).padStart(2, "0");
    return `${hh}.${mm} WIB`;
  }

  function getSlotInfo(wibDate) {
    const slotHour = Math.floor(wibDate.getHours() / 2) * 2;
    const yyyy = wibDate.getFullYear();
    const mm = String(wibDate.getMonth() + 1).padStart(2, "0");
    const dd = String(wibDate.getDate()).padStart(2, "0");
    const slotStr = `${String(slotHour).padStart(2, "0")}.00 WIB`;
    return {
      slotHour,
      slotStr,
      slotKey: `${yyyy}-${mm}-${dd}-H${String(slotHour).padStart(2, "0")}`
    };
  }

  function buildV90FamilyState(wibDate) {
    const clock = formatWibClock(wibDate);
    const { slotHour, slotStr, slotKey } = getSlotInfo(wibDate);

    return {
      version: "V90",
      slotKey,
      slotHour,
      slotStr,
      clock,
      updatedAtMs: Date.now(),
      headerLabel: `Update ${clock} • Auto 2 Jam (V90 • nemotron-3-ultra-550b-a55b)`,
      usdSummary: `Pembaruan V90 (${clock} • Siklus ${slotStr}): Indeks Dolar AS (DXY) bergerak terukur seiring pelaku pasar mencermati proyeksi suku bunga The Fed, data ekonomi AS, dan pergerakan imbal hasil US Treasury tenor 10 tahun. Perhatikan konfirmasi arah DXY dan struktur harga sebelum mengambil posisi.`,
      goldSummary: `Pembaruan V90 (${clock} • Siklus ${slotStr}): Emas (XAU/USD) merespons dinamika imbal hasil riil AS, ekspektasi kebijakan moneter, serta arus permintaan safe-haven. Pantau reaksi harga pada area SNR, FVG, dan likuiditas sesi aktif.`,
      familySummaries: {
        ultra: `Pembaruan V90 (${clock} • Siklus ${slotStr}): DXY dan imbal hasil obligasi AS menjadi acuan utama menjelang rilis makro & arah suku bunga The Fed, sementara XAU/USD menjaga minat pada area koreksi sehat selama sentimen safe-haven dan imbal hasil riil mendukung.`,
        lightning: `Pembaruan V90 (${clock} • Siklus ${slotStr}): pergerakan mata uang mayor (EUR/USD, GBP/USD, USD/JPY, serta mata uang Asia) dan aset kripto menunjukkan rotasi momentum cepat mengikuti rilis data global dan selera risiko pasar.`,
        super: `Pembaruan V90 (${clock} • Siklus ${slotStr}): dinamika geopolitik global, pergerakan harga energi/minyak mentah, serta arah kebijakan bank sentral memengaruhi arus lindung nilai ke Emas (XAU/USD) dan sensitivitas pasangan valas komoditas.`,
        boltNano: `Pembaruan V90 (${clock} • Siklus ${slotStr}): intisari lintas sumber berita merangkum fokus utama pelaku pasar pada DXY, XAU/USD, kalender ekonomi berdampak tinggi, dan potensi volatilitas antar-sesi.`
      }
    };
  }

  function loadOrRefreshState(force = false) {
    const wibNow = getWibNow();
    const { slotKey } = getSlotInfo(wibNow);
    let state = null;

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) state = JSON.parse(raw);
    } catch (_) {}

    const needsUpdate =
      force ||
      !state ||
      state.slotKey !== slotKey ||
      !state.updatedAtMs ||
      Date.now() - Number(state.updatedAtMs) >= TWO_HOURS_MS;

    if (needsUpdate) {
      state = buildV90FamilyState(wibNow);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (_) {}
    }

    return state;
  }

  function updateTimeLabels(state) {
    const leafNodes = Array.from(document.querySelectorAll("div, p, span"));
    for (const el of leafNodes) {
      if (el.id === "liquidDock" || el.closest("#liquidDock")) continue;
      if (el.children && el.children.length > 0) continue;

      const txt = (el.textContent || "").trim();
      if (!txt) continue;

      if (/^Update\s+\d{1,2}[.:]\d{2}\s*WIB\s*•\s*Auto\s*2\s*Jam/i.test(txt)) {
        if (el.textContent !== state.headerLabel) {
          el.textContent = state.headerLabel;
        }
        continue;
      }

      if (/Auto\s*2\s*Jam\s*\(\s*\d{1,2}[.:]\d{2}\s*WIB\s*\)/i.test(txt)) {
        const updated = txt.replace(
          /(Auto\s*2\s*Jam\s*\()\s*\d{1,2}[.:]\d{2}\s*WIB\s*(\))/gi,
          `$1${state.clock}$2`
        );
        if (el.textContent !== updated) {
          el.textContent = updated;
        }
      }
    }
  }

  function updateSummaryBlocks(state) {
    const cards = Array.from(document.querySelectorAll("div, section, article"));
    for (const card of cards) {
      if (card.id === "liquidDock" || card.closest("#liquidDock")) continue;
      const rawText = (card.textContent || "").trim();
      if (!rawText || rawText.length < 60) continue;

      const upper = rawText.toUpperCase();
      const leaves = Array.from(card.querySelectorAll("p, div")).filter(
        (n) => n.children.length === 0 && (n.textContent || "").trim().length >= 90
      );
      if (leaves.length === 0) continue;

      if (upper.includes("ARAH DOLAR AS") && upper.includes("DXY") && !upper.includes("ARAH EMAS")) {
        const target = leaves[leaves.length - 1];
        if (target.textContent !== state.usdSummary) target.textContent = state.usdSummary;
      } else if (upper.includes("ARAH EMAS") && upper.includes("XAU/USD") && !upper.includes("ARAH DOLAR AS")) {
        const target = leaves[leaves.length - 1];
        if (target.textContent !== state.goldSummary) target.textContent = state.goldSummary;
      } else if (upper.includes("NEMOTRON 3 ULTRA 550B") && upper.includes("BERITA TENTANG APA")) {
        const target = leaves[leaves.length - 1];
        if (target.textContent !== state.familySummaries.ultra) target.textContent = state.familySummaries.ultra;
      } else if (upper.includes("NEMOTRON 3.5 LIGHTNING") && upper.includes("BERITA TENTANG APA")) {
        const target = leaves[leaves.length - 1];
        if (target.textContent !== state.familySummaries.lightning) target.textContent = state.familySummaries.lightning;
      } else if (upper.includes("NEMOTRON 3.5 SUPER") && upper.includes("BERITA TENTANG APA")) {
        const target = leaves[leaves.length - 1];
        if (target.textContent !== state.familySummaries.super) target.textContent = state.familySummaries.super;
      } else if (upper.includes("NEMOTRON BOLT & NANO") && upper.includes("BERITA TENTANG APA")) {
        const target = leaves[leaves.length - 1];
        if (target.textContent !== state.familySummaries.boltNano) target.textContent = state.familySummaries.boltNano;
      }
    }
  }

  function applyAll(force = false) {
    if (!document.body) return;
    const state = loadOrRefreshState(force);
    updateTimeLabels(state);
    updateSummaryBlocks(state);
  }

  function scheduleApply() {
    if (rafScheduled) return;
    rafScheduled = true;
    requestAnimationFrame(() => {
      rafScheduled = false;
      applyAll(false);
    });
  }

  function boot() {
    applyAll(false);
    setTimeout(() => applyAll(false), 500);
    setTimeout(() => applyAll(false), 1500);
    setTimeout(() => applyAll(false), 3200);

    // Cek setiap 60 detik agar otomatis berpindah saat melewati siklus 2 jam WIB
    setInterval(() => {
      applyAll(false);
    }, 60000);

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) applyAll(false);
    });

    if (document.body) {
      const obs = new MutationObserver(scheduleApply);
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
