#!/usr/bin/env python3
"""
GenZ Forex - Mesin Ringkasan AI & Konsensus Arah Emas / USD (Real-Time)
Mengolah hasil berita dari 4 repo sumber menjadi ringkasan padat 1-2 kalimat
dan evaluasi dinamis GOOD / BAD / NETRAL untuk XAU/USD & USD (DXY).
"""

from __future__ import annotations
import re
from datetime import datetime, timezone, timedelta

WIB = timezone(timedelta(hours=7))

# Kamus kata kunci katalis fundamental terukur
USD_BULLISH_TERMS = {
    "hawkish": 2.4, "rate hike": 2.5, "higher for longer": 2.4, "hold rates": 1.6,
    "hot inflation": 2.3, "inflation rises": 2.2, "cpi rises": 2.3, "core cpi": 1.7,
    "pce rises": 2.2, "ppi rises": 2.0, "strong payrolls": 2.4, "nfp beats": 2.5,
    "jobless claims fall": 1.9, "claims drop": 1.9, "adp beats": 1.8,
    "gdp beats": 2.0, "pmi expands": 1.7, "ism beats": 1.9,
    "retail sales rise": 1.9, "yields jump": 2.1, "treasury yields rise": 2.1,
    "dollar surges": 2.0, "dollar jumps": 2.0, "dollar strengthens": 1.8,
    "dxy climbs": 1.9, "fedwatch": 1.2, "no rate cut": 2.1, "pause cuts": 2.0,
    "menguat": 1.5, "suku bunga tinggi": 1.8, "inflasi panas": 1.8
}

USD_BEARISH_TERMS = {
    "dovish": 2.4, "rate cut": 2.4, "cuts interest rates": 2.5, "easing": 1.8,
    "inflation cools": 2.3, "cpi slows": 2.3, "cpi falls": 2.3, "pce cools": 2.2,
    "weak payrolls": 2.4, "nfp misses": 2.5, "unemployment rises": 2.2,
    "jobless claims rise": 2.0, "claims surge": 2.1, "adp misses": 1.8,
    "gdp slows": 2.0, "pmi contracts": 1.9, "ism misses": 1.9,
    "retail sales fall": 2.0, "consumer confidence drops": 1.8,
    "yields fall": 2.1, "treasury yields drop": 2.1, "dollar weakens": 1.9,
    "dollar slides": 1.9, "dxy drops": 1.9, "melemah": 1.5, "pangkas suku bunga": 2.0
}

GOLD_BULLISH_TERMS = {
    "safe haven": 2.5, "safe-haven": 2.5, "geopolitical": 2.2, "conflict": 2.1,
    "war": 2.2, "missile": 2.3, "strike": 1.9, "sanctions": 1.8, "red sea": 2.2,
    "strait of hormuz": 2.4, "middle east": 2.0, "central bank buying": 2.4,
    "gold reserves": 2.1, "gold surges": 2.1, "gold rallies": 2.1, "bullion": 1.6,
    "rate cut": 2.2, "dovish": 2.2, "yields fall": 2.0, "dollar weakens": 2.0,
    "stagflation": 2.2, "recession fears": 2.1, "emas melonjak": 2.0, "aset aman": 2.0
}

GOLD_BEARISH_TERMS = {
    "ceasefire": 2.3, "peace deal": 2.3, "de-escalation": 2.2, "truce": 2.1,
    "hawkish": 2.2, "rate hike": 2.4, "higher for longer": 2.2,
    "yields jump": 2.1, "treasury yields rise": 2.1, "dollar surges": 2.1,
    "gold drops": 2.0, "gold slides": 2.0, "profit taking": 1.6, "emas turun": 1.8
}

MACRO_PILLAR_LABELS = [
    ("Tenaga Kerja (NFP/Claims/ADP)", ["nfp", "non-farm", "nonfarm", "payroll", "unemployment", "jobless claims", "adp"]),
    ("Inflasi (CPI/PCE/PPI)", ["cpi", "core cpi", "pce", "core pce", "ppi", "core ppi", "inflation"]),
    ("Pertumbuhan & Produksi (GDP/PMI/ISM)", ["gdp", "pmi", "ism", "manufacturing", "services index"]),
    ("Konsumsi (Retail Sales/Confidence)", ["retail sales", "consumer confidence", "consumer sentiment", "spending"]),
    ("Kebijakan Moneter (FOMC/Minutes)", ["fomc", "fomc minutes", "federal reserve", "fed chair", "powell", "interest rate"]),
    ("CME Group & FedWatch", ["cmegroup", "cme group", "fedwatch", "rate probability", "futures pricing"])
]


