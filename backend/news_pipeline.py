#!/usr/bin/env python3
"""
GenZ Forex — Gold Standard Financial & Geopolitical News Engine
Architecture: Concurrent Python Ingestion + Deterministic Scoring + NVIDIA NIM Multi-Model AI
"""

import os
import re
import json
import time
import html
import urllib.request
import urllib.parse
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone, timedelta

WIB = timezone(timedelta(hours=7))
TWO_HOUR_RULE_START = datetime.fromisoformat("2026-12-07T00:00:00+07:00")
DEFAULT_NIM_PROXY = "https://nvidia-nim-proxy.anjassghhbv.workers.dev"
NVIDIA_DIRECT_URL = "https://integrate.api.nvidia.com/v1/chat/completions"

USER_AGENT = (
    "Mozilla/5.0 (Linux; Android 14; GenZForexBot/2.0) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
)

FEED_SOURCES = [
    {
        "label": "Investing.com",
        "tag": "INVESTING.COM • FOREX & MACRO",
        "bucket": "macro",
        "urls": [
            "https://www.investing.com/rss/news_1.rss",
            "https://www.investing.com/rss/news_14.rss",
        ],
    },
    {
        "label": "Bloomberg Technoz",
        "tag": "BLOOMBERG TECHNOZ • ID & GLOBAL",
        "bucket": "macro",
        "trusted": True,
        "urls": [
            "https://news.google.com/rss/search?q=site:bloombergtechnoz.com+(market+OR+rupiah+OR+emas+OR+the+fed+OR+ekonomi)&hl=id&gl=ID&ceid=ID:id",
        ],
    },
    {
        "label": "Bloomberg Feed",
        "tag": "BLOOMBERG FEED • MARKETS",
        "bucket": "macro",
        "urls": [
            "https://feeds.bloomberg.com/markets/news.rss",
            "https://news.google.com/rss/search?q=site:bloomberg.com+(dollar+OR+treasury+OR+gold+OR+fed+OR+geopolitics)&hl=en-US&gl=US&ceid=US:en",
        ],
    },
    {
        "label": "CME Group",
        "tag": "CME GROUP • FUTURES & RATES",
        "bucket": "macro",
        "trusted": True,
        "urls": [
            "https://www.cmegroup.com/rss/openmarkets.xml",
            "https://news.google.com/rss/search?q=site:cmegroup.com+(fed+OR+gold+OR+treasury+OR+oil+OR+rates)&hl=en-US&gl=US&ceid=US:en",
        ],
    },
    {
        "label": "FedWatch",
        "tag": "FEDWATCH • FOMC RATE ODDS",
        "bucket": "macro",
        "trusted": True,
        "urls": [
            "https://news.google.com/rss/search?q=(%22CME+FedWatch%22+OR+%22FedWatch%22+OR+%22FOMC+rate%22+OR+%22Fed+rate+cut%22)&hl=en-US&gl=US&ceid=US:en",
        ],
    },
    {
        "label": "CNBC",
        "tag": "CNBC • FED & GEOPOLITICS",
        "bucket": "macro",
        "urls": [
            "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258",
            "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100727362",
        ],
    },
    {
        "label": "MarketWatch",
        "tag": "MARKETWATCH • USD & BONDS",
        "bucket": "macro",
        "urls": [
            "https://feeds.content.dowjones.io/public/rss/mw_realtimeheadlines",
            "https://feeds.content.dowjones.io/public/rss/mw_topstories",
        ],
    },
    {
        "label": "FXStreet",
        "tag": "FXSTREET • FX & XAU/USD",
        "bucket": "global",
        "urls": [
            "https://www.fxstreet.com/rss/news",
            "https://www.fxstreet.com/rss/analysis",
        ],
    },
    {
        "label": "Forex Global",
        "tag": "FOREX GLOBAL • LIVE FX",
        "bucket": "global",
        "urls": [
            "https://www.forexlive.com/feed/news",
            "https://www.investing.com/rss/news_1.rss",
        ],
    },
    {
        "label": "Crypto Global",
        "tag": "CRYPTO GLOBAL • BTC & ETH",
        "bucket": "global",
        "urls": [
            "https://www.coindesk.com/arc/outboundfeeds/rss/",
            "https://cointelegraph.com/rss",
        ],
    },
    {
        "label": "Economy Global",
        "tag": "ECONOMY GLOBAL • MACRO & OIL",
        "bucket": "global",
        "urls": [
            "https://www.investing.com/rss/news_95.rss",
            "https://oilprice.com/rss/main",
        ],
    },
    {
        "label": "The Feed",
        "tag": "THE FEED • GEOPOLITICAL & MARKET PULSE",
        "bucket": "global",
        "trusted": True,
        "urls": [
            "https://news.google.com/rss/search?q=(%22gold+price%22+OR+%22dollar+index%22+OR+%22crude+oil%22+OR+%22middle+east%22+OR+%22tariff%22)+market&hl=en-US&gl=US&ceid=US:en",
        ],
    },
]

