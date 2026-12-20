/* === UTILITAS BERSAMA GENZ FOREX (SINGLE SOURCE OF TRUTH) === */
(function (global) {
  "use strict";

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  global.GenzUtils = Object.assign(global.GenzUtils || {}, {
    escapeHtml: escapeHtml,
  });
  global.escapeHtml = escapeHtml;
  global.escHtml = escapeHtml;
})(typeof window !== "undefined" ? window : globalThis);
