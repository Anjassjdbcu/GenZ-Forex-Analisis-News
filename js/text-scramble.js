/* === GENZ FOREX: PACED TERMINAL TEXT SCRAMBLE === */
(() => {
  "use strict";

  const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+-:%";
  const ACTIVE_TIMERS = new WeakMap();
  const TICK_MS = 55;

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

  function scrambleElement(el, durationMs = 1150) {
    if (isProtectedElement(el)) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const rawText = (el.textContent || "").trim();
    if (!rawText || rawText.length > 56 || rawText.includes("\n")) return;

    const prevTimer = ACTIVE_TIMERS.get(el);
    if (prevTimer) {
      clearTimeout(prevTimer);
      ACTIVE_TIMERS.delete(el);
    }

    const originalText = el.textContent;
    const length = originalText.length;
    const startTime = performance.now();

    function step() {
      const now = performance.now();
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 1.45);
      const revealedCount = Math.floor(eased * length);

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
        const timerId = setTimeout(step, TICK_MS);
        ACTIVE_TIMERS.set(el, timerId);
      } else {
        el.textContent = originalText;
        ACTIVE_TIMERS.delete(el);
      }
    }

    const timerId = setTimeout(step, TICK_MS);
    ACTIVE_TIMERS.set(el, timerId);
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
      .slice(0, 10);

    candidates.forEach((el, idx) => {
      setTimeout(() => scrambleElement(el, 1080 + (idx % 4) * 110), idx * 90);
    });
  }

  window.GenZScramble = {
    element: scrambleElement,
    refresh: () => runScramblePass(document)
  };

  function boot() {
    setTimeout(() => runScramblePass(document), 260);

    document.addEventListener("click", (e) => {
      if (e.target.closest("#liquidDock, [data-nav], .nav-item, .tab-btn, [data-ui-tab-trigger]")) {
        setTimeout(() => runScramblePass(document), 200);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
