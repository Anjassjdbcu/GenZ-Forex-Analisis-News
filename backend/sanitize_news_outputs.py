"""Sanitasi akhir untuk seluruh JSON berita GenZ FOREX sebelum dipublish."""
import datetime as _dt
import importlib.util
import json
import re as _re
from pathlib import Path

SKIP_KEYS = {
    "url", "link", "href", "id", "uid", "model", "model_id", "repo", "slug",
    "key", "slot_key", "updated_at_wib", "generatedAtTs", "published_at",
    "publish_ed_wib", "version", "source_url", "image", "icon", "avatar",
    "endpoint", "file", "path",
}

def _load_anti_slop_sanitizer():
    asp = Path(__file__).with_name("anti_slop.py")
    if not asp.exists():
        return None
    spec = importlib.util.spec_from_file_location("_gfxc_anti_slop_runtime", str(asp))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return getattr(mod, "sanitize_news_facts", None)

def _detect_month(obj):
    if isinstance(obj, dict):
        for k in ("slot_key", "updated_at_wib", "slot_label"):
            m = _re.search(r"20\d{2}-(\d{2})-\d{2}", str(obj.get(k) or ""))
            if m:
                return int(m.group(1))
    return (_dt.datetime.now(_dt.timezone.utc) + _dt.timedelta(hours=7)).month

def clean_text_extra(text, ref_month, base_fn=None):
    if not isinstance(text, str) or not text:
        return text
    if text.startswith(("http://", "https://")) or _re.match(r"^[a-z0-9_.-]+/[a-z0-9_.-]+$", text):
        return text
    s = base_fn(text, ref_month=ref_month) if base_fn else text
    s = _re.sub(r"^\s*Hasil\s+Rangkuman\s*[•·:\-]\s*", "Ringkasan ", s, flags=_re.I)
    s = _re.sub(r"\.\s*,", ",", s)
    s = _re.sub(r",\s*\.", ".", s)
    s = _re.sub(r"[ \t]+([.,;:])", r"\1", s)
    s = _re.sub(r"(?<![/_a-zA-Z0-9-])Nvidia(?![/_a-zA-Z0-9-])", "NVIDIA", s)
    return s

def _walk(node, ref_month, base_fn, kname=""):
    if kname in SKIP_KEYS:
        return node, 0
    if isinstance(node, str):
        nw = clean_text_extra(node, ref_month, base_fn)
        return nw, (1 if nw != node else 0)
    if isinstance(node, list):
        out, total = [], 0
        for item in node:
            ni, dc = _walk(item, ref_month, base_fn, "")
            out.append(ni)
            total += dc
        return out, total
    if isinstance(node, dict):
        out, total = {}, 0
        for k, v in node.items():
            nv, dc = _walk(v, ref_month, base_fn, k)
            out[k] = nv
            total += dc
        return out, total
    return node, 0

def sanitize_all(data_dir=None):
    base_fn = _load_anti_slop_sanitizer()
    dd = Path(data_dir) if data_dir else Path(__file__).resolve().parent.parent / "data"
    results = {}
    for name in ("latest_news.json", "news.json", "nemotron_family.json", "parallel-context.json"):
        p = dd / name
        if not p.exists():
            continue
        obj = json.loads(p.read_text(encoding="utf-8"))
        rm = _detect_month(obj)
        cleaned, cnt = _walk(obj, rm, base_fn)
        if cnt > 0:
            p.write_text(json.dumps(cleaned, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        results[name] = cnt
    return results

if __name__ == "__main__":
    print("[SANITIZE]", sanitize_all())
