import re

SYSTEM_RULE = (
    "Gunakan bahasa Indonesia profesional layaknya analis meja trading institusional. "
    "Langsung masuk ke fakta pasar, level harga kunci, dan katalis utama pada kalimat pertama. "
    "Dilarang memakai pembuka/penutup klise seperti 'Berikut adalah ringkasan', "
    "'Penting untuk dicatat', 'Dalam lanskap pasar', 'Secara keseluruhan', atau 'Kesimpulannya'. "
    "Dilarang mengeluarkan tag <think>, simbol Markdown (** atau ###), atau pengulangan kalimat."
)

OPENERS = [
    re.compile(r"^(?:berikut(?:\s+ini)?\s+(?:adalah|merupakan)\s+(?:ringkasan|analisis|ulasan|poin(?:-poin)?|gambaran|penjelasan)[^:.\n]*[:.\n]\s*)", re.I),
    re.compile(r"^(?:dalam\s+(?:lanskap|dinamika|kondisi)\s+pasar\s+(?:yang\s+terus\s+berkembang|saat\s+ini|global)[^,.\n]*[,.\n]\s*)", re.I),
    re.compile(r"^(?:penting\s+untuk\s+(?:dicatat|diingat|diketahui)\s+bahwa\s+)", re.I),
    re.compile(r"^(?:perlu\s+(?:dicatat|diingat|digarisbawahi)\s+bahwa\s+)", re.I),
    re.compile(r"^(?:secara\s+(?:keseluruhan|umum|singkat)[,\s]+)", re.I),
]

CLOSERS = [
    re.compile(r"(?:\s*(?:kesimpulannya|pada\s+akhirnya|sebagai\s+penutup|dengan\s+demikian|semoga\s+(?:analisis|informasi)\s+ini\s+bermanfaat)[,\s:][^.!?]*[.!?]\s*)$", re.I),
]

TERM_MAP = [
    (re.compile(r"\bhawkish\s+hold\b", re.I), "sikap hawkish menahan suku bunga"),
    (re.compile(r"\bdovish\s+pivot\b", re.I), "pergeseran dovish"),
    (re.compile(r"\bsafe\s+haven\b", re.I), "aset safe-haven"),
    (re.compile(r"\bprice\s+action\b", re.I), "pergerakan harga"),
    (re.compile(r"\bprofit\s+taking\b", re.I), "aksi ambil untung"),
]

def clean_anti_slop(raw: str) -> str:
    if not isinstance(raw, str):
        return raw
    text = raw.strip()
    if not text:
        return text

    text = re.sub(r"<think>[\s\S]*?</think>", " ", text, flags=re.I)
    text = re.sub(r"^[\s\S]*?</think>", " ", text, flags=re.I)
    text = re.sub(r"```[a-z]*\n?|```", "", text, flags=re.I)
    text = re.sub(r"^#{1,6}\s+", "", text, flags=re.M)
    text = re.sub(r"\*\*([^*]+)\*\*", r"\1", text)
    text = re.sub(r"__([^_]+)__", r"\1", text)
    text = re.sub(r"^\s*[-*•]\s+", "• ", text, flags=re.M)

    for _ in range(2):
        for rx in OPENERS:
            text = rx.sub("", text)
        for rx in CLOSERS:
            text = rx.sub("", text)

    for rx, rep in TERM_MAP:
        text = rx.sub(rep, text)

    parts = re.split(r"(?<=[.!?])\s+", text)
    seen = set()
    deduped = []
    for p in parts:
        key = re.sub(r"[^a-z0-9]", "", p.lower())
        if key and key in seen:
            continue
        if key:
            seen.add(key)
        deduped.append(p)

    text = re.sub(r"[ \t]{2,}", " ", re.sub(r"\n{3,}", "\n\n", " ".join(deduped))).strip()
    if len(text) > 1:
        text = text[0].upper() + text[1:]
    return text

ANTI_SLOP_SYSTEM_RULE = (
    "Tulis analisis pasar langsung pada inti data, level harga, dan katalis makro "
    "dalam bahasa Indonesia alami tanpa kalimat pembuka atau penutup klise AI."
)


import re as _re

def clean_slop_text(text):
    if not isinstance(text, str):
        return text
    cleaned = _re.sub(r"<think>[\s\S]*?</think>", "", text, flags=_re.IGNORECASE)
    cleaned = _re.sub(r"[#*`]+", "", cleaned)
    cleaned = _re.sub(
        r"^(?:berikut adalah|penting untuk dicatat|dalam lanskap pasar|secara keseluruhan|kesimpulannya)[,:\s-]+",
        "",
        cleaned.strip(),
        flags=_re.IGNORECASE,
    )
    return _re.sub(r"\s{2,}", " ", cleaned).strip()


def clean_slop_payload(payload):
    if isinstance(payload, str):
        return clean_slop_text(payload)
    if isinstance(payload, list):
        return [clean_slop_payload(item) for item in payload]
    if isinstance(payload, dict):
        return {k: clean_slop_payload(v) for k, v in payload.items()}
    return payload
