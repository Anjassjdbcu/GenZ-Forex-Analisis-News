#!/usr/bin/env python3
"""
GenZ Forex — RapidAPI Economic Calendar Pipeline (1-Day Quota Saver)
- Mengambil API Key RapidAPI dari Database Supabase
- Request 1 hari trading saja (otomatis mulai Senin jika hari ini Sabtu/Minggu)
- Menyimpan Hari, Tanggal, Jam WIB, Actual, Forecast, Previous ke data/latest_calendar.json
"""

import os
import re
import sys
import glob
import hashlib
import json
import subprocess
from pathlib import Path
import urllib.request
import urllib.parse
import urllib.error
from datetime import datetime, timezone, timedelta

ROOT = Path(__file__).resolve().parent.parent
RUST_CAL_CLI = ROOT / "rust" / "target" / "release" / "gfxc-calendar-cli"

WIB = timezone(timedelta(hours=7))
HARI_ID = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
BULAN_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]

COUNTRY_TO_CURR = {
    "UNITED STATES": "USD", "US": "USD", "USA": "USD",
    "EURO AREA": "EUR", "EUROZONE": "EUR", "EUROPEAN UNION": "EUR", "EU": "EUR",
    "GERMANY": "EUR", "DE": "EUR", "FRANCE": "EUR", "FR": "EUR", "ITALY": "EUR", "SPAIN": "EUR",
    "UNITED KINGDOM": "GBP", "UK": "GBP", "GB": "GBP", "GREAT BRITAIN": "GBP",
    "JAPAN": "JPY", "JP": "JPY",
    "AUSTRALIA": "AUD", "AU": "AUD",
    "CANADA": "CAD", "CA": "CAD",
    "SWITZERLAND": "CHF", "CH": "CHF",
    "NEW ZEALAND": "NZD", "NZ": "NZD",
    "CHINA": "CNY", "CN": "CNY",
    "INDONESIA": "IDR", "ID": "IDR",
}

USER_AGENT = (
    "Mozilla/5.0 (Linux; Android 14; GenZForexCalendar/4.0) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
)


def load_local_env(path=".env"):
    if not os.path.exists(path):
        return
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            val = v.strip().strip('"').strip("'")
            if val and "TEMPEL_" not in val:
                os.environ.setdefault(k.strip(), val)


def auto_detect_supabase_url():
    for pattern in ("*.js", "js/*.js", "backend/*.py"):
        for filepath in glob.glob(pattern):
            try:
                with open(filepath, "r", encoding="utf-8", errors="ignore") as fh:
                    content = fh.read()
                m = re.search(r"https://[a-z0-9]{15,30}\.supabase\.co", content)
                if m:
                    return m.group(0)
            except Exception:
                continue
    return ""


def get_target_trading_day(now_wib: datetime):
    """
    Jika hari ini Sabtu (5) atau Minggu (6), otomatis targetkan hari Senin.
    Jika Senin-Jumat (0-4), targetkan hari ini (1 hari saja).
    """
    wd = now_wib.weekday()
    if wd == 5:  # Sabtu -> Senin (+2 hari)
        target_dt = now_wib + timedelta(days=2)
        is_weekend_preview = True
    elif wd == 6:  # Minggu -> Senin (+1 hari)
        target_dt = now_wib + timedelta(days=1)
        is_weekend_preview = True
    else:
        target_dt = now_wib
        is_weekend_preview = False

    iso_date = target_dt.strftime("%Y-%m-%d")
    hari_nama = HARI_ID[target_dt.weekday()]
    tanggal_lengkap = f"{target_dt.day} {BULAN_ID[target_dt.month - 1]} {target_dt.year}"
    label_hari_tanggal = f"{hari_nama}, {tanggal_lengkap}"

    return {
        "isoDate": iso_date,
        "dayName": hari_nama,
        "dateFull": tanggal_lengkap,
        "dayKey": label_hari_tanggal,
        "isWeekendPreview": is_weekend_preview,
    }


def query_supabase_table(sb_url: str, sb_key: str, table_name: str) -> list:
    headers = {
        "apikey": sb_key,
        "Accept": "application/json",
    }
    if sb_key.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {sb_key}"
    sb_full_url = f"{sb_url}/rest/v1/{table_name}?select=*"
    sb_parsed = urllib.parse.urlparse(sb_full_url)
    if sb_parsed.scheme.lower() not in ("http", "https") or not sb_parsed.netloc:
        raise ValueError(f"Skema URL Supabase tidak diizinkan: {sb_parsed.scheme!r}")
    req = urllib.request.Request(sb_full_url, headers=headers)
    with urllib.request.urlopen(req, timeout=12) as resp:
        max_bytes = 5 * 1024 * 1024
        raw_bytes = resp.read(max_bytes + 1)
        if len(raw_bytes) > max_bytes:
            raise ValueError("Respons Supabase melebihi batas 5 MB")
        data = json.loads(raw_bytes.decode("utf-8", errors="ignore"))
        return data if isinstance(data, list) else []


