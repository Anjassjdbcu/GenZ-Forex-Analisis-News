/* GenZ Forex Institutional Anti-Slop Engine */
(function () {
  const SLOP_PREFIXES = [
    /^(?:berikut(?:\s+ini)?\s+adalah\s+(?:ringkasan|analisis|rangkuman|ulasan)[^:\n]*[:\-]\s*)/i,
    /^(?:ringkasan\s+berita\s+tentang\s+apa\s*[:\-]\s*)/i,
    /^(?:penting\s+untuk\s+dicatat\s+(?:bahwa\s+)?)/i,
    /^(?:perlu\s+(?:dicatat|diingat)\s+(?:bahwa\s+)?)/i,
    /^(?:secara\s+keseluruhan[,:\s]+)/i,
    /^(?:kesimpulannya[,:\s]+)/i,
    /^(?:sebagai\s+kesimpulan[,:\s]+)/i,
    /^(?:dalam\s+lanskap\s+(?:pasar|ekonomi)[^,\n]*,\s*)/i,
    /^(?:mari\s+kita\s+(?:lihat|bahas|tinjau)[^:\n]*[:\-]\s*)/i
  ];

  const IDIOM_REPAIRS = [
    [/\bmencurigakan\s+menahan\b/gi, "sikap hawkish menahan suku bunga"],
    [/\bseiringnya\s+dipengaruhi\b/gi, "turut dipengaruhi"],
    [/\bnapas\s+lepasnya\s+dolar\b/gi, "pelemahan sementara dolar AS"],
    [/\bmendapat\s+ruang\s+bernapas\s+sementara\b/gi, "menguat terbatas"],
    [/\bmenahan\s+kebijakan\s+moneter\s+restriktif\b/gi, "mempertahankan suku bunga ketat"]
  ];

  function clean(raw) {
    if (typeof raw !== "string") return raw;
    let txt = raw
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .replace(/\*\*|__|###+|^```(?:json)?\s*|\s*```$/gi, "")
      .trim();
    const seen = new Set();
    const out = [];
    for (const line of txt.split(/\r?\n/)) {
      let s = line.replace(/\s+/g, " ").trim();
      if (!s) continue;
      for (const re of SLOP_PREFIXES) s = s.replace(re, "").trim();
      for (const [re, rep] of IDIOM_REPAIRS) s = s.replace(re, rep);
      s = s.replace(/\s+([,.!?;:])/g, "$1");
      if (s && /^[a-z]/.test(s)) s = s[0].toUpperCase() + s.slice(1);
      const key = s.toLowerCase();
      if (s.length > 2 && !seen.has(key)) {
        seen.add(key);
        out.push(s);
      }
    }
    return out.join("\n").trim();
  }

  function cleanPayload(data) {
    if (typeof data === "string") return clean(data);
    if (Array.isArray(data)) return data.map(cleanPayload);
    if (data && typeof data === "object") {
      const res = {};
      for (const [k, v] of Object.entries(data)) res[k] = cleanPayload(v);
      return res;
    }
    return data;
  }

  window.GFXC_ANTI_SLOP = { clean, cleanPayload };
})();
