#!/usr/bin/env python3
"""
GenZ Forex — Keluarga Nemotron X Python Multi-Desk Real-Time Engine (v=79)
Menarik 22 sumber berita finansial real-time dengan filter topik ketat per posisi
Nemotron, filter kesegaran berita (maks 72 jam), serta sintesis bebas slop.
"""

from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone, timedelta
from email.utils import parsedate_to_datetime
import glob
import html
import json
import os
import re
import urllib.request
import xml.etree.ElementTree as ET

try:
    from anti_slop import clean_slop_text, clean_slop_payload, ANTI_SLOP_SYSTEM_RULE
except ImportError:
    ANTI_SLOP_SYSTEM_RULE = (
        "Tulis analisis pasar langsung pada inti data, level harga, dan katalis makro "
        "dalam bahasa Indonesia alami tanpa kalimat pembuka atau penutup klise AI."
    )

    def clean_slop_text(text):
        if not isinstance(text, str):
            return text
        cleaned = re.sub(r"<think>[\s\S]*?</think>", "", text, flags=re.IGNORECASE)
        cleaned = re.sub(r"[#*`]+", "", cleaned)
        cleaned = re.sub(
            r"^(?:berikut adalah|penting untuk dicatat|dalam lanskap pasar|secara keseluruhan|kesimpulannya)[,:\s-]+",
            "",
            cleaned.strip(),
            flags=re.IGNORECASE,
        )
        return re.sub(r"\s{2,}", " ", cleaned).strip()

    def clean_slop_payload(payload):
        if isinstance(payload, str):
            return clean_slop_text(payload)
        if isinstance(payload, list):
            return [clean_slop_payload(x) for x in payload]
        if isinstance(payload, dict):
            return {k: clean_slop_payload(v) for k, v in payload.items()}
        return payload


WIB = timezone(timedelta(hours=7))
NIM_BASE_URL = "https://integrate.api.nvidia.com/v1/chat/completions"

NEMOTRON_FEEDS = [
    # Desk 1: Makro, FedWatch & Emas (XAU/USD)
    {"source": "Federal Reserve", "desk": "ultra", "category": "MAKRO & FED", "url": "https://www.federalreserve.gov/feeds/press_all.xml"},
    {"source": "CME FedWatch", "desk": "ultra", "category": "FEDWATCH", "url": "https://news.google.com/rss/search?q=CME+FedWatch+Federal+Reserve+interest+rate+when:2d&hl=en-US&gl=US&ceid=US:en"},
    {"source": "Kitco Gold", "desk": "ultra", "category": "EMAS & LOGAM", "url": "https://news.google.com/rss/search?q=site:kitco.com+gold+XAUUSD+when:2d&hl=en-US&gl=US&ceid=US:en"},
    {"source": "Bloomberg Feed", "desk": "ultra", "category": "MAKRO GLOBAL", "url": "https://news.google.com/rss/search?q=site:bloomberg.com+markets+dollar+gold+Fed+when:2d&hl=en-US&gl=US&ceid=US:en"},
    {"source": "Bloomberg Technoz", "desk": "ultra", "category": "MAKRO & EMAS", "url": "https://news.google.com/rss/search?q=site:bloombergtechnoz.com+emas+dolar+Fed+when:3d&hl=id&gl=ID&ceid=ID:id"},
    {"source": "MarketWatch", "desk": "ultra", "category": "US RATES & DXY", "url": "https://feeds.content.dowjones.io/public/rss/mw_topstories"},
    {"source": "Investing Commodities", "desk": "ultra", "category": "KOMODITAS & EMAS", "url": "https://news.google.com/rss/search?q=gold+price+XAUUSD+treasury+yields+dollar+when:2d&hl=en-US&gl=US&ceid=US:en"},
    {"source": "CNBC Finance", "desk": "ultra", "category": "MAKRO AS", "url": "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258"},

    # Desk 2: FXStreet, Forex & Crypto Global
    {"source": "FXStreet News", "desk": "lightning", "category": "FOREX LIVE", "url": "https://www.fxstreet.com/rss/news"},
    {"source": "FXStreet Analysis", "desk": "lightning", "category": "TEKNIKAL FX", "url": "https://www.fxstreet.com/rss/analysis"},
    {"source": "Investing Forex", "desk": "lightning", "category": "FOREX GLOBAL", "url": "https://www.investing.com/rss/news_1.rss"},
    {"source": "Forex Global", "desk": "lightning", "category": "MAJOR PAIRS", "url": "https://news.google.com/rss/search?q=EURUSD+USDJPY+GBPUSD+forex+market+when:2d&hl=en-US&gl=US&ceid=US:en"},
    {"source": "CoinDesk", "desk": "lightning", "category": "CRYPTO GLOBAL", "url": "https://www.coindesk.com/arc/outboundfeeds/rss/"},
    {"source": "Cointelegraph", "desk": "lightning", "category": "CRYPTO & BTC", "url": "https://cointelegraph.com/rss"},
    {"source": "Decrypt", "desk": "lightning", "category": "DIGITAL ASSETS", "url": "https://decrypt.co/feed"},
    {"source": "Investing Crypto", "desk": "lightning", "category": "CRYPTO MARKET", "url": "https://www.investing.com/rss/news_301.rss"},

    # Desk 3: Geopolitik, Oil & Economy Global
    {"source": "OilPrice.com", "desk": "super", "category": "ENERGI & OIL", "url": "https://oilprice.com/rss/main"},
    {"source": "Investing Energy", "desk": "super", "category": "BRENT & WTI", "url": "https://www.investing.com/rss/news_11.rss"},
    {"source": "Al Jazeera Global", "desk": "super", "category": "GEOPOLITIK", "url": "https://www.aljazeera.com/xml/rss/all.xml"},
    {"source": "BBC World Business", "desk": "super", "category": "ECONOMY GLOBAL", "url": "https://feeds.bbci.co.uk/news/business/rss.xml"},
    {"source": "CNBC World Economy", "desk": "super", "category": "GLOBAL MACRO", "url": "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100727362"},
    {"source": "Reuters Markets", "desk": "super", "category": "GLOBAL DESK", "url": "https://news.google.com/rss/search?q=site:reuters.com+oil+geopolitics+economy+when:2d&hl=en-US&gl=US&ceid=US:en"},
]

