/* === GENZ FOREX: LOTTIE ANIMATION CONTROLLER ACROSS ALL MENUS === */
(() => {
  "use strict";

  const THEME_STROKES = {
    dark: [0.22, 0.74, 0.97, 1],       // #38bdf8
    sunset: [0.98, 0.57, 0.24, 1],     // #fb923c
    cyberpunk: [0.0, 0.96, 0.83, 1]    // #00f5d4
  };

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

  /* Generator animasi vektor Lottie JSON ringan per jenis menu */
  function createLottieData(variant, strokeColor) {
    const isPulse = variant === "pulse" || variant === "soon";
    return {
      v: "5.7.4",
      fr: 30,
      ip: 0,
      op: 60,
      w: 48,
      h: 48,
      nm: `gf-lottie-${variant}`,
      ddd: 0,
      assets: [],
      layers: [
        {
          ddd: 0,
          ind: 1,
          ty: 4,
          nm: "Ring",
          sr: 1,
          ks: {
            o: { a: 0, k: 85 },
            r: {
              a: 1,
              k: [
                { t: 0, s: [0], e: [360] },
                { t: 60, s: [360] }
              ]
            },
            p: { a: 0, k: [24, 24, 0] },
            a: { a: 0, k: [0, 0, 0] },
            s: isPulse
              ? {
                  a: 1,
                  k: [
                    { t: 0, s: [88, 88, 100], e: [104, 104, 100] },
                    { t: 30, s: [104, 104, 100], e: [88, 88, 100] },
                    { t: 60, s: [88, 88, 100] }
                  ]
                }
              : { a: 0, k: [96, 96, 100] }
          },
          shapes: [
            {
              ty: "gr",
              it: [
                {
                  d: 1,
                  ty: "el",
                  s: { a: 0, k: [28, 28] },
                  p: { a: 0, k: [0, 0] },
                  nm: "Circle"
                },
                {
                  ty: "st",
                  c: { a: 0, k: strokeColor },
                  o: { a: 0, k: 100 },
                  w: { a: 0, k: 3 },
                  lc: 2,
                  lj: 2,
                  d: [
                    { n: "d", nm: "dash", v: { a: 0, k: 22 } },
                    { n: "g", nm: "gap", v: { a: 0, k: 14 } }
                  ],
                  nm: "Stroke"
                },
                {
                  ty: "tr",
                  p: { a: 0, k: [0, 0] },
                  a: { a: 0, k: [0, 0] },
                  s: { a: 0, k: [100, 100] },
                  r: { a: 0, k: 0 },
                  o: { a: 0, k: 100 }
                }
              ],
              nm: "SpinnerGroup"
            }
          ],
          ip: 0,
          op: 60,
          st: 0,
          bm: 0
        }
      ]
    };
  }

  const instances = [];

  function clearLottieInstances() {
    while (instances.length) {
      const item = instances.pop();
      try {
        if (item.anim && typeof item.anim.destroy === "function") item.anim.destroy();
      } catch (_) {}
      if (item.el && item.el.parentNode) item.el.parentNode.removeChild(item.el);
    }
  }

  function detectMenuVariant(sectionEl) {
    const id = (sectionEl.id || "").toLowerCase();
    if (id.includes("chart")) return "chart";
    if (id.includes("news")) return "news";
    if (id.includes("cal")) return "calendar";
    if (id.includes("paket") || id.includes("plan")) return "paket";
    if (id.includes("cs") || id.includes("support")) return "cs";
    if (id.includes("menu")) return "menu";
    return "home";
  }

  function mountAllMenus() {
    clearLottieInstances();

    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const lottieLib = window.lottie;
    if (!lottieLib || typeof lottieLib.loadAnimation !== "function") return;

    const stroke = THEME_STROKES[getThemeKey()] || THEME_STROKES.dark;
    const views = Array.from(document.querySelectorAll('section[id^="view-"], [data-view]'));
    const targets = views.length > 0 ? views : [document.querySelector("main") || document.body];

    targets.forEach((viewEl) => {
      if (!viewEl || viewEl.id === "liquidDock") return;
      const host = document.createElement("div");
      host.className = "gf-lottie-badge";
      host.setAttribute("aria-hidden", "true");

      const headerTarget =
        viewEl.querySelector("h1, h2, .section-title, .view-header, .gfxc-card-header") || viewEl;
      if (headerTarget === viewEl) {
        host.style.margin = "0 0 10px auto";
        viewEl.prepend(host);
      } else {
        host.style.marginLeft = "8px";
        headerTarget.appendChild(host);
      }

      const anim = lottieLib.loadAnimation({
        container: host,
        renderer: "svg",
        loop: true,
        autoplay: true,
        animationData: createLottieData(detectMenuVariant(viewEl), stroke)
      });

      instances.push({ el: host, anim });
    });
  }

  window.GenZLottie = {
    refresh: mountAllMenus,
    clear: clearLottieInstances
  };

  function boot() {
    setTimeout(mountAllMenus, 240);

    const obs = new MutationObserver(() => mountAllMenus());
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });

    document.addEventListener("click", (e) => {
      if (e.target.closest("#liquidDock, [data-nav], .nav-item, .tab-btn, [data-ui-tab-trigger]")) {
        setTimeout(mountAllMenus, 160);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
