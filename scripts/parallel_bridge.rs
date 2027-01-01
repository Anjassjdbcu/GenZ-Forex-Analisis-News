use std::process::Command;
use std::thread;

fn main() {
    let h_py = thread::spawn(|| {
        Command::new("python3")
            .arg("scripts/parallel_signal_bridge.py")
            .status()
            .expect("Gagal menjalankan parallel_signal_bridge.py")
    });
    let status = h_py.join().expect("Thread Python panic");
    if !status.success() {
        std::process::exit(1);
    }
    println!("RUST_PARALLEL_BRIDGE_OK");
}