def load_rapidapi_from_supabase(target_iso_date: str):
    sb_url = (os.environ.get("SUPABASE_URL", "").strip() or auto_detect_supabase_url()).rstrip("/")
    sb_key = (
        os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
        or os.environ.get("SUPABASE_ANON_KEY", "").strip()
    )

    api_key = os.environ.get("RAPIDAPI_KEY", "").strip()
    api_host = os.environ.get("RAPIDAPI_CALENDAR_HOST", "").strip()
    base_url = os.environ.get("RAPIDAPI_CALENDAR_URL", "").strip()

    if sb_url and sb_key:
        for table in ("api_keys", "ai_keys"):
            try:
                rows = query_supabase_table(sb_url, sb_key, table)
                for row in rows:
                    if not isinstance(row, dict):
                        continue
                    row_blob = json.dumps(row).lower()
                    if "rapidapi" not in row_blob:
                        continue

                    if row.get("api_key"):
                        api_key = str(row["api_key"]).strip()
                    if row.get("api_host"):
                        api_host = str(row["api_host"]).strip()
                    if row.get("endpoint_url"):
                        base_url = str(row["endpoint_url"]).strip()

                    if not api_key or not api_host:
                        for v in row.values():
                            s = str(v or "").strip()
                            if not s:
                                continue
                            if ".p.rapidapi.com" in s:
                                if s.startswith("http"):
                                    base_url = base_url or s
                                    api_host = api_host or urllib.parse.urlparse(s).netloc
                                else:
                                    api_host = api_host or s
                            elif (
                                len(s) >= 35
                                and " " not in s
                                and not s.startswith(("http", "eyJ", "nvapi-"))
                                and "rapidapi" not in s.lower()
                            ):
                                api_key = api_key or s
                if api_key:
                    break
            except Exception as e:
                print(f"[INFO] Lewati tabel {table}: {e}")

    if base_url and not api_host:
        api_host = urllib.parse.urlparse(base_url).netloc
    if api_host and not base_url:
        base_url = f"https://{api_host}/v2/calendars/economic"

    # Kunci query hanya untuk 1 HARI saja (from = target_iso_date, to = target_iso_date)
    clean_base = base_url.split("?")[0] if base_url else ""
    api_url = ""
    if clean_base:
        params = urllib.parse.urlencode({
            "from": target_iso_date,
            "to": target_iso_date,
            "language": "en",
        })
        api_url = f"{clean_base}?{params}"

    return api_key, api_host, api_url, clean_base


def normalize_currency(raw_val: str) -> str:
    clean = str(raw_val or "").strip().upper()
    if clean in COUNTRY_TO_CURR:
        return COUNTRY_TO_CURR[clean]
    if re.match(r"^[A-Z]{3}$", clean):
        return clean
    return "USD"


def normalize_impact(raw_val) -> str:
    s = str(raw_val or "").strip().lower()
    if s in ("3", "high", "high volatility expected", "red", "critical") or "high" in s:
        return "High"
    if s in ("2", "medium", "moderate", "moderate volatility expected", "orange", "yellow") or "med" in s or "mod" in s:
        return "Medium"
    return "Low"


def parse_to_wib(raw_date):
    if raw_date is None or raw_date == "":
        return None
    try:
        if isinstance(raw_date, (int, float)) or re.match(r"^\d{10,13}$", str(raw_date).strip()):
            ts = float(raw_date)
            if ts > 1e12:
                ts /= 1000.0
            return datetime.fromtimestamp(ts, tz=timezone.utc).astimezone(WIB)

        iso_str = str(raw_date).strip().replace("Z", "+00:00")
        if " " in iso_str and "T" not in iso_str:
            iso_str = iso_str.replace(" ", "T", 1)
        dt = datetime.fromisoformat(iso_str)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(WIB)
    except Exception:
        return None


def extract_event_list(payload):
    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict):
        for key in ("events", "data", "result", "results", "calendar", "items"):
            val = payload.get(key)
            if isinstance(val, list):
                return val
            if isinstance(val, dict):
                for sub in ("events", "items", "list", "calendar", "data"):
                    if isinstance(val.get(sub), list):
                        return val[sub]
    return []


def _parse_clock_str(s: str):
    s = s.strip()
    m12 = re.match(r"^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP]M)$", s, re.I)
    if m12:
        hh, mm, ss = int(m12.group(1)), int(m12.group(2)), int(m12.group(3) or 0)
        ap = m12.group(4).upper()
        if ap == "PM" and hh != 12:
            hh += 12
        elif ap == "AM" and hh == 12:
            hh = 0
        if 0 <= hh <= 23 and 0 <= mm <= 59 and 0 <= ss <= 59:
            return hh, mm, ss
    m24 = re.match(r"^(\d{1,2}):(\d{2})(?::(\d{2}))?$", s)
    if m24:
        hh, mm, ss = int(m24.group(1)), int(m24.group(2)), int(m24.group(3) or 0)
        if 0 <= hh <= 23 and 0 <= mm <= 59 and 0 <= ss <= 59:
            return hh, mm, ss
    return None