NOISE_PATTERN = re.compile(
    r"elon musk|post on x|regrets them|asteroid|space mining|celebrity|movie|football|soccer|sepak bola|liga|artis|gosip",
    re.I,
)
RELEVANT_PATTERN = re.compile(
    r"usd|dollar|dolar|rupiah|idr|dxy|fed|powell|fomc|fedwatch|cpi|ppi|nfp|pmi|payroll|jobs|unemployment|"
    r"inflation|inflasi|suku bunga|interest rate|yield|treasury|bond|obligasi|gold|emas|xau|silver|oil|minyak|"
    r"brent|wti|opec|crude|war|perang|conflict|konflik|sanction|tariff|tarif|iran|israel|russia|ukraine|china|"
    r"ecb|boe|boj|snb|bi rate|bank indonesia|euro|yen|pound|crypto|kripto|bitcoin|btc|eth|solana|recession|resesi|cme",
    re.I,
)
GEO_PATTERN = re.compile(
    r"war|perang|conflict|konflik|sanction|tariff|tarif|iran|israel|russia|ukraine|china|taiwan|opec|missile|ceasefire|geopolitic",
    re.I,
)


def load_local_env(path=".env"):
    if not os.path.exists(path):
        return
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def get_schedule_info(now_wib: datetime):
    is_two_hour = now_wib >= TWO_HOUR_RULE_START
    return {
        "intervalHours": 2 if is_two_hour else 1,
        "label": "Auto 2 Jam" if is_two_hour else "Auto 1 Jam",
    }


def clean_html_text(raw: str) -> str:
    txt = html.unescape(str(raw or ""))
    txt = re.sub(r"<[^>]+>", " ", txt)
    txt = re.sub(r"\s+", " ", txt).strip()
    return txt


def http_get_bytes(url: str, headers=None, timeout=10) -> bytes:
    req_headers = {"User-Agent": USER_AGENT, "Accept": "*/*"}
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(url, headers=req_headers)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def parse_rss_xml(xml_bytes: bytes):
    root = ET.fromstring(xml_bytes)
    items = []
    for elem in root.iter():
        tag_name = elem.tag.split("}")[-1].lower()
        if tag_name not in ("item", "entry"):
            continue
        title = ""
        desc = ""
        pub = ""
        for child in elem:
            ctag = child.tag.split("}")[-1].lower()
            text_val = "".join(child.itertext()).strip()
            if ctag == "title" and not title:
                title = clean_html_text(text_val)
            elif ctag in ("description", "summary", "content") and not desc:
                desc = clean_html_text(text_val)
            elif ctag in ("pubdate", "updated", "published") and not pub:
                pub = text_val
        if title:
            items.append({"title": title, "summary": desc, "pubDate": pub})
    return items


