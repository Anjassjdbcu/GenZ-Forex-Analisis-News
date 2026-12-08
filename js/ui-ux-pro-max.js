/* === GENZ FOREX: POP-OUT LIQUID DROPLET & WAVE LIKE VIDEO_2 (NO POSITION CHANGE) === */
(() => {
  "use strict";

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  document
    .querySelectorAll(".ux-v5-gooey-wrap, .ux-gooey-stage, .ux-droplet-icon-clone, .ux-dock-active-dot, .ux-water-drop-layer")
    .forEach((n) => n.remove());

  let popOutTimer = null;
  let returnTimer = null;

  function initPopOutLiquidDock() {
    const dock = document.getElementById("liquidDock");
    if (!dock || dock.dataset.v5PopWave === "1") return;
    dock.dataset.v5PopWave = "1";

    const waveCrest = document.createElement("div");
    waveCrest.className = "ux-v5-wave-crest";
    waveCrest.setAttribute("aria-hidden", "true");
    dock.appendChild(waveCrest);

    const glassPod = document.createElement("div");
    glassPod.className = "ux-v5-glass-pod";
    glassPod.setAttribute("aria-hidden", "true");
    dock.appendChild(glassPod);

    const dot = document.createElement("span");
    dot.className = "ux-v5-dot";
    dot.setAttribute("aria-hidden", "true");
    dock.appendChild(dot);

    function getNavItems() {
      return Array.from(dock.querySelectorAll("button, a, .nav-item")).filter(
        (el) => el.offsetParent !== null
      );
    }

    function triggerPopWave(item, animate = true) {
      if (!item) return;
      const dockRect = dock.getBoundingClientRect();
      const itemRect = item.getBoundingClientRect();
      const centerX = itemRect.left - dockRect.left + itemRect.width / 2;

      waveCrest.style.left = `${centerX}px`;
      glassPod.style.left = `${centerX}px`;
      dot.style.left = `${centerX}px`;

      const iconEl = item.querySelector("svg, i, .material-icons-round, ion-icon");
      if (iconEl) {
        glassPod.innerHTML = iconEl.outerHTML;
      }

      if (!animate || prefersReducedMotion()) return;

      clearTimeout(popOutTimer);
      clearTimeout(returnTimer);

      glassPod.classList.remove("is-active");
      waveCrest.classList.remove("is-active");
      void glassPod.offsetWidth;

      glassPod.classList.add("is-active");
      waveCrest.classList.add("is-active");

      popOutTimer = setTimeout(() => {
        glassPod.classList.remove("is-active");
        waveCrest.classList.remove("is-active");
      }, 420);
    }

    const items = getNavItems();
    const initialActive =
      items.find((el) => el.classList.contains("active") || el.getAttribute("aria-selected") === "true") ||
      items[0];
    setTimeout(() => triggerPopWave(initialActive, false), 60);

    dock.addEventListener("click", (e) => {
      const btn = e.target.closest("button, a, .nav-item");
      if (btn && dock.contains(btn)) {
        triggerPopWave(btn, true);
      }
    });

    window.addEventListener(
      "resize",
      () => {
        const cur = getNavItems().find((el) => el.classList.contains("active")) || getNavItems()[0];
        triggerPopWave(cur, false);
      },
      { passive: true }
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPopOutLiquidDock);
  } else {
    initPopOutLiquidDock();
  }

  const mo = new MutationObserver(() => initPopOutLiquidDock());
  if (document.body) {
    mo.observe(document.body, { childList: true, subtree: true });
  }
})();
