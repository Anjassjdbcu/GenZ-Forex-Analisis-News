#!/usr/bin/env python3
"""GenZ Forex sentiment scoring & consensus engine (v2.0)."""

from __future__ import annotations

import math
import re
from datetime import datetime, timezone, timedelta

WIB = timezone(timedelta(hours=7))


def _pat(term: str, guard: str = "") -> re.Pattern[str]:
    esc = re.escape(term.strip()).replace(r"\ ", r"[\s-]+").replace(r"\-", r"[\s-]+")
    for a, b in (
        (r"rate[\s-]+cut", r"rate[\s-]+cuts?"),
        (r"rate[\s-]+hike", r"rate[\s-]+hikes?"),
        (r"war", r"wars?"),
        (r"missile", r"missiles?"),
        (r"airstrike", r"air[\s-]*strikes?"),
    ):
        if esc == a:
            esc = b
            break
    return re.compile(rf"{guard}(?<!\w){esc}(?!\w)", re.IGNORECASE)


_US_GUARD = (
    r"(?<!canadian\s)(?<!australian\s)(?<!new zealand\s)(?<!singapore\s)"
    r"(?<!hong kong\s)(?<!taiwan\s)(?<!kiwi\s)(?<!aussie\s)(?<!loonie\s)"
)

_USD_UP = {
    "hawkish": 2.4, "rate hike": 2.5, "fed hike": 2.5, "hike pricing": 2.3,
    "hike expectations": 2.2, "firm fed": 1.8, "higher for longer": 2.4,
    "hold rates": 1.6, "holds rates": 1.6, "no rate cut": 2.1, "pause cuts": 2.0,
    "hot inflation": 2.3, "sticky inflation": 2.0, "price pressures remain": 1.7,
    "hot cpi": 2.3, "hot pce": 2.3, "hot ppi": 2.1,
    "strong payrolls": 2.4, "nfp beats": 2.5, "payrolls beat": 2.4,
    "unemployment falls": 2.0, "adp beats": 1.8, "gdp beats": 2.0, "ism beats": 1.9,
    "retail sales rise": 1.9, "retail sales beat": 2.0, "retail sales up": 1.8, "retails sales up": 1.8,
    "yields jump": 2.1, "yields surge": 2.1, "treasury yields rise": 2.1,
    "usd bulls": 1.7, "stronger usd": 1.9, "stronger dollar": 1.9,
    "usd surges": 2.0, "usd climbs": 1.9, "usd jumps": 1.9, "dxy jumps": 2.0,
    "dolar menguat": 1.7, "usd menguat": 1.7, "dolar perkasa": 1.8,
    "rupiah melemah": 1.2, "rupiah tertekan": 1.2, "suku bunga tinggi": 1.8, "inflasi panas": 1.8,
}
_USD_UP_D = {"dollar surges": 2.0, "dollar jumps": 2.0, "dollar strengthens": 1.8, "dollar rallies": 1.9, "dollar bulls": 1.7}

_USD_DN = {
    "dovish": 2.4, "rate cut": 2.4, "cuts interest rates": 2.5, "easing": 1.8,
    "disinflation": 1.8, "tempers inflation": 2.0, "tempers monthly us pce": 2.0,
    "weak payrolls": 2.4, "nfp misses": 2.5, "payrolls miss": 2.4,
    "unemployment rises": 2.2, "adp misses": 1.8, "gdp slows": 2.0, "gdp contracts": 2.1,
    "pmi contracts": 1.9, "ism misses": 1.9, "retail sales fall": 2.0, "retail sales miss": 2.0,
    "low consumer confidence": 1.5, "low u.s. consumer confidence": 1.5,
    "yields fall": 2.1, "yields drop": 2.1, "treasury yields drop": 2.1,
    "softer usd": 1.9, "weaker usd": 1.9, "usd bears": 1.7,
    "usd drops": 1.9, "usd weakens": 1.9, "usd slides": 1.9, "dxy drops": 1.9,
    "pangkas suku bunga": 2.0, "dolar melemah": 1.7, "usd melemah": 1.7,
    "rupiah menguat": 1.2, "inflasi melandai": 1.9, "inflasi turun": 1.9,
}
_USD_DN_D = {"dollar weakens": 1.9, "dollar slides": 1.9, "dollar drops": 1.9, "softer dollar": 1.9, "weaker dollar": 1.9}

