#!/usr/bin/env python3
"""
GenZ Forex - Pipeline Berita Real-Time 2 Jam Sekali (4 Repo GitHub -> 5 Slide AI NVIDIA)
1. ranahaani/GNews          -> AI #1 Nemotron Ultra 550B (6 Pilar Makro & FedWatch)
2. koala73/worldmonitor     -> AI #2 Nemotron Lightning (Geopolitik & Safe-Haven Emas)
3. FreshRSS/FreshRSS        -> AI #3 Nemotron Super (Feed Finansial & Yield Lintas Sesi)
4. nichsedge/indoscraping   -> AI #4 Nemotron Bolt & Nano (Pasar & Komoditas Indonesia)
5. Konsensus Gabungan       -> AI #5 All-NVIDIA (Arah Emas & Arah USD Real-Time Hari Ini)
"""

from __future__ import annotations

import hashlib
import html
import json
import re
import ssl
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
from email.utils import parsedate_to_datetime
from pathlib import Path

from nemotron_engine import (
    MACRO_PILLAR_LABELS,
    clean_text,
    detect_macro_pillar,
    score_article_sentiment,
    summarize_concise_id,
    build_realtime_consensus,
)

WIB = timezone(timedelta(hours=7))
ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

USER_AGENT = (
    "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36"
)

_PUBLISHER_HINT = re.compile(
    r"\b(?:News|Times|Post|Journal|Press|Association|Institute|Distributors|Bloomberg|Reuters|CNBC|BBC|FXStreet|Investing|MarketWatch|Yahoo|Forbes|WSJ|FT)\b",
    re.IGNORECASE,
)
_HEADLINE_VERB_GUARD = re.compile(
    r"\b(?:says?|said|rises?|falls?|surges?|drops?|cuts?|hikes?|holds?|eases?|jumps?|beats?|miss(?:es)?|warns?|reports?|signals?|climbs?|slides?|waits?|to|in|on|for)\b|[$%]",
    re.IGNORECASE,
)

_STOPWORDS = {
    "the", "and", "for", "with", "from", "that", "this", "into", "over", "after",
    "amid", "about", "more", "says", "said", "will", "would", "could", "may", "can",
    "new", "now", "has", "have", "had", "are", "was", "were", "its", "out", "off",
    "report", "reports", "dan", "yang", "untuk", "dari", "pada", "dengan", "dalam",
    "atas", "akan", "bisa", "jadi", "ini", "itu", "kata", "ke", "di",
}

_LIGHTNING_ALLOW = re.compile(
    r"(?<!\w)(?:war|wars|strike|strikes|airstrike|airstrikes|missile|missiles|sanctions?|tariffs?|opec|crude|oil|brent|wti|middle\s+east|red\s+sea|hormuz|russia|russian|ukraine|ukrainian|israel|israeli|iran|iranian|china|taiwan|nato|gold|xau|xauusd|safe[\s-]+haven|central\s+bank|fed|geopolit\w*|conflict|crisis|ceasefire|truce|shipping|energy|nuclear|border)(?!\w)",
    re.IGNORECASE,
)
_LIGHTNING_BLOCK = re.compile(
    r"(?<!\w)(?:hollywood|eastwood|schwarzenegger|actor|actress|movie|film|celebrity|obituary|remembers|blizzard|tornado|forecast|weather|premier\s+league|football|soccer|cricket|royal\s+family|music|album|recipe|spacex|starship)(?!\w)",
    re.IGNORECASE,
)
_SUPER_FX_ALLOW = re.compile(
    r"(?<!\w)(?:forex|fx|usd|eur|gbp|jpy|aud|cad|chf|nzd|xau|xauusd|gold|silver|oil|crude|brent|wti|dollar|dxy|yields?|treasury|bond|fed|fomc|ecb|boj|boe|rba|cpi|pce|ppi|nfp|pmi|gdp|inflation|interest\s+rate|rate\s+cut|rate\s+hike|tariffs?)(?!\w)",
    re.IGNORECASE,
)
_SUPER_EQUITY_NOISE = re.compile(
    r"(?<!\w)(?:sk\s+hynix|nvidia|amd|intel|tsmc|semiconductor|ai\s+chip|data\s*center|earnings|ipo|buyback|stock\s+split)(?!\w)",
    re.IGNORECASE,
)
_BOLT_ID_ALLOW = re.compile(
    r"(?<!\w)(?:emas|antam|logam\s+mulia|dolar|usd|rupiah|ihsg|saham|bi|bank\s+indonesia|suku\s+bunga|inflasi|the\s+fed|fed|minyak|komoditas|nikel|batu\s+bara|ekonomi|pasar|obligasi|yield|imbal\s+hasil|kurs|ekspor|impor|apbn|tarif|tariff|china|cpo|sawit|timah|bitcoin|kripto|crypto|bursa|gold)(?!\w)",
    re.IGNORECASE,
)
_BOLT_ID_NOISE = re.compile(
    r"(?<!\w)(?:selebriti|artis|sinetron|gosip|resep|kuliner|wisata|liga\s+inggris|bola|timnas)(?!\w)",
    re.IGNORECASE,
)


