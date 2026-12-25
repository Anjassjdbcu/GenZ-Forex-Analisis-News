#!/usr/bin/env python3
"""GenZ Forex - Mesin Ringkasan AI & Konsensus Emas/USD (Upgraded v2)."""
from __future__ import annotations
import html, re
from datetime import datetime, timezone, timedelta

WIB = timezone(timedelta(hours=7))

USD_BULLISH_TERMS = {
    "hawkish": 2.4, "rate hike": 2.5, "higher for longer": 2.4, "hold rates": 1.6,
    "hot inflation": 2.3, "inflation rises": 2.2, "cpi rises": 2.3, "core cpi": 1.7,
    "pce rises": 2.2, "ppi rises": 2.0, "strong payrolls": 2.4, "nfp beats": 2.5,
    "jobless claims fall": 1.9, "claims drop": 1.9, "adp beats": 1.8,
    "gdp beats": 2.0, "pmi expands": 1.7, "ism beats": 1.9,
    "retail sales rise": 1.9, "yields jump": 2.1, "treasury yields rise": 2.1,
    "dollar surges": 2.0, "dollar jumps": 2.0, "dollar strengthens": 1.8,
    "dxy climbs": 1.9, "fedwatch": 1.2, "no rate cut": 2.1, "pause cuts": 2.0,
    "menguat": 1.5, "suku bunga tinggi": 1.8, "inflasi panas": 1.8,
}
USD_BEARISH_TERMS = {
    "dovish": 2.4, "rate cut": 2.4, "cuts interest rates": 2.5, "easing": 1.8,
    "inflation cools": 2.3, "cpi slows": 2.3, "cpi falls": 2.3, "pce cools": 2.2,
    "weak payrolls": 2.4, "nfp misses": 2.5, "unemployment rises": 2.2,
    "jobless claims rise": 2.0, "claims surge": 2.1, "adp misses": 1.8,
    "gdp slows": 2.0, "pmi contracts": 1.9, "ism misses": 1.9,
    "retail sales fall": 2.0, "consumer confidence drops": 1.8,
    "yields fall": 2.1, "treasury yields drop": 2.1, "dollar weakens": 1.9,
    "dollar slides": 1.9, "dxy drops": 1.9, "melemah": 1.5, "pangkas suku bunga": 2.0,
}
GOLD_BULLISH_TERMS = {
    "safe haven": 2.5, "safe-haven": 2.5, "geopolitical": 2.2, "conflict": 2.1,
    "war": 2.2, "missile": 2.3, "airstrike": 2.2, "sanctions": 1.8, "red sea": 2.2,
    "strait of hormuz": 2.4, "middle east": 2.0, "central bank buying": 2.4,
    "gold reserves": 2.1, "gold surges": 2.1, "gold rallies": 2.1, "bullion": 1.6,
    "rate cut": 2.2, "dovish": 2.2, "yields fall": 2.0, "dollar weakens": 2.0,
    "stagflation": 2.2, "recession fears": 2.1, "emas melonjak": 2.0, "aset aman": 2.0,
}
GOLD_BEARISH_TERMS = {
    "ceasefire": 2.3, "peace deal": 2.3, "de-escalation": 2.2, "truce": 2.1,
    "hawkish": 2.2, "rate hike": 2.4, "higher for longer": 2.2,
    "yields jump": 2.1, "treasury yields rise": 2.1, "dollar surges": 2.1,
    "gold drops": 2.0, "gold slides": 2.0, "profit taking": 1.6, "emas turun": 1.8,
}
NON_MARKET_NOISE_PATTERNS = re.compile(
    r"\b(hollywood|movie|actor|actress|celebrity|box office|football|soccer|blizzard warning|travel day)\b",
    re.IGNORECASE,
)
MACRO_PILLAR_LABELS = [
    ("Tenaga Kerja (NFP/Claims/ADP)", ["nfp", "non-farm", "nonfarm", "payroll", "unemployment", "jobless claims", "adp"]),
    ("Inflasi (CPI/PCE/PPI)", ["cpi", "core cpi", "pce", "core pce", "ppi", "core ppi", "inflation"]),
    ("Pertumbuhan & Produksi (GDP/PMI/ISM)", ["gdp", "pmi", "ism", "manufacturing", "services index"]),
    ("Konsumsi (Retail Sales/Confidence)", ["retail sales", "consumer confidence", "consumer sentiment", "spending"]),
    ("Kebijakan Moneter (FOMC/Minutes)", ["fomc", "fomc minutes", "federal reserve", "fed chair", "powell", "interest rate"]),
    ("CME Group & FedWatch", ["cmegroup", "cme group", "fedwatch", "rate probability", "futures pricing"]),
]

