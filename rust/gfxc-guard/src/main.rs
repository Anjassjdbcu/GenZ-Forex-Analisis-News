use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::env;
use std::fs;
use std::path::Path;

#[derive(Debug, Serialize, Deserialize)]
struct Finding {
    code: String,
    file: String,
    severity: String,
    message: String,
    fixable: bool,
}

#[derive(Debug, Serialize)]
struct GuardReport {
    ok: bool,
    mode: String,
    findings: Vec<Finding>,
    fixed: Vec<String>,
}

fn clean_spam(s: &str) -> String {
    let mut out = s.to_string();
    for pat in [
        "Link to the full story in the comments section.",
        "Link to the full story in the comments.",
        "Link to the full story",
        "via ANC 24/7",
    ] {
        if out.contains(pat) {
            out = out.replace(pat, "");
        }
    }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn check_json_file(path: &str, fix: bool, findings: &mut Vec<Finding>, fixed: &mut Vec<String>) {
    let p = Path::new(path);
    if !p.exists() {
        findings.push(Finding {
            code: "MISSING_JSON".into(),
            file: path.into(),
            severity: "error".into(),
            message: "File JSON tidak ditemukan".into(),
            fixable: false,
        });
        return;
    }
    let raw = match fs::read_to_string(p) {
        Ok(r) => r,
        Err(e) => {
            findings.push(Finding {
                code: "READ_ERROR".into(),
                file: path.into(),
                severity: "error".into(),
                message: e.to_string(),
                fixable: false,
            });
            return;
        }
    };
    let mut val: Value = match serde_json::from_str(&raw) {
        Ok(v) => v,
        Err(e) => {
            findings.push(Finding {
                code: "INVALID_JSON".into(),
                file: path.into(),
                severity: "error".into(),
                message: e.to_string(),
                fixable: false,
            });
            return;
        }
    };

    let mut dirty = false;
    let spam_markers = ["ANC 24/7", "Link to the full story"];
    if spam_markers.iter().any(|m| raw.contains(m)) {
        findings.push(Finding {
            code: "SOCIAL_SPAM".into(),
            file: path.into(),
            severity: "warn".into(),
            message: "Ditemukan jejak spam sosial (ANC 24/7 / Link to the full story)".into(),
            fixable: true,
        });
        if fix {
            sanitize_value(&mut val, &mut dirty);
        }
    }

    if dirty && fix {
        if let Ok(serialized) = serde_json::to_string_pretty(&val) {
            let tmp = format!("{}.tmp", path);
            if fs::write(&tmp, serialized + "\n").is_ok() && fs::rename(&tmp, path).is_ok() {
                fixed.push(format!("{}: bersihkan spam sosial", path));
            }
        }
    }
}

fn sanitize_value(v: &mut Value, dirty: &mut bool) {
    match v {
        Value::String(s) => {
            let cleaned = clean_spam(s);
            if cleaned != *s {
                *s = cleaned;
                *dirty = true;
            }
        }
        Value::Array(arr) => {
            for item in arr {
                sanitize_value(item, dirty);
            }
        }
        Value::Object(map) => {
            for (_, val) in map {
                sanitize_value(val, dirty);
            }
        }
        _ => {}
    }
}

fn extract_cache_version(text: &str) -> Option<String> {
    let marker = "gfxc_news_all_nvidia_cache_v";
    let mut best: Option<u32> = None;
    let mut idx = 0;
    while let Some(pos) = text[idx..].find(marker) {
        let start = idx + pos + marker.len();
        let digits: String = text[start..].chars().take_while(|c| c.is_ascii_digit()).collect();
        if let Ok(n) = digits.parse::<u32>() {
            best = Some(best.map_or(n, |b| b.max(n)));
        }
        idx = start;
    }
    best.map(|n| format!("v{}", n))
}

fn check_cache_sync(findings: &mut Vec<Finding>) {
    let files = [
        "js/modules/news-store.js",
        "js/modules/gfxc-hybrid-engine.js",
        "js/modules/news-carousel.js",
    ];
    let mut versions: Vec<(String, String)> = Vec::new();
    for f in files {
        if let Ok(txt) = fs::read_to_string(f) {
            if let Some(v) = extract_cache_version(&txt) {
                versions.push((f.into(), v));
            }
        }
    }
    if let Some((_, first_v)) = versions.first() {
        for (f, v) in &versions[1..] {
            if v != first_v {
                findings.push(Finding {
                    code: "CACHE_KEY_DRIFT".into(),
                    file: f.clone(),
                    severity: "error".into(),
                    message: format!("CACHE_KEY {} tidak sama dengan news-store.js ({})", v, first_v),
                    fixable: true,
                });
            }
        }
    }
}

fn main() {
    let args: Vec<String> = env::args().collect();
    let mode = args.get(1).map(|s| s.as_str()).unwrap_or("scan");
    let fix = mode == "fix";

    let mut findings = Vec::new();
    let mut fixed = Vec::new();

    for jf in [
        "data/nemotron_family.json",
        "data/latest_news.json",
        "data/news.json",
    ] {
        check_json_file(jf, fix, &mut findings, &mut fixed);
    }
    check_cache_sync(&mut findings);

    let ok = findings.iter().all(|f| f.severity != "error" || (fix && !fixed.is_empty() && f.fixable));
    let report = GuardReport {
        ok,
        mode: mode.into(),
        findings,
        fixed,
    };
    println!("{}", serde_json::to_string_pretty(&report).unwrap_or_else(|_| "{}".into()));
    if !ok {
        std::process::exit(1);
    }
}
