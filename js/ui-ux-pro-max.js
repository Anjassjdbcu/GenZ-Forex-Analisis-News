/* === GENZ FOREX: PREMIUM GLASSMORPHISM UI V5 + REAL GOOEY WATER DROPS === */
(() => {
  "use strict";

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function applySafeDockSpacing() {
    const dock = document.getElementById("liquidDock");
    if (!dock) return;
    const h = Math.ceil(dock.getBoundingClientRect().height || 76);
    const safePad = h + 30;
    document.querySelectorAll('main, section[id^="view-"]').forEach((el) => {
      if (!el.classList.contains("hidden")) {
        el.style.paddingBottom = `${safePad}px`;
      }
    });
  }

  function polishTypographyAndTables() {
    document.querySelectorAll("table").forEach((tbl) => {
      if (!tbl.parentElement?.classList.contains("ux-table-wrap")) {
        const wrap = document.createElement("div");
        wrap.className = "ux-table-wrap no-scrollbar";
        wrap.style.cssText = "width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:12px;";
        tbl.parentNode.insertBefore(wrap, tbl);
        wrap.appendChild(tbl);
      }
    });
  }

  // === GOOEY LIQUID DROPLET MORPHING DOCK (SEPERTI VIDEO REFERENSI) ===
  let popTimer = null;

  function ensureGooeySvgFilter() {
    if (document.getElementById("gfxcGooeyWaterV5")) return;
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "position:absolute;width:0;height:0;pointer-events:none;";
    svg.innerHTML = `
      <defs>
        <filter id="gfxcGooeyWaterV5" x="-30%" y="-180%" width="160%" height="340%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="blur" />
          <feColorMatrix in="blur" mode="matrix"
            values="1 0 0 0 0
                    0 1 0 0 0
                    0 0 1 0 0
                    0 0 0 22 -9" result="goo" />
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
    stage.innerHTML = `<div class="ux-gooey-base"></div><div class="ux-gooey-droplet"></div>`;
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
        }, 430);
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
      const cur =
        getNavItems().find((el) => el.classList.contains("active")) || getNavItems()[0];
      moveDropletTo(cur, false);
    }, { passive: true });
  }

  // === EMBUN TETESAN AIR REALISTIS PADA KARTU ===
  const DROP_PRESETS = [
    [
      { top: "8%", right: "6%", size: 9, rot: 14 },
      { top: "16%", right: "11%", size: 5, rot: -22 },
      { bottom: "12%", left: "5%", size: 7, rot: 28 },
      { bottom: "20%", left: "9%", size: 4, rot: -10 }
    ],
    [
      { top: "10%", left: "7%", size: 8, rot: -18 },
      { top: "22%", left: "4%", size: 4.5, rot: 24 },
      { bottom: "10%", right: "8%", size: 7.5, rot: 12 }
    ]
  ];

  function injectRealWaterDrops() {
    document.querySelectorAll(".gfxc-card, .gfxc-bb-card-news").forEach((el, idx) => {
      if (el.dataset.waterDropsV5 === "1") return;
      el.dataset.waterDropsV5 = "1";
      const layer = document.createElement("div");
      layer.className = "ux-water-drop-layer";
      layer.setAttribute("aria-hidden", "true");
      DROP_PRESETS[idx % DROP_PRESETS.length].forEach((d) => {
        const drop = document.createElement("span");
        drop.className = "ux-water-drop";
        drop.style.width = `${d.size}px`;
        drop.style.height = `${(d.size * 1.12).toFixed(1)}px`;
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

  // === PARALLAX SCROLL CONTROLLER ===
  let ticking = false;
  function updateParallaxFrame() {
    ticking = false;
    if (prefersReducedMotion()) return;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    document.querySelectorAll(".aurora-orb").forEach((orb, idx) => {
      const speed = idx === 0 ? 0.14 : idx === 1 ? -0.10 : 0.08;
      const offsetY = Math.max(-140, Math.min(140, scrollY * speed));
      orb.style.transform = `translate3d(0, ${offsetY.toFixed(1)}px, 0)`;
    });
  }

  function requestParallaxTick() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateParallaxFrame);
    }
  }

  function runPolish() {
    applySafeDockSpacing();
    polishTypographyAndTables();
    initGooeyLiquidDock();
    injectRealWaterDrops();
    requestParallaxTick();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      runPolish();
      window.addEventListener("scroll", requestParallaxTick, { passive: true });
    });
  } else {
    runPolish();
    window.addEventListener("scroll", requestParallaxTick, { passive: true });
  }

  window.addEventListener("resize", applySafeDockSpacing, { passive: true });
  const mo = new MutationObserver(() => runPolish());
  if (document.body) {
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  }
})();