def _ssl_ctx():
    return ssl.create_default_context()


def fetch_url(url: str, timeout: int = 12) -> str:
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme.lower() not in ("http", "https") or not parsed.netloc:
        raise ValueError(f"Skema URL tidak diizinkan: {parsed.scheme!r}")
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=timeout, context=_ssl_ctx()) as resp:
        max_bytes = 5 * 1024 * 1024
        raw = resp.read(max_bytes + 1)
        if len(raw) > max_bytes:
            raise ValueError("Respons melebihi batas 5 MB")
        return raw.decode("utf-8", errors="ignore")


def clean_rss_title(raw_title: str, source_name: str = "", default_source: str = "") -> tuple[str, str]:
    """Potong suffix media di ujung judul, termasuk nama publisher panjang."""
    title = (raw_title or "").strip()
    source = (source_name or default_source or "").strip()
    if not title:
        return title, source

    # 1. Jika tag <source> XML tersedia dan berbeda dari default, potong persis tanpa batas panjang
    if source_name and source_name.strip() and source_name.strip() != default_source:
        pat = re.compile(rf"\s[-\u2013\u2014|]\s+{re.escape(source_name.strip())}\s*$", re.IGNORECASE)
        stripped = pat.sub("", title).strip()
        if len(stripped) >= 12:
            return stripped, source_name.strip()

    # 2. Fallback batas diperluas sampai 65 karakter dengan penjaga agar klausa judul tidak ikut terpotong
    m = re.match(r"^(?P<head>.{12,}?)\s[-\u2013\u2014|]\s+(?P<tail>[^|]{2,65})$", title)
    if m:
        head = m.group("head").strip()
        tail = m.group("tail").strip()
        if tail[0].isupper() and (not _HEADLINE_VERB_GUARD.search(tail) or _PUBLISHER_HINT.search(tail)):
            if not source or source == default_source:
                source = tail
            return head, source

    return title, source