def clean_text(raw: str) -> str:
    txt = re.sub(r"<[^>]+>", " ", raw or "")
    txt = re.sub(r"\s+", " ", txt).strip()
    return txt


def detect_macro_pillar(text: str) -> str:
    low = text.lower()
    for label, kws in MACRO_PILLAR_LABELS:
        if any(k in low for k in kws):
            return label
    return "Makro & Bank Sentral Global"


def score_article_sentiment(title: str, desc: str) -> dict:
    blob = f"{title} {desc}".lower()
    usd_score = 0.0
    gold_score = 0.0
    matched_reasons = []

    for term, w in USD_BULLISH_TERMS.items():
        if term in blob:
            usd_score += w
            matched_reasons.append(term)
    for term, w in USD_BEARISH_TERMS.items():
        if term in blob:
            usd_score -= w
            matched_reasons.append(term)
    for term, w in GOLD_BULLISH_TERMS.items():
        if term in blob:
            gold_score += w
            matched_reasons.append(term)
    for term, w in GOLD_BEARISH_TERMS.items():
        if term in blob:
            gold_score -= w
            matched_reasons.append(term)

    # Korelasi terbalik alami jika Gold belum punya pemicu langsung
    if abs(gold_score) < 0.5 and abs(usd_score) >= 1.5:
        gold_score += -0.65 * usd_score

    if usd_score >= 1.2:
        usd_tag = "GOOD FOR USD"
    elif usd_score <= -1.2:
        usd_tag = "BAD FOR USD"
    else:
        usd_tag = "NETRAL USD"

    if gold_score >= 1.2:
        gold_tag = "GOOD FOR GOLD"
    elif gold_score <= -1.2:
        gold_tag = "BAD FOR GOLD"
    else:
        gold_tag = "NETRAL GOLD"

    return {
        "usd_score": round(usd_score, 2),
        "gold_score": round(gold_score, 2),
        "usd_tag": usd_tag,
        "gold_tag": gold_tag,
        "triggers": list(dict.fromkeys(matched_reasons))[:4]
    }


def summarize_concise_id(item: dict, model_role: str) -> str:
    """
    Meringkas berita langsung ke inti pasar dalam 1-2 kalimat padat,
    tidak bertele-tele, dan langsung menyoroti implikasi ke USD / XAU.
    """
    title = clean_text(item.get("title", ""))
    desc = clean_text(item.get("summary") or item.get("description") or "")
    sentiment = item.get("_sentiment") or score_article_sentiment(title, desc)
    pillar = item.get("pillar") or detect_macro_pillar(f"{title} {desc}")

    # Ambil maksimal 1 kalimat inti dari deskripsi jika informatif dan tidak identik dengan judul
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", desc) if len(s.strip()) > 24]
    core_detail = ""
    for s in sentences:
        if s.lower()[:35] != title.lower()[:35]:
            core_detail = s if len(s) <= 155 else s[:152].rsplit(" ", 1)[0] + "..."
            break

    usd_tag = sentiment["usd_tag"]
    gold_tag = sentiment["gold_tag"]

    if model_role == "ultra_550b":
        implication = f"Sinyal {pillar}: {usd_tag} dan berdampak {gold_tag.lower()} pada sesi berjalan."
    elif model_role == "lightning":
        implication = f"Radar geopolitik & safe-haven menandai {gold_tag} dengan tekanan sekunder {usd_tag.lower()}."
    elif model_role == "super":
        implication = f"Aliran yield & lintas sesi mengarah ke {usd_tag} serta {gold_tag}."
    else:
        implication = f"Sentimen pasar regional mencatat bias {gold_tag} dan {usd_tag}."

    if core_detail:
        return f"{core_detail} {implication}"
    return f"Fokus utama pada rilis \"{title}\". {implication}"


