#!/usr/bin/env python3
"""
GenZ Forex — BSC BEP-20 Payment & Entitlement Auto-Engine (Python)

Mode CLI:
  python3 backend/payment_engine.py --self-test
  python3 backend/payment_engine.py --check-parity
  python3 backend/payment_engine.py --verify --plan pro --tx-hash 0x... --wallet 0x...
"""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import re
import sys
import time
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parent.parent
RUST_PAYMENT_PATH = ROOT / "rust" / "gfxc-core" / "src" / "payment.rs"
EDGE_FN_PATH = ROOT / "supabase" / "functions" / "verify-payment" / "index.ts"
POLICY_PATH = ROOT / "data" / "tier_policy.json"

USDT_BEP20_CONTRACT = "0x55d398326f99059ff775485246999027b3197955"
TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"
MIN_CONFIRMATIONS = 3
WEI_PER_CENT = 10_000_000_000_000_000
THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000

PLAN_ORDER: Dict[str, int] = {"pemula": 1, "pro": 2, "eksklusif": 3}
PLAN_PRICES_CENTS: Dict[str, int] = {"pemula": 164, "pro": 1630, "eksklusif": 2988}
PLAN_ENTITLEMENTS: Dict[str, Dict[str, Any]] = {
    "pemula": {"scanner_enabled": False, "scanner_mode": "locked", "allowed_patterns": []},
    "pro": {"scanner_enabled": True, "scanner_mode": "standard", "allowed_patterns": ["SNR", "SND"]},
    "eksklusif": {
        "scanner_enabled": True,
        "scanner_mode": "fast",
        "allowed_patterns": ["FVG", "SNR", "SND", "+OB", "-OB", "RBS", "SBR", "BOS", "CHoCH"],
    },
}

DEFAULT_BSC_RPCS: List[str] = [
    "https://bsc-dataseed1.binance.org",
    "https://bsc-dataseed2.binance.org",
    "https://bsc-dataseed3.binance.org",
]

TX_HASH_RE = re.compile(r"^0x[a-f0-9]{64}$")
ADDR_RE = re.compile(r"^0x[a-f0-9]{40}$")
HEX_U128_RE = re.compile(r"^0x[a-f0-9]{1,64}$")
HEX_U64_RE = re.compile(r"^0x[a-f0-9]{1,16}$")


def normalize_plan(plan: str) -> Optional[str]:
    p = str(plan or "").strip().lower()
    return p if p in PLAN_PRICES_CENTS else None


def normalize_tx_hash(tx_hash: str) -> Optional[str]:
    h = str(tx_hash or "").strip().lower()
    return h if TX_HASH_RE.match(h) else None


def normalize_address(addr: str) -> Optional[str]:
    a = str(addr or "").strip().lower()
    return a if ADDR_RE.match(a) else None


def expected_wei(plan: str) -> int:
    return PLAN_PRICES_CENTS[plan] * WEI_PER_CENT


def format_wei_to_usdt(wei: int) -> str:
    whole = wei // (10**18)
    frac = str(wei % (10**18)).zfill(18).rstrip("0")
    if len(frac) < 2:
        frac = frac.ljust(2, "0")
    return f"{whole}.{frac}"


def parse_hex_int(value: str, pattern: re.Pattern[str]) -> Optional[int]:
    s = str(value or "").strip().lower()
    return int(s, 16) if pattern.match(s) else None


def topic_matches_wallet(topic: str, wallet: str) -> bool:
    t = str(topic or "").strip().lower()
    w = normalize_address(wallet)
    if not w or len(t) != 66 or not t.startswith("0x"):
        return False
    return t[2:26] == "0" * 24 and t[26:] == w[2:]


