use std::fs;
use std::path::{Path, PathBuf};

fn repo_root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("..").join("..")
}

fn read(rel: &str) -> String {
    let p = repo_root().join(rel);
    fs::read_to_string(&p).unwrap_or_else(|e| panic!("gagal baca {}: {}", p.display(), e))
}

#[test]
fn no_hardcoded_developer_fallback_in_ui() {
    let index = read("index.html");
    assert!(!index.contains("GZ-48CD6"), "index.html masih menyimpan GZ-48CD6");
    assert!(!index.contains(">DEVELOPER &bull;"), "index.html masih menyimpan judul DEVELOPER statis");
    assert!(!index.contains(">Developer</span>"), "index.html masih menyimpan badge Developer statis");

    let ui = read("js/ui-ux-pro-max.js");
    assert!(!ui.contains("GZ-48CD6"), "ui-ux-pro-max.js masih menyimpan GZ-48CD6");
    assert!(!ui.contains(">DEVELOPER &bull;"), "ui-ux-pro-max.js masih menyimpan judul DEVELOPER statis");
    assert!(!ui.contains(">Developer</span>"), "ui-ux-pro-max.js masih menyimpan badge Developer statis");
    assert!(!ui.contains("if (titleEl && (rawName || isDev))"), "ui-ux-pro-max.js harus selalu menimpa titleEl");

    let banner = read("js/welcome-banner-3d.js");
    assert!(!banner.contains("|| \"Developer\""), "welcome-banner-3d.js masih memakai fallback Developer");

    let profil = read("Profil.js");
    assert!(
        !profil.contains("Developer GFX")
            && !profil.contains("= \"Developer\";")
            && !profil.contains("= \"@Developer\";"),
        "Profil.js masih menyimpan fallback Developer"
    );
    assert!(!profil.contains("\"GZ-48CD6\""), "Profil.js masih menyimpan GZ-48CD6");
    assert!(!profil.contains("saved.twoFactor !== false"), "Profil.js tidak boleh default twoFactor aktif");
    assert!(!profil.contains("TECNO Spark 20 (Perangkat Ini)"), "Profil.js masih menyimpan perangkat hardcoded");
}

#[test]
fn profile_cache_keys_are_cleared_on_lock_and_logout() {
    let required = [
        "genz_profile_cache",
        "gfxc_profil_v1",
        "gf_user_email",
        "gf_active_plan",
        "gf_welcome_username",
        "gf_username",
        "trader_username",
        "username",
    ];
    let core = read("rust/gfxc-core/src/profile.rs");
    let bridge = read("js/app-bridge.js");
    let auth = read("js/modules/auth-login.js");

    assert!(!bridge.contains("Object.assign({}, window.__GF_LAST_PROFILE__"), "app-bridge.js tidak boleh blind merge profil");
    for key in required {
        assert!(core.contains(key), "profile.rs belum mencantumkan key {key}");
        assert!(bridge.contains(key), "app-bridge.js belum menghapus key {key}");
    }
    assert!(
        auth.contains("gf_active_plan") && auth.contains("gf_welcome_username"),
        "auth-login.js regex logout belum mencakup gf_active_plan / gf_welcome_username"
    );
}
