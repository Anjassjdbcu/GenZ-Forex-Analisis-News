/* === GENZ FOREX: SAFE DOM SYNC FOR KELUARGA NEMOTRON & ALL-NVIDIA (v=80) === */
(() => {
  "use strict";

  const DESK_CONFIG = [
    {
      match: /Nemotron\s*3\s*Ultra\s*550B/i,
      key: "ultra",
      modelLabel: "NVIDIA (NEMOTRON-3-ULTRA-550B-A55B)",
      sources: [
        "Federal Reserve", "CME FedWatch", "Kitco Gold", "Bloomberg Feed",
        "Bloomberg Technoz", "MarketWatch", "Investing Commodities", "CNBC Finance"
      ]
    },
    {
      match: /Nemotron\s*3\.5\s*Lightning/i,
      key: "lightning",
      modelLabel: "NVIDIA (NEMOTRON-3.5-LIGHTNING-30B-A3B)",
      sources: [
        "FXStreet News", "FXStreet Analysis", "Investing Forex", "Forex Global",
        "CoinDesk", "Cointelegraph", "Decrypt", "Investing Crypto"
      ]
    },
    {
      match: /Nemotron\s*3\.5\s*Super/i,
      key: "super",
      modelLabel: "NVIDIA (NEMOTRON-3.5-SUPER-VL-120B-A12B)",
      sources: [
        "OilPrice.com", "Investing Energy", "Al Jazeera Global",
        "BBC World Business", "CNBC World Economy", "Reuters Markets"
      ]
    },
    {
      match: /Nemotron\s*Bolt\s*&\s*Nano/i,
      key: "nano",
      modelLabel: "NVIDIA (NEMOTRON-3-NANO-30B-A3B)",
      sources: [
        "Federal Reserve", "CME FedWatch", "Kitco Gold", "Bloomberg Feed",
        "Bloomberg Technoz", "MarketWatch", "FXStreet News", "CoinDesk",
        "Cointelegraph", "OilPrice.com", "Al Jazeera Global", "Reuters Markets"
      ]
    }
  ];

  const KNOWN_PILL_LABELS = new Set([
    "Investing.com", "Bloomberg Technoz", "Bloomberg Feed", "CME Group",
    "The Feed", "CNBC", "FXStreet", "Crypto Global", "Forex Global",
    "MarketWatch", "Economy Global", "FedWatch", "Federal Reserve",
    "Kitco Gold", "Investing Commodities", "CNBC Finance", "FXStreet News",
    "FXStreet Analysis", "Investing Forex", "CoinDesk", "Cointelegraph",
    "Decrypt", "Investing Crypto", "OilPrice.com", "Investing Energy",
    "Al Jazeera Global", "BBC World Business", "CNBC World Economy", "Reuters Markets"
  ]);

  function cleanText(str) {
    if (!str) return "";
    return String(str)
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .replace(/[#*`]+/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  function isFollowingNode(anchor, target) {
    return Boolean(anchor.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING);
  }

  function findIsolatedSlide(titleNode) {
    let cur = titleNode.parentElement;
    let best = cur;
    while (cur && cur !== document.body) {
      const txt = cur.textContent || "";
      const slideTitles =
        txt.match(/NVIDIA\s+Nemotron\s+(?:3\s+Ultra\s+550B|3\.5\s+Lightning|3\.5\s+Super|Bolt\s*&\s*Nano)/gi) || [];
      if (slideTitles.length > 1) {
        break;
      }
      best = cur;
      if (txt.includes("RINGKASAN NVIDIA NEMOTRON")) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return best;
  }

  function hydrateNemotronCards(report) {
    if (!report || !Array.isArray(report.desks)) return;

    const totalSources = report.total_sources || 22;
    const updatedTime = report.updated_time || "";
    const allElements = Array.from(document.querySelectorAll("h1, h2, h3, h4, p, div, span"));

    for (const cfg of DESK_CONFIG) {
      const deskData = report.desks.find((d) => d.desk_key === cfg.key);
      if (!deskData) continue;

      // Cari judul asli kartu (bukan baris RINGKASAN) dan JANGAN ubah teks judulnya
      const titleNode = allElements.find((el) => {
        if (el.children.length > 3) return false;
        const txt = (el.textContent || "").trim();
        return txt.length < 48 && cfg.match.test(txt) && !/^RINGKASAN/i.test(txt);
      });

      if (!titleNode) continue;
      const slide = findIsolatedSlide(titleNode);
      if (!slide) continue;

      // 1. Perbarui hanya baris meta kecil tepat di bawah judul ("Auto 2 Jam (...) • 22 Sumber • Geser →")
      const metaNode = Array.from(slide.querySelectorAll("p, span, div")).find((el) => {
        if (el === titleNode || titleNode.contains(el) || el.children.length > 0) return false;
        if (!isFollowingNode(titleNode, el)) return false;
        const t = (el.textContent || "").trim();
        return /Auto\s+2\s+Jam/i.test(t) || /\d+\s+Sumber/i.test(t);
      });
      if (metaNode) {
        metaNode.textContent = updatedTime
          ? `Auto 2 Jam (${updatedTime}) • ${totalSources} Sumber • Geser →`
          : `Auto 2 Jam • ${totalSources} Sumber • Geser →`;
      }

      // 2. Perbarui daftar lencana sumber berita dengan class & style asli Gambar 2
      const pillElements = Array.from(slide.querySelectorAll("span, div, button")).filter((el) => {
        if (el === titleNode || titleNode.contains(el) || el.children.length > 0) return false;
        return KNOWN_PILL_LABELS.has((el.textContent || "").trim());
      });

      if (pillElements.length > 0) {
        const pillContainer = pillElements[0].parentElement;
        const tag = pillElements[0].tagName.toLowerCase();
        const sampleClass = pillElements[0].className;
        const sampleStyle = pillElements[0].getAttribute("style") || "";
        const sourceList =
          Array.isArray(deskData.sources) && deskData.sources.length ? deskData.sources : cfg.sources;

        pillContainer.innerHTML = sourceList
          .map((src) => {
            const clsAttr = sampleClass ? ` class="${sampleClass}"` : "";
            const styAttr = sampleStyle ? ` style="${sampleStyle}"` : "";
            return `<${tag}${clsAttr}${styAttr}>${src}</${tag}>`;
          })
          .join("");
      }

      // 3. Perbarui model label & isi paragraf HANYA yang berada SETELAH "RINGKASAN NVIDIA NEMOTRON ..."
      const summaryHeading = Array.from(slide.querySelectorAll("p, span, div, h4")).find((el) =>
        /^RINGKASAN NVIDIA NEMOTRON/i.test((el.textContent || "").trim())
      );

      if (summaryHeading) {
        const followingNodes = Array.from(slide.querySelectorAll("p, span, div")).filter(
          (el) => el !== summaryHeading && el.children.length === 0 && isFollowingNode(summaryHeading, el)
        );

        const modelNode = followingNodes.find((el) =>
          /^NVIDIA\s*\(/i.test((el.textContent || "").trim())
        );
        if (modelNode) {
          modelNode.textContent = deskData.model_label || cfg.modelLabel;
        }

        const paragraphNode = followingNodes.find((el) => {
          if (el === modelNode) return false;
          const t = (el.textContent || "").trim();
          return (
            t.length > 25 &&
            !cfg.match.test(t) &&
            !/^NVIDIA\s*\(/i.test(t) &&
            !/^Ringkasan AI Aktif/i.test(t) &&
            !/^BERITA MAKRO/i.test(t)
          );
        });

        if (paragraphNode && deskData.summary) {
          paragraphNode.textContent = cleanText(deskData.summary);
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

    const section =
      headerNode.closest("section, article, div[class]")?.parentElement || headerNode.parentElement;
    if (!section) return;

    section.querySelectorAll("p, span, div").forEach((el) => {
      if (el.children.length > 0 || !isFollowingNode(headerNode, el)) return;
      const t = (el.textContent || "").trim();
      if (t.includes("llama-3.3-nemotron") || /^Update\s+\d{2}\.\d{2}\s+WIB/i.test(t)) {
        const timeStr = synth.updated_time || report.updated_time || "Real-Time";
        const modelStr = synth.model_label || "nemotron-3-ultra-550b-a55b";
        el.textContent = `Update ${timeStr} • Auto 2 Jam (${modelStr})`;
      }
      if (/RINGKASAN BERITA UTAMA \d+ SUMBER/i.test(t)) {
        el.textContent = `RINGKASAN BERITA UTAMA ${report.total_sources || 22} SUMBER & PENJELASAN DAMPAKNYA`;
      }
    });

    const dxyLabel = Array.from(section.querySelectorAll("p, span, div")).find(
      (el) => isFollowingNode(headerNode, el) && /ARAH DOLAR AS\s*\(USD\s*\/\s*DXY\)/i.test((el.textContent || "").trim())
    );
    if (dxyLabel && dxyLabel.parentElement && synth.dxy) {
      const box = dxyLabel.parentElement;
      const texts = Array.from(box.querySelectorAll("p, span, div")).filter(
        (el) => el !== dxyLabel && el.children.length === 0 && isFollowingNode(dxyLabel, el)
      );
      if (texts[0] && synth.dxy.bias) texts[0].textContent = cleanText(synth.dxy.bias);
      if (texts[1] && synth.dxy.analysis) texts[1].textContent = cleanText(synth.dxy.analysis);
    }

    const goldLabel = Array.from(section.querySelectorAll("p, span, div")).find(
      (el) => isFollowingNode(headerNode, el) && /ARAH EMAS\s*\(XAU\/USD\)/i.test((el.textContent || "").trim())
    );
    if (goldLabel && goldLabel.parentElement && synth.gold) {
      const box = goldLabel.parentElement;
      const texts = Array.from(box.querySelectorAll("p, span, div")).filter(
        (el) => el !== goldLabel && el.children.length === 0 && isFollowingNode(goldLabel, el)
      );
      if (texts[0] && synth.gold.bias) texts[0].textContent = cleanText(synth.gold.bias);
      if (texts[1] && synth.gold.analysis) texts[1].textContent = cleanText(synth.gold.analysis);
    }

    const impactHeader = Array.from(section.querySelectorAll("p, span, div")).find(
      (el) =>
        isFollowingNode(headerNode, el) &&
        /RINGKASAN BERITA UTAMA .* PENJELASAN DAMPAKNYA/i.test((el.textContent || "").trim())
    );
    if (impactHeader && impactHeader.parentElement && synth.main_impact) {
      const box = impactHeader.parentElement;
      const headlineEl = Array.from(box.querySelectorAll("h3, h4, strong, p, div")).find(
        (el) => el !== impactHeader && el.children.length === 0 && isFollowingNode(impactHeader, el)
      );
      if (headlineEl && synth.main_impact.title) {
        headlineEl.textContent = cleanText(synth.main_impact.title);
      }
      const descCandidates = Array.from(box.querySelectorAll("p, div")).filter((el) => {
        if (el === impactHeader || el === headlineEl || el.children.length > 0) return false;
        if (!isFollowingNode(impactHeader, el)) return false;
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
    setTimeout(syncNemotronData, 1000);
    setTimeout(syncNemotronData, 2800);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
