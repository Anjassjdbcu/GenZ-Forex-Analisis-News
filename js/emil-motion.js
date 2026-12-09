/* === GENZ FOREX EMIL SKILLS: INTERRUPTIBLE VIEW & MODAL CHOREOGRAPHY (v=87) === */
(() => {
  "use strict";

  const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
  const activeAnimations = new WeakMap();

  function prefersReducedMotion() {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  /* Jalankan animasi Web Animations API yang langsung membatalkan animasi lama jika diinterupsi */
  function runInterruptibleAnim(el, keyframes, duration) {
    if (!el || typeof el.animate !== "function" || prefersReducedMotion()) return;

    const prev = activeAnimations.get(el);
    if (prev) {
      try {
        prev.cancel();
      } catch (_) {}
    }

    try {
      const anim = el.animate(keyframes, {
        duration,
        easing: EASE_OUT,
        fill: "none"
      });
      activeAnimations.set(el, anim);
    } catch (_) {}
  }

  /* 1. Koreografi Halus saat Berpindah Tab di #liquidDock atau Sub-Tab */
  function bindTabChoreography() {
    document.addEventListener(
      "click",
      (e) => {
        const trigger =
          e.target && e.target.closest
            ? e.target.closest("#liquidDock a, #liquidDock button, [role='tab'], .tab-btn, .nav-item")
            : null;
        if (!trigger) return;

        requestAnimationFrame(() => {
          const panels = document.querySelectorAll(
            "main > section, main > div, .tab-content, .page-section, [role='tabpanel']"
          );
          panels.forEach((panel) => {
            if (panel.id === "liquidDock" || panel.contains(trigger)) return;
            if (panel.offsetParent === null) return;
            if (panel.offsetHeight < 120) return;

            runInterruptibleAnim(
              panel,
              [
                { opacity: 0.9, transform: "translateY(5px)" },
                { opacity: 1, transform: "translateY(0px)" }
              ],
              185
            );
          });
        });
      },
      { passive: true }
    );
  }

  /* 2. Koreografi Kemunculan Modal / Dialog dengan Skala Organik */
  function bindModalChoreography() {
    if (!document.body) return;

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        const target = m.target;
        if (!(target instanceof HTMLElement)) continue;
        if (target.id === "liquidDock" || target.id === "gfToastContainer") continue;

        const isModalLike =
          target.getAttribute("role") === "dialog" ||
          /modal|dialog|drawer|sheet/i.test(`${target.id} ${target.className}`);

        if (!isModalLike) continue;
        if (target.offsetParent === null) continue;

        const innerCard = target.firstElementChild instanceof HTMLElement ? target.firstElementChild : target;
        runInterruptibleAnim(
          innerCard,
          [
            { opacity: 0.85, transform: "translateY(8px) scale(0.975)" },
            { opacity: 1, transform: "translateY(0px) scale(1)" }
          ],
          205
        );
      }
    });

    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ["style", "class", "hidden", "aria-hidden"],
      subtree: true
    });
  }

  function boot() {
    bindTabChoreography();
    bindModalChoreography();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
