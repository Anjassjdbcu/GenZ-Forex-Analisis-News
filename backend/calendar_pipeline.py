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
import json
import urllib.request
import urllib.parse
import urllib.error
from datetime import datetime, timezone, timedelta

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


def normalize_events(raw_list: list, target_info: dict, strict_one_day: bool = False) -> list:
    normalized = []
    seen = set()

    for idx, item in enumerate(raw_list):
        if not isinstance(item, dict):
            continue

        title = str(
            item.get("event")
            or item.get("title")
            or item.get("name")
            or item.get("indicator")
            or item.get("description")
            or ""
        ).strip()
        if not title:
            continue

        raw_imp = item.get("importance") or item.get("impact") or item.get("volatility") or item.get("level") or ""
        if "holiday" in str(raw_imp).lower():
            continue

        currency = normalize_currency(
            item.get("currency")
            or item.get("currency_code")
            or item.get("country")
            or item.get("country_code")
            or item.get("code")
            or "USD"
        )
        impact = normalize_impact(raw_imp)

        dt_wib, forced_time_label = resolve_event_dt_wib(item, target_info)

        if dt_wib:
            ev_iso = dt_wib.strftime("%Y-%m-%d")
            if strict_one_day and ev_iso != target_info["isoDate"]:
                continue
            day_name = HARI_ID[dt_wib.weekday()]
            date_full = f"{dt_wib.day} {BULAN_ID[dt_wib.month - 1]} {dt_wib.year}"
            day_key = f"{day_name}, {date_full}"
            time_wib = forced_time_label or f"{dt_wib.strftime('%H:%M')} WIB"
            sort_ts = int(dt_wib.timestamp() * 1000)
        else:
            day_name = target_info["dayName"]
            date_full = target_info["dateFull"]
            day_key = target_info["dayKey"]
            time_wib = forced_time_label or "Tentatif"
            sort_ts = 0

        raw_fc = item.get("forecast") or item.get("consensus") or item.get("estimate") or item.get("forecast_value")
        forecast = str(raw_fc).strip() if raw_fc not in (None, "") else "-"

        raw_prev = item.get("previous") or item.get("prev") or item.get("previous_value")
        previous = str(raw_prev).strip() if raw_prev not in (None, "") else "-"

        raw_act = None
        for _k in ("actual", "actual_value", "actualValue"):
            _v = item.get(_k)
            if _v not in (None, "", "null", "None") and not isinstance(_v, bool):
                raw_act = _v
                break
        if raw_act is not None:
            actual = str(raw_act).strip()
        elif forecast == "-" and previous == "-" and item.get("unit") is None:
            actual = "-"
        else:
            actual = "Menunggu"

        fp = f"{day_key}|{time_wib}|{currency}|{title.lower()}"
        if fp in seen:
            continue
        seen.add(fp)

        normalized.append({
            "id": f"cal-{idx}-{sort_ts}",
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
        })

    normalized.sort(key=lambda x: (x["sortTs"] == 0, x["sortTs"]))
    return normalized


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


def run_calendar_pipeline(force: bool = False):
    now_wib = datetime.now(WIB)
    target_info = get_target_trading_day(now_wib)

    existing_snap = {}
    if os.path.exists("data/latest_calendar.json"):
        try:
            existing_snap = json.load(open("data/latest_calendar.json", "r", encoding="utf-8"))
        except Exception:
            existing_snap = {}

    if should_skip_rapidapi_to_save_quota(existing_snap, target_info, now_wib, force):
        print(
            f"[HEMAT KUOTA] Jadwal {target_info['dayKey']} ({len(existing_snap.get('events', []))} berita) "
            "sudah tersimpan dari RapidAPI. Tidak memakai kuota baru (gunakan --force jika ingin paksa refresh)."
        )
        return

    print(f"[1/3] Target 1 Hari Trading: {target_info['dayKey']} ({target_info['isoDate']})...")
    api_key, api_host, api_url, clean_base = load_rapidapi_from_supabase(target_info["isoDate"])

    events = []
    source_label = str(target_info["dayKey"])
    requests_made = 0

    if api_key and api_host and api_url:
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
            events = normalize_events(raw_list, target_info, strict_one_day=False)

            # Jika API memperlakukan parameter 'to' sebagai eksklusif (hasil 0), coba rentang 1 hari penuh lalu filter ketat
            if not events and clean_base:
                next_day = (datetime.strptime(target_info["isoDate"], "%Y-%m-%d") + timedelta(days=1)).strftime("%Y-%m-%d")
                alt_url = f"{clean_base}?{urllib.parse.urlencode({'from': target_info['isoDate'], 'to': next_day, 'language': 'en'})}"
                raw_json2 = fetch_json_url(alt_url, headers)
                requests_made += 1
                events = normalize_events(extract_event_list(raw_json2), target_info, strict_one_day=True)
        except urllib.error.HTTPError as e:
            err_body = ""
            try:
                err_raw = " ".join(e.read(65536).decode("utf-8", errors="ignore").split())
                if api_key and api_key in err_raw:
                    err_raw = err_raw.replace(api_key, "[MASK]")
                err_body = err_raw[:240]
            except Exception:
                pass
            looks_uuid = bool(re.fullmatch(r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}", api_key))
            print(f"[WARN] HTTP {e.code} dari RapidAPI | url={api_url} | key_len={len(api_key)} | looks_uuid={looks_uuid} | body={err_body}")
        except Exception as e:
            print(f"[WARN] Gagal akses RapidAPI ({e}).")
    else:
        print("[2/3] Kredensial Supabase/RapidAPI belum terbaca, memakai cadangan server...")

    if not events:
        try:
            raw_fb = fetch_json_url(
                "https://nfs.faireconomy.media/ff_calendar_thisweek.json",
                {"User-Agent": USER_AGENT, "Accept": "application/json"},
            )
            events = normalize_events(extract_event_list(raw_fb), target_info, strict_one_day=True)
            source_label = f"Kalender Ekonomi • {target_info['dayKey']}"
        except Exception as e:
            print(f"[ERR] Gagal menarik data cadangan: {e}")

    total_used = int(existing_snap.get("rapidApiRequestsTotal") or 0) + requests_made
    snapshot = {
        "engine": "Python 3 + Supabase + RapidAPI (1-Day Quota Saver)",
        "sourceLabel": source_label,
        "rapidApiConnected": bool(api_key and requests_made > 0 and len(events) > 0),
        "rapidApiRequestsLastRun": requests_made,
        "rapidApiRequestsTotal": total_used,
        "targetIsoDate": target_info["isoDate"],
        "targetDayName": target_info["dayName"],
        "targetDateFull": target_info["dateFull"],
        "targetDayKey": target_info["dayKey"],
        "isWeekendPreview": target_info["isWeekendPreview"],
        "generatedAtTs": int(now_wib.timestamp() * 1000),
        "generatedAtWIB": now_wib.strftime("%Y-%m-%d %H:%M:%S WIB"),
        "totalEvents": len(events),
        "events": events,
    }

    os.makedirs("data", exist_ok=True)
    with open("data/latest_calendar.json", "w", encoding="utf-8") as f:
        json.dump(snapshot, f, ensure_ascii=False, indent=2)

    print(
        f"[3/3] Sukses! {len(events)} berita untuk {target_info['dayKey']} tersimpan "
        f"(Request terpakai kali ini: {requests_made} | Total akumulasi: {total_used})."
    )


if __name__ == "__main__":
    load_local_env()
    force_flag = "--force" in sys.argv
    run_calendar_pipeline(force=force_flag)