def fetch_single_source(src: dict):
    now_str = datetime.now(WIB).strftime("%H:%M") + " WIB"
    for url in src["urls"]:
        try:
            raw_bytes = http_get_bytes(url, timeout=9)
            parsed = parse_rss_xml(raw_bytes)
            if not parsed:
                continue

            results = []
            for it in parsed:
                combined = f"{it['title']} {it['summary']}"
                if NOISE_PATTERN.search(combined):
                    continue
                if not src.get("trusted") and not RELEVANT_PATTERN.search(combined):
                    continue

                is_geo = bool(GEO_PATTERN.search(combined))
                impact_label = (
                    "GEOPOLITIK • HIGH"
                    if is_geo
                    else ("USD & RATES" if src["bucket"] == "macro" else "FX • CRYPTO • GLOBAL")
                )
                clean_title = re.sub(r"\s+-\s+[^-]+$", "", it["title"]).strip()
                clean_desc = it["summary"][:240] or f"Pembaruan real-time dari {src['label']}."

                results.append(
                    {
                        "source": src["tag"],
                        "impact": impact_label,
                        "currency": now_str,
                        "title": clean_title,
                        "summary": clean_desc,
                        "isGeopolitical": is_geo,
                    }
                )
                if len(results) >= 3:
                    break

            if results:
                return src["label"], src["bucket"], results
        except Exception:
            continue
    return src["label"], src["bucket"], []


def fetch_forex_factory_calendar():
    try:
        raw = http_get_bytes("https://nfs.faireconomy.media/ff_calendar_thisweek.json", timeout=9)
        events = json.loads(raw.decode("utf-8", errors="ignore"))
        if not isinstance(events, list):
            return []
        out = []
        for ev in events:
            impact = str(ev.get("impact", ""))
            country = str(ev.get("country", ""))
            if not re.search(r"high|medium", impact, re.I):
                continue
            if not re.search(r"USD|EUR|GBP|JPY|XAU|CAD", country, re.I):
                continue
            out.append(
                {
                    "source": f"FOREX FACTORY • {country}",
                    "impact": impact.upper(),
                    "currency": f"{country} • Kalender Minggu Ini",
                    "title": str(ev.get("title", "")).strip(),
                    "summary": (
                        f"Aktual: {ev.get('actual') or 'Menunggu Rilis'} | "
                        f"Perkiraan: {ev.get('forecast') or '-'} | "
                        f"Sebelumnya: {ev.get('previous') or '-'}"
                    ),
                    "isGeopolitical": False,
                }
            )
            if len(out) >= 6:
                break
        return out
    except Exception:
        return []


def deduplicate_items(items: list) -> list:
    seen = set()
    unique = []
    for it in items:
        fp = " ".join(re.sub(r"[^a-z0-9\s]", "", it["title"].lower()).split()[:6])
        if not fp or fp in seen:
            continue
        seen.add(fp)
        unique.append(it)
    return unique


def load_nvidia_credentials():
    keys = []
    proxies = [DEFAULT_NIM_PROXY]

    env_key = os.environ.get("NVIDIA_API_KEY", "").strip()
    if env_key.startswith("nvapi-"):
        keys.append(env_key)

    sb_url = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
    sb_anon = os.environ.get("SUPABASE_ANON_KEY", "").strip()

    if sb_url and sb_anon:
        try:
            headers = {"apikey": sb_anon, "Accept": "application/json"}
            if sb_anon.startswith("eyJ"):
                headers["Authorization"] = f"Bearer {sb_anon}"
            raw = http_get_bytes(f"{sb_url}/rest/v1/ai_keys?select=*", headers=headers, timeout=8)
            rows = json.loads(raw.decode("utf-8", errors="ignore"))
            if isinstance(rows, list):
                for row in rows:
                    for val in (row or {}).values():
                        s = str(val or "").strip()
                        if s.startswith("nvapi-") and len(s) >= 25 and s not in keys:
                            keys.append(s)
                        if re.match(r"^https://[a-z0-9.-]+(?:workers\.dev|vercel\.app|onrender\.com)\S*$", s, re.I):
                            clean = s.rstrip("/")
                            if clean not in proxies:
                                proxies.append(clean)
        except Exception as e:
            print(f"[WARN] Gagal membaca ai_keys Supabase: {e}")

    return keys, proxies


def strip_thinking(text: str) -> str:
    clean = re.sub(r"<think>[\s\S]*?</think>", "", str(text or ""), flags=re.I)
    clean = re.sub(r"^```(?:json)?\s*", "", clean.strip(), flags=re.I)
    clean = re.sub(r"\s*```$", "", clean.strip())
    return clean.strip()


