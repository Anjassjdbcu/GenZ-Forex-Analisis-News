# PRODUCT.md — GenZ Forex Analisis & News

**Domain Produksi:** `https://zainstore.my.id`  
**Repositori:** `Anjassjdbcu/GenZ-Forex-Analisis-News`  
**Arsitektur:** Mobile-First Real-Time Financial Terminal (HTML5, Modular CSS/JS, Python Pipeline, Supabase, NVIDIA NIM, Vercel)

---

## 1. Ringkasan Produk

**GenZ Forex Analisis & News** adalah terminal analisis pasar finansial *mobile-first* yang dirancang untuk trader aktif di instrumen **XAU/USD (Emas)**, **Major Forex Pairs** (`EUR/USD`, `USD/JPY`, `GBP/USD`, `AUD/USD`), **Komoditas Energi** (`WTI`, `Brent`), dan **Aset Kripto** (`BTC/USD`, `ETH/USD`, `SOL`). Aplikasi ini menggabungkan kuotasi pasar *real-time*, kalender makroekonomi otomatis, serta agregasi berita institusional multi-model AI dalam satu antarmuka ringkas yang dioptimalkan untuk layar smartphone.

---

## 2. Target Pengguna & Masalah yang Diselesaikan

| Kebutuhan Trader | Solusi di GenZ Forex Analisis & News |
| :--- | :--- |
| Fragmentasi berita makro, emas, forex, dan kripto di banyak situs | Agregasi otomatis **22 sumber berita terverifikasi** yang dipetakan ke 4 meja analisis khusus (**Keluarga Nemotron**). |
| Ringkasan berita AI yang bertele-tele atau tercampur topik lama | Penyaringan topik ketat per instrumen, deduplikasi judul, filter kesegaran berita, dan aturan **Anti-Slop** bahasa Indonesia alami. |
| Antarmuka web finansial yang berat dan sulit dinavigasi di HP | Tata letak *mobile-first* ringan dengan navigasi bawah **`#liquidDock`**, angka presisi `tabular-nums`, dan animasi GPU `60fps`. |
| Identitas trader tidak konsisten atau mudah diubah sembarangan | Autentikasi **Supabase** dengan sistem **Nama Trader Permanen** yang melewati konfirmasi keyakinan 2 tahap sebelum dikunci. |

---

## 3. Arsitektur Fitur & Navigasi (`#liquidDock`)

Aplikasi menggunakan bilah navigasi bawah tetap (`#liquidDock`) dengan ruang aman (*safe-area clearance*) agar konten tidak pernah tertutup:

1. **Beranda**: Status sesi akun pengguna, ringkasan cepat instrumen utama (`BTC/USD`, `XAU/USD`, `EUR/USD`), serta slot fitur terencana (`Sinyal Cepat` dan `Kalkulator Lot & Risiko` berstatus *Coming Soon* hingga siap rilis).
2. **Chart**: Grafik interaktif **TradingView**, konektivitas feed pasar **Pepperstone / cTrader Open API**, serta dukungan analisis aksi harga (`SMC`, `FVG`, `SNR`).
3. **News**:
   - **Carousel Keluarga Nemotron (4 Posisi Khusus)**:
     - **NVIDIA #1 (`Nemotron 3 Ultra 550B`)**: Fokus Makro AS, kebijakan suku bunga The Fed, CME FedWatch, US Treasury Yield, DXY, dan XAU/USD (*Federal Reserve, CME FedWatch, Kitco Gold, Bloomberg Feed, Bloomberg Technoz, MarketWatch, Investing Commodities, CNBC Finance*).
     - **NVIDIA #2 (`Nemotron 3.5 Lightning`)**: Fokus pergerakan FXStreet, pasangan major Forex, dan pasar Crypto Global (*FXStreet News, FXStreet Analysis, Investing Forex, Forex Global, CoinDesk, Cointelegraph, Decrypt, Investing Crypto*).
     - **NVIDIA #3 (`Nemotron 3.5 Super`)**: Fokus Geopolitik, pasokan energi/minyak WTI & Brent, serta ekonomi global (*OilPrice.com, Investing Energy, Al Jazeera Global, BBC World Business, CNBC World Economy, Reuters Markets*).
     - **NVIDIA #4 (`Nemotron Bolt & Nano`)**: Sintesis intisari lintas seluruh **22 sumber** untuk membaca sentimen *risk-on / risk-off*.
   - **Ringkasan Berita & All-NVIDIA**: Evaluasi bias fundamental **Arah Dolar AS (USD/DXY)**, **Arah Emas (XAU/USD)**, dan mekanisme dampak berita utama lintas pasar.