def parse_rss_xml(xml_text: str, default_source: str, limit: int = 10) -> list[dict]:
    items = []
    if not xml_text or "<" not in xml_text:
        return items
    if re.search(r"<!\s*(?:DOCTYPE|ENTITY)\b", xml_text, re.IGNORECASE):
        return items
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return items

    nodes = root.findall(".//item")
    is_atom = False
    if not nodes:
        nodes = root.findall(".//{http://www.w3.org/2005/Atom}entry") or root.findall(".//entry")
        is_atom = True

    for node in nodes[:limit]:
        if not is_atom:
            title_el = node.find("title")
            link_el = node.find("link")
            desc_el = node.find("description")
            pub_el = node.find("pubDate")
            src_el = node.find("source")
            raw_title = html.unescape(clean_text(title_el.text if title_el is not None else ""))
            link = clean_text(link_el.text if link_el is not None else "")
            desc = html.unescape(clean_text(desc_el.text if desc_el is not None else ""))
            pub_raw = clean_text(pub_el.text if pub_el is not None else "")
            src_xml = clean_text(src_el.text if src_el is not None and src_el.text else "")
        else:
            ns = "{http://www.w3.org/2005/Atom}"
            title_el = node.find(f"{ns}title") or node.find("title")
            link_el = node.find(f"{ns}link") or node.find("link")
            desc_el = node.find(f"{ns}summary") or node.find(f"{ns}content") or node.find("summary")
            pub_el = node.find(f"{ns}updated") or node.find(f"{ns}published") or node.find("updated")
            raw_title = html.unescape(clean_text(title_el.text if title_el is not None else ""))
            link = link_el.attrib.get("href", "") if link_el is not None else ""
            desc = html.unescape(clean_text(desc_el.text if desc_el is not None else ""))
            pub_raw = clean_text(pub_el.text if pub_el is not None else "")
            src_xml = ""

        if not raw_title or len(raw_title) < 12:
            continue

        title, source = clean_rss_title(raw_title, source_name=src_xml, default_source=default_source)
        if not title or len(title) < 10:
            continue

        ts_iso, pub_wib = normalize_pub_time(pub_raw)
        items.append({
            "title": title,
            "link": link,
            "summary": desc,
            "source": source or default_source,
            "published_at": ts_iso,
            "published_wib": pub_wib,
        })
    return items


def normalize_pub_time(raw_date: str) -> tuple[str, str]:
    now_wib = datetime.now(WIB)
    if raw_date:
        try:
            dt = parsedate_to_datetime(raw_date)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            dt_wib = dt.astimezone(WIB)
            return dt_wib.isoformat(), dt_wib.strftime("%d %b \u2022 %H:%M WIB")
        except Exception:
            pass
        try:
            dt = datetime.fromisoformat(raw_date.replace("Z", "+00:00"))
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            dt_wib = dt.astimezone(WIB)
            return dt_wib.isoformat(), dt_wib.strftime("%d %b \u2022 %H:%M WIB")
        except Exception:
            pass
    return now_wib.isoformat(), now_wib.strftime("%d %b \u2022 %H:%M WIB")


def gnews_search(query: str, when: str = "4h", lang: str = "en", country: str = "US", limit: int = 6) -> list[dict]:
    q_encoded = urllib.parse.quote(f"{query} when:{when}")
    url = f"https://news.google.com/rss/search?q={q_encoded}&hl={lang}&gl={country}&ceid={country}:{lang}"
    try:
        xml_data = fetch_url(url, timeout=10)
        return parse_rss_xml(xml_data, default_source="GNews Macro", limit=limit)
    except Exception:
        return []


# 1. REPO: ranahaani/GNews -> AI #1 Nemotron Ultra 550B (6 Pilar Makro & CME FedWatch)
def collect_ai1_ultra_macro() -> list[dict]:
    queries = [
        ('NFP OR "Non-Farm Payrolls" OR "Unemployment Claims" OR "Jobless Claims" OR "ADP Employment"', "Tenaga Kerja (NFP/Claims/ADP)"),
        ('CPI OR "Core CPI" OR PCE OR "Core PCE" OR PPI OR "Core PPI"', "Inflasi (CPI/PCE/PPI)"),
        ('US GDP OR "ISM Manufacturing" OR "ISM Services" OR "US PMI"', "Pertumbuhan & Produksi (GDP/PMI/ISM)"),
        ('"Retail Sales" OR "Core Retail Sales" OR "Consumer Confidence"', "Konsumsi (Retail Sales/Confidence)"),
        ('FOMC OR "FOMC Minutes" OR "Federal Reserve" interest rate', "Kebijakan Moneter (FOMC/Minutes)"),
        ('"CME Group" OR FedWatch OR "rate cut probability"', "CME Group & FedWatch"),
    ]
    results = []
    for q, pillar in queries:
        batch = gnews_search(q, when="6h", lang="en", country="US", limit=4)
        for item in batch:
            item["pillar"] = pillar
            item["repo_source"] = "ranahaani/GNews"
            results.append(item)
    return results