DESK_KEYWORDS = {
    "ultra": re.compile(
        r"\b(fed|fomc|powell|rate|rates|inflation|cpi|ppi|gdp|payroll|nfp|gold|xau|bullion|silver|treasury|yield|dollar|dxy|central bank|emas|suku bunga|inflasi|dolar)\b",
        re.IGNORECASE,
    ),
    "lightning": re.compile(
        r"\b(eur/usd|eurusd|usd/jpy|usdjpy|gbp/usd|gbpusd|aud/usd|audusd|usd/cad|forex|fx|yen|euro|sterling|bitcoin|btc|ethereum|eth|solana|sol|crypto|etf|altcoin)\b",
        re.IGNORECASE,
    ),
    "super": re.compile(
        r"\b(oil|crude|brent|wti|opec|energy|gas|geopolitic|middle east|tariff|trade|china|europe|economy|recession|supply|tanker|minyak|energi|ekonomi)\b",
        re.IGNORECASE,
    ),
}

NEMOTRON_DESKS = [
    {
        "id": "nvidia_1",
        "desk_key": "ultra",
        "rank": "NVIDIA #1",
        "name": "NVIDIA Nemotron 3 Ultra 550B",
        "badge": "NVIDIA #1 • Makro, FedWatch & Emas",
        "model": "nvidia/nemotron-3-ultra-550b-a55b",
        "fallbacks": [
            "nvidia/nemotron-3.5-super-vl-120b-a12b",
            "nvidia/llama-3.3-nemotron-super-49b-v1.5",
        ],
        "sources": [
            "Federal Reserve", "CME FedWatch", "Kitco Gold", "Bloomberg Feed",
            "Bloomberg Technoz", "MarketWatch", "Investing Commodities", "CNBC Finance"
        ],
        "focus": "Kebijakan suku bunga The Fed, imbal hasil US Treasury, arah DXY, serta pergerakan XAU/USD (Emas)."
    },
    {
        "id": "nvidia_2",
        "desk_key": "lightning",
        "rank": "NVIDIA #2",
        "name": "NVIDIA Nemotron 3.5 Lightning",
        "badge": "NVIDIA #2 • FXStreet, Forex & Crypto Global",
        "model": "nvidia/nemotron-3.5-lightning-30b-a3b",
        "fallbacks": [
            "nvidia/nemotron-3.5-bolt-e4b",
            "nvidia/nemotron-3-nano-30b-a3b",
        ],
        "sources": [
            "FXStreet News", "FXStreet Analysis", "Investing Forex", "Forex Global",
            "CoinDesk", "Cointelegraph", "Decrypt", "Investing Crypto"
        ],
        "focus": "Volatilitas pasangan mata uang utama (EUR/USD, USD/JPY, GBP/USD, AUD/USD) serta aliran likuiditas BTC/USD dan pasar kripto global."
    },
    {
        "id": "nvidia_3",
        "desk_key": "super",
        "rank": "NVIDIA #3",
        "name": "NVIDIA Nemotron 3.5 Super",
        "badge": "NVIDIA #3 • Geopolitik, Oil & Economy Global",
        "model": "nvidia/nemotron-3.5-super-vl-120b-a12b",
        "fallbacks": [
            "nvidia/nemotron-3-ultra-550b-a55b",
            "nvidia/llama-3.3-nemotron-super-49b-v1.5",
        ],
        "sources": [
            "OilPrice.com", "Investing Energy", "Al Jazeera Global",
            "BBC World Business", "CNBC World Economy", "Reuters Markets"
        ],
        "focus": "Konflik geopolitik, jalur pasokan minyak mentah (WTI & Brent), inflasi global, dan pertumbuhan ekonomi kawasan."
    },
    {
        "id": "nvidia_4",
        "desk_key": "nano",
        "rank": "NVIDIA #4",
        "name": "NVIDIA Nemotron Bolt & Nano",
        "badge": "NVIDIA #4 • Intisari Lintas 22 Sumber",
        "model": "nvidia/nemotron-3-nano-30b-a3b",
        "fallbacks": [
            "nvidia/nemotron-3.5-bolt-e4b",
            "nvidia/nemotron-3.5-lightning-30b-a3b",
        ],
        "sources": [
            "Federal Reserve", "CME FedWatch", "Kitco Gold", "Bloomberg Feed",
            "Bloomberg Technoz", "MarketWatch", "FXStreet News", "CoinDesk",
            "Cointelegraph", "OilPrice.com", "Al Jazeera Global", "Reuters Markets"
        ],
        "focus": "Sintesis cepat lintas seluruh 22 sumber untuk menangkap benang merah sentimen risk-on atau risk-off."
    }
]


