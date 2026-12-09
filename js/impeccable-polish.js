/* === GENZ FOREX IMPECCABLE RUNTIME AUDIT & POLISH (v=88) === */
(() => {
  "use strict";

  const NUMERIC_RE = /^[+-]?\$?\d{1,3}(?:[.,]\d{3})*(?:[.,]\d+)?%?$/;

  function wrapWideTables() {
    document.querySelectorAll("table").forEach((table) => {
      if (table.closest(".gf-imp-table-wrap")) return;
      const parent = table.parentElement;
      if (!parent) return;
      const wrapper = document.createElement("div");
      wrapper.className = "gf-imp-table-wrap";
      parent.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    });
  }

  function polishTypographyAndNumbers() {
    document.querySelectorAll("p").forEach((p) => {
      if (p.children.length === 0 && (p.textContent || "").trim().length >= 35) {
        p.classList.add("gf-imp-readable");
      }
    });

    const nodes = document.querySelectorAll("span, div, td, strong, b");
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (el.children.length > 0 || el.classList.contains("gf-imp-tabular")) continue;
      const txt = (el.textContent || "").trim();
      if (txt.length >= 2 && txt.length <= 18 && NUMERIC_RE.test(txt)) {
        el.classList.add("gf-imp-tabular");
      }
    }
  }

  function polishCardBorders() {
    document.querySelectorAll("section, article, .card, .panel, [class*='card']").forEach((el) => {
      if (el.id === "liquidDock" || el.closest("#liquidDock")) return;
      const st = window.getComputedStyle(el);
      if (parseFloat(st.borderTopWidth || "0") > 0 && el.offsetHeight >= 72) {
        el.classList.add("gf-imp-card-rhythm");
      }
    });
  }

  function runImpeccablePass() {
    wrapWideTables();
    polishTypographyAndNumbers();
    polishCardBorders();
  }

  function boot() {
    runImpeccablePass();
    setTimeout(runImpeccablePass, 1200);
    setTimeout(runImpeccablePass, 3000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
