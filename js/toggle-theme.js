/* === GENZ FOREX: ICON TOGGLE THEME CONTROLLER (DARK / SUNSET / CYBERPUNK) === */
(() => {
  "use strict";

  const THEMES = ["dark", "sunset", "cyberpunk"];
  const LABELS = {
    dark: "Tema Gelap (Dark)",
    sunset: "Tema Sunset",
    cyberpunk: "Tema Cyberpunk Glitch"
  };
  const STORAGE_KEYS = ["gf_google_theme_mode", "gf_theme", "theme"];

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

  function findHeaderThemeButtons() {
    const header = document.querySelector("header");
    if (!header) return [];
    const buttons = Array.from(header.querySelectorAll("button")).filter(
      (btn) => !btn.closest("#liquidDock") && btn.querySelector("svg")
    );
    return buttons.slice(0, 3);
  }

  function syncButtonStates(activeTheme) {
    const buttons = findHeaderThemeButtons();
    buttons.forEach((btn, idx) => {
      const explicit =
        btn.getAttribute("data-theme") ||
        btn.getAttribute("data-set-theme") ||
        btn.dataset.gfTheme;
      const roleTheme = explicit ? normalizeTheme(explicit) : THEMES[idx] || "dark";
      const isSelected = roleTheme === activeTheme;

      btn.dataset.gfTheme = roleTheme;
      btn.setAttribute("data-gf-theme-btn", roleTheme);
      btn.setAttribute("aria-pressed", isSelected ? "true" : "false");
      btn.setAttribute("aria-label", LABELS[roleTheme] || roleTheme);
      btn.setAttribute("title", LABELS[roleTheme] || roleTheme);
      btn.classList.toggle("active", isSelected);
    });
  }

  function applyTheme(themeName) {
    const target = normalizeTheme(themeName);
    document.documentElement.setAttribute("data-theme", target);
    if (document.body) {
      document.body.setAttribute("data-theme", target);
    }

    for (const key of STORAGE_KEYS) {
      try {
        localStorage.setItem(key, target);
      } catch (_) {}
    }

    if (window.GenZGoogleTheme && typeof window.GenZGoogleTheme.setTheme === "function") {
      window.GenZGoogleTheme.setTheme(target);
    }

    syncButtonStates(target);
    return target;
  }

  function cycleTheme() {
    const current = getActiveTheme();
    const nextIdx = (THEMES.indexOf(current) + 1) % THEMES.length;
    return applyTheme(THEMES[nextIdx]);
  }

  function bindHeaderControls() {
    const buttons = findHeaderThemeButtons();
    buttons.forEach((btn, idx) => {
      if (btn.dataset.gfToggleBound === "1") return;
      btn.dataset.gfToggleBound = "1";

      const explicit =
        btn.getAttribute("data-theme") ||
        btn.getAttribute("data-set-theme") ||
        THEMES[idx];
      const roleTheme = normalizeTheme(explicit);

      btn.addEventListener("click", () => {
        applyTheme(roleTheme);
      });
    });

    syncButtonStates(getActiveTheme());
  }

  window.GenZToggleTheme = {
    set: applyTheme,
    cycle: cycleTheme,
    sync: () => syncButtonStates(getActiveTheme()),
    themes: [...THEMES]
  };

  function boot() {
    let initial = getActiveTheme();
    for (const key of STORAGE_KEYS) {
      try {
        const saved = localStorage.getItem(key);
        if (saved && THEMES.includes(normalizeTheme(saved))) {
          initial = normalizeTheme(saved);
          break;
        }
      } catch (_) {}
    }

    applyTheme(initial);
    bindHeaderControls();

    const observer = new MutationObserver(() => {
      syncButtonStates(getActiveTheme());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });

    document.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
      if (e.altKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        cycleTheme();
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
