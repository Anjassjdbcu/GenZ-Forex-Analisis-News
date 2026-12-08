/* === GENZ FOREX: UI/UX PRO MAX RUNTIME POLISH === */
(() => {
  "use strict";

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

  function runPolish() {
    applySafeDockSpacing();
    polishTypographyAndTables();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", runPolish);
  } else {
    runPolish();
  }

  window.addEventListener("resize", applySafeDockSpacing, { passive: true });
  document.addEventListener("click", () => setTimeout(runPolish, 60), { passive: true });

  const mo = new MutationObserver(() => runPolish());
  if (document.body) {
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  }
})();
