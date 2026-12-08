/* === GENZ FOREX: LIQUID DROPLET POP-MERGE LIKE VIDEO_2 (NO POSITION OVERRIDE) === */
(() => {
  "use strict";

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Bersihkan sisa layer lama jika ada
  document.querySelectorAll(".ux-water-drop-layer, .ux-liquid-wave-layer, .ux-water-ripple").forEach((n) => n.remove());

  let popTimer = null;

  function ensureGooeyFilter() {
    if (document.getElementById("gfxcGooeyWaterV5")) return;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;pointer-events:none;";
    svg.innerHTML = `
      <defs>
        <filter id="gfxcGooeyWaterV5" x="-30%" y="-180%" width="160%" height="340%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur" />
          <feColorMatrix in="blur" mode="matrix"
            values="1 0 0 0 0
                    0 1 0 0 0
                    0 0 1 0 0
                    0 0 0 21 -8" result="goo" />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </defs>`;
    document.body.appendChild(svg);
  }

  function initLiquidDock() {
    const dock = document.getElementById("liquidDock");
    if (!dock || dock.dataset.liquidV2 === "1") return;
    dock.dataset.liquidV2 = "1";

    ensureGooeyFilter();

    const stage = document.createElement("div");
    stage.className = "ux-gooey-stage";
    stage.setAttribute("aria-hidden", "true");
    stage.innerHTML = `<div class="ux-gooey-droplet"></div>`;
    dock.prepend(stage);

    const iconClone = document.createElement("div");
    iconClone.className = "ux-droplet-icon-clone";
    iconClone.setAttribute("aria-hidden", "true");
    dock.appendChild(iconClone);

    const activeDot = document.createElement("span");
    activeDot.className = "ux-dock-active-dot";
    activeDot.setAttribute("aria-hidden", "true");
    dock.appendChild(activeDot);

    const droplet = stage.querySelector(".ux-gooey-droplet");

    function getNavItems() {
      return Array.from(dock.querySelectorAll("button, a, .nav-item")).filter(
        (el) => el.offsetParent !== null
      );
    }

    function animateTo(item, withPop = true) {
      if (!item) return;
      const dockRect = dock.getBoundingClientRect();
      const itemRect = item.getBoundingClientRect();
      const centerX = itemRect.left - dockRect.left + itemRect.width / 2;

      droplet.style.left = `${centerX}px`;
      iconClone.style.left = `${centerX}px`;
      activeDot.style.left = `${centerX}px`;

      const iconEl = item.querySelector("svg, i, .material-icons-round, ion-icon");
      if (iconEl) {
        iconClone.innerHTML = iconEl.outerHTML;
      }

      if (withPop && !prefersReducedMotion()) {
        clearTimeout(popTimer);
        droplet.classList.add("is-popping");
        iconClone.classList.add("is-popping");
        popTimer = setTimeout(() => {
          droplet.classList.remove("is-popping");
          iconClone.classList.remove("is-popping");
        }, 430);
      }
    }

    const items = getNavItems();
    const activeItem =
      items.find((el) => el.classList.contains("active") || el.getAttribute("aria-selected") === "true") ||
      items[0];
    setTimeout(() => animateTo(activeItem, false), 60);

    dock.addEventListener("click", (e) => {
      const btn = e.target.closest("button, a, .nav-item");
      if (btn && dock.contains(btn)) {
        animateTo(btn, true);
      }
    });

    window.addEventListener(
      "resize",
      () => {
        const cur = getNavItems().find((el) => el.classList.contains("active")) || getNavItems()[0];
        animateTo(cur, false);
      },
      { passive: true }
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initLiquidDock);
  } else {
    initLiquidDock();
  }

  const mo = new MutationObserver(() => initLiquidDock());
  if (document.body) {
    mo.observe(document.body, { childList: true, subtree: true });
  }
})();
