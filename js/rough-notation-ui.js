/* === GENZ FOREX: ROUGH NOTATION CONTROLLER (THEME-SYNCED & MOBILE SAFE) === */
(() => {
  "use strict";

  const THEME_COLORS = {
    dark: {
      highlight: "rgba(56, 189, 248, 0.22)",
      underline: "rgba(56, 189, 248, 0.72)",
      highImpact: "rgba(251, 113, 133, 0.24)"
    },
    sunset: {
      highlight: "rgba(251, 146, 60, 0.24)",
      underline: "rgba(251, 146, 60, 0.78)",
      highImpact: "rgba(244, 63, 94, 0.24)"
    },
    cyberpunk: {
      highlight: "rgba(0, 245, 212, 0.20)",
      underline: "rgba(0, 245, 212, 0.82)",
      highImpact: "rgba(255, 42, 133, 0.26)"
    }
  };

  let activeGroup = null;
  let activeAnnotations = [];
  let enabled = true;
  let lastTheme = null;

  function getThemeKey() {
    const raw = (
      document.documentElement.getAttribute("data-theme") ||
      document.body?.getAttribute("data-theme") ||
      "dark"
    ).toLowerCase();
    if (raw.includes("sunset")) return "sunset";
    if (raw.includes("cyber")) return "cyberpunk";
    return "dark";
  }

  function clearAnnotations() {
    activeAnnotations.forEach((ann) => {
      try {
        if (ann && typeof ann.remove === "function") ann.remove();
      } catch (_) {}
    });
    activeAnnotations = [];
    activeGroup = null;
  }

  function isLivePriceOrDock(el) {
    if (!el) return true;
    if (el.closest("#liquidDock")) return true;
    if (el.matches("[data-q-price], [data-q-change], [data-q-spread], .price, .quote-price")) {
      return true;
    }
    const rect = el.getBoundingClientRect();
    return rect.width === 0 || rect.height === 0;
  }

  function collectTargets() {
    const targets = [];
    const seen = new Set();

    const add = (el, kind) => {
      if (!el || seen.has(el) || isLivePriceOrDock(el)) return;
      seen.add(el);
      targets.push({ el, kind });
    };

    document.querySelectorAll(".ui-badge, .badge, [data-impact]").forEach((el) => {
      const txt = (el.textContent || "").trim().toUpperCase();
      if (txt.includes("HIGH") || txt.includes("COMING SOON")) {
        add(el, txt.includes("HIGH") ? "highImpact" : "underline");
      }
    });

    document.querySelectorAll(".news-title, .gfxc-ai-title, .ui-card-title").forEach((el) => {
      if (targets.length < 10) add(el, "highlight");
    });

    return targets.slice(0, 10);
  }

  function renderAnnotations(force = false) {
    const rn = window.RoughNotation;
    if (!rn || typeof rn.annotate !== "function") return;

    const themeKey = getThemeKey();
    if (!force && lastTheme === themeKey && activeAnnotations.length > 0) return;

    clearAnnotations();
    lastTheme = themeKey;

    if (!enabled) return;

    const reducedMotion =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isSmallScreen = window.innerWidth <= 420;
    const palette = THEME_COLORS[themeKey] || THEME_COLORS.dark;
    const items = collectTargets();

    items.forEach(({ el, kind }) => {
      const isHighlight = kind === "highlight";
      const color =
        kind === "highImpact"
          ? palette.highImpact
          : isHighlight
          ? palette.highlight
          : palette.underline;

      const ann = rn.annotate(el, {
        type: isHighlight ? "highlight" : "underline",
        color,
        strokeWidth: isSmallScreen ? 1.4 : 1.75,
        padding: isHighlight ? [2, 5] : [1, 2],
        iterations: isSmallScreen ? 1 : 2,
        multiline: true,
        animate: !reducedMotion
      });

      activeAnnotations.push(ann);
    });

    if (activeAnnotations.length > 0) {
      if (typeof rn.annotationGroup === "function") {
        activeGroup = rn.annotationGroup(activeAnnotations);
        activeGroup.show();
      } else {
        activeAnnotations.forEach((a) => a.show());
      }
    }
  }

  window.GenZRoughNotation = {
    refresh: () => renderAnnotations(true),
    clear: clearAnnotations,
    setEnabled: (flag) => {
      enabled = Boolean(flag);
      if (!enabled) clearAnnotations();
      else renderAnnotations(true);
    }
  };

  function boot() {
    setTimeout(() => renderAnnotations(true), 220);

    const themeObserver = new MutationObserver(() => {
      const next = getThemeKey();
      if (next !== lastTheme) renderAnnotations(true);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => renderAnnotations(true), 260);
    });

    document.addEventListener("click", (e) => {
      if (e.target.closest('[data-ui-tab-trigger], [data-nav], .nav-item, .tab-btn')) {
        setTimeout(() => renderAnnotations(true), 180);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
