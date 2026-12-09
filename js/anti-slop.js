/* === GENZ FOREX ANTI-SLOP SANITIZER & REFINER (v=96) === */
(() => {
  "use strict";

  const FILLER_PATTERNS = [
    /^berikut adalah\s+/i,
    /^penting untuk dicatat[:,]?\s*/i,
    /^dalam lanskap pasar yang terus berkembang[:,]?\s*/i,
    /\s*kesimpulannya[:,]?\s*/gi
  ];

  function sanitizeSlopString(raw) {
    let out = String(raw || "");
    out = out.replace(/<think>[\s\S]*?<\/think>/gi, "");
    out = out.replace(/\[\s*coming soon\s*[•·-]\s*segera dibangun\s*\]/gi, "Segera Hadir");
    out = out.replace(/^\[\s*|\s*\]$/g, "");
    out = out.replace(/\s+[—–]\s+/g, ", ");
    out = out.replace(/[#*`]+/g, "");
    for (const re of FILLER_PATTERNS) {
      out = out.replace(re, "");
    }
    return out.replace(/\s{2,}/g, " ").trim();
  }

  function neutralizeSlopElements() {
    if (!document.body) return;

    const allEls = document.querySelectorAll("div, span, p, h1, h2, h3, h4, section");
    for (let i = 0; i < allEls.length; i++) {
      const el = allEls[i];
      if (el.id === "liquidDock" || el.closest("#liquidDock")) continue;
      if (el.closest(".gf-welcome-card")) continue;

      const styleAttr = (el.getAttribute("style") || "").toLowerCase();
      const clsAttr = (el.className && typeof el.className === "string" ? el.className : "").toLowerCase();

      if (styleAttr.includes("rotate") || styleAttr.includes("skew") || clsAttr.includes("skew") || clsAttr.includes("tilt")) {
        el.style.transform = "none";
        el.classList.add("gf-antislop-straight");
      }

      if (styleAttr.includes("dashed") || styleAttr.includes("border-dashed") || clsAttr.includes("dashed")) {
        el.classList.add("gf-antislop-box");
      }
    }

    const leafCandidates = document.querySelectorAll("p, span, div, h2, h3, h4");
    for (let i = 0; i < leafCandidates.length; i++) {
      const node = leafCandidates[i];
      if (node.id === "liquidDock" || node.closest("#liquidDock")) continue;
      if (node.closest(".gf-welcome-card")) continue;
      if (node.children.length > 0) continue;

      const txt = (node.textContent || "").trim();
      if (!txt || txt.length > 600) continue;

      if (/sinyal cepat|kalkulator lot/i.test(txt)) {
        node.style.transform = "none";
        node.classList.add("gf-antislop-straight");
      }

      if (/coming soon|segera dibangun|berikut adalah|penting untuk dicatat|\[.*\]/i.test(txt)) {
        const cleaned = sanitizeSlopString(txt);
        if (cleaned && cleaned !== txt) {
          node.textContent = cleaned;
          node.classList.add("gf-antislop-text");
        }
        if (/coming soon|segera hadir/i.test(cleaned) && txt.length <= 28) {
          node.style.transform = "none";
          node.classList.add("gf-antislop-clean-badge");
        }
      }
    }
  }

  function boot() {
    neutralizeSlopElements();
    setInterval(neutralizeSlopElements, 800);

    if (document.body) {
      const obs = new MutationObserver(() => {
        neutralizeSlopElements();
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
