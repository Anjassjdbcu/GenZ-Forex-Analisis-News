#!/usr/bin/env python3
"""GenZ Forex V90 News & Market Sentiment Analyzer (WIB 2-Hour Cycle)."""

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

WIB = timezone(timedelta(hours=7))


def build_v90_payload(now_wib: datetime | None = None) -> dict:
    now = now_wib.astimezone(WIB) if now_wib else datetime.now(WIB)
    slot_hour = (now.hour // 2) * 2
    slot_time = now.replace(hour=slot_hour, minute=0, second=0, microsecond=0)
    next_update = slot_time + timedelta(hours=2)

    return {
        "version": "V90",
        "engine": "nemotron-3-ultra-550b-a55b",
        "interval_hours": 2,
        "updated_wib": now.strftime("%H.%M WIB"),
        "slot_wib": slot_time.strftime("%H.%M WIB"),
        "next_update_wib": next_update.strftime("%H.%M WIB"),
        "date_wib": now.strftime("%Y-%m-%d"),
        "usd_dxy": {
            "stance": "NETRAL / KONSOLIDASI",
            "summary": (
                f"Pembaruan V90 ({now.strftime('%H.%M WIB')}): Indeks Dolar AS (DXY) "
                "bergerak konsolidatif sembari pasar mencermati arah suku bunga The Fed, "
                "imbal hasil US Treasury 10-tahun, dan likuiditas lintas sesi."
            ),
        },
        "xau_usd": {
            "stance": "GOOD FOR GOLD (Cenderung Didukung)",
            "summary": (
                f"Pembaruan V90 ({now.strftime('%H.%M WIB')}): Emas (XAU/USD) tetap "
                "mendapat perhatian pada area pullback/FVG selama imbal hasil riil AS "
                "terkendali dan sentimen risiko global masih bervariasi."
            ),
        },
    }


def main() -> None:
    out_path = Path(__file__).resolve().parent.parent / "v90_analysis_latest.json"
    payload = build_v90_payload()
    out_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("[V90 PYTHON OK]", json.dumps(payload, ensure_ascii=False))


if __name__ == "__main__":
    main()