def build_entitlement(plan: str, expires_at_ms: int, is_renewal: bool = False) -> Dict[str, Any]:
    spec = PLAN_ENTITLEMENTS[plan]
    return {
        "tier": plan,
        "chart_unlocked": True,
        "scanner_enabled": spec["scanner_enabled"],
        "scanner_mode": spec["scanner_mode"],
        "allowed_patterns": list(spec["allowed_patterns"]),
        "expires_at_ms": expires_at_ms,
        "is_renewal": is_renewal,
    }


def verify_bep20_receipt(
    plan_raw: str,
    tx_hash_raw: str,
    owner_wallet_raw: str,
    status_hex: str,
    tx_block_hex: str,
    latest_block_hex: str,
    logs: List[Dict[str, Any]],
    now_ms: Optional[int] = None,
    current_tier: Optional[str] = None,
    current_expires_ms: Optional[int] = None,
    min_confirmations: int = MIN_CONFIRMATIONS,
) -> Dict[str, Any]:
    now = int(now_ms if now_ms is not None else time.time() * 1000)
    plan = normalize_plan(plan_raw)
    if not plan:
        return {"ok": False, "code": "INVALID_PLAN", "message": "Paket tidak dikenali."}
    tx_hash = normalize_tx_hash(tx_hash_raw)
    if not tx_hash:
        return {"ok": False, "code": "INVALID_TX", "message": "TXID wajib diawali 0x dan 66 karakter hex."}
    owner = normalize_address(owner_wallet_raw)
    if not owner:
        return {"ok": False, "code": "OWNER_WALLET_MISSING", "message": "Wallet penerima belum valid."}

    cur = normalize_plan(current_tier or "")
    cur_exp = int(current_expires_ms or 0)
    if cur and cur_exp > now and PLAN_ORDER[plan] < PLAN_ORDER[cur]:
        return {
            "ok": False,
            "code": "DOWNGRADE_BLOCKED",
            "message": f"Paket {cur.upper()} masih aktif; downgrade ke {plan.upper()} ditolak.",
        }

    if str(status_hex or "").strip().lower() != "0x1":
        return {"ok": False, "code": "TX_FAILED", "message": "Transaksi gagal / reverted di jaringan BSC."}

    tx_block = parse_hex_int(tx_block_hex, HEX_U64_RE)
    latest_block = parse_hex_int(latest_block_hex, HEX_U64_RE)
    if tx_block is None or latest_block is None:
        return {"ok": False, "code": "BLOCK_INVALID", "message": "Nomor blok BSC tidak valid."}

    confirmations = (latest_block - tx_block + 1) if latest_block >= tx_block else 0
    if confirmations < max(1, min_confirmations):
        return {
            "ok": False,
            "code": "WAIT_CONFIRMATIONS",
            "retryable": True,
            "confirmations": confirmations,
            "required_confirmations": max(1, min_confirmations),
            "message": f"Konfirmasi blok baru {confirmations}/{max(1, min_confirmations)}.",
        }

    received_wei = 0
    matching_logs = 0
    for log in logs or []:
        if not isinstance(log, dict) or bool(log.get("removed", False)):
            continue
        if str(log.get("address") or "").strip().lower() != USDT_BEP20_CONTRACT:
            continue
        topics = log.get("topics") or []
        if not isinstance(topics, list) or len(topics) < 3:
            continue
        if str(topics[0] or "").strip().lower() != TRANSFER_TOPIC:
            continue
        if not topic_matches_wallet(str(topics[2]), owner):
            continue
        amount = parse_hex_int(str(log.get("data") or ""), HEX_U128_RE)
        if amount is None or amount <= 0:
            continue
        received_wei += amount
        matching_logs += 1

    if matching_logs == 0:
        return {
            "ok": False,
            "code": "NO_MATCHING_TRANSFER",
            "message": "Tidak ditemukan transfer USDT BEP-20 ke wallet tujuan.",
        }

    need_wei = expected_wei(plan)
    if received_wei < need_wei:
        shortfall = need_wei - received_wei
        return {
            "ok": False,
            "code": "AMOUNT_INSUFFICIENT",
            "expected_wei": str(need_wei),
            "received_wei": str(received_wei),
            "shortfall_wei": str(shortfall),
            "received_usdt": format_wei_to_usdt(received_wei),
            "message": f"Nominal kurang {format_wei_to_usdt(shortfall)} USDT.",
        }

    is_renewal = bool(cur and cur == plan and cur_exp > now)
    base_ms = cur_exp if is_renewal else now
    expires_at_ms = base_ms + THIRTY_DAYS_MS
    return {
        "ok": True,
        "code": "VERIFIED",
        "tx_hash": tx_hash,
        "plan_id": plan,
        "confirmations": confirmations,
        "matching_logs": matching_logs,
        "received_wei": str(received_wei),
        "expected_wei": str(need_wei),
        "received_usdt": format_wei_to_usdt(received_wei),
        "entitlement": build_entitlement(plan, expires_at_ms, is_renewal=is_renewal),
        "message": f"Pembayaran {format_wei_to_usdt(received_wei)} USDT terverifikasi. Paket {plan.upper()} aktif.",
    }


