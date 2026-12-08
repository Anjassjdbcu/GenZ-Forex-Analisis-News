/* === GENZ FOREX: SCROLL CRAFT (INTERSECTION REVEAL) === */
(() => {
  "use strict";

  let observer = null;

  function setupReveals() {
    const reduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const items = Array.from(
      document.querySelectorAll(".ui-card, .gfxc-card, article.news-item, .calendar-row")
    ).filter((el) => !el.closest("#liquidDock"));

    if (reduced || typeof IntersectionObserver !== "function") {
      items.forEach((el) => {
        el.classList.remove("gf-scroll-reveal");
        el.classList.add("is-visible");
      });
      return;
    }

    if (!observer) {
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            }
          });
        },
        { rootMargin: "0px 0px -24px 0px", threshold: 0.04 }
      );
    }

    items.forEach((el) => {
      if (el.dataset.scrollCraftBound === "1") return;
      el.dataset.scrollCraftBound = "1";
      el.classList.add("gf-scroll-reveal");

      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.95) {
        el.classList.add("is-visible");
      } else {
        observer.observe(el);
      }
    });
  }

  window.GenZScrollCraft = {
    refresh: setupReveals
  };

  function boot() {
    setupReveals();

    document.addEventListener("click", (e) => {
      if (e.target.closest("#liquidDock, [data-nav], .nav-item, .tab-btn, [data-ui-tab-trigger]")) {
        setTimeout(setupReveals, 160);
      }
    });

    const mo = new MutationObserver(() => setupReveals());
    if (document.body) {
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
