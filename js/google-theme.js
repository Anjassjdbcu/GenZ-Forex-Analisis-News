/* === GENZ FOREX: GOOGLE THEME ENGINE (MATERIAL 3 + CHROME STATUS BAR SYNC) === */
(() => {
  "use strict";

  const STORAGE_KEY = "gf_google_theme_mode";
  const META_COLORS = {
    dark: "#0b0f17",
    sunset: "#18101c",
    cyberpunk: "#090d16"
  };

  function normalizeTheme(raw) {
    const val = String(raw || "").toLowerCase();
    if (val.includes("sunset")) return "sunset";
    if (val.includes("cyber")) return "cyberpunk";
    return "dark";
  }

  function getActiveTheme() {
    return normalizeTheme(
      document.documentElement.getAttribute("data-theme") ||
      document.body?.getAttribute("data-theme") ||
      "dark"
    );
  }

  function syncMetaThemeColor(themeKey) {
    const key = normalizeTheme(themeKey);
    const hex = META_COLORS[key] || META_COLORS.dark;

    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "theme-color");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", hex);
    document.documentElement.style.colorScheme = "dark";

    try {
      localStorage.setItem(STORAGE_KEY, key);
    } catch (_) {}

    return { theme: key, themeColor: hex };
  }

  function applyStoredPreference() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && META_COLORS[saved]) {
        const current = getActiveTheme();
        if (current !== saved) {
          document.documentElement.setAttribute("data-theme", saved);
          if (document.body) {
            document.body.setAttribute("data-theme", saved);
          }
        }
      }
    } catch (_) {}
    syncMetaThemeColor(getActiveTheme());
  }

  window.GenZGoogleTheme = {
    sync: () => syncMetaThemeColor(getActiveTheme()),
    setTheme: (themeName) => {
      const key = normalizeTheme(themeName);
      document.documentElement.setAttribute("data-theme", key);
      if (document.body) {
        document.body.setAttribute("data-theme", key);
      }
      return syncMetaThemeColor(key);
    },
    getMetaColors: () => ({ ...META_COLORS })
  };

  function boot() {
    applyStoredPreference();

    const observer = new MutationObserver(() => {
      syncMetaThemeColor(getActiveTheme());
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });

    if (document.body) {
      observer.observe(document.body, {
        attributes: true,
        attributeFilter: ["data-theme"]
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
