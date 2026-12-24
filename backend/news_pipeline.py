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
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
from email.utils import parsedate_to_datetime
from pathlib import Path

from nemotron_engine import (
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

    # Support RSS 2.0 (<item>) & Atom (<entry>)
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
            title = html.unescape(clean_text(title_el.text if title_el is not None else ""))
            link = clean_text(link_el.text if link_el is not None else "")
            desc = html.unescape(clean_text(desc_el.text if desc_el is not None else ""))
            pub_raw = clean_text(pub_el.text if pub_el is not None else "")
            source = clean_text(src_el.text if src_el is not None and src_el.text else default_source)
        else:
            ns = "{http://www.w3.org/2005/Atom}"
            title_el = node.find(f"{ns}title") or node.find("title")
            link_el = node.find(f"{ns}link") or node.find("link")
            desc_el = node.find(f"{ns}summary") or node.find(f"{ns}content") or node.find("summary")
            pub_el = node.find(f"{ns}updated") or node.find(f"{ns}published") or node.find("updated")
            title = html.unescape(clean_text(title_el.text if title_el is not None else ""))
            link = link_el.attrib.get("href", "") if link_el is not None else ""
            desc = html.unescape(clean_text(desc_el.text if desc_el is not None else ""))
            pub_raw = clean_text(pub_el.text if pub_el is not None else "")
            source = default_source

        if not title or len(title) < 12:
            continue

        # Bersihkan suffix nama media di belakang judul Google News ("Judul - Reuters")
        if " - " in title and len(title.rsplit(" - ", 1)[1]) <= 36:
            parts = title.rsplit(" - ", 1)
            title = parts[0].strip()
            if source == default_source:
                source = parts[1].strip()

        ts_iso, pub_wib = normalize_pub_time(pub_raw)
        items.append({
            "title": title,
            "link": link,
            "summary": desc,
            "source": source,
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
            return dt_wib.isoformat(), dt_wib.strftime("%d %b • %H:%M WIB")
        except Exception:
            pass
        try:
            dt = datetime.fromisoformat(raw_date.replace("Z", "+00:00"))
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            dt_wib = dt.astimezone(WIB)
            return dt_wib.isoformat(), dt_wib.strftime("%d %b • %H:%M WIB")
        except Exception:
            pass
    return now_wib.isoformat(), now_wib.strftime("%d %b • %H:%M WIB")


def gnews_search(query: str, when: str = "4h", lang: str = "en", country: str = "US", limit: int = 6) -> list[dict]:
    """
    Adaptasi native ranahaani/GNews menggunakan endpoint RSS Google News real-time
    dengan filter jendela waktu ketat (when=2h / 4h).
    """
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
        ("NFP OR \"Non-Farm Payrolls\" OR \"Unemployment Claims\" OR \"Jobless Claims\" OR \"ADP Employment\"", "Tenaga Kerja (NFP/Claims/ADP)"),
        ("CPI OR \"Core CPI\" OR PCE OR \"Core PCE\" OR PPI OR \"Core PPI\"", "Inflasi (CPI/PCE/PPI)"),
        ("US GDP OR \"ISM Manufacturing\" OR \"ISM Services\" OR \"US PMI\"", "Pertumbuhan & Produksi (GDP/PMI/ISM)"),
        ("\"Retail Sales\" OR \"Core Retail Sales\" OR \"Consumer Confidence\"", "Konsumsi (Retail Sales/Confidence)"),
        ("FOMC OR \"FOMC Minutes\" OR \"Federal Reserve\" interest rate", "Kebijakan Moneter (FOMC/Minutes)"),
        ("\"CME Group\" OR FedWatch OR \"rate cut probability\"", "CME Group & FedWatch"),
    ]
    results = []
    for q, pillar in queries:
        batch = gnews_search(q, when="6h", lang="en", country="US", limit=3)
        for item in batch:
            item["pillar"] = pillar
            item["repo_source"] = "ranahaani/GNews"
            results.append(item)
    return results


# 2. REPO: koala73/worldmonitor -> AI #2 Nemotron Lightning (Geopolitik & Safe-Haven Emas)
def collect_ai2_lightning_geopolitics() -> list[dict]:
    feeds = [
        ("https://feeds.bbci.co.uk/news/world/rss.xml", "WorldMonitor • BBC World"),
        ("https://www.aljazeera.com/xml/rss/all.xml", "WorldMonitor • Al Jazeera"),
        ("https://news.google.com/rss/search?q=" + urllib.parse.quote("gold price XAUUSD OR geopolitical conflict OR Strait of Hormuz OR central bank gold when:8h") + "&hl=en&gl=US&ceid=US:en", "WorldMonitor • Geopolitics & Gold"),
    ]
    results = []
    for url, src in feeds:
        try:
            xml_data = fetch_url(url, timeout=10)
            for item in parse_rss_xml(xml_data, default_source=src, limit=5):
                item["pillar"] = "Geopolitik & Safe-Haven XAU/USD"
                item["repo_source"] = "koala73/worldmonitor"
                results.append(item)
        except Exception:
            continue
    return results


# 3. REPO: FreshRSS/FreshRSS -> AI #3 Nemotron Super (Feed Finansial & Yield Lintas Sesi)
def collect_ai3_super_freshrss() -> list[dict]:
    feeds = [
        ("https://www.fxstreet.com/rss/news", "FreshRSS • FXStreet"),
        ("https://www.investing.com/rss/news_25.rss", "FreshRSS • Investing Forex"),
        ("https://www.investing.com/rss/news_1.rss", "FreshRSS • Investing Commodities"),
        ("https://feeds.marketwatch.com/marketwatch/topstories/", "FreshRSS • MarketWatch"),
    ]
    results = []
    for url, src in feeds:
        try:
            xml_data = fetch_url(url, timeout=10)
            for item in parse_rss_xml(xml_data, default_source=src, limit=5):
                item["pillar"] = "Yield Obligasi & Sesi Global"
                item["repo_source"] = "FreshRSS/FreshRSS"
                results.append(item)
        except Exception:
            continue
    return results


# 4. REPO: nichsedge/indoscraping -> AI #4 Nemotron Bolt & Nano (Pasar & Komoditas Indonesia)
def collect_ai4_bolt_indoscraping() -> list[dict]:
    feeds = [
        ("https://www.cnbcindonesia.com/market/rss", "IndoScraping • CNBC Indonesia Market"),
        ("https://www.cnbcindonesia.com/news/rss", "IndoScraping • CNBC Indonesia News"),
        ("https://news.google.com/rss/search?q=" + urllib.parse.quote("harga emas antam OR dolar AS rupiah OR The Fed suku bunga when:8h") + "&hl=id&gl=ID&ceid=ID:id", "IndoScraping • Pasar & Emas ID"),
    ]
    results = []
    for url, src in feeds:
        try:
            xml_data = fetch_url(url, timeout=10)
            for item in parse_rss_xml(xml_data, default_source=src, limit=5):
                item["pillar"] = "Pasar & Komoditas Regional"
                item["repo_source"] = "nichsedge/indoscraping"
                results.append(item)
        except Exception:
            continue
    return results


def _token_set(text: str) -> set[str]:
    words = re.findall(r"[a-z0-9]{3,}", text.lower())
    stop = {"the", "and", "for", "with", "from", "that", "this", "dan", "yang", "untuk", "dari", "pada"}
    return {w for w in words if w not in stop}


def deduplicate_articles(candidates: list[dict], seen_tokens: list[set[str]], max_items: int = 6) -> list[dict]:
    unique = []
    for item in candidates:
        toks = _token_set(item.get("title", ""))
        if not toks:
            continue
        is_dup = False
        for prev in seen_tokens:
            inter = len(toks & prev)
            union = len(toks | prev)
            if union > 0 and (inter / union) >= 0.50:
                is_dup = True
                break
        if is_dup:
            continue
        seen_tokens.append(toks)
        unique.append(item)
        if len(unique) >= max_items:
            break
    return unique


def enrich_model_bucket(items: list[dict], model_role: str, model_name: str) -> list[dict]:
    enriched = []
    for idx, it in enumerate(items, 1):
        sentiment = score_article_sentiment(it.get("title", ""), it.get("summary", ""))
        it["_sentiment"] = sentiment
        concise_summary = summarize_concise_id(it, model_role=model_role)
        uid = hashlib.sha1(f"{model_role}:{it.get('title','')}".encode("utf-8")).hexdigest()[:12]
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
    raw_ai2 = collect_ai2_lightning_geopolitics()
    raw_ai3 = collect_ai3_super_freshrss()
    raw_ai4 = collect_ai4_bolt_indoscraping()

    # Saring duplikasi lintas seluruh 4 slide AI NVIDIA
    seen_tokens: list[set[str]] = []
    bucket_1 = enrich_model_bucket(deduplicate_articles(raw_ai1, seen_tokens, max_items=6), "ultra_550b", "Nemotron Ultra 550B")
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
            "nichsedge/indoscraping"
        ],
        "slides": {
            "nemotron_1_ultra": {
                "title": "Nemotron Ultra 550B",
                "subtitle": "Makro & Bank Sentral (6 Pilar USD/DXY & FedWatch)",
                "repo": "ranahaani/GNews",
                "items": bucket_1
            },
            "nemotron_2_lightning": {
                "title": "Nemotron Lightning",
                "subtitle": "Geopolitik & Safe-Haven Emas (XAU/USD)",
                "repo": "koala73/worldmonitor",
                "items": bucket_2
            },
            "nemotron_3_super": {
                "title": "Nemotron Super",
                "subtitle": "Yield Obligasi & Feed Finansial Lintas Sesi",
                "repo": "FreshRSS/FreshRSS",
                "items": bucket_3
            },
            "nemotron_4_bolt_nano": {
                "title": "Nemotron Bolt & Nano",
                "subtitle": "Pasar & Komoditas Regional Indonesia",
                "repo": "nichsedge/indoscraping",
                "items": bucket_4
            },
            "nemotron_5_consensus": consensus
        },
        "consensus": consensus,
        "items": combined
    }

    latest_news_payload = {
        "slot_key": slot_key,
        "slot_label": slot_label,
        "updated_at_wib": now_wib_str,
        "generatedAtTs": int(__import__("time").time() * 1000),
        "count": len(combined),
        "consensus": consensus,
        "articles": combined,
        "items": combined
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
