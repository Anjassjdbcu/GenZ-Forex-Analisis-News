/* === GENZ FOREX: LIQUID ANIMATION ONLY (NO POSITION OVERRIDE) === */
(() => {
  "use strict";

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let popTimer = null;

  function ensureGooeySvgFilter() {
    if (document.getElementById("gfxcGooeyWaterV5")) return;
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;pointer-events:none;";
    svg.innerHTML = `
      <defs>
        <filter id="gfxcGooeyWaterV5" x="-30%" y="-160%" width="160%" height="300%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur" />
          <feColorMatrix in="blur" mode="matrix"
            values="1 0 0 0 0
                    0 1 0 0 0
                    0 0 1 0 0
                    0 0 0 20 -8" result="goo" />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </defs>`;
    document.body.appendChild(svg);
  }

  function initGooeyLiquidDock() {
    const dock = document.getElementById("liquidDock");
    if (!dock || dock.dataset.gooeyV5 === "1") return;
    dock.dataset.gooeyV5 = "1";

    ensureGooeySvgFilter();

    const stage = document.createElement("div");
    stage.className = "ux-gooey-stage";
    stage.innerHTML = `<div class="ux-gooey-droplet"></div>`;
    dock.prepend(stage);

    const iconBubble = document.createElement("div");
    iconBubble.className = "ux-droplet-icon-clone";
    dock.appendChild(iconBubble);

    const activeDot = document.createElement("span");
    activeDot.className = "ux-dock-active-dot";
    dock.appendChild(activeDot);

    const droplet = stage.querySelector(".ux-gooey-droplet");

    function getNavItems() {
      return Array.from(dock.querySelectorAll("button, a, .nav-item")).filter(
        (el) => el.offsetParent !== null
      );
    }

    function moveDropletTo(item, animatePop = true) {
      if (!item) return;
      const dockRect = dock.getBoundingClientRect();
      const itemRect = item.getBoundingClientRect();
      const centerX = itemRect.left - dockRect.left + itemRect.width / 2;

      droplet.style.left = `${centerX}px`;
      iconBubble.style.left = `${centerX}px`;
      activeDot.style.left = `${centerX}px`;

      const iconEl = item.querySelector("svg, i, .material-icons-round, ion-icon");
      if (iconEl) {
        iconBubble.innerHTML = iconEl.outerHTML;
      }

      if (animatePop && !prefersReducedMotion()) {
        clearTimeout(popTimer);
        droplet.classList.add("is-popping");
        iconBubble.classList.add("is-popping");
        popTimer = setTimeout(() => {
          droplet.classList.remove("is-popping");
          iconBubble.classList.remove("is-popping");
        }, 420);
      }
    }

    const items = getNavItems();
    const initialActive =
      items.find((el) => el.classList.contains("active") || el.getAttribute("aria-selected") === "true") ||
      items[0];
    setTimeout(() => moveDropletTo(initialActive, false), 60);

    dock.addEventListener("click", (e) => {
      const btn = e.target.closest("button, a, .nav-item");
      if (btn && dock.contains(btn)) {
        moveDropletTo(btn, true);
      }
    });

    window.addEventListener("resize", () => {
      const cur = getNavItems().find((el) => el.classList.contains("active")) || getNavItems()[0];
      moveDropletTo(cur, false);
    }, { passive: true });
  }

  const DROP_PRESETS = [
    [
      { top: "8%", right: "6%", size: 8, rot: 14 },
      { top: "16%", right: "11%", size: 4.5, rot: -22 },
      { bottom: "12%", left: "5%", size: 7, rot: 28 }
    ],
    [
      { top: "10%", left: "7%", size: 7.5, rot: -18 },
      { bottom: "10%", right: "8%", size: 7, rot: 12 }
    ]
  ];

  function injectRealWaterDrops() {
    document.querySelectorAll(".gfxc-card").forEach((el, idx) => {
      if (el.dataset.waterDropsV5 === "1") return;
      el.dataset.waterDropsV5 = "1";
      const layer = document.createElement("div");
      layer.className = "ux-water-drop-layer";
      layer.setAttribute("aria-hidden", "true");
      DROP_PRESETS[idx % DROP_PRESETS.length].forEach((d) => {
        const drop = document.createElement("span");
        drop.className = "ux-water-drop";
        drop.style.width = `${d.size}px`;
        drop.style.height = `${(d.size * 1.1).toFixed(1)}px`;
        if (d.top) drop.style.top = d.top;
        if (d.bottom) drop.style.bottom = d.bottom;
        if (d.left) drop.style.left = d.left;
        if (d.right) drop.style.right = d.right;
        drop.style.transform = `rotate(${d.rot}deg)`;
        layer.appendChild(drop);
      });
      el.appendChild(layer);
    });
  }

  function attachWaterRipple() {
    document.addEventListener(
      "pointerdown",
      (e) => {
        if (prefersReducedMotion()) return;
        const btn = e.target.closest("#liquidDock button, #liquidDock a, .theme-pill-btn");
        if (!btn) return;
        const rect = btn.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height);
        const ripple = document.createElement("span");
        ripple.className = "ux-water-ripple";
        ripple.style.width = `${size}px`;
        ripple.style.height = `${size}px`;
        ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
        ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
        btn.appendChild(ripple);
        setTimeout(() => ripple.remove(), 620);
      },
      { passive: true }
    );
  }

  function initLiquidOnly() {
    initGooeyLiquidDock();
    injectRealWaterDrops();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      initLiquidOnly();
      attachWaterRipple();
    });
  } else {
    initLiquidOnly();
    attachWaterRipple();
  }

  const mo = new MutationObserver(() => initLiquidOnly());
  if (document.body) {
    mo.observe(document.body, { childList: true, subtree: true });
  }
})();
