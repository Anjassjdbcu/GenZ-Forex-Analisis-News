/* === GENZ FOREX: MOBILE TABLE & SAFE-AREA RUNTIME === */
(() => {
  "use strict";

  function wrapWideTables() {
    document.querySelectorAll("table").forEach((tbl) => {
      if (!tbl.parentElement?.classList.contains("ux-mobile-scroll")) {
        const wrap = document.createElement("div");
        wrap.className = "ux-mobile-scroll";
        tbl.parentNode.insertBefore(wrap, tbl);
        wrap.appendChild(tbl);
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", wrapWideTables);
  } else {
    wrapWideTables();
  }

  const mo = new MutationObserver(() => wrapWideTables());
  if (document.body) {
    mo.observe(document.body, { childList: true, subtree: true });
  }
})();