def _single_rpc(url: str, method: str, params: List[Any], timeout_s: float) -> Tuple[bool, Any, str]:
    payload = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json", "User-Agent": "GenZForex-PaymentEngine/1.0"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout_s) as resp:
            data = json.loads(resp.read().decode("utf-8", errors="replace"))
            if not isinstance(data, dict) or data.get("error") or "result" not in data:
                return False, None, f"{url}: invalid RPC result"
            return True, data["result"], ""
    except Exception as exc:
        return False, None, f"{url}: {exc}"


def rpc_call_parallel(
    method: str,
    params: Optional[List[Any]] = None,
    endpoints: Optional[List[str]] = None,
    timeout_s: float = 5.5,
) -> Any:
    env_primary = (os.environ.get("BSC_RPC_URL") or "").strip()
    env_extra = [
        s.strip()
        for s in (os.environ.get("BSC_RPC_FALLBACKS") or "").split(",")
        if s.strip().startswith("https://")
    ]
    merged: List[str] = []
    for u in ([env_primary] if env_primary.startswith("https://") else []) + env_extra + (endpoints or DEFAULT_BSC_RPCS):
        if u and u not in merged:
            merged.append(u)

    is_receipt = method == "eth_getTransactionReceipt"
    errors: List[str] = []
    saw_null = False
    pool = concurrent.futures.ThreadPoolExecutor(max_workers=len(merged))
    try:
        futs = [pool.submit(_single_rpc, url, method, params or [], timeout_s) for url in merged]
        for fut in concurrent.futures.as_completed(futs):
            ok, result, err = fut.result()
            if not ok:
                errors.append(err)
                continue
            if is_receipt and result is None:
                saw_null = True
                continue
            return result
    finally:
        pool.shutdown(wait=False, cancel_futures=True)

    if is_receipt and saw_null:
        return None
    raise RuntimeError("Semua RPC BSC gagal: " + "; ".join(errors[:4]))


