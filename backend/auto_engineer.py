"""Engineer Otomatis: menerima brief dari issue_assistant, perbaiki deterministik, verifikasi ketat, rollback bila gagal."""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

from issue_assistant import BRIEF_PATH, collect_issues, comment_and_close, open_or_update_issue

GUARD_BIN = Path("rust/target/release/gfxc-guard")
BACKUP_DIR = Path(".auto_engineer_backup")
JS_TARGETS = [
    "js/modules/news-store.js",
    "js/modules/news-ai.js",
    "js/modules/news-carousel.js",
    "js/modules/gfxc-hybrid-engine.js",
    "js/news-2h-lock.js",
]


def _run(cmd: list[str], check: bool = False) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, text=True, capture_output=True, check=check)


def _backup(files: list[str]) -> None:
    if BACKUP_DIR.exists():
        shutil.rmtree(BACKUP_DIR)
    for f in files:
        p = Path(f)
        if p.exists():
            dest = BACKUP_DIR / f
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(p, dest)


def _restore() -> None:
    if not BACKUP_DIR.exists():
        return
    for src in BACKUP_DIR.rglob("*"):
        if src.is_file():
            rel = src.relative_to(BACKUP_DIR)
            shutil.copy2(src, rel)
    shutil.rmtree(BACKUP_DIR, ignore_errors=True)


def _sync_cache_key() -> list[str]:
    changes: list[str] = []
    store = Path("js/modules/news-store.js")
    if not store.exists():
        return changes
    m = re.search(r'gfxc_news_all_nvidia_cache_v(\d+)', store.read_text(encoding="utf-8"))
    if not m:
        return changes
    latest = m.group(1)
    for fn in ("js/modules/gfxc-hybrid-engine.js", "js/modules/news-carousel.js"):
        p = Path(fn)
        if not p.exists():
            continue
        txt = p.read_text(encoding="utf-8")
        ntxt = re.sub(
            r'(\|\|\s*["\']gfxc_news_all_nvidia_cache_v)\d+(["\'])',
            rf"\g<1>{latest}\g<2>",
            txt,
        )
        if ntxt != txt:
            p.write_text(ntxt, encoding="utf-8")
            changes.append(f"{fn}: CACHE_KEY -> v{latest}")
    return changes


def _bump_index_versions() -> list[str]:
    p = Path("index.html")
    if not p.exists():
        return []
    ts = str(int(time.time()))
    txt = p.read_text(encoding="utf-8")
    ntxt = re.sub(
        r'((?:js/news-2h-lock\.js|js/modules/(?:news-(?:store|ai|ui|carousel)|gfxc-hybrid-engine)\.js)\?v=)\d+',
        rf"\g<1>{ts}",
        txt,
    )
    if ntxt != txt:
        p.write_text(ntxt, encoding="utf-8")
        return [f"index.html: bump ?v={ts}"]
    return []


def _run_guard(mode: str) -> tuple[bool, dict]:
    if not GUARD_BIN.exists():
        _run(["cargo", "build", "--release", "--manifest-path", "rust/Cargo.toml", "-p", "gfxc-guard"])
    if not GUARD_BIN.exists():
        return False, {"ok": False, "error": "gfxc-guard binary tidak tersedia"}
    res = _run([str(GUARD_BIN), mode])
    try:
        data = json.loads(res.stdout or "{}")
    except json.JSONDecodeError:
        data = {"ok": False, "raw": res.stdout, "stderr": res.stderr}
    return res.returncode == 0, data


def _verify_all() -> tuple[bool, list[str]]:
    errors: list[str] = []
    # 1. Python syntax
    for pyf in sorted(Path("backend").glob("*.py")):
        r = _run([sys.executable, "-m", "py_compile", str(pyf)])
        if r.returncode != 0:
            errors.append(f"py_compile {pyf}: {r.stderr.strip()[:240]}")
    # 2. JS syntax
    if shutil.which("node"):
        for jsf in JS_TARGETS:
            if Path(jsf).exists():
                r = _run(["node", "--check", jsf])
                if r.returncode != 0:
                    errors.append(f"node --check {jsf}: {r.stderr.strip()[:240]}")
    # 3. Rust check
    if shutil.which("cargo"):
        r = _run(["cargo", "check", "--manifest-path", "rust/Cargo.toml", "-p", "gfxc-guard"])
        if r.returncode != 0:
            errors.append(f"cargo check gfxc-guard: {r.stderr.strip()[:240]}")
    # 4. Rust guard scan
    g_ok, g_data = _run_guard("scan")
    if not g_ok:
        errors.append(f"gfxc-guard scan gagal: {json.dumps(g_data.get('findings', []))[:300]}")
    return len(errors) == 0, errors


def main() -> int:
    brief = collect_issues()
    repo = os.getenv("GITHUB_REPOSITORY", "").strip()
    token = os.getenv("GITHUB_TOKEN", "").strip()
    dry_run = "--dry-run" in sys.argv

    backup_list = [
        *JS_TARGETS,
        "index.html",
        "data/nemotron_family.json",
        "data/latest_news.json",
        "data/news.json",
    ]
    _backup(backup_list)

    applied: list[str] = []
    g_ok, g_data = _run_guard("fix")
    applied.extend(g_data.get("fixed", []))
    applied.extend(_sync_cache_key())
    if applied:
        applied.extend(_bump_index_versions())

    ok, errors = _verify_all()
    if not ok:
        _restore()
        print("AUTO_ENGINEER_ROLLBACK")
        print("\n".join(errors))
        if repo and token and not dry_run:
            body = "Auto-Engineer melakukan **rollback aman** karena verifikasi ketat belum 100% lulus:\n\n" + "\n".join(
                f"- `{e}`" for e in errors
            )
            open_or_update_issue(repo, token, "[Auto-Engineer] Verifikasi gagal - perlu review", body)
            for it in brief.get("issues", []):
                comment_and_close(
                    repo,
                    token,
                    it["number"],
                    "Asisten & Engineer otomatis sudah mencoba perbaikan, namun verifikasi gagal sehingga perubahan di-rollback. Detail:\n\n"
                    + "\n".join(f"- `{e}`" for e in errors),
                    close=False,
                )
        return 1

    shutil.rmtree(BACKUP_DIR, ignore_errors=True)
    if BRIEF_PATH.exists():
        BRIEF_PATH.unlink()

    print("AUTO_ENGINEER_VERIFIED_OK")
    for line in applied:
        print("FIXED:", line)

    if repo and token and not dry_run and brief.get("issues"):
        summary = "\n".join(f"- {a}" for a in applied) if applied else "- Tidak ada drift baru; seluruh verifikasi hijau."
        for it in brief["issues"]:
            comment_and_close(
                repo,
                token,
                it["number"],
                f"Ditangani otomatis oleh Asisten & Engineer (Rust + Python) dan lolos seluruh gerbang verifikasi:\n\n{summary}",
                close=True,
            )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
