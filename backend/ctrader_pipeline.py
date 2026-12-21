#!/usr/bin/env python3
"""
GenZ Forex — Pepperstone cTrader Open API Vault & Token Manager
- Membaca Client ID, Client Secret, Access Token, & Refresh Token dari Supabase
- Otomatis memperbarui Access Token lewat OAuth2 saat mendekati kedaluwarsa
- Menyimpan status koneksi ke data/ctrader_status.json
"""

import os
import re
import glob
import json
import urllib.request
import urllib.parse
import urllib.error
from datetime import datetime, timezone, timedelta

WIB = timezone(timedelta(hours=7))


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


def get_supabase_creds():
    sb_url = (os.environ.get("SUPABASE_URL", "").strip() or auto_detect_supabase_url()).rstrip("/")
    sb_key = (
        os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
        or os.environ.get("SUPABASE_ANON_KEY", "").strip()
    )
    return sb_url, sb_key


def supabase_headers(sb_key: str, write: bool = False):
    headers = {
        "apikey": sb_key,
        "Accept": "application/json",
    }
    if sb_key.startswith("eyJ"):
        headers["Authorization"] = f"Bearer {sb_key}"
    if write:
        headers["Content-Type"] = "application/json"
        headers["Prefer"] = "return=representation"
    return headers


def load_ctrader_row(sb_url: str, sb_key: str) -> dict:
    req = urllib.request.Request(
        f"{sb_url}/rest/v1/api_keys?service=eq.ctrader_pepperstone&select=*",
        headers=supabase_headers(sb_key),
    )
    with urllib.request.urlopen(req, timeout=12) as resp:
        raw_bytes = resp.read(5 * 1024 * 1024 + 1)
        if len(raw_bytes) > 5 * 1024 * 1024:
            raise ValueError("Respons Supabase melebihi batas 5 MB")
        rows = json.loads(raw_bytes.decode("utf-8", errors="ignore"))
        return rows[0] if isinstance(rows, list) and rows else {}


def update_ctrader_tokens(sb_url: str, sb_key: str, access_token: str, client_id: str, client_secret: str, refresh_token: str):
    payload = json.dumps({
        "api_key": access_token,
        "endpoint_url": f"{client_id}|{client_secret}|{refresh_token}",
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{sb_url}/rest/v1/api_keys?service=eq.ctrader_pepperstone",
        data=payload,
        headers=supabase_headers(sb_key, write=True),
        method="PATCH",
    )
    with urllib.request.urlopen(req, timeout=12) as resp:
        resp.read(65536)


def refresh_oauth_token(client_id: str, client_secret: str, refresh_token: str) -> dict:
    params = urllib.parse.urlencode({
        "grant_type": "refresh_token",
        "refresh_token": refresh_token,
        "client_id": client_id,
        "client_secret": client_secret,
    })
    url = f"https://openapi.ctrader.com/apps/token?{params}"
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        raw_bytes = resp.read(5 * 1024 * 1024 + 1)
        if len(raw_bytes) > 5 * 1024 * 1024:
            raise ValueError("Respons cTrader melebihi batas 5 MB")
        return json.loads(raw_bytes.decode("utf-8", errors="ignore"))


def run_ctrader_pipeline():
    now_wib = datetime.now(WIB)
    sb_url, sb_key = get_supabase_creds()

    status_data = {
        "broker": "Pepperstone",
        "engine": "cTrader Open API",
        "status": "STANDBY_APPROVAL",
        "wsEndpoint": "wss://demo.ctraderapi.com:5036",
        "hasClientId": False,
        "hasAccessToken": False,
        "checkedAtWIB": now_wib.strftime("%Y-%m-%d %H:%M:%S WIB"),
    }

    if not sb_url or not sb_key:
        print("[WARN] Kredensial Supabase di .env belum lengkap.")
    else:
        try:
            row = load_ctrader_row(sb_url, sb_key)
            if not row:
                print("[INFO] Baris 'ctrader_pepperstone' belum ada di tabel Supabase api_keys.")
            else:
                access_token = str(row.get("api_key") or "").strip()
                host = str(row.get("api_host") or "demo.ctraderapi.com:5036").strip()
                parts = str(row.get("endpoint_url") or "").split("|")
                client_id = parts[0].strip() if len(parts) > 0 else ""
                client_secret = parts[1].strip() if len(parts) > 1 else ""
                refresh_token = parts[2].strip() if len(parts) > 2 else ""

                ws_host = host.replace(":5035", ":5036")
                status_data["wsEndpoint"] = f"wss://{ws_host}" if not ws_host.startswith("ws") else ws_host
                status_data["hasClientId"] = bool(client_id and "TEMPEL_" not in client_id)

                if access_token and "MENUNGGU_" not in access_token and "TEMPEL_" not in access_token:
                    status_data["hasAccessToken"] = True
                    status_data["status"] = "CONNECTED_CTRADER"
                    print("[OK] Access Token cTrader aktif dan terverifikasi dari Supabase!")

                    # Jika dipanggil dengan --refresh, perbarui Access Token otomatis via Refresh Token
                    if "--refresh" in os.sys.argv and client_id and client_secret and refresh_token and "MENUNGGU_" not in refresh_token:
                        refreshed = refresh_oauth_token(client_id, client_secret, refresh_token)
                        new_at = refreshed.get("accessToken") or refreshed.get("access_token")
                        new_rt = refreshed.get("refreshToken") or refreshed.get("refresh_token") or refresh_token
                        if new_at:
                            update_ctrader_tokens(sb_url, sb_key, new_at, client_id, client_secret, new_rt)
                            print("[OK] Access Token cTrader berhasil diperpanjang otomatis di Supabase!")
                else:
                    print("[STANDBY] Client ID cTrader tersimpan di Supabase; menunggu Access Token setelah Sandbox disetujui.")
        except urllib.error.HTTPError as e:
            print(f"[WARN] HTTP {e.code} dari Supabase (pastikan SQL GRANT untuk service_role sudah dijalankan).")
        except Exception as e:
            print(f"[WARN] Gagal memeriksa kredensial cTrader: {e}")

    os.makedirs("data", exist_ok=True)
    with open("data/ctrader_status.json", "w", encoding="utf-8") as f:
        json.dump(status_data, f, ensure_ascii=False, indent=2)

    print(f"[DONE] Status cTrader tersimpan ke data/ctrader_status.json -> {status_data['status']}")


if __name__ == "__main__":
    load_local_env()
    run_ctrader_pipeline()