def check_parity() -> Dict[str, Any]:
    report: Dict[str, Any] = {"ok": True, "checks": []}

    def record(name: str, passed: bool, detail: str = "") -> None:
        report["checks"].append({"check": name, "ok": passed, "detail": detail})
        if not passed:
            report["ok"] = False

    if RUST_PAYMENT_PATH.exists():
        rs = RUST_PAYMENT_PATH.read_text(encoding="utf-8")
        record("rust_contract", USDT_BEP20_CONTRACT in rs.lower(), USDT_BEP20_CONTRACT)
        record("rust_topic", TRANSFER_TOPIC in rs.lower(), TRANSFER_TOPIC[:18] + "...")
        record("rust_min_conf", f"MIN_CONFIRMATIONS: u64 = {MIN_CONFIRMATIONS};" in rs, str(MIN_CONFIRMATIONS))
        for tier, cents in PLAN_PRICES_CENTS.items():
            record(f"rust_price_{tier}", f"Self::{tier.capitalize()} => {cents}" in rs, f"{tier}={cents}")
    else:
        record("rust_file_exists", False, str(RUST_PAYMENT_PATH))

    if EDGE_FN_PATH.exists():
        ts = EDGE_FN_PATH.read_text(encoding="utf-8")
        record("edge_contract", USDT_BEP20_CONTRACT in ts.lower(), USDT_BEP20_CONTRACT)
        record("edge_topic", TRANSFER_TOPIC in ts.lower(), TRANSFER_TOPIC[:18] + "...")
        record("edge_min_conf", f"const MIN_CONFIRMATIONS = {MIN_CONFIRMATIONS};" in ts, str(MIN_CONFIRMATIONS))
        for tier, cents in PLAN_PRICES_CENTS.items():
            record(f"edge_price_{tier}", f"{tier}: {cents}n" in ts.lower(), f"{tier}={cents}n")
    else:
        record("edge_file_exists", False, str(EDGE_FN_PATH))

    if POLICY_PATH.exists():
        pol = json.loads(POLICY_PATH.read_text(encoding="utf-8"))
        tiers = pol.get("tiers", {})
        for tier, spec in PLAN_ENTITLEMENTS.items():
            t = tiers.get(tier, {})
            matched = (
                t.get("chart_unlocked") is True
                and t.get("scanner_enabled") == spec["scanner_enabled"]
                and t.get("scanner_mode") == spec["scanner_mode"]
                and t.get("allowed_patterns") == spec["allowed_patterns"]
            )
            record(f"policy_{tier}", matched, json.dumps(t.get("allowed_patterns")))
    else:
        record("policy_file_exists", False, str(POLICY_PATH))

    return report


def run_self_test() -> None:
    tx = "0x" + "a1" * 32
    owner = "0x" + "b2" * 20
    owner_topic = "0x" + ("0" * 24) + owner[2:]
    sender_topic = "0x" + ("0" * 24) + ("c3" * 20)
    now = 1_798_514_000_000

    def mk_log(wei: int, addr: str = USDT_BEP20_CONTRACT, removed: bool = False, to_topic: str = owner_topic) -> Dict[str, Any]:
        return {"address": addr, "topics": [TRANSFER_TOPIC, sender_topic, to_topic], "data": f"0x{wei:064x}", "removed": removed}

    r1 = verify_bep20_receipt("pro", tx.upper(), owner, "0x1", "0x100", "0x102", [mk_log(expected_wei("pro"))], now_ms=now)
    assert r1["ok"] and r1["confirmations"] == 3 and r1["received_usdt"] == "16.30"
    assert r1["entitlement"]["allowed_patterns"] == ["SNR", "SND"]

    r2 = verify_bep20_receipt("pro", tx, owner, "0x1", "0x100", "0x102", [mk_log(expected_wei("pro") - 1)], now_ms=now)
    assert not r2["ok"] and r2["code"] == "AMOUNT_INSUFFICIENT" and r2["shortfall_wei"] == "1"

    r3 = verify_bep20_receipt("pro", tx, owner, "0x1", "0x100", "0x102", [mk_log(expected_wei("pro"), addr="0x" + "0" * 36 + "dead")], now_ms=now)
    assert not r3["ok"] and r3["code"] == "NO_MATCHING_TRANSFER"

    r4 = verify_bep20_receipt("pro", tx, owner, "0x1", "0x100", "0x102", [mk_log(expected_wei("pro"), removed=True)], now_ms=now)
    assert not r4["ok"] and r4["code"] == "NO_MATCHING_TRANSFER"

    r5 = verify_bep20_receipt("pro", tx, owner, "0x1", "0x100", "0x102", [mk_log(10_000_000_000_000_000_000), mk_log(6_300_000_000_000_000_000)], now_ms=now)
    assert r5["ok"] and r5["matching_logs"] == 2 and r5["received_usdt"] == "16.30"

    r6 = verify_bep20_receipt("pemula", tx, owner, "0x1", "0x100", "0x101", [mk_log(expected_wei("pemula"))], now_ms=now)
    assert not r6["ok"] and r6["code"] == "WAIT_CONFIRMATIONS" and r6.get("retryable") is True

    r7 = verify_bep20_receipt("pemula", tx, owner, "0x1", "0x100", "0x102", [mk_log(expected_wei("pemula"))], now_ms=now, current_tier="eksklusif", current_expires_ms=now + 10_000)
    assert not r7["ok"] and r7["code"] == "DOWNGRADE_BLOCKED"

    fut = now + 500_000
    r8 = verify_bep20_receipt("eksklusif", tx, owner, "0x1", "0x100", "0x102", [mk_log(expected_wei("eksklusif"))], now_ms=now, current_tier="eksklusif", current_expires_ms=fut)
    assert r8["ok"] and r8["entitlement"]["is_renewal"] is True and r8["entitlement"]["expires_at_ms"] == fut + THIRTY_DAYS_MS and len(r8["entitlement"]["allowed_patterns"]) == 9

    bad_topic = "0x" + ("0" * 23) + "a" + owner[2:]
    r9 = verify_bep20_receipt("pro", tx, owner, "0x1", "0x100", "0x102", [mk_log(expected_wei("pro"), to_topic=bad_topic)], now_ms=now)
    assert not r9["ok"] and r9["code"] == "NO_MATCHING_TRANSFER"

    assert format_wei_to_usdt(expected_wei("pemula") - 1) == "1.639999999999999999"
    assert format_wei_to_usdt(expected_wei("eksklusif")) == "29.88"
    print("OK: 10/10 self-test payment_engine.py lulus.")


