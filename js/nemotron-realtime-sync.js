/* === GENZ FOREX: KELUARGA NEMOTRON & RINGKASAN ALL-NVIDIA REAL-TIME SYNC (v=78) === */
(() => {
  "use strict";

  const DESK_CONFIG = [
    {
      match: /Nemotron\s*3\s*Ultra\s*550B/i,
      key: "ultra",
      badge: "NVIDIA #1 • Makro, FedWatch & Emas",
      modelLabel: "NVIDIA (NEMOTRON-3-ULTRA-550B-A55B)",
      sources: [
        "Federal Reserve", "CME FedWatch", "Kitco Gold", "Bloomberg Feed",
        "Bloomberg Technoz", "MarketWatch", "Investing Commodities", "CNBC Finance"
      ]
    },
    {
      match: /Nemotron\s*3\.5\s*Lightning/i,
      key: "lightning",
      badge: "NVIDIA #2 • FXStreet, Forex & Crypto Global",
      modelLabel: "NVIDIA (NEMOTRON-3.5-LIGHTNING-30B-A3B)",
      sources: [
        "FXStreet News", "FXStreet Analysis", "Investing Forex", "Forex Global",
        "CoinDesk", "Cointelegraph", "Decrypt", "Investing Crypto"
      ]
    },
    {
      match: /Nemotron\s*3\.5\s*Super/i,
      key: "super",
      badge: "NVIDIA #3 • Geopolitik, Oil & Economy Global",
      modelLabel: "NVIDIA (NEMOTRON-3.5-SUPER-VL-120B-A12B)",
      sources: [
        "OilPrice.com", "Investing Energy", "Al Jazeera Global",
        "BBC World Business", "CNBC World Economy", "Reuters Markets"
      ]
    },
    {
      match: /Nemotron\s*Bolt\s*&\s*Nano/i,
      key: "nano",
      badge: "NVIDIA #4 • Intisari Lintas 22 Sumber",
      modelLabel: "NVIDIA (NEMOTRON-3-NANO-30B-A3B)",
      sources: [
        "Federal Reserve", "CME FedWatch", "Kitco Gold", "Bloomberg Feed",
        "Bloomberg Technoz", "MarketWatch", "FXStreet News", "CoinDesk",
        "Cointelegraph", "OilPrice.com", "Al Jazeera Global", "Reuters Markets"
      ]
    }
  ];

  function cleanText(str) {
    if (!str) return "";
    return String(str)
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .replace(/[#*`]+/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  function hydrateNemotronCards(report) {
    if (!report || !Array.isArray(report.desks)) return;

    const allHeadings = Array.from(document.querySelectorAll("h1, h2, h3, h4, div, span"));
    const totalSources = report.total_sources || 22;
    const updatedTime = report.updated_time || "";

    for (const cfg of DESK_CONFIG) {
      const deskData = report.desks.find((d) => d.desk_key === cfg.key);
      if (!deskData) continue;

      const titleNode = allHeadings.find((el) => {
        if (el.children.length > 2) return false;
        const txt = (el.textContent || "").trim();
        return cfg.match.test(txt) && !txt.startsWith("RINGKASAN");
      });

      if (!titleNode) continue;
      const card = titleNode.closest("article, section, div[class]")?.parentElement?.closest("article, section, div[class]") || titleNode.closest("article, section, div[class]");
      if (!card) continue;

      // Perbarui info waktu & jumlah sumber (dari 12 Sumber -> 22 Sumber)
      card.querySelectorAll("p, span, div").forEach((el) => {
        if (el.children.length > 0) return;
        const t = (el.textContent || "").trim();
        if (t.includes("12 Sumber")) {
          el.textContent = updatedTime
            ? `Auto 2 Jam (${updatedTime}) • ${totalSources} Sumber`
            : t.replace("12 Sumber", `${totalSources} Sumber`);
        }
        if (/^NVIDIA\s*\(NEMOTRON/i.test(t)) {
          el.textContent = deskData.model_label || cfg.modelLabel;
        }
      });

      // Perbarui pill sumber berita sesuai spesialisasi desk masing-masing
      const pillSamples = Array.from(card.querySelectorAll("span, div, button")).filter((el) => {
        if (el.children.length > 0) return false;
        const txt = (el.textContent || "").trim();
        return ["Investing.com", "Bloomberg Technoz", "CME Group", "FXStreet", "FedWatch"].includes(txt);
      });

      if (pillSamples.length > 0) {
        const pillContainer = pillSamples[0].parentElement;
        const sampleClass = pillSamples[0].className;
        const sampleStyle = pillSamples[0].getAttribute("style") || "";
        const sourceList = Array.isArray(deskData.sources) && deskData.sources.length ? deskData.sources : cfg.sources;

        pillContainer.innerHTML = sourceList
          .map((src) => {
            const clsAttr = sampleClass ? ` class="${sampleClass}"` : "";
            const styAttr = sampleStyle ? ` style="${sampleStyle}"` : "";
            return `<span${clsAttr}${styAttr}>${src}</span>`;
          })
          .join("");
      }

      // Perbarui paragraf ringkasan khusus desk tersebut
      const summaryHeading = Array.from(card.querySelectorAll("p, span, div, h4")).find((el) =>
        /^RINGKASAN NVIDIA NEMOTRON/i.test((el.textContent || "").trim())
      );
      if (summaryHeading && summaryHeading.parentElement) {
        const paragraphs = Array.from(summaryHeading.parentElement.querySelectorAll("p, div")).filter((el) => {
          if (el === summaryHeading || el.children.length > 0) return false;
          const t = (el.textContent || "").trim();
          return t.length > 40 && !/^NVIDIA\s*\(/i.test(t) && !/^Ringkasan AI Aktif/i.test(t);
        });
        if (paragraphs.length > 0 && deskData.summary) {
          paragraphs[0].textContent = cleanText(deskData.summary);
          for (let i = 1; i < paragraphs.length; i++) {
            paragraphs[i].style.display = "none";
          }
        }
      }
    }
  }

  function hydrateAllNvidiaSummary(report) {
    const synth = report && report.all_nvidia_summary;
    if (!synth) return;

    const nodes = Array.from(document.querySelectorAll("h1, h2, h3, h4, p, div, span"));
    const headerNode = nodes.find((el) =>
      (el.textContent || "").trim().includes("Ringkasan Berita & All-NVIDIA")
    );
    if (!headerNode) return;

    const section = headerNode.closest("section, article, div[class]")?.parentElement || headerNode.parentElement;
    if (!section) return;

    // Update subtitle model ke nemotron-3-ultra-550b-a55b
    section.querySelectorAll("p, span, div").forEach((el) => {
      if (el.children.length > 0) return;
      const t = (el.textContent || "").trim();
      if (t.includes("llama-3.3-nemotron") || t.includes("Auto 2 Jam (")) {
        const timeStr = synth.updated_time || report.updated_time || "Real-Time";
        const modelStr = synth.model_label || "nemotron-3-ultra-550b-a55b";
        el.textContent = `Update ${timeStr} • Auto 2 Jam (${modelStr})`;
      }
      if (t.includes("RINGKASAN BERITA UTAMA 12 SUMBER")) {
        el.textContent = `RINGKASAN BERITA UTAMA ${report.total_sources || 22} SUMBER & PENJELASAN DAMPAKNYA`;
      }
    });

    // Update kotak ARAH DOLAR AS (USD / DXY)
    const dxyLabel = Array.from(section.querySelectorAll("p, span, div")).find((el) =>
      /ARAH DOLAR AS\s*\(USD\s*\/\s*DXY\)/i.test((el.textContent || "").trim())
    );
    if (dxyLabel && dxyLabel.parentElement && synth.dxy) {
      const box = dxyLabel.parentElement;
      const texts = Array.from(box.querySelectorAll("p, span, div")).filter(
        (el) => el !== dxyLabel && el.children.length === 0
      );
      if (texts[0] && synth.dxy.bias) texts[0].textContent = cleanText(synth.dxy.bias);
      if (texts[1] && synth.dxy.analysis) texts[1].textContent = cleanText(synth.dxy.analysis);
    }

    // Update kotak ARAH EMAS (XAU/USD)
    const goldLabel = Array.from(section.querySelectorAll("p, span, div")).find((el) =>
      /ARAH EMAS\s*\(XAU\/USD\)/i.test((el.textContent || "").trim())
    );
    if (goldLabel && goldLabel.parentElement && synth.gold) {
      const box = goldLabel.parentElement;
      const texts = Array.from(box.querySelectorAll("p, span, div")).filter(
        (el) => el !== goldLabel && el.children.length === 0
      );
      if (texts[0] && synth.gold.bias) texts[0].textContent = cleanText(synth.gold.bias);
      if (texts[1] && synth.gold.analysis) texts[1].textContent = cleanText(synth.gold.analysis);
    }

    // Update kotak RINGKASAN BERITA UTAMA & PENJELASAN DAMPAKNYA
    const impactHeader = Array.from(section.querySelectorAll("p, span, div")).find((el) =>
      /RINGKASAN BERITA UTAMA .* PENJELASAN DAMPAKNYA/i.test((el.textContent || "").trim())
    );
    if (impactHeader && impactHeader.parentElement && synth.main_impact) {
      const box = impactHeader.parentElement;
      const headlineEl = box.querySelector("h3, h4, strong");
      if (headlineEl && synth.main_impact.title) {
        headlineEl.textContent = cleanText(synth.main_impact.title);
      }
      const descCandidates = Array.from(box.querySelectorAll("p, div")).filter((el) => {
        if (el === impactHeader || el === headlineEl || el.children.length > 0) return false;
        return (el.textContent || "").trim().length > 35;
      });
      if (descCandidates[0] && synth.main_impact.explanation) {
        descCandidates[0].textContent = cleanText(synth.main_impact.explanation);
      }
    }
  }

  async function syncNemotronData() {
    try {
      const res = await fetch(`data/nemotron_family.json?_t=${Math.floor(Date.now() / 60000)}`, {
        cache: "no-store"
      });
      if (!res.ok) return;
      const report = await res.json();
      hydrateNemotronCards(report);
      hydrateAllNvidiaSummary(report);
    } catch (_) {}
  }

  function boot() {
    syncNemotronData();
    setTimeout(syncNemotronData, 1200);
    setTimeout(syncNemotronData, 3200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