def _get_time_field(item: dict) -> str:
    for k in ("time", "time_utc", "timeUtc", "event_time", "eventTime", "hour"):
        v = item.get(k)
        if isinstance(v, str) and v.strip():
            return v.strip()
    return ""


def _special_time_label(t_str: str):
    low = t_str.strip().lower()
    if not low:
        return None
    if "tent" in low:
        return "Tentatif"
    if "all day" in low or low == "day":
        return "All Day"
    return None


def resolve_event_dt_wib(item: dict, target_info: dict):
    t_str = _get_time_field(item)
    special = _special_time_label(t_str)

    # 1) Prioritaskan datetime / timestamp lengkap (bukan tanggal saja)
    for k in (
        "datetime", "dateTime", "date_utc", "dateUtc", "datetime_utc",
        "timestamp", "time_utc", "timeUtc", "unix", "epoch", "ts",
        "start_date", "startDate", "release_date", "releaseDate",
        "release_time", "releaseTime", "released_at", "releasedAt",
        "date", "time",
    ):
        val = item.get(k)
        if val is None or val == "" or isinstance(val, bool):
            continue
        if isinstance(val, str):
            sv = val.strip()
            if re.match(r"^\d{4}-\d{2}-\d{2}$", sv) or _parse_clock_str(sv) or _special_time_label(sv):
                continue
        dt = parse_to_wib(val)
        if dt is not None:
            dt_utc = dt.astimezone(timezone.utc)
            if k == "date" and dt_utc.hour == 0 and dt_utc.minute == 0 and t_str:
                continue
            return dt, None

    # 2) Gabungkan tanggal + jam bila API v2 memisahkan keduanya
    date_raw = item.get("date") or item.get("day") or target_info.get("isoDate")
    m_d = re.match(r"^(\d{4}-\d{2}-\d{2})", str(date_raw or "").strip())
    if m_d:
        y, mo, da = map(int, m_d.group(1).split("-"))
        clk = _parse_clock_str(t_str) if t_str else None
        if clk:
            hh, mm, ss = clk
            return datetime(y, mo, da, hh, mm, ss, tzinfo=timezone.utc).astimezone(WIB), None
        dt_base = datetime(y, mo, da, 0, 0, 0, tzinfo=timezone.utc).astimezone(WIB)
        return dt_base, (special or "Tentatif")

    # 3) Fallback terakhir
    for k in ("date", "datetime", "time", "timestamp"):
        val = item.get(k)
        if isinstance(val, bool):
            continue
        dt = parse_to_wib(val)
        if dt is not None:
            return dt, special
    return None, special


def pick_first_present(item: dict, keys):
    for k in keys:
        if k not in item:
            continue
        v = item.get(k)
        if v is None or isinstance(v, bool):
            continue
        if isinstance(v, str) and v.strip().lower() in ("", "null", "none"):
            continue
        return v
    return None


def _stable_cal_id(fp: str, sort_ts: int) -> str:
    digest = hashlib.sha256(f"{fp}|{sort_ts}".encode("utf-8")).hexdigest()[:16]
    return f"cal-{digest}"


def build_raw_calendar_candidates(raw_list: list, target_info: dict) -> list:
    candidates = []
    for item in raw_list:
        if not isinstance(item, dict):
            continue
        title = str(
            pick_first_present(item, ("event", "title", "name", "indicator", "description")) or ""
        ).strip()
        if not title:
            continue
        raw_imp = pick_first_present(item, ("importance", "impact", "volatility", "level"))
        raw_imp_str = "" if raw_imp is None else str(raw_imp).strip()
        raw_curr = pick_first_present(
            item, ("currency", "currency_code", "country", "country_code", "code")
        )
        currency_raw = "USD" if raw_curr is None else str(raw_curr).strip()
        dt_wib, forced_time_label = resolve_event_dt_wib(item, target_info)
        if dt_wib:
            event_iso = dt_wib.strftime("%Y-%m-%d")
            day_name = HARI_ID[dt_wib.weekday()]
            date_full = f"{dt_wib.day} {BULAN_ID[dt_wib.month - 1]} {dt_wib.year}"
            day_key = f"{day_name}, {date_full}"
            time_wib = forced_time_label or f"{dt_wib.strftime('%H:%M')} WIB"
            sort_ts = int(dt_wib.timestamp() * 1000)
        else:
            event_iso = ""
            day_name = target_info["dayName"]
            date_full = target_info["dateFull"]
            day_key = target_info["dayKey"]
            time_wib = forced_time_label or "Tentatif"
            sort_ts = 0
        candidates.append({
            "sort_ts": sort_ts,
            "event_iso_date": event_iso,
            "day_name": day_name,
            "date_full": date_full,
            "day_key": day_key,
            "time_wib": time_wib,
            "currency": currency_raw,
            "impact": raw_imp_str,
            "title": title,
            "actual": pick_first_present(item, ("actual", "actual_value", "actualValue")),
            "forecast": pick_first_present(item, ("forecast", "consensus", "estimate", "forecast_value")),
            "previous": pick_first_present(item, ("previous", "prev", "previous_value")),
            "has_unit": item.get("unit") is not None,
        })
    return candidates


