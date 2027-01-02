use std::fs;
use std::path::Path;

fn repo_root() -> std::path::PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .expect("rust dir")
        .parent()
        .expect("repo root")
        .to_path_buf()
}

#[test]
fn i18n_pack_bg_and_capitalization_ok() {
    let root = repo_root();
    let pack = fs::read_to_string(root.join("js/i18n-pack.generated.js"))
        .expect("js/i18n-pack.generated.js harus ada (jalankan python3 backend/i18n_profil_engine.py --build)");
    assert!(pack.contains("\"bg\":\"Език\""), "bg HUB_TITLE wajib 'Език' huruf kapital");
    assert!(pack.contains("\"title\":\"Изберете език\""), "UI_STR bg title hilang");
    assert!(pack.contains("\"close\":\"Затвори\""), "UI_STR bg close hilang");
    assert!(pack.contains("\"Pips Position\":\"Позиция в пипсове\""), "Glosarium Pips Position bg hilang");
    assert!(!pack.to_lowercase().contains("семки"), "Ditemukan terjemahan salah 'семки'");
}

#[test]
fn view_isolation_and_profil_guard_ok() {
    let root = repo_root();
    let idx = fs::read_to_string(root.join("index.html")).expect("index.html");
    let pos_pack = idx.find("js/i18n-pack.generated.js").expect("index.html wajib memuat i18n-pack.generated.js");
    let pos_eng = idx.find("js/i18n-engine.js").expect("index.html wajib memuat i18n-engine.js");
    assert!(pos_pack < pos_eng, "i18n-pack.generated.js wajib dimuat sebelum i18n-engine.js");
    for tab in ["beranda", "chart", "news", "calendar", "paket", "cs", "profil"] {
        let needle = format!("data-tab=\"{}\"", tab);
        assert!(idx.contains(&needle), "index.html dock hilang {}", needle);
    }
    assert!(idx.contains("[V50-STRICT-ALL-VIEWS]"), "index.html belum memiliki V50-STRICT-ALL-VIEWS");

    let main_js = fs::read_to_string(root.join("js/main.js")).expect("js/main.js");
    assert!(main_js.contains("GenZProfil.show()"), "js/main.js wajib memanggil GenZProfil.show()");

    let prof_js = fs::read_to_string(root.join("Profil.js")).expect("Profil.js");
    assert!(prof_js.contains("gfxc-lang-modal"), "Profil.js wajib melindungi #gfxc-lang-modal");
    assert!(prof_js.contains("gfxc-lang-status"), "Profil.js wajib melindungi #gfxc-lang-status");
    assert!(!prof_js.contains("label.includes(\"profil\")"), "Profil.js tidak boleh memakai cek teks label.includes(\"profil\")");
    assert!(prof_js.contains("gfxc_profil_snap_v1"), "Profil.js wajib memakai snapshot cache instan");

    let css = fs::read_to_string(root.join("css/ui-ux-pro-max.css")).expect("css/ui-ux-pro-max.css");
    assert!(css.contains("body:not([data-active-tab=\"profil\"]):not(.gfxc-profil-active) #view-profil"), "CSS wajib mengizinkan #view-profil via data-active-tab");
    assert!(css.contains("#gfxc-lang-status"), "CSS wajib memindahkan #gfxc-lang-status ke atas");
}