4. **Calendar**: Kalender ekonomi harian otomatis yang memantau rilis berdampak tinggi (`NFP`, `CPI`, `PPI`, `FOMC`, keputusan suku bunga bank sentral).
5. **Paket, CS & Menu**: Informasi akses akun/paket, pusat bantuan, dan pengaturan preferensi pengguna.

---

## 4. Pipeline Data & Backend (`Keluarga Nemotron X Python`)

- **`backend/nemotron_engine.py` & `backend/news_pipeline.py`**:
  - Mengambil RSS/feed berita secara paralel (`ThreadPoolExecutor`) dari 22 sumber finansial global.
  - Menyaring berita berdasarkan kata kunci spesialisasi tiap desk dan membuang duplikasi maupun arsip kedaluwarsa.
  - Memanggil API **NVIDIA NIM** dengan mekanisme *fallback* berjenjang dan menghasilkan keluaran terstruktur di `data/nemotron_family.json` dan `data/news.json`.
- **Otomasi Jadwal**: Dijalankan berkala setiap 2 jam melalui **GitHub Actions** sehingga data di situs produksi selalu segar tanpa beban pemrosesan di perangkat pengguna.

---

## 5. Standar Desain, Interaksi & Keamanan

- **Sistem Tiga Tema Resmi**: Mendukung mode **Dark Terminal**, **Sunset Aurora**, dan **Cyberpunk Glitch** dengan pengalih ikon ringkas di header satu baris dan sinkronisasi warna status bar browser (`meta[name="theme-color"]`).
- **Rekayasa Antarmuka Terstandar**:
  - **Taste Skill (`css/taste-skill.css`, `js/taste-skill.js`)**: Hierarki tipografi tajam, garis tepi tipis `1px`, bebas *glassmorphism* berlebihan, serta perataan angka `tabular-nums` anti-geser.
  - **Emil Skills (`css/emil-motion.css`, `js/emil-motion.js`)**: Transisi berbasis GPU (`transform` & `opacity`) dengan kurva perlambatan alami `cubic-bezier(0.22, 1, 0.36, 1)`, dapat diinterupsi instan, serta mendukung `prefers-reduced-motion`.
  - **Visual Feedback (`css/visual-feedback.css`, `js/visual-feedback.js`)**: Respons tekan taktil, indikator *loading* autentikasi, kilatan perubahan harga *live* hijau/merah (*tick flash*), salin cepat ringkasan AI via ketuk ganda, dan notifikasi *toast* aman di atas `#liquidDock`.
- **Keamanan & Privasi**:
  - Kunci API disimpan privat di sisi backend/environment dan tidak pernah diekspos ke kode publik frontend.
  - Kebijakan *Row Level Security* (RLS) Supabase menjaga integritas profil serta mengunci nama trader permanen setelah konfirmasi dua tahap.

---

## 6. Struktur Direktori Proyek

```text
genz-forex/
├── index.html                    # Halaman utama terminal & registrasi aset berversi (?v=XX)
├── PRODUCT.md                    # Dokumentasi spesifikasi produk repositori
├── css/
│   ├── taste-skill.css           # Kurasi tipografi, proporsi kartu & kontras tema
│   ├── emil-motion.css           # Koreografi transisi GPU & kurva easing alami
│   └── visual-feedback.css       # Mikro-interaksi sentuh, tick flash & toast
├── js/
│   ├── nemotron-realtime-sync.js # Sinkronisasi data Keluarga Nemotron & All-NVIDIA ke DOM
│   ├── username-modal-fix.js     # Validasi & konfirmasi permanen 2-tahap nama trader
│   ├── taste-skill.js            # Penjaga presisi angka tabular & kebersihan teks
│   ├── emil-motion.js            # Transisi tab & modal yang dapat diinterupsi
│   └── visual-feedback.js        # Mesin umpan balik interaksi & notifikasi toast
├── backend/
│   ├── nemotron_engine.py        # Mesin multi-desk NVIDIA NIM & agregator 22 sumber
│   └── news_pipeline.py          # Entry point pembaruan data berita terjadwal
└── data/
    ├── nemotron_family.json      # Keluaran terstruktur 4 desk Nemotron & ringkasan DXY/XAU
    └── news.json                 # Feed artikel terverifikasi untuk tampilan daftar berita