def run_rust_calendar_engine(candidates: list, target_info: dict, strict_one_day: bool = True):
    if not RUST_CAL_CLI.exists() or not os.access(RUST_CAL_CLI, os.X_OK):
        return None
    payload = {
        "target_iso_date": target_info["isoDate"],
        "target_day_name": target_info["dayName"],
        "target_date_full": target_info["dateFull"],
        "target_day_key": target_info["dayKey"],
        "strict_one_day": strict_one_day,
        "events": candidates,
    }
    try:
        proc = subprocess.run(
            [str(RUST_CAL_CLI)],
            input=json.dumps(payload, ensure_ascii=False),
            text=True,
            capture_output=True,
            timeout=20,
            check=True,
        )
        out = json.loads(proc.stdout)
        if isinstance(out, dict) and isinstance(out.get("events"), list):
            return out
    except Exception as exc:
        print(f"[WARN] Rust gfxc-calendar-cli gagal ({type(exc).__name__}: {exc}), fallback ke Python.")
    return None


def _richness_key(ev: dict):
    act = str(ev.get("actual", "")).strip()
    has_act = bool(act and act != "-" and act.lower() != "menunggu")
    score = (4 if has_act else 0) + (2 if ev.get("forecast") != "-" else 0) + (1 if ev.get("previous") != "-" else 0)
    imp_rank = {"High": 3, "Medium": 2}.get(ev.get("impact"), 1)
    return (score, imp_rank)


def normalize_events_with_stats(raw_list: list, target_info: dict, strict_one_day: bool = True):
    candidates = build_raw_calendar_candidates(raw_list, target_info)
    rust_out = run_rust_calendar_engine(candidates, target_info, strict_one_day=strict_one_day)
    if rust_out is not None:
        return rust_out["events"], rust_out.get("stats", {}), True

    normalized = []
    seen = {}
    dropped_holiday = 0
    dropped_off_day = 0
    dropped_duplicate = 0

    for c in candidates:
        title = " ".join(str(c.get("title") or "").split())
        if not title:
            continue
        if "holiday" in str(c.get("impact") or "").lower():
            dropped_holiday += 1
            continue
        ev_iso = str(c.get("event_iso_date") or "").strip()
        if strict_one_day and ev_iso and ev_iso != target_info["isoDate"]:
            dropped_off_day += 1
            continue

        currency = normalize_currency(c.get("currency"))
        impact = normalize_impact(c.get("impact"))
        day_name = c["day_name"]
        date_full = c["date_full"]
        day_key = c["day_key"]
        time_wib = c["time_wib"]
        sort_ts = int(c.get("sort_ts") or 0)

        raw_fc = c.get("forecast")
        forecast = str(raw_fc).strip() if raw_fc is not None and str(raw_fc).strip() not in ("", "-") else "-"
        raw_prev = c.get("previous")
        previous = str(raw_prev).strip() if raw_prev is not None and str(raw_prev).strip() not in ("", "-") else "-"
        raw_act = c.get("actual")
        if raw_act is not None and str(raw_act).strip() not in ("", "-"):
            actual = str(raw_act).strip()
        elif forecast == "-" and previous == "-" and not c.get("has_unit"):
            actual = "-"
        else:
            actual = "Menunggu"

        fp = f"{day_key.lower()}|{time_wib.lower()}|{currency}|{title.lower()}"
        ev_obj = {
            "id": _stable_cal_id(fp, sort_ts),
            "sortTs": sort_ts,
            "dayName": day_name,
            "dateFull": date_full,
            "dayKey": day_key,
            "timeWib": time_wib,
            "currency": currency,
            "impact": impact,
            "title": title,
            "actual": actual,
            "forecast": forecast,
            "previous": previous,
        }
        if fp in seen:
            dropped_duplicate += 1
            pos = seen[fp]
            if _richness_key(ev_obj) > _richness_key(normalized[pos]):
                normalized[pos] = ev_obj
            continue
        seen[fp] = len(normalized)
        normalized.append(ev_obj)

    imp_order = {"High": 0, "Medium": 1, "Low": 2}
    normalized.sort(
        key=lambda x: (
            x["sortTs"] == 0,
            x["sortTs"],
            imp_order.get(x["impact"], 2),
            x["currency"],
            x["title"].lower(),
        )
    )
    stats = {
        "rawCount": len(candidates),
        "acceptedCount": len(normalized),
        "droppedEmpty": max(0, len(raw_list) - len(candidates)),
        "droppedHoliday": dropped_holiday,
        "droppedOffDay": dropped_off_day,
        "droppedDuplicate": dropped_duplicate,
        "highCount": sum(1 for x in normalized if x["impact"] == "High"),
        "mediumCount": sum(1 for x in normalized if x["impact"] == "Medium"),
        "lowCount": sum(1 for x in normalized if x["impact"] == "Low"),
        "releasedCount": sum(1 for x in normalized if x["actual"] not in ("", "-", "Menunggu")),
        "pendingCount": sum(1 for x in normalized if x["actual"] == "Menunggu"),
        "currencies": sorted({x["currency"] for x in normalized}),
    }
    return normalized, stats, False


