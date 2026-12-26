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
        try:
            age_hours = (datetime.now(WIB) - datetime.fromisoformat(ts_iso)).total_seconds() / 3600.0
            if age_hours > 72.0:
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

    # 1. ranahaani/GNews -> ultra_550b
    macro_queries = [
        ('"Non-Farm Payrolls" OR "initial jobless claims" OR "US weekly jobless claims" OR "ADP Employment"', "Tenaga Kerja (NFP/Claims/ADP)"),
        ('"US CPI" OR "Core CPI" OR "Core PCE" OR "US PPI" OR "US inflation"', "Inflasi (CPI/PCE/PPI)"),
        ('"US GDP" OR "ISM Manufacturing" OR "ISM Services" OR "US PMI"', "Pertumbuhan & Produksi (GDP/PMI/ISM)"),
        ('"US Retail Sales" OR "Core Retail Sales" OR "Consumer Confidence"', "Konsumsi (Retail Sales/Confidence)"),
        ('"FOMC" OR "FOMC Minutes" OR "Federal Reserve" "interest rate"', "Kebijakan Moneter (FOMC/Minutes)"),
        ('"CME Group" OR "FedWatch" OR "rate cut probability"', "CME Group & FedWatch"),
    ]
    for q, pillar in macro_queries:
        for it in gnews_search(q, when="8h", lang="en", country="US", limit=4):
            it.update({"bucket": "ultra_550b", "repo": "ranahaani/GNews", "pillar_hint": pillar})
            all_raw.append(it)

    # 2. koala73/worldmonitor -> lightning
    geo_feeds = [
        ("https://feeds.bbci.co.uk/news/world/rss.xml", "WorldMonitor • BBC World"),
        ("https://www.aljazeera.com/xml/rss/all.xml", "WorldMonitor • Al Jazeera"),
        ("https://news.google.com/rss/search?q=" + urllib.parse.quote("gold price XAUUSD OR Strait of Hormuz OR geopolitical oil OR central bank gold when:10h") + "&hl=en&gl=US&ceid=US:en", "WorldMonitor • Geopolitics & Gold"),
    ]
    for url, src in geo_feeds:
        try:
            for it in parse_rss_xml(fetch_url(url, timeout=10), default_source=src, limit=6):
                it.update({"bucket": "lightning", "repo": "koala73/worldmonitor", "pillar_hint": "Geopolitik & Safe-Haven XAU/USD"})
                all_raw.append(it)
        except Exception as exc:
            print(f"WARN: feed gagal [{src}]: {type(exc).__name__} ({exc})")
            continue

    # 3. FreshRSS/FreshRSS -> super
    rss_feeds = [
        ("https://www.fxstreet.com/rss/news", "FreshRSS • FXStreet"),
        ("https://www.investing.com/rss/news_25.rss", "FreshRSS • Investing Forex"),
        ("https://www.investing.com/rss/news_1.rss", "FreshRSS • Investing Commodities"),
        ("https://feeds.marketwatch.com/marketwatch/topstories/", "FreshRSS • MarketWatch"),
    ]
    for url, src in rss_feeds:
        try:
            for it in parse_rss_xml(fetch_url(url, timeout=10), default_source=src, limit=6):
                it.update({"bucket": "super", "repo": "FreshRSS/FreshRSS", "pillar_hint": "Yield Obligasi & Sesi Global"})
                all_raw.append(it)
        except Exception as exc:
            print(f"WARN: feed gagal [{src}]: {type(exc).__name__} ({exc})")
            continue

    # 4. nichsedge/indoscraping -> bolt_nano
    id_feeds = [
        ("https://www.cnbcindonesia.com/market/rss", "IndoScraping • CNBC Indonesia Market"),
        ("https://news.google.com/rss/search?q=" + urllib.parse.quote('"harga emas" OR "rupiah" OR "dolar AS" OR "The Fed" OR "BI Rate" when:12h') + "&hl=id&gl=ID&ceid=ID:id", "IndoScraping • Pasar & Emas ID"),
    ]
    for url, src in id_feeds:
        try:
            for it in parse_rss_xml(fetch_url(url, timeout=10), default_source=src, limit=6):
                it.update({"bucket": "bolt_nano", "repo": "nichsedge/indoscraping", "pillar_hint": "Pasar & Komoditas Regional"})
                all_raw.append(it)
        except Exception as exc:
            print(f"WARN: feed gagal [{src}]: {type(exc).__name__} ({exc})")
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
        "bolt_nano": "Nemotron Bolt & Nano",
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
            "usd_impact": s["usd_tag"],
            "gold_impact": s["gold_tag"],
            "usd_score": s["usd_score"],
            "gold_score": s["gold_score"],
            "engine": "python-strict-fallback",
        })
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


