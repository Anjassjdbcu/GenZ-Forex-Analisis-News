"""Asisten Otomatis: membaca GitHub Issues, menganalisis bug, dan membuat repair brief."""
from __future__ import annotations

import json
import os
import re
import urllib.request
from pathlib import Path
from typing import Any

BRIEF_PATH = Path(".auto_engineer_brief.json")


def _gh_request(method: str, url: str, token: str, payload: dict[str, Any] | None = None) -> Any:
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "User-Agent": "genz-forex-auto-engineer",
            "Content-Type": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        raw = resp.read().decode("utf-8")
        return json.loads(raw) if raw.strip() else {}


def analyze_issue(issue: dict[str, Any]) -> dict[str, Any]:
    title = str(issue.get("title") or "")
    body = str(issue.get("body") or "")
    blob = f"{title}\n{body}"
    low = blob.lower()

    actions: list[str] = []
    if any(k in low for k in ("cache_key", "cache", "stale", "v26", "v27", "versi")):
        actions.append("sync_cache_key")
        actions.append("bump_index_versions")
    if any(k in low for k in ("anc 24/7", "spam", "full story", "invalid_json", "json", "nemotron_family")):
        actions.append("rust_guard_fix")
    if any(k in low for k in ("syntax", "node --check", "py_compile", "cargo")):
        actions.append("verify_only")

    files = sorted(set(re.findall(r"(?:js|backend|rust|data)/[A-Za-z0-9_./-]+\.(?:js|py|rs|json|toml)", blob)))
    return {
        "number": issue["number"],
        "title": title,
        "files": files,
        "actions": sorted(set(actions)) or ["rust_guard_fix", "verify_only"],
    }


def collect_issues() -> dict[str, Any]:
    repo = os.getenv("GITHUB_REPOSITORY", "").strip()
    token = os.getenv("GITHUB_TOKEN", "").strip()
    if not repo or not token:
        brief = {"repo": repo, "issues": [], "note": "GITHUB_REPOSITORY/GITHUB_TOKEN kosong (mode lokal)"}
        BRIEF_PATH.write_text(json.dumps(brief, indent=2), encoding="utf-8")
        return brief

    url = f"https://api.github.com/repos/{repo}/issues?state=open&per_page=20"
    raw_issues = _gh_request("GET", url, token)
    real_issues = [it for it in raw_issues if "pull_request" not in it]
    analyzed = [analyze_issue(it) for it in real_issues]
    brief = {"repo": repo, "issues": analyzed}
    BRIEF_PATH.write_text(json.dumps(brief, indent=2), encoding="utf-8")
    return brief


def comment_and_close(repo: str, token: str, number: int, comment: str, close: bool) -> None:
    _gh_request(
        "POST",
        f"https://api.github.com/repos/{repo}/issues/{number}/comments",
        token,
        {"body": comment},
    )
    if close:
        _gh_request(
            "PATCH",
            f"https://api.github.com/repos/{repo}/issues/{number}",
            token,
            {"state": "closed", "state_reason": "completed"},
        )


def open_or_update_issue(repo: str, token: str, title: str, body: str) -> None:
    url = f"https://api.github.com/repos/{repo}/issues?state=open&per_page=20"
    existing = [it for it in _gh_request("GET", url, token) if "pull_request" not in it and it.get("title") == title]
    if existing:
        _gh_request(
            "POST",
            f"https://api.github.com/repos/{repo}/issues/{existing[0]['number']}/comments",
            token,
            {"body": body},
        )
    else:
        _gh_request(
            "POST",
            f"https://api.github.com/repos/{repo}/issues",
            token,
            {"title": title, "body": body, "labels": ["auto-engineer", "needs-review"]},
        )


if __name__ == "__main__":
    result = collect_issues()
    print(json.dumps(result, indent=2))
