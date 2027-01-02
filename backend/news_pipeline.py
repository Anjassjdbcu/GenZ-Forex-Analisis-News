#!/usr/bin/env python3
"""
GenZ Forex - Pipeline Berita Terintegrasi:
4 Repo GitHub -> Python Fetcher -> Rust Engine (gfxc-news-cli) -> AI NVIDIA NIM (opsional via Secret)
"""

from __future__ import annotations
import hashlib
import html
import json
import os
import re
import ssl
import subprocess
import time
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

import itertools as _itertools

_WIB_MONTH_MAP = {
    "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "mei": 5,
    "jun": 6, "jul": 7, "aug": 8, "agu": 8, "sep": 9,
    "oct": 10, "okt": 10, "nov": 11, "dec": 12, "des": 12,
}

def _is_today_wib_item(item: dict, now_wib=None) -> bool:
    if not isinstance(item, dict):
        return False
    now_wib = now_wib or datetime.now(WIB)
    today = now_wib.date()
    if item.get("is_today_wib") is True:
        return True
    iso = str(item.get("published_iso") or "").strip()
    if iso:
        try:
            dt = datetime.fromisoformat(iso.replace("Z", "+00:00"))
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=WIB)
            return dt.astimezone(WIB).date() == today
        except Exception:
            pass
    pw = str(item.get("published_wib") or "").strip()
    if pw:
        m_iso = re.search(r"(20\d{2})-(\d{2})-(\d{2})", pw)
        if m_iso:
            return (int(m_iso.group(1)), int(m_iso.group(2)), int(m_iso.group(3))) == (today.year, today.month, today.day)
        m_txt = re.search(r"\b(\d{1,2})\s+([A-Za-z]{3})\b", pw)
        if m_txt:
            day = int(m_txt.group(1))
            mon = _WIB_MONTH_MAP.get(m_txt.group(2).lower()[:3], 0)
            if mon:
                return (mon, day) == (today.month, today.day)
    return False

def _enforce_today_wib_bucket(items: list[dict], allow_midnight_fallback: bool = True) -> list[dict]:
    now_wib = datetime.now(WIB)
    today_only = [x for x in (items or []) if _is_today_wib_item(x, now_wib)]
    if today_only:
        return today_only
    if allow_midnight_fallback and now_wib.hour < 4:
        return list(items or [])
    return []

_REALIGN_CONCEPTS = {
    "bitcoin": ("bitcoin", "btc", "kripto", "crypto"),
    "rice": ("rice", "beras", "mangkuk", "bowl"),
    "oil": ("oil", "minyak", "crude", "brent", "wti", "opec"),
    "gold": ("gold", "emas", "xau", "xauusd", "bullion"),
    "silver": ("silver", "perak", "xag"),
    "fed": ("fed", "fomc", "powell", "the fed", "federal reserve"),
    "rate": ("rate", "rates", "suku bunga", "bps", "cut", "cuts", "hike"),
    "inflation": ("inflation", "inflasi", "cpi", "pce", "ppi"),
    "yield": ("yield", "yields", "imbal hasil", "treasury", "obligasi"),
    "dollar": ("dollar", "dolar", "usd", "dxy"),
    "yuan": ("yuan", "yuen", "cny", "cnh", "rmb", "renminbi"),
    "china": ("china", "tiongkok", "beijing"),
    "india": ("india", "rupee", "inr", "rbi"),
    "japan": ("japan", "jepang", "yen", "jpy", "boj"),
    "euro": ("euro", "eur", "eurusd", "ecb"),
    "missile": ("missile", "rudal", "peluru"),
    "cyber": ("cyber", "siber", "hack", "hacker", "serangan siber"),
    "war": ("war", "perang", "conflict", "konflik", "military", "militer", "nato"),
    "trade": ("trade", "perdagangan", "dagang", "tariff", "tarif", "truce", "gencatan"),
    "bank": ("bank", "banking", "perbankan"),
    "europe": ("europe", "eropa", "eu", "nordic", "nordik", "borea"),
    "hormuz": ("hormuz", "iran", "middle east", "timur tengah"),
    "rupiah": ("rupiah", "idr", "bi rate", "bank indonesia"),
    "stock": ("stock", "stocks", "saham", "equity", "equities", "ihsg", "sp500", "nasdaq"),
}

def _concept_tokens(text: str) -> set[str]:
    low = str(text or "").lower()
    toks = set()
    for canon, syns in _REALIGN_CONCEPTS.items():
        for sw in syns:
            if re.search(rf"\b{re.escape(sw)}\b", low):
                toks.add(canon)
                break
    for num in re.findall(r"\b(?:202[4-9]|203\d)\b", low):
        toks.add(f"yr_{num}")
    return toks

def _realign_mismatched_summaries(items: list[dict]) -> int:
    n = len(items or [])
    if n < 2 or n > 7:
        return 0
    sums = [str(it.get("summary") or "") for it in items]
    if not all(sums):
        return 0
    t_toks = [_concept_tokens(it.get("title") or "") for it in items]
    s_toks = [_concept_tokens(sm) for sm in sums]
    if not any(t_toks) or not any(s_toks):
        return 0
    score = [[0] * n for _ in range(n)]
    for i in range(n):
        for j in range(n):
            inter = t_toks[i] & s_toks[j]
            score[i][j] = sum(3 if tok.startswith("yr_") else 2 for tok in inter)
    id_score = sum(score[i][i] for i in range(n))
    best_perm = tuple(range(n))
    best_score = id_score
    for perm in _itertools.permutations(range(n)):
        sc = sum(score[i][perm[i]] for i in range(n))
        if sc > best_score:
            best_score = sc
            best_perm = perm
    if best_perm != tuple(range(n)) and best_score >= id_score + 3:
        new_sums = [sums[best_perm[i]] for i in range(n)]
        swapped = sum(1 for i in range(n) if best_perm[i] != i)
        for i in range(n):
            items[i]["summary"] = new_sums[i]
        return swapped
    return 0

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
RUST_CLI = ROOT / "rust" / "target" / "release" / "gfxc-news-cli"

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


def normalize_pub_time(raw_date: str) -> tuple[str, str]:
    now_wib = datetime.now(WIB)
    if raw_date:
        for parser in (
            lambda s: parsedate_to_datetime(s),
            lambda s: datetime.fromisoformat(s.replace("Z", "+00:00")),
        ):
            try:
                dt = parser(raw_date)
                if dt.tzinfo is None:
                    dt = dt.replace(tzinfo=timezone.utc)
                dt_wib = dt.astimezone(WIB)
                return dt_wib.isoformat(), dt_wib.strftime("%d %b • %H:%M WIB")
            except Exception:
                continue
    return now_wib.isoformat(), now_wib.strftime("%d %b • %H:%M WIB")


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
        src_el = None
        if not is_atom:
            title_el = node.find("title")
            link_el = node.find("link")
            desc_el = node.find("description")
            content_el = node.find("{http://purl.org/rss/1.0/modules/content/}encoded")
            media_desc_el = node.find("{http://search.yahoo.com/mrss/}description")
            pub_el = node.find("pubDate")
            src_el = node.find("source")
            title = html.unescape(clean_text(title_el.text if title_el is not None else ""))
            link = clean_text(link_el.text if link_el is not None else "")
            _d_list = [
                html.unescape(clean_text(_el.text if _el is not None else ""))
                for _el in (content_el, desc_el, media_desc_el)
            ]
            desc = max(_d_list, key=len) if _d_list else ""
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

        if not title or len(title) < 14:
            continue

        is_gnews_style = (src_el is not None and bool(src_el.text)) or default_source in (
            "GNews Macro",
            "WorldMonitor • Geopolitics & Gold",
            "IndoScraping • Pasar & Emas ID",
        )
        if is_gnews_style and " - " in title and len(title.rsplit(" - ", 1)[1]) <= 36:
            parts = title.rsplit(" - ", 1)
            title = parts[0].strip()
            if source == default_source:
                source = parts[1].strip()

        ts_iso, pub_wib = normalize_pub_time(pub_raw)
        _is_today_wib = False
        try:
            age_hours = (datetime.now(WIB) - datetime.fromisoformat(ts_iso)).total_seconds() / 3600.0
            _now_wib = datetime.now(WIB)
            _pub_wib_dt = datetime.fromisoformat(ts_iso).astimezone(WIB)
            _is_today_wib = (_pub_wib_dt.date() == _now_wib.date())
            if not _is_today_wib and (_now_wib.hour >= 4 or age_hours > 12.0):
                continue
            if age_hours > 36.0:
                continue
        except Exception:
            pass
        items.append({
            "title": title,
            "url": link,
            "summary": desc,
            "source": source,
            "published_at": ts_iso,
            "published_wib": pub_wib,
            "published_iso": ts_iso,
            "is_today_wib": _is_today_wib,
        })
    return items


def gnews_search(query: str, when: str = "6h", lang: str = "en", country: str = "US", limit: int = 5) -> list[dict]:
    q_encoded = urllib.parse.quote(f"{query} when:{when}")
    url = f"https://news.google.com/rss/search?q={q_encoded}&hl={lang}&gl={country}&ceid={country}:{lang}"
    try:
        return parse_rss_xml(fetch_url(url, timeout=10), default_source="GNews Macro", limit=limit)
    except Exception as exc:
        print(f"WARN: GNews gagal ({query[:45]}): {type(exc).__name__} ({exc})")
        return []


def collect_all_repos() -> list[dict]:
    all_raw: list[dict] = []
    _s1_crypto_block_re = re.compile(
        r"\b(bitcoin|btc|ethereum|eth|crypto|cryptocurrency|altcoin|solana|xrp|dogecoin|blockchain|defi|binance|coinbase)\b",
        re.I,
    )

    def _no_parens(text: str) -> str:
        t = re.sub(r"\s*\(([^)]*)\)\s*", r" \1 ", str(text or ""))
        t = re.sub(r"[()]", "", t)
        return re.sub(r"\s{2,}", " ", t).strip()

    # 1. ranahaani/GNews -> ultra_550b (Makro Ekonomi Dunia, FedWatch, The Fed & Arah Emas)
    macro_queries = [
        ('"Non-Farm Payrolls" OR "initial jobless claims" OR "US weekly jobless claims" OR "ADP Employment"', "Tenaga Kerja NFP, Claims & ADP"),
        ('"US CPI" OR "Core CPI" OR "Core PCE" OR "US PPI" OR "US inflation"', "Inflasi CPI, PCE & PPI"),
        ('"US GDP" OR "ISM Manufacturing" OR "ISM Services" OR "US PMI"', "Pertumbuhan & Produksi GDP, PMI & ISM"),
        ('"US Retail Sales" OR "Core Retail Sales" OR "Consumer Confidence"', "Konsumsi Retail Sales & Confidence"),
        ('"FOMC" OR "FOMC Minutes" OR "Federal Reserve" "interest rate"', "Kebijakan Moneter FOMC & Minutes"),
        ('"CME Group" OR "FedWatch" OR "rate cut probability"', "CME Group & FedWatch"),
        ('"gold price" OR "XAUUSD" ("Federal Reserve" OR "Fed" OR "DXY" OR "yield")', "Arah Emas XAU/USD & The Fed"),
    ]
    for q, pillar in macro_queries:
        for it in gnews_search(q, when="8h", lang="en", country="US", limit=4):
            _txt1 = f"{it.get('title', '')} {it.get('summary', '')}"
            if _s1_crypto_block_re.search(_txt1):
                continue
            it["title"] = _no_parens(it.get("title", ""))
            it.update({"bucket": "ultra_550b", "repo": "ranahaani/GNews", "pillar_hint": _no_parens(pillar)})
            all_raw.append(it)

    # 2. FreshRSS/FreshRSS + Crypto Global -> lightning (FXStreet, Forex, Yield, The Fed & Crypto Global)
    fx_crypto_feeds = [
        ("https://www.fxstreet.com/rss/news", "FreshRSS · FXStreet", "FXStreet & Mata Uang Dunia"),
        ("https://www.investing.com/rss/news_25.rss", "FreshRSS · Investing Forex", "Forex & Yield Obligasi"),
        ("https://feeds.marketwatch.com/marketwatch/topstories/", "FreshRSS · MarketWatch", "Yield, The Fed & Pasar Global"),
        ("https://news.google.com/rss/search?q=" + urllib.parse.quote('("EURUSD" OR "USDJPY" OR "GBPUSD" OR "forex" OR "Treasury yield") ("Federal Reserve" OR "Fed" OR "ECB" OR "BOJ" OR "DXY") when:10h') + "&hl=en&gl=US&ceid=US:en", "FreshRSS · Forex & Yield", "Forex, Yield & Keputusan The Fed"),
        ("https://news.google.com/rss/search?q=" + urllib.parse.quote('("Bitcoin" OR "Ethereum" OR "crypto market") (surge OR rally OR drop OR selloff OR crash OR ETF OR "Fed" OR yield) when:10h') + "&hl=en&gl=US&ceid=US:en", "FreshRSS · Crypto Global", "Crypto Global & Dampak Pasar"),
    ]
    for url, src, pillar in fx_crypto_feeds:
        try:
            for it in parse_rss_xml(fetch_url(url, timeout=10), default_source=src, limit=6):
                it["title"] = _no_parens(it.get("title", ""))
                it.update({"bucket": "lightning", "repo": "FreshRSS/FreshRSS", "pillar_hint": _no_parens(pillar)})
                all_raw.append(it)
        except Exception as exc:
            print(f"WARN: feed gagal ({src}): {type(exc).__name__} ({exc})")
            continue

    # 3. koala73/worldmonitor + Oil + Ekonomi Global -> super (Geopolitik, Oil & Ekonomi Global)
    geo_oil_feeds = [
        ("https://feeds.bbci.co.uk/news/world/rss.xml", "WorldMonitor · BBC World", "Geopolitik & Ekonomi Global"),
        ("https://www.aljazeera.com/xml/rss/all.xml", "WorldMonitor · Al Jazeera", "Geopolitik & Konflik Global"),
        ("https://www.investing.com/rss/news_1.rss", "WorldMonitor · Investing Oil & Commodities", "Oil Dunia & Komoditas"),
        ("https://news.google.com/rss/search?q=" + urllib.parse.quote('("crude oil" OR "Brent" OR "WTI" OR "OPEC") (surge OR rise OR drop OR fall OR supply OR sanctions) when:10h') + "&hl=en&gl=US&ceid=US:en", "WorldMonitor · Oil Dunia", "Naik Turun Oil Dunia"),
        ("https://news.google.com/rss/search?q=" + urllib.parse.quote('(geopolitical OR "Strait of Hormuz" OR Iran OR Ukraine OR China OR tariff OR "global economy" OR "Bank Indonesia" OR Rupiah) (oil OR gold OR dollar OR market OR economy) when:10h') + "&hl=en&gl=US&ceid=US:en", "WorldMonitor · Geopolitik & Makro Global", "Geopolitik, Oil & Ekonomi Global"),
    ]
    for url, src, pillar in geo_oil_feeds:
        try:
            for it in parse_rss_xml(fetch_url(url, timeout=10), default_source=src, limit=6):
                it["title"] = _no_parens(it.get("title", ""))
                it.update({"bucket": "super", "repo": "koala73/worldmonitor", "pillar_hint": _no_parens(pillar)})
                all_raw.append(it)
        except Exception as exc:
            print(f"WARN: feed gagal ({src}): {type(exc).__name__} ({exc})")
            continue

    # 4. Feed regional terfilter untuk sintesis Slide 4 & 5
    _id_market_re = re.compile(
        r"\b(rupiah|idr|usd/idr|dolar\s*as|dxy|emas|gold|xau|minyak|oil|brent|wti|opec|geopolitik|perang|konflik|tarif|forex|kurs|mata\s*uang|crypto|kripto|bitcoin|btc|bank\s*indonesia|bi\s*rate|suku\s*bunga|inflasi|the\s*fed|fomc|fedwatch|yield|obligasi|ekonomi\s*global|cadangan\s*devisa)\b",
        re.I,
    )
    _id_junk_re = re.compile(
        r"\b(uang\s*palsu|kriminal|polri|polisi|penipuan|korupsi|kpk|begal|narkoba|pembunuhan|kecelakaan|artis|seleb|gosip|sepak\s*bola|pilkada|pemilu|banjir|gempa)\b",
        re.I,
    )
    id_feeds = [
        ("https://www.cnbcindonesia.com/market/rss", "IndoScraping · CNBC Indonesia Market"),
        ("https://news.google.com/rss/search?q=" + urllib.parse.quote('rupiah OR "USD/IDR" OR "harga emas" OR "minyak dunia" OR "BI Rate" OR "inflasi" OR "dolar AS" OR "bitcoin" when:12h') + "&hl=id&gl=ID&ceid=ID:id", "IndoScraping · Pasar, Emas, Oil & Rupiah"),
    ]
    for url, src in id_feeds:
        try:
            for it in parse_rss_xml(fetch_url(url, timeout=10), default_source=src, limit=8):
                _check_txt = f"{it.get('title', '')} {it.get('summary', '')}"
                if _id_market_re.search(_check_txt) and not _id_junk_re.search(_check_txt) and not _is_crime_or_junk(it):
                    it.update({"bucket": "bolt_nano", "repo": "nichsedge/indoscraping", "pillar_hint": "Sintesis Regional Tersaring"})
                    all_raw.append(it)
        except Exception as exc:
            print(f"WARN: feed gagal ({src}): {type(exc).__name__} ({exc})")
            continue

    return all_raw