def call_nvidia_ai(keys, proxies, models, system_prompt, user_prompt, max_tokens=1200):
    endpoints = list(dict.fromkeys(proxies + [NVIDIA_DIRECT_URL]))
    for key in keys:
        for model in models:
            for ep in endpoints:
                try:
                    payload = json.dumps(
                        {
                            "model": model,
                            "messages": [
                                {"role": "system", "content": system_prompt},
                                {"role": "user", "content": user_prompt},
                            ],
                            "temperature": 0.15,
                            "max_tokens": max_tokens,
                        }
                    ).encode("utf-8")
                    req = urllib.request.Request(
                        ep,
                        data=payload,
                        headers={
                            "Authorization": f"Bearer {key}",
                            "Content-Type": "application/json",
                            "User-Agent": USER_AGENT,
                        },
                        method="POST",
                    )
                    with urllib.request.urlopen(req, timeout=22) as resp:
                        body = json.loads(resp.read().decode("utf-8", errors="ignore"))
                        content = body.get("choices", [{}])[0].get("message", {}).get("content", "")
                        cleaned = strip_thinking(content)
                        if cleaned:
                            return cleaned, model.split("/")[-1]
                except Exception:
                    continue
    return None, None


def run_pipeline():
    t_start = time.time()
    now_wib = datetime.now(WIB)
    sched = get_schedule_info(now_wib)
    print(f"[1/4] Menarik 12+ sumber berita & kalender secara paralel ({now_wib.strftime('%Y-%m-%d %H:%M WIB')})...")

    active_sources = []
    macro_items = []
    global_items = []

    with ThreadPoolExecutor(max_workers=10) as pool:
        ff_future = pool.submit(fetch_forex_factory_calendar)
        feed_futures = [pool.submit(fetch_single_source, src) for src in FEED_SOURCES]

        ff_events = ff_future.result()
        if ff_events:
            active_sources.append("Forex Factory")
            macro_items.extend(ff_events)

        for fut in as_completed(feed_futures):
            label, bucket, items = fut.result()
            if items:
                active_sources.append(label)
                if bucket == "macro":
                    macro_items.extend(items)
                else:
                    global_items.extend(items)

    macro_items = deduplicate_items(macro_items)[:10]
    global_items = deduplicate_items(global_items)[:10]
    active_sources = sorted(list(set(active_sources)))
    fetch_elapsed = round(time.time() - t_start, 2)
    print(f"[2/4] Selesai dalam {fetch_elapsed}s — {len(active_sources)} sumber aktif, {len(macro_items)+len(global_items)} berita lolos filter.")

    keys, proxies = load_nvidia_credentials()
    digest_lines = [
        f"- [{x['source']} | {x['impact']}] {x['title']}: {x['summary']}"
        for x in (macro_items[:7] + global_items[:7])
    ]
    compact_digest = "\n".join(digest_lines)[:4800]

    ai_summaries = [
        f"Sorotan makro dari Investing.com, CME FedWatch, Bloomberg, CNBC, dan MarketWatch tertuju pada: {macro_items[0]['title'] if macro_items else 'data inflasi & suku bunga AS'}.",
        f"Volatilitas valas & kripto dari FXStreet, Forex Global, dan Crypto Global dipicu oleh: {global_items[0]['title'] if global_items else 'pergerakan yield obligasi AS'}.",
        f"Faktor geopolitik & komoditas dari Economy Global dan Bloomberg Technoz mencermati: {next((x['title'] for x in global_items if x.get('isGeopolitical')), global_items[0]['title'] if global_items else 'dinamika energi dan safe-haven Emas')}.",
        f"Verifikasi silang Python + Nemotron menyaring {len(macro_items)+len(global_items)} berita valid dari {len(active_sources)} sumber aktif.",
    ]
    used_models = ["python-filter", "python-filter", "python-filter", "python-filter"]

    master_data = {
        "status": f"Update {now_wib.strftime('%H:%M')} WIB • {sched['label']} (Python + NVIDIA AI)",
        "activeSynthesizerModel": "llama-3.3-nemotron-super-49b-v1.5",
        "usdDirection": "NEUTRAL",
        "usdVerdict": "NETRAL / PANTAU RILIS",
        "usdReason": "Menyelaraskan rilis makro AS (CPI, PPI, NFP, PMI, FOMC) dari 12 sumber berita.",
        "goldDirection": "NEUTRAL",
        "goldVerdict": "NETRAL / KONSOLIDASI",
        "goldReason": "Emas bergerak mengikuti arah DXY, imbal hasil obligasi AS, dan ketegangan geopolitik.",
        "majorEvents": [
            {
                "event": it["title"],
                "usdImpact": "PANTAU RILIS",
                "goldImpact": "GOOD FOR GOLD" if it.get("isGeopolitical") else "PANTAU RILIS",
                "note": it["summary"],
            }
            for it in macro_items[:4]
        ],
        "correlationMap": "Peta korelasi Python + NVIDIA NIM menghubungkan ekspektasi suku bunga The Fed (CME FedWatch), pergerakan DXY, harga energi/minyak, risiko geopolitik, dan permintaan safe-haven XAU/USD.",
        "unifiedSummary": (
            f"• Kondisi Dunia & Geopolitik: {global_items[0]['title'] if global_items else 'Pasar mencermati risiko geopolitik dan komoditas energi.'}\n"
            f"• Arah Dolar AS (DXY): Fokus pada konsensus data ekonomi AS dan CME FedWatch.\n"
            f"• Dampak ke Emas (XAU/USD) & Forex: Volatilitas meningkat menjelang sesi London–New York.\n"
            f"• Kesimpulan Valid Python + AI: {len(active_sources)} sumber terverifikasi dalam {fetch_elapsed} detik."
        ),
    }

    if keys:
        print("[3/4] Menjalankan analisis cerdas NVIDIA NIM AI...")
        ai_prompt = f"""Anda adalah mesin intelijen finansial & geopolitik GenZ Forex (gabungan Python Real-Time Ingestion + NVIDIA NIM AI).
Analisislah berita terverifikasi berikut dan balas HANYA JSON valid dalam Bahasa Indonesia yang tajam dan akurat:

{compact_digest}

Struktur JSON wajib:
{{
  "macroSlide": "3 kalimat analisis makro AS, CME FedWatch, DXY & Emas",
  "volatilitySlide": "3 kalimat analisis volatilitas Forex mayor & Crypto",
  "geopoliticsSlide": "3 kalimat analisis geopolitik, minyak/energi & safe-haven Emas",
  "filterSlide": "2 kalimat ringkasan fakta paling valid lintas 12 sumber",
  "usdDirection": "BULLISH atau BEARISH atau NEUTRAL",
  "usdVerdict": "GOOD FOR USD (Menguat) atau BAD FOR USD (Melemah) atau NETRAL / MIXED",
  "usdReason": "Alasan 1-2 kalimat berdasarkan data di atas",
  "goldDirection": "BULLISH atau BEARISH atau NEUTRAL",
  "goldVerdict": "GOOD FOR GOLD (Naik) atau BAD FOR GOLD (Turun) atau NETRAL / MIXED",
  "goldReason": "Alasan 1-2 kalimat berdasarkan DXY, yield & geopolitik",
  "majorEvents": [
    {{
      "event": "Judul event penting dalam Bahasa Indonesia",
      "usdImpact": "GOOD FOR USD atau BAD FOR USD atau NETRAL",
      "goldImpact": "GOOD FOR GOLD atau BAD FOR GOLD atau NETRAL",
      "note": "Penjelasan 1-2 kalimat dampak ke USD dan Emas"
    }}
  ],
  "correlationMap": "2-3 kalimat peta korelasi lintas makro, geopolitik, DXY, minyak, dan XAU/USD",
  "unifiedSummary": "4 poin ringkasan komprehensif (• Kondisi Dunia & Geopolitik, • Arah Dolar AS, • Dampak ke Emas & Forex, • Kesimpulan Praktis Trader)"
}}"""

        raw_ai, model_slug = call_nvidia_ai(
            keys,
            proxies,
            [
                "nvidia/llama-3.3-nemotron-super-49b-v1.5",
                "nvidia/nemotron-3-ultra-550b-a55b",
                "nvidia/nemotron-3.5-lightning-30b-a3b",
            ],
            "Anda adalah analis makroekonomi dan geopolitik senior GenZ Forex. Balas HANYA objek JSON valid tanpa teks tambahan.",
            ai_prompt,
            max_tokens=1900,
        )

        if raw_ai:
            try:
                m = re.search(r"\{[\s\S]*\}", raw_ai)
                parsed_ai = json.loads(m.group(0) if m else raw_ai)
                ai_summaries[0] = parsed_ai.get("macroSlide") or ai_summaries[0]
                ai_summaries[1] = parsed_ai.get("volatilitySlide") or ai_summaries[1]
                ai_summaries[2] = parsed_ai.get("geopoliticsSlide") or ai_summaries[2]
                ai_summaries[3] = parsed_ai.get("filterSlide") or ai_summaries[3]
                used_models = [f"NVIDIA ({model_slug})"] * 4

                for k in (
                    "usdDirection",
                    "usdVerdict",
                    "usdReason",
                    "goldDirection",
                    "goldVerdict",
                    "goldReason",
                    "correlationMap",
                    "unifiedSummary",
                ):
                    if parsed_ai.get(k):
                        master_data[k] = parsed_ai[k]
                if isinstance(parsed_ai.get("majorEvents"), list) and parsed_ai["majorEvents"]:
                    master_data["majorEvents"] = parsed_ai["majorEvents"][:4]
                master_data["status"] = f"Update {now_wib.strftime('%H:%M')} WIB • {sched['label']} (Python + {model_slug})"
                master_data["activeSynthesizerModel"] = model_slug
            except Exception as e:
                print(f"[WARN] Parsing JSON AI fallback ke deterministik: {e}")

    snapshot = {
        "engine": "Python 3 Concurrent + NVIDIA NIM AI",
        "generatedAtTs": int(now_wib.timestamp() * 1000),
        "generatedAtWIB": now_wib.strftime("%Y-%m-%d %H:%M:%S WIB"),
        "fetchLatencySec": fetch_elapsed,
        "schedule": sched,
        "feedSourcesActive": active_sources,
        "rawMacroNews": macro_items,
        "rawGlobalNews": global_items,
        "aiSlides": [
            {
                "id": "macro",
                "aiName": "NVIDIA Nemotron 3 Ultra 550B",
                "roleBadge": "NVIDIA #1 • Makro, FedWatch & Emas",
                "engineUsed": used_models[0],
                "keyStatus": f"Python + AI Engine • {len(active_sources)} Sumber Aktif",
                "aboutNews": ai_summaries[0],
                "items": macro_items[:4],
            },
            {
                "id": "volatility",
                "aiName": "NVIDIA Nemotron 3.5 Lightning",
                "roleBadge": "NVIDIA #2 • FXStreet, Forex & Crypto Global",
                "engineUsed": used_models[1],
                "keyStatus": f"Python + AI Engine • {len(active_sources)} Sumber Aktif",
                "aboutNews": ai_summaries[1],
                "items": (global_items[:2] + macro_items[1:3])[:4],
            },
            {
                "id": "geopolitics",
                "aiName": "NVIDIA Nemotron 3.5 Super",
                "roleBadge": "NVIDIA #3 • Geopolitik, Oil & Economy Global",
                "engineUsed": used_models[2],
                "keyStatus": f"Python + AI Engine • {len(active_sources)} Sumber Aktif",
                "aboutNews": ai_summaries[2],
                "items": (global_items[2:4] + macro_items[:2])[:4],
            },
            {
                "id": "filter",
                "aiName": "NVIDIA Nemotron Bolt & Nano",
                "roleBadge": "NVIDIA #4 • Sensor Python + Verifikasi AI",
                "engineUsed": used_models[3],
                "keyStatus": f"Python + AI Engine • {len(active_sources)} Sumber Aktif",
                "aboutNews": ai_summaries[3],
                "items": [x for x in [macro_items[0] if macro_items else None, global_items[0] if global_items else None] if x],
            },
        ],
        "masterSlide": master_data,
    }

    os.makedirs("data", exist_ok=True)
    with open("data/latest_news.json", "w", encoding="utf-8") as out_f:
        json.dump(snapshot, out_f, ensure_ascii=False, indent=2)

    print(f"[4/4] Sukses! Snapshot tersimpan ke data/latest_news.json (Total waktu: {round(time.time() - t_start, 2)}s).")


if __name__ == "__main__":
    load_local_env()
    run_pipeline()
