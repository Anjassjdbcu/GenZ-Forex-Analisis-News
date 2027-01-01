#!/usr/bin/env python3
"""GenZ Forex — Parallel Pipeline (News Slide 1-5 + Chart Context)
Menghasilkan data/parallel-context.json secara paralel & deterministik (0 token AI).
"""
import json
import os
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT, "data", "parallel-context.json")

BULL_WORDS = ("bull", "naik", "rally", "dovish", "cut", "turun suku bunga", "buy", "strong", "gain", "rebound", "melemahnya usd", "gold up")
BEAR_WORDS = ("bear", "turun", "drop", "hawkish", "hike", "naik suku bunga", "sell", "weak", "loss", "crash", "menguatnya usd", "gold down")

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
        "data/news.json",
        "data/news-slides.json",
        "data/news_cache.json",
        "news.json",
    ]
    slides = []
    for rel in candidates:
        fp = os.path.join(ROOT, rel)
        if not os.path.exists(fp):
            continue
        try:
            with open(fp, encoding="utf-8") as f:
                raw = json.load(f)
            arr = raw if isinstance(raw, list) else raw.get("slides") or raw.get("items") or raw.get("articles") or []
            for idx, item in enumerate(arr[:5], 1):
                if isinstance(item, dict):
                    title = str(item.get("title") or item.get("headline") or item.get("summary") or "").strip()
                    impact = str(item.get("impact") or item.get("bias") or item.get("sentiment") or "").strip()
                    if title:
                        slides.append({
                            "slide": idx,
                            "title": title[:180],
                            "impact": impact[:40],
                        })
            if slides:
                break
        except Exception:
            continue

    combined = " ".join(x["title"] + " " + x["impact"] for x in slides)
    bias, strength = score_bias(combined)
    return {
        "count": len(slides),
        "bias": bias,
        "strength": strength,
        "slides": slides,
    }

def load_chart_snapshot():
    candidates = [
        "data/chart-m15.json",
        "data/signals.json",
        "data/market-summary.json",
    ]
    info = {"bias": "NEUTRAL", "pairs": {}}
    for rel in candidates:
        fp = os.path.join(ROOT, rel)
        if not os.path.exists(fp):
            continue
        try:
            with open(fp, encoding="utf-8") as f:
                raw = json.load(f)
            if isinstance(raw, dict):
                info["pairs"] = raw
                b, _ = score_bias(json.dumps(raw)[:1500])
                info["bias"] = b
                break
        except Exception:
            continue
    return info

def main():
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with ThreadPoolExecutor(max_workers=2) as pool:
        f_news = pool.submit(load_news_slides)
        f_chart = pool.submit(load_chart_snapshot)
        news = f_news.result()
        chart = f_chart.result()

    aligned = news["bias"] != "NEUTRAL" and chart["bias"] != "NEUTRAL" and news["bias"] == chart["bias"]
    out = {
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "pipeline": "rust+python-parallel-v1",
        "news": news,
        "chart": chart,
        "aligned": aligned,
        "recommended_bias": news["bias"] if aligned else (news["bias"] if news["bias"] != "NEUTRAL" else chart["bias"]),
    }
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print(f"OK parallel-context.json | slides={news['count']} | news={news['bias']} | chart={chart['bias']} | aligned={aligned}")

if __name__ == "__main__":
    main()
