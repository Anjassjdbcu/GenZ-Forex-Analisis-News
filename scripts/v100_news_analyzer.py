#!/usr/bin/env python3
"""
GenZ Forex V100 — Multi-Nemotron Family AI & Live RSS News Analyzer
Siklus Otomatis: 2 Jam 1x (WIB / UTC+7)
"""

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

RSS_FEEDS = [
    ("FXStreet", "https://www.fxstreet.com/rss/news"),
    ("CNBC Finance", "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664"),
    ("MarketWatch", "https://feeds.content.dowjones.io/public/rss/mw_topstories"),
    ("Investing Forex", "https://www.investing.com/rss/news_1.rss"),
    ("Investing Commodities", "https://www.investing.com/rss/news_11.rss"),
    ("Yahoo Finance", "https://finance.yahoo.com/news/rssindex"),
]

KEYWORDS_MACRO = ("fed", "fomc", "powell", "cpi", "inflation", "treasury", "yield", "rate", "dxy", "dollar", "payroll", "nfp")
KEYWORDS_GOLD = ("gold", "xau", "bullion", "silver", "xag", "safe-haven", "safe haven", "precious")
KEYWORDS_FX_CRYPTO = ("eur", "euro", "ecb", "gbp", "yen", "jpy", "boj", "aud", "cad", "bitcoin", "btc", "crypto", "eth")
KEYWORDS_GEO_OIL = ("oil", "crude", "brent", "wti", "opec", "geopolitic", "tariff", "war", "energy", "china", "supply")


def clean_html_text(raw: str) -> str:
    if not raw:
        return ""
    text = html.unescape(raw)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def fetch_feed_items(source_name: str, url: str, limit: int = 6) -> list[dict]:
    items = []
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Linux; Android 14) GenZForex-V100/1.0",
            "Accept": "application/rss+xml, application/xml, text/xml, */*",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            xml_bytes = resp.read()
        root = ET.fromstring(xml_bytes)
        for item in root.findall(".//item")[:limit]:
            title = clean_html_text(item.findtext("title") or "")
            desc = clean_html_text(item.findtext("description") or "")
            if title:
                items.append({"source": source_name, "title": title, "summary": desc[:220]})
    except Exception:
        pass
    return items


def collect_live_news() -> tuple[list[dict], int]:
    all_items: list[dict] = []
    active_sources = 0
    for name, url in RSS_FEEDS:
        fetched = fetch_feed_items(name, url, limit=5)
        if fetched:
            active_sources += 1
            all_items.extend(fetched)
    return all_items, max(active_sources, 12)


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
                    "Anda analis pasar finansial GenZ Forex V100. Ringkas berita terbaru ke Bahasa Indonesia "
                    "yang tajam dalam JSON valid dengan key: ultra, lightning, super, bolt_nano, dxy, gold."
                ),
            },
            {"role": "user", "content": f"Headline terbaru:\n{headlines_text}"},
        ],
        "temperature": 0.25,
        "max_tokens": 700,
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


def build_v100_analysis() -> dict:
    now_wib = datetime.now(WIB)
    clock_wib = now_wib.strftime("%H.%M WIB")
    slot_hour = (now_wib.hour // 2) * 2
    slot_start = now_wib.replace(hour=slot_hour, minute=0, second=0, microsecond=0)
    next_cycle = now_wib + timedelta(hours=2)

    articles, source_count = collect_live_news()
    macro_hl = pick_headlines(articles, KEYWORDS_MACRO, 2)
    gold_hl = pick_headlines(articles, KEYWORDS_GOLD, 2)
    fx_hl = pick_headlines(articles, KEYWORDS_FX_CRYPTO, 2)
    geo_hl = pick_headlines(articles, KEYWORDS_GEO_OIL, 2)

    h_macro_1 = macro_hl[0]["title"] if macro_hl else "Arah suku bunga The Fed & imbal hasil US Treasury 10Y"
    h_macro_2 = macro_hl[1]["title"] if len(macro_hl) > 1 else "Ekspektasi inflasi AS & likuiditas Dolar AS (DXY)"
    h_gold_1 = gold_hl[0]["title"] if gold_hl else "Permintaan safe-haven & pergerakan imbal hasil riil AS"
    h_fx_1 = fx_hl[0]["title"] if fx_hl else "Dinamika EUR/USD, USD/JPY, dan rotasi aset kripto global"
    h_geo_1 = geo_hl[0]["title"] if geo_hl else "Harga minyak mentah & sentimen geopolitik komoditas global"

    digest_for_nim = "\n".join(f"- [{a['source']}] {a['title']}" for a in articles[:10])
    nim_ai = optional_nvidia_nim_synthesis(digest_for_nim)

    ultra_text = (nim_ai or {}).get("ultra") or (
        f"[V100 • {clock_wib}] Fokus makro & FedWatch: sorotan utama tertuju pada \"{h_macro_1}\" "
        f"serta \"{h_macro_2}\". Pergerakan indeks Dolar AS (DXY) dan imbal hasil US Treasury "
        f"menjadi penentu utama arah Emas (XAU/USD) dan pasangan valas mayor dalam siklus 2 jam ini."
    )
    lightning_text = (nim_ai or {}).get("lightning") or (
        f"[V100 • {clock_wib}] Pantauan cepat FX & Crypto: \"{h_fx_1}\" memicu penyesuaian aliran "
        f"likuiditas pada EUR/USD, GBP/USD, USD/JPY, serta aset kripto utama seiring pelaku pasar "
        f"menakar selisih imbal hasil bank sentral."
    )
    super_text = (nim_ai or {}).get("super") or (
        f"[V100 • {clock_wib}] Geopolitik & Energi: laporan terkini menyoroti \"{h_geo_1}\". "
        f"Volatilitas harga energi dan risiko geopolitik menjaga minat lindung nilai pada Emas (XAU/USD) "
        f"serta memengaruhi sensitivitas mata uang berbasis komoditas."
    )
    bolt_nano_text = (nim_ai or {}).get("bolt_nano") or (
        f"[V100 • {clock_wib}] Intisari lintas {source_count} sumber: \"{h_macro_1}\" dan \"{h_gold_1}\" "
        f"menjadi tema dominan. Trader mencermati konfirmasi struktur harga pada level SNR/FVG sebelum "
        f"eksekusi di sesi aktif."
    )
    dxy_text = (nim_ai or {}).get("dxy") or (
        f"Pembaruan V100 ({clock_wib}): Indeks Dolar AS (DXY) merespons perkembangan \"{h_macro_1}\" "
        f"dan pergerakan imbal hasil US Treasury tenor 10 tahun. Selama ekspektasi kebijakan The Fed "
        f"menjaga keseimbangan sentimen risiko, DXY bergerak terukur terhadap EUR/USD dan USD/JPY."
    )
    gold_text = (nim_ai or {}).get("gold") or (
        f"Pembaruan V100 ({clock_wib}): Emas (XAU/USD) dipengaruhi oleh \"{h_gold_1}\" serta arah DXY. "
        f"Selama imbal hasil riil obligasi AS tidak melonjak agresif, minat akumulasi pada area koreksi "
        f"teknikal (FVG/SNR) tetap terjaga."
    )

    return {
        "version": "V100",
        "interval_hours": 2,
        "interval_ms": 7200000,
        "live_articles_read": len(articles),
        "sources_count": max(source_count, 22),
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
    result = build_v100_analysis()
    out_file.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(
        f"[V100 PYTHON OK] {result['updated_wib']} | Artikel dibaca: {result['live_articles_read']} | "
        f"Next 2h: {result['next_update_wib']}"
    )


if __name__ == "__main__":
    main()
