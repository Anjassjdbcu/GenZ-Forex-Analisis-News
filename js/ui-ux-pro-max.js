/* === GENZ FOREX: LIQUID GLASS V5 ELASTIC GOOEY DOCK (NO POSITION CHANGE) === */
(() => {
  "use strict";

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document.querySelectorAll(".ux-gooey-stage, .ux-droplet-icon-clone, .ux-dock-active-dot, .ux-water-drop-layer").forEach((n) => n.remove());

  let stretchTimer = null;
  let settleTimer = null;

  function ensureV5Filter() {
    if (document.getElementById("gfxcV5GooeyFilter")) return;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:fixed;width:0;height:0;pointer-events:none;";
    svg.innerHTML = `
      <defs>
        <filter id="gfxcV5GooeyFilter" x="-35%" y="-220%" width="170%" height="420%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="8.5" result="blur" />
          <feColorMatrix in="blur" mode="matrix"
            values="1 0 0 0 0
                    0 1 0 0 0
                    0 0 1 0 0
                    0 0 0 24 -9" result="goo" />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </defs>`;
    document.body.appendChild(svg);
  }

  function initElasticV5Dock() {
    const dock = document.getElementById("liquidDock");
    if (!dock || dock.dataset.v5Elastic === "1") return;
    dock.dataset.v5Elastic = "1";

    ensureV5Filter();

    const gooeyWrap = document.createElement("div");
    gooeyWrap.className = "ux-v5-gooey-wrap";
    gooeyWrap.setAttribute("aria-hidden", "true");
    gooeyWrap.innerHTML = `<div class="ux-v5-dock-pill"></div><div class="ux-v5-bubble"></div>`;
    dock.prepend(gooeyWrap);

    const glassPod = document.createElement("div");
    glassPod.className = "ux-v5-glass-pod";
    glassPod.setAttribute("aria-hidden", "true");
    dock.appendChild(glassPod);

    const dot = document.createElement("span");
    dot.className = "ux-v5-dot";
    dot.setAttribute("aria-hidden", "true");
    dock.appendChild(dot);

    const bubble = gooeyWrap.querySelector(".ux-v5-bubble");

    function getNavItems() {
      return Array.from(dock.querySelectorAll("button, a, .nav-item")).filter(
        (el) => el.offsetParent !== null
      );
    }

    function playElasticMorph(item, animate = true) {
      if (!item) return;
      const dockRect = dock.getBoundingClientRect();
      const itemRect = item.getBoundingClientRect();
      const centerX = itemRect.left - dockRect.left + itemRect.width / 2;

      bubble.style.left = `${centerX}px`;
      glassPod.style.left = `${centerX}px`;
      dot.style.left = `${centerX}px`;

      const iconEl = item.querySelector("svg, i, .material-icons-round, ion-icon");
      if (iconEl) {
        glassPod.innerHTML = iconEl.outerHTML;
      }

      if (!animate || prefersReducedMotion()) return;

      clearTimeout(stretchTimer);
      clearTimeout(settleTimer);

      bubble.classList.remove("is-settle");
      glassPod.classList.remove("is-settle");
      void bubble.offsetWidth;

      bubble.classList.add("is-stretch");
      glassPod.classList.add("is-stretch");

      stretchTimer = setTimeout(() => {
        bubble.classList.remove("is-stretch");
        glassPod.classList.remove("is-stretch");
        bubble.classList.add("is-settle");
        glassPod.classList.add("is-settle");

        settleTimer = setTimeout(() => {
          bubble.classList.remove("is-settle");
          glassPod.classList.remove("is-settle");
        }, 280);
      }, 240);
    }

    const items = getNavItems();
    const initialActive =
      items.find((el) => el.classList.contains("active") || el.getAttribute("aria-selected") === "true") ||
      items[0];
    setTimeout(() => playElasticMorph(initialActive, false), 60);

    dock.addEventListener("click", (e) => {
      const btn = e.target.closest("button, a, .nav-item");
      if (btn && dock.contains(btn)) {
        playElasticMorph(btn, true);
      }
    });

    window.addEventListener(
      "resize",
      () => {
        const cur = getNavItems().find((el) => el.classList.contains("active")) || getNavItems()[0];
        playElasticMorph(cur, false);
      },
      { passive: true }
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initElasticV5Dock);
  } else {
    initElasticV5Dock();
  }

  const mo = new MutationObserver(() => initElasticV5Dock());
  if (document.body) {
    mo.observe(document.body, { childList: true, subtree: true });
  }
})();
