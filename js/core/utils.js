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

  function prefersReducedMotion() {
    return (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function normalizeTheme(raw) {
    const val = String(raw || "").toLowerCase();
    if (val.includes("sunset")) return "sunset";
    if (val.includes("cyber")) return "cyberpunk";
    return "dark";
  }

  function getActiveTheme() {
    return normalizeTheme(
      document.documentElement.getAttribute("data-theme") ||
      document.body?.getAttribute("data-theme") ||
      "dark"
    );
  }

  global.GenzUtils = Object.assign(global.GenzUtils || {}, {
    escapeHtml: escapeHtml,
    fetchWithTimeout: fetchWithTimeout,
    prefersReducedMotion: prefersReducedMotion,
    normalizeTheme: normalizeTheme,
    getActiveTheme: getActiveTheme,
  });
  global.escapeHtml = escapeHtml;
  global.escHtml = escapeHtml;
  global.fetchWithTimeout = fetchWithTimeout;
  global.prefersReducedMotion = prefersReducedMotion;
  global.normalizeTheme = normalizeTheme;
  global.getActiveTheme = getActiveTheme;
})(typeof window !== "undefined" ? window : globalThis);
