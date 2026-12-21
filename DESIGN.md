# DESIGN.md — GenZ Forex Analisis & News Design System

Dokumen ini merupakan spesifikasi resmi sistem desain, arsitektur antarmuka, dan standar kualitas konten untuk **GenZ Forex Analisis & News** (`zainstore.my.id`).

---

## 1. Filosofi Desain: *Liquid Lens Financial Terminal*

GenZ Forex menggabungkan kepadatan informasi ala meja *trading* institusional dengan antarmuka mobile yang ringan, jernih, dan natural.

* **Fokus Keterbacaan**: Informasi inti (harga *real-time*, sentimen DXY/XAUUSD, dan katalis makro) tampil pada lapisan teratas tanpa gangguan visual.
* **Kedalaman Berlapis (*Depth & Parallax*)**: Permukaan kaca (*glassmorphism*) dipadukan dengan lapisan latar *Aurora* yang bergerak halus mengikuti *scroll* (`translate3d` 60fps) untuk menciptakan hierarki ruang yang alami.
* **Presisi Numerik**: Seluruh angka harga, *spread*, dan persentase perubahan wajib menggunakan `font-variant-numeric: tabular-nums` agar tidak bergeser saat diperbarui secara langsung.

---

## 2. Sistem Tema & Design Tokens

Aplikasi mendukung tiga mode tema dinamis melalui atribut `data-theme` pada elemen `<html>`:

| Token / Variabel | Aurora (`default`) | Gelap (`dark`) | Putih (`light`) | Fungsi |
| :--- | :--- | :--- | :--- | :--- |
| `--bg-main` | `#040711` | `#090A0D` | `#F4F7FB` | Latar kanvas utama aplikasi |
| `--bg-card` | `rgba(255,255,255,0.13 -> 0.04)` | `rgba(255,255,255,0.06)` | `rgba(255,255,255,0.86)` | Permukaan kartu utama |
| `--bg-slot` | `rgba(255,255,255,0.045)` | `rgba(255,255,255,0.03)` | `rgba(255,255,255,0.32)` | Slot sub-konten di dalam kartu |
| `--text-main` | `#F8FAFC` | `#F1F5F9` | `#0F172A` | Teks utama dan judul instrumen |
| `--text-muted` | `#94A3B8` | `#94A3B8` | `#475569` | Label metadata, waktu rilis, & subjudul |

### Skala Sudut & Kurva Gerak (`css/ui-ux-pro-max.css`)
* **Radius Kartu Utama (`--ux-radius-card`)**: `18px`
* **Radius Slot Internal (`--ux-radius-slot`)**: `12px`
* **Radius Pill / Badge (`--ux-radius-pill`)**: `9999px`
* **Kurva Transisi (`--ux-ease`)**: `cubic-bezier(0.22, 1, 0.36, 1)`
* **Area Aman Navigasi Bawah (`#liquidDock`)**: Minimal `100px + env(safe-area-inset-bottom)` pada bagian bawah setiap tampilan aktif.

---

## 3. Arsitektur Modular & Navigasi

Setiap tab pada bilah navigasi `#liquidDock` diisolasi ke dalam modul mandiri melalui `GenZHub` agar pembaruan satu fitur tidak memengaruhi modul lainnya:

1. **Beranda (`index.html`)**: Ringkasan pasar utama dan akses cepat.
2. **Chart (`Chart.js`)**: Grafik interaktif multi-instrumen dan analisis teknikal.
3. **News (`News.js` & `js/modules/news-carousel.js`)**: Ticker 69 instrumen dan ringkasan berita makro multi-model AI.
4. **Calendar (`Calendar.js`)**: Jadwal rilis ekonomi berdampak tinggi (FOMC, NFP, CPI, PPI).
5. **Paket (`Paket.js`, `js/paket-checkout.js`) & CS (`Cs.js`)**: Modul paket dan checkout sudah aktif (`Paket.js` & `js/paket-checkout.js`), sedangkan `Cs.js` masih dikosongkan sementara hingga tahap rilis berikutnya.
6. **Menu / Profil (`Profil.js`)**: Pengaturan akun dan daftar member dengan aturan privasi ketat (akun *Owner* dikecualikan dari statistik; member umum hanya melihat indikator aktif hijau dan *username*).

---

## 4. Standar Data & Aturan Anti-Slop (`backend/anti_slop.py` & `js/anti-slop.js`)

### Sumber Kuotasi Pasar
* Ticker 69 instrumen menggunakan jalur tunggal resmi **Pepperstone (`cTrader Open API`)**. Kredensial (`ctrader_pepperstone`) diambil dari tabel Supabase `api_keys`, dan `backend/ctrader_pipeline.py` menyimpan status koneksi ke `data/ctrader_status.json` tanpa ketergantungan feed pihak ketiga.

### Pedoman Bahasa AI (*Anti-Slop*)
Seluruh ringkasan dan analisis yang dihasilkan oleh pipeline AI (**GPT, Gemini, NVIDIA Nemotron, dan Claude**) wajib melewati penyaringan **Anti-Slop**:
* **Tanpa Basa-Basi Robotik**: Dilarang menggunakan pembuka/penutup klise (*"Berikut adalah ringkasan..."*, *"Penting untuk dicatat..."*, *"Kesimpulannya..."*).
* **Terminologi Trading Natural**: Menggunakan istilah pasar Indonesia yang baku dan presisi (contoh: *sikap hawkish menahan suku bunga*, bukan terjemahan literal kaku).
* **Bersih dari Format Mentah**: Menghapus sisa tag penalaran `<think>`, simbol Markdown mentah (`**`, `###`), serta pengulangan kalimat.

---

## 5. Checklist Pemeliharaan UI/UX

* Pastikan setiap perubahan aset CSS/JS memperbarui parameter versi (`?v=XX`) di `index.html`.
* Uji keterbacaan kontras teks pada seluruh tiga tema (**Dark / Gelap, Sunset, Cyberpunk Glitch**) sebelum melakukan `git push`.
* Hormati pengaturan `prefers-reduced-motion` untuk animasi *parallax*.
* Gunakan helper bersama di `js/core/utils.js` (`escapeHtml`/`escHtml`, `fetchWithTimeout`, `prefersReducedMotion`, `normalizeTheme`, `getActiveTheme`, `getTopHeaderBottom`) dan perbarui parameter `?v=` di `index.html` setiap kali file ini berubah.
