/* ==========================================================================
   GENZ FOREX — NEWS 2H STORAGE CLEANER (NON-INTRUSIVE)
   ========================================================================== */
(function () {
  "use strict";
  try {
    const legacyPrefixes = ["gf_news_2h_", "gf_nemotron_auto2h_", "gfxc_news_all_nvidia_cache_v21", "gfxc_news_all_nvidia_cache_v23"];
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && legacyPrefixes.some((p) => k.startsWith(p))) {
        localStorage.removeItem(k);
      }
    }
  } catch (_) {}
})();
