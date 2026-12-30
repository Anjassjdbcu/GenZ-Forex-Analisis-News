#!/usr/bin/env python3
from __future__ import annotations

import json
import pathlib
import re
import sys
from typing import Any

ROOT = pathlib.Path(__file__).resolve().parent.parent

NEUTRAL_DISPLAY_NAME = "Trader"
NEUTRAL_HANDLE = "@trader"
NEUTRAL_ACCOUNT_ID = "-"
NEUTRAL_JOINED = "-"
NEUTRAL_HERO_BADGE = "FREE ACCESS"
PROFILE_STORAGE_KEY_PREFIX = "gfxc_profil_v1__"

PROFILE_CACHE_KEYS = [
    "genz_profile_cache",
    "gfxc_profil_v1",
    "gfxc_user_profile_v1",
    "gf_user_email",
    "gf_active_plan",
    "gf_welcome_username",
    "gf_username",
    "trader_username",
    "username",
]


def profile_storage_key_for(user_id: str, email: str) -> str:
    raw = (user_id or "").strip().lower() or (email or "").strip().lower()
    sanitized = re.sub(r"[^a-z0-9._@-]+", "_", raw)
    return f"{PROFILE_STORAGE_KEY_PREFIX}{sanitized}" if sanitized.strip("_") else ""


def is_synthetic_passkey_id(pid: str) -> bool:
    return (pid or "").strip().lower() == "pk-default"


def is_developer_role(role: str) -> bool:
    return (role or "").strip().lower() in ("developer", "dev")


def format_account_id(user_id: str) -> str:
    cleaned = "".join(ch for ch in (user_id or "") if ch.isascii() and ch.isalnum())[:5]
    return f"GZ-{cleaned.upper()}" if cleaned else NEUTRAL_ACCOUNT_ID


def cache_matches_session(session_id: str, session_email: str, cache_id: str, cache_email: str) -> bool:
    sid, cid = (session_id or "").strip(), (cache_id or "").strip()
    if sid and cid:
        return sid.lower() == cid.lower()
    semail, cemail = (session_email or "").strip(), (cache_email or "").strip()
    if semail and cemail:
        return semail.lower() == cemail.lower()
    return False


def _is_stale_dev_label(val: str) -> bool:
    return (val or "").strip().lstrip("@").lower() in ("developer", "developer gfx")


def _email_local(email: str) -> str:
    head = (email or "").strip().split("@", 1)[0]
    return "".join(ch for ch in head if ch.isascii() and (ch.isalnum() or ch in "._-"))


def resolve_profile_view(data: dict[str, Any]) -> dict[str, Any]:
    role = str(data.get("role", ""))
    user_id = str(data.get("user_id", ""))
    email = str(data.get("email", ""))
    username = str(data.get("username", "")).strip()
    full_name = str(data.get("full_name", "")).strip()
    plan = str(data.get("plan", "")).strip().lower()
    is_vip = bool(data.get("is_vip", False))
    is_pro = bool(data.get("is_pro", False))
    cache_user_id = str(data.get("cache_user_id", ""))
    cache_email = str(data.get("cache_email", ""))

    is_dev = is_developer_role(role)
    has_cache_meta = bool(cache_user_id.strip() or cache_email.strip())
    cache_ok = cache_matches_session(user_id, email, cache_user_id, cache_email)
    trust_plan = (not has_cache_meta) or cache_ok

    raw_name = username or full_name
    clean_name = "" if (not is_dev and _is_stale_dev_label(raw_name)) else raw_name
    local = _email_local(email)

    display_name = clean_name or ("Developer" if is_dev else (local or NEUTRAL_DISPLAY_NAME))
    clean_handle = "" if (not is_dev and _is_stale_dev_label(username)) else username
    if clean_handle:
        handle = clean_handle if clean_handle.startswith("@") else f"@{clean_handle}"
    elif is_dev:
        handle = "@Developer"
    elif local:
        handle = f"@{local}"
    else:
        handle = NEUTRAL_HANDLE

    plan_lc = plan if trust_plan else ""
    vip_flag = trust_plan and is_vip
    pro_flag = trust_plan and is_pro

    if is_dev:
        hero_badge, role_tier = "DEVELOPER VIP", "developer"
    elif vip_flag or any(k in plan_lc for k in ("vip", "ultimate", "elite")):
        hero_badge, role_tier = "VIP ACCESS", "vip"
    elif pro_flag or any(k in plan_lc for k in ("pro", "premium")):
        hero_badge, role_tier = "PRO ACCESS", "pro"
    elif any(k in plan_lc for k in ("basic", "starter")):
        hero_badge, role_tier = "BASIC ACCESS", "basic"
    else:
        hero_badge, role_tier = NEUTRAL_HERO_BADGE, "free"

    return {
        "is_dev": is_dev,
        "cache_matches_user": cache_ok,
        "display_name": display_name,
        "handle": handle,
        "account_id": format_account_id(user_id),
        "hero_title": f"{display_name.upper()} • ELITE PRO TERMINAL",
        "hero_badge": hero_badge,
        "subtitle": "Developer GFX" if is_dev else "",
        "joined": NEUTRAL_JOINED,
        "phone": "",
        "role_tier": role_tier,
    }


