from anti_slop import clean_slop_text, clean_slop_payload, ANTI_SLOP_SYSTEM_RULE\n#!/usr/bin/env python3
"""
GenZ Forex — Financial & Geopolitical News Engine (Pure News Articles, Zero Calendar Placeholders)
"""

import os
import re
import json
import time
import html
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone, timedelta

WIB = timezone(timedelta(hours=7))
TWO_HOUR_RULE_START = datetime.fromisoformat("2026-12-07T00:00:00+07:00")
DEFAULT_NIM_PROXY = "https://nvidia-nim-proxy.anjassghhbv.workers.dev"
NVIDIA_DIRECT_URL = "https://integrate.api.nvidia.com/v1/chat/completions"

USER_AGENT = (
    "Mozilla/5.0 (Linux; Android 14; GenZForexBot/2.5) "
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
            "https://news.google.com/rss/search?q=site:investing.com+(dollar+OR+fed+OR+gold+OR+inflation+OR+treasury)&hl=en-US&gl=US&ceid=US:en",
        ],
    },
    {
        "label": "Bloomberg Technoz",
        "tag": "BLOOMBERG TECHNOZ • ID & GLOBAL",
        "bucket": "macro",
        "trusted": True,
        "urls": [
            "https://news.google.com/rss/search?q=site:bloombergtechnoz.com+(rupiah+OR+emas+OR+the+fed+OR+dolar+OR+ekonomi)&hl=id&gl=ID&ceid=ID:id",
        ],
    },
    {
        "label": "Bloomberg Feed",
        "tag": "BLOOMBERG FEED • MARKETS",
        "bucket": "macro",
        "urls": [
            "https://feeds.bloomberg.com/markets/news.rss",
            "https://news.google.com/rss/search?q=site:bloomberg.com+(dollar+OR+treasury+OR+gold+OR+fed+OR+oil)&hl=en-US&gl=US&ceid=US:en",
        ],
    },
    {
        "label": "CME Group",
        "tag": "CME GROUP • RATES & FUTURES",
        "bucket": "macro",
        "trusted": True,
        "urls": [
            "https://www.cmegroup.com/rss/openmarkets.xml",
            "https://news.google.com/rss/search?q=site:cmegroup.com+(fed+OR+gold+OR+treasury+OR+oil+OR+rates)&hl=en-US&gl=US&ceid=US:en",
        ],
    },
    {
        "label": "FedWatch",
        "tag": "FEDWATCH • FOMC & SUKU BUNGA",
        "bucket": "macro",
        "trusted": True,
        "urls": [
            "https://news.google.com/rss/search?q=(%22CME+FedWatch%22+OR+%22Fed+rate+cut%22+OR+%22Federal+Reserve%22+rates)&hl=en-US&gl=US&ceid=US:en",
        ],
    },
    {
        "label": "CNBC",
        "tag": "CNBC • ECONOMY & GEOPOLITICS",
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
            "https://news.google.com/rss/search?q=site:fxstreet.com+(XAU+OR+USD+OR+EUR+OR+Gold)&hl=en-US&gl=US&ceid=US:en",
        ],
    },
    {
        "label": "Forex Global",
        "tag": "FOREX GLOBAL • LIVE FX",
        "bucket": "global",
        "urls": [
            "https://www.forexlive.com/feed/news",
            "https://news.google.com/rss/search?q=(%22EUR/USD%22+OR+%22USD/JPY%22+OR+%22dollar+index%22)+forex+news&hl=en-US&gl=US&ceid=US:en",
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
            "https://news.google.com/rss/search?q=(%22gold+price%22+OR+%22crude+oil%22+OR+%22middle+east%22+OR+%22tariff%22)+market+news&hl=en-US&gl=US&ceid=US:en",
        ],
    },
]

