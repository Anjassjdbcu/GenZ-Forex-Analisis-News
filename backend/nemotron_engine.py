#!/usr/bin/env python3
"""
GenZ Forex - Fallback Engine Ringkasan & Konsensus (Word-Boundary Strict)
Dipakai hanya bila binary Rust gfxc-news-cli belum tersedia.
"""

from __future__ import annotations
import re
from datetime import datetime, timezone, timedelta

WIB = timezone(timedelta(hours=7))


def clean_text(raw: str) -> str:
    txt = re.sub(r"<[^>]+>", " ", raw or "")
    return re.sub(r"\s+", " ", txt).strip()


def _has_term(text_low: str, term: str) -> bool:
    pat = r"(?<![a-z0-9])" + re.escape(term.lower()) + r"(?![a-z0-9])"
    return bool(re.search(pat, text_low))


USD_BULLISH_TERMS = {
    "hawkish": 2.4, "higher for longer": 2.4, "hold rates": 1.6,
    "hot inflation": 2.3, "inflation rises": 2.2, "cpi rises": 2.3,
    "pce rises": 2.2, "ppi rises": 2.0, "strong payrolls": 2.4, "nfp beats": 2.5,
    "jobless claims fall": 1.9, "claims drop": 1.9, "adp beats": 1.8,
    "gdp beats": 2.0, "pmi expands": 1.7, "ism beats": 1.9,
    "retail sales rise": 1.9, "yields jump": 2.1, "treasury yields rise": 2.1,
    "dollar surges": 2.0, "dollar jumps": 2.0, "dollar strengthens": 1.8,
    "dxy climbs": 1.9, "no rate cut": 2.1, "pause cuts": 2.0,
    "dolar menguat": 1.8, "suku bunga tinggi": 1.8, "inflasi panas": 1.8,
}

USD_BEARISH_TERMS = {
    "dovish": 2.4, "cuts interest rates": 2.5, "easing": 1.8,
    "inflation cools": 2.3, "cpi slows": 2.3, "cpi falls": 2.3, "pce cools": 2.2,
    "weak payrolls": 2.4, "nfp misses": 2.5, "unemployment rises": 2.2,
    "jobless claims rise": 2.0, "claims surge": 2.1, "adp misses": 1.8,
    "gdp slows": 2.0, "pmi contracts": 1.9, "ism misses": 1.9,
    "retail sales fall": 2.0, "consumer confidence drops": 1.8,
    "yields fall": 2.1, "treasury yields drop": 2.1, "dollar weakens": 1.9,
    "dollar slides": 1.9, "dxy drops": 1.9, "dolar melemah": 1.8, "pangkas suku bunga": 2.0,
}

GOLD_BULLISH_TERMS = {
    "safe haven": 2.5, "safe-haven": 2.5, "geopolitical risk": 2.2,
    "geopolitical tension": 2.2, "missile": 2.3, "airstrike": 2.3,
    "sanctions": 1.8, "red sea": 2.2, "strait of hormuz": 2.4,
    "middle east": 1.9, "central bank buying": 2.4, "gold reserves": 2.1,
    "gold surges": 2.1, "gold rallies": 2.1, "dovish": 2.2,
    "yields fall": 2.0, "dollar weakens": 2.0, "stagflation": 2.2,
    "recession fears": 2.1, "emas melonjak": 2.0, "aset aman": 2.0,
}

GOLD_BEARISH_TERMS = {
    "ceasefire": 2.2, "peace deal": 2.2, "de-escalation": 2.1, "truce": 1.9,
    "hawkish": 2.2, "higher for longer": 2.2, "yields jump": 2.1,
    "treasury yields rise": 2.1, "dollar surges": 2.1, "gold drops": 2.0,
    "gold slides": 2.0, "profit taking": 1.5, "emas turun": 1.8,
}

MACRO_PILLAR_LABELS = [
    ("Tenaga Kerja (NFP/Claims/ADP)", ["nfp", "non-farm", "nonfarm", "payroll", "payrolls", "unemployment", "jobless claims", "adp"]),
    ("Inflasi (CPI/PCE/PPI)", ["cpi", "core cpi", "pce", "core pce", "ppi", "inflation", "inflasi"]),
    ("Pertumbuhan & Produksi (GDP/PMI/ISM)", ["gdp", "pmi", "ism", "manufacturing", "services index"]),
    ("Konsumsi (Retail Sales/Confidence)", ["retail sales", "consumer confidence", "consumer sentiment"]),
    ("Kebijakan Moneter (FOMC/Minutes)", ["fomc", "federal reserve", "fed", "powell", "interest rate", "suku bunga"]),
    ("CME Group & FedWatch", ["cmegroup", "cme group", "fedwatch", "rate probability"]),
]


def detect_macro_pillar(text: str) -> str:
    low = text.lower()
    for label, kws in MACRO_PILLAR_LABELS:
        if any(_has_term(low, k) for k in kws):
            return label
    return "Makro & Pasar Global"