# 2. REPO: koala73/worldmonitor -> AI #2 Nemotron Lightning (Geopolitik & Safe-Haven Emas)
def collect_ai2_lightning_geopolitics() -> list[dict]:
    feeds = [
        ("https://feeds.bbci.co.uk/news/world/rss.xml", "WorldMonitor \u2022 BBC World"),
        ("https://www.aljazeera.com/xml/rss/all.xml", "WorldMonitor \u2022 Al Jazeera"),
        ("https://news.google.com/rss/search?q=" + urllib.parse.quote("gold price XAUUSD OR geopolitical conflict OR Strait of Hormuz OR central bank gold when:8h") + "&hl=en&gl=US&ceid=US:en", "WorldMonitor \u2022 Geopolitics & Gold"),
    ]
    results = []
    for url, src in feeds:
        try:
            xml_data = fetch_url(url, timeout=10)
            for item in parse_rss_xml(xml_data, default_source=src, limit=10):
                item["pillar"] = "Geopolitik & Safe-Haven XAU/USD"
                item["repo_source"] = "koala73/worldmonitor"
                results.append(item)
        except Exception:
            continue
    return results


# 3. REPO: FreshRSS/FreshRSS -> AI #3 Nemotron Super (Feed Finansial & Yield Lintas Sesi)
def collect_ai3_super_freshrss() -> list[dict]:
    feeds = [
        ("https://www.fxstreet.com/rss/news", "FreshRSS \u2022 FXStreet"),
        ("https://www.investing.com/rss/news_25.rss", "FreshRSS \u2022 Investing Forex"),
        ("https://www.investing.com/rss/news_1.rss", "FreshRSS \u2022 Investing Commodities"),
        ("https://feeds.marketwatch.com/marketwatch/topstories/", "FreshRSS \u2022 MarketWatch"),
    ]
    results = []
    for url, src in feeds:
        try:
            xml_data = fetch_url(url, timeout=10)
            for item in parse_rss_xml(xml_data, default_source=src, limit=8):
                item["pillar"] = "Yield Obligasi & Sesi Global"
                item["repo_source"] = "FreshRSS/FreshRSS"
                results.append(item)
        except Exception:
            continue
    return results


# 4. REPO: nichsedge/indoscraping -> AI #4 Nemotron Bolt & Nano (Pasar & Komoditas Indonesia)
def collect_ai4_bolt_indoscraping() -> list[dict]:
    feeds = [
        ("https://www.cnbcindonesia.com/market/rss", "IndoScraping \u2022 CNBC Indonesia Market"),
        ("https://www.cnbcindonesia.com/news/rss", "IndoScraping \u2022 CNBC Indonesia News"),
        ("https://news.google.com/rss/search?q=" + urllib.parse.quote("harga emas antam OR dolar AS rupiah OR The Fed suku bunga when:8h") + "&hl=id&gl=ID&ceid=ID:id", "IndoScraping \u2022 Pasar & Emas ID"),
    ]
    results = []
    for url, src in feeds:
        try:
            xml_data = fetch_url(url, timeout=10)
            for item in parse_rss_xml(xml_data, default_source=src, limit=8):
                item["pillar"] = "Pasar & Komoditas Regional"
                item["repo_source"] = "nichsedge/indoscraping"
                results.append(item)
        except Exception:
            continue
    return results