NOISE_PATTERN = re.compile(
    r"elon musk|post on x|regrets them|asteroid|space mining|celebrity|movie|football|soccer|sepak bola|liga|artis|gosip|"
    r"bank holiday|aktual:\s*menunggu rilis",
    re.I,
)
RELEVANT_PATTERN = re.compile(
    r"usd|dollar|dolar|rupiah|idr|dxy|fed|powell|fomc|fedwatch|cpi|ppi|nfp|pmi|payroll|jobs|unemployment|"
    r"inflation|inflasi|suku bunga|interest rate|yield|treasury|bond|obligasi|gold|emas|xau|silver|oil|minyak|"
    r"brent|wti|opec|crude|war|perang|conflict|konflik|sanction|tariff|tarif|iran|israel|russia|ukraine|china|"
    r"ecb|boe|boj|snb|bi rate|bank indonesia|euro|yen|pound|crypto|kripto|bitcoin|btc|eth|solana|recession|resesi|oecd|cme",
    re.I,
)
GEO_PATTERN = re.compile(
    r"war|perang|conflict|konflik|sanction|tariff|tarif|iran|israel|russia|ukraine|china|taiwan|opec|missile|ceasefire|geopolitic|middle east",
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
                    else ("BERITA MAKRO" if src["bucket"] == "macro" else "BERITA PASAR")
                )
                clean_title = re.sub(r"\s+-\s+[^-]+$", "", it["title"]).strip()
                raw_desc = re.sub(r"\s+-\s+[^-]+$", "", it["summary"]).strip()
                if not raw_desc or raw_desc.lower() == clean_title.lower():
                    raw_desc = f"Laporan pasar dari {src['label']}: {clean_title}."

                results.append(
                    {
                        "source": src["tag"],
                        "impact": impact_label,
                        "currency": now_str,
                        "title": clean_title,
                        "summary": raw_desc[:260],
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
        except Exception:
            pass

    return keys, proxies


def strip_thinking(text: str) -> str:
    clean = re.sub(r"<think>[\s\S]*?</think>", "", str(text or ""), flags=re.I)
    clean = re.sub(r"^```(?:json)?\s*", "", clean.strip(), flags=re.I)
    clean = re.sub(r"\s*```$", "", clean.strip())
    return clean.strip()


def call_nvidia_ai(keys, proxies, models, system_prompt, user_prompt, max_tokens=1600):
    endpoints = list(dict.fromkeys(proxies + [NVIDIA_DIRECT_URL]))
    for key in keys:
        for model in models:
            for ep in endpoints:
                try:
                    payload = json.dumps(
                        {
                            "model": model,
                            "messages": [
                                {"role": "system", "content": str(system_prompt) + ANTI_SLOP_SYSTEM_RULE},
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
                    with urllib.request.urlopen(req, timeout=20) as resp:
                        body = json.loads(resp.read().decode("utf-8", errors="ignore"))
                        content = body.get("choices", [{}])[0].get("message", {}).get("content", "")
                        cleaned = clean_slop_text(strip_thinking(content))
                        if cleaned:
                            return cleaned, model.split("/")[-1]
                except Exception:
                    continue
    return None, None


def run_pipeline():
    t_start = time.time()
    now_wib = datetime.now(WIB)
    sched = get_schedule_info(now_wib)
    print(f"[1/4] Menarik berita aktual dari 12 sumber ({now_wib.strftime('%Y-%m-%d %H:%M WIB')})...")

    active_sources = []
    macro_items = []
    global_items = []

    with ThreadPoolExecutor(max_workers=10) as pool:
        feed_futures = [pool.submit(fetch_single_source, src) for src in FEED_SOURCES]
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
    print(f"[2/4] Selesai dalam {fetch_elapsed}s — {len(active_sources)} sumber berita aktif, {len(macro_items)+len(global_items)} artikel.")

    keys, proxies = load_nvidia_credentials()
    digest_lines = [
        f"- [{x['source']}] {x['title']}: {x['summary']}"
        for x in (macro_items[:7] + global_items[:7])
    ]
    compact_digest = "\n".join(digest_lines)[:4800]

    m0 = macro_items[0]["title"] if macro_items else "Pergerakan suku bunga The Fed & imbal hasil obligasi AS"
    m1 = macro_items[1]["title"] if len(macro_items) > 1 else m0
    g0 = global_items[0]["title"] if global_items else "Dinamika pasar valas, minyak, dan aset kripto global"
    g1 = global_items[1]["title"] if len(global_items) > 1 else g0

    ai_summaries = [
        f"Berita makro utama menyoroti {m0} serta {m1}. Kedua perkembangan ini menjadi penentu arah ekspektasi suku bunga The Fed, pergerakan Dolar AS (DXY), dan daya tarik Emas (XAU/USD).",
        f"Di pasar valas dan aset digital, pelaku pasar mencermati kabar {g0} dan {g1}. Pergeseran sentimen risiko global memengaruhi pasangan mata uang utama serta pergerakan Bitcoin.",
        f"Dari sisi geopolitik dan komoditas energi, perhatian tertuju pada {g0}. Ketegangan geopolitik dan fluktuasi harga minyak mentah turut memperkuat permintaan aset lindung nilai seperti Emas.",
        f"Intisari lintas 12 sumber berita hari ini merangkum {m0}, perkembangan kebijakan moneter dalam {m1}, serta dinamika pasar global pada {g0}.",
    ]
    has_full_ai = False
    used_models = ["pending-browser-ai"] * 4

    master_data = {
        "status": f"Update {now_wib.strftime('%H:%M')} WIB • {sched['label']} (12 Sumber Berita)",
        "activeSynthesizerModel": "llama-3.3-nemotron-super-49b-v1.5",
        "usdDirection": "NEUTRAL",
        "usdVerdict": "NETRAL / MIXED",
        "usdReason": f"Pasar menimbang dampak berita '{m0}' terhadap arah kebijakan suku bunga The Fed dan indeks DXY.",
        "goldDirection": "BULLISH",
        "goldVerdict": "GOOD FOR GOLD (Cenderung Didukung)",
        "goldReason": f"Ketidakpastian makro dan geopolitik dari '{g0}' menjaga minat beli pada aset safe-haven XAU/USD.",
        "majorEvents": [
            {
                "event": it["title"],
                "usdImpact": "BAD FOR USD" if re.search(r"cut|soft|fall|drop|weak|cool", it["title"], re.I) else "PANTAU DAMPAK",
                "goldImpact": "GOOD FOR GOLD" if it.get("isGeopolitical") or re.search(r"cut|soft|war|gold|oil", it["title"], re.I) else "PANTAU DAMPAK",
                "note": it["summary"],
            }
            for it in (macro_items[:2] + global_items[:2])[:4]
        ],
        "correlationMap": f"Korelasi berita lintas 12 sumber menghubungkan sentimen kebijakan moneter pada '{m0}' dengan dinamika komoditas dan geopolitik pada '{g0}', yang bersama-sama menentukan arah DXY dan XAU/USD.",
        "unifiedSummary": (
            f"• Ringkasan Berita Utama: {m0} menjadi sorotan utama pasar finansial global.\n"
            f"• Geopolitik & Komoditas: {g0} memengaruhi harga energi serta sentimen risiko investor.\n"
            f"• Dampak ke USD & Emas: Dolar AS bergerak fluktuatif mengikuti ekspektasi suku bunga The Fed, sementara Emas mendapat dukungan dari permintaan lindung nilai.\n"
            f"• Catatan Trader: Gunakan manajemen risiko ketat saat merespons volatilitas berita lintas sesi."
        ),
    }

    if keys:
        print("[3/4] Menjalankan ringkasan & analisis NVIDIA NIM AI...")
        ai_prompt = f"""Anda adalah analis berita finansial & geopolitik senior GenZ Forex.
Tugas Anda adalah MERINGKAS isi berita aktual berikut ke dalam Bahasa Indonesia yang jelas, informatif, dan mudah dipahami trader (JANGAN menulis jadwal kalender atau istilah teknis pemrograman):

{compact_digest}

Balas HANYA JSON valid dengan struktur:
{{
  "macroSlide": "3 kalimat ringkasan berita makro AS, suku bunga The Fed, DXY & Emas",
  "volatilitySlide": "3 kalimat ringkasan berita Forex mayor & Crypto global",
  "geopoliticsSlide": "3 kalimat ringkasan berita geopolitik, minyak/energi & safe-haven Emas",
  "filterSlide": "3 kalimat rangkuman inti berita terpenting yang terkonfirmasi di lintas media hari ini",
  "usdDirection": "BULLISH atau BEARISH atau NEUTRAL",
  "usdVerdict": "GOOD FOR USD (Menguat) atau BAD FOR USD (Melemah) atau NETRAL / MIXED",
  "usdReason": "Penjelasan 1-2 kalimat berdasarkan berita di atas",
  "goldDirection": "BULLISH atau BEARISH atau NEUTRAL",
  "goldVerdict": "GOOD FOR GOLD (Naik) atau BAD FOR GOLD (Turun) atau NETRAL / MIXED",
  "goldReason": "Penjelasan 1-2 kalimat berdasarkan DXY, yield & geopolitik",
  "majorEvents": [
    {{
      "event": "Judul ringkas berita utama dalam Bahasa Indonesia",
      "usdImpact": "GOOD FOR USD atau BAD FOR USD atau NETRAL",
      "goldImpact": "GOOD FOR GOLD atau BAD FOR GOLD atau NETRAL",
      "note": "Ringkasan isi berita tersebut dan penjelasan 2 kalimat kenapa berdampak ke USD dan Emas"
    }}
  ],
  "correlationMap": "2-3 kalimat penjelasan hubungan antar-berita makro, geopolitik, minyak, DXY, dan XAU/USD",
  "unifiedSummary": "4 poin ringkasan berita & penjelasan lengkap (• Inti Berita Makro, • Berita Geopolitik & Komoditas, • Pengaruh ke USD, Emas & Forex, • Kesimpulan Praktis Trader)"
}}"""

        raw_ai, model_slug = call_nvidia_ai(
            keys,
            proxies,
            [
                "nvidia/llama-3.3-nemotron-super-49b-v1.5",
                "nvidia/nemotron-3.5-lightning-30b-a3b",
                "nvidia/nemotron-3.5-super-vl-120b-a12b",
            ],
            "Anda adalah jurnalis dan analis pasar finansial senior GenZ Forex. Balas HANYA JSON valid dalam Bahasa Indonesia.",
            ai_prompt,
            max_tokens=2200,
        )

        if raw_ai:
            try:
                m = re.search(r"\{[\s\S]*\}", raw_ai)
                parsed_ai = json.loads(m.group(0) if m else raw_ai)
                ai_summaries[0] = parsed_ai.get("macroSlide") or ai_summaries[0]
                ai_summaries[1] = parsed_ai.get("volatilitySlide") or ai_summaries[1]
                ai_summaries[2] = parsed_ai.get("geopoliticsSlide") or ai_summaries[2]
                ai_summaries[3] = parsed_ai.get("filterSlide") or ai_summaries[3]
                has_full_ai = True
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
                master_data["status"] = f"Update {now_wib.strftime('%H:%M')} WIB • {sched['label']} ({model_slug})"
                master_data["activeSynthesizerModel"] = model_slug
            except Exception as e:
                print(f"[WARN] Parsing JSON AI gagal: {e}")

    snapshot = {
        "engine": "Python 3 News Ingestion + NVIDIA NIM AI",
        "hasFullAi": has_full_ai,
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
                "keyStatus": f"12 Sumber Berita Aktif ({len(active_sources)} Terhubung)",
                "aboutNews": ai_summaries[0],
                "items": macro_items[:4],
            },
            {
                "id": "volatility",
                "aiName": "NVIDIA Nemotron 3.5 Lightning",
                "roleBadge": "NVIDIA #2 • FXStreet, Forex & Crypto Global",
                "engineUsed": used_models[1],
                "keyStatus": f"12 Sumber Berita Aktif ({len(active_sources)} Terhubung)",
                "aboutNews": ai_summaries[1],
                "items": (global_items[:2] + macro_items[1:3])[:4],
            },
            {
                "id": "geopolitics",
                "aiName": "NVIDIA Nemotron 3.5 Super",
                "roleBadge": "NVIDIA #3 • Geopolitik, Oil & Economy Global",
                "engineUsed": used_models[2],
                "keyStatus": f"12 Sumber Berita Aktif ({len(active_sources)} Terhubung)",
                "aboutNews": ai_summaries[2],
                "items": (global_items[2:4] + macro_items[:2])[:4],
            },
            {
                "id": "filter",
                "aiName": "NVIDIA Nemotron Bolt & Nano",
                "roleBadge": "NVIDIA #4 • Intisari Lintas 12 Sumber",
                "engineUsed": used_models[3],
                "keyStatus": f"12 Sumber Berita Aktif ({len(active_sources)} Terhubung)",
                "aboutNews": ai_summaries[3],
                "items": (macro_items[2:4] + global_items[:2])[:4],
            },
        ],
        "masterSlide": master_data,
    }

    os.makedirs("data", exist_ok=True)
    with open("data/latest_news.json", "w", encoding="utf-8") as out_f:
        json.dump(snapshot, out_f, ensure_ascii=False, indent=2)

    print(f"[4/4] Sukses! Snapshot berita tersimpan ke data/latest_news.json (hasFullAi={has_full_ai}).")


if __name__ == "__main__":
    load_local_env()
    run_pipeline()
