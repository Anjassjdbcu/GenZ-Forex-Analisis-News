
/* === V90 PRECISION 2-HOUR WIB CLOCK & SYNC GUARD === */
function gfV90WibNow() {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utcMs + 7 * 3600000);
}

function gfV90FormatClock(wibDate) {
  const hh = String(wibDate.getHours()).padStart(2, "0");
  const mm = String(wibDate.getMinutes()).padStart(2, "0");
  return `${hh}.${mm} WIB`;
}

function gfV90SlotKey(wibDate) {
  const slotHour = Math.floor(wibDate.getHours() / 2) * 2;
  const yyyy = wibDate.getFullYear();
  const mm = String(wibDate.getMonth() + 1).padStart(2, "0");
  const dd = String(wibDate.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}-H${String(slotHour).padStart(2, "0")}`;
}

function gfV90IsStaleTime(rawTime, wibNow) {
  if (!rawTime || typeof rawTime !== "string") return true;
  const match = rawTime.match(/(\d{1,2})[.:](\d{2})/);
  if (!match) return true;
  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (Number.isNaN(h) || Number.isNaN(m) || h > 23 || m > 59) return true;

  const rawSlot = Math.floor(h / 2);
  const nowSlot = Math.floor(wibNow.getHours() / 2);
  if (rawSlot !== nowSlot) return true;

  const rawMinutes = h * 60 + m;
  const nowMinutes = wibNow.getHours() * 60 + wibNow.getMinutes();
  return Math.abs(nowMinutes - rawMinutes) >= 120;
}

function (window.__GF_V100_RESOLVE_TIME__ ? window.__GF_V100_RESOLVE_TIME__(rawTime) : (window.__GF_V100_RESOLVE_TIME__ ? window.__GF_V100_RESOLVE_TIME__(rawTime) : gfV90ResolveTimeStr(rawTime))) {
  const wibNow = gfV90WibNow();
  if (gfV90IsStaleTime(rawTime, wibNow)) {
    return gfV90FormatClock(wibNow);
  }
  return String(rawTime).trim();
}

/* === GENZ FOREX: LEAF-LOCKED DOM SYNC FOR KELUARGA NEMOTRON & ALL-NVIDIA (v=81) === */
(() => {
  "use strict";

  const DESK_CONFIG = [
    {
      match: /^NVIDIA\s+Nemotron\s*3\s*Ultra\s*550B$/i,
      key: "ultra",
      modelLabel: "NVIDIA (NEMOTRON-3-ULTRA-550B-A55B)",
      sources: [
        "Federal Reserve", "CME FedWatch", "Kitco Gold", "Bloomberg Feed",
        "Bloomberg Technoz", "MarketWatch", "Investing Commodities", "CNBC Finance"
      ]
    },
    {
      match: /^NVIDIA\s+Nemotron\s*3\.5\s*Lightning$/i,
      key: "lightning",
      modelLabel: "NVIDIA (NEMOTRON-3.5-LIGHTNING-30B-A3B)",
      sources: [
        "FXStreet News", "FXStreet Analysis", "Investing Forex", "Forex Global",
        "CoinDesk", "Cointelegraph", "Decrypt", "Investing Crypto"
      ]
    },
    {
      match: /^NVIDIA\s+Nemotron\s*3\.5\s*Super$/i,
      key: "super",
      modelLabel: "NVIDIA (NEMOTRON-3.5-SUPER-VL-120B-A12B)",
      sources: [
        "OilPrice.com", "Investing Energy", "Al Jazeera Global",
        "BBC World Business", "CNBC World Economy", "Reuters Markets"
      ]
    },
    {
      match: /^NVIDIA\s+Nemotron\s*Bolt\s*&\s*Nano$/i,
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

  function normSpaces(str) {
    return (str || "").replace(/\s+/g, " ").trim();
  }

  /* Pastikan target berada SETELAH anchor dan BUKAN leluhur/keturunan anchor */
  function isStrictlyAfter(anchor, target) {
    if (!anchor || !target || anchor === target) return false;
    if (anchor.contains(target) || target.contains(anchor)) return false;
    return Boolean(anchor.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING);
  }

  function getLeafNodes(root) {
    return Array.from(root.querySelectorAll("h1, h2, h3, h4, h5, p, span, div, strong")).filter(
      (el) => el.children.length === 0
    );
  }

  function findIsolatedSlide(titleNode) {
    let cur = titleNode.parentElement;
    let best = cur;
    while (cur && cur !== document.body) {
      const txt = cur.textContent || "";
      const slideCount =
        (txt.match(/NVIDIA\s+Nemotron\s+(?:3\s+Ultra\s+550B|3\.5\s+Lightning|3\.5\s+Super|Bolt\s*&\s*Nano)/gi) || []).length;
      if (slideCount > 1) break;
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
    const leafNodes = getLeafNodes(document);

    for (const cfg of DESK_CONFIG) {
      const deskData = report.desks.find((d) => d.desk_key === cfg.key);
      if (!deskData) continue;

      const titleNode = leafNodes.find((el) => cfg.match.test(normSpaces(el.textContent)));
      if (!titleNode) continue;

      const slide = findIsolatedSlide(titleNode);
      if (!slide) continue;

      const slideLeaves = getLeafNodes(slide);

      // 1. Perbarui hanya baris meta kecil di bawah judul ("Auto 2 Jam (...) • 22 Sumber • Geser →")
      const metaNode = slideLeaves.find((el) => {
        if (!isStrictlyAfter(titleNode, el)) return false;
        const t = normSpaces(el.textContent);
        return /^Auto\s+2\s+Jam/i.test(t) || /^\d+\s+Sumber/i.test(t);
      });
      if (metaNode) {
        metaNode.textContent = updatedTime
          ? `Auto 2 Jam (${window.__GF_V100_RESOLVE_TIME__ ? window.__GF_V100_RESOLVE_TIME__(updatedTime) : updatedTime}) • ${totalSources} Sumber • Geser →`
          : `Auto 2 Jam • ${totalSources} Sumber • Geser →`;
      }

      // 2. Perbarui lencana sumber berita sesuai posisi Nemotron dengan gaya asli kartu
      const pillElements = slideLeaves.filter((el) =>
        KNOWN_PILL_LABELS.has(normSpaces(el.textContent))
      );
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

      // 3. Perbarui model label & paragraf ringkasan di dalam kotak RINGKASAN bawah kartu
      const updatedLeaves = getLeafNodes(slide);
      const summaryHeading = updatedLeaves.find((el) =>
        /^RINGKASAN NVIDIA NEMOTRON/i.test(normSpaces(el.textContent))
      );

      if (summaryHeading) {
        const afterSummary = updatedLeaves.filter((el) => isStrictlyAfter(summaryHeading, el));

        const modelNode = afterSummary.find((el) =>
          /^NVIDIA\s*\(/i.test(normSpaces(el.textContent))
        );
        if (modelNode) {
          modelNode.textContent = deskData.model_label || cfg.modelLabel;
        }

        const paragraphNode = afterSummary.find((el) => {
          if (el === modelNode) return false;
          const t = normSpaces(el.textContent);
          return (
            t.length > 25 &&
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

    // Cari leaf node judul "Ringkasan Berita & All-NVIDIA" (bukan container luar)
    const headerNode = getLeafNodes(document).find((el) =>
      /^Ringkasan Berita\s*&\s*All-NVIDIA$/i.test(normSpaces(el.textContent))
    );
    if (!headerNode) return;

    // Naik ke kontainer section khusus All-NVIDIA tanpa menyentuh carousel Nemotron di atas
    let section = headerNode.parentElement;
    while (section && section !== document.body) {
      const txt = section.textContent || "";
      if (/NVIDIA\s+Nemotron\s+3\s+Ultra/i.test(txt)) {
        section = null;
        break;
      }
      if (txt.includes("ARAH DOLAR AS") && txt.includes("ARAH EMAS")) {
        break;
      }
      section = section.parentElement;
    }
    if (!section) return;

    const sectionLeaves = getLeafNodes(section);

    // 1. Update subtitle model & jumlah sumber di header All-NVIDIA
    sectionLeaves.forEach((el) => {
      if (!isStrictlyAfter(headerNode, el)) return;
      const t = normSpaces(el.textContent);
      if (t.includes("llama-3.3-nemotron") || /^Update\s+\d{2}\.\d{2}\s+WIB/i.test(t)) {
        const rawTimeCandidate = synth.updated_time || report.updated_time || "";
        const timeStr = (window.__GF_V100_RESOLVE_TIME__ ? window.__GF_V100_RESOLVE_TIME__(rawTimeCandidate) : (window.__GF_V100_RESOLVE_TIME__ ? window.__GF_V100_RESOLVE_TIME__(rawTimeCandidate) : gfV90ResolveTimeStr(rawTimeCandidate)));
        const modelStr = synth.model_label || "V90 • nemotron-3-ultra-550b-a55b";
        el.textContent = `Update ${timeStr} • Auto 2 Jam (${window.__GF_V100_RESOLVE_TIME__ ? window.__GF_V100_RESOLVE_TIME__(modelStr) : modelStr})`;
      }
      if (/^RINGKASAN BERITA UTAMA \d+ SUMBER/i.test(t)) {
        el.textContent = `RINGKASAN BERITA UTAMA ${report.total_sources || 22} SUMBER & PENJELASAN DAMPAKNYA`;
      }
    });

    // 2. Update kotak ARAH DOLAR AS (USD / DXY)
    const dxyLabel = sectionLeaves.find((el) =>
      /^ARAH DOLAR AS\s*\(USD\s*\/\s*DXY\)$/i.test(normSpaces(el.textContent))
    );
    if (dxyLabel && dxyLabel.parentElement && synth.dxy) {
      const boxLeaves = getLeafNodes(dxyLabel.parentElement).filter((el) =>
        isStrictlyAfter(dxyLabel, el)
      );
      if (boxLeaves[0] && synth.dxy.bias) boxLeaves[0].textContent = cleanText(synth.dxy.bias);
      if (boxLeaves[1] && synth.dxy.analysis) boxLeaves[1].textContent = cleanText(synth.dxy.analysis);
    }

    // 3. Update kotak ARAH EMAS (XAU/USD)
    const goldLabel = sectionLeaves.find((el) =>
      /^ARAH EMAS\s*\(XAU\/USD\)$/i.test(normSpaces(el.textContent))
    );
    if (goldLabel && goldLabel.parentElement && synth.gold) {
      const boxLeaves = getLeafNodes(goldLabel.parentElement).filter((el) =>
        isStrictlyAfter(goldLabel, el)
      );
      if (boxLeaves[0] && synth.gold.bias) boxLeaves[0].textContent = cleanText(synth.gold.bias);
      if (boxLeaves[1] && synth.gold.analysis) boxLeaves[1].textContent = cleanText(synth.gold.analysis);
    }

    // 4. Update kotak RINGKASAN BERITA UTAMA & PENJELASAN DAMPAKNYA
    const impactHeader = sectionLeaves.find((el) =>
      /^RINGKASAN BERITA UTAMA .* PENJELASAN DAMPAKNYA$/i.test(normSpaces(el.textContent))
    );
    if (impactHeader && impactHeader.parentElement && synth.main_impact) {
      const boxLeaves = getLeafNodes(impactHeader.parentElement).filter((el) =>
        isStrictlyAfter(impactHeader, el)
      );
      const headlineEl = boxLeaves[0];
      if (headlineEl && synth.main_impact.title) {
        headlineEl.textContent = cleanText(synth.main_impact.title);
      }
      const descEl = boxLeaves.find(
        (el) => el !== headlineEl && normSpaces(el.textContent).length > 35
      );
      if (descEl && synth.main_impact.explanation) {
        descEl.textContent = cleanText(synth.main_impact.explanation);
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

/* === V90 WATCHDOG: RE-CHECK EVERY 60s & ON VISIBILITY === */
(function gfV90StartWatchdog() {
  if (window.__GF_V90_WATCHDOG_ACTIVE__) return;
  window.__GF_V90_WATCHDOG_ACTIVE__ = true;

  function tick() {
    const wibClock = gfV90FormatClock(gfV90WibNow());
    const nodes = Array.from(document.querySelectorAll("div, p, span"));
    for (const el of nodes) {
      if (el.children && el.children.length > 0) continue;
      const txt = (el.textContent || "").trim();
      const m = txt.match(/^Update\s+(\d{1,2})[.:](\d{2})\s*WIB\s*•\s*Auto\s*2\s*Jam(.*)$/i);
      if (m) {
        const oldClock = `${m[1].padStart(2, "0")}.${m[2]} WIB`;
        if (gfV90IsStaleTime(oldClock, gfV90WibNow())) {
          const rest = m[3] || " (V90 • nemotron-3-ultra-550b-a55b)";
          const nextText = `Update ${wibClock} • Auto 2 Jam${rest}`;
          if (el.textContent !== nextText) el.textContent = nextText;
        }
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(tick, 500));
  } else {
    setTimeout(tick, 500);
  }
  setInterval(tick, 60000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tick();
  });
})();