def run_rust_engine(raw_articles: list[dict], slot_key: str, slot_label: str, updated_at_wib: str) -> dict | None:
    if not RUST_CLI.exists() or not os.access(RUST_CLI, os.X_OK):
        return None
    payload = {
        "slot_key": slot_key,
        "slot_label": slot_label,
        "updated_at_wib": updated_at_wib,
        "articles": raw_articles,
    }
    try:
        proc = subprocess.run(
            [str(RUST_CLI)],
            input=json.dumps(payload, ensure_ascii=False),
            text=True,
            capture_output=True,
            timeout=25,
            check=True,
        )
        return json.loads(proc.stdout)
    except Exception as exc:
        err_detail = (getattr(exc, "stderr", "") or "").strip()[:300]
        print(f"WARN: Rust CLI gagal, fallback ke Python strict ({exc}) {err_detail}")
        return None


def fallback_python_engine(raw_articles: list[dict], slot_key: str, slot_label: str, updated_at_wib: str) -> dict:
    buckets = {"ultra_550b": [], "lightning": [], "super": [], "bolt_nano": []}
    caps = {"ultra_550b": 6, "lightning": 5, "super": 5, "bolt_nano": 5}
    names = {
        "ultra_550b": "Nemotron Ultra 550B",
        "lightning": "Nemotron Lightning",
        "super": "Nemotron Super",
        "bolt_nano": "NVIDIA Nemotron Bolt & Nano",
    }
    stop_words = {
        "the", "and", "for", "with", "from", "that", "this", "are", "was", "were",
        "will", "has", "have", "had", "into", "over", "after", "before", "amid",
        "dan", "yang", "untuk", "dari", "pada", "ini", "itu", "akan", "atau", "saat",
    }
    noise_re = re.compile(
        r"\b(flight chaos|flood warnings?|tornado|blizzard|storms bring|hurricane warning|football|soccer|premier league|champions league|nba|nfl|mlb|ufc|celebrity|box office|movie review|concert|horoscope|lottery|recipe)\b",
        re.I,
    )
    rel_re = re.compile(
        r"\b(xau|xauusd|gold|bullion|emas|antam|dxy|dollar|dolar|usd|rupiah|idr|eurusd|gbpusd|usdjpy|forex|fed|fomc|powell|federal reserve|interest rates?|rate cut|rate hike|suku bunga|fedwatch|cme|cpi|pce|ppi|nfp|payrolls?|jobless claims|unemployment|gdp|pmi|ism|retail sales|inflation|inflasi|treasury|yields?|bonds?|ecb|boj|boe|bank indonesia|bi rate|oil|crude|brent|wti|opec|minyak|hormuz|red sea|safe haven|geopolitical|sanctions?|tariffs?|missile|airstrike|bitcoin|btc|crypto|kripto|hawkish|dovish)\b",
        re.I,
    )
    seen: list[set[str]] = []
    dropped_dup = 0
    dropped_irrel = 0
    for it in raw_articles:
        b = it.get("bucket", "bolt_nano")
        if b not in buckets or len(buckets[b]) >= caps[b]:
            continue
        title_clean = clean_text(it.get("title", ""))
        sum_clean = clean_text(it.get("summary", ""))
        blob = f"{title_clean} {sum_clean}"
        if len(title_clean) < 14 or noise_re.search(title_clean) or not rel_re.search(blob):
            dropped_irrel += 1
            continue
        toks = {t for t in re.findall(r"[a-z0-9]{3,}", title_clean.lower()) if t not in stop_words}
        if not toks:
            dropped_irrel += 1
            continue
        if any(len(toks & p) / max(1, len(toks | p)) >= 0.46 for p in seen):
            dropped_dup += 1
            continue
        seen.append(toks)
        s = score_article_sentiment(title_clean, sum_clean)
        it["_sentiment"] = s
        pillar = detect_macro_pillar(f"{it.get('title','')} {it.get('summary','')}")
        uid = hashlib.sha1(f"{b}:{it.get('title','')}".encode("utf-8")).hexdigest()[:12]
        buckets[b].append({
            "id": f"gfxc-{b}-{uid}",
            "rank": len(buckets[b]) + 1,
            "model": names[b],
            "role": b,
            "repo": it.get("repo", ""),
            "pillar": pillar,
            "impact": pillar,
            "currency": f"{s['usd_tag']} • {s['gold_tag']}",
            "title": it.get("title", ""),
            "summary": summarize_concise_id(it, b),
            "source": it.get("source", "Market Feed"),
            "url": it.get("url", ""),
            "published_at": it.get("published_at", ""),
            "published_wib": it.get("published_wib", ""),
            "published_iso": it.get("published_iso", ""),
            "is_today_wib": bool(it.get("is_today_wib", False)),
            "usd_impact": s["usd_tag"],
            "gold_impact": s["gold_tag"],
            "usd_score": s["usd_score"],
            "gold_score": s["gold_score"],
            "engine": "python-strict-fallback",
        })
    # Pengisian ulang dinamis berita HARI INI (WIB) agar Slide 1-4 tidak pernah kosong atau basi
    _today_queries = {
        "ultra_550b": (
            [
                ('Federal Reserve OR FOMC OR FedWatch OR "US CPI" OR "US NFP" OR "interest rate" OR DXY', "12h", "en", "US"),
                ('("gold price" OR XAUUSD) ("Federal Reserve" OR Fed OR DXY OR yield)', "12h", "en", "US"),
                ('The Fed OR FedWatch OR inflasi AS OR suku bunga AS OR arah emas', "1d", "id", "ID"),
            ],
            "ranahaani/GNews", "Makro Ekonomi Dunia, FedWatch, The Fed & Emas", "Nemotron Ultra 550B",
        ),
        "lightning": (
            [
                ('EURUSD OR USDJPY OR GBPUSD OR forex OR "Treasury yield" OR FXStreet', "12h", "en", "US"),
                ('(Bitcoin OR Ethereum OR "crypto market") (surge OR rally OR drop OR selloff OR ETF OR Fed OR yield)', "12h", "en", "US"),
                ('nilai tukar forex OR imbal hasil obligasi OR Bitcoin kripto global', "1d", "id", "ID"),
            ],
            "FreshRSS/FreshRSS", "FXStreet, Forex, Yield Obligasi & Crypto Global", "Nemotron Lightning",
        ),
        "super": (
            [
                ('"crude oil" OR Brent OR WTI OR OPEC OR geopolitical OR "Strait of Hormuz" OR Iran OR Ukraine', "12h", "en", "US"),
                ('"global economy" OR tariff OR China OR "Bank Indonesia" OR Rupiah', "12h", "en", "US"),
                ('geopolitik OR harga minyak dunia OR ekonomi global OR konflik global', "1d", "id", "ID"),
            ],
            "koala73/worldmonitor", "Geopolitik, Oil Dunia & Ekonomi Global", "Nemotron Super",
        ),
        "bolt_nano": (
            [
                ('rupiah OR "USD/IDR" OR "BI Rate" OR inflasi OR "dolar AS" OR "minyak dunia" OR "harga emas"', "12h", "id", "ID"),
                ('Bank Indonesia OR nilai tukar rupiah OR The Fed OR geopolitik pasar OR bitcoin', "12h", "id", "ID"),
            ],
            "nichsedge/indoscraping", "Sintesis Regional Tersaring", "Nemotron Bolt & Nano",
        ),
    }
    _seen_all_t = {re.sub(r"[^a-z0-9]+", " ", str(x.get("title") or "").lower()).strip()[:64] for _l in buckets.values() for x in _l}
    for _bk, (_qlist, _repo, _pillar, _mlabel) in _today_queries.items():
        buckets[_bk] = _enforce_today_wib_bucket(buckets.get(_bk) or [], allow_midnight_fallback=True)
        _cap = int(caps.get(_bk, 5))
        if len(buckets[_bk]) < _cap:
            for _qstr, _when, _lang, _country in _qlist:
                if len(buckets[_bk]) >= _cap:
                    break
                try:
                    _fresh = gnews_search(_qstr, when=_when, lang=_lang, country=_country, limit=10)
                except Exception:
                    _fresh = []
                for _fit in _fresh:
                    if len(buckets[_bk]) >= _cap:
                        break
                    if "_is_crime_or_junk" in globals() and _is_crime_or_junk(_fit):
                        continue
                    if not _is_today_wib_item(_fit) and datetime.now(WIB).hour >= 4:
                        continue
                    _tk = re.sub(r"[^a-z0-9]+", " ", str(_fit.get("title") or "").lower()).strip()[:64]
                    if not _tk or _tk in _seen_all_t:
                        continue
                    _seen_all_t.add(_tk)
                    _fit.update({
                        "bucket": _bk,
                        "repo": _repo,
                        "pillar_hint": _pillar,
                        "model_label": _mlabel,
                        "excerpt": _fit.get("excerpt") or _fit.get("summary") or "",
                        "summary": _fit.get("summary") or "",
                    })
                    buckets[_bk].append(_fit)
        buckets[_bk].sort(key=lambda x: str(x.get("published_iso") or ""), reverse=True)
        buckets[_bk] = buckets[_bk][:_cap]
    combined = buckets["ultra_550b"] + buckets["lightning"] + buckets["super"] + buckets["bolt_nano"]
    return {
        "slot_key": slot_key,
        "slot_label": slot_label,
        "updated_at_wib": updated_at_wib,
        **buckets,
        "combined": combined,
        "consensus": build_realtime_consensus(combined, slot_label),
        "stats": {
            "engine": "python-strict-fallback",
            "raw_count": len(raw_articles),
            "accepted_count": len(combined),
            "dropped_irrelevant": dropped_irrel,
            "dropped_duplicate": dropped_dup,
            "bucket_counts": {k: len(v) for k, v in buckets.items()},
        },
    }


