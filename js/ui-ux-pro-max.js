/* === GENZ FOREX: PREMIUM GLASSMORPHISM UI V5 + REAL WATER DROPS & PARALLAX === */
(() => {
  "use strict";

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function applySafeDockSpacing() {
    const dock = document.getElementById("liquidDock");
    if (!dock) return;
    const h = Math.ceil(dock.getBoundingClientRect().height || 76);
    const safePad = h + 28;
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

  // === REAL WATER DROPS GENERATOR ===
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
      { bottom: "10%", right: "8%", size: 7.5, rot: 12 },
      { bottom: "18%", right: "13%", size: 4, rot: -30 }
    ],
    [
      { top: "12%", right: "9%", size: 7, rot: 20 },
      { bottom: "14%", left: "7%", size: 8.5, rot: -15 },
      { bottom: "24%", left: "11%", size: 4, rot: 35 }
    ]
  ];

  function injectRealWaterDrops() {
    const targets = document.querySelectorAll("#liquidDock, .gfxc-card, .gfxc-bb-card-news");
    targets.forEach((el, idx) => {
      if (el.dataset.waterDropsV5 === "1") return;
      el.dataset.waterDropsV5 = "1";

      const layer = document.createElement("div");
      layer.className = "ux-water-drop-layer";
      layer.setAttribute("aria-hidden", "true");

      const preset = DROP_PRESETS[idx % DROP_PRESETS.length];
      preset.forEach((d) => {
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

  // === MICRO-RIPPLE TOUCH FEEDBACK ===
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
        btn.style.position = "relative";
        btn.style.overflow = "hidden";
        btn.appendChild(ripple);
        setTimeout(() => ripple.remove(), 680);
      },
      { passive: true }
    );
  }

  // === PARALLAX SCROLL & DEPTH CONTROLLER ===
  let ticking = false;
  let tiltX = 0;
  let tiltY = 0;

  function updateParallaxFrame() {
    ticking = false;
    if (prefersReducedMotion()) return;

    const scrollY = window.scrollY || window.pageYOffset || 0;
    const orbs = document.querySelectorAll(".aurora-orb");
    orbs.forEach((orb, idx) => {
      const speed = idx === 0 ? 0.14 : idx === 1 ? -0.10 : 0.08;
      const offsetY = Math.max(-140, Math.min(140, scrollY * speed));
      const offsetX = tiltX * (idx === 0 ? 10 : -8);
      orb.style.transform = `translate3d(${offsetX.toFixed(1)}px, ${(offsetY + tiltY * 8).toFixed(1)}px, 0)`;
    });

    const vh = window.innerHeight || 800;
    document
      .querySelectorAll('section[id^="view-"]:not(.hidden) .gfxc-card, section[id^="view-"]:not(.hidden) > div')
      .forEach((card, i) => {
        if (i > 4) return;
        const rect = card.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > vh) return;
        const centerDelta = (rect.top + rect.height / 2 - vh / 2) / vh;
        const shiftY = Math.max(-8, Math.min(8, centerDelta * -10));
        card.classList.add("ux-parallax-card");
        card.style.transform = `translate3d(0, ${shiftY.toFixed(2)}px, 0)`;
      });
  }

  function requestParallaxTick() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateParallaxFrame);
    }
  }

  function initParallax() {
    if (prefersReducedMotion()) return;
    window.addEventListener("scroll", requestParallaxTick, { passive: true });
    window.addEventListener("resize", requestParallaxTick, { passive: true });
    window.addEventListener(
      "deviceorientation",
      (e) => {
        if (e.gamma == null || e.beta == null) return;
        tiltX = Math.max(-1, Math.min(1, e.gamma / 35));
        tiltY = Math.max(-1, Math.min(1, (e.beta - 45) / 35));
        requestParallaxTick();
      },
      { passive: true }
    );
    requestParallaxTick();
  }

  function runPolish() {
    applySafeDockSpacing();
    polishTypographyAndTables();
    injectRealWaterDrops();
    requestParallaxTick();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      runPolish();
      initParallax();
      attachWaterRipple();
    });
  } else {
    runPolish();
    initParallax();
    attachWaterRipple();
  }

  window.addEventListener("resize", applySafeDockSpacing, { passive: true });
  document.addEventListener("click", () => setTimeout(runPolish, 60), { passive: true });

  const mo = new MutationObserver(() => runPolish());
  if (document.body) {
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  }
})();