def _read(rel: str) -> str:
    return (ROOT / rel).read_text(encoding="utf-8")


def check_parity() -> dict[str, Any]:
    checks: list[dict[str, Any]] = []
    add = lambda name, ok, detail="": checks.append({"check": name, "ok": bool(ok), "detail": detail})

    core_lib = _read("rust/gfxc-core/src/lib.rs")
    core_prof = _read("rust/gfxc-core/src/profile.rs")
    wasm_lib = _read("rust/gfxc-wasm/src/lib.rs")
    index_html = _read("index.html")
    profil_js = _read("Profil.js")
    ui_js = _read("js/ui-ux-pro-max.js")
    banner_js = _read("js/welcome-banner-3d.js")
    bridge_js = _read("js/app-bridge.js")
    auth_js = _read("js/modules/auth-login.js")

    add("core_mod_profile", "pub mod profile;" in core_lib)
    add("core_scoped_storage_prefix", "PROFILE_STORAGE_KEY_PREFIX" in core_prof and PROFILE_STORAGE_KEY_PREFIX in core_prof)
    add("wasm_exports_profile", "pub fn resolve_profile_view_json" in wasm_lib and "pub fn profile_storage_keys_json" in wasm_lib)
    add("rust_neutral_constants", f'"{NEUTRAL_DISPLAY_NAME}"' in core_prof and f'"{NEUTRAL_HANDLE}"' in core_prof and f'"{NEUTRAL_HERO_BADGE}"' in core_prof)
    missing_rust = [k for k in PROFILE_CACHE_KEYS if f'"{k}"' not in core_prof]
    add("rust_cache_keys", not missing_rust, ",".join(missing_rust))
    missing_bridge = [k for k in PROFILE_CACHE_KEYS if f"'{k}'" not in bridge_js and f'"{k}"' not in bridge_js]
    add("bridge_clears_cache_keys", not missing_bridge, ",".join(missing_bridge))
    add("bridge_clears_scoped_prefix", PROFILE_STORAGE_KEY_PREFIX in bridge_js)
    add("bridge_no_blind_merge", "Object.assign({}, window.__GF_LAST_PROFILE__" not in bridge_js)
    add("auth_logout_regex_keys", "gf_active_plan" in auth_js and "gf_welcome_username" in auth_js)
    add("index_no_dev_static", "GZ-48CD6" not in index_html and ">DEVELOPER &bull;" not in index_html and ">Developer</span>" not in index_html)
    add("ui_no_dev_static", "GZ-48CD6" not in ui_js and ">DEVELOPER &bull;" not in ui_js and ">Developer</span>" not in ui_js and "if (titleEl && (rawName || isDev))" not in ui_js)
    add("banner_no_dev_fallback", '|| "Developer"' not in banner_js and not re.search(r'^\s*"Developer";', banner_js, re.M))
    add(
        "profil_no_dev_fallback",
        "Developer GFX" not in profil_js
        and '= "Developer";' not in profil_js
        and '= "@Developer";' not in profil_js
        and '"GZ-48CD6"' not in profil_js
        and "saved.twoFactor !== false" not in profil_js
        and "TECNO Spark 20 (Perangkat Ini)" not in profil_js,
    )
    add("profil_no_pk_default_seed", "Pengelola Kata Sandi Perangkat" not in profil_js and "12 Desember" not in profil_js)
    add("profil_scoped_storage_key", PROFILE_STORAGE_KEY_PREFIX in profil_js and "function __gfProfileStorageKey" in profil_js)
    add("profil_twofactor_uses_totp", "saved.totpEnabled === true" in profil_js)

    ok = all(c["ok"] for c in checks)
    add("profil_no_direct_unscoped_rw", 'getItem("gfxc_profil_v1")' not in profil_js and 'setItem("gfxc_profil_v1",' not in profil_js)
    add("profil_no_static_2fa_pill", ">2FA Aktif<" not in profil_js)
    return {"ok": ok, "total": len(checks), "failed": sum(not c["ok"] for c in checks), "checks": checks}


