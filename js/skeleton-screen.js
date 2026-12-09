/* === GENZ FOREX: SKELETON SCREEN & ZERO-CLS PLACEHOLDER MANAGER === */
(() => {
  "use strict";

  const TARGET_SELECTORS = [
    "#calendarList",
    "#calendarContainer",
    "#calendar-list",
    "#newsList",
    "#newsContainer",
    "#news-list",
    "[data-calendar-list]",
    "[data-news-list]",
    "[data-ai-output]"
  ];

  function isProtectedContainer(el) {
    if (!el || el.nodeType !== 1) return true;
    if (el.closest("#liquidDock")) return true;
    const text = (el.textContent || "").toLowerCase();
    if (text.includes("coming soon") || text.includes("segera dibangun")) return true;
    return false;
  }

  function buildMarketCardSkeleton() {
    return [
      '<article class="gf-skeleton-card" aria-hidden="true">',
      '  <div class="gf-skeleton-header">',
      '    <span class="gf-skeleton gf-skeleton-meta"></span>',
      '    <span class="gf-skeleton gf-skeleton-badge"></span>',
      "  </div>",
      '  <div class="gf-skeleton gf-skeleton-title"></div>',
      '  <div class="gf-skeleton-metrics">',
      '    <span class="gf-skeleton gf-skeleton-metric-box"></span>',
      '    <span class="gf-skeleton gf-skeleton-metric-box"></span>',
      '    <span class="gf-skeleton gf-skeleton-metric-box"></span>',
      "  </div>",
      "</article>"
    ].join("");
  }

  function buildAnalysisSkeleton() {
    return [
      '<div class="gf-skeleton-card" aria-hidden="true">',
      '  <div class="gf-skeleton-header">',
      '    <span class="gf-skeleton gf-skeleton-title"></span>',
      '    <span class="gf-skeleton gf-skeleton-badge"></span>',
      "  </div>",
      '  <div class="gf-skeleton gf-skeleton-line"></div>',
      '  <div class="gf-skeleton gf-skeleton-line"></div>',
      '  <div class="gf-skeleton gf-skeleton-line short"></div>',
      "</div>"
    ].join("");
  }

  function resolveElement(target) {
    if (!target) return null;
    return typeof target === "string" ? document.querySelector(target) : target;
  }

  function renderCards(target, count = 3) {
    const el = resolveElement(target);
    if (!el || isProtectedContainer(el)) return null;

    const total = Math.max(1, Math.min(6, Number(count) || 3));
    const cards = Array.from({ length: total }, buildMarketCardSkeleton).join("");
    el.setAttribute("aria-busy", "true");
    el.dataset.gfSkeletonActive = "1";
    el.innerHTML = `<div class="gf-skeleton-wrap" data-gf-skeleton="1">${cards}</div>`;
    return el;
  }

  function renderAnalysis(target) {
    const el = resolveElement(target);
    if (!el || isProtectedContainer(el)) return null;

    el.setAttribute("aria-busy", "true");
    el.dataset.gfSkeletonActive = "1";
    el.innerHTML = `<div class="gf-skeleton-wrap" data-gf-skeleton="1">${buildAnalysisSkeleton()}</div>`;
    return el;
  }

  function clear(target) {
    const el = resolveElement(target);
    if (!el) return;
    el.querySelectorAll("[data-gf-skeleton]").forEach((node) => node.remove());
    el.removeAttribute("aria-busy");
    delete el.dataset.gfSkeletonActive;
  }

  async function wrap(target, asyncTask, options = {}) {
    const mode = options.mode || "cards";
    const count = options.count || 3;
    if (mode === "analysis") {
      renderAnalysis(target);
    } else {
      renderCards(target, count);
    }

    try {
      return await asyncTask();
    } finally {
      clear(target);
    }
  }

  function isAwaitingInitialData(el) {
    if (!el || isProtectedContainer(el)) return false;
    if (el.dataset.gfSkeletonActive === "1") return false;
    const raw = (el.textContent || "").trim();
    if (!raw) return true;
    return /^(memuat|loading|mengambil data)[.\s…]*$/i.test(raw);
  }

  function hydratePendingContainers() {
    const seen = new Set();
    for (const selector of TARGET_SELECTORS) {
      document.querySelectorAll(selector).forEach((el) => {
        if (seen.has(el) || !isAwaitingInitialData(el)) return;
        seen.add(el);

        const isAi = el.matches("[data-ai-output]");
        if (isAi) {
          renderAnalysis(el);
        } else {
          renderCards(el, 3);
        }

        const observer = new MutationObserver(() => {
          const hasRealContent = Array.from(el.children).some(
            (child) => !child.hasAttribute("data-gf-skeleton")
          );
          if (hasRealContent) {
            el.querySelectorAll("[data-gf-skeleton]").forEach((n) => n.remove());
            el.removeAttribute("aria-busy");
            delete el.dataset.gfSkeletonActive;
            observer.disconnect();
          }
        });

        observer.observe(el, { childList: true });

        setTimeout(() => {
          observer.disconnect();
          if (el.dataset.gfSkeletonActive === "1") {
            clear(el);
          }
        }, 4500);
      });
    }
  }

  window.GenZSkeleton = {
    renderCards,
    renderAnalysis,
    clear,
    wrap
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", hydratePendingContainers);
  } else {
    hydratePendingContainers();
  }
})();
