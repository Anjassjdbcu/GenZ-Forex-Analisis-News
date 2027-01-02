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
fn calendar_uses_rust_cli_and_python_pipeline() {
    let cargo = read("rust/Cargo.toml");
    assert!(cargo.contains("\"gfxc-calendar-cli\""), "rust/Cargo.toml belum memuat gfxc-calendar-cli");

    let cli = read("rust/gfxc-calendar-cli/src/main.rs");
    for token in [
        "normalize_currency",
        "normalize_impact",
        "fnv1a_64",
        "dropped_off_day",
        "dropped_duplicate",
        "value_to_clean_str",
    ] {
        assert!(cli.contains(token), "gfxc-calendar-cli belum memiliki {token}");
    }

    let py = read("backend/calendar_pipeline.py");
    assert!(py.contains("gfxc-calendar-cli"), "calendar_pipeline.py belum memanggil gfxc-calendar-cli");
    assert!(py.contains("pick_first_present"), "calendar_pipeline.py belum memakai pick_first_present");
    assert!(
        !py.contains("normalize_events(raw_list, target_info, strict_one_day=False)"),
        "calendar_pipeline.py masih mematikan strict_one_day pada request RapidAPI pertama"
    );
    assert!(py.contains("preserve_existing"), "calendar_pipeline.py belum menjaga snapshot lama agar tidak tertimpa array kosong");

    let wf = read(".github/workflows/calendar-sync.yml");
    for token in [
        "dtolnay/rust-toolchain@stable",
        "cargo test --package gfxc-calendar-cli",
        "cargo build --release --package gfxc-calendar-cli",
        "backend/calendar_pipeline.py",
    ] {
        assert!(wf.contains(token), "calendar-sync.yml belum memiliki {token}");
    }
}

#[test]
fn calendar_ui_exposes_midnight_hooks_and_empty_snapshot_state() {
    let js = read("Calendar.js");
    for token in [
        "state.targetIsoDate = nextIso",
        "Belum ada jadwal rilis tersedia",
        "window.loadCalendar =",
        "window.fetchCalendarData =",
        "window.renderCalendar =",
        "state.isWeekendPreview",
    ] {
        assert!(js.contains(token), "Calendar.js belum memiliki {token}");
    }
}
