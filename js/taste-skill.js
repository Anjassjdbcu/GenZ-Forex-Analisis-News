/* === GENZ FOREX TASTE SKILL: RUNTIME TYPOGRAPHY & SURFACE CURATION (v=86) === */
(() => {
  "use strict";

  const NUMERIC_RE = /^[+-]?\$?\d{1,3}(?:[.,]\d{3})*(?:[.,]\d+)?%?$/;

  function applyTabularPrecision() {
    const nodes = document.querySelectorAll("span, div, td, strong, b");
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      if (el.children.length > 0 || el.classList.contains("gf-ts-tabular")) continue;
      const text = (el.textContent || "").trim();
      if (text.length >= 2 && text.length <= 18 && NUMERIC_RE.test(text)) {
        el.classList.add("gf-ts-tabular");
      }
    }
  }

  function refineCardSurfaces() {
    const cards = document.querySelectorAll("section, article, .card, .panel, [class*='card']");
    cards.forEach((card) => {
      if (card.id === "liquidDock" || card.closest("#liquidDock")) return;
      const st = window.getComputedStyle(card);
      const borderWidth = parseFloat(st.borderTopWidth || "0");
      const radius = parseFloat(st.borderTopLeftRadius || "0");
      if (borderWidth > 0 && radius >= 10 && card.offsetHeight >= 72) {
        card.classList.add("gf-ts-card");
      }
    });
  }

  function cleanTypographyArtifacts() {
    const paragraphs = document.querySelectorAll("p");
    paragraphs.forEach((p) => {
      if (p.children.length > 0) return;
      const raw = p.textContent || "";
      if (!raw || raw.length < 30) return;
      const cleaned = raw
        .replace(/<think>[\s\S]*?<\/think>/gi, "")
        .replace(/[#*`]+/g, "")
        .replace(/\s{2,}/g, " ")
        .trim();
      if (cleaned && cleaned !== raw) {
        p.textContent = cleaned;
      }
    });
  }

  function runTasteAudit() {
    applyTabularPrecision();
    refineCardSurfaces();
    cleanTypographyArtifacts();
  }

  function boot() {
    runTasteAudit();
    setTimeout(runTasteAudit, 1100);
    setTimeout(runTasteAudit, 3000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
