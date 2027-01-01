#!/usr/bin/env python3
"""GenZ Forex — Parallel Pipeline v3 (News Slide 1-5 + Per-Pair Bias + cTrader Status)
Menghasilkan data/parallel-context.json dengan bias berita terpisah per pair (0 token AI).
"""
import json
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT, "data", "parallel-context.json")

BULL_WORDS = (
    "bull", "naik", "rally", "rise", "dovish", "rate cut", "cut", "pauses", "pause",
    "turun suku bunga", "buy", "strong rebound", "gain", "rebound", "melemahnya usd",
    "weaker dollar", "gold up", "cooling", "cools", "soar", "surge", "record high",
    "breakout", "inflow", "adoption", "etf approval",
)
BEAR_WORDS = (
    "bear", "turun", "drop", "fall", "hawkish", "rate hike", "hike", "drag",
    "naik suku bunga", "sell", "weak", "loss", "crash", "menguatnya usd",
    "stronger dollar", "gold down", "plunge", "fears", "inflation risks",
    "higher yield", "yield tops", "outflow", "crackdown", "ban",
)

PAIR_KEYWORDS = {
    "XAU/USD": ("gold", "emas", "xau", "silver", "bullion", "safe haven", "fed", "fomc", "cpi", "pce", "nfp", "inflation", "yield", "dollar"),
    "EUR/USD": ("eur", "euro", "ecb", "lagarde", "eurozone", "dxy", "dollar", "usd", "fed", "fomc", "cpi", "nfp", "rate"),
    "BTC/USD": ("btc", "bitcoin", "crypto", "kripto", "etf", "sec", "binance", "coinbase", "blockchain", "altcoin", "halving", "digital asset"),
}


def score_bias(text):
    low = (text or "").lower()
    b = sum(1 for w in BULL_WORDS if w in low)
    s = sum(1 for w in BEAR_WORDS if w in low)
    if b > s:
        return "BULLISH", b - s
    if s > b:
        return "BEARISH", s - b
    return "NEUTRAL", 0


def compute_pair_bias(all_items):
    result = {}
    for pair, keywords in PAIR_KEYWORDS.items():
        matched = []
        for item in all_items:
            txt = (item["title"] + " " + item["impact"]).lower()
            if any(k in txt for k in keywords):
                matched.append(item)
        if not matched:
            result[pair] = {"bias": "NEUTRAL", "strength": 0, "matched_slides": 0, "bull_score": 0, "bear_score": 0}
            continue
        bull_score = 0
        bear_score = 0
        for idx, x in enumerate(matched[:5], 1):
            w = 3 if idx == 1 else (2 if idx == 2 else 1)
            lbl, st = score_bias(x["title"] + " " + x["impact"])
            if lbl == "BULLISH":
                bull_score += w * max(1, st)
            elif lbl == "BEARISH":
                bear_score += w * max(1, st)
        if bull_score > bear_score:
            bias, strength = "BULLISH", bull_score - bear_score
        elif bear_score > bull_score:
            bias, strength = "BEARISH", bear_score - bull_score
        else:
            bias, strength = "NEUTRAL", 0
        result[pair] = {
            "bias": bias,
            "strength": strength,
            "matched_slides": len(matched),
            "bull_score": bull_score,
            "bear_score": bear_score,
        }
    return result


def load_news_slides():
    candidates = [
        "data/latest_news.json",
        "data/news.json",
        "data/news-slides.json",
        "data/news_cache.json",
    ]
    all_items = []
    seen = set()
    used_sources = []

    for rel in candidates:
        fp = os.path.join(ROOT, rel)
        if not os.path.exists(fp):
            continue
        try:
            with open(fp, encoding="utf-8") as f:
                raw = json.load(f)
            arr = raw if isinstance(raw, list) else raw.get("slides") or raw.get("items") or raw.get("articles") or []
            added = 0
            for item in arr[:12]:
                if not isinstance(item, dict):
                    continue
                title = str(item.get("title") or item.get("headline") or item.get("summary") or "").strip()
                impact = str(item.get("impact") or item.get("bias") or item.get("sentiment") or "").strip()
                if not title:
                    continue
                key = title.lower()[:60]
                if key in seen:
                    continue
                seen.add(key)
                all_items.append({
                    "slide": len(all_items) + 1,
                    "title": title[:180],
                    "impact": impact[:50],
                    "source": rel,
                })
                added += 1
            if added > 0:
                used_sources.append(rel)
        except Exception:
            continue

    slides = all_items[:5]
    bull_score = 0
    bear_score = 0
    for x in slides:
        w = 3 if x["slide"] == 1 else (2 if x["slide"] == 2 else 1)
        b_lbl, b_str = score_bias(x["title"] + " " + x["impact"])
        if b_lbl == "BULLISH":
            bull_score += w * max(1, b_str)
        elif b_lbl == "BEARISH":
            bear_score += w * max(1, b_str)

    if bull_score > bear_score:
        bias, strength = "BULLISH", bull_score - bear_score
    elif bear_score > bull_score:
        bias, strength = "BEARISH", bear_score - bull_score
    else:
        bias, strength = "NEUTRAL", 0

    pair_bias = compute_pair_bias(all_items)
    news = {
        "count": len(slides),
        "sources": used_sources,
        "bias": bias,
        "strength": strength,
        "bull_score": bull_score,
        "bear_score": bear_score,
        "slides": slides,
    }
    return news, pair_bias


def load_ctrader_status():
    fp = os.path.join(ROOT, "data", "ctrader_status.json")
    if not os.path.exists(fp):
        return {"available": False, "raw": {}}
    try:
        with open(fp, encoding="utf-8") as f:
            raw = json.load(f)
        return {"available": True, "raw": raw if isinstance(raw, dict) else {"status": str(raw)}}
    except Exception:
        return {"available": False, "raw": {}}


def main():
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with ThreadPoolExecutor(max_workers=2) as pool:
        f_news = pool.submit(load_news_slides)
        f_ct = pool.submit(load_ctrader_status)
        news, pair_bias = f_news.result()
        ctrader = f_ct.result()

    out = {
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "pipeline": "rust+python-parallel-v3",
        "news": news,
        "pair_bias": pair_bias,
        "ctrader_status": ctrader,
        "recommended_bias": news["bias"],
    }
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print(
        f"OK parallel-context.json v3 | slides={news['count']} | "
        f"XAU={pair_bias['XAU/USD']['bias']} | EUR={pair_bias['EUR/USD']['bias']} | "
        f"BTC={pair_bias['BTC/USD']['bias']}"
    )


if __name__ == "__main__":
    main()