def _compile(d: dict[str, float]):
    return [(re.compile(r"\b" + re.escape(t) + r"\b", re.IGNORECASE), t, w) for t, w in d.items()]

_UB, _UD = _compile(USD_BULLISH_TERMS), _compile(USD_BEARISH_TERMS)
_GB, _GD = _compile(GOLD_BULLISH_TERMS), _compile(GOLD_BEARISH_TERMS)

def clean_text(raw: str) -> str:
    txt = re.sub(r"<[^>]+>", " ", html.unescape(raw or ""))
    return re.sub(r"\s+", " ", txt).strip()

def detect_macro_pillar(text: str) -> str:
    low = (text or "").lower()
    for label, kws in MACRO_PILLAR_LABELS:
        if any(re.search(r"\b" + re.escape(k) + r"\b", low) for k in kws):
            return label
    return "Makro & Bank Sentral Global"

def score_article_sentiment(title: str, desc: str) -> dict:
    blob = f"{title} {desc}".strip()
    if NON_MARKET_NOISE_PATTERNS.search(blob) and not re.search(
        r"\b(gold|xau|usd|dxy|fed|fomc|inflation|cpi|pce|nfp|yield|treasury|oil|brent|wti)\b",
        blob, re.IGNORECASE,
    ):
        return {"usd_score": 0.0, "gold_score": 0.0, "usd_tag": "NETRAL USD", "gold_tag": "NETRAL GOLD", "triggers": []}
    u, g, reasons = 0.0, 0.0, []
    for pat, term, w in _UB:
        if pat.search(blob): u += w; reasons.append(term)
    for pat, term, w in _UD:
        if pat.search(blob): u -= w; reasons.append(term)
    for pat, term, w in _GB:
        if pat.search(blob): g += w; reasons.append(term)
    for pat, term, w in _GD:
        if pat.search(blob): g -= w; reasons.append(term)
    if abs(g) < 0.5 and abs(u) >= 1.5:
        g += -0.65 * u
    ut = "GOOD FOR USD" if u >= 1.2 else "BAD FOR USD" if u <= -1.2 else "NETRAL USD"
    gt = "GOOD FOR GOLD" if g >= 1.2 else "BAD FOR GOLD" if g <= -1.2 else "NETRAL GOLD"
    return {"usd_score": round(u, 2), "gold_score": round(g, 2), "usd_tag": ut, "gold_tag": gt, "triggers": list(dict.fromkeys(reasons))[:4]}
def summarize_concise_id(item: dict, model_role: str) -> str:
    title = clean_text(item.get("title", ""))
    desc = clean_text(item.get("summary") or item.get("description") or "")
    s = item.get("_sentiment") or score_article_sentiment(title, desc)
    pillar = item.get("pillar") or detect_macro_pillar(f"{title} {desc}")
    sents = [x.strip() for x in re.split(r"(?<=[.!?])\s+", desc) if len(x.strip()) > 24]
    core = ""
    for x in sents:
        if x.lower()[:35] != title.lower()[:35]:
            core = x if len(x) <= 155 else x[:152].rsplit(" ", 1)[0] + "..."
            break
    ut, gt = s["usd_tag"], s["gold_tag"]
    if model_role == "ultra_550b":
        imp = f"Sinyal {pillar}: {ut} dan berdampak {gt.lower()} pada sesi berjalan."
    elif model_role == "lightning":
        imp = f"Radar geopolitik & safe-haven menandai {gt} dengan tekanan sekunder {ut.lower()}."
    elif model_role == "super":
        imp = f"Aliran yield & lintas sesi mengarah ke {ut} serta {gt}."
    else:
        imp = f"Sentimen pasar regional mencatat bias {gt} dan {ut}."
    return f"{core} {imp}" if core else f'Fokus utama pada rilis "{title}". {imp}'

