import re

ANTI_SLOP_SYSTEM_RULE = (
    " ATURAN ANTI-SLOP WAJIB: Dilarang keras memakai pembuka atau penutup klise AI "
    "(seperti Berikut adalah, Penting untuk dicatat, Dalam lanskap pasar, Kesimpulannya, "
    "Secara keseluruhan, Perlu diingat). Dilarang menerjemahkan istilah finansial secara kaku "
    "(gunakan sikap hawkish menahan suku bunga bukan mencurigakan menahan, gunakan pelemahan dolar AS "
    "bukan napas lepasnya dolar). Tulis dengan gaya analis meja trading institusional: padat, "
    "tajam, berbasis katalis harga, tanpa pengulangan kalimat, dan tanpa simbol markdown."
)

SLOP_PREFIXES = [
    r"^(?:berikut(?:\s+ini)?\s+adalah\s+(?:ringkasan|analisis|rangkuman|ulasan)[^:\n]*[:\-]\s*)",
    r"^(?:ringkasan\s+berita\s+tentang\s+apa\s*[:\-]\s*)",
    r"^(?:penting\s+untuk\s+dicatat\s+(?:bahwa\s+)?)",
    r"^(?:perlu\s+(?:dicatat|diingat)\s+(?:bahwa\s+)?)",
    r"^(?:secara\s+keseluruhan[,:\s]+)",
    r"^(?:kesimpulannya[,:\s]+)",
    r"^(?:sebagai\s+kesimpulan[,:\s]+)",
    r"^(?:dalam\s+lanskap\s+(?:pasar|ekonomi)[^,\n]*,\s*)",
    r"^(?:mari\s+kita\s+(?:lihat|bahas|tinjau)[^:\n]*[:\-]\s*)",
]

IDIOM_REPAIRS = [
    (r"\bmencurigakan\s+menahan\b", "sikap hawkish menahan suku bunga"),
    (r"\bseiringnya\s+dipengaruhi\b", "turut dipengaruhi"),
    (r"\bnapas\s+lepasnya\s+dolar\b", "pelemahan sementara dolar AS"),
    (r"\bmendapat\s+ruang\s+bernapas\s+sementara\b", "menguat terbatas"),
    (r"\bmenahan\s+kebijakan\s+moneter\s+restriktif\b", "mempertahankan suku bunga ketat"),
]

def clean_slop_text(raw):
    if not isinstance(raw, str):
        return raw
    txt = re.sub(r"<think>[\s\S]*?</think>", "", raw, flags=re.IGNORECASE).strip()
    txt = re.sub(r"\*\*|__|###+|```(?:json)?|```", "", txt)
    lines = []
    seen = set()
    for line in txt.splitlines():
        s = re.sub(r"\s+", " ", line).strip()
        if not s:
            continue
        for pat in SLOP_PREFIXES:
            s = re.sub(pat, "", s, flags=re.IGNORECASE).strip()
        for pat, rep in IDIOM_REPAIRS:
            s = re.sub(pat, rep, s, flags=re.IGNORECASE)
        s = re.sub(r"\s+([,.!?;:])", r"\1", s)
        if s and s[0].islower():
            s = s[0].upper() + s[1:]
        norm = s.lower()
        if len(s) > 2 and norm not in seen:
            seen.add(norm)
            lines.append(s)
    return "\n".join(lines).strip()

def clean_slop_payload(obj):
    if isinstance(obj, str):
        return clean_slop_text(obj)
    if isinstance(obj, list):
        return [clean_slop_payload(x) for x in obj]
    if isinstance(obj, dict):
        return {k: clean_slop_payload(v) for k, v in obj.items()}
    return obj\n