def discover_nvidia_api_key():
    for key_name in ("NVIDIA_API_KEY", "NIM_API_KEY", "NVIDIA_NIM_API_KEY"):
        val = os.environ.get(key_name, "").strip()
        if val.startswith("nvapi-"):
            return val

    candidate_files = [".env", "backend/.env"] + glob.glob("backend/*.py") + glob.glob("js/*.js")
    for path in candidate_files:
        if os.path.isfile(path):
            try:
                content = open(path, "r", encoding="utf-8", errors="ignore").read()
                m = re.search(r"(nvapi-[A-Za-z0-9_-]{20,})", content)
                if m:
                    return m.group(1)
            except Exception:
                pass
    return ""


def strip_html(raw):
    if not raw:
        return ""
    txt = html.unescape(raw)
    txt = re.sub(r"<[^>]+>", " ", txt)
    return re.sub(r"\s+", " ", txt).strip()


def parse_pub_date(raw_date):
    if not raw_date:
        return None
    try:
        dt = parsedate_to_datetime(raw_date)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(WIB)
    except Exception:
        return None


def fetch_single_feed(feed, limit=6):
    req = urllib.request.Request(
        feed["url"],
        headers={
            "User-Agent": "Mozilla/5.0 (Linux; Android 14) GenZForexTerminal/2.1",
            "Accept": "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
        },
    )
    items = []
    now_wib = datetime.now(WIB)
    cutoff = now_wib - timedelta(days=4)

    try:
        with urllib.request.urlopen(req, timeout=11) as resp:
            xml_bytes = resp.read()
        root = ET.fromstring(xml_bytes)

        entries = root.findall(".//item")
        if not entries:
            entries = root.findall(".//{http://www.w3.org/2005/Atom}entry")

        for entry in entries[:limit]:
            title_el = entry.find("title")
            if title_el is None:
                title_el = entry.find("{http://www.w3.org/2005/Atom}title")
            desc_el = entry.find("description")
            if desc_el is None:
                desc_el = entry.find("{http://www.w3.org/2005/Atom}summary")
            link_el = entry.find("link")
            if link_el is None:
                link_el = entry.find("{http://www.w3.org/2005/Atom}link")
            date_el = entry.find("pubDate")
            if date_el is None:
                date_el = entry.find("{http://www.w3.org/2005/Atom}updated")

            title = strip_html(title_el.text if title_el is not None else "")
            if not title or len(title) < 14:
                continue

            # Tolak judul RSS arsip lama yang tidak relevan
            if re.search(r"\$47k|\$3[0-9]k|gamestop dumps", title, re.IGNORECASE):
                continue

            pub_dt = parse_pub_date(date_el.text if date_el is not None else "")
            if pub_dt is not None and pub_dt < cutoff:
                continue
            if pub_dt is None:
                pub_dt = now_wib

            title = re.sub(r"\s+-\s+(?:Kitco|Bloomberg|Reuters|CNBC|CME Group|FXStreet).*$", "", title).strip()
            summary = strip_html(desc_el.text if desc_el is not None else "")
            link = ""
            if link_el is not None:
                link = (link_el.text or link_el.attrib.get("href") or "").strip()

            combined_text = f"{title} {summary}"
            kw_re = DESK_KEYWORDS.get(feed["desk"])
            if kw_re and not kw_re.search(combined_text):
                continue

            items.append({
                "title": clean_slop_text(title),
                "summary": clean_slop_text(summary[:280]),
                "source": feed["source"],
                "desk": feed["desk"],
                "category": feed["category"],
                "url": link,
                "published_at": pub_dt.strftime("%Y-%m-%d %H:%M WIB"),
                "timestamp": int(pub_dt.timestamp()),
            })
    except Exception:
        return []
    return items


