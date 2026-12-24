/* GenZ Forex — Pembersih Cache Lama News (Non-Intrusif) */
(function () {
  "use strict";
  try {
    ["gfxc_news_all_nvidia_cache_v21", "gfxc_news_all_nvidia_cache_v22", "gfxc_news_all_nvidia_cache_v23", "gfxc_news_all_nvidia_cache_v24", "gfxc_news_all_nvidia_cache_v25", "gfxc_news_all_nvidia_cache_v26", "gf_news_2h_fail_cooldown"].forEach((k) => localStorage.removeItem(k));
  } catch (_) {}
})();
