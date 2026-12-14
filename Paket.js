(() => {
  "use strict";

  const MODULE_NAME = "paket";
  const VIEW_ID = "view-paket";
  const STYLE_ID = "gf-paket-scoped-style";

  const PAKET_CATALOG = {
    pemula: {
      id: "pemula",
      nama: "Pemula",
      hargaIdr: 30000,
      hargaLabel: "Rp 30K / bln",
      usdtAmount: 1.64,
      network: "BEP20"
    },
    pro: {
      id: "pro",
      nama: "Pro",
      hargaIdr: 300000,
      hargaLabel: "Rp 300K / bln",
      usdtAmount: 16.30,
      network: "BEP20"
    },
    eksklusif: {
      id: "eksklusif",
      nama: "Eksklusif",
      hargaIdr: 550000,
      hargaLabel: "Rp 550K / bln",
      usdtAmount: 29.88,
      network: "BEP20"
    }
  };

  const SCOPED_CSS = `
    #${VIEW_ID}.hidden {
      display: none !important;
    }

    #${VIEW_ID} {
      --pk-bg-card: rgba(14, 22, 28, 0.92);
      --pk-bg-slot: rgba(20, 31, 39, 0.95);
      --pk-text-main: #f3f7fa;
      --pk-text-muted: #9eb0bd;
      --pk-border: rgba(148, 163, 184, 0.22);
      --pk-pro: #22e58b;
      --pk-pro-glow: rgba(34, 229, 139, 0.30);
      --pk-gold: #e5b84b;
      --pk-purple: #9b5cff;

      width: 100%;
      max-width: 1120px;
      margin: 0 auto;
      padding: calc(16px + env(safe-area-inset-top, 0px)) 14px calc(118px + env(safe-area-inset-bottom, 0px));
      color: var(--pk-text-main);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
    }

    [data-theme="sunset"] #${VIEW_ID} {
      --pk-bg-card: rgba(28, 16, 25, 0.92);
      --pk-bg-slot: rgba(41, 23, 36, 0.95);
      --pk-text-main: #fff5f0;
      --pk-text-muted: #d6b4a8;
      --pk-border: rgba(251, 146, 60, 0.26);
      --pk-pro: #fb923c;
      --pk-pro-glow: rgba(251, 146, 60, 0.32);
      --pk-gold: #facc15;
      --pk-purple: #f43f5e;
    }

    [data-theme="cyberpunk"] #${VIEW_ID} {
      --pk-bg-card: rgba(12, 14, 34, 0.92);
      --pk-bg-slot: rgba(18, 22, 48, 0.95);
      --pk-text-main: #eef9ff;
      --pk-text-muted: #9cb4d8;
      --pk-border: rgba(0, 240, 255, 0.26);
      --pk-pro: #00f0ff;
      --pk-pro-glow: rgba(0, 240, 255, 0.34);
      --pk-gold: #ff2a85;
      --pk-purple: #8b5cf6;
    }

    #${VIEW_ID},
    #${VIEW_ID} *,
    #${VIEW_ID} *::before,
    #${VIEW_ID} *::after {
      box-sizing: border-box;
    }

    #${VIEW_ID} .gf-paket-hero {
      text-align: center;
      margin-bottom: 18px;
    }

    #${VIEW_ID} .gf-paket-title {
      margin: 0;
      font-size: clamp(1.16rem, 4.5vw, 1.85rem);
      font-weight: 800;
      letter-spacing: 0.02em;
      line-height: 1.25;
      color: var(--pk-text-main);
    }

    #${VIEW_ID} .gf-paket-subtitle {
      margin: 6px 0 0;
      font-size: 0.86rem;
      color: var(--pk-text-muted);
    }

    #${VIEW_ID} .gf-gateway-pill {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-top: 12px;
      padding: 6px 14px;
      border-radius: 999px;
      background: rgba(34, 229, 139, 0.10);
      border: 1px solid rgba(34, 229, 139, 0.35);
      color: var(--pk-pro);
      font-size: 0.72rem;
      font-weight: 600;
    }

    #${VIEW_ID} .gf-mobile-filter {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
      margin-bottom: 18px;
      padding: 4px;
      background: var(--pk-bg-slot);
      border: 1px solid var(--pk-border);
      border-radius: 12px;
    }

    #${VIEW_ID} .gf-filter-tab {
      min-height: 36px;
      border: 0;
      border-radius: 9px;
      background: transparent;
      color: var(--pk-text-muted);
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
    }

    #${VIEW_ID} .gf-filter-tab.active {
      background: var(--pk-pro);
      color: #04130c;
      font-weight: 700;
    }

    #${VIEW_ID} .gf-pricing-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 18px;
      align-items: stretch;
    }

    @media (min-width: 860px) {
      #${VIEW_ID} .gf-mobile-filter {
        display: none;
      }

      #${VIEW_ID} .gf-pricing-grid {
        grid-template-columns: repeat(3, 1fr);
        gap: 18px;
        align-items: center;
      }
    }

    #${VIEW_ID} .gf-plan-card {
      position: relative;
      display: flex;
      flex-direction: column;
      padding: 22px 16px 18px;
      border-radius: 18px;
      background: var(--pk-bg-card);
      border: 1px solid var(--pk-border);
      backdrop-filter: blur(12px);
    }

    #${VIEW_ID} .gf-plan-card.is-hidden {
      display: none;
    }

    #${VIEW_ID} .gf-plan-pro {
      border: 1.5px solid var(--pk-pro);
      background: linear-gradient(180deg, rgba(34, 229, 139, 0.14) 0%, var(--pk-bg-card) 48%);
      box-shadow: 0 0 28px var(--pk-pro-glow);
    }

    @media (min-width: 860px) {
      #${VIEW_ID} .gf-plan-pro {
        padding-top: 28px;
        padding-bottom: 24px;
      }
    }

    #${VIEW_ID} .gf-plan-eksklusif {
      border: 1.5px solid transparent;
      background:
        linear-gradient(180deg, rgba(229, 184, 75, 0.12) 0%, rgba(155, 92, 255, 0.12) 55%, var(--pk-bg-card) 100%) padding-box,
        linear-gradient(180deg, var(--pk-gold), var(--pk-purple)) border-box;
      box-shadow: 0 0 24px rgba(155, 92, 255, 0.20);
    }

    #${VIEW_ID} .gf-plan-chip {
      position: absolute;
      top: -11px;
      left: 50%;
      transform: translateX(-50%);
      padding: 3px 12px;
      border-radius: 999px;
      font-size: 0.65rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      white-space: nowrap;
    }

    #${VIEW_ID} .gf-chip-neutral {
      background: #23303b;
      color: #cbd5e1;
      border: 1px solid var(--pk-border);
    }

    #${VIEW_ID} .gf-chip-pro {
      background: var(--pk-pro);
      color: #03150c;
    }

    #${VIEW_ID} .gf-chip-eksklusif {
      background: linear-gradient(90deg, #eab308, #f59e0b);
      color: #1c1102;
    }

    #${VIEW_ID} .gf-plan-header {
      text-align: center;
      margin-top: 4px;
    }

    #${VIEW_ID} .gf-plan-name {
      margin: 0;
      font-size: 1.15rem;
      font-weight: 800;
      letter-spacing: 0.04em;
    }

    #${VIEW_ID} .gf-plan-pro .gf-plan-name {
      color: var(--pk-pro);
      font-size: 1.3rem;
    }

    #${VIEW_ID} .gf-plan-eksklusif .gf-plan-name {
      color: var(--pk-gold);
    }

    #${VIEW_ID} .gf-plan-tagline {
      margin: 3px 0 0;
      font-size: 0.76rem;
      color: var(--pk-text-muted);
    }

    #${VIEW_ID} .gf-plan-price-box {
      text-align: center;
      margin: 14px 0;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--pk-border);
      font-variant-numeric: tabular-nums;
    }

    #${VIEW_ID} .gf-plan-price {
      font-size: 1.65rem;
      font-weight: 800;
      color: var(--pk-text-main);
    }

    #${VIEW_ID} .gf-plan-price span {
      font-size: 0.85rem;
      font-weight: 500;
      color: var(--pk-text-muted);
    }

    #${VIEW_ID} .gf-plan-usdt {
      margin-top: 4px;
      font-size: 0.82rem;
      font-weight: 700;
      color: var(--pk-pro);
    }

    #${VIEW_ID} .gf-plan-eksklusif .gf-plan-usdt {
      color: var(--pk-gold);
    }

    #${VIEW_ID} .gf-feature-list {
      list-style: none;
      margin: 0 0 18px;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
      flex: 1;
    }

    #${VIEW_ID} .gf-feature-list li {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      font-size: 0.81rem;
      line-height: 1.45;
      color: var(--pk-text-main);
    }

    #${VIEW_ID} .gf-feature-list li.is-locked {
      color: var(--pk-text-muted);
    }

    #${VIEW_ID} .gf-ico-check {
      color: var(--pk-pro);
      font-weight: 800;
      flex-shrink: 0;
    }

    #${VIEW_ID} .gf-plan-eksklusif .gf-ico-check {
      color: var(--pk-gold);
    }

    #${VIEW_ID} .gf-ico-lock {
      font-size: 0.78rem;
      flex-shrink: 0;
    }

    #${VIEW_ID} .gf-btn {
      width: 100%;
      min-height: 44px;
      padding: 10px 14px;
      border-radius: 11px;
      border: 1px solid transparent;
      font-size: 0.84rem;
      font-weight: 800;
      letter-spacing: 0.02em;
      cursor: pointer;
    }

    #${VIEW_ID} .gf-btn:active {
      transform: scale(0.98);
    }

    #${VIEW_ID} .gf-btn-pemula {
      background: var(--pk-bg-slot);
      border-color: var(--pk-border);
      color: var(--pk-text-main);
    }

    #${VIEW_ID} .gf-btn-pro {
      background: var(--pk-pro);
      color: #03150c;
      box-shadow: 0 6px 20px var(--pk-pro-glow);
    }

    #${VIEW_ID} .gf-btn-eksklusif {
      background: linear-gradient(90deg, #eab308, #d97706);
      color: #160e02;
    }

    #${VIEW_ID} .gf-payment-banner {
      margin-top: 20px;
      padding: 18px 14px;
      border-radius: 18px;
      background: var(--pk-bg-card);
      border: 1px solid var(--pk-border);
      text-align: center;
    }

    #${VIEW_ID} .gf-payment-title {
      margin: 0;
      font-size: 0.98rem;
      font-weight: 800;
      letter-spacing: 0.04em;
    }

    #${VIEW_ID} .gf-payment-sub {
      margin: 4px 0 0;
      font-size: 0.78rem;
      color: var(--pk-text-muted);
    }

    #${VIEW_ID} .gf-stack-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      max-width: 440px;
      margin: 16px auto 14px;
    }

    #${VIEW_ID} .gf-stack-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      font-size: 0.72rem;
      color: var(--pk-text-muted);
      font-weight: 600;
    }

    #${VIEW_ID} .gf-stack-icon {
      position: relative;
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: var(--pk-bg-slot);
      border: 1px solid var(--pk-border);
    }

    #${VIEW_ID} .gf-ico-python {
      color: #38bdf8;
    }

    #${VIEW_ID} .gf-ico-js {
      background: #f7df1e;
      color: #111827;
      font-weight: 900;
      font-size: 0.95rem;
    }

    #${VIEW_ID} .gf-ico-chain {
      color: #cbd5e1;
    }

    #${VIEW_ID} .gf-ico-usdt {
      background: rgba(38, 161, 123, 0.18);
      border-color: rgba(38, 161, 123, 0.5);
      color: #26a17b;
    }

    #${VIEW_ID} .gf-usdt-symbol {
      font-size: 1.2rem;
      font-weight: 900;
    }

    #${VIEW_ID} .gf-bep-tag {
      position: absolute;
      bottom: -5px;
      padding: 1px 5px;
      border-radius: 999px;
      background: #f3ba2f;
      color: #141103;
      font-size: 0.54rem;
      font-weight: 900;
    }

    #${VIEW_ID} .gf-payment-note {
      margin: 0;
      font-size: 0.74rem;
      line-height: 1.45;
      color: var(--pk-text-muted);
    }

    .gf-paket-toast {
      position: fixed;
      left: 50%;
      bottom: calc(88px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%) translateY(16px);
      z-index: 9999;
      width: min(92vw, 420px);
      padding: 11px 14px;
      border-radius: 12px;
      background: rgba(15, 23, 30, 0.96);
      border: 1px solid #22e58b;
      color: #f3f7fa;
      font-size: 0.8rem;
      text-align: center;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.2s ease, transform 0.2s ease;
    }

    .gf-paket-toast.is-visible {
      opacity: 1;
      transform: translateX(-50%) translateY(0);
    }
  `;

  const PAKET_MARKUP = `
    <div class="gf-paket-wrap">
      <header class="gf-paket-hero">
        <h1 class="gf-paket-title">GENZ FOREX • HUB PAKET TRADING</h1>
        <p class="gf-paket-subtitle">Tingkatkan Analisis Anda dengan AI &amp; Sinyal Profesional</p>
        <div class="gf-gateway-pill">
          <span>100% On-Chain Payment Gateway • USDT BEP20 • Python + JS</span>
        </div>
      </header>

      <div class="gf-mobile-filter" role="tablist" aria-label="Filter Tampilan Paket">
        <button type="button" class="gf-filter-tab active" data-gf-filter="all">Semua Paket</button>
        <button type="button" class="gf-filter-tab" data-gf-filter="pemula">Pemula</button>
        <button type="button" class="gf-filter-tab" data-gf-filter="pro">Pro</button>
        <button type="button" class="gf-filter-tab" data-gf-filter="eksklusif">Eksklusif</button>
      </div>

      <div class="gf-pricing-grid" id="gfPricingGrid">
        <!-- 1. PAKET PEMULA -->
        <article class="gf-plan-card gf-plan-pemula" data-gf-card="pemula">
          <span class="gf-plan-chip gf-chip-neutral">Compact</span>
          <div class="gf-plan-header">
            <h2 class="gf-plan-name">PEMULA</h2>
            <p class="gf-plan-tagline">Dasar &amp; Esensial</p>
          </div>

          <div class="gf-plan-price-box">
            <div class="gf-plan-price">Rp 30K <span>/ bln</span></div>
            <div class="gf-plan-usdt">(~1.64 USDT)</div>
          </div>

          <ul class="gf-feature-list">
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Timeframe 1M-D1 normal</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Sinyal Buy saja (tanpa harga entry, SL &amp; TP)</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Hanya Slot Komoditi terbuka (1 pair)</span>
            </li>
            <li class="is-locked">
              <span class="gf-ico-lock" aria-hidden="true">🔒</span>
              <span>News, Kalender, Kalkulator, AI Scanner &amp; SNR/SND otomatis terkunci</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Ringkasan Market normal standar</span>
            </li>
          </ul>

          <button type="button" class="gf-btn gf-btn-pemula" data-gf-select="pemula">
            Pilih Pemula
          </button>
        </article>

        <!-- 2. PAKET PRO -->
        <article class="gf-plan-card gf-plan-pro" data-gf-card="pro">
          <span class="gf-plan-chip gf-chip-pro">PALING POPULER • REKOMENDASI AI</span>
          <div class="gf-plan-header">
            <h2 class="gf-plan-name">PRO</h2>
            <p class="gf-plan-tagline">AI SCANNER UNLOCKED</p>
          </div>

          <div class="gf-plan-price-box">
            <div class="gf-plan-price">Rp 300K <span>/ bln</span></div>
            <div class="gf-plan-usdt">(~16.30 USDT)</div>
          </div>

          <ul class="gf-feature-list">
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>AI Scanner standar / stabil</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Kalender &amp; News terbuka</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Kalkulator mendukung perhitungan USD &amp; Cent</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Sinyal akurat muncul bacaan BUY, titik entry, TP &amp; SL</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>SNR &amp; SND otomatis di layar Chart lengkap dengan level harga</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Pair terbuka: Komoditi, Forex &amp; Crypto</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Timeframe 1M-D1 normal</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Ringkasan Market stabil / sempurna</span>
            </li>
          </ul>

          <button type="button" class="gf-btn gf-btn-pro" data-gf-select="pro">
            BERLANGGANAN PRO SEKARANG
          </button>
        </article>

        <!-- 3. PAKET EKSKLUSIF -->
        <article class="gf-plan-card gf-plan-eksklusif" data-gf-card="eksklusif">
          <span class="gf-plan-chip gf-chip-eksklusif">LENGKAP • PRO LEVEL</span>
          <div class="gf-plan-header">
            <h2 class="gf-plan-name">EKSKLUSIF</h2>
            <p class="gf-plan-tagline">Premium Dual-Tone</p>
          </div>

          <div class="gf-plan-price-box">
            <div class="gf-plan-price">Rp 550K <span>/ bln</span></div>
            <div class="gf-plan-usdt">(~29.88 USDT)</div>
          </div>

          <ul class="gf-feature-list">
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>News super real-time dari 12 sumber (tiap 2 jam / beda maks 1–3 menit: Geopolitik, Makro/Mikro, FedWatch, Forex, Oil &amp; Ekonomi)</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>AI Chart Scanner tingkat lanjut super stabil &amp; cepat</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Timeframe 1M-D1 normal</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Sinyal adaptif Pepperstone real-time + makro &amp; emas: deteksi harga pucuk (auto skip &amp; riset ulang), TP:SL 1:1 (target 500–1000+ pips &amp; level harga), mode scalping/skip saat gonjang-ganjing, Buy/Sell &amp; auto-reset sinyal saat SL/TP kena</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Indikator struktur market otomatis di Chart: FVG, SNR, SND, +OB, -OB, RBS, SBR, BOS &amp; CHoCH (edukasi visual)</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Akses semua slot pair terbuka (Slot 1–11)</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Ringkasan Market super stabil &amp; akurat (auto berubah jadi Ringkasan Penting saat rilis NFP, ADP, CPI, PCE, PPI, GDP, PMI, ISM, Retail Sales, FOMC &amp; FedWatch)</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Kalender &amp; Kalkulator mendukung perhitungan USD &amp; Cent</span>
            </li>
          </ul>

          <button type="button" class="gf-btn gf-btn-eksklusif" data-gf-select="eksklusif">
            Ambil Eksklusif
          </button>
        </article>
      </div>

      <section class="gf-payment-banner" aria-label="Sistem Pembayaran Mandiri">
        <h3 class="gf-payment-title">SISTEM PEMBAYARAN MANDIRI</h3>
        <p class="gf-payment-sub">Blockchain + Python + JavaScript • USDT (BEP20 / BNB Smart Chain)</p>

        <div class="gf-stack-grid">
          <div class="gf-stack-item">
            <div class="gf-stack-icon gf-ico-python" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                <path d="M11.9 2C7.8 2 8.1 3.8 8.1 3.8v1.9h4v.6H6.5S3.8 6 3.8 10.1c0 4.1 2.4 4 2.4 4h1.4v-1.9s-.1-2.4 2.3-2.4h4s2.2.1 2.2-2.1V4.1S16.4 2 11.9 2zm-2.2 1.2c.4 0 .7.3.7.7s-.3.7-.7.7-.7-.3-.7-.7.3-.7.7-.7z"/>
                <path d="M12.1 22c4.1 0 3.8-1.8 3.8-1.8v-1.9h-4v-.6h5.6s2.7.3 2.7-3.8c0-4.1-2.4-4-2.4-4h-1.4v1.9s.1 2.4-2.3 2.4h-4s-2.2-.1-2.2 2.1v3.6S7.6 22 12.1 22zm2.2-1.2c-.4 0-.7-.3-.7-.7s.3-.7.7-.7.7.3.7.7-.3.7-.7.7z"/>
              </svg>
            </div>
            <span>Python</span>
          </div>

          <div class="gf-stack-item">
            <div class="gf-stack-icon gf-ico-js" aria-hidden="true">JS</div>
            <span>JavaScript</span>
          </div>

          <div class="gf-stack-item">
            <div class="gf-stack-icon gf-ico-chain" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
                <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
                <line x1="12" y1="22.08" x2="12" y2="12"/>
              </svg>
            </div>
            <span>Blockchain</span>
          </div>

          <div class="gf-stack-item">
            <div class="gf-stack-icon gf-ico-usdt" aria-hidden="true">
              <span class="gf-usdt-symbol">₮</span>
              <span class="gf-bep-tag">BEP20</span>
            </div>
            <span>USDT BEP20</span>
          </div>
        </div>

        <p class="gf-payment-note">
          Verifikasi on-chain oleh Python &amp; JavaScript • Wallet BEP20 (Rabby Wallet) &amp; cadangan BNB untuk kirim keluar
        </p>
      </section>
    </div>
  `;

  let toastTimer = null;

  function injectScopedStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const styleEl = document.createElement("style");
    styleEl.id = STYLE_ID;
    styleEl.textContent = SCOPED_CSS;
    document.head.appendChild(styleEl);
  }

  function showPaketToast(message) {
    let toastEl = document.getElementById("gfPaketToast");
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.id = "gfPaketToast";
      toastEl.className = "gf-paket-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }

    toastEl.textContent = message;
    toastEl.classList.add("is-visible");

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("is-visible");
    }, 3200);
  }

  function bindSectionEvents(sec) {
    if (!sec || sec.dataset.gfPaketBound === "1") return;
    sec.dataset.gfPaketBound = "1";

    const filterBtns = sec.querySelectorAll("[data-gf-filter]");
    const cards = sec.querySelectorAll("[data-gf-card]");

    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-gf-filter");
        filterBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");

        cards.forEach((card) => {
          const plan = card.getAttribute("data-gf-card");
          const visible = target === "all" || plan === target;
          card.classList.toggle("is-hidden", !visible);
        });
      });
    });

    sec.querySelectorAll("[data-gf-select]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-gf-select");
        const selected = PAKET_CATALOG[key];
        if (!selected) return;

        window.GENZ_SELECTED_PAKET = selected;
        if (window.GenZHub && typeof window.GenZHub.emit === "function") {
          window.GenZHub.emit("paket:selected", selected);
        }

        showPaketToast(
          `Paket ${selected.nama} (${selected.hargaLabel} • ~${selected.usdtAmount.toFixed(2)} USDT BEP20) dipilih. Sistem pembayaran siap disambungkan.`
        );
      });
    });
  }

  function ensureSection(host) {
    injectScopedStyles();

    let sec = document.getElementById(VIEW_ID);
    if (!sec) {
      sec = document.createElement("section");
      sec.id = VIEW_ID;
      sec.className = "hidden";
      sec.setAttribute("aria-label", "Hub Paket Trading");

      const targetHost =
        host ||
        (window.GenZHub && typeof window.GenZHub.ensureMainHost === "function"
          ? window.GenZHub.ensureMainHost()
          : null) ||
        document.querySelector("main") ||
        document.getElementById("view-beranda")?.parentElement ||
        document.body;

      targetHost.appendChild(sec);
    }

    if (!sec.querySelector("#gfPricingGrid")) {
      sec.innerHTML = PAKET_MARKUP;
    }

    bindSectionEvents(sec);
    return sec;
  }

  const boot = () => {
    ensureSection();
    if (window.GenZHub && typeof window.GenZHub.register === "function") {
      window.GenZHub.register(MODULE_NAME, {
        ensureView: ensureSection,
        getCatalog: () => PAKET_CATALOG
      });
    }
  };

  window.GenZPaketModule = {
    ready: true,
    module: "Paket.js",
    ensureView: ensureSection,
    getCatalog: () => PAKET_CATALOG
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
