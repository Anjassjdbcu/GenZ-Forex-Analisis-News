// Guard otomatis: menjaga sinkronisasi konstanta payment antara Rust (`gfxc-core/src/payment.rs`),
// Edge Function (`supabase/functions/verify-payment/index.ts`), dan `data/tier_policy.json`.
// Hanya memakai `std` + `serde_json` sesuai `rust/gfxc-guard/Cargo.toml`.

use std::fs;
use std::path::{Path, PathBuf};

fn repo_root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("..").join("..")
}

fn strip_line_comments(src: &str) -> String {
    src.lines()
        .filter(|line| !line.trim_start().starts_with("//"))
        .collect::<Vec<&str>>()
        .join("\n")
}

#[test]
fn payment_constants_match_edge_function_and_stay_wasm_safe() -> Result<(), Box<dyn std::error::Error>> {
    let root = repo_root();
    let rust_payment = fs::read_to_string(root.join("rust/gfxc-core/src/payment.rs"))?;
    let rust_code_only = strip_line_comments(&rust_payment);
    let edge_fn = fs::read_to_string(root.join("supabase/functions/verify-payment/index.ts"))?;

    for forbidden in ["std::fs", "std::net", "SystemTime", "unwrap(", "expect("] {
        assert!(
            !rust_code_only.contains(forbidden),
            "rust/gfxc-core/src/payment.rs tidak boleh memuat `{}`",
            forbidden
        );
    }

    let edge_lower = edge_fn.to_ascii_lowercase();
    for needle in [
        "0x55d398326f99059ff775485246999027b3197955",
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
    ] {
        assert!(rust_payment.contains(needle), "konstanta `{}` hilang di payment.rs", needle);
        assert!(edge_lower.contains(needle), "konstanta `{}` hilang di verify-payment/index.ts", needle);
    }

    for (rust_price, ts_price) in [
        ("Self::Pemula => 164", "pemula: 164n"),
        ("Self::Pro => 1630", "pro: 1630n"),
        ("Self::Eksklusif => 2988", "eksklusif: 2988n"),
    ] {
        assert!(rust_payment.contains(rust_price), "harga `{}` tidak sinkron di payment.rs", rust_price);
        assert!(edge_lower.contains(ts_price), "harga `{}` tidak sinkron di verify-payment/index.ts", ts_price);
    }

    assert!(rust_payment.contains("pub const MIN_CONFIRMATIONS: u64 = 3;"));
    assert!(edge_fn.contains("const MIN_CONFIRMATIONS = 3;"));
    Ok(())
}

#[test]
fn tier_policy_patterns_match_payment_entitlements() -> Result<(), Box<dyn std::error::Error>> {
    let raw = fs::read_to_string(repo_root().join("data/tier_policy.json"))?;
    let parsed: serde_json::Value = serde_json::from_str(&raw)?;
    let tiers = parsed
        .get("tiers")
        .and_then(|v| v.as_object())
        .ok_or("field `tiers` pada data/tier_policy.json harus berupa objek")?;

    let expected: [(&str, bool, &str, &[&str]); 3] = [
        ("pemula", false, "locked", &[]),
        ("pro", true, "standard", &["SNR", "SND"]),
        (
            "eksklusif",
            true,
            "fast",
            &["FVG", "SNR", "SND", "+OB", "-OB", "RBS", "SBR", "BOS", "CHoCH"],
        ),
    ];

    for (tier, scanner_enabled, scanner_mode, patterns) in expected {
        let obj = tiers
            .get(tier)
            .and_then(|v| v.as_object())
            .ok_or_else(|| format!("tier `{}` wajib ada", tier))?;
        assert_eq!(obj.get("chart_unlocked").and_then(|v| v.as_bool()), Some(true));
        assert_eq!(obj.get("scanner_enabled").and_then(|v| v.as_bool()), Some(scanner_enabled));
        assert_eq!(obj.get("scanner_mode").and_then(|v| v.as_str()), Some(scanner_mode));
        let actual_patterns: Vec<&str> = obj
            .get("allowed_patterns")
            .and_then(|v| v.as_array())
            .map(|arr| arr.iter().filter_map(|x| x.as_str()).collect())
            .unwrap_or_default();
        assert_eq!(actual_patterns, patterns, "pola AI tier `{}` tidak cocok", tier);
    }
    Ok(())
}
