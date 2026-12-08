/* === GENZ FOREX: VANTA.JS WEBGL BACKGROUND CONTROLLER === */
(() => {
  "use strict";

  const PALETTES = {
    dark: {
      color: 0x38bdf8,
      backgroundColor: 0x08090d
    },
    sunset: {
      color: 0xfb923c,
      backgroundColor: 0x140a1a
    },
    cyberpunk: {
      color: 0x00f5d4,
      backgroundColor: 0x06040f
    }
  };

  let vantaInstance = null;
  let currentEffect = "NET";
  let currentThemeKey = null;
  let enabled = true;

  function getActiveThemeKey() {
    const raw = (
      document.documentElement.getAttribute("data-theme") ||
      document.body?.getAttribute("data-theme") ||
      "dark"
    ).toLowerCase();
    if (raw.includes("sunset")) return "sunset";
    if (raw.includes("cyber")) return "cyberpunk";
    return "dark";
  }

  function ensureContainer() {
    let el = document.getElementById("genz-vanta-bg");
    if (!el) {
      el = document.createElement("div");
      el.id = "genz-vanta-bg";
      el.setAttribute("aria-hidden", "true");
      document.body.prepend(el);
    }
    return el;
  }

  function destroyInstance() {
    if (vantaInstance && typeof vantaInstance.destroy === "function") {
      try {
        vantaInstance.destroy();
      } catch (_) {}
    }
    vantaInstance = null;
  }

  function buildOptions(themeKey) {
    const pal = PALETTES[themeKey] || PALETTES.dark;
    const isMobile = window.innerWidth <= 768;

    return {
      el: "#genz-vanta-bg",
      THREE: window.THREE,
      mouseControls: !isMobile,
      touchControls: !isMobile,
      gyroControls: false,
      minHeight: 200.0,
      minWidth: 200.0,
      scale: 1.0,
      scaleMobile: 1.0,
      color: pal.color,
      backgroundColor: pal.backgroundColor,
      points: isMobile ? 7.0 : 12.0,
      maxDistance: isMobile ? 18.0 : 22.0,
      spacing: isMobile ? 19.0 : 16.0,
      showDots: true
    };
  }

  function mountVanta(force = false) {
    if (!enabled) {
      destroyInstance();
      return;
    }

    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      destroyInstance();
      return;
    }

    const themeKey = getActiveThemeKey();
    if (!force && vantaInstance && currentThemeKey === themeKey) {
      return;
    }

    const vantaLib = window.VANTA;
    const factory = vantaLib && (vantaLib[currentEffect] || vantaLib.NET);
    if (!window.THREE || typeof factory !== "function") {
      return;
    }

    ensureContainer();
    destroyInstance();

    try {
      vantaInstance = factory(buildOptions(themeKey));
      currentThemeKey = themeKey;
    } catch (_) {
      vantaInstance = null;
    }
  }

  function setEffect(effectName) {
    const upper = String(effectName || "NET").toUpperCase();
    currentEffect = upper;
    mountVanta(true);
  }

  function setEnabled(flag) {
    enabled = Boolean(flag);
    mountVanta(true);
  }

  window.GenZVanta = {
    refresh: () => mountVanta(true),
    setEffect,
    setEnabled,
    getStatus: () => ({
      active: Boolean(vantaInstance),
      effect: currentEffect,
      theme: getActiveThemeKey(),
      enabled
    })
  };

  function start() {
    ensureContainer();
    mountVanta(true);

    const observer = new MutationObserver(() => {
      const nextTheme = getActiveThemeKey();
      if (nextTheme !== currentThemeKey) {
        mountVanta(true);
      }
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => mountVanta(true), 250);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(start, 80));
  } else {
    setTimeout(start, 80);
  }
})();