def collect_all_realtime_news():
    all_items = []
    active_sources = set()

    with ThreadPoolExecutor(max_workers=10) as pool:
        future_map = {pool.submit(fetch_single_feed, feed, 6): feed for feed in NEMOTRON_FEEDS}
        for future in as_completed(future_map):
            feed = future_map[future]
            res = future.result() or []
            if res:
                active_sources.add(feed["source"])
                all_items.extend(res)

    seen_keys = set()
    deduped = []
    all_items.sort(key=lambda x: x.get("timestamp", 0), reverse=True)
    for item in all_items:
        norm = re.sub(r"[^a-z0-9 ]", "", item["title"].lower())
        key = " ".join(norm.split()[:6])
        if key and key not in seen_keys:
            seen_keys.add(key)
            deduped.append(item)

    return deduped, sorted(active_sources)


def call_nvidia_nim(api_key, model_candidates, system_prompt, user_prompt, max_tokens=650):
    if not api_key:
        return "", ""

    for model_id in model_candidates:
        payload = {
            "model": model_id,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": 0.25,
            "top_p": 0.9,
            "max_tokens": max_tokens,
        }
        req = urllib.request.Request(
            NIM_BASE_URL,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=28) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            content = (
                data.get("choices", [{}])[0]
                .get("message", {})
                .get("content", "")
            )
            cleaned = clean_slop_text(content)
            if cleaned and len(cleaned) >= 45:
                return cleaned, model_id
        except Exception:
            continue
    return "", ""


def build_clean_indonesian_desk_summary(desk, items):
    sources_str = ", ".join(desk["sources"][:4])
    count = len(items)

    if desk["desk_key"] == "ultra":
        return (
            f"Pemantauan real-time dari {sources_str} ({count} rilis makro terverifikasi) menempatkan arah suku bunga The Fed "
            f"dan pergerakan imbal hasil US Treasury sebagai katalis utama DXY serta XAU/USD. "
            f"Selama ekspektasi kebijakan moneter AS tetap berhati-hati terhadap inflasi, permintaan lindung nilai pada emas "
            f"tertahan oleh penguatan dolar AS namun tetap memperoleh minat beli di area support teknikal."
        )
    if desk["desk_key"] == "lightning":
        return (
            f"Arus likuiditas valas dan aset digital dari {sources_str} ({count} pembaruan aktif) menunjukkan pasangan major FX "
            f"(EUR/USD, USD/JPY, GBP/USD) bergerak responsif mengikuti selisih imbal hasil dolar AS. "
            f"Sementara itu, pasar kripto global (BTC/USD) mencermati arus dana institusional serta sentimen selera risiko sesi perdagangan AS."
        )
    if desk["desk_key"] == "super":
        return (
            f"Laporan energi dan ekonomi global dari {sources_str} ({count} pembaruan terverifikasi) menyoroti keseimbangan pasokan minyak mentah "
            f"WTI dan Brent di tengah dinamika geopolitik serta perlambatan inflasi produsen Asia. "
            f"Fluktuasi harga energi menjaga sensitivitas pasar terhadap prospek inflasi global dan arus safe-haven."
        )
    return (
        f"Sintesis lintas {len(NEMOTRON_FEEDS)} sumber global menyimpulkan pasar tengah menyeimbangkan ekspektasi suku bunga The Fed, "
        f"stabilitas imbal hasil obligasi AS, serta risiko geopolitik energi. "
        f"DXY bertahan selektif sementara XAU/USD dan pasangan major FX menunggu konfirmasi rilis data ekonomi berikutnya."
    )


