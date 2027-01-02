"""
Adapter tipis untuk paket PyPI `forex-factory-calendar` (ff_calendar_toolkit)
Repo: https://github.com/fizahkhalid/forex_factory_calendar_news_scraper
"""
from datetime import datetime, timezone
import os
import re
import shutil

FF_IMPACT_MAP = {
    "red": "High",
    "high": "High",
    "orange": "Medium",
    "medium": "Medium",
    "yellow": "Low",
    "low": "Low",
    "gray": "Holiday",
    "grey": "Holiday",
    "holiday": "Holiday",
}

DEFAULT_CURRENCIES = ["USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "NZD", "CNY"]
DEFAULT_IMPACTS = ["red", "orange", "yellow", "gray"]


def has_chrome_binary() -> bool:
    for name in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser"):
        if shutil.which(name):
            return True
    for env_key in ("CHROME_BIN", "GOOGLE_CHROME_BIN"):
        p = os.environ.get(env_key, "").strip()
        if p and os.path.exists(p):
            return True
    return False


def _parse_ff_event_iso_utc(date_str: str, time_str: str):
    d_raw = str(date_str or "").strip()
    t_raw = str(time_str or "").strip()

    m_date = re.fullmatch(r"(\d{1,2})/(\d{1,2})/(\d{4})", d_raw)
    if not m_date:
        return None
    day, month, year = int(m_date.group(1)), int(m_date.group(2)), int(m_date.group(3))

    hour, minute = 0, 0
    m_24 = re.fullmatch(r"(\d{1,2}):(\d{2})", t_raw)
    m_12 = re.fullmatch(r"(\d{1,2}):(\d{2})\s*(am|pm)", t_raw, flags=re.I)
    if m_24:
        hour, minute = int(m_24.group(1)), int(m_24.group(2))
    elif m_12:
        hour = int(m_12.group(1)) % 12
        minute = int(m_12.group(2))
        if m_12.group(3).lower() == "pm":
            hour += 12

    if not (0 <= hour <= 23 and 0 <= minute <= 59):
        return None
    try:
        dt_utc = datetime(year, month, day, hour, minute, tzinfo=timezone.utc)
    except ValueError:
        return None
    return dt_utc.strftime("%Y-%m-%dT%H:%M:%SZ")


def convert_ff_events_to_pipeline_raw(ff_events: list) -> list:
    out = []
    for ev in ff_events or []:
        if not isinstance(ev, dict):
            continue
        title = str(ev.get("event") or "").strip()
        if not title:
            continue
        iso_utc = _parse_ff_event_iso_utc(ev.get("date", ""), ev.get("time", ""))
        if not iso_utc:
            continue

        raw_impact = str(ev.get("impact") or "").strip().lower()
        impact = FF_IMPACT_MAP.get(raw_impact, "Low")

        def _clean_val(val):
            return "" if val is None else str(val).strip()

        out.append({
            "title": title,
            "country": str(ev.get("currency") or "").strip().upper(),
            "impact": impact,
            "date": iso_utc,
            "actual": _clean_val(ev.get("actual")),
            "forecast": _clean_val(ev.get("forecast")),
            "previous": _clean_val(ev.get("previous")),
            "detail": str(ev.get("detail") or "").strip(),
            "timeLabel": str(ev.get("time") or "").strip(),
        })
    return out


def fetch_ff_calendar_events(target_iso: str, mode: str = "auto"):
    """
    Memakai timezone='UTC' agar aman di Termux tanpa ketergantungan paket tzdata sistem.
    - mode='week'  : ekspor mingguan (~1 detik, tanpa Chrome, tanpa actual)
    - mode='month' : halaman bulan YYYY-MM (butuh Chrome, memuat actual)
    - mode='auto'  : coba 'month' bila Chrome tersedia, fallback ke 'week'
    """
    try:
        from ff_calendar_toolkit import get_events
    except ImportError as e:
        raise RuntimeError(
            "Paket forex-factory-calendar belum terpasang. Jalankan: pip install forex-factory-calendar"
        ) from e

    mode_norm = (mode or "auto").strip().lower()
    target_ym = str(target_iso or "")[:7]
    currencies_env = os.environ.get("FF_CAL_CURRENCIES", "").strip()
    currencies = [c.strip().upper() for c in currencies_env.split(",") if c.strip()] or DEFAULT_CURRENCIES

    attempts = []
    if mode_norm == "month":
        attempts = [("month", target_ym)]
    elif mode_norm == "week":
        attempts = [("week", None)]
    else:
        if has_chrome_binary() and re.fullmatch(r"\d{4}-\d{2}", target_ym):
            attempts.append(("month", target_ym))
        attempts.append(("week", None))

    last_err = None
    for kind, arg in attempts:
        try:
            if kind == "month":
                print(f"[FF-SCRAPER] Mengambil bulan {arg} via headless Chrome (termasuk actual)...")
                ev = get_events(
                    arg,
                    currencies=currencies,
                    impacts=DEFAULT_IMPACTS,
                    timezone="UTC",
                )
            else:
                print("[FF-SCRAPER] Mengambil ekspor mingguan (cepat, tanpa Chrome, tanpa actual)...")
                ev = get_events(
                    currencies=currencies,
                    impacts=DEFAULT_IMPACTS,
                    timezone="UTC",
                )
            raw_list = convert_ff_events_to_pipeline_raw(ev)
            if raw_list:
                return raw_list, kind, f"ff_toolkit_{kind}_ok"
            print(f"[FF-SCRAPER] Mode {kind} mengembalikan 0 event yang bisa dibaca.")
        except Exception as e:
            last_err = e
            print(f"[FF-SCRAPER] Mode {kind} gagal ({type(e).__name__}: {e}).")

    if last_err:
        return [], "none", f"ff_toolkit_error:{type(last_err).__name__}"
    return [], "none", "ff_toolkit_empty"
