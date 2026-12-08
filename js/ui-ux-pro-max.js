/* === GENZ FOREX: UI/UX PRO MAX & DEPTH PARALLAX ENGINE === */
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

  // === PARALLAX SCROLL & DEPTH CONTROLLER ===
  let ticking = false;
  let tiltX = 0;
  let tiltY = 0;

  function updateParallaxFrame() {
    ticking = false;
    if (prefersReducedMotion()) return;

    const scrollY = window.scrollY || window.pageYOffset || 0;

    // 1. Parallax pada Aurora Background Orbs (kedalaman berbeda tiap orb)
    const orbs = document.querySelectorAll(".aurora-orb");
    orbs.forEach((orb, idx) => {
      const speed = idx === 0 ? 0.14 : idx === 1 ? -0.10 : 0.08;
      const offsetY = Math.max(-140, Math.min(140, scrollY * speed));
      const offsetX = tiltX * (idx === 0 ? 10 : -8);
      orb.style.transform = `translate3d(${offsetX.toFixed(1)}px, ${(offsetY + tiltY * 8).toFixed(1)}px, 0)`;
    });

    // 2. Parallax halus pada kartu utama yang sedang terlihat di viewport
    const vh = window.innerHeight || 800;
    document.querySelectorAll('section[id^="view-"]:not(.hidden) .gfxc-card, section[id^="view-"]:not(.hidden) > div').forEach((card, i) => {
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

    // Sensor kemiringan halus untuk perangkat mobile (jika diizinkan browser)
    window.addEventListener("deviceorientation", (e) => {
      if (e.gamma == null || e.beta == null) return;
      tiltX = Math.max(-1, Math.min(1, e.gamma / 35));
      tiltY = Math.max(-1, Math.min(1, (e.beta - 45) / 35));
      requestParallaxTick();
    }, { passive: true });

    requestParallaxTick();
  }

  function runPolish() {
    applySafeDockSpacing();
    polishTypographyAndTables();
    requestParallaxTick();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      runPolish();
      initParallax();
    });
  } else {
    runPolish();
    initParallax();
  }

  window.addEventListener("resize", applySafeDockSpacing, { passive: true });
  document.addEventListener("click", () => setTimeout(runPolish, 60), { passive: true });

  const mo = new MutationObserver(() => runPolish());
  if (document.body) {
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  }
})();