def main() -> None:
    parser = argparse.ArgumentParser(description="GenZ Forex BSC Payment & Entitlement Engine")
    parser.add_argument("--self-test", action="store_true", help="Jalankan uji logika verifikasi BEP-20")
    parser.add_argument("--check-parity", action="store_true", help="Cek sinkronisasi vs Rust, Edge Function, dan tier_policy.json")
    parser.add_argument("--verify", action="store_true", help="Verifikasi 1 TXID langsung ke BSC multi-RPC paralel")
    parser.add_argument("--plan", type=str, default="pro", help="pemula | pro | eksklusif")
    parser.add_argument("--tx-hash", type=str, default="", help="TXID BSC 0x...")
    parser.add_argument("--wallet", type=str, default="", help="Wallet penerima owner 0x...")
    args = parser.parse_args()

    ran = False
    if args.self_test:
        run_self_test()
        ran = True
    if args.check_parity:
        rep = check_parity()
        print(json.dumps(rep, indent=2, ensure_ascii=False))
        ran = True
        if not rep["ok"]:
            sys.exit(1)
    if args.verify:
        if not args.tx_hash or not args.wallet:
            parser.error("--verify membutuhkan --tx-hash dan --wallet")
        norm_tx = normalize_tx_hash(args.tx_hash)
        if not norm_tx:
            print(json.dumps({"ok": False, "code": "INVALID_TX", "message": "Format TXID tidak valid."}))
            sys.exit(1)
        receipt = rpc_call_parallel("eth_getTransactionReceipt", [norm_tx])
        if receipt is None:
            print(json.dumps({"ok": False, "code": "WAIT_CONFIRMATIONS", "retryable": True, "message": "TXID belum masuk blok BSC."}))
            sys.exit(0)
        latest_hex = rpc_call_parallel("eth_blockNumber", [])
        res = verify_bep20_receipt(
            args.plan,
            norm_tx,
            args.wallet,
            str(receipt.get("status") or ""),
            str(receipt.get("blockNumber") or ""),
            str(latest_hex or ""),
            receipt.get("logs") or [],
        )
        print(json.dumps(res, indent=2, ensure_ascii=False))
        ran = True
    if not ran:
        run_self_test()


if __name__ == "__main__":
    main()