def normalize_events(raw_list: list, target_info: dict, strict_one_day: bool = True) -> list:
    events, _, _ = normalize_events_with_stats(raw_list, target_info, strict_one_day=strict_one_day)
    return events



def should_skip_rapidapi_to_save_quota(existing_snap: dict, target_info: dict, now_wib: datetime, force: bool) -> bool:
    if force or not existing_snap:
        return False
    if not existing_snap.get("rapidApiConnected"):
        return False
    if existing_snap.get("targetIsoDate") != target_info["isoDate"]:
        return False
    if not existing_snap.get("events"):
        return False

    # Jika akhir pekan (Sabtu/Minggu), pasar tutup & angka Actual tidak berubah -> hemat 100% request!
    if target_info["isWeekendPreview"]:
        return True

    # Pada hari aktif (Senin-Jumat), tahan minimal 20 menit antar request agar kuota tetap irit
    last_ts = int(existing_snap.get("generatedAtTs") or 0)
    now_ts = int(now_wib.timestamp() * 1000)
    if now_ts - last_ts < 20 * 60 * 1000:
        return True

    # Cek apakah ada berita yang jam rilisnya sudah lewat namun statusnya masih "Menunggu"
    has_pending_release = any(
        ev.get("actual") == "Menunggu" and 0 < int(ev.get("sortTs") or 0) <= now_ts
        for ev in existing_snap.get("events", [])
    )
    return not has_pending_release


def fetch_json_url(url: str, headers: dict):
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme.lower() not in ("http", "https") or not parsed.netloc:
        raise ValueError(f"Skema URL tidak diizinkan: {parsed.scheme!r}")
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=18) as resp:
        max_bytes = 5 * 1024 * 1024
        raw_bytes = resp.read(max_bytes + 1)
        if len(raw_bytes) > max_bytes:
            raise ValueError("Respons JSON melebihi batas 5 MB")
        return json.loads(raw_bytes.decode("utf-8", errors="ignore"))


def _api_key_fingerprint(api_key: str) -> str:
    if not api_key:
        return ""
    import hashlib
    return hashlib.sha256(api_key.encode("utf-8")).hexdigest()[:12]


def _get_rapidapi_cooldown_state(existing_snap: dict, api_key: str, now_wib: datetime, force: bool):
    if force or not existing_snap:
        return False, "", 0, ""

    now_ts = int(now_wib.timestamp() * 1000)
    cur_fp = _api_key_fingerprint(api_key)
    saved_fp = str(existing_snap.get("rapidApiKeyFingerprint") or "").strip()

    # Jika API key di Supabase diganti dengan key baru, lepas rem otomatis tanpa perlu --force
    if cur_fp and saved_fp and cur_fp != saved_fp:
        return False, "", 0, ""

    until_ts = int(existing_snap.get("rapidApiCooldownUntilTs") or 0)
    saved_reason = str(existing_snap.get("rapidApiCooldownReason") or "").strip()
    if until_ts > now_ts:
        until_wib = datetime.fromtimestamp(until_ts / 1000.0, tz=timezone.utc).astimezone(WIB)
        return (
            True,
            saved_reason or "http_429",
            until_ts,
            until_wib.strftime("%Y-%m-%d %H:%M:%S WIB"),
        )

    # Kompatibilitas snapshot lama (rapidapi_http_429) sebelum field cooldown ditambahkan
    if existing_snap.get("syncStatus") == "rapidapi_http_429" and until_ts == 0:
        last_ts = int(existing_snap.get("lastAttemptTs") or existing_snap.get("generatedAtTs") or 0)
        fallback_until = last_ts + 24 * 3600 * 1000
        if last_ts > 0 and now_ts < fallback_until:
            until_wib = datetime.fromtimestamp(fallback_until / 1000.0, tz=timezone.utc).astimezone(WIB)
            return True, "monthly_quota_or_429", fallback_until, until_wib.strftime("%Y-%m-%d %H:%M:%S WIB")

    return False, "", 0, ""


