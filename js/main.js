// ==========================================
// KERANGKA LOGIKA NAVIGASI (6 TAB BAWAH)
// Fungsi fitur, AI, & animasi diisi setelah pondasi selesai
// ==========================================

const TABS = ['beranda', 'chart', 'news', 'paket', 'cs', 'menu'];

function switchTab(selectedTab) {
  TABS.forEach((tab) => {
    const view = document.getElementById(`view-${tab}`);
    const btn = document.getElementById(`nav-${tab}`);

    if (view) {
      view.classList.toggle('hidden', tab !== selectedTab);
    }
    if (btn) {
      if (tab === selectedTab) {
        btn.classList.remove('nav-inactive');
        btn.classList.add('nav-active');
      } else {
        btn.classList.remove('nav-active');
        btn.classList.add('nav-inactive');
      }
    }
  });

  window.scrollTo(0, 0);
}

// --- SLOT FUNGSI TAHAP SELANJUTNYA (BELUM DIISI) ---
// TODO 1: Fungsi render grafik Vela by LuxAlgo di tab Chart
// TODO 2: Fungsi AI deteksi pola chart di tab Chart
// TODO 3: Fungsi status akun (Free 7 Hari & Developer Premium Selamanya)
// TODO 4: Fungsi kalender News, Paket, & CS

window.addEventListener('DOMContentLoaded', () => {
  switchTab('beranda');
});