def score_article_sentiment(title: str, desc: str) -> dict:
    blob = f"{title} {desc}".lower()
    usd_score = 0.0
    gold_score = 0.0
    matched = []
    no_cut = any(_has_term(blob, p) for p in ("no rate cut", "pause cuts", "skip rate cut", "unlikely to cut"))
    no_hike = any(_has_term(blob, p) for p in ("no rate hike", "pause rate hike"))

    for term, w in USD_BULLISH_TERMS.items():
        if _has_term(blob, term):
            usd_score += w
            matched.append(term)
    for term, w in USD_BEARISH_TERMS.items():
        if _has_term(blob, term):
            usd_score -= w
            matched.append(term)
    if _has_term(blob, "rate hike") and not no_hike:
        usd_score += 2.5
        gold_score -= 2.3
        matched.append("rate hike")
    if (_has_term(blob, "rate cut") or _has_term(blob, "rate cuts")) and not no_cut:
        usd_score -= 2.3
        gold_score += 2.1
        matched.append("rate cut")
    for term, w in GOLD_BULLISH_TERMS.items():
        if _has_term(blob, term):
            gold_score += w
            matched.append(term)
    for term, w in GOLD_BEARISH_TERMS.items():
        if _has_term(blob, term):
            gold_score -= w
            matched.append(term)

    if abs(gold_score) < 0.5 and abs(usd_score) >= 1.5:
        gold_score += -0.65 * usd_score

    usd_tag = "GOOD FOR USD" if usd_score >= 1.2 else ("BAD FOR USD" if usd_score <= -1.2 else "NETRAL USD")
    gold_tag = "GOOD FOR GOLD" if gold_score >= 1.2 else ("BAD FOR GOLD" if gold_score <= -1.2 else "NETRAL GOLD")

    return {
        "usd_score": round(usd_score, 2),
        "gold_score": round(gold_score, 2),
        "usd_tag": usd_tag,
        "gold_tag": gold_tag,
        "triggers": list(dict.fromkeys(matched))[:4],
    }


def summarize_concise_id(item: dict, model_role: str) -> str:
    title = clean_text(item.get("title", ""))
    desc = clean_text(item.get("summary") or item.get("description") or "")
    sentiment = item.get("_sentiment") or score_article_sentiment(title, desc)
    pillar = item.get("pillar") or detect_macro_pillar(f"{title} {desc}")
    triggers = sentiment.get("triggers") or []
    trig_txt = f"katalis: {', '.join(triggers)}" if triggers else "belum ada katalis arah kuat"
    return f"[{pillar}] {trig_txt}. Bias terukur: {sentiment['usd_tag']} & {sentiment['gold_tag']}. (Judul: \"{title[:110]}\")"


def build_realtime_consensus(all_items: list[dict], slot_label: str) -> dict:
    total_usd = 0.0
    total_gold = 0.0
    gold_drivers, usd_drivers = [], []
    for it in all_items:
        s = it.get("_sentiment") or score_article_sentiment(it.get("title", ""), it.get("summary", ""))
        u, g = float(s.get("usd_score", 0.0)), float(s.get("gold_score", 0.0))
        total_usd += u
        total_gold += g
        short_title = clean_text(it.get("title", ""))[:82]
        if abs(g) >= 1.2 and len(gold_drivers) < 3:
            gold_drivers.append(f"{short_title} ({s['gold_tag']})")
        if abs(u) >= 1.2 and len(usd_drivers) < 3:
            usd_drivers.append(f"{short_title} ({s['usd_tag']})")

    gold_verdict = "GOOD FOR GOLD" if total_gold >= 1.8 else ("BAD FOR GOLD" if total_gold <= -1.8 else "NETRAL UNTUK GOLD")
    gold_bias = "BULLISH XAU/USD" if total_gold >= 1.8 else ("BEARISH XAU/USD" if total_gold <= -1.8 else "SIDEWAYS / KONSOLIDASI XAU/USD")
    usd_verdict = "GOOD FOR USD" if total_usd >= 1.8 else ("BAD FOR USD" if total_usd <= -1.8 else "NETRAL UNTUK USD")
    usd_bias = "BULLISH DXY" if total_usd >= 1.8 else ("BEARISH DXY" if total_usd <= -1.8 else "SIDEWAYS / MENUNGGU KATALIS DXY")
    now_wib = datetime.now(WIB).strftime("%d %b %Y • %H:%M WIB")
    return {
        "updated_at_wib": now_wib,
        "slot_label": slot_label,
        "gold": {
            "symbol": "XAU/USD",
            "verdict": gold_verdict,
            "bias": gold_bias,
            "score": round(total_gold, 2),
            "explanation": f"Slot {slot_label} ({len(all_items)} berita): " + ("; ".join(gold_drivers) if gold_drivers else "katalis emas berimbang."),
            "drivers": gold_drivers,
        },
        "usd": {
            "symbol": "USD / DXY",
            "verdict": usd_verdict,
            "bias": usd_bias,
            "score": round(total_usd, 2),
            "explanation": f"Slot {slot_label} ({len(all_items)} berita): " + ("; ".join(usd_drivers) if usd_drivers else "katalis USD berimbang."),
            "drivers": usd_drivers,
        },
    }