def _event_iso_wib(ev: dict) -> str:
    sort_ts = int(ev.get("sortTs") or 0)
    if sort_ts <= 0:
        return ""
    try:
        return datetime.fromtimestamp(sort_ts / 1000.0, tz=timezone.utc).astimezone(WIB).strftime("%Y-%m-%d")
    except Exception:
        return ""


def _pick_latest_trading_day_events(all_events: list, base_stats: dict):
    if not all_events:
        return [], base_stats, "", ""

    dated = [(ev, _event_iso_wib(ev)) for ev in all_events]
    valid_dates = [iso for _, iso in dated if iso]
    if not valid_dates:
        picked = list(all_events)
        latest_iso = ""
        latest_day_key = str(picked[0].get("dayKey") or "")
    else:
        latest_iso = max(valid_dates)
        picked = [ev for ev, iso in dated if iso == latest_iso]
        latest_day_key = str(picked[0].get("dayKey") or latest_iso)

    recomputed_stats = {
        "rawCount": int(base_stats.get("rawCount") or len(all_events)),
        "acceptedCount": len(picked),
        "droppedEmpty": int(base_stats.get("droppedEmpty") or 0),
        "droppedHoliday": int(base_stats.get("droppedHoliday") or 0),
        "droppedOffDay": max(0, len(all_events) - len(picked)),
        "droppedDuplicate": int(base_stats.get("droppedDuplicate") or 0),
        "highCount": sum(1 for x in picked if x.get("impact") == "High"),
        "mediumCount": sum(1 for x in picked if x.get("impact") == "Medium"),
        "lowCount": sum(1 for x in picked if x.get("impact") == "Low"),
        "releasedCount": sum(1 for x in picked if x.get("actual") not in ("", "-", "Menunggu")),
        "pendingCount": sum(1 for x in picked if x.get("actual") == "Menunggu"),
        "currencies": sorted({str(x.get("currency") or "") for x in picked if x.get("currency")}),
    }
    return picked, recomputed_stats, latest_iso, latest_day_key


def _describe_feed_span(raw_list: list, target_info: dict) -> str:
    dates = []
    for item in raw_list:
        if not isinstance(item, dict):
            continue
        dt_wib, _ = resolve_event_dt_wib(item, target_info)
        if dt_wib:
            dates.append(dt_wib.strftime("%Y-%m-%d"))
    if not dates:
        return "tanggal tidak terbaca"
    return f"{min(dates)}..{max(dates)}"


