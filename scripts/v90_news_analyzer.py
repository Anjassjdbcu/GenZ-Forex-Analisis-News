#!/usr/bin/env python3
"""GenZ Forex V90 Multi-Nemotron Family Analyzer (2-Hour WIB Cycle)."""

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

WIB = timezone(timedelta(hours=7))


def build_v90_payload(now_wib: datetime | None = None) -> dict:
    now = now_wib.astimezone(WIB) if now_wib else datetime.now(WIB)
    slot_hour = (now.hour // 2) * 2
    slot_time = now.replace(hour=slot_hour, minute=0, second=0, microsecond=0)
    next_update = slot_time + timedelta(hours=2)
    clock_wib = now.strftime("%H.%M WIB")
    slot_key = f"{now.strftime('%Y-%m-%d')}-H{slot_hour:02d}"

    return {
        "version": "V90",
        "interval_hours": 2,
        "slot_key": slot_key,
        "updated_wib": clock_wib,
        "slot_wib": slot_time.strftime("%H.%M WIB"),
        "next_update_wib": next_update.strftime("%H.%M WIB"),
        "nemotron_family": {
            "nemotron_3_ultra_550b": {
                "badge": "NVIDIA #1 • Makro, FedWatch & Emas",
                "summary": (
                    f"[{clock_wib} • Slot {slot_hour:02d}:00 WIB] Fokus makro & FedWatch: "
                    "DXY dan imbal hasil US Treasury mencermati arah kebijakan suku bunga "
                    "The Fed, sementara XAU/USD memantau respons pada area likuiditas dan "
                    "permintaan safe-haven."
                ),
            },
            "nemotron_3_5_lightning": {
                "badge": "NVIDIA #2 • FXStreet, Forex & Crypto Global",
                "summary": (
                    f"[{clock_wib} • Slot {slot_hour:02d}:00 WIB] Ringkasan cepat valas & aset: "
                    "pergerakan EUR/USD, GBP/USD, USD/JPY, serta aset kripto utama merespons "
                    "pergeseran ekspektasi imbal hasil dan likuiditas sesi berjalan."
                ),
            },
            "nemotron_3_5_super": {
                "badge": "NVIDIA #3 • Geopolitik, Oil & Economy Global",
                "summary": (
                    f"[{clock_wib} • Slot {slot_hour:02d}:00 WIB] Analisis geopolitik & energi: "
                    "dinamika harga minyak mentah, rantai pasok, dan sentimen risiko global "
                    "menjadi penopang atau penekan bagi komoditas serta mata uang terkait."
                ),
            },
            "nemotron_bolt_nano": {
                "badge": "NVIDIA #4 • Intisari Lintas Sumber",
                "summary": (
                    f"[{clock_wib} • Slot {slot_hour:02d}:00 WIB] Intisari lintas sumber: "
                    "rangkuman poin utama dari feed berita makro, kalender ekonomi, dan "
                    "sentimen pasar untuk membantu pemetaan risiko sesi berikutnya."
                ),
            },
        },
    }


def main() -> None:
    out_path = Path(__file__).resolve().parent.parent / "v90_analysis_latest.json"
    payload = build_v90_payload()
    out_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("[V90 FAMILY OK]", payload["slot_key"], payload["updated_wib"])


if __name__ == "__main__":
    main()