def build_realtime_consensus(all_items: list[dict], slot_label: str) -> dict:
    """
    Menghasilkan analisis real-time hari ini untuk Slide Akhir (All-NVIDIA):
    - Vonis tegas GOOD / BAD / NETRAL untuk Emas (XAU/USD) dan Dolar AS (USD / DXY)
    - Penjelasan sebab-akibat spesifik hari ini berdasarkan berita aktual yang baru ditarik.
    """
    total_usd = 0.0
    total_gold = 0.0
    gold_drivers = []
    usd_drivers = []

    for it in all_items:
        s = it.get("_sentiment") or score_article_sentiment(it.get("title", ""), it.get("summary", ""))
        u = float(s.get("usd_score", 0.0))
        g = float(s.get("gold_score", 0.0))
        total_usd += u
        total_gold += g
        short_title = clean_text(it.get("title", ""))[:88]
        if abs(g) >= 1.2 and len(gold_drivers) < 3:
            gold_drivers.append(f"{short_title} ({s['gold_tag']})")
        if abs(u) >= 1.2 and len(usd_drivers) < 3:
            usd_drivers.append(f"{short_title} ({s['usd_tag']})")

    # Tentukan status tegas untuk Emas (XAU/USD)
    if total_gold >= 1.8:
        gold_verdict = "GOOD FOR GOLD"
        gold_bias = "BULLISH XAU/USD"
        gold_why = (
            f"Hari ini ({slot_label}) Emas mendapat dorongan positif karena kombinasi permintaan safe-haven "
            f"dan ekspektasi suku bunga/yield yang melonggar. Katalis utama: "
            + ("; ".join(gold_drivers) if gold_drivers else "arus lindung nilai global menguat.")
        )
    elif total_gold <= -1.8:
        gold_verdict = "BAD FOR GOLD"
        gold_bias = "BEARISH XAU/USD"
        gold_why = (
            f"Hari ini ({slot_label}) Emas tertekan oleh penguatan Dolar AS, kenaikan imbal hasil obligasi, "
            f"atau meredanya ketegangan geopolitik. Pemicu utama: "
            + ("; ".join(gold_drivers) if gold_drivers else "tekanan suku bunga tinggi menahan minat bullion.")
        )
    else:
        gold_verdict = "NETRAL UNTUK GOLD"
        gold_bias = "SIDEWAYS / KONSOLIDASI XAU/USD"
        gold_why = (
            f"Hari ini ({slot_label}) pergerakan Emas cenderung berimbang karena dorongan safe-haven "
            f"tertahan oleh kehati-hatian pasar menunggu data makro AS berikutnya."
        )

    # Tentukan status tegas untuk Dolar AS (USD / DXY)
    if total_usd >= 1.8:
        usd_verdict = "GOOD FOR USD"
        usd_bias = "BULLISH DXY"
        usd_why = (
            f"Hari ini ({slot_label}) Dolar AS ditopang sentimen hawkish The Fed, ketahanan data makro AS, "
            f"atau ekspektasi suku bunga tinggi di CME FedWatch. Katalis utama: "
            + ("; ".join(usd_drivers) if usd_drivers else "permintaan Dolar sebagai mata uang cadangan tetap solid.")
        )
    elif total_usd <= -1.8:
        usd_verdict = "BAD FOR USD"
        usd_bias = "BEARISH DXY"
        usd_why = (
            f"Hari ini ({slot_label}) Dolar AS melemah akibat sinyal pelonggaran kebijakan moneter The Fed, "
            f"perlambatan data tenaga kerja/inflasi AS, atau penurunan yield Treasury. Pemicu utama: "
            + ("; ".join(usd_drivers) if usd_drivers else "pasar meningkatkan ekspektasi pemangkasan suku bunga.")
        )
    else:
        usd_verdict = "NETRAL UNTUK USD"
        usd_bias = "SIDEWAYS / MENUNGGU KATALIS DXY"
        usd_why = (
            f"Hari ini ({slot_label}) Dolar AS bergerak mendatar (netral) karena pelaku pasar menimbang "
            f"keseimbangan antara rilis data ekonomi AS dan probabilitas suku bunga di FedWatch."
        )

    now_wib = datetime.now(WIB).strftime("%d %b %Y • %H:%M WIB")
    return {
        "updated_at_wib": now_wib,
        "slot_label": slot_label,
        "gold": {
            "symbol": "XAU/USD",
            "verdict": gold_verdict,
            "bias": gold_bias,
            "score": round(total_gold, 2),
            "explanation": gold_why,
            "drivers": gold_drivers
        },
        "usd": {
            "symbol": "USD / DXY",
            "verdict": usd_verdict,
            "bias": usd_bias,
            "score": round(total_usd, 2),
            "explanation": usd_why,
            "drivers": usd_drivers
        }
    }
