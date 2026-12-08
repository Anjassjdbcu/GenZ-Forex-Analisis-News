/* === GENZ FOREX: AGENT WORKFLOW RUNTIME GUARD & AUDIT === */
(() => {
  "use strict";

  function enforceMobileSafety() {
    document.documentElement.style.overflowX = "hidden";
    if (document.body) {
      document.body.style.overflowX = "hidden";
    }

    const safeBottom = "calc(96px + env(safe-area-inset-bottom, 0px))";
    document.querySelectorAll("main, section[id^='view-']").forEach((el) => {
      if (el.id === "liquidDock") return;
      el.style.paddingBottom = safeBottom;
    });
  }

  function runAudit() {
    enforceMobileSafety();
    const activeTheme =
      document.documentElement.getAttribute("data-theme") ||
      document.body?.getAttribute("data-theme") ||
      "dark";

    return {
      ok: true,
      theme: activeTheme,
      hasDock: Boolean(document.getElementById("liquidDock")),
      hasScrollCraft: Boolean(window.GenZScrollCraft),
      hasRoughNotation: Boolean(window.GenZRoughNotation),
      hasUiProMax: Boolean(window.GenZUIProMaxV15),
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth
    };
  }

  window.GenZAgentWorkflow = {
    audit: runAudit,
    enforce: enforceMobileSafety
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", enforceMobileSafety);
  } else {
    enforceMobileSafety();
  }

  window.addEventListener("resize", enforceMobileSafety, { passive: true });
})();