def enrich_with_nvidia_nim(result: dict) -> dict:
    """Bila GitHub Secret NVIDIA_API_KEYS diset, hasilkan ringkasan Bahasa Indonesia per berita & konsensus Slide 5."""
    raw_keys = os.environ.get("NVIDIA_API_KEYS") or os.environ.get("NVIDIA_API_KEY") or ""
    keys = [k.strip() for k in re.split(r"[\s,;]+", raw_keys) if k.strip()]
    if not keys:
        keys = _load_nvidia_keys_from_supabase()
    combined = result.get("combined", [])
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
    if not targets:
        print("WARN: NVIDIA_API_KEYS & fallback ai-proxy tidak tersedia — ringkasan AI dilewati.")
        result["ai_nim_used"] = False
        return result
    if not combined:
        print("WARN: daftar berita kosong — ringkasan AI NVIDIA NIM dilewati.")
        result["ai_nim_used"] = False
        return result

    model = (os.environ.get("NVIDIA_NEWS_MODEL") or "nvidia/nemotron-3.5-lightning-30b-a3b").strip()
    if model == "nvidia/nemotron-3.5-super-v1-120b-a12b":
        model = "nvidia/nemotron-3.5-super-vl-120b-a12b"
    if not model.startswith("nvidia/"):
        print(f"WARN: model {model} bukan nvidia/* — kembali ke nvidia/nemotron-3.5-lightning-30b-a3b")
        model = "nvidia/nemotron-3.5-lightning-30b-a3b"
    digest_lines = []
    for i, it in enumerate(combined, 1):
        src = re.sub(r"^(?:FreshRSS|IndoScraping|GNews|WorldMonitor)\s*[-•|:]\s*", "", str(it.get("source") or ""), flags=re.I).strip()
        snip = str(it.get("snippet") or it.get("description") or "")[:160].replace("\n", " ").strip()
        extra = f" | Cuplikan={snip}" if snip else ""
        digest_lines.append(f"{i}. [{it.get('role')}] {it.get('title')} | Sumber={src}{extra}")

    prompt = (
        "Anda adalah analis makro GenZ Forex. Jawab HANYA dalam Bahasa Indonesia dan HANYA JSON valid tanpa markdown.\n"
        "JANGAN menambah berita fiktif di luar daftar. Perhatikan negasi secara teliti "
        "(contoh: 'hawkish members lose voting rights' berarti FOMC menjadi lebih dovish, BUKAN hawkish).\n"
        "Format JSON wajib:\n"
        '{"summaries":[{"idx":1,"summary":"1-2 kalimat ringkas inti berita (tanpa label GOOD/BAD USD/GOLD)."}],'
        '"slide_summaries":{"ultra_550b":"1-2 kalimat tema utama","lightning":"1-2 kalimat tema utama","super":"1-2 kalimat tema utama","bolt_nano":"1-2 kalimat tema utama"},'
        '"usd_reason":"2 kalimat sebab-akibat arah USD/DXY khusus slide kesimpulan akhir.",'
        '"gold_reason":"2 kalimat sebab-akibat arah XAU/USD khusus slide kesimpulan akhir.",'
        '"correlation_map":"2 kalimat hubungan lintas berita makro, yield, USD, dan emas.",'
        '"unified_summary":"3-4 kalimat ringkasan eksekutif untuk slide terakhir."}\n\n'
        "Daftar berita:\n" + "\n".join(digest_lines)
    )
    body = json.dumps({
        "model": model,
        "temperature": 0.2,
        "max_tokens": 2000,
        "stream": False,
        "chat_template_kwargs": {"enable_thinking": False},
        "messages": [
            {"role": "system", "content": "Balas hanya JSON valid dalam Bahasa Indonesia tanpa blok kode markdown."},
            {"role": "user", "content": prompt},
        ],
    }).encode("utf-8")

    base_payload = json.loads(body.decode("utf-8") if isinstance(body, (bytes, bytearray)) else body)
    model_candidates = []
    for _m in (
        model,
        "nvidia/nemotron-3.5-lightning-30b-a3b",
        "nvidia/nemotron-3.5-super-vl-120b-a12b",
        "nvidia/nemotron-3.5-bolt-e4b",
        "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
        "nvidia/nemotron-3-ultra-550b-a55b",
    ):
        if _m and _m not in model_candidates:
            model_candidates.append(_m)
    attempts = [
        (ki, target_label, endpoint_url, req_headers, cand_model)
        for ki, (target_label, endpoint_url, req_headers) in enumerate(targets, 1)
        for cand_model in model_candidates
    ]
    skip_targets = set()
    seen_4xx = set()
    for ki, target_label, endpoint_url, req_headers, cand_model in attempts:
        if ki in skip_targets:
            continue
        api_key = target_label
        model = cand_model
        req_body = json.dumps(dict(base_payload, model=cand_model), ensure_ascii=False).encode("utf-8")
        req = urllib.request.Request(
            endpoint_url,
            data=req_body,
            headers=req_headers,
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=75, context=_ssl_ctx()) as resp:
                data = json.loads(resp.read().decode("utf-8", errors="ignore"))
            choice = (data.get("choices") or [{}])[0]
            finish_reason = choice.get("finish_reason", "")
            content = ((choice.get("message") or {}).get("content") or "").strip()
            content = re.sub(r"<think>[\s\S]*?</think>", "", content, flags=re.I).strip()
            content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content, flags=re.I).strip()
            m = re.search(r"\{.*\}", content, re.S)
            if not m:
                print(f"WARN: NVIDIA NIM key#{ki} model={model} tanpa JSON (finish={finish_reason}, len={len(content)})")
                continue
            parsed = json.loads(m.group(0))
            by_idx = {}
            for x in parsed.get("summaries", []):
                if not isinstance(x, dict) or "idx" not in x or not x.get("summary"):
                    continue
                digits = re.sub(r"\D", "", str(x["idx"]))
                if digits:
                    by_idx[digits] = str(x["summary"]).strip()
            for i, it in enumerate(combined, 1):
                si = str(i)
                if si in by_idx:
                    it["summary"] = by_idx[si]
                    it["engine"] = f"rust+{model}"
            id_to_sum = {it["id"]: it["summary"] for it in combined if it.get("id")}
            for bkey in ("ultra_550b", "lightning", "super", "bolt_nano"):
                for it in result.get(bkey, []):
                    if it.get("id") in id_to_sum:
                        it["summary"] = id_to_sum[it["id"]]
                        it["engine"] = f"rust+{model}"
            if isinstance(parsed.get("slide_summaries"), dict):
                result["slide_summaries"] = {
                    k: str(v).strip() for k, v in parsed["slide_summaries"].items() if v
                }
            if parsed.get("usd_reason"):
                result["consensus"]["usd"]["explanation"] = str(parsed["usd_reason"]).strip()
            if parsed.get("gold_reason"):
                result["consensus"]["gold"]["explanation"] = str(parsed["gold_reason"]).strip()
            if parsed.get("correlation_map"):
                result["correlation_map"] = str(parsed["correlation_map"]).strip()
            if parsed.get("unified_summary"):
                result["unified_summary"] = str(parsed["unified_summary"]).strip()
            result["ai_nim_used"] = True
            result["ai_nim_model"] = model
            print(f"OK: NVIDIA NIM aktif (key#{ki}, model={model}, summaries={len(by_idx)}/{len(combined)})")
            return result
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
            tag = f"{type(exc).__name__} HTTP {http_code}{detail}" if http_code else type(exc).__name__
            print(f"WARN: NVIDIA NIM key#{ki} model={model} dilewati ({tag})")
            continue
    if not result.get("ai_nim_used") and (404 in seen_4xx or 410 in seen_4xx):
        try:
            _mr = urllib.request.Request("https://integrate.api.nvidia.com/v1/models", headers={"User-Agent": "GenZForex-NewsPipeline/1.0"})
            with urllib.request.urlopen(_mr, timeout=15, context=_ssl_ctx()) as _resp:
                _md = json.loads(_resp.read().decode("utf-8", errors="ignore")).get("data") or []
                _ids = sorted({str(_x.get("id", "")) for _x in _md if isinstance(_x, dict) and _x.get("id")})
                print(f"INFO: /v1/models ({len(_ids)}): " + ", ".join(_ids))
        except Exception as _me:
            print(f"WARN: gagal cek /v1/models: {type(_me).__name__}")

    result["ai_nim_used"] = False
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
    major_events = [
        {
            "event": it["title"],
            "usdImpact": it["usd_impact"],
            "goldImpact": it["gold_impact"],
            "note": it["summary"],
        }
        for it in featured
    ]

    slide_sums = result.get("slide_summaries") or {}
    nemotron_payload = {
        "version": "v29-rust-python-nvidia-4repos",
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
            "koala73/worldmonitor",
            "FreshRSS/FreshRSS",
            "nichsedge/indoscraping",
        ],
        "slides": {
            "nemotron_1_ultra": {
                "title": "Nemotron Ultra 550B",
                "subtitle": "Makro & Bank Sentral (6 Pilar USD/DXY & FedWatch)",
                "repo": "ranahaani/GNews",
                "items": b1,
                "aboutNews": slide_sums.get("ultra_550b", ""),
            },
            "nemotron_2_lightning": {
                "title": "Nemotron Lightning",
                "subtitle": "Geopolitik & Safe-Haven Emas (XAU/USD)",
                "repo": "koala73/worldmonitor",
                "items": b2,
                "aboutNews": slide_sums.get("lightning", ""),
            },
            "nemotron_3_super": {
                "title": "Nemotron Super",
                "subtitle": "Yield Obligasi & Feed Finansial Lintas Sesi",
                "repo": "FreshRSS/FreshRSS",
                "items": b3,
                "aboutNews": slide_sums.get("super", ""),
            },
            "nemotron_4_bolt_nano": {
                "title": "Nemotron Bolt & Nano",
                "subtitle": "Pasar & Komoditas Regional Indonesia",
                "repo": "nichsedge/indoscraping",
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
        "items": combined,
    }

    latest_news_payload = {
        "version": "v29-rust-python-nvidia-4repos",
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
        json.dumps(nemotron_payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )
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
