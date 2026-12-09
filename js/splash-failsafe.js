/* === GENZ FOREX SPLASH & PRELOADER FAIL-SAFE (v=100) === */
(() => {
  "use strict";

  function forceHideSplash() {
    const selectors = [
      "#splash",
      "#splashScreen",
      "#splash-screen",
      "#preloader",
      "#preLoader",
      "#appSplash",
      "#loadingScreen",
      "#loading-screen",
      ".splash",
      ".splash-screen",
      ".preloader",
      ".loading-screen",
      "[data-splash]"
    ];

    selectors.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        if (!el || el.id === "liquidDock" || el.closest("#liquidDock")) return;
        el.style.setProperty("opacity", "0", "important");
        el.style.setProperty("visibility", "hidden", "important");
        el.style.setProperty("pointer-events", "none", "important");
        el.style.setProperty("display", "none", "important");
      });
    });

    if (document.body) {
      document.body.classList.remove("splash-active", "loading", "is-loading", "preloading");
    }
    if (document.documentElement) {
      document.documentElement.classList.remove("splash-active", "loading", "is-loading", "preloading");
    }
  }

  // Jalankan fail-safe agar splash tidak pernah menahan layar lebih dari ~1.6 detik
  if (document.readyState === "complete") {
    setTimeout(forceHideSplash, 150);
  } else {
    window.addEventListener("DOMContentLoaded", () => setTimeout(forceHideSplash, 600), { once: true });
    window.addEventListener("load", () => setTimeout(forceHideSplash, 150), { once: true });
  }

  setTimeout(forceHideSplash, 1600);
  setTimeout(forceHideSplash, 3200);
})();