_XAU_UP = {
    "safe haven": 2.4, "geopolitical": 2.0, "conflict": 1.8, "war": 2.0,
    "missile": 2.2, "airstrike": 2.2, "sanctions": 1.7, "red sea": 2.2,
    "strait of hormuz": 2.4, "hormuz": 2.1, "tankers ablaze": 2.2, "houthi": 1.9,
    "drones target": 1.9, "drone target": 1.9, "middle east crisis": 2.2,
    "central bank buying": 2.4, "gold reserves": 2.1, "stagflation": 2.2, "recession fears": 2.1,
    "gold surges": 2.1, "gold rallies": 2.1, "gold jumps": 2.0, "gold rises": 1.8, "gold hits record": 2.3,
    "rate cut": 2.1, "dovish": 2.1, "yields fall": 2.0, "softer usd": 1.8, "weaker usd": 1.8,
    "emas naik": 1.8, "emas melonjak": 2.0, "emas antam naik": 1.9, "emas menguat": 1.9,
    "emas rekor": 2.2, "aset aman": 2.0, "perang dagang": 1.9, "ketegangan geopolitik": 2.0,
}
_XAU_DN = {
    "ceasefire deal": 2.3, "ceasefire agreed": 2.3, "peace deal": 2.3, "de-escalation": 2.2,
    "trade truce": 2.1, "extend trade truce": 2.2, "pause offensives": 1.5,
    "hawkish": 2.2, "rate hike": 2.4, "fed hike": 2.4, "hike pricing": 2.2,
    "hike expectations": 2.1, "higher for longer": 2.2, "yields surge": 2.1,
    "usd surges": 2.0, "stronger usd": 1.8, "profit taking": 1.6,
    "gold drops": 2.0, "gold falls": 1.9, "gold slides": 2.0, "gold slips": 2.0,
    "gold slipped": 2.0, "gold futures slipped": 2.1, "gold futures fall": 2.0,
    "emas turun": 1.8, "emas melemah": 1.8, "emas anjlok": 2.1, "emas antam turun": 1.9,
}

_UB = [(k, _pat(k), w) for k, w in _USD_UP.items()] + [(k, _pat(k, _US_GUARD), w) for k, w in _USD_UP_D.items()]
_UD = [(k, _pat(k), w) for k, w in _USD_DN.items()] + [(k, _pat(k, _US_GUARD), w) for k, w in _USD_DN_D.items()]
_GB = [(k, _pat(k), w) for k, w in _XAU_UP.items()] + [(k, _pat(k, _US_GUARD), w) for k, w in (("dollar weakens", 1.9), ("softer dollar", 1.8))]
_GD = [(k, _pat(k), w) for k, w in _XAU_DN.items()] + [(k, _pat(k, _US_GUARD), w) for k, w in (("dollar surges", 2.0), ("stronger dollar", 1.8))]