_GFXC_STATE_NOISE = re.compile(
    r"(?<!\w)(?:alabama|alaska|arizona|arkansas|california|colorado|florida|georgia|"
    r"idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|michigan|"
    r"minnesota|mississippi|missouri|montana|nebraska|nevada|ohio|oklahoma|oregon|"
    r"pennsylvania|tennessee|texas|utah|vermont|virginia|wisconsin|wyoming)\s+"
    r"(?:jobless|unemployment|initial)\s+claims?|"
    r"(?:california|florida|illinois|michigan|ohio|texas|virginia)\s+sees?\s+"
    r"(?:surge|jump|rise|drop|fall)\s+in\s+(?:jobless|unemployment)\s+claims?",
    re.IGNORECASE,
)
_GFXC_ID_ALLOW = re.compile(
    r"(?<!\w)(?:emas|antam|xau|pegadaian|dolar|usd|rupiah|kurs|the\s+fed|fomc|"
    r"suku\s+bunga|bi\s+rate|inflasi|yield|obligasi|sbn|minyak|brent|wti|"
    r"komoditas|ekspor|impor|nikel|cpo|batu\s+bara|timah|bitcoin|kripto|tarif|gold)(?!\w)",
    re.IGNORECASE,
)
_GFXC_ID_NOISE = re.compile(
    r"(?<!\w)(?:arb\s+saham|ksei|manipulasi\s+saham|akuisisi[\s-]+merger|"
    r"asuransi|jadwal\s+rapat\s+dewan\s+gubernur|selebriti|bola|timnas)(?!\w)",
    re.IGNORECASE,
)

def is_relevant_for_role(item: dict, model_role: str) -> bool:
    blob = f"{item.get('title', '')} {item.get('summary', '')}"
    if model_role == "ultra_550b":
        if _GFXC_STATE_NOISE.search(item.get("title", "")) and not re.search(r"(?<!\w)(?:u\.s\.|national|federal)(?!\w)", item.get("title", ""), re.I):
            return False
        return bool(detect_macro_pillar(blob, allow_default=False))
    if model_role == "lightning":
        if _LIGHTNING_BLOCK.search(blob):
            return False
        return bool(_LIGHTNING_ALLOW.search(blob))
    if model_role == "super":
        if _SUPER_EQUITY_NOISE.search(blob) and not re.search(r"(?<!\w)(?:forex|fx|usd|dxy|yields?|treasury|fed|xau|gold)(?!\w)", blob, re.IGNORECASE):
            return False
        return bool(_SUPER_FX_ALLOW.search(blob))
    if model_role == "bolt_nano":
        if _BOLT_ID_NOISE.search(blob):
            return False
        return bool(_BOLT_ID_ALLOW.search(blob))
    return True


def _normalize_money(text: str) -> str:
    t = text.lower()
    t = re.sub(r"[\u2019']s\b", "", t)
    t = re.sub(r"\$\s*(\d+(?:\.\d+)?)\s*billion\b", r"\1b", t)
    t = re.sub(r"\$\s*(\d+(?:\.\d+)?)\s*million\b", r"\1m", t)
    t = re.sub(r"\$\s*(\d+(?:\.\d+)?)\s*([bmk])\b", r"\1\2", t)
    return t


def _stem_token(tok: str) -> str:
    if len(tok) <= 4:
        return tok
    if tok.endswith("ies") and len(tok) > 5:
        return tok[:-3] + "y"
    for suf in ("ing", "ers", "ion", "ed", "es", "s"):
        if tok.endswith(suf) and len(tok) - len(suf) >= 3:
            return tok[:-len(suf)]
    return tok


def _token_set(text: str) -> set[str]:
    norm = _normalize_money(text or "")
    words = re.findall(r"[a-z0-9]{2,}", norm)
    return {_stem_token(w) for w in words if w not in _STOPWORDS}


def _is_duplicate(toks: set[str], prev: set[str], jaccard_thr: float = 0.35, overlap_thr: float = 0.60) -> bool:
    if not toks or not prev:
        return False
    inter = len(toks & prev)
    if inter == 0:
        return False
    union = len(toks | prev)
    jaccard = inter / union
    overlap = inter / min(len(toks), len(prev))
    return jaccard >= jaccard_thr or (inter >= 3 and overlap >= overlap_thr)


