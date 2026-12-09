/* === GENZ FOREX HALLMARK: RUNTIME GUARD & BRAND SIGNATURE (v=82) === */
(() => {
  "use strict";

  const THEME_STATUS_COLORS = {
    dark: "#070b14",
    sunset: "#140c18",
    cyberpunk: "#080712"
  };

  const SLOP_OPENER_RE =
    /^(?:berikut adalah|penting untuk dicatat|dalam lanskap pasar yang terus berkembang|secara keseluruhan|kesimpulannya)[,:\s-]+/i;

  function syncThemeStatusBar() {
    const activeTheme = (
      document.documentElement.getAttribute("data-theme") ||
      document.body?.getAttribute("data-theme") ||
      localStorage.getItem("theme") ||
      "dark"
    ).toLowerCase();

    const color = THEME_STATUS_COLORS[activeTheme] || THEME_STATUS_COLORS.dark;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "theme-color");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", color);

    const sealThemeEl = document.querySelector("[data-gf-hallmark-theme]");
    if (sealThemeEl) {
      sealThemeEl.textContent = activeTheme.toUpperCase();
    }
  }

  function enforceTabularNumbers() {
    const pricePattern = /^(?:[+-]?\d{1,3}(?:[.,]\d{3})*(?:[.,]\d+)?%?|\$\d+(?:[.,]\d+)?)$/;
    const candidates = document.querySelectorAll("span, div, td, strong, b");
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      if (el.children.length > 0 || el.classList.contains("gf-tabular-num")) continue;
      const txt = (el.textContent || "").trim();
      if (txt.length >= 2 && txt.length <= 18 && pricePattern.test(txt)) {
        el.classList.add("gf-tabular-num");
      }
    }
  }

  function sanitizeDynamicSlop() {
    const boxes = document.querySelectorAll(
      "[data-ai-output], .ai-analysis-text, .news-summary-text, .nemotron-summary"
    );
    boxes.forEach((box) => {
      if (box.children.length > 0) return;
      const raw = box.textContent || "";
      if (!raw) return;
      const cleaned = raw
        .replace(/<think>[\s\S]*?<\/think>/gi, "")
        .replace(/[#*`]+/g, "")
        .replace(SLOP_OPENER_RE, "")
        .replace(/\s{2,}/g, " ")
        .trim();
      if (cleaned && cleaned !== raw) {
        box.textContent = cleaned;
      }
    });
  }

  function mountHallmarkSeal() {
    if (document.querySelector(".gf-hallmark-seal")) return;
    const dock = document.getElementById("liquidDock");
    if (!dock || !dock.parentElement) return;

    const activeTheme = (
      document.documentElement.getAttribute("data-theme") || "dark"
    ).toUpperCase();

    const seal = document.createElement("div");
    seal.className = "gf-hallmark-seal";
    seal.setAttribute("role", "contentinfo");
    seal.innerHTML = [
      '<div class="gf-hallmark-seal__left">',
      '  <span class="gf-hallmark-seal__dot" aria-hidden="true"></span>',
      "  <span>GENZ FOREX HALLMARK • REAL-TIME TERMINAL</span>",
      "</div>",
      `<span class="gf-hallmark-seal__meta">22 FEEDS • <span data-gf-hallmark-theme>${activeTheme}</span></span>`
    ].join("");

    dock.insertAdjacentElement("beforebegin", seal);
  }

  function applyHallmarkPass() {
    syncThemeStatusBar();
    enforceTabularNumbers();
    sanitizeDynamicSlop();
    mountHallmarkSeal();
  }

  function boot() {
    applyHallmarkPass();

    const themeObserver = new MutationObserver(() => {
      syncThemeStatusBar();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"]
    });

    setTimeout(applyHallmarkPass, 1200);
    setTimeout(applyHallmarkPass, 3200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
