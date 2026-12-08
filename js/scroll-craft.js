/* === GENZ FOREX: SCROLL CRAFT (PROGRESS BAR + INTERSECTION REVEAL) === */
(() => {
  "use strict";

  let rafId = null;
  let observer = null;

  function ensureProgressBar() {
    let bar = document.getElementById("gf-scroll-progress");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "gf-scroll-progress";
      bar.setAttribute("aria-hidden", "true");
      document.body.prepend(bar);
    }
    return bar;
  }

  function updateScrollProgress() {
    rafId = null;
    const bar = ensureProgressBar();
    const doc = document.documentElement;
    const scrollTop = window.scrollY || doc.scrollTop || 0;
    const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    const ratio = Math.min(1, Math.max(0, scrollTop / maxScroll));
    bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
  }

  function scheduleProgress() {
    if (rafId !== null) return;
    rafId = window.requestAnimationFrame(updateScrollProgress);
  }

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
    refresh: () => {
      setupReveals();
      scheduleProgress();
    }
  };

  function boot() {
    ensureProgressBar();
    setupReveals();
    updateScrollProgress();

    window.addEventListener("scroll", scheduleProgress, { passive: true });
    window.addEventListener("resize", scheduleProgress, { passive: true });

    document.addEventListener("click", (e) => {
      if (e.target.closest("#liquidDock, [data-nav], .nav-item, .tab-btn, [data-ui-tab-trigger]")) {
        setTimeout(() => {
          setupReveals();
          scheduleProgress();
        }, 160);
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