def deduplicate_articles(
    candidates: list[dict],
    seen_tokens: list[set[str]],
    max_items: int | None = 6,
) -> list[dict]:
    unique = []
    for item in candidates:
        toks = _token_set(item.get("title", ""))
        if not toks:
            continue
        if any(_is_duplicate(toks, prev) for prev in seen_tokens):
            continue
        seen_tokens.append(toks)
        unique.append(item)
        if max_items is not None and len(unique) >= max_items:
            break
    return unique


def select_balanced_macro_articles(
    candidates: list[dict],
    seen_tokens: list[set[str]],
    max_items: int = 6,
) -> list[dict]:
    """Pastikan seluruh 6 pilar makro kebagian slot sebelum mengisi sisa slot secara round-robin."""
    pillar_order = [label for label, _ in MACRO_PILLAR_LABELS]
    buckets: dict[str, list[dict]] = {p: [] for p in pillar_order}
    local_seen = list(seen_tokens)

    for item in candidates:
        if not is_relevant_for_role(item, "ultra_550b"):
            continue
        toks = _token_set(item.get("title", ""))
        if not toks or any(_is_duplicate(toks, prev) for prev in local_seen):
            continue
        detected = detect_macro_pillar(f"{item.get('title', '')} {item.get('summary', '')}", allow_default=False)
        pillar = detected or item.get("pillar") or pillar_order[0]
        if pillar not in buckets:
            pillar = pillar_order[0]
        item = {**item, "pillar": pillar}
        buckets[pillar].append(item)
        local_seen.append(toks)

    selected: list[dict] = []
    # Pass 1: 1 berita per pilar makro
    for p in pillar_order:
        if buckets[p] and len(selected) < max_items:
            selected.append(buckets[p].pop(0))

    # Pass 2: isi sisa slot jika ada pilar yang belum punya rilis
    while len(selected) < max_items:
        added = False
        for p in pillar_order:
            if buckets[p] and len(selected) < max_items:
                selected.append(buckets[p].pop(0))
                added = True
        if not added:
            break

    for item in selected:
        seen_tokens.append(_token_set(item.get("title", "")))
    return selected


def enrich_model_bucket(items: list[dict], model_role: str, model_name: str) -> list[dict]:
    enriched = []
    for idx, it in enumerate(items, 1):
        sentiment = score_article_sentiment(it.get("title", ""), it.get("summary", ""))
        it["_sentiment"] = sentiment
        concise_summary = summarize_concise_id(it, model_role=model_role)
        uid = hashlib.sha1(f"{model_role}:{it.get('title', '')}".encode("utf-8")).hexdigest()[:12]
        enriched.append({
            "id": f"gfxc-{model_role}-{uid}",
            "rank": idx,
            "model": model_name,
            "role": model_role,
            "repo": it.get("repo_source", ""),
            "pillar": it.get("pillar") or detect_macro_pillar(it.get("title", "")),
            "title": it.get("title", ""),
            "summary": concise_summary,
            "source": it.get("source", "Market Feed"),
            "url": it.get("link", ""),
            "published_at": it.get("published_at", ""),
            "published_wib": it.get("published_wib", ""),
            "usd_impact": sentiment["usd_tag"],
            "gold_impact": sentiment["gold_tag"],
            "usd_score": sentiment["usd_score"],
            "gold_score": sentiment["gold_score"],
        })
    return enriched


