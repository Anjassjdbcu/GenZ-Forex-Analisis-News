/* GenZ Forex — Pembersih Cache Lama News (Non-Intrusif) */
(function () {
  "use strict";
  try {
    const obsolete = [
      "gfxc_news_all_nvidia_cache_v21",
      "gfxc_news_all_nvidia_cache_v22",
      "gfxc_news_all_nvidia_cache_v23",
      "gfxc_news_all_nvidia_cache_v24",
      "gf_news_2h_fail_cooldown",
      "gf_nvapi_vault_v1"
    ];
    obsolete.forEach((k) => localStorage.removeItem(k));
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && (k.startsWith("gf_news_2h_slot_") || k.startsWith("gf_nemotron_auto2h_"))) {
        localStorage.removeItem(k);
      }
    }
  } catch (_) {}
})();
