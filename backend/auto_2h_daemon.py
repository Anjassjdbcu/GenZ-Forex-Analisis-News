#!/usr/bin/env python3
import subprocess
import time
from datetime import datetime, timezone, timedelta
from pathlib import Path

WIB = timezone(timedelta(hours=7))
ROOT = Path(__file__).resolve().parent.parent

def seconds_until_next_2h_slot() -> int:
    now = datetime.now(WIB)
    next_hour = ((now.hour // 2) + 1) * 2
    target = now.replace(hour=0, minute=5, second=0, microsecond=0) + timedelta(hours=next_hour)
    return max(30, int((target - now).total_seconds()))

def sync_and_push():
    subprocess.run(["python3", str(ROOT / "backend" / "news_pipeline.py")], cwd=ROOT, check=False)
    subprocess.run(["git", "add", "data/nemotron_family.json", "data/latest_news.json", "data/news.json"], cwd=ROOT, check=False)
    diff = subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=ROOT)
    if diff.returncode != 0:
        msg = f"chore(news): auto-update 2h [{datetime.now(WIB).strftime('%Y-%m-%d %H:%M WIB')}]"
        subprocess.run(["git", "commit", "-m", msg], cwd=ROOT, check=False)
        subprocess.run(["git", "-c", "http.lowSpeedLimit=1000", "-c", "http.lowSpeedTime=15", "push", "origin", "main"], cwd=ROOT, check=False)

if __name__ == "__main__":
    while True:
        time.sleep(seconds_until_next_2h_slot())
        sync_and_push()