def build_realtime_consensus(all_items: list[dict], slot_label: str) -> dict:
    tu, tg, gd, ud = 0.0, 0.0, [], []
    for it in all_items:
        s = it.get("_sentiment") or score_article_sentiment(it.get("title", ""), it.get("summary", ""))
        u, g = float(s.get("usd_score", 0.0)), float(s.get("gold_score", 0.0))
        tu += u; tg += g
        st = clean_text(it.get("title", ""))[:88]
        if abs(g) >= 1.2 and len(gd) < 3: gd.append(f"{st} ({s['gold_tag']})")
        if abs(u) >= 1.2 and len(ud) < 3: ud.append(f"{st} ({s['usd_tag']})")
    if tg >= 1.8:
        gv, gb = "GOOD FOR GOLD", "BULLISH XAU/USD"
        gw = f"Hari ini ({slot_label}) Emas mendapat dorongan positif dari safe-haven dan ekspektasi suku bunga/yield melonggar. Katalis utama: " + ("; ".join(gd) if gd else "arus lindung nilai global menguat.")
    elif tg <= -1.8:
        gv, gb = "BAD FOR GOLD", "BEARISH XAU/USD"
        gw = f"Hari ini ({slot_label}) Emas tertekan oleh penguatan Dolar AS, kenaikan yield obligasi, atau meredanya geopolitik. Pemicu utama: " + ("; ".join(gd) if gd else "tekanan suku bunga tinggi menahan minat bullion.")
    else:
        gv, gb = "NETRAL UNTUK GOLD", "SIDEWAYS / KONSOLIDASI XAU/USD"
        gw = f"Hari ini ({slot_label}) pergerakan Emas cenderung berimbang menunggu data makro AS berikutnya."
    if tu >= 1.8:
        uv, ub = "GOOD FOR USD", "BULLISH DXY"
        uw = f"Hari ini ({slot_label}) Dolar AS ditopang sentimen hawkish The Fed, data makro AS solid, atau ekspektasi CME FedWatch. Katalis utama: " + ("; ".join(ud) if ud else "permintaan Dolar tetap solid.")
    elif tu <= -1.8:
        uv, ub = "BAD FOR USD", "BEARISH DXY"
        uw = f"Hari ini ({slot_label}) Dolar AS melemah akibat sinyal pelonggaran The Fed, perlambatan data AS, atau turunnya yield Treasury. Pemicu utama: " + ("; ".join(ud) if ud else "ekspektasi pemangkasan suku bunga meningkat.")
    else:
        uv, ub = "NETRAL UNTUK USD", "SIDEWAYS / MENUNGGU KATALIS DXY"
        uw = f"Hari ini ({slot_label}) Dolar AS bergerak mendatar menimbang data ekonomi AS dan probabilitas FedWatch."
    now_wib = datetime.now(WIB).strftime("%d %b %Y \u2022 %H:%M WIB")
    return {
        "updated_at_wib": now_wib, "slot_label": slot_label,
        "gold": {"symbol": "XAU/USD", "verdict": gv, "bias": gb, "score": round(tg, 2), "explanation": gw, "drivers": gd},
        "usd": {"symbol": "USD / DXY", "verdict": uv, "bias": ub, "score": round(tu, 2), "explanation": uw, "drivers": ud},
    }
