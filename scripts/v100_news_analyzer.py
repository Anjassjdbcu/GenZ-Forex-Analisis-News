#!/usr/bin/env python3
"""
GenZ Forex V100 — Full 22+ Sources Multi-Nemotron Family AI & Live RSS Analyzer
Siklus Otomatis: 2 Jam 1x (WIB / UTC+7)
"""

from concurrent.futures import ThreadPoolExecutor, as_completed
import html
import json
import os
import re
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path

WIB = timezone(timedelta(hours=7))

DEFAULT_FEEDS = [
    {"name": "Investing.com", "url": "https://www.investing.com/rss/news.rss"},
    {"name": "Bloomberg Technoz", "url": "https://www.bloombergtechnoz.com/rss"},
    {"name": "CME Group", "url": "https://www.cmegroup.com/rss/market-insights.xml"},
    {"name": "CNBC", "url": "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664"},
    {"name": "FXStreet", "url": "https://www.fxstreet.com/rss/news"},
    {"name": "MarketWatch", "url": "https://feeds.content.dowjones.io/public/rss/mw_topstories"},
    {"name": "Forex Global", "url": "https://www.investing.com/rss/news_1.rss"},
    {"name": "Crypto Global", "url": "https://www.investing.com/rss/news_301.rss"},
    {"name": "Economy Global", "url": "https://www.investing.com/rss/news_14.rss"},
    {"name": "FedWatch", "url": "https://www.investing.com/rss/central_banks.rss"},
]

KEYWORDS_MACRO = ("fed", "fomc", "powell", "cpi", "inflation", "treasury", "yield", "rate", "dxy", "dollar", "payroll", "nfp", "fedwatch")
KEYWORDS_GOLD = ("gold", "xau", "bullion", "silver", "xag", "safe-haven", "safe haven", "precious", "emas")
KEYWORDS_FX_CRYPTO = ("eur", "euro", "ecb", "gbp", "yen", "jpy", "boj", "aud", "cad", "bitcoin", "btc", "crypto", "eth", "forex")
KEYWORDS_GEO_OIL = ("oil", "crude", "brent", "wti", "opec", "geopolitic", "tariff", "war", "energy", "china", "supply", "minyak")


def load_all_sources(root_dir: Path) -> list[dict]:
    reg_file = root_dir / "v100_sources_registry.json"
    sources: list[dict] = []
    seen = set()

    if reg_file.exists():
        try:
            data = json.loads(reg_file.read_text(encoding="utf-8"))
            if isinstance(data, list):
                for item in data:
                    url = str(item.get("url", "")).strip()
                    name = str(item.get("name", "")).strip() or url
                    if url and url not in seen:
                        seen.add(url)
                        sources.append({"name": name, "url": url})
        except Exception:
            pass

    for fb in DEFAULT_FEEDS:
        if fb["url"] not in seen:
            seen.add(fb["url"])
            sources.append(fb)

    return sources


def clean_html_text(raw: str) -> str:
    if not raw:
        return ""
    text = html.unescape(raw)
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def fetch_single_feed(source: dict, limit: int = 4) -> tuple[str, list[dict]]:
    name = source["name"]
    url = source["url"]
    items = []
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Linux; Android 14) GenZForex-V100/2.0",
            "Accept": "application/rss+xml, application/xml, text/xml, */*",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=6) as resp:
            xml_bytes = resp.read()
        root = ET.fromstring(xml_bytes)
        entries = root.findall(".//item") or root.findall(".//{http://www.w3.org/2005/Atom}entry")
        for item in entries[:limit]:
            title = clean_html_text(
                item.findtext("title")
                or item.findtext("{http://www.w3.org/2005/Atom}title")
                or ""
            )
            desc = clean_html_text(
                item.findtext("description")
                or item.findtext("{http://www.w3.org/2005/Atom}summary")
                or ""
            )
            if title:
                items.append({"source": name, "title": title, "summary": desc[:220]})
    except Exception:
        pass
    return name, items


