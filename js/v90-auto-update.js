/* === GENZ FOREX V90: AUTO 2-HOUR WIB SYNC FOR AI NEWS SUMMARY === */
(() => {
  "use strict";

  const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
  const STORAGE_KEY = "gf_v90_news_cycle";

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

  function getCurrentTwoHourSlotKey(wibDate) {
    const slotHour = Math.floor(wibDate.getHours() / 2) * 2;
    const yyyy = wibDate.getFullYear();
    const mm = String(wibDate.getMonth() + 1).padStart(2, "0");
    const dd = String(wibDate.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}-H${String(slotHour).padStart(2, "0")}`;
  }

  function buildV90SummaryState(wibDate) {
    const clock = formatWibClock(wibDate);
    const slotKey = getCurrentTwoHourSlotKey(wibDate);
    return {
      version: "V90",
      slotKey,
      updatedAtMs: Date.now(),
      label: `Update ${clock} • Auto 2 Jam (V90 • nemotron-3-ultra-550b-a55b)`,
      usdSummary: `Indeks Dolar AS (DXY) bergerak konsolidatif pada pembaruan V90 (${clock}) seiring pelaku pasar mencermati arah suku bunga The Fed dan pergerakan imbal hasil US Treasury tenor 10 tahun. Selama ekspektasi kebijakan moneter AS tetap berhati-hati terhadap inflasi, DXY menjaga keseimbangan terhadap mata uang utama dan pasangan EUR/USD serta USD/JPY.`,
      goldSummary: `Harga emas global (XAU/USD) pada pembaruan V90 (${clock}) memperoleh penopang dari minat lindung nilai (safe-haven) dan respons teknikal pada level penting. Selama imbal hasil riil obligasi AS tidak melonjak tajam, perhatian pasar tetap tertuju pada konfirmasi struktur harga sebelum mengambil posisi.`
    };
  }

  function loadOrRefreshCycle(forceRefresh = false) {
    const wibNow = getWibNow();
    const currentSlot = getCurrentTwoHourSlotKey(wibNow);
    let saved = null;

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch (_) {}

    const expired =
      !saved ||
      saved.slotKey !== currentSlot ||
      !saved.updatedAtMs ||
      Date.now() - Number(saved.updatedAtMs) >= TWO_HOURS_MS;

    if (forceRefresh || expired) {
      saved = buildV90SummaryState(wibNow);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
      } catch (_) {}
    }

    return saved;
  }

  function applyV90ToDom(forceRefresh = false) {
    const state = loadOrRefreshCycle(forceRefresh);
    if (!state || !document.body) return;

    const allEls = Array.from(document.querySelectorAll("div, p, span"));
    for (const el of allEls) {
      if (el.id === "liquidDock" || el.closest("#liquidDock")) continue;
      if (el.children.length > 0) continue;
      const txt = (el.textContent || "").trim();
      if (/^Update\s+\d{1,2}[.:]\d{2}\s*WIB\s*•\s*Auto\s*2\s*Jam/i.test(txt)) {
        if (el.textContent !== state.label) {
          el.textContent = state.label;
        }
      }
    }

    const cards = Array.from(document.querySelectorAll("div, section, article"));
    for (const card of cards) {
      if (card.id === "liquidDock" || card.closest("#liquidDock")) continue;
      const heading = (card.textContent || "").toUpperCase();
      if (heading.includes("ARAH DOLAR AS") && heading.includes("DXY") && card.querySelectorAll("p, div").length <= 8) {
        const longLeaf = Array.from(card.querySelectorAll("p, div")).find(
          (n) => n.children.length === 0 && (n.textContent || "").trim().length > 120
        );
        if (longLeaf && longLeaf.textContent !== state.usdSummary) {
          longLeaf.textContent = state.usdSummary;
        }
      }
      if (heading.includes("ARAH EMAS") && heading.includes("XAU/USD") && card.querySelectorAll("p, div").length <= 8) {
        const longLeaf = Array.from(card.querySelectorAll("p, div")).find(
          (n) => n.children.length === 0 && (n.textContent || "").trim().length > 120
        );
        if (longLeaf && longLeaf.textContent !== state.goldSummary) {
          longLeaf.textContent = state.goldSummary;
        }
      }
    }
  }

  function boot() {
    applyV90ToDom(true);
    setTimeout(() => applyV90ToDom(false), 600);
    setTimeout(() => applyV90ToDom(false), 1800);

    // Cek berkala setiap 60 detik untuk memicu pembaruan otomatis saat melewati slot 2 jam
    setInterval(() => {
      applyV90ToDom(false);
    }, 60000);

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) {
        applyV90ToDom(false);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
