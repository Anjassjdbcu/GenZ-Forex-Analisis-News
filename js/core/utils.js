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

  async function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  global.GenzUtils = Object.assign(global.GenzUtils || {}, {
    escapeHtml: escapeHtml,
    fetchWithTimeout: fetchWithTimeout,
  });
  global.escapeHtml = escapeHtml;
  global.escHtml = escapeHtml;
  global.fetchWithTimeout = fetchWithTimeout;
})(typeof window !== "undefined" ? window : globalThis);