def self_test() -> int:
    v1 = resolve_profile_view({})
    assert not v1["is_dev"] and v1["display_name"] == "Trader" and v1["handle"] == "@trader"
    assert v1["account_id"] == "-" and v1["hero_badge"] == "FREE ACCESS" and not v1["subtitle"]

    v2 = resolve_profile_view({"user_id": "04619abc-1234", "email": "anjas017@example.com", "username": "@Developer", "full_name": "Developer", "role": "user"})
    assert v2["account_id"] == "GZ-04619" and v2["display_name"] == "anjas017" and v2["handle"] == "@anjas017" and v2["hero_badge"] == "FREE ACCESS"

    v3 = resolve_profile_view({"user_id": "48cd6fff", "role": "developer"})
    assert v3["is_dev"] and v3["display_name"] == "Developer" and v3["handle"] == "@Developer" and v3["hero_badge"] == "DEVELOPER VIP" and v3["subtitle"] == "Developer GFX"

    v4 = resolve_profile_view({"user_id": "user-b", "email": "b@example.com", "role": "user", "plan": "vip", "is_vip": True, "cache_user_id": "user-a", "cache_email": "a@example.com"})
    assert not v4["cache_matches_user"] and v4["hero_badge"] == "FREE ACCESS" and v4["role_tier"] == "free"

    v5 = resolve_profile_view({"user_id": "user-a", "email": "a@example.com", "role": "user", "plan": "pro", "cache_user_id": "user-a"})
    assert v5["cache_matches_user"] and v5["hero_badge"] == "PRO ACCESS" and v5["role_tier"] == "pro"

    assert format_account_id("---!!!") == "-" and format_account_id("ab-cd-ef") == "GZ-ABCDE"

    a = profile_storage_key_for("uid-alpha", "a@example.com")
    b = profile_storage_key_for("uid-beta", "b@example.com")
    assert a == "gfxc_profil_v1__uid-alpha" and b == "gfxc_profil_v1__uid-beta" and a != b
    assert profile_storage_key_for("", "") == ""
    assert is_synthetic_passkey_id("pk-default") and not is_synthetic_passkey_id("pk-1735550000000")
    print("OK: 8/8 self-test profile_engine.py lulus.")
    return 0


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        raise SystemExit(self_test())
    if "--check-parity" in sys.argv:
        res = check_parity()
        print(json.dumps(res, ensure_ascii=False, indent=2))
        raise SystemExit(0 if res["ok"] else 1)
    print(json.dumps(resolve_profile_view(json.loads(sys.argv[1] if len(sys.argv) > 1 else "{}")), ensure_ascii=False))
