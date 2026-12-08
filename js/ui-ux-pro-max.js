/* === GENZ FOREX: LIQUID WAVE LIKE REFERENCE VIDEO (NO WHITE DOTS, NO POSITION OVERRIDE) === */
(() => {
  "use strict";

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Bersihkan sisa elemen titik putih lama jika ada
  document.querySelectorAll(".ux-water-drop-layer, .ux-gooey-stage, .ux-droplet-icon-clone, .ux-water-ripple").forEach((n) => n.remove());

  let glideTimer = null;

  function initLiquidWaveDock() {
    const dock = document.getElementById("liquidDock");
    if (!dock || dock.dataset.liquidWave === "1") return;
    dock.dataset.liquidWave = "1";

    const waveLayer = document.createElement("div");
    waveLayer.className = "ux-liquid-wave-layer";
    waveLayer.setAttribute("aria-hidden", "true");
    waveLayer.innerHTML = `<div class="ux-liquid-wave-blob"></div>`;
    dock.prepend(waveLayer);

    const dot = document.createElement("span");
    dot.className = "ux-dock-active-dot";
    dot.setAttribute("aria-hidden", "true");
    dock.appendChild(dot);

    const blob = waveLayer.querySelector(".ux-liquid-wave-blob");

    function getNavItems() {
      return Array.from(dock.querySelectorAll("button, a, .nav-item")).filter(
        (el) => el.offsetParent !== null
      );
    }

    function glideTo(item, animate = true) {
      if (!item) return;
      const dockRect = dock.getBoundingClientRect();
      const itemRect = item.getBoundingClientRect();
      const centerX = itemRect.left - dockRect.left + itemRect.width / 2;

      blob.style.left = `${centerX}px`;
      dot.style.left = `${centerX}px`;

      if (animate && !prefersReducedMotion()) {
        clearTimeout(glideTimer);
        blob.classList.add("is-gliding");
        glideTimer = setTimeout(() => {
          blob.classList.remove("is-gliding");
        }, 420);
      }
    }

    const items = getNavItems();
    const initial =
      items.find((el) => el.classList.contains("active") || el.getAttribute("aria-selected") === "true") ||
      items[0];
    setTimeout(() => glideTo(initial, false), 60);

    dock.addEventListener("click", (e) => {
      const btn = e.target.closest("button, a, .nav-item");
      if (btn && dock.contains(btn)) {
        glideTo(btn, true);
      }
    });

    window.addEventListener(
      "resize",
      () => {
        const cur = getNavItems().find((el) => el.classList.contains("active")) || getNavItems()[0];
        glideTo(cur, false);
      },
      { passive: true }
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initLiquidWaveDock);
  } else {
    initLiquidWaveDock();
  }

  const mo = new MutationObserver(() => initLiquidWaveDock());
  if (document.body) {
    mo.observe(document.body, { childList: true, subtree: true });
  }
})();