_DYN_UB = [
    ("inflation_up", re.compile(r"(?<!\w)(?:core\s+)?(?:pce|cpi|ppi)(?:\s+inflation)?\s+(?:rises?|jumps?|surges?|accelerates?|beats?)(?!\w)", re.I), 2.2),
    ("claims_dn", re.compile(r"(?<!\w)(?:drop|fall|decline)\s+in\s+(?:initial\s+)?(?:unemployment|jobless)\s+claims?(?!\w)", re.I), 1.9),
    ("claims_dn", re.compile(r"(?<!\w)(?:initial\s+)?(?:unemployment|jobless)\s+claims?\s+(?:fall|falls|fell|drop|drops|dropped|decline|ease)(?!\w)", re.I), 1.9),
]
_DYN_UD = [
    ("inflation_dn", re.compile(r"(?<!\w)(?:core\s+)?(?:pce|cpi|ppi)(?:\s+inflation)?\s+(?:eases?|cools?|slows?|falls?|drops?|moderates?)(?!\w)", re.I), 2.2),
    ("inflation_dn", re.compile(r"(?<!\w)(?:tempers?|cools?|eases?|slows?)\s+(?:monthly\s+)?(?:u\.s\.\s+|us\s+)?(?:core\s+)?(?:pce|cpi|ppi|inflation)(?!\w)", re.I), 2.0),
    ("claims_up", re.compile(r"(?<!\w)(?:surge|jump|rise|spike)\s+in\s+(?:initial\s+)?(?:unemployment|jobless)\s+claims?(?!\w)", re.I), 2.1),
    ("claims_up", re.compile(r"(?<!\w)(?:initial\s+)?(?:unemployment|jobless)\s+claims?\s+(?:rise|rises|jump|jumps|surge|surges|climb|climbs)(?!\w)", re.I), 2.0),
]
_DYN_GB = [
    ("military_strike", re.compile(r"(?<!\w)(?:air|missile|drone|military|nuclear|russian|israeli|iran(?:ian)?|us|u\.s\.|houthi|ukraine|retaliatory)\s+strikes?(?!\w)", re.I), 2.0),
    ("military_strike", re.compile(r"(?<!\w)strikes?\s+(?:hit|hits|kill|kills|target|targets)(?!\w)", re.I), 2.0),
]

_SPEC_RE = re.compile(r"(?:\?\s*$|^\s*(?:will|could|can|should|is|are)\s+|\b(?:preview|what to watch|ahead of)\b)", re.I)
_JUNK_RE = re.compile(r"(?:read\s+more|related\s+articles?|also\s+read|continue\s+reading|subscribe\s+now)[\s\S]*$", re.I)
_T1_GEO = re.compile(r"(?<!\w)(?:iran|israel|gaza|lebanon|houthi|riyadh|middle\s+east|hormuz|red\s+sea|russia|ukraine|nato|china|taiwan|tariffs?|opec|oil|crude|nuclear|gold|xau|fed)(?!\w)", re.I)
_LOW_GEO = re.compile(r"(?<!\w)(?:myanmar|burma|haiti|sudan|congo|somalia|ethiopia)(?!\w)", re.I)
_ACTIVE_WAR = re.compile(r"(?<!\w)(?:kill|kills|killed|continue|continues|rejected|breaks?|collapses?|looms?|nears?|talks?)(?!\w)", re.I)

MACRO_PILLAR_LABELS = [
    ("Tenaga Kerja (NFP/Claims/ADP)", ["nfp", "non-farm", "nonfarm", "payroll", "payrolls", "unemployment", "jobless", "adp"]),
    ("Inflasi (CPI/PCE/PPI)", ["cpi", "pce", "ppi", "inflation", "disinflation"]),
    ("Pertumbuhan & Produksi (GDP/PMI/ISM)", ["gdp", "pmi", "ism", "manufacturing", "services index"]),
    ("Konsumsi (Retail Sales/Confidence)", ["retail sales", "retails sales", "consumer confidence", "consumer sentiment"]),
    ("Kebijakan Moneter (FOMC/Minutes)", ["fomc", "federal reserve", "powell", "interest rate", "rate cut", "rate hike", "fed hike"]),
    ("CME Group & FedWatch", ["cmegroup", "cme group", "fedwatch", "rate probability", "hike pricing"]),
]
_PILLARS = [(lbl, [_pat(k) for k in kws]) for lbl, kws in MACRO_PILLAR_LABELS]


