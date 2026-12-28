/* ==========================================================================
   GFXC News Store — Single Source of Truth Cache & Validasi State News
   Diekstrak dari js/modules/news-carousel.js agar CACHE_KEY, cleanup legacy,
   dan deteksi masterSlide pending terpusat di satu modul.
   ========================================================================== */
(function (global) {
  "use strict";

  const CACHE_KEY = "gfxc_news_all_nvidia_cache_v27";
  const LAST_SLOT_KEY = "gfxc_last_auto2h_slot";
  const LEGACY_CACHE_KEYS = Object.freeze(["gfxc_news_all_nvidia_cache_v21", "gfxc_news_all_nvidia_cache_v22", "gfxc_news_all_nvidia_cache_v23", "gfxc_news_all_nvidia_cache_v24", "gfxc_news_all_nvidia_cache_v25", "gfxc_news_all_nvidia_cache_v26"]);
  const BAD_CACHE_RE = /belum ditemukan|Smart Fallback|HTTP 410/i;
  const PENDING_MASTER_RE = /menyusun\s+(ringkasan|penjelasan|peta)|menyelaraskan\s+data/i;
  const MIN_QUOTES = 55;
  const MAX_AGE_MS = 2 * 60 * 60 * 1000;

  function purgeLegacy() {
    for (let i = 0; i < LEGACY_CACHE_KEYS.length; i += 1) {
      try {
        global.localStorage.removeItem(LEGACY_CACHE_KEYS[i]);
      } catch (_) {}
    }
  }

  function isBadRaw(raw) {
    return Boolean(raw && BAD_CACHE_RE.test(String(raw)));
  }

  function isPendingMasterSlide(ms) {
    if (!ms || typeof ms !== "object") return true;
    const blob = `${ms.usdVerdict || ""} ${ms.goldVerdict || ""} ${ms.unifiedSummary || ""}`;
    return PENDING_MASTER_RE.test(blob);
  }

  function readRaw() {
    try {
      const raw = global.localStorage.getItem(CACHE_KEY);
      if (isBadRaw(raw)) {
        global.localStorage.removeItem(CACHE_KEY);
        return null;
      }
      return raw || null;
    } catch (_) {
      return null;
    }
  }

  function readPayload() {
    const raw = readRaw();
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function clear(opts) {
    try {
      global.localStorage.removeItem(CACHE_KEY);
    } catch (_) {}
    purgeLegacy();
    if (opts && opts.includeSlot) {
      try {
        global.localStorage.removeItem(LAST_SLOT_KEY);
      } catch (_) {}
    }
  }

  function restoreState(state, opts) {
    try {
      const getToken = opts && typeof opts.getToken === "function" ? opts.getToken : null;
      const getSlotKey = opts && typeof opts.getSlotKey === "function" ? opts.getSlotKey : null;
      if (getToken && !getToken()) return false;
      purgeLegacy();
      const parsed = readPayload();
      if (!parsed || !parsed.lastUpdatedTs) return false;

      const curSlot = getSlotKey ? getSlotKey() : "";
      if ((curSlot && parsed.slotKey && parsed.slotKey !== curSlot) || Date.now() - parsed.lastUpdatedTs >= MAX_AGE_MS) {
        return false;
      }

      state.slotKey = parsed.slotKey || curSlot;
      state.lastUpdatedTs = parsed.lastUpdatedTs;
      if (Array.isArray(parsed.feedSourcesActive)) state.feedSourcesActive = parsed.feedSourcesActive;
      if (Array.isArray(parsed.liveQuotes) && parsed.liveQuotes.length >= MIN_QUOTES) {
        state.liveQuotes = parsed.liveQuotes;
      }
      if (Array.isArray(parsed.rawMacroNews) && parsed.rawMacroNews.length) {
        state.rawMacroNews = parsed.rawMacroNews;
      }
      if (Array.isArray(parsed.rawGlobalNews) && parsed.rawGlobalNews.length) {
        state.rawGlobalNews = parsed.rawGlobalNews;
      }
      if (Array.isArray(parsed.aiSlides) && parsed.aiSlides.length === 4) {
        state.aiSlides = parsed.aiSlides;
      }
      if (parsed.masterSlide) {
        Object.assign(state.masterSlide, parsed.masterSlide);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function saveState(state, opts) {
    try {
      const getToken = opts && typeof opts.getToken === "function" ? opts.getToken : null;
      const getSlotKey = opts && typeof opts.getSlotKey === "function" ? opts.getSlotKey : null;
      if (getToken && !getToken()) return false;
      if (BAD_CACHE_RE.test(JSON.stringify((state && state.aiSlides) || []))) return false;

      const curSlot = getSlotKey ? getSlotKey() : String((state && state.slotKey) || "");
      state.slotKey = curSlot;
      try {
        global.localStorage.setItem(LAST_SLOT_KEY, curSlot);
      } catch (_) {}
      global.localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          slotKey: curSlot,
          lastUpdatedTs: state.lastUpdatedTs,
          feedSourcesActive: state.feedSourcesActive,
          liveQuotes: state.liveQuotes,
          rawMacroNews: state.rawMacroNews,
          rawGlobalNews: state.rawGlobalNews,
          aiSlides: state.aiSlides,
          masterSlide: state.masterSlide,
        })
      );
      return true;
    } catch (_) {
      return false;
    }
  }

  global.GFXCNewsStore = Object.freeze({
    CACHE_KEY,
    LAST_SLOT_KEY,
    LEGACY_CACHE_KEYS,
    BAD_CACHE_RE,
    PENDING_MASTER_RE,
    MIN_QUOTES,
    MAX_AGE_MS,
    purgeLegacy,
    isBadRaw,
    isPendingMasterSlide,
    readRaw,
    readPayload,
    clear,
    restoreState,
    saveState,
  });
})(typeof window !== "undefined" ? window : globalThis);
