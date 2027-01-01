use std::fs;
use std::process::Command;
use std::thread;
use std::time::Instant;

fn main() {
    let t0 = Instant::now();
    let h_py = thread::spawn(|| {
        Command::new("python3")
            .arg("scripts/parallel_signal_bridge.py")
            .status()
            .expect("Gagal menjalankan parallel_signal_bridge.py")
    });

    let status = h_py.join().expect("Thread Python panic");
    if !status.success() {
        eprintln!("ERR: parallel_signal_bridge.py gagal");
        std::process::exit(1);
    }

    let raw = fs::read_to_string("data/parallel-context.json")
        .expect("Gagal membaca data/parallel-context.json");

    let required = [
        "\"pipeline\"",
        "\"slides\"",
        "\"XAU/USD\"",
        "\"EUR/USD\"",
        "\"BTC/USD\"",
        "\"ctrader_status\"",
    ];
    for key in required.iter() {
        if !raw.contains(key) {
            eprintln!("ERR: key wajib hilang di parallel-context.json: {}", key);
            std::process::exit(2);
        }
    }

    let ms = t0.elapsed().as_millis();
    println!("RUST_PARALLEL_BRIDGE_OK • {}ms • {} bytes • valid", ms, raw.len());
}
