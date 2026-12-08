/* === GENZ FOREX: UNIVERSAL ANTI-SLOP ENGINE V5 === */
(() => {
  "use strict";

  const SYSTEM_RULE = [
    "Gunakan bahasa Indonesia profesional layaknya analis meja trading institusional.",
    "Langsung masuk ke fakta pasar, level harga kunci, dan katalis utama pada kalimat pertama.",
    "Dilarang memakai pembuka/penutup klise (seperti 'Berikut adalah ringkasan', 'Penting untuk dicatat', 'Dalam lanskap pasar', 'Secara keseluruhan', 'Kesimpulannya').",
    "Dilarang mengeluarkan tag <think>, simbol Markdown (** atau ###), atau pengulangan kalimat."
  ].join(" ");

  const OPENERS = [
    /^(?:berikut(?:\s+ini)?\s+(?:adalah|merupakan)\s+(?:ringkasan|analisis|ulasan|poin(?:-poin)?|gambaran|penjelasan)[^:.\n]*[:.\n]\s*)/i,
    /^(?:dalam\s+(?:lanskap|dinamika|kondisi)\s+pasar\s+(?:yang\s+terus\s+berkembang|saat\s+ini|global)[^,.\n]*[,.\n]\s*)/i,
    /^(?:penting\s+untuk\s+(?:dicatat|diingat|diketahui)\s+bahwa\s+)/i,
    /^(?:perlu\s+(?:dicatat|diingat|digarisbawahi)\s+bahwa\s+)/i,
    /^(?:secara\s+(?:keseluruhan|umum|singkat)[,\s]+)/i,
    /^(?:here\s+is\s+(?:a\s+)?(?:summary|analysis|breakdown)[^:.\n]*[:.\n]\s*)/i,
    /^(?:it\s+is\s+important\s+to\s+note\s+that\s+)/i
  ];

  const CLOSERS = [
    /(?:\s*(?:kesimpulannya|pada\s+akhirnya|sebagai\s+penutup|dengan\s+demikian|semoga\s+(?:analisis|informasi)\s+ini\s+bermanfaat)[,\s:][^.!?]*[.!?]\s*)$/i,
    /(?:\s*(?:in\s+conclusion|overall|to\s+summarize)[,\s:][^.!?]*[.!?]\s*)$/i
  ];

  const TERM_MAP = [
    [/\bhawkish\s+hold\b/gi, "sikap hawkish menahan suku bunga"],
    [/\bdovish\s+pivot\b/gi, "pergeseran dovish"],
    [/\bsafe\s+haven\b/gi, "aset safe-haven"],
    [/\bprice\s+action\b/gi, "pergerakan harga"],
    [/\bprofit\s+taking\b/gi, "aksi ambil untung"]
  ];

  function cleanText(raw) {
    if (typeof raw !== "string") return raw;
    let text = raw.trim();
    if (!text) return text;

    // 1. Hapus sisa blok penalaran internal & code fences
    text = text.replace(/<think>[\s\S]*?<\/think>/gi, " ");
    text = text.replace(/^[\s\S]*?<\/think>/i, " ");
    text = text.replace(/```[\s\S]*?```/g, (m) => m.replace(/```[a-z]*\n?|```/gi, ""));

    // 2. Bersihkan simbol Markdown mentah agar rapi di UI
    text = text
      .replace(/^#{1,6}\s+/gm, "")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/__([^_]+)__/g, "$1")
      .replace(/^\s*[-*•]\s+/gm, "• ");

    // 3. Pangkas basa-basi pembuka & penutup AI
    for (let i = 0; i < 2; i++) {
      OPENERS.forEach((rx) => {
        text = text.replace(rx, "");
      });
      CLOSERS.forEach((rx) => {
        text = text.replace(rx, "");
      });
    }

    // 4. Rapikan istilah trading agar natural
    TERM_MAP.forEach(([rx, rep]) => {
      text = text.replace(rx, rep);
    });

    // 5. Hilangkan pengulangan kalimat identik
    const parts = text.split(/(?<=[.!?])\s+/);
    const seen = new Set();
    const deduped = [];
    for (const p of parts) {
      const key = p.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (key && seen.has(key)) continue;
      if (key) seen.add(key);
      deduped.push(p);
    }
    text = deduped.join(" ").replace(/\n{3,}/g, "\n\n").replace(/[ \t]{2,}/g, " ").trim();

    if (text.length > 1) {
      text = text.charAt(0).toUpperCase() + text.slice(1);
    }
    return text;
  }

  function cleanPrompt(promptText) {
    if (typeof promptText !== "string") return SYSTEM_RULE;
    if (promptText.includes("analis meja trading institusional")) return promptText;
    return `${promptText.trim()}\n\n[ATURAN ANTI-SLOP]: ${SYSTEM_RULE}`;
  }

  const TARGET_KEYS = new Set([
    "summary", "ringkasan", "analysis", "analisis", "ai_summary",
    "ai_analysis", "insight", "commentary", "description", "deskripsi", "content"
  ]);

  function sanitizeObject(obj, depth = 0) {
    if (!obj || depth > 5) return obj;
    if (Array.isArray(obj)) {
      return obj.map((item) => sanitizeObject(item, depth + 1));
    }
    if (typeof obj === "object") {
      for (const k of Object.keys(obj)) {
        const val = obj[k];
        if (typeof val === "string" && TARGET_KEYS.has(k.toLowerCase()) && val.length > 24) {
          obj[k] = cleanText(val);
        } else if (val && typeof val === "object") {
          obj[k] = sanitizeObject(val, depth + 1);
        }
      }
    }
    return obj;
  }

  // Otomatis bersihkan teks AI di DOM tanpa menyentuh kuotasi harga real-time
  const AI_SELECTORS = [
    "[data-ai-output]",
    ".ai-output",
    ".gfxc-ai-summary",
    ".gfxc-ai-text",
    ".news-summary",
    "#aiAnalysis",
    "#newsSummary"
  ].join(",");

  function sweepDom(root = document) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll(AI_SELECTORS).forEach((el) => {
      if (el.closest(".tabular-nums") || el.hasAttribute("data-q-price")) return;
      if (el.children.length === 0 && el.textContent && el.textContent.trim().length > 24) {
        const cleaned = cleanText(el.textContent);
        if (cleaned && cleaned !== el.textContent) {
          el.textContent = cleaned;
        }
      }
    });
  }

  window.GENZ_ANTISLOP_RULE = SYSTEM_RULE;
  window.GenZAntiSlop = {
    rule: SYSTEM_RULE,
    clean: cleanText,
    cleanText,
    cleanPrompt,
    sanitizeObject,
    sweepDom
  };
  window.cleanAntiSlop = cleanText;
  window.antiSlop = cleanText;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => sweepDom(document));
  } else {
    sweepDom(document);
  }

  const mo = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType === 1) sweepDom(node);
      }
    }
  });
  if (document.body) {
    mo.observe(document.body, { childList: true, subtree: true });
  }
})();
