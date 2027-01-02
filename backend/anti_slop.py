import re

SYSTEM_RULE = (
    "Gunakan bahasa Indonesia profesional layaknya analis meja trading institusional. "
    "Langsung masuk ke fakta pasar, level harga kunci, dan katalis utama pada kalimat pertama. "
    "Tulis hanya data terverifikasi; jangan mengarang angka, target, atau sumber. "
    "Dilarang memakai pembuka/penutup klise seperti 'Berikut adalah ringkasan', "
    "'Penting untuk dicatat', 'Dalam lanskap pasar', 'Secara keseluruhan', 'Kesimpulannya', "
    "'It is important to note', atau 'In conclusion'. "
    "Dilarang mengeluarkan tag <think>, simbol Markdown (** atau ###), em-dash berlebihan, atau pengulangan kalimat."
)

ANTI_SLOP_SYSTEM_RULE = (
    "Tulis analisis pasar langsung pada inti data, level harga, dan katalis makro "
    "dalam bahasa Indonesia alami tanpa kalimat pembuka atau penutup klise AI."
)

OPENERS = [
    # Buatan sendiri (ID)
    re.compile(r"^(?:berikut(?:\s+ini)?\s+(?:adalah|merupakan)\s+(?:ringkasan|analisis|ulasan|poin(?:-poin)?|gambaran|penjelasan)[^.:\n]*[:.\n]\s*)", re.I),
    re.compile(r"^(?:dalam\s+(?:lanskap|dinamika|kondisi)\s+pasar\s+(?:yang\s+terus\s+berkembang|saat\s+ini|global)[^,.\n]*[,.\n]\s*)", re.I),
    re.compile(r"^(?:penting\s+untuk\s+(?:dicatat|diingat|diketahui)\s+bahwa\s+)", re.I),
    re.compile(r"^(?:perlu\s+(?:dicatat|diingat|digarisbawahi)\s+bahwa\s+)", re.I),
    re.compile(r"^(?:secara\s+(?:keseluruhan|umum|singkat)[,\s]+)", re.I),
    # Inti miqdadbadjuber/anti-slop (opener ID/EN yang sering lolos dari LLM)
    re.compile(r"^(?:berikut\s+adalah|penting\s+untuk\s+dicatat|dalam\s+lanskap\s+pasar|secara\s+keseluruhan|kesimpulannya)[,:\-\s]+", re.I),
    re.compile(r"^(?:tentu(?:\s+saja)?|baik|oke)[,!.:]\s+(?:berikut|ini)\b[^.:\n]*[:.\n]\s*", re.I),
    re.compile(r"^(?:sure|certainly|of\s+course|absolutely)[,!.:]\s*(?:here(?:\s+is|\s+are|'s)\b[^.:\n]*[:.\n]\s*)?", re.I),
    re.compile(r"^(?:here(?:\s+is|\s+are|'s)\s+(?:a|an|the)?\s*(?:quick\s+|brief\s+)?(?:summary|analysis|breakdown|overview)[^.:\n]*[:.\n]\s*)", re.I),
    re.compile(r"^(?:in\s+today'?s\s+(?:ever-evolving|fast-paced|dynamic|volatile)\s+[^,.\n]*[,.\n]\s*)", re.I),
    re.compile(r"^(?:it(?:\s+is|'s)\s+(?:important|worth|crucial)\s+to\s+note\s+that\s+)", re.I),
    re.compile(r"^(?:let'?s\s+(?:dive|delve|break\s+down|take\s+a\s+look)[^.:\n]*[:.\n]\s*)", re.I),
    re.compile(r"^(?:as\s+an\s+ai(?:\s+language\s+model)?[^,.\n]*[,.\n]\s*)", re.I),
    re.compile(r"^(?:overall|in\s+essence|needless\s+to\s+say|tidak\s+dapat\s+dipungkiri\s+bahwa|dapat\s+dikatakan\s+bahwa|pada\s+dasarnya)[,\s]+", re.I),
]