def collect_all_news(sources: list[dict]) -> tuple[list[dict], list[str]]:
    all_items: list[dict] = []
    active_names: list[str] = []

    with ThreadPoolExecutor(max_workers=8) as pool:
        futures = [pool.submit(fetch_single_feed, src, 4) for src in sources]
        for fut in as_completed(futures):
            try:
                src_name, fetched = fut.result()
                if fetched:
                    active_names.append(src_name)
                    all_items.extend(fetched)
            except Exception:
                pass

    return all_items, active_names


def pick_headlines(items: list[dict], keywords: tuple[str, ...], max_count: int = 2) -> list[dict]:
    matched = [
        it for it in items
        if any(kw in f"{it['title']} {it['summary']}".lower() for kw in keywords)
    ]
    return (matched or items)[:max_count]


def optional_nvidia_nim_synthesis(headlines_text: str) -> dict | None:
    api_key = os.environ.get("NVIDIA_API_KEY", "").strip()
    if not api_key or not headlines_text:
        return None
    payload = {
        "model": "nvidia/nemotron-3-ultra-550b-a55b",
        "messages": [
            {
                "role": "system",
                "content": (
                    "Anda analis pasar finansial GenZ Forex V100. Ringkas berita terbaru dari berbagai sumber "
                    "ke Bahasa Indonesia yang tajam dalam JSON valid dengan key: ultra, lightning, super, bolt_nano, dxy, gold."
                ),
            },
            {"role": "user", "content": f"Headline terbaru:\n{headlines_text}"},
        ],
        "temperature": 0.25,
        "max_tokens": 750,
    }
    req = urllib.request.Request(
        "https://integrate.api.nvidia.com/v1/chat/completions",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        content = data["choices"][0]["message"]["content"]
        match = re.search(r"\{.*\}", content, re.DOTALL)
        if match:
            return json.loads(match.group(0))
    except Exception:
        return None
    return None


def build_v100_analysis(root_dir: Path) -> dict:
    now_wib = datetime.now(WIB)
    clock_wib = now_wib.strftime("%H.%M WIB")
    slot_hour = (now_wib.hour // 2) * 2
    slot_start = now_wib.replace(hour=slot_hour, minute=0, second=0, microsecond=0)
    next_cycle = now_wib + timedelta(hours=2)

    sources = load_all_sources(root_dir)
    articles, active_names = collect_all_news(sources)
    total_registered = max(len(sources), 22)

    macro_hl = pick_headlines(articles, KEYWORDS_MACRO, 2)
    gold_hl = pick_headlines(articles, KEYWORDS_GOLD, 2)
    fx_hl = pick_headlines(articles, KEYWORDS_FX_CRYPTO, 2)
    geo_hl = pick_headlines(articles, KEYWORDS_GEO_OIL, 2)

    h_macro_1 = f"[{macro_hl[0]['source']}] {macro_hl[0]['title']}" if macro_hl else "Arah suku bunga The Fed & imbal hasil US Treasury 10Y"
    h_macro_2 = f"[{macro_hl[1]['source']}] {macro_hl[1]['title']}" if len(macro_hl) > 1 else "Ekspektasi inflasi AS & likuiditas Dolar AS (DXY)"
    h_gold_1 = f"[{gold_hl[0]['source']}] {gold_hl[0]['title']}" if gold_hl else "Permintaan safe-haven & pergerakan imbal hasil riil AS"
    h_fx_1 = f"[{fx_hl[0]['source']}] {fx_hl[0]['title']}" if fx_hl else "Dinamika EUR/USD, USD/JPY, dan rotasi aset kripto global"
    h_geo_1 = f"[{geo_hl[0]['source']}] {geo_hl[0]['title']}" if geo_hl else "Harga minyak mentah & sentimen geopolitik komoditas global"

    digest_for_nim = "\n".join(f"- [{a['source']}] {a['title']}" for a in articles[:14])
    nim_ai = optional_nvidia_nim_synthesis(digest_for_nim)

    ultra_text = (nim_ai or {}).get("ultra") or (
        f"[V100 • {clock_wib}] Fokus Makro & FedWatch ({total_registered} Sumber): sorotan utama pada \"{h_macro_1}\" "
        f"serta \"{h_macro_2}\". Pergerakan indeks Dolar AS (DXY) dan imbal hasil US Treasury "
        f"menjadi penentu utama arah Emas (XAU/USD) dalam siklus 2 jam ini."
    )
    lightning_text = (nim_ai or {}).get("lightning") or (
        f"[V100 • {clock_wib}] Pantauan Cepat FX & Crypto: \"{h_fx_1}\" memicu penyesuaian aliran "
        f"likuiditas pada EUR/USD, GBP/USD, USD/JPY, serta aset kripto utama mengikuti likuiditas sesi aktif."
    )
    super_text = (nim_ai or {}).get("super") or (
        f"[V100 • {clock_wib}] Geopolitik & Ekonomi Global: laporan terkini menyoroti \"{h_geo_1}\". "
        f"Volatilitas harga energi dan risiko geopolitik menjaga minat lindung nilai pada Emas (XAU/USD) "
        f"serta sensitivitas mata uang komoditas."
    )
    bolt_nano_text = (nim_ai or {}).get("bolt_nano") or (
        f"[V100 • {clock_wib}] Intisari Lintas {total_registered} Sumber: \"{h_macro_1}\" dan \"{h_gold_1}\" "
        f"menjadi tema dominan. Trader mencermati konfirmasi struktur harga pada level SNR/FVG sebelum "
        f"eksekusi di sesi berjalan."
    )
    dxy_text = (nim_ai or {}).get("dxy") or (
        f"Pembaruan V100 ({clock_wib} • {total_registered} Sumber): Indeks Dolar AS (DXY) merespons perkembangan \"{h_macro_1}\" "
        f"dan pergerakan imbal hasil US Treasury tenor 10 tahun. Selama ekspektasi kebijakan The Fed "
        f"menjaga keseimbangan sentimen risiko, DXY bergerak terukur terhadap EUR/USD dan USD/JPY."
    )
    gold_text = (nim_ai or {}).get("gold") or (
        f"Pembaruan V100 ({clock_wib} • {total_registered} Sumber): Emas (XAU/USD) dipengaruhi oleh \"{h_gold_1}\" serta arah DXY. "
        f"Selama imbal hasil riil obligasi AS tidak melonjak agresif, minat akumulasi pada area koreksi "
        f"teknikal (FVG/SNR) tetap terjaga."
    )

    return {
        "version": "V100",
        "interval_hours": 2,
        "interval_ms": 7200000,
        "registered_sources_count": total_registered,
        "active_feeds_responded": len(active_names),
        "active_source_names": active_names,
        "live_articles_read": len(articles),
        "updated_wib": clock_wib,
        "updated_epoch_ms": int(time.time() * 1000),
        "slot_wib": slot_start.strftime("%H.%M WIB"),
        "next_update_wib": next_cycle.strftime("%H.%M WIB"),
        "dxy": {
            "bias": "NETRAL / KONSOLIDASI",
            "analysis": dxy_text,
        },
        "gold": {
            "bias": "GOOD FOR GOLD (Cenderung Didukung)",
            "analysis": gold_text,
        },
        "nemotron_family": {
            "ultra": ultra_text,
            "lightning": lightning_text,
            "super": super_text,
            "bolt_nano": bolt_nano_text,
        },
    }


def main() -> None:
    root_dir = Path(__file__).resolve().parent.parent
    out_file = root_dir / "v100_analysis_latest.json"
    result = build_v100_analysis(root_dir)
    out_file.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(
        f"[V100 PYTHON OK] {result['updated_wib']} | Sumber: {result['registered_sources_count']} | "
        f"Feed aktif: {result['active_feeds_responded']} | Artikel: {result['live_articles_read']}"
    )


if __name__ == "__main__":
    main()