def run_calendar_pipeline(force: bool = False):
    now_wib = datetime.now(WIB)
    now_ts = int(now_wib.timestamp() * 1000)
    target_info = get_target_trading_day(now_wib)

    existing_snap = {}
    if os.path.exists("data/latest_calendar.json"):
        try:
            with open("data/latest_calendar.json", "r", encoding="utf-8") as fh:
                existing_snap = json.load(fh)
        except Exception:
            existing_snap = {}

    if should_skip_rapidapi_to_save_quota(existing_snap, target_info, now_wib, force):
        print(
            f"[HEMAT KUOTA] Jadwal {target_info['dayKey']} ({len(existing_snap.get('events', []))} berita) "
            "sudah tersimpan. Tidak memakai kuota baru (gunakan --force jika ingin paksa refresh)."
        )
        return

    print(f"[1/3] Target 1 Hari Trading: {target_info['dayKey']} ({target_info['isoDate']})...")
    api_key, api_host, api_url, clean_base = load_rapidapi_from_supabase(target_info["isoDate"])
    cur_key_fp = _api_key_fingerprint(api_key)
    has_sb_url = bool(os.environ.get("SUPABASE_URL", "").strip() or auto_detect_supabase_url())
    has_sb_key = bool(
        os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
        or os.environ.get("SUPABASE_ANON_KEY", "").strip()
    )
    print(
        f"[INFO] Status kredensial (aman tanpa secret): "
        f"sb_url={'ya' if has_sb_url else 'tidak'} | sb_key={'ya' if has_sb_key else 'tidak'} | "
        f"rapidapi_key={'ya' if api_key else 'tidak'} | rapidapi_host={api_host or '-'}"
    )

    events = []
    engine_stats = {}
    rust_used = False
    source_label = str(target_info["dayKey"])
    requests_made = 0
    sync_status = "empty"
    is_fallback_latest_day = False
    display_iso = target_info["isoDate"]
    display_day_key = target_info["dayKey"]

    cooldown_active, cooldown_reason, cooldown_until_ts, cooldown_until_wib = _get_rapidapi_cooldown_state(
        existing_snap, api_key, now_wib, force
    )
    cooldown_key_fp = str(existing_snap.get("rapidApiKeyFingerprint") or cur_key_fp) if cooldown_active else ""

    if api_key and api_host and api_url:
        if cooldown_active:
            sync_status = "rapidapi_cooldown_429"
            print(
                f"[REM 429] Melewati RapidAPI sampai {cooldown_until_wib} "
                f"(alasan={cooldown_reason}; ganti API key di Supabase atau pakai --force untuk uji ulang)."
            )
        else:
            print(f"[2/3] Mengirim 1 request hemat kuota ke {api_host} untuk {target_info['dayKey']}...")
            headers = {
                "X-RapidAPI-Key": api_key,
                "X-RapidAPI-Host": api_host,
                "Accept": "application/json",
                "User-Agent": USER_AGENT,
            }
            try:
                raw_json = fetch_json_url(api_url, headers)
                requests_made += 1
                raw_list = extract_event_list(raw_json)
                events, engine_stats, rust_used = normalize_events_with_stats(raw_list, target_info, strict_one_day=True)
                sync_status = "rapidapi_ok" if events else "rapidapi_empty"

                if not events and clean_base:
                    next_day = (datetime.strptime(target_info["isoDate"], "%Y-%m-%d") + timedelta(days=1)).strftime("%Y-%m-%d")
                    alt_url = f"{clean_base}?{urllib.parse.urlencode({'from': target_info['isoDate'], 'to': next_day, 'language': 'en'})}"
                    raw_json2 = fetch_json_url(alt_url, headers)
                    requests_made += 1
                    events, engine_stats, rust_used = normalize_events_with_stats(
                        extract_event_list(raw_json2), target_info, strict_one_day=True
                    )
                    sync_status = "rapidapi_ok" if events else "rapidapi_empty"

                cooldown_active = False
                cooldown_reason = ""
                cooldown_until_ts = 0
                cooldown_until_wib = ""
                cooldown_key_fp = ""
            except urllib.error.HTTPError as e:
                sync_status = f"rapidapi_http_{e.code}"
                err_body = ""
                try:
                    err_raw = " ".join(e.read(65536).decode("utf-8", errors="ignore").split())
                    if api_key and api_key in err_raw:
                        err_raw = err_raw.replace(api_key, "[MASK]")
                    err_body = err_raw[:240]
                except Exception:
                    pass
                looks_uuid = bool(re.fullmatch(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}", api_key))
                print(f"[WARN] HTTP {e.code} dari RapidAPI | key_len={len(api_key)} | looks_uuid={looks_uuid} | body={err_body}")

                if e.code == 429:
                    is_monthly = "monthly" in err_body.lower() or "quota" in err_body.lower()
                    pause_hours = 24 if is_monthly else 6
                    cooldown_active = True
                    cooldown_reason = "monthly_quota" if is_monthly else "rate_limit_429"
                    cooldown_until_ts = now_ts + pause_hours * 3600 * 1000
                    cooldown_until_wib = (
                        datetime.fromtimestamp(cooldown_until_ts / 1000.0, tz=timezone.utc)
                        .astimezone(WIB)
                        .strftime("%Y-%m-%d %H:%M:%S WIB")
                    )
                    cooldown_key_fp = cur_key_fp
                    print(f"[REM 429] Rem otomatis aktif selama {pause_hours} jam (hingga {cooldown_until_wib}).")
            except Exception as e:
                sync_status = f"rapidapi_error:{type(e).__name__}"
                print(f"[WARN] Gagal akses RapidAPI ({e}).")
    else:
        sync_status = "missing_rapidapi_credentials" if (has_sb_url and has_sb_key) else "missing_supabase_env"
        print("[2/3] Kredensial Supabase/RapidAPI belum terbaca, memakai cadangan server...")

    # Hanya ff_calendar_thisweek.json (probe ff_calendar_nextweek.json dihapus karena HTTP 404)
    fb_url = "https://nfs.faireconomy.media/ff_calendar_thisweek.json"
    if not events:
        try:
            raw_fb = fetch_json_url(
                fb_url,
                {"User-Agent": USER_AGENT, "Accept": "application/json"},
            )
            fb_list = extract_event_list(raw_fb)
            span = _describe_feed_span(fb_list, target_info)
            print(f"[INFO] Feed cadangan ff_calendar_thisweek.json berisi rentang WIB: {span} (target {target_info['isoDate']})")
            events, engine_stats, rust_used = normalize_events_with_stats(fb_list, target_info, strict_one_day=True)
            if events:
                source_label = f"Kalender Ekonomi • {target_info['dayKey']}"
                sync_status = "fallback_ok:ff_calendar_thisweek.json"
            elif target_info["isWeekendPreview"]:
                # Akhir pekan sebelum feed berganti minggu: tampilkan rilis non-holiday hari trading terakhir
                all_ev, all_stats, rust_used = normalize_events_with_stats(fb_list, target_info, strict_one_day=False)
                picked, picked_stats, latest_iso, latest_day_key = _pick_latest_trading_day_events(all_ev, all_stats)
                if picked:
                    events = picked
                    engine_stats = picked_stats
                    is_fallback_latest_day = True
                    display_iso = latest_iso or target_info["isoDate"]
                    display_day_key = latest_day_key or target_info["dayKey"]
                    source_label = f"Arsip Rilis Terakhir • {display_day_key}"
                    sync_status = "fallback_latest_day:ff_calendar_thisweek.json"
                    print(
                        f"[FALLBACK AKHIR PEKAN] Target {target_info['dayKey']} belum tersedia; "
                        f"memakai {len(events)} rilis hari trading terakhir ({display_day_key})."
                    )
        except Exception as e:
            print(f"[INFO] Feed cadangan ff_calendar_thisweek.json tidak tersedia / gagal ({e}).")

    total_used = int(existing_snap.get("rapidApiRequestsTotal") or 0) + requests_made
    preserve_existing = (
        not events
        and existing_snap.get("targetIsoDate") == target_info["isoDate"]
        and isinstance(existing_snap.get("events"), list)
        and len(existing_snap.get("events")) > 0
    )

    if preserve_existing:
        print(
            f"[SAFEGUARD] Hasil fetch baru 0 event ({sync_status}); mempertahankan "
            f"{len(existing_snap['events'])} jadwal tersimpan untuk {target_info['dayKey']}."
        )
        snapshot = dict(existing_snap)
        snapshot["rapidApiRequestsLastRun"] = requests_made
        snapshot["rapidApiRequestsTotal"] = total_used
        snapshot["syncStatus"] = sync_status
        snapshot["lastAttemptTs"] = now_ts
        snapshot["lastAttemptWIB"] = now_wib.strftime("%Y-%m-%d %H:%M:%S WIB")
    else:
        engine_label = (
            "Rust (gfxc-calendar-cli) + Python 3 + Supabase + RapidAPI (1-Day Quota Saver)"
            if rust_used
            else "Python 3 + Supabase + RapidAPI (1-Day Quota Saver)"
        )
        snapshot = {
            "engine": engine_label,
            "rustEngineActive": rust_used,
            "syncStatus": sync_status,
            "engineStats": engine_stats,
            "sourceLabel": source_label,
            "rapidApiConnected": bool(api_key and requests_made > 0 and len(events) > 0 and sync_status == "rapidapi_ok"),
            "rapidApiRequestsLastRun": requests_made,
            "rapidApiRequestsTotal": total_used,
            "targetIsoDate": target_info["isoDate"],
            "targetDayName": target_info["dayName"],
            "targetDateFull": target_info["dateFull"],
            "targetDayKey": target_info["dayKey"],
            "displayIsoDate": display_iso,
            "displayDayKey": display_day_key,
            "isFallbackLatestDay": is_fallback_latest_day,
            "isWeekendPreview": target_info["isWeekendPreview"],
            "generatedAtTs": now_ts,
            "generatedAtWIB": now_wib.strftime("%Y-%m-%d %H:%M:%S WIB"),
            "lastAttemptTs": now_ts,
            "lastAttemptWIB": now_wib.strftime("%Y-%m-%d %H:%M:%S WIB"),
            "totalEvents": len(events),
            "events": events,
        }

    # Simpan status rem 429 meski fallback berhasil agar cron berikutnya tidak terus menembak RapidAPI
    if cooldown_active and cooldown_until_ts > 0:
        snapshot["rapidApiCooldownUntilTs"] = cooldown_until_ts
        snapshot["rapidApiCooldownUntilWIB"] = cooldown_until_wib
        snapshot["rapidApiCooldownReason"] = cooldown_reason
        if cooldown_key_fp:
            snapshot["rapidApiKeyFingerprint"] = cooldown_key_fp
    else:
        for k in (
            "rapidApiCooldownUntilTs",
            "rapidApiCooldownUntilWIB",
            "rapidApiCooldownReason",
            "rapidApiKeyFingerprint",
        ):
            snapshot.pop(k, None)

    os.makedirs("data", exist_ok=True)
    with open("data/latest_calendar.json", "w", encoding="utf-8") as f:
        json.dump(snapshot, f, ensure_ascii=False, indent=2)

    print(
        f"[3/3] Selesai! {len(snapshot['events'])} berita tersimpan "
        f"(tampil={snapshot.get('displayDayKey') or target_info['dayKey']} | "
        f"engine={'Rust+Python' if rust_used else 'Python'} | status={sync_status} | "
        f"fallback_last_day={snapshot.get('isFallbackLatestDay', False)} | "
        f"request_run={requests_made} | total={total_used})."
    )



if __name__ == "__main__":
    load_local_env()
    force_flag = "--force" in sys.argv
    run_calendar_pipeline(force=force_flag)