CLOSERS = [
    # Buatan sendiri (ID)
    re.compile(r"(?:\s*(?:kesimpulannya|pada\s+akhirnya|sebagai\s+penutup|dengan\s+demikian|semoga\s+(?:analisis|informasi)\s+ini\s+bermanfaat)(?:[,\s:][^.!?]*)?[.!?]?\s*)$", re.I),
    # Inti miqdadbadjuber/anti-slop (closer EN)
    re.compile(r"(?:\s*(?:in\s+conclusion|to\s+sum\s+up|to\s+summarize|in\s+summary|i\s+hope\s+this\s+(?:helps|analysis\s+helps|is\s+helpful)|let\s+me\s+know\s+if\s+you|feel\s+free\s+to\s+ask)(?:[,\s:][^.!?]*)?[.!?]?\s*)$", re.I),
]

TERM_MAP = [
    (re.compile(r"\bhawkish\s+hold\b", re.I), "sikap hawkish menahan suku bunga"),
    (re.compile(r"\bdovish\s+pivot\b", re.I), "pergeseran dovish"),
    (re.compile(r"\bsafe\s+haven\b", re.I), "aset safe-haven"),
    (re.compile(r"\bprice\s+action\b", re.I), "pergerakan harga"),
    (re.compile(r"\bprofit\s+taking\b", re.I), "aksi ambil untung"),
]


def _strip_markdown(text: str) -> str:
    text = re.sub(r"```[a-z0-9_-]*\n?|```", "", text, flags=re.I)
    text = re.sub(r"^#{1,6}\s+", "", text, flags=re.M)
    text = re.sub(r"\*\*([^*\n]+)\*\*", r"\1", text)
    text = re.sub(r"__([^_\n]+)__", r"\1", text)
    text = re.sub(r"(?<!\*)\*([^\s*\n](?:[^*\n]*?[^\s*\n])?)\*(?!\*)", r"\1", text)
    text = re.sub(r"`([^`\n]+)`", r"\1", text)
    text = re.sub(r"^[ \t]*[-*•]\s+", "• ", text, flags=re.M)
    return text


def clean_anti_slop(raw: str) -> str:
    if not isinstance(raw, str):
        return raw
    text = raw.strip()
    if not text:
        return text

    text = re.sub(r"<think>[\s\S]*?</think>", " ", text, flags=re.I)
    text = re.sub(r"^[\s\S]*?</think>", " ", text, flags=re.I)
    text = _strip_markdown(text)
    text = re.sub(r"\s+(?:[\u2013\u2014]|--)\s+", " ", text).strip()

    for _ in range(2):
        for rx in OPENERS:
            text = rx.sub("", text).lstrip()
        for rx in CLOSERS:
            candidate = rx.sub("", text).rstrip()
            if candidate:
                text = candidate

    for rx, rep in TERM_MAP:
        text = rx.sub(rep, text)

    seen = set()
    clean_lines = []
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped:
            if clean_lines and clean_lines[-1] != "":
                clean_lines.append("")
            continue
        parts = re.split(r"(?<=[.!?])\s+", stripped)
        deduped = []
        for p in parts:
            key = re.sub(r"[^a-z0-9]", "", p.lower())
            if len(key) >= 12 and key in seen:
                continue
            if key:
                seen.add(key)
            deduped.append(p)
        if deduped:
            clean_lines.append(" ".join(deduped))

    text = "\n".join(clean_lines)
    text = re.sub(r"[ \t]{2,}", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()

    if len(text) > 1 and text[0].islower():
        text = text[0].upper() + text[1:]
    return text


def clean_slop_text(text):
    return clean_anti_slop(text)


def clean_slop_payload(payload):
    if isinstance(payload, str):
        return clean_slop_text(payload)
    if isinstance(payload, list):
        return [clean_slop_payload(item) for item in payload]
    if isinstance(payload, dict):
        return {k: clean_slop_payload(v) for k, v in payload.items()}
    return payload
