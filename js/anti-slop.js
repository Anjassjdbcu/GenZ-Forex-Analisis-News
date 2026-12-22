(function () {
  "use strict";

  const SKIP_SELECTOR =
    "#liquidDock, .gf-welcome-card, .tradingview-widget-container, iframe, input, textarea, select, code, pre, script, style, noscript, [contenteditable='true']";

  const OPENER_PATTERNS = [
    /^(?:berikut(?:\s+ini)?\s+(?:adalah|merupakan)\s+(?:ringkasan|analisis|ulasan|poin(?:-poin)?|gambaran|penjelasan)[^.:\n]*[:.\n]\s*)/i,
    /^(?:dalam\s+(?:lanskap|dinamika|kondisi)\s+pasar\s+(?:yang\s+terus\s+berkembang|saat\s+ini|global)[^,.\n]*[,.\n]\s*)/i,
    /^(?:penting\s+untuk\s+(?:dicatat|diingat|diketahui)\s+bahwa\s+)/i,
    /^(?:perlu\s+(?:dicatat|diingat|digarisbawahi)\s+bahwa\s+)/i,
    /^(?:secara\s+(?:keseluruhan|umum|singkat)[,\s]+)/i,
    /^(?:berikut\s+adalah|penting\s+untuk\s+dicatat|dalam\s+lanskap\s+pasar|secara\s+keseluruhan|kesimpulannya)[,:\-\s]+/i,
    /^(?:sure|certainly|of\s+course|absolutely)[,!.:]\s*(?:here(?:\s+is|\s+are|'s)\b[^.:\n]*[:.\n]\s*)?/i,
    /^(?:here(?:\s+is|\s+are|'s)\s+(?:a|an|the)?\s*(?:quick\s+|brief\s+)?(?:summary|analysis|breakdown|overview)[^.:\n]*[:.\n]\s*)/i,
    /^(?:in\s+today'?s\s+(?:ever-evolving|fast-paced|dynamic|volatile)\s+[^,.\n]*[,.\n]\s*)/i,
    /^(?:it(?:\s+is|'s)\s+(?:important|worth|crucial)\s+to\s+note\s+that\s+)/i,
    /^(?:as\s+an\s+ai(?:\s+language\s+model)?[^,.\n]*[,.\n]\s*)/i
  ];

  const CLOSER_PATTERNS = [
    /(?:\s*(?:kesimpulannya|pada\s+akhirnya|sebagai\s+penutup|dengan\s+demikian|semoga\s+(?:analisis|informasi)\s+ini\s+bermanfaat)(?:[,\s:][^.!?]*)?[.!?]?\s*)$/i,
    /(?:\s*(?:in\s+conclusion|to\s+sum\s+up|to\s+summarize|in\s+summary|i\s+hope\s+this\s+(?:helps|analysis\s+helps|is\s+helpful)|let\s+me\s+know\s+if\s+you|feel\s+free\s+to\s+ask)(?:[,\s:][^.!?]*)?[.!?]?\s*)$/i
  ];

  const TRIGGER_RX =
    /coming soon|segera dibangun|berikut(?:\s+ini)?\s+(?:adalah|merupakan)|penting\s+untuk\s+(?:dicatat|diingat)|perlu\s+(?:dicatat|diingat)|dalam\s+lanskap|secara\s+keseluruhan|kesimpulannya|it(?:'s|\s+is)\s+important\s+to\s+note|in\s+conclusion|i\s+hope\s+this|as\s+an\s+ai|here(?:\s+is|\s+are|'s)\s+(?:a|an|the)?\s*(?:summary|analysis|overview)|<think>|\*\*|__|`|^#{1,6}\s+|\s+(?:[\u2013\u2014]|--)\s+/im;

  function sanitizeSlopString(raw) {
    let out = String(raw || "");
    out = out.replace(/<think>[\s\S]*?<\/think>/gi, " ");
    out = out.replace(/^[\s\S]*?<\/think>/gi, " ");
    out = out.replace(/\[\s*coming soon\s*[·.\-–—]\s*segera dibangun\s*\]/gi, "Segera Hadir");
    out = out.replace(/^\[\s*\]$/g, "");
    out = out.replace(/```[a-z0-9_-]*\n?|```/gi, "");
    out = out.replace(/^#{1,6}\s+/gm, "");
    out = out.replace(/\*\*([^*\n]+)\*\*/g, "$1");
    out = out.replace(/__([^_\n]+)__/g, "$1");
    out = out.replace(/`([^`\n]+)`/g, "$1");
    out = out.replace(/\s+(?:[\u2013\u2014]|--)\s+/g, " ").trim();

    for (let pass = 0; pass < 2; pass++) {
      for (const re of OPENER_PATTERNS) {
        out = out.replace(re, "").trimStart();
      }
      for (const re of CLOSER_PATTERNS) {
        const candidate = out.replace(re, "").trimEnd();
        if (candidate) out = candidate;
      }
    }

    return out.replace(/[ \t]{2,}/g, " ").trim();
  }

  let obs = null;
  let scanTimer = null;

  function shouldSkip(el) {
    return !el || typeof el.closest !== "function" || !!el.closest(SKIP_SELECTOR);
  }

  function neutralizeSlopElements() {
    if (!document.body) return;
    if (obs) obs.disconnect();

    try {
      const allEls = document.querySelectorAll("div, span, p, h1, h2, h3, h4, section");
      for (let i = 0; i < allEls.length; i++) {
        const el = allEls[i];
        if (shouldSkip(el)) continue;

        const styleAttr = (el.getAttribute("style") || "").toLowerCase();
        const clsAttr = (el.className && typeof el.className === "string" ? el.className : "").toLowerCase();

        if (
          styleAttr.includes("rotate") ||
          styleAttr.includes("skew") ||
          clsAttr.includes("skew") ||
          clsAttr.includes("tilt")
        ) {
          if (el.style.transform !== "none") el.style.transform = "none";
          if (!el.classList.contains("gf-antislop-straight")) {
            el.classList.add("gf-antislop-straight");
          }
        }

        if (
          styleAttr.includes("dashed") ||
          styleAttr.includes("border-dashed") ||
          clsAttr.includes("dashed")
        ) {
          if (!el.classList.contains("gf-antislop-box")) {
            el.classList.add("gf-antislop-box");
          }
        }
      }

      const leafCandidates = document.querySelectorAll("p, span, div, h2, h3, h4");
      for (let i = 0; i < leafCandidates.length; i++) {
        const node = leafCandidates[i];
        if (shouldSkip(node)) continue;
        if (node.children.length > 0) continue;

        const txt = (node.textContent || "").trim();
        if (!txt || txt.length > 600) continue;

        if (/sinyal cepat|kalkulator lot/i.test(txt)) {
          if (node.style.transform !== "none") node.style.transform = "none";
          if (!node.classList.contains("gf-antislop-straight")) {
            node.classList.add("gf-antislop-straight");
          }
        }

        if (TRIGGER_RX.test(txt)) {
          const cleaned = sanitizeSlopString(txt);
          if (cleaned && cleaned !== txt) {
            node.textContent = cleaned;
            if (!node.classList.contains("gf-antislop-text")) {
              node.classList.add("gf-antislop-text");
            }
          }
          if (/coming soon|segera hadir/i.test(cleaned) && txt.length <= 28) {
            if (node.style.transform !== "none") node.style.transform = "none";
            if (!node.classList.contains("gf-antislop-clean-badge")) {
              node.classList.add("gf-antislop-clean-badge");
            }
          }
        }
      }
    } finally {
      if (obs && document.body) {
        obs.observe(document.body, { childList: true, subtree: true });
      }
    }
  }

  function scheduleScan() {
    if (scanTimer) clearTimeout(scanTimer);
    scanTimer = setTimeout(() => {
      scanTimer = null;
      if (typeof window.requestAnimationFrame === "function") {
        window.requestAnimationFrame(neutralizeSlopElements);
      } else {
        neutralizeSlopElements();
      }
    }, 150);
  }

  function boot() {
    if (document.body && typeof MutationObserver === "function") {
      obs = new MutationObserver(scheduleScan);
    }
    neutralizeSlopElements();
  }

  window.GenZAntiSlop = {
    sanitize: sanitizeSlopString,
    scan: neutralizeSlopElements
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
