/* === GENZ FOREX: REALISTIC TERMINAL TEXT SCRAMBLE === */
(() => {
  "use strict";

  const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+-:%";
  const ACTIVE_TIMERS = new WeakMap();

  function isProtectedElement(el) {
    if (!el || !el.nodeType || el.nodeType !== 1) return true;
    if (el.closest("#liquidDock")) return true;
    if (
      el.matches(
        "[data-q-price], [data-q-change], [data-q-spread], .price, .quote-price, .gf-stat-val, input, textarea, select, pre, code"
      )
    ) {
      return true;
    }
    if (el.querySelector("[data-q-price], [data-q-change], .price, .quote-price")) {
      return true;
    }
    const rect = el.getBoundingClientRect();
    return rect.width === 0 || rect.height === 0;
  }

  function scrambleElement(el, durationMs = 520) {
    if (isProtectedElement(el)) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const rawText = (el.textContent || "").trim();
    if (!rawText || rawText.length > 56 || rawText.includes("\n")) return;

    const prevTimer = ACTIVE_TIMERS.get(el);
    if (prevTimer) {
      cancelAnimationFrame(prevTimer);
      ACTIVE_TIMERS.delete(el);
    }

    const originalText = el.textContent;
    const length = originalText.length;
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const revealedCount = Math.floor(progress * length);

      let output = "";
      for (let i = 0; i < length; i++) {
        const ch = originalText[i];
        if (ch === " " || ch === "\t") {
          output += ch;
        } else if (i < revealedCount || progress >= 1) {
          output += ch;
        } else {
          const randIdx = Math.floor(Math.random() * CHARS.length);
          output += CHARS[randIdx];
        }
      }

      el.textContent = output;

      if (progress < 1) {
        const raf = requestAnimationFrame(step);
        ACTIVE_TIMERS.set(el, raf);
      } else {
        el.textContent = originalText;
        ACTIVE_TIMERS.delete(el);
      }
    }

    const raf = requestAnimationFrame(step);
    ACTIVE_TIMERS.set(el, raf);
  }

  function runScramblePass(root = document) {
    if (!root || !root.querySelectorAll) return;
    const selectors = [
      ".ui-card-title",
      ".gfxc-ai-title",
      ".ui-badge",
      "section[id^='view-']:not([hidden]) h1",
      "section[id^='view-']:not([hidden]) h2"
    ].join(", ");

    const candidates = Array.from(root.querySelectorAll(selectors))
      .filter((el) => !isProtectedElement(el))
      .slice(0, 12);

    candidates.forEach((el, idx) => {
      setTimeout(() => scrambleElement(el, 460 + (idx % 4) * 55), idx * 35);
    });
  }

  window.GenZScramble = {
    element: scrambleElement,
    refresh: () => runScramblePass(document)
  };

  function boot() {
    setTimeout(() => runScramblePass(document), 220);

    document.addEventListener("click", (e) => {
      if (e.target.closest("#liquidDock, [data-nav], .nav-item, .tab-btn, [data-ui-tab-trigger]")) {
        setTimeout(() => runScramblePass(document), 180);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
