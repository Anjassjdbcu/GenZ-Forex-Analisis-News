#!/usr/bin/env python3
"""
GenZ Forex - Mesin Aturan Paket & Hak Akses Chart / AI Chart Pattern Scanner
- Satu sumber aturan untuk Python & Frontend (data/tier_policy.json)
- Membaca status langganan akun dari Supabase (users_profile) secara otomatis
- Memfilter output 9 pola AI (FVG, SNR, SND, +OB, -OB, RBS, SBR, BOS, CHoCH) sesuai paket
- Developer (role='developer' / env DEV_EMAIL) selalu Unlimited
- Data pribadi/email TIDAK pernah ditulis ke JSON publik GitHub Pages
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
POLICY_PATH = ROOT / "data" / "tier_policy.json"

DEV_EMAIL = os.environ.get("DEV_EMAIL", "").strip().lower()

# 11 ID kategori asli dari Chart.js (SLIDE_CATEGORIES)
ALL_CATEGORIES = [
    "crypto",
    "forex",
    "stock",
    "comoditi",
    "energi",
    "soft-comoditi",
    "stock-intl",
    "etfs",
    "indices",
    "alt-meme",
    "currency-index",
]

ALL_TIMEFRAMES = ["M1", "M5", "M15", "M30", "H1", "H4", "D1"]

# 9 struktur otomatis AI Scanner (halaman Chart khusus Chart + AI Scanner)
ALL_AI_PATTERNS = ["FVG", "SNR", "SND", "+OB", "-OB", "RBS", "SBR", "BOS", "CHoCH"]

PATTERN_ALIASES = {
    "FVG": "FVG",
    "FAIR_VALUE_GAP": "FVG",
    "FAIR VALUE GAP": "FVG",
    "SNR": "SNR",
    "S&R": "SNR",
    "SUPPORT_RESISTANCE": "SNR",
    "SND": "SND",
    "S&D": "SND",
    "SUPPLY_DEMAND": "SND",
    "+OB": "+OB",
    "OB+": "+OB",
    "BULL_OB": "+OB",
    "BULLISH_OB": "+OB",
    "BULLISH ORDER BLOCK": "+OB",
    "-OB": "-OB",
    "OB-": "-OB",
    "BEAR_OB": "-OB",
    "BEARISH_OB": "-OB",
    "BEARISH ORDER BLOCK": "-OB",
    "RBS": "RBS",
    "SBR": "SBR",
    "BOS": "BOS",
    "CHOCH": "CHoCH",
    "CH0CH": "CHoCH",
}

TIER_POLICIES: dict[str, dict[str, Any]] = {
    "unsubscribed": {
        "tier": "unsubscribed",
        "label": "BELUM BERLANGGANAN • TERKUNCI",
        "chart_unlocked": False,
        "unlimited": False,
        "allowed_categories": [],
        "max_pairs_per_category": 0,
        "allowed_timeframes": [],
        "scanner_enabled": False,
        "scanner_mode": "locked",
        "allowed_patterns": [],
        "overlay_message": "Chart & AI pattern scanner terkunci karna akun anda belum berlangganan paket yang aktif, Silahkan aktifkan Paket Pemula, pro ataupun eksklusif untuk membuka akses Chart & Ai pattern scanner",
    },
    "pemula": {
        "tier": "pemula",
        "label": "PAKET PEMULA • KOMODITI 1 PAIR",
        "chart_unlocked": True,
        "unlimited": False,
        "allowed_categories": ["comoditi"],
        "max_pairs_per_category": 1,
        "allowed_timeframes": ALL_TIMEFRAMES[:],
        "scanner_enabled": False,
        "scanner_mode": "locked",
        "allowed_patterns": [],
        "overlay_message": "AI Chart Pattern Scanner terkunci di paket Pemula. Upgrade ke Pro untuk membuka SNR & SND.",
    },
    "pro": {
        "tier": "pro",
        "label": "PAKET PRO • AI SCANNER SNR & SND",
        "chart_unlocked": True,
        "unlimited": False,
        "allowed_categories": ["comoditi", "forex", "crypto"],
        "max_pairs_per_category": None,
        "allowed_timeframes": ALL_TIMEFRAMES[:],
        "scanner_enabled": True,
        "scanner_mode": "standard",
        "allowed_patterns": ["SNR", "SND"],
        "overlay_message": "Upgrade ke Eksklusif untuk membuka FVG, +OB, -OB, RBS, SBR, BOS & CHoCH serta semua 11 slot pair.",
    },
    "eksklusif": {
        "tier": "eksklusif",
        "label": "PAKET EKSKLUSIF • ALL PAIR & 9 POLA AI",
        "chart_unlocked": True,
        "unlimited": False,
        "allowed_categories": ALL_CATEGORIES[:],
        "max_pairs_per_category": None,
        "allowed_timeframes": ALL_TIMEFRAMES[:],
        "scanner_enabled": True,
        "scanner_mode": "fast",
        "allowed_patterns": ALL_AI_PATTERNS[:],
        "overlay_message": "",
    },
    "developer": {
        "tier": "developer",
        "label": "DEVELOPER • UNLIMITED",
        "chart_unlocked": True,
        "unlimited": True,
        "allowed_categories": ALL_CATEGORIES[:],
        "max_pairs_per_category": None,
        "allowed_timeframes": ALL_TIMEFRAMES[:],
        "scanner_enabled": True,
        "scanner_mode": "unlimited",
        "allowed_patterns": ALL_AI_PATTERNS[:],
        "overlay_message": "",
    },
}


def normalize_pattern_type(raw_type: Any) -> str:
    key = re.sub(r"\s+", " ", str(raw_type or "").strip()).upper()
    return PATTERN_ALIASES.get(key, "")


def _parse_iso_utc(raw_value: Any) -> datetime | None:
    text = str(raw_value or "").strip()
    if not text:
        return None
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except ValueError:
        return None


def resolve_tier_from_profile(profile: dict[str, Any] | None, now_utc: datetime | None = None) -> str:
    """
    Menentukan tier aktif pengguna berdasarkan baris users_profile Supabase.
    Urutan pengamanan:
    1. Tanpa profil -> 'unsubscribed' (terkunci penuh)
    2. email == DEV_EMAIL -> 'developer' (unlimited)
    3. role == 'expired' atau masa aktif sudah lewat -> 'unsubscribed'
    4. role server == 'developer'/'dev' -> 'developer'
    5. Cek paket: eksklusif -> pro -> pemula; selain itu (termasuk trial) -> 'unsubscribed'
    """
    if not isinstance(profile, dict) or not profile:
        return "unsubscribed"

    email = str(profile.get("email") or profile.get("user_email") or "").strip().lower()
    if DEV_EMAIL and email == DEV_EMAIL:
        return "developer"

    role_raw = str(profile.get("role") or "").strip().lower()
    if role_raw in {"expired", "banned", "suspended"}:
        return "unsubscribed"

    ref_now = now_utc or datetime.now(timezone.utc)
    for exp_key in ("plan_expires_at", "subscription_expires_at", "expires_at"):
        exp_dt = _parse_iso_utc(profile.get(exp_key))
        if exp_dt is not None and exp_dt <= ref_now:
            return "unsubscribed"

    if role_raw in {"developer", "dev"}:
        return "developer"

    for field in ("subscription_tier", "paket", "plan", "active_plan", "tier", "role"):
        val = str(profile.get(field) or "").strip().lower()
        if not val:
            continue
        if "eksklusif" in val or "exclusive" in val:
            return "eksklusif"
        if re.search(r"\bpro\b", val):
            return "pro"
        if "pemula" in val or "starter" in val:
            return "pemula"

    return "unsubscribed"


def get_entitlements(tier: str) -> dict[str, Any]:
    policy = TIER_POLICIES.get(tier, TIER_POLICIES["unsubscribed"])
    allowed = set(policy["allowed_patterns"])
    locked = [p for p in ALL_AI_PATTERNS if p not in allowed]
    return {
        **policy,
        "allowed_categories": list(policy["allowed_categories"]),
        "allowed_timeframes": list(policy["allowed_timeframes"]),
        "allowed_patterns": list(policy["allowed_patterns"]),
        "locked_patterns": locked,
    }


def build_user_entitlement(profile: dict[str, Any] | None) -> dict[str, Any]:
    tier = resolve_tier_from_profile(profile)
    return get_entitlements(tier)


def filter_ai_patterns(profile_or_tier: dict[str, Any] | str | None, raw_patterns: list[dict[str, Any]]) -> dict[str, Any]:
    """
    Dipanggil saat AI Chart Pattern Scanner Anda menghasilkan daftar objek pola.
    Hanya pola yang diizinkan paket pengguna yang dikembalikan.
    """
    if isinstance(profile_or_tier, str):
        ent = get_entitlements(profile_or_tier)
    else:
        ent = build_user_entitlement(profile_or_tier)

    allowed_set = set(ent["allowed_patterns"])
    kept: list[dict[str, Any]] = []
    blocked_types: list[str] = []

    if ent["scanner_enabled"]:
        for item in raw_patterns or []:
            if not isinstance(item, dict):
                continue
            norm = normalize_pattern_type(item.get("type") or item.get("pattern") or item.get("label"))
            if not norm:
                continue
            if norm in allowed_set:
                kept.append({**item, "type": norm})
            elif norm not in blocked_types:
                blocked_types.append(norm)
    else:
        for item in raw_patterns or []:
            if not isinstance(item, dict):
                continue
            norm = normalize_pattern_type(item.get("type") or item.get("pattern") or item.get("label"))
            if norm and norm not in blocked_types:
                blocked_types.append(norm)

    return {
        "tier": ent["tier"],
        "label": ent["label"],
        "scanner_enabled": ent["scanner_enabled"],
        "scanner_mode": ent["scanner_mode"],
        "allowed_patterns": ent["allowed_patterns"],
        "patterns": kept,
        "blocked_patterns": blocked_types,
    }


def _http_get_json(url: str, headers: dict[str, str], timeout: int = 12) -> Any:
    req = urllib.request.Request(url, headers=headers, method="GET")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def fetch_profile_by_email(email: str, supabase_url: str, service_role_key: str) -> dict[str, Any] | None:
    """Mengambil baris users_profile dari Supabase (wajib via service_role_key di server/env)."""
    base = supabase_url.rstrip("/")
    clean_email = email.strip().lower()
    headers = {
        "apikey": service_role_key,
        "Authorization": f"Bearer {service_role_key}",
        "Accept": "application/json",
    }
    for col in ("email", "user_email"):
        qs = urllib.parse.urlencode({col: f"eq.{clean_email}", "select": "*", "limit": "1"})
        try:
            rows = _http_get_json(f"{base}/rest/v1/users_profile?{qs}", headers=headers)
            if isinstance(rows, list) and rows:
                return rows[0]
        except urllib.error.HTTPError as exc:
            if exc.code == 400:
                continue
            raise
    return None


def fetch_profile_by_user_jwt(user_jwt: str, supabase_url: str, anon_key: str) -> dict[str, Any] | None:
    """Verifikasi JWT asli di Supabase Auth lalu ambil profil milik pengguna tersebut."""
    base = supabase_url.rstrip("/")
    auth_headers = {
        "apikey": anon_key,
        "Authorization": f"Bearer {user_jwt}",
        "Accept": "application/json",
    }
    user = _http_get_json(f"{base}/auth/v1/user", headers=auth_headers)
    uid = str(user.get("id") or "").strip()
    email = str(user.get("email") or "").strip().lower()
    if not uid and not email:
        return None
    if DEV_EMAIL and email == DEV_EMAIL:
        return {"id": uid, "email": email, "role": "developer"}

    for col, val in (("id", uid), ("user_id", uid), ("email", email)):
        if not val:
            continue
        qs = urllib.parse.urlencode({col: f"eq.{val}", "select": "*", "limit": "1"})
        try:
            rows = _http_get_json(f"{base}/rest/v1/users_profile?{qs}", headers=auth_headers)
            if isinstance(rows, list) and rows:
                merged = dict(rows[0])
                merged.setdefault("email", email)
                return merged
        except urllib.error.HTTPError as exc:
            if exc.code == 400:
                continue
            return {"id": uid, "email": email}
    return {"id": uid, "email": email}


def get_user_entitlement_by_email(email: str) -> dict[str, Any]:
    """Helper Python siap pakai untuk AI Scanner Anda di backend."""
    clean_email = str(email or "").strip().lower()
    if DEV_EMAIL and clean_email == DEV_EMAIL:
        return get_entitlements("developer")
    sb_url = os.environ.get("SUPABASE_URL", "").strip()
    sb_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not sb_url or not sb_key:
        raise RuntimeError("Set env SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY terlebih dahulu.")
    profile = fetch_profile_by_email(clean_email, sb_url, sb_key)
    return build_user_entitlement(profile)


def export_policy_json(output_path: Path = POLICY_PATH) -> None:
    payload = {
        "schema_version": "1.0.0",
        "updated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "all_categories": ALL_CATEGORIES,
        "all_timeframes": ALL_TIMEFRAMES,
        "all_ai_patterns": ALL_AI_PATTERNS,
        "tiers": {k: get_entitlements(k) for k in ("unsubscribed", "pemula", "pro", "eksklusif", "developer")},
    }
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"SUKSES EXPORT POLICY: {output_path}")


def run_self_test() -> None:
    sample_all_9 = [{"type": p, "price": 3676.21} for p in ALL_AI_PATTERNS]

    assert resolve_tier_from_profile(None) == "unsubscribed"
    assert resolve_tier_from_profile({"email": "user@test.com", "role": "trial"}) == "unsubscribed"
    assert resolve_tier_from_profile({"email": "user@test.com", "role": "expired", "active_plan": "Paket Pro"}) == "unsubscribed"
    assert resolve_tier_from_profile({"email": "user@test.com", "active_plan": "Paket Pro", "plan_expires_at": "2020-01-01T00:00:00Z"}) == "unsubscribed"
    assert resolve_tier_from_profile({"email": "user@test.com", "active_plan": "profile basic"}) == "unsubscribed"
    assert resolve_tier_from_profile({"email": "user@test.com", "active_plan": "Paket Pemula"}) == "pemula"
    assert resolve_tier_from_profile({"email": "user@test.com", "active_plan": "Paket Pro"}) == "pro"
    assert resolve_tier_from_profile({"email": "user@test.com", "active_plan": "Paket Eksklusif"}) == "eksklusif"
    assert resolve_tier_from_profile({"email": "dev@test.com", "role": "developer"}) == "developer"

    unsub = filter_ai_patterns(None, sample_all_9)
    assert unsub["patterns"] == [] and unsub["scanner_enabled"] is False

    pem = get_entitlements("pemula")
    assert pem["allowed_categories"] == ["comoditi"] and pem["max_pairs_per_category"] == 1 and pem["scanner_enabled"] is False

    pro = filter_ai_patterns({"email": "pembeli@test.com", "active_plan": "Paket Pro"}, sample_all_9)
    assert [p["type"] for p in pro["patterns"]] == ["SNR", "SND"], f"Pro salah: {pro['patterns']}"
    assert set(pro["blocked_patterns"]) == {"FVG", "+OB", "-OB", "RBS", "SBR", "BOS", "CHoCH"}

    eks = filter_ai_patterns({"email": "vip@test.com", "active_plan": "Paket Eksklusif"}, sample_all_9)
    assert len(eks["patterns"]) == 9 and eks["scanner_mode"] == "fast"

    dev = filter_ai_patterns({"email": "dev@test.com", "role": "developer"}, sample_all_9)
    assert len(dev["patterns"]) == 9 and dev["scanner_mode"] == "unlimited"

    print("SUKSES SELF-TEST TIER ENGINE: unsubscribed / trial / expired / pemula / pro (SNR & SND) / eksklusif (9 pola) / developer (unlimited)")


def start_api_server(port: int) -> None:
    """Server Python opsional untuk memverifikasi JWT & memfilter pola AI di backend."""
    sb_url = os.environ.get("SUPABASE_URL", "").strip()
    sb_anon = os.environ.get("SUPABASE_ANON_KEY", "").strip()
    if not sb_url or not sb_anon:
        print("ERROR: Set env SUPABASE_URL dan SUPABASE_ANON_KEY untuk mode --serve.", file=sys.stderr)
        sys.exit(1)

    class Handler(BaseHTTPRequestHandler):
        def _send_json(self, status: int, body: dict[str, Any]) -> None:
            raw = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Access-Control-Allow-Origin", os.environ.get("ALLOWED_ORIGIN", "https://www.officialzainstore.my.id"))
            self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)

        def _auth_profile(self) -> tuple[dict[str, Any] | None, str | None]:
            auth = self.headers.get("Authorization", "")
            if not auth.startswith("Bearer "):
                return None, "Missing Bearer token"
            token = auth.split(" ", 1)[1].strip()
            try:
                return fetch_profile_by_user_jwt(token, sb_url, sb_anon), None
            except Exception:
                return None, "Invalid or expired session token"

        def do_OPTIONS(self) -> None:
            self._send_json(200, {"ok": True})

        def do_GET(self) -> None:
            if self.path.startswith("/api/entitlement"):
                profile, err = self._auth_profile()
                if err:
                    self._send_json(401, {"error": err})
                    return
                self._send_json(200, build_user_entitlement(profile))
                return
            self._send_json(404, {"error": "Not found"})

        def do_POST(self) -> None:
            if self.path.startswith("/api/scan/filter"):
                profile, err = self._auth_profile()
                if err:
                    self._send_json(401, {"error": err})
                    return
                length = int(self.headers.get("Content-Length", "0") or "0")
                raw = self.rfile.read(min(length, 512_000))
                try:
                    data = json.loads(raw.decode("utf-8"))
                except json.JSONDecodeError:
                    self._send_json(400, {"error": "Invalid JSON"})
                    return
                patterns = data.get("patterns") if isinstance(data, dict) else []
                self._send_json(200, filter_ai_patterns(profile, patterns if isinstance(patterns, list) else []))
                return
            self._send_json(404, {"error": "Not found"})

    host = os.environ.get("TIER_API_HOST", "127.0.0.1").strip() or "127.0.0.1"
    print(f"GenZ Forex Tier API berjalan di http://{host}:{port}")
    HTTPServer((host, port), Handler).serve_forever()


def main() -> None:
    parser = argparse.ArgumentParser(description="GenZ Forex Tier Engine (Python)")
    parser.add_argument("--export-policy", action="store_true", help="Tulis data/tier_policy.json (tanpa data pribadi)")
    parser.add_argument("--self-test", action="store_true", help="Jalankan uji logika seluruh tier & 9 pola AI")
    parser.add_argument("--check-email", type=str, help="Cek paket aktif 1 akun dari Supabase (butuh env SERVICE_ROLE_KEY)")
    parser.add_argument("--serve", action="store_true", help="Jalankan HTTP API verifikasi JWT & filter pola AI")
    parser.add_argument("--port", type=int, default=8787, help="Port untuk --serve")
    args = parser.parse_args()

    ran = False
    if args.export_policy:
        export_policy_json()
        ran = True
    if args.self_test:
        run_self_test()
        ran = True
    if args.check_email:
        print(json.dumps(get_user_entitlement_by_email(args.check_email), ensure_ascii=False, indent=2))
        ran = True
    if args.serve:
        start_api_server(args.port)
        ran = True
    if not ran:
        export_policy_json()
        run_self_test()


if __name__ == "__main__":
    main()