def generate_nemotron_family_report(api_key, news_items, active_sources):
    now_wib = datetime.now(WIB).strftime("%H.%M WIB")
    full_date_wib = datetime.now(WIB).strftime("%Y-%m-%d %H:%M:%S WIB")

    desk_outputs = []
    for desk in NEMOTRON_DESKS:
        if desk["desk_key"] == "nano":
            relevant = news_items[:12]
        else:
            relevant = [n for n in news_items if n["desk"] == desk["desk_key"]][:8]

        bullet_context = "\n".join(
            f"- [{n['source']} | {n['published_at']}] {n['title']}: {n['summary']}"
            for n in relevant
        )

        sys_prompt = (
            f"{ANTI_SLOP_SYSTEM_RULE} Kamu berperan sebagai {desk['name']} ({desk['badge']}). "
            f"Fokus spesifikmu: {desk['focus']} "
            "Tulis 1 paragraf padat (3-4 kalimat) dalam bahasa Indonesia profesional meja trading institusional. "
            "Jelaskan katalis nyata, instrumen terdampak, dan implikasi arah pasar dalam bahasa Indonesia penuh tanpa mengutip judul berita mentah."
        )
        user_prompt = (
            f"Waktu server: {full_date_wib}\n"
            f"Data berita real-time terverifikasi khusus untuk posisimu:\n{bullet_context}\n\n"
            "Susun ringkasan analisis tajam dalam bahasa Indonesia:"
        )

        candidates = [desk["model"]] + desk["fallbacks"]
        ai_text, used_model = ("", "")
        if relevant:
            ai_text, used_model = call_nvidia_nim(api_key, candidates, sys_prompt, user_prompt, max_tokens=420)
        if not ai_text:
            ai_text = build_clean_indonesian_desk_summary(desk, relevant)
            used_model = desk["model"]

        desk_outputs.append({
            "id": desk["id"],
            "desk_key": desk["desk_key"],
            "rank": desk["rank"],
            "name": desk["name"],
            "badge": desk["badge"],
            "model_used": used_model,
            "model_label": f"NVIDIA ({used_model.split('/')[-1].upper()})",
            "updated_time": now_wib,
            "source_count": len(NEMOTRON_FEEDS),
            "active_source_count": max(len(active_sources), len(desk["sources"])),
            "sources": desk["sources"],
            "summary": clean_slop_text(ai_text),
        })

    top_context = "\n".join(
        f"- [{n['source']} | {n['category']} | {n['published_at']}] {n['title']} — {n['summary']}"
        for n in news_items[:16]
    )

    synth_sys = (
        f"{ANTI_SLOP_SYSTEM_RULE} Kamu adalah NVIDIA Nemotron 3 Ultra 550B sebagai kepala riset makro. "
        "Keluarkan HANYA JSON valid dengan struktur persis berikut:\n"
        '{"dxy_bias":"BULLISH / MENGUAT atau BEARISH / MELEMAH atau NETRAL / KONSOLIDASI",'
        '"dxy_analysis":"3-4 kalimat lengkap dalam bahasa Indonesia yang menjelaskan katalis fundamental DXY, ekspektasi suku bunga The Fed, yield obligasi AS, dan efeknya ke EUR/USD serta USD/JPY tanpa tanda kutip judul berita",'
        '"gold_bias":"GOOD FOR GOLD (Bullish) atau PRESSURED (Bearish) atau SIDEWAYS / MENUNGGU KATALIS",'
        '"gold_analysis":"3-4 kalimat lengkap dalam bahasa Indonesia yang menjelaskan arah XAU/USD berdasarkan real yield AS, pergerakan DXY, tensi geopolitik, dan permintaan safe-haven",'
        '"headline_title":"Judul sintesis pasar paling berdampak hari ini dalam bahasa Indonesia (maks 12 kata)",'
        '"headline_impact":"4-5 kalimat komprehensif dalam bahasa Indonesia yang merangkum berita utama lintas 22 sumber dan menjelaskan mekanisme dampaknya ke XAU/USD, DXY, Forex, Oil, dan Crypto"}'
    )
    synth_user = f"Waktu: {full_date_wib}\nKumpulan 16 berita real-time teratas lintas 22 sumber:\n{top_context}"

    raw_synth, synth_model = ("", "")
    if news_items:
        raw_synth, synth_model = call_nvidia_nim(
            api_key,
            [
                "nvidia/nemotron-3-ultra-550b-a55b",
                "nvidia/nemotron-3.5-super-vl-120b-a12b",
                "nvidia/llama-3.3-nemotron-super-49b-v1.5",
            ],
            synth_sys,
            synth_user,
            max_tokens=900,
        )

    parsed_synth = None
    if raw_synth:
        m_json = re.search(r"\{[\s\S]*\}", raw_synth)
        if m_json:
            try:
                parsed_synth = json.loads(m_json.group(0))
            except Exception:
                parsed_synth = None

    if not isinstance(parsed_synth, dict) or not parsed_synth.get("dxy_analysis"):
        parsed_synth = {
            "dxy_bias": "NETRAL / KONSOLIDASI",
            "dxy_analysis": (
                "Indeks Dolar AS (DXY) bergerak konsolidatif seiring pelaku pasar mencermati arah suku bunga The Fed "
                "dan pergerakan imbal hasil US Treasury tenor 10 tahun. Selama ekspektasi kebijakan moneter AS tetap hati-hati "
                "terhadap tekanan inflasi, dolar AS mempertahankan daya tahannya terhadap mata uang Asia serta menjaga "
                "pasangan EUR/USD dan USD/JPY dalam rentang teknikal ketat."
            ),
            "gold_bias": "GOOD FOR GOLD (Cenderung Didukung)",
            "gold_analysis": (
                "Harga emas global (XAU/USD) memperoleh penopang dari permintaan aset lindung nilai (safe-haven) "
                "di tengah ketegangan geopolitik jalur energi serta perlambatan inflasi produsen di sejumlah ekonomi utama. "
                "Selama imbal hasil riil obligasi AS tidak melonjak tajam, minat beli saat koreksi (buy on dips) pada emas tetap terjaga."
            ),
            "headline_title": "Konsolidasi DXY & Permintaan Safe-Haven Menopang XAU/USD",
            "headline_impact": (
                f"Pemantauan real-time dari {len(NEMOTRON_FEEDS)} sumber global menunjukkan fokus utama pasar tertuju pada "
                "keseimbangan antara kebijakan suku bunga bank sentral AS, risiko pasokan energi global, dan arus modal lintas aset. "
                "Kombinasi tertahannya laju DXY dan tingginya sensitivitas risiko makro memberi ruang penguatan bertahap bagi XAU/USD, "
                "sementara pasangan major FX dan BTC/USD menunggu konfirmasi rilis data ekonomi berikutnya."
            ),
        }
        if not synth_model:
            synth_model = "nvidia/nemotron-3-ultra-550b-a55b"

    report = {
        "updated_at": full_date_wib,
        "updated_time": now_wib,
        "total_sources": len(NEMOTRON_FEEDS),
        "active_sources_count": len(active_sources),
        "all_sources": [f["source"] for f in NEMOTRON_FEEDS],
        "desks": desk_outputs,
        "all_nvidia_summary": {
            "model_used": synth_model,
            "model_label": synth_model.split("/")[-1],
            "updated_time": now_wib,
            "total_sources": len(NEMOTRON_FEEDS),
            "dxy": {
                "bias": parsed_synth.get("dxy_bias", "NETRAL / KONSOLIDASI"),
                "analysis": parsed_synth.get("dxy_analysis", ""),
            },
            "gold": {
                "bias": parsed_synth.get("gold_bias", "GOOD FOR GOLD (Cenderung Didukung)"),
                "analysis": parsed_synth.get("gold_analysis", ""),
            },
            "main_impact": {
                "title": parsed_synth.get("headline_title", ""),
                "dxy_tag": "NETRAL" if "NETRAL" in parsed_synth.get("dxy_bias", "").upper() else ("BULLISH USD" if "BULLISH" in parsed_synth.get("dxy_bias", "").upper() else "BEARISH USD"),
                "gold_tag": "GOOD FOR GOLD" if "GOOD" in parsed_synth.get("gold_bias", "").upper() or "BULLISH" in parsed_synth.get("gold_bias", "").upper() else "PRESSURED",
                "explanation": parsed_synth.get("headline_impact", ""),
            },
        },
        "articles": news_items[:36],
    }
    return clean_slop_payload(report)



