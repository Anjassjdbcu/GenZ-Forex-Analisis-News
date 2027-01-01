#!/usr/bin/env python3
"""GenZ Forex — Parallel Pipeline v2 (News Slide 1-5 + Latest News + cTrader Status)
Menghasilkan data/parallel-context.json secara paralel & deterministik (0 token AI).
"""
import json
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT, "data", "parallel-context.json")

BULL_WORDS = (
    "bull", "naik", "rally", "rise", "dovish", "cut", "pauses", "pause",
    "turun suku bunga", "buy", "strong", "gain", "rebound", "melemahnya usd",
    "gold up", "cooling", "cools", "soar", "surge", "record high", "breakout",
)
BEAR_WORDS = (
    "bear", "turun", "drop", "fall", "hawkish", "hike", "rate hike", "drag",
    "naik suku bunga", "sell", "weak", "loss", "crash", "menguatnya usd",
    "gold down", "plunge", "fears", "inflation risks", "higher yield",
)

def score_bias(text):
    low = (text or "").lower()
    b = sum(1 for w in BULL_WORDS if w in low)
    s = sum(1 for w in BEAR_WORDS if w in low)
    if b > s:
        return "BULLISH", b - s
    if s > b:
        return "BEARISH", s - b
    return "NEUTRAL", 0

def load_news_slides():
    candidates = [
        "data/latest_news.json",
        "data/news.json",
        "data/news-slides.json",
        "data/news_cache.json",
    ]
    slides = []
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
            for item in arr[:5]:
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
                slides.append({
                    "slide": len(slides) + 1,
                    "title": title[:180],
                    "impact": impact[:50],
                    "source": rel,
                })
                added += 1
                if len(slides) >= 5:
                    break
            if added > 0:
                used_sources.append(rel)
            if len(slides) >= 5:
                break
        except Exception:
            continue

    # Beri bobot lebih tinggi pada slide terbaru (slide 1=3x, slide 2=2x, sisanya=1x)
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

    return {
        "count": len(slides),
        "sources": used_sources,
        "bias": bias,
        "strength": strength,
        "bull_score": bull_score,
        "bear_score": bear_score,
        "slides": slides,
    }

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
        news = f_news.result()
        ctrader = f_ct.result()

    out = {
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "pipeline": "rust+python-parallel-v2",
        "news": news,
        "ctrader_status": ctrader,
        "recommended_bias": news["bias"],
    }
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print(
        f"OK parallel-context.json | slides={news['count']} | sources={news['sources']} "
        f"| bias={news['bias']} (bull={news['bull_score']}, bear={news['bear_score']})"
    )

if __name__ == "__main__":
    main()