def get_wib_2h_slot() -> tuple[str, str]:
    now_wib = datetime.now(WIB)
    slot_hour = (now_wib.hour // 2) * 2
    next_hour = (slot_hour + 2) % 24
    slot_key = f"{now_wib.strftime('%Y-%m-%d')}_WIB_{slot_hour:02d}"
    slot_label = f"{slot_hour:02d}:00 - {next_hour:02d}:00 WIB"
    return slot_key, slot_label


def run_pipeline() -> None:
    slot_key, slot_label = get_wib_2h_slot()
    now_wib_str = datetime.now(WIB).strftime("%Y-%m-%d %H:%M:%S WIB")

    raw_ai1 = collect_ai1_ultra_macro()
    raw_ai2 = [x for x in collect_ai2_lightning_geopolitics() if is_relevant_for_role(x, "lightning")]
    raw_ai3 = [x for x in collect_ai3_super_freshrss() if is_relevant_for_role(x, "super")]
    raw_ai4 = [x for x in collect_ai4_bolt_indoscraping() if is_relevant_for_role(x, "bolt_nano")]

    seen_tokens: list[set[str]] = []
    bucket_1 = enrich_model_bucket(select_balanced_macro_articles(raw_ai1, seen_tokens, max_items=6), "ultra_550b", "Nemotron Ultra 550B")
    bucket_2 = enrich_model_bucket(deduplicate_articles(raw_ai2, seen_tokens, max_items=5), "lightning", "Nemotron Lightning")
    bucket_3 = enrich_model_bucket(deduplicate_articles(raw_ai3, seen_tokens, max_items=5), "super", "Nemotron Super")
    bucket_4 = enrich_model_bucket(deduplicate_articles(raw_ai4, seen_tokens, max_items=5), "bolt_nano", "Nemotron Bolt & Nano")

    combined = bucket_1 + bucket_2 + bucket_3 + bucket_4
    consensus = build_realtime_consensus(combined, slot_label=slot_label)

    nemotron_payload = {
        "version": "v28-realtime-4repos",
        "slot_key": slot_key,
        "slot_label": slot_label,
        "updated_at_wib": now_wib_str,
        "repos": [
            "ranahaani/GNews",
            "koala73/worldmonitor",
            "FreshRSS/FreshRSS",
            "nichsedge/indoscraping",
        ],
        "slides": {
            "nemotron_1_ultra": {
                "title": "Nemotron Ultra 550B",
                "subtitle": "Makro & Bank Sentral (6 Pilar USD/DXY & FedWatch)",
                "repo": "ranahaani/GNews",
                "items": bucket_1,
            },
            "nemotron_2_lightning": {
                "title": "Nemotron Lightning",
                "subtitle": "Geopolitik & Safe-Haven Emas (XAU/USD)",
                "repo": "koala73/worldmonitor",
                "items": bucket_2,
            },
            "nemotron_3_super": {
                "title": "Nemotron Super",
                "subtitle": "Yield Obligasi & Feed Finansial Lintas Sesi",
                "repo": "FreshRSS/FreshRSS",
                "items": bucket_3,
            },
            "nemotron_4_bolt_nano": {
                "title": "Nemotron Bolt & Nano",
                "subtitle": "Pasar & Komoditas Regional Indonesia",
                "repo": "nichsedge/indoscraping",
                "items": bucket_4,
            },
            "nemotron_5_consensus": consensus,
        },
        "consensus": consensus,
        "items": combined,
    }

    latest_news_payload = {
        "slot_key": slot_key,
        "slot_label": slot_label,
        "updated_at_wib": now_wib_str,
        "generatedAtTs": int(time.time() * 1000),
        "count": len(combined),
        "consensus": consensus,
        "articles": combined,
        "items": combined,
    }

    (DATA_DIR / "nemotron_family.json").write_text(
        json.dumps(nemotron_payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (DATA_DIR / "latest_news.json").write_text(
        json.dumps(latest_news_payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (DATA_DIR / "news.json").write_text(
        json.dumps(latest_news_payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    print(
        f"SUKSES PIPELINE [{slot_key}]: "
        f"AI#1={len(bucket_1)}, AI#2={len(bucket_2)}, AI#3={len(bucket_3)}, AI#4={len(bucket_4)} | "
        f"GOLD={consensus['gold']['verdict']} | USD={consensus['usd']['verdict']}"
    )


if __name__ == "__main__":
    run_pipeline()
