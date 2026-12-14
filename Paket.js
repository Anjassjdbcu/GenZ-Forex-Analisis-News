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
      width: 100%;
      max-width: 1040px;
      margin: 0 auto;
      padding: calc(14px + env(safe-area-inset-top, 0px)) 8px calc(114px + env(safe-area-inset-bottom, 0px));
      color: #f3f7fa;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background:
        radial-gradient(ellipse 80% 34% at 50% 4%, rgba(34, 211, 136, 0.16), transparent 70%),
        radial-gradient(ellipse 65% 32% at 50% 44%, rgba(34, 211, 136, 0.12), transparent 72%);
    }

    #${VIEW_ID},
    #${VIEW_ID} *,
    #${VIEW_ID} *::before,
    #${VIEW_ID} *::after {
      box-sizing: border-box;
    }

    /* Hero Header */
    #${VIEW_ID} .gf-paket-hero {
      text-align: center;
      margin-bottom: 18px;
      padding: 0 4px;
    }

    #${VIEW_ID} .gf-paket-title {
      margin: 0;
      font-size: clamp(1.06rem, 4.4vw, 1.75rem);
      font-weight: 800;
      letter-spacing: 0.02em;
      line-height: 1.25;
      color: #f8fafc;
    }

    #${VIEW_ID} .gf-paket-subtitle {
      margin: 5px 0 0;
      font-size: clamp(0.75rem, 3.1vw, 0.92rem);
      color: #cbd5e1;
      line-height: 1.35;
    }

    #${VIEW_ID} .gf-gateway-pill {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-top: 10px;
      padding: 5px 12px;
      border-radius: 999px;
      background: rgba(15, 38, 32, 0.88);
      border: 1px solid rgba(44, 230, 138, 0.35);
      color: #a7f3d0;
      font-size: clamp(0.64rem, 2.6vw, 0.76rem);
      font-weight: 600;
      letter-spacing: 0.01em;
    }

    /* Grid 3 Kolom Sejajar di Mobile & Desktop (100% Seperti Foto Referensi) */
    #${VIEW_ID} .gf-pricing-grid {
      display: grid;
      grid-template-columns: minmax(0, 0.93fr) minmax(0, 1.14fr) minmax(0, 0.93fr);
      gap: 6px;
      align-items: center;
      margin-top: 8px;
    }

    @media (min-width: 640px) {
      #${VIEW_ID} {
        padding-left: 16px;
        padding-right: 16px;
      }

      #${VIEW_ID} .gf-pricing-grid {
        gap: 16px;
      }
    }

    /* Base Card */
    #${VIEW_ID} .gf-plan-card {
      position: relative;
      display: flex;
      flex-direction: column;
      height: 100%;
      padding: 16px 7px 10px;
      border-radius: 14px;
      transition: transform 0.18s ease;
    }

    @media (min-width: 640px) {
      #${VIEW_ID} .gf-plan-card {
        padding: 24px 16px 18px;
        border-radius: 18px;
      }
    }

    /* 1. KARTU PEMULA (Kiri - Dark Slate) */
    #${VIEW_ID} .gf-plan-pemula {
      background: linear-gradient(180deg, rgba(22, 31, 40, 0.95) 0%, rgba(13, 19, 26, 0.98) 100%);
      border: 1px solid rgba(148, 163, 184, 0.24);
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.45);
    }

    /* 2. KARTU PRO (Tengah - Emerald Glowing & Lebih Tinggi) */
    #${VIEW_ID} .gf-plan-pro {
      padding-top: 22px;
      padding-bottom: 14px;
      background: linear-gradient(180deg, rgba(20, 72, 55, 0.92) 0%, rgba(11, 27, 24, 0.97) 52%, rgba(9, 20, 19, 0.99) 100%);
      border: 1.5px solid #2ce68a;
      box-shadow:
        0 0 26px rgba(44, 230, 138, 0.30),
        inset 0 0 22px rgba(44, 230, 138, 0.10);
      z-index: 2;
    }

    @media (min-width: 640px) {
      #${VIEW_ID} .gf-plan-pro {
        padding-top: 30px;
        padding-bottom: 24px;
      }
    }

    /* 3. KARTU EKSKLUSIF (Kanan - Gelap Obsidian + Aksen Emas & Border Emas-Ungu Tanpa Pink) */
    #${VIEW_ID} .gf-plan-eksklusif {
      background: linear-gradient(180deg, #211b13 0%, #141219 54%, #100e17 100%);
      border: 1px solid rgba(229, 184, 75, 0.45);
      box-shadow:
        0 0 20px rgba(124, 58, 237, 0.18),
        inset 0 1px 0 rgba(229, 184, 75, 0.22);
    }

    #${VIEW_ID} .gf-plan-eksklusif::before {
      content: "";
      position: absolute;
      inset: -1px;
      border-radius: inherit;
      padding: 1.4px;
      background: linear-gradient(180deg, #e5b84b 0%, #c89632 45%, #7c3aed 100%);
      -webkit-mask:
        linear-gradient(#fff 0 0) content-box,
        linear-gradient(#fff 0 0);
      -webkit-mask-composite: xor;
      mask-composite: exclude;
      pointer-events: none;
    }

    /* Pill Badge Atas Kartu */
    #${VIEW_ID} .gf-plan-chip {
      position: absolute;
      top: -9px;
      left: 50%;
      transform: translateX(-50%);
      max-width: 96%;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: clamp(0.46rem, 1.85vw, 0.65rem);
      font-weight: 800;
      letter-spacing: 0.02em;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      text-align: center;
    }

    @media (min-width: 640px) {
      #${VIEW_ID} .gf-plan-chip {
        top: -11px;
        padding: 3px 12px;
      }
    }

    #${VIEW_ID} .gf-chip-neutral {
      background: #25313d;
      color: #cbd5e1;
      border: 1px solid rgba(148, 163, 184, 0.28);
    }

    #${VIEW_ID} .gf-chip-pro {
      background: #2ce68a;
      color: #03170d;
      box-shadow: 0 2px 10px rgba(44, 230, 138, 0.4);
    }

    #${VIEW_ID} .gf-chip-eksklusif {
      background: linear-gradient(90deg, #e6b94c, #c8962e);
      color: #1b1203;
    }

    /* Nama Paket & Tagline */
    #${VIEW_ID} .gf-plan-header {
      text-align: center;
      margin-top: 2px;
    }

    #${VIEW_ID} .gf-plan-name {
      margin: 0;
      font-size: clamp(0.76rem, 3.1vw, 1.15rem);
      font-weight: 800;
      letter-spacing: 0.03em;
      line-height: 1.2;
      color: #f8fafc;
    }

    #${VIEW_ID} .gf-plan-pro .gf-plan-name {
      color: #34f596;
      font-size: clamp(0.92rem, 3.8vw, 1.35rem);
    }

    #${VIEW_ID} .gf-plan-eksklusif .gf-plan-name {
      color: #eab94c;
    }

    #${VIEW_ID} .gf-plan-tagline {
      margin: 2px 0 0;
      font-size: clamp(0.54rem, 2.1vw, 0.76rem);
      color: #94a3b8;
      line-height: 1.25;
    }

    #${VIEW_ID} .gf-plan-pro .gf-plan-tagline {
      color: #6ee7b7;
      font-weight: 600;
    }

    #${VIEW_ID} .gf-plan-eksklusif .gf-plan-tagline {
      color: #b8a57e;
    }

    /* Kotak Harga & USDT */
    #${VIEW_ID} .gf-plan-price-box {
      text-align: center;
      margin: 8px 0;
      padding-bottom: 8px;
      border-bottom: 1px solid rgba(148, 163, 184, 0.16);
      font-variant-numeric: tabular-nums;
    }

    @media (min-width: 640px) {
      #${VIEW_ID} .gf-plan-price-box {
        margin: 14px 0;
        padding-bottom: 14px;
      }
    }

    #${VIEW_ID} .gf-plan-price {
      font-size: clamp(0.86rem, 3.6vw, 1.65rem);
      font-weight: 800;
      color: #ffffff;
      line-height: 1.15;
    }

    #${VIEW_ID} .gf-plan-pro .gf-plan-price {
      font-size: clamp(0.96rem, 4vw, 1.78rem);
    }

    #${VIEW_ID} .gf-plan-eksklusif .gf-plan-price {
      color: #eab94c;
    }

    #${VIEW_ID} .gf-plan-price span {
      font-size: clamp(0.54rem, 2.1vw, 0.85rem);
      font-weight: 500;
      color: #94a3b8;
    }

    #${VIEW_ID} .gf-plan-usdt {
      margin-top: 2px;
      font-size: clamp(0.55rem, 2.2vw, 0.82rem);
      font-weight: 600;
      color: #8ea4b8;
    }

    #${VIEW_ID} .gf-plan-pro .gf-plan-usdt {
      color: #34d399;
    }

    #${VIEW_ID} .gf-plan-eksklusif .gf-plan-usdt {
      color: #c7a458;
    }

    /* Daftar Fitur (Rapat & Tajam untuk Layar Mobile 3 Kolom) */
    #${VIEW_ID} .gf-feature-list {
      list-style: none;
      margin: 0 0 10px;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex: 1;
    }

    @media (min-width: 640px) {
      #${VIEW_ID} .gf-feature-list {
        gap: 10px;
        margin-bottom: 18px;
      }
    }

    #${VIEW_ID} .gf-feature-list li {
      display: flex;
      align-items: flex-start;
      gap: 4px;
      font-size: clamp(0.56rem, 2.25vw, 0.81rem);
      line-height: 1.32;
      color: #e2e8f0;
      word-break: break-word;
    }

    @media (min-width: 640px) {
      #${VIEW_ID} .gf-feature-list li {
        gap: 8px;
        line-height: 1.45;
      }
    }

    #${VIEW_ID} .gf-feature-list li.is-locked {
      color: #94a3b8;
    }

    #${VIEW_ID} .gf-ico-check {
      color: #2ce68a;
      font-weight: 800;
      flex-shrink: 0;
      line-height: 1.25;
    }

    #${VIEW_ID} .gf-plan-pemula .gf-ico-check {
      color: #64748b;
    }

    #${VIEW_ID} .gf-plan-eksklusif .gf-ico-check {
      color: #e5b84b;
    }

    #${VIEW_ID} .gf-ico-lock {
      font-size: clamp(0.54rem, 2.1vw, 0.78rem);
      flex-shrink: 0;
      line-height: 1.25;
    }

    /* Tombol CTA Bawah Kartu */
    #${VIEW_ID} .gf-btn {
      width: 100%;
      min-height: 32px;
      padding: 6px 6px;
      border-radius: 8px;
      border: 1px solid transparent;
      font-size: clamp(0.56rem, 2.25vw, 0.82rem);
      font-weight: 800;
      line-height: 1.2;
      letter-spacing: 0.01em;
      cursor: pointer;
      text-align: center;
    }

    @media (min-width: 640px) {
      #${VIEW_ID} .gf-btn {
        min-height: 44px;
        padding: 10px 14px;
        border-radius: 11px;
      }
    }

    #${VIEW_ID} .gf-btn:active {
      transform: scale(0.97);
    }

    #${VIEW_ID} .gf-btn-pemula {
      background: #1b2530;
      border-color: rgba(148, 163, 184, 0.28);
      color: #f8fafc;
    }

    #${VIEW_ID} .gf-btn-pro {
      background: linear-gradient(180deg, #34f596 0%, #12b972 100%);
      color: #03160d;
      box-shadow: 0 4px 16px rgba(44, 230, 138, 0.35);
    }

    #${VIEW_ID} .gf-btn-eksklusif {
      background: linear-gradient(180deg, #e2b44b 0%, #b88827 100%);
      color: #171002;
      box-shadow: 0 4px 14px rgba(226, 180, 75, 0.25);
    }

    /* Panel Bawah: Sistem Pembayaran Mandiri */
    #${VIEW_ID} .gf-payment-banner {
      margin-top: 16px;
      padding: 16px 12px;
      border-radius: 16px;
      background: linear-gradient(180deg, rgba(18, 26, 34, 0.94) 0%, rgba(12, 18, 24, 0.98) 100%);
      border: 1px solid rgba(148, 163, 184, 0.22);
      text-align: center;
    }

    #${VIEW_ID} .gf-payment-title {
      margin: 0;
      font-size: clamp(0.84rem, 3.4vw, 1.05rem);
      font-weight: 800;
      letter-spacing: 0.04em;
      color: #f8fafc;
    }

    #${VIEW_ID} .gf-payment-sub {
      margin: 4px 0 0;
      font-size: clamp(0.66rem, 2.7vw, 0.8rem);
      color: #94a3b8;
    }

    #${VIEW_ID} .gf-stack-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
      max-width: 420px;
      margin: 14px auto 12px;
    }

    #${VIEW_ID} .gf-stack-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 5px;
      font-size: clamp(0.62rem, 2.5vw, 0.74rem);
      color: #94a3b8;
      font-weight: 600;
    }

    #${VIEW_ID} .gf-stack-icon {
      position: relative;
      display: grid;
      place-items: center;
      width: 42px;
      height: 42px;
      border-radius: 11px;
      background: rgba(24, 34, 44, 0.9);
      border: 1px solid rgba(148, 163, 184, 0.2);
    }

    #${VIEW_ID} .gf-ico-js {
      background: #f7df1e;
      border-color: #f7df1e;
      color: #111827;
      font-weight: 900;
      font-size: 0.92rem;
      align-items: end;
      justify-items: end;
      padding: 0 5px 3px 0;
    }

    #${VIEW_ID} .gf-ico-chain {
      color: #94a3b8;
    }

    #${VIEW_ID} .gf-ico-usdt {
      background: rgba(38, 161, 123, 0.16);
      border-color: rgba(38, 161, 123, 0.45);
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
      font-size: 0.52rem;
      font-weight: 900;
    }

    #${VIEW_ID} .gf-payment-note {
      margin: 0;
      font-size: clamp(0.64rem, 2.6vw, 0.76rem);
      line-height: 1.45;
      color: #94a3b8;
    }

    /* Toast Notifikasi Pilihan Paket */
    .gf-paket-toast {
      position: fixed;
      left: 50%;
      bottom: calc(88px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%) translateY(16px);
      z-index: 9999;
      width: min(92vw, 420px);
      padding: 11px 14px;
      border-radius: 12px;
      background: rgba(12, 20, 26, 0.97);
      border: 1px solid #2ce68a;
      color: #f3f7fa;
      font-size: 0.8rem;
      text-align: center;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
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
              <span>Sinyal Buy saja (tanpa harga, SL, TP)</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Hanya Slot Komoditi (1 pair)</span>
            </li>
            <li class="is-locked">
              <span class="gf-ico-lock" aria-hidden="true">🔒</span>
              <span>News, Kalender, Kalkulator, AI Scanner &amp; SNR/SND terkunci</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Ringkasan normal standar</span>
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
              <span>AI Scanner standar/stabil</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Kalender &amp; News terbuka</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Kalkulator USD &amp; Cent</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Sinyal akurat BUY, TP &amp; SL</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>SNR &amp; SND otomatis di Chart &amp; harga</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Pair Komoditi, Forex &amp; Crypto</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Timeframe 1M-D1 normal</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Ringkasan Market stabil/sempurna</span>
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
            <p class="gf-plan-tagline">Premium dual-tone</p>
          </div>

          <div class="gf-plan-price-box">
            <div class="gf-plan-price">Rp 550K <span>/ bln</span></div>
            <div class="gf-plan-usdt">(~29.88 USDT)</div>
          </div>

          <ul class="gf-feature-list">
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>News super real-time (12 sumber, tiap 2 jam / beda 1–3 mnt)</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>AI Chart Scanner lanjut super stabil &amp; cepat</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Timeframe 1M-D1 normal</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Sinyal adaptif Pepperstone (anti-pucuk, TP:SL 1:1, 500–1000+ pips, scalping/skip &amp; auto-reset)</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Indikator otomatis FVG, SNR, SND, +OB, -OB, RBS, SBR, BOS, CHoCH</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Semua slot 1-11 terbuka</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Ringkasan AS (NFP, ADP, CPI, PCE, PPI, GDP, PMI, ISM, Retail Sales, FOMC, FedWatch)</span>
            </li>
            <li class="is-included">
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Kalender &amp; Kalkulator USD/Cent</span>
            </li>
          </ul>

          <button type="button" class="gf-btn gf-btn-eksklusif" data-gf-select="eksklusif">
            Ambil Eksklusif
          </button>
        </article>
      </div>

      <!-- Panel Bawah: Sistem Pembayaran Mandiri -->
      <section class="gf-payment-banner" aria-label="Sistem Pembayaran Mandiri">
        <h3 class="gf-payment-title">SISTEM PEMBAYARAN MANDIRI</h3>
        <p class="gf-payment-sub">Blockchain + Python + JavaScript • USDT (BEP20 / BNB Smart Chain)</p>

        <div class="gf-stack-grid">
          <div class="gf-stack-item">
            <div class="gf-stack-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="24" height="24">
                <path fill="#3776ab" d="M11.9 2C7.8 2 8.1 3.8 8.1 3.8v1.9h4v.6H6.5S3.8 6 3.8 10.1c0 4.1 2.4 4 2.4 4h1.4v-1.9s-.1-2.4 2.3-2.4h4s2.2.1 2.2-2.1V4.1S16.4 2 11.9 2zm-2.2 1.2c.4 0 .7.3.7.7s-.3.7-.7.7-.7-.3-.7-.7.3-.7.7-.7z"/>
                <path fill="#ffd43b" d="M12.1 22c4.1 0 3.8-1.8 3.8-1.8v-1.9h-4v-.6h5.6s2.7.3 2.7-3.8c0-4.1-2.4-4-2.4-4h-1.4v1.9s.1 2.4-2.3 2.4h-4s-2.2-.1-2.2 2.1v3.6S7.6 22 12.1 22zm2.2-1.2c-.4 0-.7-.3-.7-.7s.3-.7.7-.7.7.3.7.7-.3.7-.7.7z"/>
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
              <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.9">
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
    let styleEl = document.getElementById(STYLE_ID);
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = STYLE_ID;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = SCOPED_CSS;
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
