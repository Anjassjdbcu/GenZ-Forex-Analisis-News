//! Sumber kebenaran tunggal untuk teks subjudul paket pada frontend & WASM GenZ Forex.
//! Tidak memakai `std::fs` agar aman dikompilasi ke target `wasm32-unknown-unknown`.

use serde::{Deserialize, Serialize};

/// Tagline resmi kartu paket `PEMULA`.
pub const PEMULA_TAGLINE: &str = "Dasar & Esensial";
/// Tagline resmi kartu paket `PRO` (pengganti teks lama).
pub const PRO_TAGLINE: &str = "Tingkat Menengah";
/// Tagline resmi kartu paket `EKSKLUSIF`.
pub const EKSKLUSIF_TAGLINE: &str = "Premium dual-tone";

/// Frasa lama (huruf kecil) yang tidak boleh muncul lagi di kartu paket `PRO`.
pub const LEGACY_PRO_TAGLINE_TOKENS: &[&str] = &["ai scanner unlock"];

/// Kumpulan tagline resmi ketiga paket aktif.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TierTaglines {
    /// Subjudul kartu `PEMULA`.
    pub pemula: String,
    /// Subjudul kartu `PRO`.
    pub pro: String,
    /// Subjudul kartu `EKSKLUSIF`.
    pub eksklusif: String,
}

impl Default for TierTaglines {
    fn default() -> Self {
        Self {
            pemula: PEMULA_TAGLINE.to_owned(),
            pro: PRO_TAGLINE.to_owned(),
            eksklusif: EKSKLUSIF_TAGLINE.to_owned(),
        }
    }
}

/// Menormalkan semua spasi berurutan menjadi satu spasi dan mengubah teks ke huruf kecil.
pub fn normalize_spaces_lower(input: &str) -> String {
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

/// Mengembalikan `true` jika teks masih memuat frasa tagline lama paket `PRO`.
pub fn contains_legacy_pro_tagline(text: &str) -> bool {
    let norm = normalize_spaces_lower(text);
    LEGACY_PRO_TAGLINE_TOKENS
        .iter()
        .any(|token| norm.contains(token))
}

/// Memvalidasi bahwa tagline `PRO` tidak kosong dan bebas dari frasa lama.
pub fn validate_pro_tagline(tagline: &str) -> Result<(), &'static str> {
    if tagline.trim().is_empty() {
        return Err("tagline PRO tidak boleh kosong");
    }
    if contains_legacy_pro_tagline(tagline) {
        return Err("tagline PRO masih memuat frasa lama");
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_taglines_match_frontend() {
        let t = TierTaglines::default();
        assert_eq!(t.pemula, "Dasar & Esensial");
        assert_eq!(t.pro, "Tingkat Menengah");
        assert_eq!(t.eksklusif, "Premium dual-tone");
        assert_eq!(validate_pro_tagline(&t.pro), Ok(()));
    }

    #[test]
    fn detects_legacy_variants_only() {
        assert!(contains_legacy_pro_tagline("AI SCANNER UNLOCKED"));
        assert!(contains_legacy_pro_tagline("  ai   scanner\nunlock "));
        assert!(!contains_legacy_pro_tagline("AI Scanner standar/stabil"));
        assert!(!contains_legacy_pro_tagline("AI Chart Scanner super cepat"));
        assert!(!contains_legacy_pro_tagline("PAKET PRO • AI SCANNER SNR & SND"));
        assert!(!contains_legacy_pro_tagline(PRO_TAGLINE));
    }

    #[test]
    fn rejects_empty_or_legacy_pro_tagline() {
        assert!(validate_pro_tagline("   ").is_err());
        assert!(validate_pro_tagline("AI Scanner Unlocked").is_err());
        assert_eq!(validate_pro_tagline("Tingkat Menengah"), Ok(()));
    }
}