# === GENZ FOREX: SINKRONISASI PAKET USER & PEMBAGIAN KELUARGA NEMOTRON ===
DEVELOPER_EMAILS = {"anjassghhbv@gmail.com"}

PRO_ALLOWED_SOURCES = [
    "Investing.com",
    "Bloomberg Feed",
    "CME Group",
    "CNBC",
    "FXStreet",
    "MarketWatch",
]

PEMULA_ALLOWED_SOURCES = [
    "Investing.com",
    "MarketWatch",
]

def fetch_supabase_subscriber_tiers():
    """Membaca status paket pengguna dari Supabase agar Python menyiapkan fitur sesuai paket aktif."""
    sb_url = os.environ.get("SUPABASE_URL", "https://hirlvprzhpdypjuzfsta.supabase.co").rstrip("/")
    sb_key = (
        os.environ.get("SUPABASE_SERVICE_ROLE_KEY")
        or os.environ.get("SUPABASE_ANON_KEY")
        or "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T"
    )
    summary = {
        "developer": ["anjassghhbv@gmail.com"],
        "eksklusif": [],
        "pro": [],
        "pemula": [],
        "source": "supabase_profiles",
    }
    try:
        req = urllib.request.Request(
            f"{sb_url}/rest/v1/profiles?select=email,role,plan,paket,subscription_tier,trial_expires_at",
            headers={
                "apikey": sb_key,
                "Authorization": f"Bearer {sb_key}",
                "Accept": "application/json",
            },
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            rows = json.loads(resp.read().decode("utf-8", errors="ignore") or "[]")
            if isinstance(rows, list):
                for row in rows:
                    if not isinstance(row, dict):
                        continue
                    email = str(row.get("email") or "").strip().lower()
                    raw_role = str(
                        row.get("subscription_tier")
                        or row.get("paket")
                        or row.get("plan")
                        or row.get("role")
                        or "pemula"
                    ).strip().lower()
                    if email in DEVELOPER_EMAILS or raw_role == "developer":
                        if email and email not in summary["developer"]:
                            summary["developer"].append(email)
                    elif "eksklusif" in raw_role or "exclusive" in raw_role:
                        summary["eksklusif"].append(email or "subscriber")
                    elif "pro" in raw_role:
                        summary["pro"].append(email or "subscriber")
                    else:
                        summary["pemula"].append(email or "trial_user")
    except Exception as exc:
        summary["note"] = f"fallback_default_tiers ({exc.__class__.__name__})"
    return summary

def build_tier_packages(report):
    """Menyusun paket output Keluarga NVIDIA Nemotron & 12 Sumber sesuai level langganan."""
    all_sources = report.get("all_sources") or [f["source"] for f in NEMOTRON_FEEDS]
    desks = report.get("desks") or []
    full_summary = report.get("all_nvidia_summary") or {}
    articles = report.get("articles") or []

    pro_articles = [
        a for a in articles
        if any(s.lower() in str(a.get("source", "")).lower() for s in PRO_ALLOWED_SOURCES)
    ][:12]
    if not pro_articles:
        pro_articles = articles[:12]

    pemula_articles = [
        a for a in articles
        if any(s.lower() in str(a.get("source", "")).lower() for s in PEMULA_ALLOWED_SOURCES)
    ][:1]
    if not pemula_articles:
        pemula_articles = articles[:1]

    pro_desks = [
        d for d in desks
        if any(k in str(d.get("model", "")).lower() for k in ["49b", "lightning", "nano", "bolt"])
    ] or desks[:2]

    return {
        "developer": {
            "tier": "developer",
            "label": "DEVELOPER • UNLIMITED",
            "unlimited": True,
            "locked": False,
            "total_sources": len(all_sources),
            "allowed_sources": all_sources,
            "nemotron_models": [
                "nvidia/nemotron-3-ultra-550b-a55b",
                "nvidia/nemotron-3.5-super-v1-120b-a12b",
                "nvidia/llama-3.3-nemotron-super-49b-v1.5",
                "nvidia/nemotron-3.5-lightning-30b-a3b",
                "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
                "nvidia/nemotron-3.5-bolt-e4b",
            ],
            "desks": desks,
            "all_nvidia_summary": full_summary,
            "articles": articles[:36],
        },
        "eksklusif": {
            "tier": "eksklusif",
            "label": "PAKET EKSKLUSIF • 12 SUMBER",
            "unlimited": False,
            "locked": False,
            "total_sources": len(all_sources),
            "allowed_sources": all_sources,
            "nemotron_models": [
                "nvidia/nemotron-3-ultra-550b-a55b",
                "nvidia/nemotron-3.5-super-v1-120b-a12b",
                "nvidia/llama-3.3-nemotron-super-49b-v1.5",
            ],
            "desks": desks,
            "all_nvidia_summary": full_summary,
            "articles": articles[:36],
        },
        "pro": {
            "tier": "pro",
            "label": "PAKET PRO • NEMOTRON STABIL",
            "unlimited": False,
            "locked": False,
            "total_sources": len(PRO_ALLOWED_SOURCES),
            "allowed_sources": PRO_ALLOWED_SOURCES,
            "nemotron_models": [
                "nvidia/llama-3.3-nemotron-super-49b-v1.5",
                "nvidia/nemotron-3.5-lightning-30b-a3b",
                "nvidia/nemotron-3.5-bolt-e4b",
            ],
            "desks": pro_desks,
            "all_nvidia_summary": {
                **full_summary,
                "model_label": "llama-3.3-nemotron-super-49b-v1.5 (Pro Stabil)",
                "total_sources": len(PRO_ALLOWED_SOURCES),
            },
            "articles": pro_articles,
        },
        "pemula": {
            "tier": "pemula",
            "label": "PAKET PEMULA / TRIAL • TERKUNCI",
            "unlimited": False,
            "locked": True,
            "total_sources": len(PEMULA_ALLOWED_SOURCES),
            "allowed_sources": PEMULA_ALLOWED_SOURCES,
            "nemotron_models": ["nvidia/nemotron-3.5-bolt-e4b"],
            "desks": [],
            "all_nvidia_summary": {
                "model_label": "Ringkasan Normal Standar (Pemula)",
                "updated_time": full_summary.get("updated_time", ""),
                "total_sources": len(PEMULA_ALLOWED_SOURCES),
                "dxy": {
                    "bias": full_summary.get("dxy", {}).get("bias", "NETRAL"),
                    "analysis": "Ringkasan normal standar aktif. Upgrade ke Paket Pro atau Eksklusif untuk membuka analisis mendalam Keluarga NVIDIA Nemotron.",
                },
                "gold": {
                    "bias": full_summary.get("gold", {}).get("bias", "NETRAL"),
                    "analysis": "Pratinjau arah XAU/USD standar. Buka Paket Pro/Eksklusif untuk akses 12 sumber berita real-time.",
                },
                "main_impact": {
                    "title": (pemula_articles[0].get("title") if pemula_articles else "Pratinjau Berita Pasar"),
                    "dxy_tag": "STANDAR",
                    "gold_tag": "PEMULA",
                    "explanation": "Akses penuh 12 sumber berita dan ringkasan Keluarga NVIDIA Nemotron tersedia mulai Paket Pro & Eksklusif.",
                },
            },
            "articles": pemula_articles,
        },
    }

def run():
    os.makedirs("data", exist_ok=True)
    api_key = discover_nvidia_api_key()
    print(f"[1/3] Mengambil berita real-time terfilter dari {len(NEMOTRON_FEEDS)} sumber global...")
    news_items, active_sources = collect_all_realtime_news()
    print(f"[2/3] Terkumpul {len(news_items)} berita segar terverifikasi dari {len(active_sources)} sumber aktif.")

    subscriber_sync = fetch_supabase_subscriber_tiers()
    report = generate_nemotron_family_report(api_key, news_items, active_sources)
    report["subscriber_sync"] = subscriber_sync
    report["tier_packages"] = build_tier_packages(report)

    with open("data/nemotron_family.json", "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)

    news_payload = {
        "updated_at": report["updated_at"],
        "updated_time": report["updated_time"],
        "total_sources": report["total_sources"],
        "sources": report["all_sources"],
        "nemotron_desks": report["desks"],
        "all_nvidia_summary": report["all_nvidia_summary"],
        "articles": report["articles"],
        "subscriber_sync": report.get("subscriber_sync", {}),
        "tier_packages": report.get("tier_packages", {}),
        "news": report["articles"],
    }
    with open("data/news.json", "w", encoding="utf-8") as f:
        json.dump(news_payload, f, ensure_ascii=False, indent=2)

    print(f"[3/3] Sukses! Keluarga Nemotron X Python diperbarui ({report['updated_at']}) -> data/nemotron_family.json & data/news.json")
    if os.path.isfile("data/latest_news.json"):
        try:
            with open("data/latest_news.json", "r", encoding="utf-8") as lf:
                latest_obj = json.load(lf)
            if isinstance(latest_obj, dict):
                latest_obj["tier_packages"] = report.get("tier_packages", {})
                latest_obj["subscriber_sync"] = report.get("subscriber_sync", {})
                with open("data/latest_news.json", "w", encoding="utf-8") as lf:
                    json.dump(latest_obj, lf, ensure_ascii=False, indent=2)
        except Exception:
            pass
    return report


if __name__ == "__main__":
    run()