def clean_text(raw: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", raw or "")).strip()


def detect_macro_pillar(text: str, allow_default: bool = True) -> str:
    blob = text or ""
    for lbl, pats in _PILLARS:
        if any(p.search(blob) for p in pats):
            return lbl
    return "Makro & Bank Sentral Global" if allow_default else ""


def _score_blob(blob: str) -> tuple[float, float, list[str]]:
    if not blob:
        return 0.0, 0.0, []
    u = g = 0.0
    tags, seen = [], set()
    for term, p, w in _UB:
        if p.search(blob):
            u += w; tags.append(term); seen.add(term)
    for term, p, w in _UD:
        if p.search(blob):
            u -= w; tags.append(term); seen.add(term)
    for term, p, w in _GB:
        if p.search(blob):
            g += w; tags.append(term); seen.add(term)
    for term, p, w in _GD:
        if p.search(blob):
            if term == "pause offensives" and _ACTIVE_WAR.search(blob):
                continue
            g -= w; tags.append(term); seen.add(term)
    for key, p, w in _DYN_UB:
        if p.search(blob) and key not in seen:
            if key == "claims_dn" and any("claims" in k or "unemployment" in k for k in seen):
                continue
            u += w; tags.append(key); seen.add(key)
    for key, p, w in _DYN_UD:
        if p.search(blob) and key not in seen:
            if key == "claims_up" and any("claims" in k or "unemployment" in k for k in seen):
                continue
            if key == "inflation_dn" and any("tempers" in k or "disinflation" in k for k in seen):
                continue
            u -= w; tags.append(key); seen.add(key)
    for key, p, w in _DYN_GB:
        if p.search(blob) and key not in seen and not (seen & {"airstrike", "missile", "drone target", "drones target"}):
            g += w; tags.append(key); seen.add(key)
    return u, g, tags


def _clamp(v: float, lo: float = -3.0, hi: float = 3.0) -> float:
    return max(lo, min(hi, v))


def score_article_sentiment(title: str, desc: str = "") -> dict:
    ct = clean_text(title)
    cd = _JUNK_RE.sub("", clean_text(desc)).strip()[:260]
    tu, tg, tm = _score_blob(ct)
    du, dg, dm = _score_blob(cd) if cd and cd.lower()[:40] != ct.lower()[:40] else (0.0, 0.0, [])
    if abs(tu) >= 1.2 and tu * du < 0:
        du = 0.0
    if abs(tg) >= 1.2 and tg * dg < 0:
        dg = 0.0
    u, g = tu + 0.35 * du, tg + 0.35 * dg
    spec = bool(_SPEC_RE.search(ct))
    if spec:
        u *= 0.40
        g *= 0.40
    if _LOW_GEO.search(ct) and not _T1_GEO.search(ct):
        g *= 0.35
    u, g = _clamp(u), _clamp(g)
    if abs(g) < 0.5 and abs(u) >= 1.4:
        g = _clamp(g + (-0.65 * u))
    u, g = round(u, 2), round(g, 2)
    ut = "GOOD FOR USD" if u >= 1.0 else ("BAD FOR USD" if u <= -1.0 else "NETRAL USD")
    gt = "GOOD FOR GOLD" if g >= 1.0 else ("BAD FOR GOLD" if g <= -1.0 else "NETRAL GOLD")
    pk = max(abs(u), abs(g))
    lvl = "HIGH" if pk >= 2.0 else ("MEDIUM" if pk >= 1.0 else "LOW")
    conf = int(min(96, max(25, round(30 + pk * 22 - (20 if spec else 0)))))
    return {
        "usd_score": u, "gold_score": g, "usd_tag": ut, "gold_tag": gt,
        "impact_level": lvl, "confidence": conf, "speculative": spec,
        "triggers": list(dict.fromkeys(tm + dm))[:5],
    }


def summarize_concise_id(item: dict, model_role: str) -> str:
    t = clean_text(item.get("title", ""))
    d = clean_text(item.get("summary") or item.get("description") or "")
    s = item.get("_sentiment") or score_article_sentiment(t, d)
    p = item.get("pillar") or detect_macro_pillar(f"{t} {d}")
    sents = [x.strip() for x in re.split(r"(?<=[.!?])\s+", d) if len(x.strip()) > 24]
    detail = next((x if len(x) <= 155 else x[:152].rsplit(" ", 1)[0] + "..." for x in sents if x.lower()[:35] != t.lower()[:35]), "")
    imp = {
        "ultra_550b": f"Sinyal {p}: {s['usd_tag']} dan berdampak {s['gold_tag'].lower()} pada sesi berjalan.",
        "lightning": f"Radar risiko global menandai {s['gold_tag']} dengan tekanan sekunder {s['usd_tag'].lower()}.",
        "super": f"Aliran yield & lintas sesi mengarah ke {s['usd_tag']} serta {s['gold_tag']}.",
    }.get(model_role, f"Sentimen pasar regional mencatat bias {s['gold_tag']} dan {s['usd_tag']}.")
    return f"{detail} {imp}" if detail else f'Fokus utama pada rilis "{t}". {imp}'


def _conv(net: float, active: int) -> int:
    if active <= 0 or abs(net) < 0.1:
        return 50
    return int(min(95, max(52, round(50 + 45 * math.tanh((abs(net) / max(1.8, active * 1.35)) * 1.15)))))


def build_realtime_consensus(all_items: list[dict], slot_label: str) -> dict:
    tu = tg = 0.0
    gb = gr = gn = ub = ur = un = hi = 0
    g_drv, u_drv = [], []
    for it in all_items:
        s = it.get("_sentiment")
        if not (isinstance(s, dict) and "usd_score" in s):
            if "usd_score" in it and "gold_score" in it:
                u0, g0 = float(it["usd_score"]), float(it["gold_score"])
                s = {"usd_score": u0, "gold_score": g0, "usd_tag": it.get("usd_impact", "NETRAL USD"), "gold_tag": it.get("gold_impact", "NETRAL GOLD")}
            else:
                s = score_article_sentiment(it.get("title", ""), "")
        u, g = float(s["usd_score"]), float(s["gold_score"])
        tu += u; tg += g
        if it.get("impact_level") == "HIGH" or max(abs(u), abs(g)) >= 2.0:
            hi += 1
        gb += g >= 1.0; gr += g <= -1.0; gn += abs(g) < 1.0
        ub += u >= 1.0; ur += u <= -1.0; un += abs(u) < 1.0
        st = clean_text(it.get("title", ""))[:88]
        if abs(g) >= 1.0 and len(g_drv) < 3:
            g_drv.append(f"{st} ({s['gold_tag']})")
        if abs(u) >= 1.0 and len(u_drv) < 3:
            u_drv.append(f"{st} ({s['usd_tag']})")

    gv, gbias = ("GOOD FOR GOLD", "BULLISH XAU/USD") if tg >= 1.8 else (("BAD FOR GOLD", "BEARISH XAU/USD") if tg <= -1.8 else ("NETRAL UNTUK GOLD", "SIDEWAYS / KONSOLIDASI XAU/USD"))
    uv, ubias = ("GOOD FOR USD", "BULLISH DXY") if tu >= 1.8 else (("BAD FOR USD", "BEARISH DXY") if tu <= -1.8 else ("NETRAL UNTUK USD", "SIDEWAYS / MENUNGGU KATALIS DXY"))
    now_wib = datetime.now(WIB).strftime("%d %b %Y \u2022 %H:%M WIB")
    return {
        "updated_at_wib": now_wib, "slot_label": slot_label,
        "total_articles": len(all_items), "high_impact_count": hi,
        "gold": {
            "symbol": "XAU/USD", "verdict": gv, "bias": gbias, "score": round(tg, 2),
            "conviction": _conv(tg, gb + gr), "bullish_count": gb, "bearish_count": gr, "neutral_count": gn,
            "explanation": f"Konsensus ({slot_label}): {gb} bullish, {gr} bearish, {gn} netral.", "drivers": g_drv,
        },
        "usd": {
            "symbol": "USD / DXY", "verdict": uv, "bias": ubias, "score": round(tu, 2),
            "conviction": _conv(tu, ub + ur), "bullish_count": ub, "bearish_count": ur, "neutral_count": un,
            "explanation": f"Konsensus ({slot_label}): {ub} bullish, {ur} bearish, {un} netral.", "drivers": u_drv,
        },
    }
