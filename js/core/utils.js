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

  function getTopHeaderBottom(options) {
    const opts = options || {};
    if (opts.respectNoTopHeader) {
      const _hdr = document.querySelector('.app-header, [data-gz-full-topbar="1"]');
      if (document.body.classList.contains("gz-no-top-header") || !_hdr || _hdr.offsetParent === null || getComputedStyle(_hdr).display === "none") return 0;
    }
    const excludeId = opts.excludeId || "";
    const candidates = Array.from(document.querySelectorAll("header, nav, div"));
    const matches = candidates.filter((el) => {
      if (excludeId && el.id === excludeId) return false;
      const rect = el.getBoundingClientRect();
      if (rect.top > 10 || rect.height < 36 || rect.height > 85) return false;
      const txt = el.textContent || "";
      return /genz\s*forex/i.test(txt) && (/aurora/i.test(txt) || /gelap/i.test(txt));
    });
    if (matches.length) {
      matches.sort((a, b) => a.getBoundingClientRect().height - b.getBoundingClientRect().height);
      return Math.max(0, Math.round(matches[0].getBoundingClientRect().bottom));
    }
    return 50;
  }

  global.GenzUtils = Object.assign(global.GenzUtils || {}, {
    escapeHtml: escapeHtml,
    fetchWithTimeout: fetchWithTimeout,
    prefersReducedMotion: prefersReducedMotion,
    normalizeTheme: normalizeTheme,
    getActiveTheme: getActiveTheme,
    getTopHeaderBottom: getTopHeaderBottom,
  });
  global.escapeHtml = escapeHtml;
  global.escHtml = escapeHtml;
  global.fetchWithTimeout = fetchWithTimeout;
  global.prefersReducedMotion = prefersReducedMotion;
  global.normalizeTheme = normalizeTheme;
  global.getActiveTheme = getActiveTheme;
})(typeof window !== "undefined" ? window : globalThis);