def _load_nvidia_keys_from_supabase() -> list[str]:
    """Fallback: baca key NVIDIA (nvapi-...) dari Supabase public.ai_keys/api_keys memakai Service Role Key."""
    sb_url = (os.environ.get("SUPABASE_URL") or "").strip().rstrip("/")
    sb_key = (os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
    if not sb_url or not sb_key:
        return []
    found: list[str] = []
    seen: set[str] = set()
    headers = {
        "apikey": sb_key,
        "Authorization": f"Bearer {sb_key}",
        "Accept": "application/json",
    }
    inactive_states = {"inactive", "disabled", "revoked", "banned", "deleted", "paused"}
    for table in ("ai_keys", "api_keys"):
        url = f"{sb_url}/rest/v1/{table}?select=*"
        req = urllib.request.Request(url, headers=headers, method="GET")
        try:
            with urllib.request.urlopen(req, timeout=15, context=_ssl_ctx()) as resp:
                rows = json.loads(resp.read().decode("utf-8", errors="ignore"))
        except Exception as exc:
            code = getattr(exc, "code", None)
            tag = f"HTTP {code}" if code else type(exc).__name__
            print(f"INFO: skip tabel Supabase {table} ({tag})")
            continue
        if not isinstance(rows, list):
            continue
        tbl_count = 0
        for row in rows:
            if not isinstance(row, dict):
                continue
            if row.get("is_active") is False or row.get("enabled") is False or row.get("active") is False:
                continue
            status = str(row.get("status") or "").strip().lower()
            if status in inactive_states:
                continue
            for v in row.values():
                if not isinstance(v, str):
                    continue
                for tok in re.findall(r"nvapi-[A-Za-z0-9_-]{20,}", v):
                    if tok not in seen:
                        seen.add(tok)
                        found.append(tok)
                        tbl_count += 1
        if tbl_count:
            print(f"INFO: memuat {tbl_count} key NVIDIA aktif dari Supabase ({table}).")
    if not found:
        print("WARN: tabel Supabase ai_keys/api_keys tidak berisi key nvapi-... aktif (cek apakah key hanya ada di Edge Function Secrets).")
    return found


_CRIME_JUNK_RE = re.compile(
    r"(?:\buang\s+palsu\b|\bdolar\s+palsu\b|\brupiah\s+palsu\b|\bbareskrim\b|\bpolri\b|\bpolda\b|\bpolres\b"
    r"|\bkriminal\b|\btangkap\s+jaringan\b|\bpengedar\b|\bnarkoba\b|\bpembunuhan\b|\bpencurian\b"
    r"|\bpenipuan\b|\btersangka\b|\bterdakwa\b|\bkejaksaan\b|\bkorupsi\b|\bkecelakaan\b|\bkebakaran\b"
    r"|\bgempa\s+bumi\b|\bbanjir\b|\bselebriti\b|\bartis\b|\bsepak\s+bola\b|\btimnas\b|\bpersib\b|\bpersija\b"
    r"|\bpilkada\b|\bpemilu\b|\blowongan\s+kerja\b|\bresep\s+|\bhoroskop\b|\bzodiak\b"
    r"|^\s*(?:foto|video|infografis)\s*:)",
    re.I,
)

_GOOGLE_BOILERPLATE_RE = re.compile(
    r"(?:comprehensive up-to-date news coverage|aggregated from sources all over the world"
    r"|enable javascript|please turn on javascript|access denied|just a moment|cloudflare"
    r"|we use cookies|accept cookies|subscribe to continue|sign in to read|log in to continue"
    r"|page not found|403 forbidden|404 not found)",
    re.I,
)


def _norm_alnum(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", str(text or "").lower()).strip()


def _is_crime_or_junk(item: dict) -> bool:
    return bool(_CRIME_JUNK_RE.search(str(item.get("title") or "")))


def _is_redundant_excerpt(title: str, excerpt: str, source: str = "") -> bool:
    ex = str(excerpt or "").strip()
    if len(ex) < 50 or _GOOGLE_BOILERPLATE_RE.search(ex):
        return True
    nt = _norm_alnum(title)
    ne = _norm_alnum(ex)
    if not ne:
        return True
    ns = _norm_alnum(re.sub(r"^(?:FreshRSS|IndoScraping|GNews|WorldMonitor)\s*[-•|:]\s*", "", source, flags=re.I))
    if ns and ne.endswith(ns):
        ne = ne[: -len(ns)].strip()
    if ne == nt or ne in nt:
        return True
    t_toks = set(nt.split())
    e_toks = set(ne.split())
    if e_toks and len(e_toks - t_toks) <= 3:
        return True
    if len(ne) <= int(len(nt) * 1.18) and t_toks and len(t_toks & e_toks) / max(1, len(t_toks)) >= 0.72:
        return True
    return False


def _extract_html_excerpt(raw_html: str) -> str:
    if not raw_html:
        return ""
    cands: list[str] = []
    meta_pats = (
        r'<meta[^>]+property=["\']og:description["\'][^>]+content=["\']([^"\']+)["\']',
        r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:description["\']',
        r'<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']+)["\']',
        r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+name=["\']description["\']',
        r'<meta[^>]+name=["\']twitter:description["\'][^>]+content=["\']([^"\']+)["\']',
    )
    for pat in meta_pats:
        m = re.search(pat, raw_html, flags=re.I)
        if m:
            txt = html.unescape(clean_text(m.group(1)))
            if len(txt) >= 65 and not _GOOGLE_BOILERPLATE_RE.search(txt):
                cands.append(txt)
                break
    cleaned_html = re.sub(r"<(script|style|noscript|header|footer|nav|aside)[^>]*>[\s\S]*?</\1>", " ", raw_html, flags=re.I)
    paras: list[str] = []
    for pm in re.finditer(r"<p[^>]*>([\s\S]*?)</p>", cleaned_html, flags=re.I):
        pt = html.unescape(clean_text(pm.group(1)))
        if len(pt) < 75 or _GOOGLE_BOILERPLATE_RE.search(pt):
            continue
        if re.search(r"(?:copyright|all rights reserved|hak cipta|redaksi|baca juga|simak juga|ikuti kami)", pt, re.I):
            continue
        if pt not in paras:
            paras.append(pt)
        if sum(len(x) for x in paras) >= 520 or len(paras) >= 3:
            break
    if paras:
        joined = " ".join(paras)
        if len(joined) >= len(cands[0] if cands else ""):
            cands.insert(0, joined)
    return (cands[0] if cands else "")[:650].strip()


def _fetch_article_excerpt(url: str, timeout: int = 5) -> str:
    if not url or not url.startswith(("http://", "https://")):
        return ""
    if "news.google.com/rss/articles/" in url:
        return ""
    try:
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36",
                "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
                "Accept-Language": "id,en;q=0.9",
            },
        )
        with urllib.request.urlopen(req, timeout=timeout, context=_ssl_ctx()) as resp:
            ctype = str(resp.headers.get("Content-Type") or "").lower()
            if ctype and "html" not in ctype and "xml" not in ctype and "text" not in ctype:
                return ""
            raw = resp.read(140_000).decode("utf-8", errors="ignore")
            return _extract_html_excerpt(raw)
    except Exception:
        return ""


def _enrich_raw_excerpts(raw_articles: list[dict], target_items: list[dict]) -> None:
    by_url: dict[str, dict] = {}
    by_title: dict[str, dict] = {}
    for ra in raw_articles:
        u = str(ra.get("url") or "").strip()
        if u:
            by_url[u] = ra
        nt = _norm_alnum(ra.get("title") or "")
        if nt:
            by_title[nt] = ra

    need_fetch: list[dict] = []
    for it in target_items:
        u = str(it.get("url") or "").strip()
        nt = _norm_alnum(it.get("title") or "")
        src = str(it.get("source") or "")
        ra = by_url.get(u) or by_title.get(nt)
        raw_desc = str((ra or {}).get("summary") or "").strip()
        if raw_desc and not _is_redundant_excerpt(it.get("title") or "", raw_desc, src):
            it["raw_excerpt"] = raw_desc[:1200].strip()
            it["excerpt_status"] = "rss"
        else:
            it["raw_excerpt"] = ""
            it["excerpt_status"] = "headline_only"
            if u.startswith(("http://", "https://")) and "news.google.com/rss/articles/" not in u:
                need_fetch.append(it)

    if need_fetch:
        from concurrent.futures import ThreadPoolExecutor
        capped = need_fetch[:24]
        with ThreadPoolExecutor(max_workers=6) as ex:
            futs = {ex.submit(_fetch_article_excerpt, it["url"], 5): it for it in capped}
            for fut, it in futs.items():
                try:
                    fetched = fut.result(timeout=7)
                except Exception:
                    fetched = ""
                if fetched and not _is_redundant_excerpt(it.get("title") or "", fetched, str(it.get("source") or "")):
                    it["raw_excerpt"] = fetched[:1200].strip()
                    it["excerpt_status"] = "article"

    n_rss = sum(1 for it in target_items if it.get("excerpt_status") == "rss")
    n_art = sum(1 for it in target_items if it.get("excerpt_status") == "article")
    print(f"INFO: isi berita didapat rss={n_rss} artikel={n_art} total={len(target_items)}")


def _rebalance_slides_clean(result: dict) -> list[dict]:
    def _no_parens_s123(val: str) -> str:
        t = re.sub(r"\(\s*([^()]*?)\s*\)", r" \1 ", str(val or ""))
        t = re.sub(r"[()]", "", t)
        t = re.sub(r"\s+([,.;:!?])", r"\1", t)
        return re.sub(r"\s{2,}", " ", t).strip()

    def _clean_s123_item(it: dict) -> dict:
        if isinstance(it.get("title"), str):
            it["title"] = _no_parens_s123(it["title"])
        if isinstance(it.get("pillar"), str):
            it["pillar"] = _no_parens_s123(it["pillar"])
        if isinstance(it.get("pillar_hint"), str):
            it["pillar_hint"] = _no_parens_s123(it["pillar_hint"])
        return it

    _s1_crypto_re = re.compile(
        r"\b(bitcoin|btc|ethereum|eth|crypto|cryptocurrency|altcoin|solana|xrp|dogecoin|blockchain|defi|binance|coinbase)\b",
        re.I,
    )
    _retail_antam_re = re.compile(r"\b(emas\s+antam|logam\s+mulia|pegadaian|buyback\s+antam|butik\s+emas|galeri\s+24)\b", re.I)

    local_raw = [it for it in (result.get("bolt_nano") or []) if not _is_crime_or_junk(it)]
    b1 = [
        _clean_s123_item(it) for it in (result.get("ultra_550b") or [])
        if not _is_crime_or_junk(it)
        and not _s1_crypto_re.search(f"{it.get('title', '')} {it.get('summary', '')}")
        and not _retail_antam_re.search(str(it.get("title", "")))
    ]
    b2 = [
        _clean_s123_item(it) for it in (result.get("lightning") or [])
        if not _is_crime_or_junk(it)
        and not _retail_antam_re.search(str(it.get("title", "")))
    ]
    b3 = [
        _clean_s123_item(it) for it in (result.get("super") or [])
        if not _is_crime_or_junk(it)
        and not _retail_antam_re.search(str(it.get("title", "")))
    ]

    used_ids: set[str] = {it["id"] for it in (b1 + b2 + b3) if it.get("id")}
    for it in (result.get("combined") or []):
        if _is_crime_or_junk(it) or it.get("is_digest") or it.get("id") in used_ids:
            continue
        bk = str(it.get("bucket") or "")
        txt = f"{it.get('title', '')} {it.get('summary', '')}"
        if _retail_antam_re.search(str(it.get("title", ""))):
            continue
        if bk == "ultra_550b" and len(b1) < 6 and not _s1_crypto_re.search(txt):
            b1.append(_clean_s123_item(it))
            used_ids.add(it.get("id") or "")
        elif bk == "lightning" and len(b2) < 6:
            b2.append(_clean_s123_item(it))
            used_ids.add(it.get("id") or "")
        elif bk == "super" and len(b3) < 6:
            b3.append(_clean_s123_item(it))
            used_ids.add(it.get("id") or "")

    b1 = _enforce_today_wib_bucket(b1) or b1
    b2 = _enforce_today_wib_bucket(b2) or b2
    b3 = _enforce_today_wib_bucket(b3) or b3
    result["ultra_550b"] = b1[:6]
    result["lightning"] = b2[:6]
    result["super"] = b3[:6]
    result["local_clean"] = local_raw[:6]
    return result["ultra_550b"] + result["lightning"] + result["super"]


def _build_nemotron_targets() -> list[tuple[str, str, dict]]:
    raw_keys = os.environ.get("NVIDIA_API_KEYS") or os.environ.get("NVIDIA_API_KEY") or ""
    keys = [k.strip() for k in re.split(r"[\s,;]+", raw_keys) if k.strip()]
    if not keys:
        keys = _load_nvidia_keys_from_supabase()
    sb_url = (os.environ.get("SUPABASE_URL") or "").strip().rstrip("/")
    sb_key = (os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or "").strip()
    targets = [
        (
            f"key#{idx}",
            "https://integrate.api.nvidia.com/v1/chat/completions",
            {
                "Content-Type": "application/json",
                "Authorization": f"Bearer {k}",
                "User-Agent": "GenZForex-NewsPipeline/1.0",
            },
        )
        for idx, k in enumerate(keys[:3], 1)
    ]
    if not targets and sb_url and sb_key:
        targets = [(
            "ai-proxy",
            f"{sb_url}/functions/v1/ai-proxy",
            {
                "Content-Type": "application/json",
                "Authorization": f"Bearer {sb_key}",
                "apikey": sb_key,
                "User-Agent": "GenZForex-NewsPipeline/1.0",
            },
        )]
        print("INFO: memanggil Supabase Edge Function ai-proxy (server-to-server).")
    return targets


_LAST_NIM_CFG: dict = {"targets": [], "models": []}

_ID_STOPWORDS = {
    "yang", "dan", "di", "ke", "dari", "ini", "itu", "untuk", "dengan", "pada",
    "dalam", "akan", "oleh", "menjadi", "karena", "namun", "tetapi", "serta",
    "saat", "atau", "juga", "lebih", "masih", "belum", "dapat", "membuat",
    "mencerminkan", "mendorong", "menekan", "menahan", "pasar", "emas", "dolar",
    "bunga", "inflasi", "kebijakan", "obligasi", "imbal", "hasil", "suku",
    "ekonomi", "investor", "sentimen", "risiko", "harga", "kenaikan", "penurunan",
    "menjelang", "sebagai", "hingga", "terhadap", "tetap", "antara", "mata", "uang",
    "menurut", "menyebut", "mendesak", "bank", "sentral", "nilai", "tukar", "data",
    "menurunkan", "bertahan", "menguat", "melemah", "tertekan", "didukung", "menuju",
    "laporan", "memperkirakan", "mencatat", "ketat", "tinggi", "rendah", "tahunan",
}
_EN_STOPWORDS = {
    "the", "as", "and", "of", "to", "in", "for", "with", "on", "at", "by",
    "from", "is", "are", "was", "were", "will", "be", "ahead", "begins", "slips",
    "holds", "builds", "signal", "forecast", "outlook", "minutes", "reveal",
    "debate", "year-end", "trading", "bearish", "bullish", "note", "week",
    "weekly", "demand", "test", "loom", "can", "hold", "rate-hike", "bets", "weigh",
    "asserted", "that", "country", "most", "dangerous", "enemy", "lower", "rates",
}
_BANNED_SUMMARY_RE = re.compile(
    r"berita terkurasi|belum ada katalis arah kuat|Ringkasan AI belum tersedia|"
    r"Rangkuman presisi terpadu|Geopolitik penggerak pasar|Katalis terdeteksi:|"
    r"belum aktif pada slot ini|berita terverifikasi\s*:|Fokus makro ekonomi dunia|"
    r"FXStreet,\s*forex,\s*mata uang dunia|Sentimen pasar\s*&\s*komoditas regional|"
    r"\bamid\b|\brepo\s*4\b",
    re.I,
)
_SOCIAL_SPAM_RE = re.compile(
    r"(?:\s*(?:\||I)\s+via\s+[A-Za-z0-9][^\n.!?]{0,55}(?:Link to the full story[^\n]*)?|"
    r"\s*Link to the full story in the comments(?:\s+section)?\.?|"
    r"\s*Full story in the comments(?:\s+section)?\.?|"
    r"\s*Follow us for more[^\n]*)\s*$",
    re.I,
)


def _clean_social_headline(txt: str) -> str:
    val = re.sub(r"\s+", " ", str(txt or "")).strip()
    for _ in range(3):
        nv = _SOCIAL_SPAM_RE.sub("", val).strip(" |-–—")
        if nv == val:
            break
        val = nv
    return val


def _looks_english_only(txt: str) -> bool:
    val = str(txt or "").strip()
    if not val:
        return True
    toks = re.findall(r"[a-zA-Z]+(?:-[a-zA-Z]+)?", val.lower())
    if len(toks) < 4:
        return False
    id_hits = sum(1 for t in toks if t in _ID_STOPWORDS)
    en_hits = sum(1 for t in toks if t in _EN_STOPWORDS)
    return en_hits >= 2 and id_hits <= 1


def _is_clean_id_summary(txt: str, title: str = "") -> bool:
    val = str(txt or "").strip()
    if len(val) < 30:
        return False
    if _BANNED_SUMMARY_RE.search(val):
        return False
    if _looks_english_only(val):
        return False
    norm_s = re.sub(r"\W+", "", val.lower())
    norm_t = re.sub(r"\W+", "", str(title or "").lower())
    if norm_t and norm_s == norm_t:
        return False
    return True


def _gold_oil_mismatch(txt: str) -> bool:
    t = str(txt or "").lower()
    has_oil = bool(re.search(r"\b(?:brent|wti|minyak|crude|opec)\b", t))
    has_gold_macro = bool(re.search(r"\b(?:emas|xau|gold|fed|dolar|usd|yield|imbal hasil|suku bunga)\b", t))
    return has_oil and not has_gold_macro


def _clean_plain_ai_text(raw_txt: str, max_chars: int = 440) -> str:
    val = re.sub(r"<think>[\s\S]*?</think>", "", str(raw_txt or ""), flags=re.I).strip()
    val = re.sub(r"```[a-z]*\s*|\s*```", "", val, flags=re.I).strip()
    val = re.sub(r"\*\*([^*]+)\*\*", r"\1", val)
    val = re.sub(r"^\s*(?:Ringkasan|Penjelasan(?:\s*&\s*Ringkasan)?|Summary|Jawaban)\s*:\s*", "", val, flags=re.I).strip()
    val = re.sub(r"[ \t]+", " ", val).strip()
    val = val.strip('"\'` ')
    if len(val) > max_chars:
        cut = val[:max_chars].rsplit(".", 1)[0].strip()
        val = (cut + ".") if len(cut) >= int(max_chars * 0.55) else (val[:max_chars].rsplit(" ", 1)[0].strip() + ".")
    return val


def _repair_inner_quotes(text: str) -> str:
    out: list[str] = []
    in_str = False
    esc = False
    n = len(text)
    for i, ch in enumerate(text):
        if esc:
            out.append(ch)
            esc = False
            continue
        if ch == "\\" and in_str:
            out.append(ch)
            esc = True
            continue
        if ch == '"':
            if not in_str:
                in_str = True
                out.append(ch)
            else:
                j = i + 1
                while j < n and text[j] in " \t\r\n":
                    j += 1
                nxt = text[j] if j < n else ""
                if nxt in (":", ",", "}", "]", ""):
                    in_str = False
                    out.append(ch)
                else:
                    out.append('\\"')
        else:
            out.append(ch)
    return "".join(out)


def _extract_json_dict(raw_txt: str, allow_array_wrap: bool = False) -> dict | None:
    if not raw_txt:
        return None
    val = re.sub(r"<think>[\s\S]*?</think>", "", str(raw_txt), flags=re.I).strip()
    m_fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", val, flags=re.I)
    if m_fence:
        val = m_fence.group(1).strip()

    s_strip = val.lstrip()
    candidates: list[str] = []
    if allow_array_wrap and s_strip.startswith("[") and "]" in s_strip:
        arr_s = s_strip[:s_strip.rfind("]") + 1]
        arr_flat = arr_s.replace("\r\n", " ").replace("\n", " ").replace("\t", " ")
        candidates = [
            '{"items": ' + arr_s + '}',
            '{"items": ' + re.sub(r",\s*([}\]])", r"\1", arr_flat) + '}',
            '{"items": ' + re.sub(r",\s*([}\]])", r"\1", _repair_inner_quotes(arr_flat)) + '}',
        ]
    else:
        start = val.find("{")
        end = val.rfind("}")
        if start != -1 and end > start:
            outer = val[start:end + 1]
            no_trail = re.sub(r",\s*([}\]])", r"\1", outer)
            flat = re.sub(r",\s*([}\]])", r"\1", outer.replace("\r\n", " ").replace("\n", " ").replace("\t", " "))
            repaired_q = re.sub(r",\s*([}\]])", r"\1", _repair_inner_quotes(flat))
            candidates = [outer, no_trail, flat, repaired_q]

    dec = json.JSONDecoder(strict=False)
    for cand in candidates:
        try:
            obj = json.loads(cand, strict=False)
            if isinstance(obj, dict) and obj:
                return obj
            if allow_array_wrap and isinstance(obj, list) and obj:
                return {"items": obj}
        except Exception:
            pass
        try:
            obj, _ = dec.raw_decode(cand)
            if isinstance(obj, dict) and obj:
                return obj
        except Exception:
            pass
    return None


def _unwrap_items_list(obj: dict) -> list:
    if not isinstance(obj, dict):
        return []
    for key in ("items", "summaries", "articles", "news", "results", "berita", "ringkasan_items"):
        val = obj.get(key)
        if isinstance(val, list) and val:
            return val
    for wrap in ("data", "result", "response", "payload"):
        sub = obj.get(wrap)
        if isinstance(sub, dict):
            for key in ("items", "summaries", "articles", "news", "results"):
                val = sub.get(key)
                if isinstance(val, list) and val:
                    return val
        elif isinstance(sub, list) and sub:
            return sub
    return []


def _score_nemotron_payload(obj: dict | None, label: str) -> tuple[bool, int, str]:
    if not isinstance(obj, dict) or not obj:
        return False, 0, "empty"
    lbl = str(label or "").lower()
    if lbl.startswith(("ultra_550b", "lightning", "super")):
        rows = _unwrap_items_list(obj)
        valid = sum(
            1 for r in rows
            if isinstance(r, dict) and str(r.get("summary") or r.get("ringkasan") or r.get("penjelasan") or r.get("text") or "").strip()
        )
        return valid >= 1, valid, f"items={valid}/{len(rows)}"
    if lbl.startswith("slide4_digest"):
        cards = obj.get("cards") or obj.get("slides") or obj.get("summaries") or []
        n_cards = len(cards) if isinstance(cards, list) else 0
        has_ov = bool(obj.get("overview") or obj.get("key_takeaways"))
        return n_cards >= 2 and has_ov, (n_cards * 10) + (1 if has_ov else 0), f"cards={n_cards} ov={int(has_ov)}"
    if lbl.startswith("slide5_"):
        ks = [str(k).lower() for k in obj.keys()]
        has_u = any("usd" in k or "dxy" in k or "dollar" in k for k in ks)
        has_g = any("gold" in k or "xau" in k or "emas" in k for k in ks)
        sc = (1 if has_u else 0) + (1 if has_g else 0)
        ok5 = (sc >= 2) or ("consensus" in ks)
        return ok5, max(sc, 2 if "consensus" in ks else sc), f"usd={int(has_u)} gold={int(has_g)}"
    return True, len(obj), f"keys={len(obj)}"


def _call_nemotron_text(
    system_msg: str,
    user_msg: str,
    max_tokens: int = 420,
    label: str = "txt",
) -> tuple[str, str]:
    import time as _t
    targets = _LAST_NIM_CFG.get("targets") or []
    models = _LAST_NIM_CFG.get("models") or []
    if not targets or not models:
        return "", ""
    skip_targets: set[int] = set()
    for _round in range(2):
        if _round > 0:
            _t.sleep(1.5)
        for ki, (_tl, endpoint_url, req_headers) in enumerate(targets, 1):
            if ki in skip_targets:
                continue
            for cand_model in models:
                req_body = json.dumps({
                    "model": cand_model,
                    "temperature": 0.25,
                    "max_tokens": max_tokens,
                    "stream": False,
                    "chat_template_kwargs": {"enable_thinking": False},
                    "messages": [
                        {"role": "system", "content": system_msg},
                        {"role": "user", "content": user_msg},
                    ],
                }, ensure_ascii=False).encode("utf-8")
                req = urllib.request.Request(endpoint_url, data=req_body, headers=req_headers, method="POST")
                try:
                    with urllib.request.urlopen(req, timeout=35, context=_ssl_ctx()) as resp:
                        data = json.loads(resp.read().decode("utf-8", errors="ignore"))
                    choices = data.get("choices") or []
                    choice = choices[0] if choices else {}
                    raw_c = ((choice.get("message") or {}).get("content") or "").strip()
                    if raw_c:
                        print(f"OK: [{label}] text r{_round+1} key#{ki} model={cand_model} len={len(raw_c)}")
                        return raw_c, cand_model
                except Exception as exc:
                    http_code = getattr(exc, "code", None)
                    if http_code in (401, 403):
                        skip_targets.add(ki)
                    elif http_code == 429:
                        _t.sleep(1.2)
                    print(f"WARN: [{label}] text r{_round+1} key#{ki} dilewati ({type(exc).__name__} {http_code or ''})")
    return "", ""


def _call_nemotron_json(
    targets: list[tuple[str, str, dict]],
    model_candidates: list[str],
    system_msg: str,
    user_msg: str,
    max_tokens: int,
    label: str,
) -> tuple[dict | None, str]:
    import time as _t
    if targets:
        _LAST_NIM_CFG["targets"] = list(targets)
    if model_candidates:
        _LAST_NIM_CFG["models"] = list(model_candidates)
    skip_targets: set[int] = set()
    seen_4xx: set[int] = set()
    base_tokens = max(int(max_tokens or 1500), 1800)
    deadline = _t.monotonic() + 110.0
    allow_arr = str(label or "").lower().startswith(("ultra_550b", "lightning", "super"))
    best_obj: dict | None = None
    best_model = ""
    best_score = -1
    for _round in range(3):
        if _t.monotonic() >= deadline:
            break
        if _round > 0:
            _t.sleep(2.2 * _round)
        cur_tokens = min(6144, base_tokens + (_round * 900))
        saw_transient = False
        for ki, (_tl, endpoint_url, req_headers) in enumerate(targets, 1):
            if ki in skip_targets or _t.monotonic() >= deadline:
                continue
            for cand_model in model_candidates:
                if ki in skip_targets or _t.monotonic() >= deadline:
                    break
                req_body = json.dumps({
                    "model": cand_model,
                    "temperature": 0.2,
                    "max_tokens": cur_tokens,
                    "stream": False,
                    "chat_template_kwargs": {"enable_thinking": False},
                    "messages": [
                        {"role": "system", "content": system_msg},
                        {"role": "user", "content": user_msg},
                    ],
                }, ensure_ascii=False).encode("utf-8")
                req = urllib.request.Request(endpoint_url, data=req_body, headers=req_headers, method="POST")
                try:
                    with urllib.request.urlopen(req, timeout=55, context=_ssl_ctx()) as resp:
                        data = json.loads(resp.read().decode("utf-8", errors="ignore"))
                    choices = data.get("choices") or []
                    choice = choices[0] if choices else {}
                    finish_reason = choice.get("finish_reason", "")
                    content = ((choice.get("message") or {}).get("content") or "").strip()
                    parsed = _extract_json_dict(content, allow_array_wrap=allow_arr)
                    if parsed is not None:
                        ok_schema, sc, info = _score_nemotron_payload(parsed, label)
                        keys_str = ",".join(list(parsed.keys())[:6])
                        if sc > best_score:
                            best_obj, best_model, best_score = parsed, cand_model, sc
                        if ok_schema:
                            print(f"OK: [{label}] r{_round+1} key#{ki} model={cand_model} tok={cur_tokens} finish={finish_reason} {info} keys=[{keys_str}]")
                            return parsed, cand_model
                        saw_transient = True
                        prev_snip = re.sub(r"\s+", " ", content[:150])
                        print(f"WARN: [{label}] r{_round+1} key#{ki} model={cand_model} schema tidak lengkap ({info} keys=[{keys_str}] finish={finish_reason}) raw={prev_snip!r}")
                        continue
                    saw_transient = True
                    prev_snip = re.sub(r"\s+", " ", content[:150])
                    print(f"WARN: [{label}] r{_round+1} key#{ki} model={cand_model} JSON tidak valid/terpotong (tok={cur_tokens} finish={finish_reason}) raw={prev_snip!r}")
                except Exception as exc:
                    http_code = getattr(exc, "code", None)
                    detail = ""
                    if http_code and hasattr(exc, "read"):
                        try:
                            raw_err = exc.read().decode("utf-8", errors="ignore")[:160].replace("\n", " ")
                            detail = " | " + re.sub(r"nvapi-[A-Za-z0-9_-]+", "[REDACTED]", raw_err)
                        except Exception:
                            detail = ""
                    if http_code:
                        seen_4xx.add(http_code)
                        if http_code in (401, 403) or (http_code == 503 and "belum diatur" in detail):
                            skip_targets.add(ki)
                        elif http_code in (429, 500, 502, 503, 504):
                            saw_transient = True
                            if http_code == 429:
                                _t.sleep(1.2)
                    else:
                        saw_transient = True
                    tag = f"{type(exc).__name__} HTTP {http_code}{detail}" if http_code else type(exc).__name__
                    print(f"WARN: [{label}] r{_round+1} key#{ki} model={cand_model} dilewati ({tag})")
        if not saw_transient or len(skip_targets) >= len(targets):
            break
    if 404 in seen_4xx or 410 in seen_4xx:
        print(f"INFO: [{label}] status {sorted(seen_4xx)} pada kandidat Nemotron.")
    if best_obj is not None:
        return best_obj, best_model
    return None, ""


def _ensure_slide_complete(
    skey: str,
    slabel: str,
    items: list[dict],
    slide_sums: dict,
    rust_tpl_re,
    fmt_fn,
) -> None:
    import time as _t
    if not isinstance(items, list) or not items:
        return
    deadline = _t.monotonic() + 115.0
    targets = _LAST_NIM_CFG.get("targets") or []
    models = _LAST_NIM_CFG.get("models") or []

    missing_idx: list[int] = []
    for i, it in enumerate(items):
        if not isinstance(it, dict):
            continue
        it["title"] = _clean_social_headline(it.get("title") or "")
        cur_sum = str(it.get("summary") or "").strip()
        if cur_sum and (rust_tpl_re.search(cur_sum) or not _is_clean_id_summary(cur_sum, it.get("title") or "")):
            cur_sum = ""
            it["summary"] = ""
        if not cur_sum:
            missing_idx.append(i)

    # Lapis 2: mini-batch 2 item (kutip ganda di judul dinetralkan)
    if missing_idx and targets and models and len(missing_idx) > 1:
        sys_b = (
            "Anda analis makroekonomi & forex senior. Balas HANYA JSON valid: "
            '{"items":[{"idx":1,"summary":"2-3 kalimat Bahasa Indonesia padat tanpa mengulang kata template."}]}. '
            "Jangan menulis tanda kutip ganda di dalam isi summary."
        )
        for bi in range(0, len(missing_idx), 2):
            if _t.monotonic() >= deadline:
                break
            chunk = missing_idx[bi:bi + 2]
            lines = []
            for local_i, orig_i in enumerate(chunk, 1):
                it = items[orig_i]
                safe_t = str(it.get("title") or "").replace('"', "'")[:240]
                src = str(it.get("source") or "").strip()
                exc = str(it.get("excerpt") or "").replace('"', "'")[:260]
                lines.append(f"{local_i}. [{src}] {safe_t}" + (f" | {exc}" if exc else ""))
            parsed_b, _bm = _call_nemotron_json(
                targets, models, sys_b,
                f"Slide: {slabel}\nRingkas berita berikut dalam Bahasa Indonesia faktual:\n" + "\n".join(lines),
                2400, f"{skey}_mb{bi//2 + 1}",
            )
            if isinstance(parsed_b, dict):
                rows = _unwrap_items_list(parsed_b)
                for pos, row in enumerate(rows, 1):
                    if not isinstance(row, dict):
                        continue
                    s_txt = _clean_plain_ai_text(row.get("summary") or row.get("ringkasan") or row.get("penjelasan") or row.get("text") or "", 420)
                    ridx = row.get("idx") if row.get("idx") is not None else row.get("id")
                    d_str = re.sub(r"\D", "", str(ridx)) if ridx is not None else str(pos)
                    d_int = int(d_str) if d_str.isdigit() else pos
                    if 1 <= d_int <= len(chunk):
                        orig_i = chunk[d_int - 1]
                        if _is_clean_id_summary(s_txt, items[orig_i].get("title") or ""):
                            items[orig_i]["summary"] = s_txt
                            if _bm:
                                items[orig_i]["engine"] = f"nim:{_bm}"

    # Lapis 3: teks polos Bahasa Indonesia 1-per-1 (TANPA JSON — mustahil gagal parse!)
    still_missing = [i for i, it in enumerate(items) if isinstance(it, dict) and not _is_clean_id_summary(it.get("summary") or "", it.get("title") or "")]
    if still_missing and targets and models:
        sys_1 = (
            "Anda analis forex & makroekonomi senior. Tulis ringkasan dan dampak pasar dalam "
            "2 sampai 3 kalimat Bahasa Indonesia yang padat, faktual, dan profesional (sekitar 220-360 karakter). "
            "Jangan gunakan JSON, tanda kutip pembuka, bullet, judul, atau kata pengantar."
        )
        for orig_i in still_missing:
            if _t.monotonic() >= deadline:
                break
            it = items[orig_i]
            safe_t = str(it.get("title") or "")[:280]
            src = str(it.get("source") or "").strip()
            exc = str(it.get("excerpt") or "")[:320]
            usr_1 = f"Sumber: {src}\nJudul: {safe_t}" + (f"\nKutipan: {exc}" if exc else "") + "\nJelaskan inti berita dan implikasinya bagi USD, emas (XAU/USD), obligasi, atau forex."
            raw_t, tm = _call_nemotron_text(sys_1, usr_1, max_tokens=520, label=f"{skey}_i{orig_i+1}")
            cl_t = _clean_plain_ai_text(raw_t, max_chars=430)
            if _is_clean_id_summary(cl_t, it.get("title") or ""):
                it["summary"] = cl_t
                if tm:
                    it["engine"] = f"nim:{tm}"

    # Lapis 4: pastikan aboutNews memakai Bahasa Indonesia dari summary final (BUKAN judul Inggris!)
    id_sums = [str(it.get("summary") or "").strip() for it in items if isinstance(it, dict) and _is_clean_id_summary(it.get("summary") or "", it.get("title") or "")]
    cur_about = str(slide_sums.get(skey) or "").strip()
    about_bad = (
        not cur_about
        or bool(_BANNED_SUMMARY_RE.search(cur_about))
        or _looks_english_only(cur_about)
    )
    if about_bad and id_sums:
        built_pts: list[str] = []
        if targets and models and _t.monotonic() < deadline:
            sys_ab = (
                "Tulis TEPAT 3 poin ringkasan utama dalam Bahasa Indonesia (satu poin per baris, tanpa JSON, "
                "tanpa kalimat pembuka). Masing-masing 1 kalimat padat (maksimal 180 karakter) yang "
                "menyintesis fakta utama dari berita berikut."
            )
            usr_ab = f"Slide: {slabel}\n" + "\n".join(f"- {x}" for x in id_sums[:6])
            raw_ab, _ = _call_nemotron_text(sys_ab, usr_ab, max_tokens=480, label=f"{skey}_about")
            for ln in str(raw_ab or "").splitlines():
                ln_c = re.sub(r"^\s*(?:[-•*]|\d+[.)])\s*", "", ln).strip()
                ln_c = _clean_plain_ai_text(ln_c, max_chars=260)
                if len(ln_c) >= 28 and not _looks_english_only(ln_c) and not _BANNED_SUMMARY_RE.search(ln_c):
                    built_pts.append(ln_c)
                if len(built_pts) >= 3:
                    break
        if len(built_pts) < 2:
            built_pts = []
            for s_item in id_sums[:3]:
                cand = _trim_complete_sentence(s_item, 220)
                built_pts.append(cand)
        if built_pts:
            slide_sums[skey] = fmt_fn(built_pts, max_items=3, max_chars=220)

    ok_cnt = sum(1 for it in items if isinstance(it, dict) and _is_clean_id_summary(it.get("summary") or "", it.get("title") or ""))
    ab_en = _looks_english_only(slide_sums.get(skey) or "")
    print(f"INFO: [{skey}] ensured items={ok_cnt}/{len(items)} about_len={len(str(slide_sums.get(skey) or ''))} about_en={ab_en}")


def _ensure_family_payload_clean(payload: dict) -> dict:
    if not isinstance(payload, dict):
        return payload
    slides = payload.get("slides") or {}
    pool_id: list[str] = []
    for sk, sv in slides.items():
        if not isinstance(sv, dict):
            continue
        for it in (sv.get("items") or []):
            if not isinstance(it, dict):
                continue
            it["title"] = _clean_social_headline(it.get("title") or "")
            sm = str(it.get("summary") or "").strip()
            if sk in ("nemotron_1_ultra", "nemotron_2_lightning", "nemotron_3_super") and _is_clean_id_summary(sm, it.get("title") or ""):
                pool_id.append(sm)

    cons = payload.get("consensus")
    targets = _LAST_NIM_CFG.get("targets") or []
    models = _LAST_NIM_CFG.get("models") or []
    if isinstance(cons, dict) and pool_id:
        for asset in ("usd", "gold"):
            c = cons.get(asset)
            if not isinstance(c, dict):
                continue
            exp = str(c.get("explanation") or "").strip()
            needs_fix = (
                not exp
                or bool(_BANNED_SUMMARY_RE.search(exp))
                or _looks_english_only(exp)
                or (asset == "gold" and _gold_oil_mismatch(exp))
            )
            if not needs_fix:
                continue
            if asset == "gold":
                rel = [x for x in pool_id if re.search(r"emas|xau|gold|fed|dolar|usd|imbal hasil|yield|suku bunga|cpi|risalah", x, re.I)]
                focus = "EMAS (XAU/USD)"
            else:
                rel = [x for x in pool_id if re.search(r"dolar|usd|fed|suku bunga|imbal hasil|yield|cpi|ecb|boj|yen|euro|makro", x, re.I)]
                focus = "DOLAR AS (USD/DXY)"
            rel = (rel or pool_id)[:5]
            new_exp = ""
            if targets and models:
                sys_c = (
                    "Tulis 1 sampai 2 kalimat Bahasa Indonesia padat dan faktual (maksimal 210 karakter) "
                    "yang menjelaskan alasan konsensus pasar berdasarkan berita terlampir. "
                    "Jangan pakai JSON, jangan pakai kata 'berita terverifikasi', dan fokus hanya pada aset yang diminta."
                )
                usr_c = (
                    f"Aset: {focus}\nVerdict: {c.get('verdict')} (skor {c.get('score')})\nBerita:\n"
                    + "\n".join(f"- {x}" for x in rel)
                )
                raw_c, _ = _call_nemotron_text(sys_c, usr_c, max_tokens=550, label=f"slide5_fix_{asset}")
                cand_c = _clean_plain_ai_text(raw_c, max_chars=230)
                if _is_clean_id_summary(cand_c) and not (asset == "gold" and _gold_oil_mismatch(cand_c)):
                    new_exp = cand_c
            if not new_exp:
                picked = rel[0].split(".", 1)[0].strip()
                new_exp = (picked + ".") if len(picked) >= 35 else rel[0][:210].strip()
            c["explanation"] = new_exp
            print(f"INFO: [slide5_fix_{asset}] updated len={len(new_exp)}")
    return payload


def _is_copy_of_title(title: str, text: str) -> bool:
    t = _norm_alnum(title)
    s = _norm_alnum(text)
    if not s or len(s) < 25 or s == t:
        return True
    t_toks = set(t.split())
    s_toks = set(s.split())
    return bool(s_toks and len(s_toks - t_toks) <= 2)


_TYPO_IDIOM_RULES = [
    (re.compile(r"\b(?:region|kawasan)\s+Borea\b", re.I), "kawasan Eropa Utara"),
    (re.compile(r"\bBorea\b"), "Eropa Utara"),
    (re.compile(r"\bmissile\s+curiganya\b", re.I), "rudal yang mencurigakan"),
    (re.compile(r"\byuen\b", re.I), "yuan"),
    (re.compile(r"\bmenjual\s+netton\b", re.I), "menjual bersih (neto)"),
    (re.compile(r"\binflasi\s+mematikan\s+kenaikan\b", re.I), "inflasi membatasi kenaikan"),
    (re.compile(r"\bmematikan\s+kenaikan\s+yuan\b", re.I), "membatasi kenaikan yuan"),
    (re.compile(r"\bRupiah\s+peluang\s+pulih\b", re.I), "Rupiah berpeluang pulih"),
    (re.compile(r"\binflasi\s+yang\s+menempel\b", re.I), "inflasi yang masih tinggi"),
    (re.compile(r"\bklimat\b", re.I), "iklim"),
    (re.compile(r"\bteguran\s+perdagangan\b", re.I), "gencatan perdagangan"),
    (re.compile(r"\bteguran\s+dagang\b", re.I), "gencatan dagang"),
    (re.compile(r"\bnataiu\b", re.I), "Nataru"),
    (re.compile(r"\bgerakan\s+kura\b", re.I), "gerakan kurs"),
    (re.compile(r"\bmenembus\s+drone\b", re.I), "menembak jatuh drone"),
    (re.compile(r"\bmenit\s+federal\s+reserve\b", re.I), "Risalah Federal Reserve"),
    (re.compile(r"\bmenit\s+the\s+fed\b", re.I), "Risalah The Fed"),
    (re.compile(r"\bpenurunan\s+jualan\s+rumah\b", re.I), "penurunan penjualan rumah"),
    (re.compile(r"\bpertumbuhan\s+ekonomi\s+proyeksi\s+menurun\b", re.I), "proyeksi pertumbuhan ekonomi menurun"),
    (re.compile(r"\byang\s+mempercepat\s+mendorong\b", re.I), "yang meningkat lebih cepat mendorong"),
    (re.compile(r"\bpeluru\s+rakus\b", re.I), "rudal"),
    (re.compile(r"\binflasi\s+menempel\b", re.I), "inflasi yang masih tinggi"),
    (re.compile(r"\bmenahan\s+level\s+(\d)", re.I), r"bertahan di atas level \1"),
    (re.compile(r"\bdriver\s+suku\s+bunga\b", re.I), "faktor penggerak suku bunga"),
    (re.compile(r"\bSlide\s*1\s*[-–]\s*3\b", re.I), "Rangkuman seluruh sumber berita"),
    (re.compile(r"\bFed\s+hawkish\s+stance\s+delays\s+rate\s+cuts\b", re.I), "Sikap hawkish The Fed menunda pemangkasan suku bunga"),
    (re.compile(r"\bXAU/USD\s+recovery\b", re.I), "pemulihan XAU/USD"),
    (re.compile(r"\bmenekan\s+risiko\s+pemulihan\b", re.I), "menekan peluang pemulihan"),
    (re.compile(r"\bpemerasan\s+rekaman\b", re.I), "perilisan rekaman"),
    (re.compile(r"\bdi\s+tengah\s+kebijakan\s+kekecilan\b", re.I), "di tengah kebijakan ketat"),
    (re.compile(r"\s{2,}"), " "),
]

def _fix_typo_and_idiom(text: str) -> str:
    s = str(text or "").strip()
    if not s:
        return ""
    for pat, repl in _TYPO_IDIOM_RULES:
        s = pat.sub(repl, s)
    return s.strip()

def _looks_english(text: str) -> bool:
    s = str(text or "").lower()
    if len(s) < 25:
        return False
    en_hits = len(re.findall(r"\b(the|and|with|from|amid|drive|drives|faces|weekly|losses|pricing|tighter|policy|maintains|keeping|bullish|bearish|strengthens|weakens|markets|persistent|shifts|potential|despite|delays|gains|fears|higher|longer|recovery|could|while|global)\b", s))
    id_hits = len(re.findall(r"\b(yang|dan|di|ke|dari|dengan|untuk|karena|oleh|namun|tetapi|sebagai|terhadap|pasar|dolar|emas|inflasi|suku|bunga|menekan|mendorong|melemah|menguat|meningkat|bertahan|masih|tinggi|saat|ini|dalam|pada)\b", s))
    return en_hits >= 3 and en_hits > id_hits

def _trim_complete_sentence(text: str, max_chars: int = 360) -> str:
    s = _fix_typo_and_idiom(re.sub(r"\s+", " ", str(text or "")).strip())
    if not s:
        return ""
    if len(s) <= max_chars:
        return s if s[-1] in ".!?" else s + "."
    chunk = s[:max_chars]
    best = max(chunk.rfind(". "), chunk.rfind("! "), chunk.rfind("? "), chunk.rfind(".") if chunk.endswith(".") else -1)
    if best >= max(45, max_chars // 3):
        return chunk[:best + 1].strip()
    cut = chunk.rsplit(" ", 1)[0].rstrip(" ,;:-")
    return (cut if cut else chunk).rstrip(".!?") + "."

def _format_bullet_points(val, max_items: int = 3, max_chars: int = 360) -> str:
    raw_list = []
    if isinstance(val, list):
        raw_list = [str(x) for x in val if str(x).strip()]
    else:
        s = str(val or "").strip()
        if s:
            parts = [ln.strip() for ln in s.splitlines() if ln.strip()]
            if len(parts) == 1 and ("•" in parts[0] or re.search(r"(?:^|\s)\d+[.)]\s+", parts[0])):
                raw_list = [p.strip() for p in re.split(r"\s*•\s*|\s+(?=\d+[.)]\s+)", parts[0]) if p.strip()]
            else:
                raw_list = parts
    cleaned = []
    for item in raw_list:
        t = re.sub(r"^(?:[•\-*]+|\d+[.)]|poin\s*\d+\s*[:.\-]?)\s*", "", item, flags=re.I).strip()
        t = _trim_complete_sentence(t, max_chars=max_chars)
        if t:
            cleaned.append(t)
        if len(cleaned) >= max_items:
            break
    return "\n".join(f"• {t}" for t in cleaned)

def _format_numbered_points(val, max_items: int = 3, max_chars: int = 360) -> str:
    return _format_bullet_points(val, max_items=max_items, max_chars=max(max_chars, 360))


def _norm_ev_impacts(ttl, note, raw_ui="", raw_gi=""):
    def _pick(v, asset):
        u = str(v or "").strip().upper()
        if f"GOOD FOR {asset}" in u:
            return f"GOOD FOR {asset}"
        if f"BAD FOR {asset}" in u:
            return f"BAD FOR {asset}"
        return "NETRAL"

    ui = _pick(raw_ui, "USD")
    gi = _pick(raw_gi, "GOLD")
    t = f"{ttl} {note}".lower()
    nh = bool(re.search(
        r"\b(no|not|unlikely|tidak|batal)\s+(?:\w+\s+){0,2}"
        r"(?:rate\s+hikes?|kenaikan\s+(?:suku\s+)?bunga|"
        r"menaikkan\s+suku\s+bunga|hawkish)\b", t))
    nc = bool(re.search(
        r"\b(no|not|unlikely|tidak|batal|hold[s]?|steady)\s+"
        r"(?:\w+\s+){0,2}(?:rate\s+cuts?|pemangkasan|"
        r"penurunan\s+(?:suku\s+)?bunga|dovish)\b|"
        r"rate\s+cuts?\s+(?:delayed|paused|unlikely|off)", t))
    sh = bool(re.search(
        r"\b(safe[- ]haven|aset\s+aman|geopolitik|perang|"
        r"war|conflict|konflik|missile|tariff|tarif)\b", t))
    fc = bool(re.search(
        r"\b(fed|fomc|powell|federal\s+reserve|hawkish|dovish|"
        r"rate\s+hikes?|rate\s+cuts?|suku\s+bunga|king\s+dollar|"
        r"dxy|treasury\s+yields?|yield\s+obligasi)\b", t))
    ug = bool(re.search(
        r"\b(hawkish|king\s+dollar|higher\s+for\s+longer|"
        r"memperkuat\s+(?:kuasa\s+)?(?:dolar|dollar|usd|dxy)|"
        r"(?:dolar|dollar|usd|dxy)\s+(?:menguat|perkasa|reigns|dominan)|"
        r"menopang\s+(?:dolar|dollar|usd)|yield\s+(?:tinggi|naik)|"
        r"higher\s+(?:treasury\s+)?yields?|"
        r"suku\s+bunga\s+(?:lebih\s+|tetap\s+)?tinggi|"
        r"kebijakan\s+moneter\s+ketat)\b", t)) or (
            not nh and bool(re.search(
                r"\b(rate\s+hikes?|kenaikan\s+(?:suku\s+)?bunga|"
                r"menaikkan\s+suku\s+bunga)\b", t)))
    ub = bool(re.search(
        r"\b(dovish|weaker\s+(?:dollar|usd)|"
        r"(?:dolar|dollar|usd|dxy)\s+(?:melemah|tertekan|anjlok|turun)|"
        r"tekanan\s+(?:pada\s+)?(?:dolar|dollar|usd))\b", t)) or (
            not nc and bool(re.search(
                r"\b(rate\s+cuts?|pemangkasan\s+(?:suku\s+)?bunga|"
                r"penurunan\s+(?:suku\s+)?bunga)\b", t)))
    gb = bool(re.search(
        r"\b(menekan\s+(?:harga\s+)?emas|"
        r"tekanan\s+(?:pada\s+)?(?:harga\s+)?emas|"
        r"emas\s+(?:tertekan|melemah|turun|anjlok)|"
        r"gold\s+(?:falls?|drops?|slips?|slides?|struggles?|"
        r"retreats?|pressured|lower)|yield\s+tinggi|"
        r"peluang\s+bunga\s+tetap\s+tinggi|"
        r"suku\s+bunga\s+(?:lebih\s+|tetap\s+)?tinggi)\b", t))
    gg = bool(re.search(
        r"\b(safe[- ]haven|aset\s+aman|"
        r"emas\s+(?:naik|menguat|reli|rebound|melonjak)|"
        r"(?:mendorong|menopang)\s+(?:harga\s+)?emas|"
        r"gold\s+(?:rises?|rallies?|surges?|gains?|jumps?|"
        r"rebounds?|higher))\b", t))
    if ui == "NETRAL":
        if ug and not ub:
            ui = "GOOD FOR USD"
        elif ub and not ug:
            ui = "BAD FOR USD"
    if gi == "NETRAL":
        if gg and not gb:
            gi = "GOOD FOR GOLD"
        elif gb and not gg:
            gi = "BAD FOR GOLD"
    if fc and not sh:
        if ui == "GOOD FOR USD" and gi == "NETRAL":
            gi = "BAD FOR GOLD"
        elif ui == "BAD FOR USD" and gi == "NETRAL":
            gi = "GOOD FOR GOLD"
        elif gi == "BAD FOR GOLD" and ui == "NETRAL" and ug:
            ui = "GOOD FOR USD"
        elif gi == "GOOD FOR GOLD" and ui == "NETRAL" and ub:
            ui = "BAD FOR USD"
    return ui, gi


def _format_cross_market_groups(val, fallback_groups=None) -> str:
    groups = []
    if isinstance(val, list):
        for g in val:
            if isinstance(g, dict):
                sm = _trim_complete_sentence(g.get("summary") or g.get("title") or g.get("heading") or "", 200)
                pts_raw = g.get("points") or g.get("bullets") or []
                if isinstance(pts_raw, str):
                    pts_raw = [p.strip() for p in re.split(r"\r?\n|\s*•\s*", pts_raw) if p.strip()]
                pts = []
                for p in pts_raw:
                    cp = re.sub(r"^(?:[•\-*]+|\d+[.)]|poin\s*\d+\s*[:.\-]?)\s*", "", str(p), flags=re.I).strip()
                    cp = _trim_complete_sentence(cp, 220)
                    if cp:
                        pts.append(cp)
                    if len(pts) >= 3:
                        break
                if sm:
                    groups.append((sm, pts))
    elif isinstance(val, str) and val.strip():
        txt = _fix_typo_and_idiom(val)
        if re.search(r"(?m)^1\.", txt) and re.search(r"(?m)^•", txt):
            cur_h, cur_p = "", []
            for ln in txt.splitlines():
                ls = ln.strip()
                if not ls:
                    continue
                if re.match(r"^\d+[.)]\s*", ls):
                    if cur_h:
                        groups.append((cur_h, cur_p[:3]))
                    cur_h = _trim_complete_sentence(re.sub(r"^\d+[.)]\s*", "", ls), 200)
                    cur_p = []
                elif re.match(r"^[•\-*]\s*", ls) and cur_h:
                    cur_p.append(_trim_complete_sentence(re.sub(r"^[•\-*]\s*", "", ls), 220))
            if cur_h:
                groups.append((cur_h, cur_p[:3]))
        else:
            raw_items = [
                _trim_complete_sentence(re.sub(r"^(?:[•\-*]+|\d+[.)]|poin\s*\d+\s*[:.\-]?)\s*", "", p, flags=re.I).strip(), 220)
                for p in re.split(r"\r?\n|\s*•\s*|\s+(?=Poin\s*\d+\s*:)", txt, flags=re.I)
                if len(p.strip()) > 10
            ]
            fb_defs = fallback_groups or [
                ("Makro AS, kebijakan The Fed, yield obligasi, dan arah USD/DXY.", [
                    "Ekspektasi suku bunga tinggi The Fed menopang kekuatan dolar AS.",
                    "Imbal hasil obligasi AS menentukan arus modal jangka pendek di pasar keuangan.",
                    "Rilis data inflasi AS menjadi acuan utama arah pemangkasan suku bunga berikutnya.",
                ]),
                ("Ketegangan geopolitik, permintaan safe-haven, dan arah emas XAU/USD.", [
                    "Risiko geopolitik dan keamanan mendorong minat investor terhadap aset aman emas.",
                    "Kenaikan imbal hasil obligasi dan penguatan dolar AS menahan reli XAU/USD.",
                    "Volatilitas emas meningkat saat sentimen safe-haven berhadapan dengan yield tinggi.",
                ]),
                ("FX mayor, komoditas energi, serta sentimen regional Rupiah dan Bank Indonesia.", [
                    "Pair FX mayor seperti EUR/USD dan USD/JPY sensitif terhadap selisih suku bunga.",
                    "Harga minyak merespons dinamika pasokan global dan pergerakan indeks dolar AS.",
                    "Sentimen Rupiah dan arah kebijakan Bank Indonesia mengikuti arus modal global.",
                ]),
            ]
            for gi, (fh, fps) in enumerate(fb_defs[:3]):
                picked = raw_items[gi * 3:(gi + 1) * 3]
                merged = []
                for x in picked + list(fps):
                    cx = _trim_complete_sentence(x, 220)
                    if cx and cx not in merged:
                        merged.append(cx)
                    if len(merged) >= 3:
                        break
                groups.append((_trim_complete_sentence(fh, 200), merged))

    fb_list = fallback_groups or [
        ("Makro AS, kebijakan The Fed, yield obligasi, dan arah USD/DXY.", [
            "Ekspektasi suku bunga tinggi The Fed menopang kekuatan dolar AS.",
            "Imbal hasil obligasi AS menentukan arus modal jangka pendek di pasar keuangan.",
            "Rilis data inflasi AS menjadi acuan utama arah pemangkasan suku bunga berikutnya.",
        ]),
        ("Ketegangan geopolitik, permintaan safe-haven, dan arah emas XAU/USD.", [
            "Risiko geopolitik dan keamanan mendorong minat investor terhadap aset aman emas.",
            "Kenaikan imbal hasil obligasi dan penguatan dolar AS menahan reli XAU/USD.",
            "Volatilitas emas meningkat saat sentimen safe-haven berhadapan dengan yield tinggi.",
        ]),
        ("FX mayor, komoditas energi, serta sentimen regional Rupiah dan Bank Indonesia.", [
            "Pair FX mayor seperti EUR/USD dan USD/JPY sensitif terhadap selisih suku bunga.",
            "Harga minyak merespons dinamika pasokan global dan pergerakan indeks dolar AS.",
            "Sentimen Rupiah dan arah kebijakan Bank Indonesia mengikuti arus modal global.",
        ]),
    ]
    while len(groups) < 3:
        fh, fps = fb_list[len(groups)]
        groups.append((_trim_complete_sentence(fh, 200), [_trim_complete_sentence(x, 220) for x in fps][:3]))

    out_lines = []
    for idx, (sm, pts) in enumerate(groups[:3], 1):
        out_lines.append(f"{idx}. {sm}")
        p_use = list(pts[:3])
        if idx - 1 < len(fb_list):
            for fp in fb_list[idx - 1][1]:
                if len(p_use) >= 3:
                    break
                cfp = _trim_complete_sentence(fp, 220)
                if cfp and cfp not in p_use:
                    p_use.append(cfp)
        for p in p_use[:3]:
            out_lines.append(f"• {p}")
    return "\n".join(out_lines)

def _format_slide_bullets(val) -> str:
    if isinstance(val, list):
        lines = [f"• {str(x).lstrip('•-* ').strip()}" for x in val if str(x).strip()]
        return "\n".join(lines[:5])
    return str(val or "").strip()


def enrich_with_nvidia_nim(result: dict) -> dict:
    b1 = result.get("ultra_550b") or []
    b2 = result.get("lightning") or []
    b3 = result.get("super") or []
    if not (b1 or b2 or b3):
        print("WARN: Slide 1-3 kosong — ringkasan AI Nemotron dilewati.")
        result["ai_nim_used"] = False
        return result

    targets = _build_nemotron_targets()
    if not targets:
        print("WARN: NVIDIA_API_KEYS & fallback ai-proxy tidak tersedia — ringkasan AI dilewati.")
        result["ai_nim_used"] = False
        return result

    primary_model = (os.environ.get("NVIDIA_NEWS_MODEL") or "nvidia/nemotron-3.5-lightning-30b-a3b").strip()
    if primary_model == "nvidia/nemotron-3.5-super-v1-120b-a12b":
        primary_model = "nvidia/nemotron-3.5-super-vl-120b-a12b"
    if not primary_model.startswith("nvidia/"):
        print(f"WARN: model {primary_model} bukan nvidia/* — kembali ke nvidia/nemotron-3.5-lightning-30b-a3b")
        primary_model = "nvidia/nemotron-3.5-lightning-30b-a3b"

    model_candidates: list[str] = []
    for _m in (
        primary_model,
        "nvidia/nemotron-3.5-lightning-30b-a3b",
        "nvidia/nemotron-3.5-super-vl-120b-a12b",
        "nvidia/nemotron-3-ultra-550b-a55b",
        "nvidia/nemotron-3.5-bolt-e4b",
        "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
    ):
        if _m and _m not in model_candidates:
            model_candidates.append(_m)

    sys_msg = (
        "Anda adalah analis makro dan komoditas GenZ Forex dari keluarga NVIDIA Nemotron. "
        "Jawab HANYA objek JSON valid tanpa blok markdown dan HANYA dalam Bahasa Indonesia yang akurat, faktual, dan alami. "
        "ATURAN AKURASI WAJIB: DILARANG sekadar menerjemahkan judul mentah! Ringkas fakta dan dampak dari isi artikel, serta hindari salah tafsir idiom: "
        "trade truce = gencatan/peredaan dagang (BUKAN teguran dagang); releases footage = merilis rekaman video (BUKAN pemerasan); "
        "tight/hawkish Fed policy = kebijakan ketat/hawkish The Fed (BUKAN kekecilan); yields = imbal hasil obligasi; ease/slip = melemah/mereda. "
        "Setiap kalimat dan setiap poin WAJIB berakhir tanda titik (.)."
    )

    slide_specs = [
        ("ultra_550b", "Slide 1 • Makro AS & Bank Sentral", b1),
        ("lightning", "Slide 2 • Geopolitik & Safe-Haven Emas (XAU/USD)", b2),
        ("super", "Slide 3 • Yield Obligasi, FX Mayor & Komoditas", b3),
    ]
    slide_sums: dict[str, str] = {}
    models_used: list[str] = []
    total_ok = 0
    total_items = sum(len(x[2]) for x in slide_specs)

    for skey, slabel, items in slide_specs:
        if not items:
            continue
        lines = []
        for idx, it in enumerate(items, 1):
            src = re.sub(r"^(?:FreshRSS|IndoScraping|GNews|WorldMonitor)\s*[-•|:]\s*", "", str(it.get("source") or ""), flags=re.I).strip()
            excerpt = str(it.get("raw_excerpt") or "").replace("\n", " ").strip()[:1100]
            if excerpt:
                lines.append(f"{idx}. Judul: {it.get('title')} | Sumber: {src}\n   Isi artikel: {excerpt}")
            else:
                lines.append(f"{idx}. Judul: {it.get('title')} | Sumber: {src}\n   Isi artikel: (tidak tersedia dari feed — JANGAN ulangi judul; jelaskan konteks makro/istilah pada judul & potensi pengaruh pasarnya tanpa mengarang angka baru!)")

        user_msg = (
            f"Tugas untuk {slabel}:\n"
            "1. Untuk setiap berita, tulis field 'summary' sebanyak 2-3 kalimat BAHASA INDONESIA yang menjelaskan FAKTA/ISI artikel asli (bukan terjemahan judul), lengkap dengan sebab-akibat pasar dan diakhiri tanda titik (.). Perhatikan negasi & idiom dengan teliti.\n"
            "2. Untuk field 'slide_points', tulis TEPAT 3 paragraf ringkas (array berisi 3 string, 100% Bahasa Indonesia tanpa bahasa Inggris, tanpa angka di awal karena UI memakai simbol •). Setiap paragraf berisi gagasan pokok, ide pokok fakta berita slide ini, dan bagian penting/dampak ke pasar (2-3 kalimat padat sekitar 170-290 karakter), WAJIB berakhir tanda titik '.'.\n"
            "Format JSON wajib:\n"
            '{"items":[{"idx":1,"summary":"2-3 kalimat Bahasa Indonesia berisi isi berita & maknanya"}],"slide_points":["poin 1","poin 2","poin 3"]}\n\n'
            "Daftar berita:\n" + "\n".join(lines)
        )
        parsed, used_m = _call_nemotron_json(targets, model_candidates, sys_msg, user_msg, 3600, skey)
        if parsed:
            _sp_chk = " ".join(parsed.get("slide_points") or []) if isinstance(parsed.get("slide_points"), list) else str(parsed.get("slide_points") or "")
            if _looks_english(_sp_chk):
                _retry_msg = user_msg + "\n\nPERINGATAN KERAS: Jawaban sebelumnya masih berbahasa Inggris! Tulis ULANG SELURUH summary dan slide_points 100% dalam BAHASA INDONESIA baku, bebas typo, dan berakhir tanda titik (.)."
                _parsed2, _used2 = _call_nemotron_json(targets, model_candidates, sys_msg, _retry_msg, 3800, skey + "_idretry")
                if _parsed2:
                    parsed, used_m = _parsed2, _used2
        if parsed:
            if used_m and used_m not in models_used:
                models_used.append(used_m)
            by_idx: dict[str, str] = {}
            for _pos, row in enumerate(_unwrap_items_list(parsed), 1):
                if not isinstance(row, dict): continue
                s_txt = _clean_plain_ai_text(row.get("summary") or row.get("ringkasan") or row.get("penjelasan") or row.get("text") or "", 440)
                _ri = row.get("idx") if row.get("idx") is not None else row.get("id")
                d = re.sub(r"\D", "", str(_ri)) if _ri is not None else str(_pos)
                if not d: d = str(_pos)
                if s_txt: by_idx[d] = s_txt
            for idx, it in enumerate(items, 1):
                s_txt = by_idx.get(str(idx), "")
                if s_txt and not _is_copy_of_title(it.get("title") or "", s_txt):
                    _s_clean = s_txt.strip()
                    if _s_clean and _s_clean[-1] not in ".!?":
                        _s_clean += "."
                    it["summary"] = _s_clean
                    it["engine"] = f"rust+{used_m}"
                    total_ok += 1
            pts = _format_numbered_points(parsed.get("slide_points") or parsed.get("aboutNews") or "", max_items=3, max_chars=210)
            if pts:
                slide_sums[skey] = pts
        _rust_tpl_re = re.compile(r"belum ada katalis arah kuat|Ringkasan AI belum tersedia|penggerak pasar, oil dunia|Fokus makro ekonomi dunia|FXStreet, forex, mata uang dunia|^Katalis terdeteksi:", re.I)
        _missing_s123 = [_it for _it in items if not str(_it.get("summary") or "").strip() or _rust_tpl_re.search(str(_it.get("summary") or ""))]
        if _missing_s123:
            _miss_lines = [f"{_p}. {str(_it.get('title') or '').strip()} | {str(_it.get('excerpt') or '').strip()[:200]}" for _p, _it in enumerate(_missing_s123, 1)]
            _fill_prompt = (
                "Tulis ringkasan Bahasa Indonesia (tanpa bahasa Inggris, bebas tanda kurung, 2-3 kalimat bermakna per berita) dengan idx berurutan 1 sampai " + str(len(_missing_s123)) + " serta 3 poin ringkas slide_points.\n"
                'Format JSON wajib: {"slide_points":["poin 1","poin 2","poin 3"],"items":[{"idx":"1","summary":"..."}]}\n'
                "Daftar berita:\n" + "\n".join(_miss_lines)
            )
            _fp, _fm = _call_nemotron_json(targets, model_candidates, sys_msg, _fill_prompt, 3200, f"{skey}_fill")
            if isinstance(_fp, dict):
                if _fm and _fm not in models_used:
                    models_used.append(_fm)
                _fmap = {}
                for _pos, _fr in enumerate(_fp.get("items") or _fp.get("summaries") or _fp.get("articles") or _fp.get("news") or [], 1):
                    if not isinstance(_fr, dict): continue
                    _fs = str(_fr.get("summary") or _fr.get("ringkasan") or _fr.get("text") or "").strip()
                    _ridx = _fr.get("idx") if _fr.get("idx") is not None else _fr.get("id")
                    _fd = re.sub(r"\D", "", str(_ridx)) if _ridx is not None else str(_pos)
                    if not _fd: _fd = str(_pos)
                    if _fs: _fmap[_fd] = _fs
                for _p, _it in enumerate(_missing_s123, 1):
                    _fs = _fmap.get(str(_p), "")
                    if _fs and not _is_copy_of_title(_it.get("title") or "", _fs) and not _rust_tpl_re.search(_fs):
                        _it["summary"] = _fs if _fs[-1] in ".!?" else _fs + "."
                        _it["engine"] = f"rust+{_fm}"
                        total_ok += 1
                _ensure_slide_complete(skey, slabel, items, slide_sums, _rust_tpl_re, _format_numbered_points)
                if isinstance(_fp, dict) and not str(slide_sums.get(skey) or "").strip():
                    _fpts = _format_numbered_points(_fp.get("slide_points") or _fp.get("aboutNews") or "", max_items=3, max_chars=210)
                    if _fpts: slide_sums[skey] = _fpts
        for _it in items:
            _sm = str(_it.get("summary") or "").strip()
            if _rust_tpl_re.search(_sm):
                _ex_fb = str(_it.get("excerpt") or "").strip()
                _it["summary"] = "" if (_rust_tpl_re.search(_ex_fb) or _is_copy_of_title(_it.get("title") or "", _ex_fb)) else _ex_fb
        if not str(slide_sums.get(skey) or "").strip():
            _fb_list = []
            for _it in items:
                _cand = str(_it.get("summary") or "").strip()
                if _cand and not _rust_tpl_re.search(_cand):
                    _fb_list.append(_cand)
                if len(_fb_list) >= 3: break
            if not _fb_list:
                _fb_list = [
                    _trim_complete_sentence(str(_it.get("excerpt") or ""), 200)
                    for _it in items[:3]
                    if _it.get("excerpt")
                    and not _looks_english_only(str(_it.get("excerpt") or ""))
                    and not _rust_tpl_re.search(str(_it.get("excerpt") or ""))
                ]
            if _fb_list:
                slide_sums[skey] = _format_numbered_points(_fb_list, max_items=3, max_chars=260)

    s123_digest = (
        f"=== RINGKASAN SLIDE 1 Makro Ekonomi Dunia, FedWatch, The Fed & Emas ===\n{slide_sums.get('ultra_550b', '-')}\n\n"
        f"=== RINGKASAN SLIDE 2 FXStreet, Forex, Yield Obligasi & Crypto Global ===\n{slide_sums.get('lightning', '-')}\n\n"
        f"=== RINGKASAN SLIDE 3 Geopolitik, Oil Dunia & Ekonomi Global ===\n{slide_sums.get('super', '-')}"
    )
    s4_prompt = (
        "Berikut adalah hasil ringkasan dari Slide 1, Slide 2, dan Slide 3.\n"
        "Tugas Anda menyusun SLIDE 4 NVIDIA Nemotron Bolt & Nano (Dilarang menulis Menteri Fed, gunakan Gubernur/Pejabat The Fed; dilarang mengarang hari libur seperti Independence Day di luar Juli; dilarang tanda baca rusak atau judul Hasil Rangkuman) dalam BAHASA INDONESIA bebas typo (terjemahkan minutes = Risalah The Fed, down drone = menembak jatuh drone, trade truce = gencatan dagang, Nataiu = Nataru, kura = kurs):\n"
        "- `overview`: 2-3 kalimat tajam menyatukan keputusan The Fed, emas, oil, geopolitik, forex, crypto global, ekonomi global, makro, FedWatch, FXStreet & data repo 4 tersaring menjadi inti presisi pergerakan real-time mata uang global, forex & emas.\n"
        "- `cards`: tepat 3 objek merangkum masing-masing Slide 1, 2, dan 3 beserta poin-poin paling penting (`points` array isi 2-3 kalimat/poin padat).\n"
        "- `key_takeaways`: 1-3 poin paling presisi lintas Slide 1-3 + konteks repo 4 untuk dioper bersih ke Ringkasan All-Nvidia Slide 5.\n"
        "Format JSON wajib:\n"
        '{"overview":"...","cards":['
        '{"title":"Ringkasan Makro, FedWatch & Emas","tag":"MAKRO & EMAS","points":["poin 1","poin 2"]},'
        '{"title":"Ringkasan FXStreet, Forex & Crypto","tag":"FOREX & CRYPTO","points":["poin 1","poin 2"]},'
        '{"title":"Ringkasan Geopolitik, Oil & Global","tag":"GEOPOLITIK & OIL","points":["poin 1","poin 2"]}'
        '],"key_takeaways":["poin lintas 1","poin lintas 2","poin lintas 3"]}\n\n'
        + s123_digest
    )
    s4_parsed, s4_model = _call_nemotron_json(targets, model_candidates, sys_msg, s4_prompt, 3400, "slide4_digest")
    import time as _s4_time
    for _s4_try in range(2):
        _s4_ok = isinstance(s4_parsed, dict) and bool(s4_parsed.get("overview") or s4_parsed.get("key_takeaways")) and isinstance(s4_parsed.get("cards"), list) and len(s4_parsed.get("cards") or []) >= 2
        if _s4_ok:
            break
        print(f"[slide4] retry {_s4_try + 2}/3: hasil belum lengkap (cards={len((s4_parsed or {}).get('cards') or [])})")
        _s4_time.sleep(2.5 * (_s4_try + 1))
        _s4_p2, _s4_m2 = _call_nemotron_json(targets, model_candidates, sys_msg, s4_prompt, 3400, f"slide4_digest_r{_s4_try + 2}")
        if isinstance(_s4_p2, dict) and (len(_s4_p2.get("cards") or []) > len((s4_parsed or {}).get("cards") or []) or (not s4_parsed and bool(_s4_p2))):
            s4_parsed, s4_model = _s4_p2, _s4_m2
    b4_cards: list[dict] = []
    if s4_parsed:
        if s4_model and s4_model not in models_used:
            models_used.append(s4_model)
        ov = str(s4_parsed.get("overview") or "").strip()
        kt = _format_numbered_points(s4_parsed.get("key_takeaways") or ([ov] if ov else []), max_items=3, max_chars=210)
        slide_sums["bolt_nano"] = kt or _format_numbered_points(ov, max_items=3, max_chars=210)
        for ci, card in enumerate((s4_parsed.get("cards") or [])[:3], 1):
            if not isinstance(card, dict):
                continue
            ctitle = re.sub(r"^Intisari\s+Slide\s*\d+\s*[•·\-:]?\s*", "Ringkasan ", str(card.get("title") or "Hasil Rangkuman").strip(), flags=re.I)
            ctag = str(card.get("tag") or "POIN PENTING").strip().upper()
            cpts = _format_slide_bullets(card.get("points") or card.get("summary") or [])
            if cpts:
                b4_cards.append({
                    "id": f"s4_digest_{ci}",
                    "rank": ci,
                    "model": s4_model or primary_model,
                    "role": f"slide4_digest_{ci}",
                    "repo": "Sintesis Slide 1-3",
                    "pillar": ctag,
                    "impact": ctag,
                    "currency": "USD / XAU",
                    "title": ctitle,
                    "summary": cpts,
                    "source": "Nvidia Nemotron Bolt & Nano",
                    "url": "",
                    "published_at": result.get("updated_at_wib", ""),
                    "published_wib": "",
                    "is_digest": True,
                    "engine": f"rust+{s4_model}",
                })

    if not b4_cards:
        for ci, (skey, stitle, stag) in enumerate([
            ("ultra_550b", "Ringkasan Makro, FedWatch & Emas", "MAKRO & EMAS"),
            ("lightning", "Ringkasan FXStreet, Forex & Crypto", "FOREX & CRYPTO"),
            ("super", "Ringkasan Geopolitik, Oil & Global", "GEOPOLITIK & OIL"),
        ], 1):
            b4_cards.append({
                "id": f"s4_digest_{ci}",
                "rank": ci,
                "model": primary_model,
                "role": f"slide4_digest_{ci}",
                "repo": "Sintesis Slide 1-3",
                "pillar": stag,
                "impact": stag,
                "currency": "USD / XAU",
                "title": stitle,
                "summary": slide_sums.get(skey) or "Belum ada poin ringkasan pada slide ini.",
                "source": "Nvidia Nemotron Bolt & Nano",
                "url": "",
                "published_wib": "",
                "is_digest": True,
                "engine": "rust+fallback",
            })
    if not slide_sums.get("bolt_nano"):
        _bn_pts = []
        for _bc in b4_cards[:3]:
            _first = re.sub(r"^(?:[•*\-]+\s*|\d+[.)]\s+)", "", re.split(r"\n+", str(_bc.get("summary") or "").strip())[0]).strip()
            if _first and _first not in _bn_pts:
                _bn_pts.append(_first)
        for _sk_fb in ("ultra_550b", "lightning", "super"):
            if len(_bn_pts) >= 3:
                break
            _sv = str(slide_sums.get(_sk_fb) or "").strip()
            if _sv:
                _first = re.sub(r"^(?:[•*\-]+\s*|\d+[.)]\s+)", "", re.split(r"\n+", _sv)[0]).strip()
                if _first and _first not in _bn_pts:
                    _bn_pts.append(_first)
        slide_sums["bolt_nano"] = "\n".join(f"• {_p}" for _p in _bn_pts[:3]) if _bn_pts else slide_sums.get("ultra_550b", "")

    _reg_items = [it for it in (result.get("bolt_nano") or []) if it.get("repo") == "nichsedge/indoscraping" and it.get("title")][:6]
    _reg_block = ("\n\nKONTEKS REGIONAL TERFILTER (RUPIAH, EMAS, BI RATE & INFLASI):\n" + "\n".join(f"- {it.get('title')} ({it.get('source', 'Regional')})" for it in _reg_items)) if _reg_items else ""
    s4_text_for_s5 = slide_sums["bolt_nano"] + "\n\n" + "\n\n".join(
        f"[{c['title']}]\n{c['summary']}" for c in b4_cards
    ) + _reg_block
    cons_gold = result.get("consensus", {}).get("gold", {})
    cons_usd = result.get("consensus", {}).get("usd", {})
    s5_prompt = (
        "Anda menyusun SLIDE 5 (Kesimpulan Pasar Real-Time) berdasarkan hasil rangkuman 12 sumber berita global dan 4 repo (termasuk konteks Rupiah, Emas, BI Rate & inflasi regional yang sudah disaring) berikut ini.\n"
        f"Skor konsensus dasar saat ini -> USD/DXY: {cons_usd.get('verdict')} ({cons_usd.get('bias')}) | XAU/USD: {cons_gold.get('verdict')} ({cons_gold.get('bias')})\n"
        "ATURAN AKURASI & ANTI-TYPO: WAJIB 100% BAHASA INDONESIA (dilarang campur Inggris seperti currently bearish/pressure/yield rises). DILARANG mengarang angka/fakta atau salah terjemah (trade truce = gencatan dagang, minutes = Risalah The Fed, down drone = menembak jatuh drone, Nataiu = Nataru, gerakan kura = gerakan kurs, kebijakan ketat The Fed bukan kekecilan). Arah kalimat WAJIB konsisten dengan verdict/bias. Semua kalimat WAJIB berakhir tanda titik (.).\n"
        f"KUNCI ARAH WAJIB: usd_reason harus 100% searah dengan USD/DXY={cons_usd.get('verdict')} ({cons_usd.get('bias')}) dan gold_reason harus 100% searah dengan XAU/USD={cons_gold.get('verdict')} ({cons_gold.get('bias')}). Jika XAU/USD GOOD FOR GOLD/BULLISH, dilarang menulis sentimen bearish, tekanan penurunan, atau dolar kuat menekan emas. Jika verdict NETRAL, tulis faktor yang saling mengimbangi tanpa klaim dominan kuat/bearish/bullish. DILARANG menyebut Bitcoin/whale/kripto di dalam gold_reason, dan dilarang memakai kata Inggris seperti mood bearish atau liquidity (gunakan sentimen negatif/positif dan likuiditas).\n"
        "Format JSON wajib (SEMUA BAHASA INDONESIA, tajam, objektif, tanpa hiperbola):\n"
        '{"usd_reason":"2-4 kalimat UTUH, tajam & bebas typo dalam BAHASA INDONESIA (sekitar 220-420 karakter) yang merangkum penjelasan final arah USD/DXY dari Slide 4. WAJIB 100% searah dengan skor/verdict USD/DXY dan TANPA label GOOD FOR atau BAD FOR di dalamnya.",'
        '"gold_reason":"2-4 kalimat UTUH, tajam & bebas typo dalam BAHASA INDONESIA (sekitar 220-420 karakter) yang merangkum penjelasan final arah Emas XAU/USD dari Slide 4. WAJIB 100% searah dengan skor/verdict XAU/USD (jika BULLISH dilarang menyebut bearish/tertekan sebagai arah utama saat ini) dan TANPA label GOOD FOR atau BAD FOR di dalamnya.",'
        '"usd_good_for":"1 kalimat presisi kapan/kenapa USD/DXY menguat (GOOD FOR USD).",'
        '"usd_bad_for":"1 kalimat presisi kapan/kenapa USD/DXY melemah (BAD FOR USD).",'
        '"gold_good_for":"1 kalimat presisi kapan/kenapa Emas XAU/USD naik (GOOD FOR GOLD).",'
        '"gold_bad_for":"1 kalimat presisi kapan/kenapa Emas XAU/USD tertekan (BAD FOR GOLD).",'
        '"correlation_map":[{"summary":"Ringkasan penting 1 Makro Dunia, FedWatch, The Fed & Emas XAU/USD.","points":["Poin penting 1 berakhir titik.","Poin penting 2 berakhir titik.","Poin penting 3 berakhir titik."]},{"summary":"Ringkasan penting 2 FXStreet, Forex, Yield Obligasi & Crypto Global.","points":["Poin penting 1 berakhir titik.","Poin penting 2 berakhir titik.","Poin penting 3 berakhir titik."]},{"summary":"Ringkasan penting 3 Geopolitik, Oil Dunia, Ekonomi Global & Rupiah.","points":["Poin penting 1 berakhir titik.","Poin penting 2 berakhir titik.","Poin penting 3 berakhir titik."]}],'
        '"unified_summary":"",'
        '"major_events":['
        '{"event":"Tema penting terverifikasi (WAJIB buat 5 sampai 6 objek berbeda, 100% Bahasa Indonesia, bebas typo)","usdImpact":"GOOD FOR USD atau BAD FOR USD atau NETRAL","goldImpact":"GOOD FOR GOLD atau BAD FOR GOLD atau NETRAL","note":"1-2 kalimat penjelasan dampak akurat ke USD, XAU/USD, dan market."}'
        ']}\n\n'
        "SUMBER RANGKUMAN & KONTEKS REGIONAL:\n" + s4_text_for_s5
    )
    s5_parsed, s5_model = _call_nemotron_json(targets, model_candidates, sys_msg, s5_prompt, 3800, "slide5_from_s4")
    if s5_parsed and any(_looks_english(str(s5_parsed.get(k) or "")) for k in ("usd_reason", "gold_reason", "usd_good_for", "gold_good_for")):
        _s5_retry = s5_prompt + "\n\nPERINGATAN KERAS: Output sebelumnya masih berbahasa Inggris! Tulis ULANG SELURUH field dalam 100% BAHASA INDONESIA baku, bebas typo, dan berakhir tanda titik (.)."
        _s5p2, _s5m2 = _call_nemotron_json(targets, model_candidates, sys_msg, _s5_retry, 4000, "slide5_from_s4_idretry")
        if _s5p2:
            s5_parsed, s5_model = _s5p2, _s5m2
    if s5_parsed:
        if s5_model and s5_model not in models_used:
            models_used.append(s5_model)
        for _rk, _ak in (("usd_reason", "usd"), ("gold_reason", "gold")):
            _raw_r = str(s5_parsed.get(_rk) or "").strip()
            if not _raw_r:
                continue
            _clean_r = re.sub(
                r"\s+[–—-]\s*(?:GOOD|BAD)\s+FOR\b[\s\S]*$",
                "", _raw_r, flags=re.I)
            _clean_r = re.sub(
                r"^\s*(?:GOOD|BAD)\s+FOR\s+(?:USD|GOLD|XAU/USD|DXY)\s*[:–—-]\s*",
                "", _clean_r, flags=re.I)
            _clean_r = re.sub(
                r"\s*\((?:GOOD|BAD)\s+FOR\s+(?:USD|GOLD|XAU/USD|DXY)\)",
                "", _clean_r, flags=re.I)
            _ver_map = {
                "BAD FOR GOLD": "tekanan turun emas",
                "BAD FOR XAU/USD": "tekanan turun emas",
                "GOOD FOR GOLD": "dukungan naik emas",
                "GOOD FOR XAU/USD": "dukungan naik emas",
                "GOOD FOR USD": "penguatan dolar AS",
                "GOOD FOR DXY": "penguatan dolar AS",
                "BAD FOR USD": "pelemahan dolar AS",
                "BAD FOR DXY": "pelemahan dolar AS",
            }
            _clean_r = re.sub(
                r"\b(?:GOOD|BAD)\s+FOR\s+(?:USD|GOLD|XAU/USD|DXY)\b",
                lambda _m: _ver_map.get(" ".join(_m.group(0).upper().split()), ""),
                _clean_r, flags=re.I)
            _clean_r = re.sub(r"\s+([.,;!?])", r"\1", _clean_r)
            _clean_r = re.sub(r"\.{2,}", ".", _clean_r)
            _clean_r = _fix_typo_and_idiom(re.sub(r"\s+", " ", _clean_r).strip())
            _clean_r = re.sub(r"\bmood\s+bearish\b", lambda m: "Sentimen negatif" if m.group(0)[0].isupper() else "sentimen negatif", _clean_r, flags=re.I)
            _clean_r = re.sub(r"\bmood\s+bullish\b", lambda m: "Sentimen positif" if m.group(0)[0].isupper() else "sentimen positif", _clean_r, flags=re.I)
            _clean_r = re.sub(r"\bliquidity\b", lambda m: "Likuiditas" if m.group(0)[0].isupper() else "likuiditas", _clean_r, flags=re.I)
            _clean_r = re.sub(r"\bsaat\s+berakhiran\s+tahun\b", "menjelang akhir tahun", _clean_r, flags=re.I)
            _clean_r = re.sub(r"(?:^|\s)[^.!?]*\b(?:whale\s+)?(?:bitcoin|btc|ethereum|eth|crypto|kripto)\b[^.!?]*[.!?]?", "", _clean_r, flags=re.I).strip() if _ak == "gold" else _clean_r
            _meta_vb = f"{result['consensus'][_ak].get('verdict', '')} {result['consensus'][_ak].get('bias', '')}".upper()
            _low_r = _clean_r.lower()
            _is_neut = ("NETRAL" in _meta_vb or "SIDEWAYS" in _meta_vb)
            _is_bull = (not _is_neut) and ("BULLISH" in _meta_vb or "GOOD FOR" in _meta_vb)
            _is_bear = (not _is_neut) and ("BEARISH" in _meta_vb or "BAD FOR" in _meta_vb)
            _gen_bear = bool(re.search(r"\b(?:sentimen\s+bearish|sentimen\s+negatif|mood\s+bearish|tekanan\s+jual|bias\s+bearish|arah\s+bearish|cenderung\s+bearish|tekanan\s+harga\s+ke\s+arah\s+penurunan|mendorong\s+penurunan|arah\s+penurunan|melemah\s+tajam|anjlok\s+tajam|prospek\s+(?:bearish|negatif|turun|melemah)|(?:currently|saat ini|kini)\s+(?:bearish|melemah|turun|tertekan))\b", _low_r))
            _gen_bull = bool(re.search(r"\b(?:sentimen\s+bullish|sentimen\s+positif|mood\s+bullish|minat\s+beli|bias\s+bullish|arah\s+bullish|cenderung\s+bullish|tekanan\s+harga\s+ke\s+arah\s+kenaikan|mendorong\s+penguatan|mendorong\s+kenaikan|arah\s+kenaikan|menguat\s+tajam|reli\s+tajam|prospek\s+(?:bullish|positif|naik|menguat)|(?:currently|saat ini|kini)\s+(?:bullish|menguat|naik))\b", _low_r))
            if _ak == "gold":
                _asset_bear = bool(re.search(r"\b(?:menekan\s+(?:permintaan\s+)?(?:emas|xau)|dolar\s+(?:as\s+)?kuat\s+mendominasi|emas\s+(?:tertekan|melemah|turun|menghadapi\s+tekanan\s+jual)|penurunan\s+permintaan\s+emas)\b", _low_r))
                _asset_bull = bool(re.search(r"\b(?:menopang\s+(?:kenaikan|penguatan|harga)\s+(?:emas|xau)|emas\s+(?:menguat|naik|didukung))\b", _low_r))
                _neut_bias = bool(re.search(r"\b(?:dolar\s+(?:as\s+)?kuat\s+mendominasi|emas\s+(?:menguat|melemah)\s+tajam)\b", _low_r))
            else:
                _asset_bear = bool(re.search(r"\b(?:menekan\s+(?:dolar|usd|dxy)|(?:dolar|usd|dxy)\s+(?:tertekan|melemah|turun))\b", _low_r))
                _asset_bull = bool(re.search(r"\b(?:menopang\s+(?:penguatan|dolar|usd|dxy)|(?:dolar|usd|dxy)\s+(?:menguat|naik|didukung))\b", _low_r))
                _neut_bias = bool(re.search(r"\b(?:dolar\s+(?:as\s+)?kuat\s+mendominasi|(?:dolar|usd|dxy)\s+(?:menguat|melemah)\s+tajam|kebijakan\s+the\s+fed\s+ketat\s+mendominasi)\b", _low_r))
            _is_contra = (_is_bull and (_gen_bear or _asset_bear)) or (_is_bear and (_gen_bull or _asset_bull)) or (_is_neut and (_gen_bear or _gen_bull or _neut_bias))
            if _clean_r and not _looks_english(_clean_r) and not _is_contra:
                result["consensus"][_ak]["explanation"] = _trim_complete_sentence(_clean_r, max_chars=480)
        for _src_k, _asset, _dst_k in (
            ("usd_good_for", "usd", "goodFor"),
            ("usd_bad_for", "usd", "badFor"),
            ("gold_good_for", "gold", "goodFor"),
            ("gold_bad_for", "gold", "badFor"),
        ):
            if s5_parsed.get(_src_k):
                result["consensus"][_asset][_dst_k] = _fix_typo_and_idiom(str(s5_parsed[_src_k]).strip()) if not _looks_english(str(s5_parsed[_src_k])) else result["consensus"][_asset].get(_dst_k, "")
        if s5_parsed.get("correlation_map"):
            result["correlation_map"] = _format_cross_market_groups(s5_parsed["correlation_map"])
        _us_raw = s5_parsed.get("unified_summary")
        result["unified_summary"] = _format_numbered_points(_us_raw, max_items=5, max_chars=280) if _us_raw else ""
        me_list = []
        for ev in (s5_parsed.get("major_events") or s5_parsed.get("majorEvents") or [])[:6]:
            if isinstance(ev, dict) and ev.get("event") and ev.get("note"):
                _ev_t = str(ev["event"]).strip()
                _ev_n = str(ev["note"]).strip()
                _eui, _egi = _norm_ev_impacts(_ev_t, _ev_n, ev.get("usdImpact"), ev.get("goldImpact"))
                me_list.append({
                    "event": _ev_t,
                    "usdImpact": _eui,
                    "goldImpact": _egi,
                    "note": _ev_n,
                })
        if len(me_list) < 5:
            _seen_ev = {re.sub(r"[^a-z0-9]+", " ", (x.get("event") or "").lower()).strip() for x in me_list}
            _pool = list(b1) + list(b2) + list(b3) + [x for x in (result.get("bolt_nano") or []) if x.get("repo") == "nichsedge/indoscraping"]
            for _it in _pool:
                if len(me_list) >= 6:
                    break
                _ttl = _fix_typo_and_idiom(str(_it.get("title") or "").strip())
                _sum = _fix_typo_and_idiom(str(_it.get("summary") or "").strip())
                if not _sum or _looks_english(_sum):
                    continue
                _k = re.sub(r"[^a-z0-9]+", " ", _ttl.lower()).strip()[:48]
                if not _k or _k in _seen_ev:
                    continue
                _seen_ev.add(_k)
                _ui, _gi = _norm_ev_impacts(
                    _ttl, _sum,
                    _it.get("usdImpact") or _it.get("usd_impact"),
                    _it.get("goldImpact") or _it.get("gold_impact"),
                )
                me_list.append({"event": _trim_complete_sentence(_ttl, 85).rstrip("."), "usdImpact": _ui, "goldImpact": _gi, "note": _trim_complete_sentence(_sum, 220)})
                if len(me_list) >= 5:
                    break
        if me_list:
            result["major_events"] = me_list

    def _clean_s4_txt(_t: str) -> str:
        _t = re.sub(r"\bamid\b", lambda _m: "Di tengah" if _m.group(0)[0].isupper() else "di tengah", str(_t or ""), flags=re.I)
        _t = re.sub(r"\brepo\s*4\b", "data pasar regional", _t, flags=re.I)
        return _t
    for _bc in b4_cards:
        if isinstance(_bc, dict) and _bc.get("summary"):
            _bs = _clean_s4_txt(_fix_typo_and_idiom(str(_bc["summary"])))
            if not re.search(r"(?m)^\s*•\s+", _bs):
                _bs = _format_bullet_points(_bs, max_items=3, max_chars=360)
            _bc["summary"] = _bs
    result["bolt_nano"] = b4_cards
    result["combined"] = b1 + b2 + b3
    # [FINAL_S5_FALLBACK] pastikan major_events, correlation_map & unified_summary selalu terisi dari AI asli
    _cur_me = result.get("major_events") or []
    _bad_me = (not _cur_me) or any(
        re.match(r"^(?:hasil\s+rangkuman|intisari|ringkasan)\b", str(x.get("event") or "").strip(), re.I)
        for x in _cur_me if isinstance(x, dict)
    )
    if _bad_me:
        _seen_fb, _new_me = set(), []
        for _it in (list(b1) + list(b2) + list(b3)):
            if not isinstance(_it, dict):
                continue
            _ttl = _fix_typo_and_idiom(str(_it.get("title") or "").strip())
            if re.match(r"^(?:hasil\s+rangkuman|intisari|ringkasan)\b", _ttl, re.I):
                continue
            _sum = _fix_typo_and_idiom(str(_it.get("summary") or "").strip())
            if not _sum or _looks_english_only(_sum):
                continue
            _key = re.sub(r"[^a-z0-9]+", " ", _ttl.lower()).strip()[:48]
            if not _key or _key in _seen_fb:
                continue
            _seen_fb.add(_key)
            _ui, _gi = _norm_ev_impacts(
                _ttl, _sum,
                _it.get("usdImpact") or _it.get("usd_impact"),
                _it.get("goldImpact") or _it.get("gold_impact"),
            )
            _new_me.append({
                "event": _trim_complete_sentence(_ttl, 90).rstrip("."),
                "usdImpact": _ui,
                "goldImpact": _gi,
                "note": _trim_complete_sentence(_sum, 240),
            })
            if len(_new_me) >= 5:
                break
        if _new_me:
            result["major_events"] = _new_me
    if not str(result.get("correlation_map") or "").strip():
        def _pts_of(_key):
            _raw = str(slide_sums.get(_key) or "")
            _out = []
            for _ln in _raw.splitlines():
                _c = re.sub(r"^\s*(?:[•\-\*]|\d+[.)])\s*", "", _ln).strip()
                if len(_c) >= 24 and not _looks_english_only(_c):
                    _out.append(_trim_complete_sentence(_c, 220))
                if len(_out) >= 3:
                    break
            return _out
        _grp_fb = []
        for _hdr, _sk in (
            ("Makro AS, kebijakan The Fed, yield obligasi, dan arah USD/DXY.", "ultra_550b"),
            ("Geopolitik, permintaan safe-haven, dan arah emas XAU/USD.", "super"),
            ("FX mayor, komoditas energi, dan sentimen kripto serta Rupiah.", "lightning"),
        ):
            _p = _pts_of(_sk)
            if _p:
                _grp_fb.append({"summary": _hdr, "points": _p})
        if _grp_fb:
            result["correlation_map"] = _format_cross_market_groups(_grp_fb)
    if not str(result.get("unified_summary") or "").strip():
        _c_fb = result.get("consensus") or {}
        _u_ex = str((_c_fb.get("usd") or {}).get("explanation") or "").strip()
        _g_ex = str((_c_fb.get("gold") or {}).get("explanation") or "").strip()
        _u_pts = [x for x in (_u_ex, _g_ex) if x]
        if _u_pts:
            result["unified_summary"] = _format_numbered_points(_u_pts, max_items=3, max_chars=280)
    for _sk in list(slide_sums.keys()):
        slide_sums[_sk] = _format_bullet_points(_fix_typo_and_idiom(_clean_s4_txt(slide_sums[_sk])), max_items=3, max_chars=360)
    for _arr in (b1, b2, b3, b4_cards if "b4_cards" in locals() else []):
        for _it in _arr:
            if isinstance(_it, dict):
                for _fk in ("title", "summary"):
                    if _it.get(_fk):
                        _it[_fk] = _fix_typo_and_idiom(_it[_fk])
    if result.get("correlation_map"):
        result["correlation_map"] = _format_cross_market_groups(result["correlation_map"])
    for _ak in ("usd", "gold"):
        _ac = (result.get("consensus") or {}).get(_ak) or {}
        for _fk in ("explanation", "goodFor", "badFor"):
            if _ac.get(_fk):
                _ac[_fk] = _fix_typo_and_idiom(_ac[_fk])
    for _rbk, _rarr in (("ultra_550b", b1), ("lightning", b2), ("super", b3)):
        _sw = _realign_mismatched_summaries(_rarr)
        if _sw:
            print(f"REALIGN: {_rbk} swapped={_sw}")
    result["slide_summaries"] = slide_sums
    result["ai_nim_used"] = bool(models_used)
    result["ai_nim_model"] = models_used[0] if models_used else ""
    print(f"OK: Nemotron chain selesai (used={result['ai_nim_used']}, model={result['ai_nim_model']}, summaries_s123={total_ok}/{total_items}, s4_cards={len(b4_cards)}, s5_events={len(result.get('major_events') or [])})")
    return result


def get_wib_2h_slot() -> tuple[str, str]:
    now_wib = datetime.now(WIB)
    slot_hour = (now_wib.hour // 2) * 2
    next_hour = (slot_hour + 2) % 24
    return f"{now_wib.strftime('%Y-%m-%d')}_WIB_{slot_hour:02d}", f"{slot_hour:02d}:00 - {next_hour:02d}:00 WIB"


def run_pipeline() -> None:
    slot_key, slot_label = get_wib_2h_slot()
    now_wib_str = datetime.now(WIB).strftime("%Y-%m-%d %H:%M:%S WIB")

    raw_articles = collect_all_repos()
    result = run_rust_engine(raw_articles, slot_key, slot_label, now_wib_str)
    if result is None:
        result = fallback_python_engine(raw_articles, slot_key, slot_label, now_wib_str)

    _clean_s123 = _rebalance_slides_clean(result)
    _enrich_raw_excerpts(raw_articles, _clean_s123)
    result = enrich_with_nvidia_nim(result)

    b1 = result.get("ultra_550b", [])
    b2 = result.get("lightning", [])
    b3 = result.get("super", [])
    b4 = result.get("bolt_nano", [])
    combined = result.get("combined", [])
    consensus = result["consensus"]
    stats = result.get("stats", {})

    featured: list[dict] = []
    seen_ids: set[str] = set()
    for bucket in (b1, b2, b3, b4):
        if bucket and bucket[0]["id"] not in seen_ids:
            featured.append(bucket[0])
            seen_ids.add(bucket[0]["id"])
    for it in combined:
        if len(featured) >= 4:
            break
        if it["id"] not in seen_ids:
            featured.append(it)
            seen_ids.add(it["id"])
    if result.get("major_events"):
        major_events = result["major_events"]
    else:
        major_events = [
            {
                "event": it.get("title", ""),
                "usdImpact": it.get("usd_impact", "NETRAL"),
                "goldImpact": it.get("gold_impact", "NETRAL"),
                "note": it.get("summary", ""),
            }
            for it in (b4 if b4 else featured)
        ]

    slide_sums = result.get("slide_summaries") or {}
    nemotron_payload = {
        "version": "v30-nemotron-chain-s13-s4-s5",
        "slot_key": slot_key,
        "slot_label": slot_label,
        "updated_at_wib": now_wib_str,
        "generatedAtTs": int(time.time() * 1000),
        "engine_meta": {
            **stats,
            "ai_nim_used": bool(result.get("ai_nim_used")),
            "ai_nim_model": result.get("ai_nim_model", ""),
        },
        "repos": [
            "ranahaani/GNews",
            "FreshRSS/FreshRSS",
            "koala73/worldmonitor",
            "nichsedge/indoscraping",
        ],
        "slides": {
            "nemotron_1_ultra": {
                "title": "Nemotron Ultra 550B",
                "subtitle": "Makro Ekonomi Dunia, FedWatch, The Fed & Emas",
                "repo": "ranahaani/GNews",
                "items": b1,
                "aboutNews": slide_sums.get("ultra_550b", ""),
            },
            "nemotron_2_lightning": {
                "title": "Nemotron Lightning",
                "subtitle": "FXStreet, Forex, Yield Obligasi & Crypto Global",
                "repo": "FreshRSS/FreshRSS",
                "items": b2,
                "aboutNews": slide_sums.get("lightning", ""),
            },
            "nemotron_3_super": {
                "title": "Nemotron Super",
                "subtitle": "Geopolitik, Oil Dunia & Ekonomi Global",
                "repo": "koala73/worldmonitor",
                "items": b3,
                "aboutNews": slide_sums.get("super", ""),
            },
            "nemotron_4_bolt_nano": {
                "title": "Nvidia Nemotron Bolt & Nano",
                "subtitle": "Sintesis Terpadu · Makro, Forex, Crypto, Oil, Geopolitik & Emas",
                "repo": "12 Sumber + 4 Repo Tersaring",
                "items": b4,
                "aboutNews": slide_sums.get("bolt_nano", ""),
            },
            "nemotron_5_consensus": consensus,
        },
        "consensus": consensus,
        "majorEvents": major_events,
        "correlationMap": result.get("correlation_map", ""),
        "unifiedSummary": result.get("unified_summary", ""),
        "rawMacroNews": b1,
        "rawGlobalNews": b2 + b3,
        "rawLocalNews": result.get("local_clean", []),
        "items": combined,
    }

    latest_news_payload = {
        "version": "v30-nemotron-chain-s13-s4-s5",
        "slot_key": slot_key,
        "slot_label": slot_label,
        "updated_at_wib": now_wib_str,
        "generatedAtTs": nemotron_payload["generatedAtTs"],
        "count": len(combined),
        "engine_meta": nemotron_payload["engine_meta"],
        "consensus": consensus,
        "articles": combined,
        "items": combined,
    }

    (DATA_DIR / "nemotron_family.json").write_text(
        json.dumps(_ensure_family_payload_clean(nemotron_payload), ensure_ascii=False, indent=2), encoding="utf-8"
    )
    try:
        import importlib.util as _gfxc_iu
        _gfxc_sp = Path(__file__).with_name('sanitize_news_outputs.py')
        if _gfxc_sp.exists():
            _gfxc_spec = _gfxc_iu.spec_from_file_location('_gfxc_san', str(_gfxc_sp))
            _gfxc_mod = _gfxc_iu.module_from_spec(_gfxc_spec)
            _gfxc_spec.loader.exec_module(_gfxc_mod)
            _gfxc_mod.sanitize_all(DATA_DIR)
    except Exception as _gfxc_e:
        print('[WARN] sanitize_news_outputs:', _gfxc_e)
    (DATA_DIR / "latest_news.json").write_text(
        json.dumps(latest_news_payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (DATA_DIR / "news.json").write_text(
        json.dumps(latest_news_payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    print(
        f"SUKSES [{slot_key}] engine={stats.get('engine')} nim={result.get('ai_nim_used')} | "
        f"raw={stats.get('raw_count')} accepted={stats.get('accepted_count')} "
        f"drop_irrel={stats.get('dropped_irrelevant')} drop_dup={stats.get('dropped_duplicate')} | "
        f"AI#1={len(b1)} AI#2={len(b2)} AI#3={len(b3)} AI#4={len(b4)} | "
        f"GOLD={consensus['gold']['verdict']} | USD={consensus['usd']['verdict']}"
    )


if __name__ == "__main__":
    run_pipeline()
