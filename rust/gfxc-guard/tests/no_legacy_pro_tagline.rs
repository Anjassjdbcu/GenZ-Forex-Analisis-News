// Guard otomatis: memastikan teks lama kartu PRO tidak muncul kembali
// dan cache-busting `Paket.js` di `index.html` selalu aktif.
// Dijalankan otomatis oleh `cargo test --workspace` di GitHub Actions.

use std::fs;
use std::path::{Path, PathBuf};

const REQUIRED_PRO_TAG: &str = r#"<p class="gf-plan-tagline">Tingkat Menengah</p>"#;
const LEGACY_TOKEN: &str = "ai scanner unlock";

fn repo_root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("..")
        .join("..")
}

fn normalize_spaces_lower(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut last_space = false;
    for ch in input.chars() {
        if ch.is_whitespace() {
            if !last_space && !out.is_empty() {
                out.push(' ');
                last_space = true;
            }
        } else {
            for lc in ch.to_lowercase() {
                out.push(lc);
            }
            last_space = false;
        }
    }
    if out.ends_with(' ') {
        out.pop();
    }
    out
}

fn has_paket_cache_bust(html: &str) -> bool {
    let needle = "./Paket.js?v=";
    html.match_indices(needle).any(|(idx, _)| {
        matches!(
            html[idx + needle.len()..].bytes().next(),
            Some(b) if b.is_ascii_digit()
        )
    })
}

#[test]
fn paket_js_uses_tingkat_menengah_without_legacy_text() -> Result<(), Box<dyn std::error::Error>> {
    let paket_path = repo_root().join("Paket.js");
    let content = fs::read_to_string(&paket_path)?;

    assert!(
        content.contains(REQUIRED_PRO_TAG),
        "Paket.js harus memuat `{}`",
        REQUIRED_PRO_TAG
    );
    assert!(
        !normalize_spaces_lower(&content).contains(LEGACY_TOKEN),
        "Paket.js masih memuat frasa lama `{}`",
        LEGACY_TOKEN
    );
    Ok(())
}

#[test]
fn index_html_has_paket_js_cache_bust() -> Result<(), Box<dyn std::error::Error>> {
    let index_path = repo_root().join("index.html");
    let html = fs::read_to_string(&index_path)?;

    assert!(
        has_paket_cache_bust(&html),
        "index.html harus memuat ./Paket.js?v=<angka> untuk cache-busting"
    );
    Ok(())
}

#[test]
fn tier_policy_json_is_valid_and_free_of_legacy_text() -> Result<(), Box<dyn std::error::Error>> {
    let policy_path = repo_root().join("data").join("tier_policy.json");
    let raw = fs::read_to_string(&policy_path)?;

    assert!(
        !normalize_spaces_lower(&raw).contains(LEGACY_TOKEN),
        "data/tier_policy.json masih memuat frasa lama `{}`",
        LEGACY_TOKEN
    );

    let parsed: serde_json::Value = serde_json::from_str(&raw)?;
    let tiers = parsed
        .get("tiers")
        .and_then(|v| v.as_object())
        .ok_or("field `tiers` pada data/tier_policy.json harus berupa objek")?;

    for required in ["pemula", "pro", "eksklusif"] {
        assert!(
            matches!(tiers.get(required), Some(v) if v.is_object()),
            "tier `{}` wajib ada di data/tier_policy.json",
            required
        );
    }
    Ok(())
}
