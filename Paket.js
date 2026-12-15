(() => {
  "use strict";

  const MODULE_NAME = "paket";
  const VIEW_ID = "view-paket";
  const STYLE_ID = "gf-paket-scoped-style";
  const BANNER_VIDEO_SRC = "assets/genz-forex-banner.mp4";
  const EASE_OUT_EXPO = "cubic-bezier(0.22, 1, 0.36, 1)";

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

  const VIDEO_POSTER_FALLBACK =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720">' +
        '<defs><radialGradient id="g" cx="50%" cy="50%" r="60%">' +
        '<stop offset="0%" stop-color="#0f2942"/><stop offset="100%" stop-color="#05080f"/>' +
        "</radialGradient></defs>" +
        '<rect width="1280" height="720" fill="url(#g)"/>' +
        '<text x="640" y="340" text-anchor="middle" fill="#67e8f9" font-family="sans-serif" font-weight="900" font-size="96" letter-spacing="4">GenZ</text>' +
        '<text x="640" y="445" text-anchor="middle" fill="#facc15" font-family="sans-serif" font-weight="900" font-size="96" letter-spacing="4">Forex</text>' +
      "</svg>"
    );

  const FALLBACK_ICONS = {
    blockchain:
      "data:image/svg+xml;utf8," +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
          '<defs><radialGradient id="bg" cx="50%" cy="50%" r="50%">' +
          '<stop offset="0%" stop-color="#0ea5e9"/><stop offset="65%" stop-color="#0369a1"/><stop offset="100%" stop-color="#041322"/>' +
          "</radialGradient></defs>" +
          '<circle cx="60" cy="60" r="58" fill="url(#bg)" stroke="#38bdf8" stroke-width="3"/>' +
          '<circle cx="60" cy="60" r="46" fill="none" stroke="#67e8f9" stroke-width="2" stroke-dasharray="10 5 3 5"/>' +
          '<circle cx="60" cy="60" r="38" fill="none" stroke="#bae6fd" stroke-width="1.2" opacity="0.7"/>' +
          '<text x="60" y="54" text-anchor="middle" fill="#e0f2fe" font-family="sans-serif" font-weight="800" font-size="17" letter-spacing="1">BLOCK</text>' +
          '<text x="60" y="75" text-anchor="middle" fill="#e0f2fe" font-family="sans-serif" font-weight="800" font-size="17" letter-spacing="1">CHAIN</text>' +
        "</svg>"
      ),
    usdt:
      "data:image/svg+xml;utf8," +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">' +
          '<path fill="#009393" d="M26 12h68c5 0 8 3 10 8l13 26c2 4 1 9-2 13L66 110c-3 3-9 3-12 0L5 59c-3-4-4-9-2-13l13-26c2-5 5-8 10-8z"/>' +
          '<path fill="#ffffff" d="M33 27h54v11H66v12c16 1 28 4 28 9s-12 8-28 9v24H54V68c-16-1-28-4-28-9s12-8 28-9V38H33V27zm27 26c-13 0-22 2-22 5s9 5 22 5 22-2 22-5-9-5-22-5z"/>' +
        "</svg>"
      )
  };

  function stripSlop(rawText) {
    return String(rawText || "")
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .replace(/[*#`]+/g, "")
      .replace(/^(berikut adalah|penting untuk dicatat|kesimpulannya)[:\s,-]*/i, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  const SCOPED_CSS = `
    #${VIEW_ID}.hidden {
      display: none !important;
    }

    #${VIEW_ID} {
      width: 100vw;
      max-width: 100vw;
      margin-left: calc(50% - 50vw);
      margin-right: calc(50% - 50vw);
      overflow-x: hidden;
      contain: layout style;
      padding: env(safe-area-inset-top, 0px) 0 calc(86px + env(safe-area-inset-bottom, 0px));
      color: #f3f7fa;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background:
        radial-gradient(ellipse 90% 28% at 50% 24%, rgba(36, 198, 134, 0.16), transparent 72%),
        radial-gradient(ellipse 75% 36% at 50% 58%, rgba(40, 224, 144, 0.13), transparent 74%);
    }

    #${VIEW_ID},
    #${VIEW_ID} *,
    #${VIEW_ID} *::before,
    #${VIEW_ID} *::after {
      box-sizing: border-box;
    }

    /* Slot Video 16:9 Permanen Full-Bleed di Atas GenZ Forex */
    #${VIEW_ID} .gf-top-slot-16x9 {
      position: relative;
      display: block;
      width: 100%;
      aspect-ratio: 16 / 9;
      margin: 0;
      padding: 0;
      overflow: hidden;
      background: #05080f;
      border-bottom: 1px solid rgba(56, 242, 151, 0.24);
    }

    #${VIEW_ID} .gf-banner-video {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center;
      display: block;
      pointer-events: none;
    }

    #${VIEW_ID} .gf-paket-wrap {
      width: 100%;
      max-width: 100%;
      padding: 10px 8px 0;
    }

    /* Header Hero Ringkas */
    #${VIEW_ID} .gf-paket-hero {
      text-align: center;
      margin-bottom: 10px;
      transform-origin: 50% 50%;
    }

    #${VIEW_ID} .gf-paket-title {
      margin: 0;
      font-size: clamp(1.02rem, 4.4vw, 1.7rem);
      font-weight: 800;
      letter-spacing: 0.02em;
      line-height: 1.18;
      color: #ffffff;
    }

    #${VIEW_ID} .gf-paket-subtitle {
      margin: 3px 0 0;
      font-size: clamp(0.71rem, 2.95vw, 0.9rem);
      color: #c7d5e0;
      line-height: 1.25;
    }

    #${VIEW_ID} .gf-gateway-pill {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      margin-top: 7px;
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(16, 36, 34, 0.88);
      border: 1px solid rgba(110, 185, 155, 0.34);
      color: #dcebe5;
      font-size: clamp(8.5px, 2.38vw, 11.5px);
      font-weight: 600;
      white-space: nowrap;
    }

    /* Grid 3 Kolom Proporsional */
    #${VIEW_ID} .gf-pricing-grid {
      display: grid;
      grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.10fr) minmax(0, 0.95fr);
      gap: 5px;
      align-items: stretch;
      width: 100%;
      margin-top: 2px;
    }

    @media (min-width: 640px) {
      #${VIEW_ID} .gf-pricing-grid {
        gap: 14px;
      }
    }

    /* Base Card + Tactile Scale */
    #${VIEW_ID} .gf-plan-card {
      position: relative;
      display: flex;
      flex-direction: column;
      padding: 11px 5.5px 8px;
      border-radius: 13px;
      transform-origin: 50% 55%;
      transition: transform 140ms cubic-bezier(0.22, 1, 0.36, 1);
      -webkit-tap-highlight-color: transparent;
    }

    #${VIEW_ID} .gf-plan-card:active {
      transform: scale(0.985);
    }

    @media (min-width: 640px) {
      #${VIEW_ID} .gf-plan-card {
        padding: 20px 14px 16px;
        border-radius: 18px;
      }
    }

    /* 1. KARTU PEMULA */
    #${VIEW_ID} .gf-plan-pemula {
      margin-top: 10px;
      margin-bottom: 9px;
      background: linear-gradient(180deg, rgba(28, 37, 48, 0.94) 0%, rgba(15, 21, 29, 0.98) 100%);
      border: 1px solid rgba(135, 155, 180, 0.25);
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.42);
    }

    /* 2. KARTU PRO */
    #${VIEW_ID} .gf-plan-pro {
      margin-top: 0;
      margin-bottom: 0;
      padding-top: 15px;
      padding-bottom: 9px;
      background: linear-gradient(180deg, rgba(28, 104, 75, 0.93) 0%, rgba(14, 45, 36, 0.97) 44%, rgba(10, 25, 22, 0.99) 100%);
      border: 1.5px solid #38f297;
      box-shadow:
        0 0 26px rgba(46, 235, 145, 0.30),
        0 0 48px rgba(46, 235, 145, 0.12),
        inset 0 1px 16px rgba(56, 242, 151, 0.14);
      z-index: 2;
    }

    @media (min-width: 640px) {
      #${VIEW_ID} .gf-plan-pro {
        padding-top: 26px;
        padding-bottom: 20px;
      }
    }

    /* 3. KARTU EKSKLUSIF */
    #${VIEW_ID} .gf-plan-eksklusif {
      margin-top: 10px;
      margin-bottom: 9px;
      background: linear-gradient(180deg, rgba(50, 39, 20, 0.94) 0%, rgba(21, 19, 27, 0.97) 48%, rgba(24, 17, 36, 0.99) 100%);
      border: 1px solid rgba(226, 180, 75, 0.38);
      box-shadow:
        0 0 20px rgba(126, 58, 242, 0.20),
        inset 0 1px 14px rgba(229, 184, 75, 0.12);
    }

    #${VIEW_ID} .gf-plan-eksklusif::before {
      content: "";
      position: absolute;
      inset: -1px;
      border-radius: inherit;
      padding: 1.4px;
      background: linear-gradient(180deg, #e5b84b 0%, #c89632 42%, #7e3af2 100%);
      -webkit-mask:
        linear-gradient(#fff 0 0) content-box,
        linear-gradient(#fff 0 0);
      -webkit-mask-composite: xor;
      mask-composite: exclude;
      pointer-events: none;
    }

    /* Badge Atas Kartu */
    #${VIEW_ID} .gf-plan-chip {
      position: absolute;
      top: -8px;
      left: 50%;
      transform: translateX(-50%);
      padding: 1.5px 6px;
      border-radius: 999px;
      font-size: clamp(5.8px, 1.65vw, 9px);
      font-weight: 800;
      letter-spacing: 0.01em;
      line-height: 1.2;
      white-space: nowrap;
      text-align: center;
    }

    @media (min-width: 640px) {
      #${VIEW_ID} .gf-plan-chip {
        top: -10px;
        padding: 3px 12px;
        letter-spacing: 0.02em;
      }
    }

    #${VIEW_ID} .gf-chip-neutral {
      background: #2a3441;
      color: #dbe4ee;
      border: 1px solid rgba(148, 163, 184, 0.30);
    }

    #${VIEW_ID} .gf-chip-pro {
      background: #34f295;
      color: #042113;
      box-shadow: 0 2px 10px rgba(52, 242, 149, 0.38);
    }

    #${VIEW_ID} .gf-chip-eksklusif {
      background: linear-gradient(90deg, #e7bc56, #cfa038);
      color: #1e1404;
    }

    /* Header Kartu */
    #${VIEW_ID} .gf-plan-header {
      text-align: center;
      margin-top: 1px;
    }

    #${VIEW_ID} .gf-plan-name {
      margin: 0;
      font-size: clamp(0.72rem, 2.95vw, 1.12rem);
      font-weight: 800;
      letter-spacing: 0.03em;
      line-height: 1.15;
      color: #f8fafc;
    }

    #${VIEW_ID} .gf-plan-pro .gf-plan-name {
      color: #45f7a0;
      font-size: clamp(0.88rem, 3.65vw, 1.32rem);
    }

    #${VIEW_ID} .gf-plan-eksklusif .gf-plan-name {
      color: #eab94c;
    }

    #${VIEW_ID} .gf-plan-tagline {
      margin: 1.5px 0 0;
      font-size: clamp(0.51rem, 2vw, 0.74rem);
      color: #9eb0c2;
      line-height: 1.2;
    }

    #${VIEW_ID} .gf-plan-pro .gf-plan-tagline {
      color: #78e8b5;
      font-weight: 600;
    }

    #${VIEW_ID} .gf-plan-eksklusif .gf-plan-tagline {
      color: #c2ae83;
    }

    /* Kotak Harga & USDT */
    #${VIEW_ID} .gf-plan-price-box {
      text-align: center;
      margin: 5px 0 6px;
      padding-bottom: 6px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.10);
      font-variant-numeric: tabular-nums;
    }

    #${VIEW_ID} .gf-plan-pro .gf-plan-price-box {
      border-bottom-color: rgba(56, 242, 151, 0.22);
    }

    #${VIEW_ID} .gf-plan-eksklusif .gf-plan-price-box {
      border-bottom-color: rgba(229, 184, 75, 0.20);
    }

    @media (min-width: 640px) {
      #${VIEW_ID} .gf-plan-price-box {
        margin: 12px 0;
        padding-bottom: 12px;
      }
    }

    #${VIEW_ID} .gf-plan-price {
      font-size: clamp(0.82rem, 3.4vw, 1.55rem);
      font-weight: 800;
      color: #ffffff;
      line-height: 1.12;
      font-variant-numeric: tabular-nums;
    }

    #${VIEW_ID} .gf-plan-pro .gf-plan-price {
      font-size: clamp(0.92rem, 3.85vw, 1.7rem);
    }

    #${VIEW_ID} .gf-plan-eksklusif .gf-plan-price {
      color: #eab94c;
    }

    #${VIEW_ID} .gf-plan-price span {
      font-size: clamp(0.5rem, 1.95vw, 0.82rem);
      font-weight: 500;
      color: #9eb0c2;
    }

    #${VIEW_ID} .gf-plan-usdt {
      margin-top: 1.5px;
      font-size: clamp(0.52rem, 2.08vw, 0.78rem);
      font-weight: 600;
      color: #8ea4b8;
      font-variant-numeric: tabular-nums;
    }

    #${VIEW_ID} .gf-plan-pro .gf-plan-usdt {
      color: #46df98;
    }

    #${VIEW_ID} .gf-plan-eksklusif .gf-plan-usdt {
      color: #c7a458;
    }

    /* Daftar Fitur Padat & Tajam */
    #${VIEW_ID} .gf-feature-list {
      list-style: none;
      margin: 0 0 8px;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 3.5px;
    }

    @media (min-width: 640px) {
      #${VIEW_ID} .gf-feature-list {
        gap: 8px;
        margin-bottom: 16px;
      }
    }

    #${VIEW_ID} .gf-feature-list li {
      display: flex;
      align-items: flex-start;
      gap: 3.5px;
      font-size: clamp(0.51rem, 2.05vw, 0.76rem);
      line-height: 1.22;
      color: #e4ebf2;
      word-break: break-word;
    }

    @media (min-width: 640px) {
      #${VIEW_ID} .gf-feature-list li {
        gap: 7px;
        line-height: 1.4;
      }
    }

    #${VIEW_ID} .gf-feature-list li.is-locked {
      color: #9eb0c2;
    }

    #${VIEW_ID} .gf-ico-check {
      color: #38f297;
      font-weight: 800;
      flex-shrink: 0;
      line-height: 1.2;
    }

    #${VIEW_ID} .gf-plan-pemula .gf-ico-check {
      color: #a69677;
    }

    #${VIEW_ID} .gf-plan-eksklusif .gf-ico-check {
      color: #e5b84b;
    }

    #${VIEW_ID} .gf-ico-lock-svg {
      width: clamp(8.5px, 2.2vw, 11px);
      height: clamp(8.5px, 2.2vw, 11px);
      margin-top: 1px;
      color: #94a3b8;
      flex-shrink: 0;
    }

    /* Tombol CTA Bawah Kartu */
    #${VIEW_ID} .gf-btn {
      width: 100%;
      margin-top: auto;
      min-height: 26px;
      padding: 4.5px 4px;
      border-radius: 7px;
      border: 1px solid transparent;
      font-size: clamp(0.53rem, 2.08vw, 0.78rem);
      font-weight: 800;
      line-height: 1.15;
      letter-spacing: 0.01em;
      cursor: pointer;
      text-align: center;
      transition: transform 120ms cubic-bezier(0.22, 1, 0.36, 1), filter 120ms ease;
      -webkit-tap-highlight-color: transparent;
    }

    @media (min-width: 640px) {
      #${VIEW_ID} .gf-btn {
        min-height: 40px;
        padding: 9px 12px;
        border-radius: 10px;
      }
    }

    #${VIEW_ID} .gf-btn:active {
      transform: scale(0.955);
      filter: brightness(1.06);
    }

    #${VIEW_ID} .gf-btn-pemula {
      background: #202a36;
      border-color: rgba(148, 163, 184, 0.28);
      color: #f1f5f9;
    }

    #${VIEW_ID} .gf-btn-pro {
      background: linear-gradient(180deg, #43f59d 0%, #22c579 100%);
      color: #041f12;
      box-shadow: 0 4px 16px rgba(46, 235, 145, 0.34);
    }

    #${VIEW_ID} .gf-btn-eksklusif {
      background: linear-gradient(180deg, #dfb14b 0%, #bd8d2c 100%);
      color: #1a1103;
      box-shadow: 0 4px 14px rgba(226, 180, 75, 0.24);
    }

    /* Panel Bawah: Sistem Blockchain */
    #${VIEW_ID} .gf-payment-banner {
      width: 100%;
      margin-top: 9px;
      padding: 10px 10px;
      border-radius: 14px;
      background: linear-gradient(180deg, rgba(20, 29, 38, 0.94) 0%, rgba(13, 19, 26, 0.98) 100%);
      border: 1px solid rgba(135, 155, 180, 0.24);
      text-align: center;
      transform-origin: 50% 50%;
    }

    #${VIEW_ID} .gf-payment-title {
      margin: 0;
      font-size: clamp(0.78rem, 3.15vw, 1rem);
      font-weight: 800;
      letter-spacing: 0.04em;
      color: #ffffff;
    }

    #${VIEW_ID} .gf-payment-sub {
      margin: 2px 0 0;
      font-size: clamp(0.6rem, 2.45vw, 0.76rem);
      line-height: 1.25;
      color: #9eb0c2;
    }

    #${VIEW_ID} .gf-stack-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 4px;
      max-width: 380px;
      margin: 8px auto 7px;
    }

    #${VIEW_ID} .gf-stack-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      font-size: clamp(0.58rem, 2.35vw, 0.72rem);
      color: #9eb0c2;
      font-weight: 600;
    }

    #${VIEW_ID} .gf-stack-glyph {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
    }

    #${VIEW_ID} .gf-glyph-js {
      border-radius: 5px;
      background: #f7df1e;
      color: #111827;
      font-weight: 900;
      font-size: 0.84rem;
      align-items: flex-end;
      justify-content: flex-end;
      padding: 0 3px 2px 0;
      line-height: 1;
    }

    #${VIEW_ID} .gf-stack-img {
      width: 28px;
      height: 28px;
      display: block;
    }

    #${VIEW_ID} .gf-img-blockchain {
      border-radius: 50%;
      object-fit: cover;
      border: 1px solid rgba(56, 189, 248, 0.55);
      box-shadow: 0 0 10px rgba(34, 211, 238, 0.28);
    }

    #${VIEW_ID} .gf-img-usdt {
      border-radius: 5px;
      object-fit: contain;
    }

    #${VIEW_ID} .gf-bep-tag {
      position: absolute;
      right: -6px;
      bottom: -3px;
      padding: 1px 4px;
      border-radius: 999px;
      background: #f3ba2f;
      color: #141103;
      font-size: 0.45rem;
      font-weight: 900;
      line-height: 1.1;
    }

    #${VIEW_ID} .gf-payment-note {
      margin: 0;
      font-size: clamp(0.58rem, 2.35vw, 0.73rem);
      line-height: 1.3;
      color: #9eb0c2;
    }

    /* Toast Notifikasi Pilihan Paket */
    .gf-paket-toast {
      position: fixed;
      left: 50%;
      bottom: calc(84px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%) scale(0.92) translateY(10px);
      z-index: 9999;
      width: min(92vw, 420px);
      padding: 10px 14px;
      border-radius: 12px;
      background: rgba(12, 20, 26, 0.97);
      border: 1px solid #34f295;
      color: #f3f7fa;
      font-size: 0.78rem;
      font-variant-numeric: tabular-nums;
      text-align: center;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
      opacity: 0;
      pointer-events: none;
      transition:
        opacity 200ms cubic-bezier(0.22, 1, 0.36, 1),
        transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
    }

    .gf-paket-toast.is-visible {
      opacity: 1;
      transform: translateX(-50%) scale(1) translateY(0);
    }

    @media (prefers-reduced-motion: reduce) {
      #${VIEW_ID} .gf-plan-card,
      #${VIEW_ID} .gf-btn,
      .gf-paket-toast {
        transition: none !important;
      }
    }
  `;

  const PAKET_MARKUP = `
    <div class="gf-top-slot-16x9" id="gfPaketTopSlot" data-gf-slot="16:9">
      <video
        class="gf-banner-video"
        id="gfPaketBannerVideo"
        src="${BANNER_VIDEO_SRC}"
        poster="${VIDEO_POSTER_FALLBACK}"
        autoplay
        muted
        loop
        playsinline
        preload="auto"
        aria-label="GenZ Forex Intro Banner"
      ></video>
    </div>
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
            <div class="gf-plan-usdt">~1.64 USDT</div>
          </div>

          <ul class="gf-feature-list">
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Timeframe 1M-D1 normal</span>
            </li>
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Sinyal Buy saja, tanpa harga, SL &amp; TP</span>
            </li>
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Hanya Slot Komoditi 1 pair</span>
            </li>
            <li class="is-locked">
              <svg class="gf-ico-lock-svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-7-2a2 2 0 1 1 4 0v2h-4V7z"/>
              </svg>
              <span>News, Kalender, Kalkulator, AI Scanner &amp; SNR/SND terkunci</span>
            </li>
            <li>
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
          <span class="gf-plan-chip gf-chip-pro">PALING POPULER</span>
          <div class="gf-plan-header">
            <h2 class="gf-plan-name">PRO</h2>
            <p class="gf-plan-tagline">AI SCANNER UNLOCKED</p>
          </div>

          <div class="gf-plan-price-box">
            <div class="gf-plan-price">Rp 300K <span>/ bln</span></div>
            <div class="gf-plan-usdt">~16.30 USDT</div>
          </div>

          <ul class="gf-feature-list">
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>AI Scanner standar/stabil</span>
            </li>
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Kalender &amp; News terbuka</span>
            </li>
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Kalkulator USD &amp; Cent</span>
            </li>
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Sinyal akurat BUY, TP &amp; SL</span>
            </li>
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>SNR &amp; SND otomatis di Chart</span>
            </li>
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Pair Komoditi, Forex &amp; Crypto</span>
            </li>
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Timeframe 1M-D1 normal</span>
            </li>
            <li>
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
          <span class="gf-plan-chip gf-chip-eksklusif">LENGKAP • EKSLUSIF</span>
          <div class="gf-plan-header">
            <h2 class="gf-plan-name">EKSKLUSIF</h2>
            <p class="gf-plan-tagline">Premium dual-tone</p>
          </div>

          <div class="gf-plan-price-box">
            <div class="gf-plan-price">Rp 550K <span>/ bln</span></div>
            <div class="gf-plan-usdt">~29.88 USDT</div>
          </div>

          <ul class="gf-feature-list">
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>News super real-time 12 sumber</span>
            </li>
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>AI Chart Scanner super cepat</span>
            </li>
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Sinyal adaptif 1:1 Pips TP &amp; SL, Scalping</span>
            </li>
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Indikator otomatis FVG, SNR, SND, OB, BOS CHoCH di chart</span>
            </li>
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>All pair</span>
            </li>
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Ringkasan AS: NFP, CPI, FOMC, FedWatch</span>
            </li>
            <li>
              <span class="gf-ico-check" aria-hidden="true">✓</span>
              <span>Kalender &amp; Kalkulator USD/Cent</span>
            </li>
          </ul>

          <button type="button" class="gf-btn gf-btn-eksklusif" data-gf-select="eksklusif">
            Ambil Eksklusif
          </button>
        </article>
      </div>

      <!-- Panel Bawah: Sistem Blockchain -->
      <section class="gf-payment-banner" aria-label="Sistem Blockchain">
        <h3 class="gf-payment-title">SISTEM BLOCKCHAIN</h3>
        <p class="gf-payment-sub">Blockchain + Python + JavaScript • USDT BEP20 / BNB Smart Chain</p>

        <div class="gf-stack-grid">
          <div class="gf-stack-item">
            <div class="gf-stack-glyph" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="25" height="25">
                <path fill="#3776ab" d="M11.9 2C7.8 2 8.1 3.8 8.1 3.8v1.9h4v.6H6.5S3.8 6 3.8 10.1c0 4.1 2.4 4 2.4 4h1.4v-1.9s-.1-2.4 2.3-2.4h4s2.2.1 2.2-2.1V4.1S16.4 2 11.9 2zm-2.2 1.2c.4 0 .7.3.7.7s-.3.7-.7.7-.7-.3-.7-.7.3-.7.7-.7z"/>
                <path fill="#ffd43b" d="M12.1 22c4.1 0 3.8-1.8 3.8-1.8v-1.9h-4v-.6h5.6s2.7.3 2.7-3.8c0-4.1-2.4-4-2.4-4h-1.4v1.9s.1 2.4-2.3 2.4h-4s-2.2-.1-2.2 2.1v3.6S7.6 22 12.1 22zm2.2-1.2c-.4 0-.7-.3-.7-.7s.3-.7.7-.7.7.3.7.7-.3.7-.7.7z"/>
              </svg>
            </div>
            <span>Python</span>
          </div>

          <div class="gf-stack-item">
            <div class="gf-stack-glyph gf-glyph-js" aria-hidden="true">JS</div>
            <span>JavaScript</span>
          </div>

          <div class="gf-stack-item">
            <div class="gf-stack-glyph" aria-hidden="true">
              <img
                class="gf-stack-img gf-img-blockchain"
                src="assets/icon-blockchain.jpg"
                data-gf-fallback="blockchain"
                alt="Blockchain"
                loading="lazy"
              />
            </div>
            <span>Blockchain</span>
          </div>

          <div class="gf-stack-item">
            <div class="gf-stack-glyph" aria-hidden="true">
              <img
                class="gf-stack-img gf-img-usdt"
                src="assets/icon-usdt.png"
                data-gf-fallback="usdt"
                alt="USDT BEP20"
                loading="lazy"
              />
              <span class="gf-bep-tag">BEP20</span>
            </div>
            <span>USDT BEP20</span>
          </div>
        </div>

        <p class="gf-payment-note">
          Pembayaran On-chain yang sudah terintergrasi oleh python + javascript dan di baca oleh Blockchain BEP20 per transaksi transparan aman &amp; Cepat 1x click
        </p>
      </section>
    </div>
  `;

  let toastTimer = null;
  let activeAnimations = [];
  let classObserver = null;
  let lastEntranceAt = 0;

  function prefersReducedMotion() {
    return (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function syncBannerPlayback(sec) {
    const targetSec = sec || document.getElementById(VIEW_ID);
    const video = targetSec ? targetSec.querySelector("#gfPaketBannerVideo") : null;
    if (!video) return;

    video.muted = true;
    video.playsInline = true;

    if (targetSec.classList.contains("hidden")) {
      try {
        video.pause();
      } catch (_) {}
      return;
    }

    try {
      const p = video.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {});
      }
    } catch (_) {}
  }

  function clearActiveAnimations() {
    activeAnimations.forEach((anim) => {
      try {
        anim.cancel();
      } catch (_) {}
    });
    activeAnimations = [];
  }

  function runScaleInEntrance(sec) {
    if (!sec || sec.classList.contains("hidden")) return;
    syncBannerPlayback(sec);

    if (prefersReducedMotion() || typeof sec.animate !== "function") return;

    const now = performance.now();
    if (now - lastEntranceAt < 120) return;
    lastEntranceAt = now;

    clearActiveAnimations();

    const sequence = [
      { el: sec.querySelector(".gf-paket-hero"), fromScale: 0.96, fromY: 6, delay: 0, duration: 200 },
      { el: sec.querySelector(".gf-plan-pemula"), fromScale: 0.93, fromY: 8, delay: 45, duration: 215 },
      { el: sec.querySelector(".gf-plan-pro"), fromScale: 0.90, fromY: 10, delay: 85, duration: 235 },
      { el: sec.querySelector(".gf-plan-eksklusif"), fromScale: 0.93, fromY: 8, delay: 125, duration: 215 },
      { el: sec.querySelector(".gf-payment-banner"), fromScale: 0.95, fromY: 8, delay: 165, duration: 210 }
    ];

    sequence.forEach(({ el, fromScale, fromY, delay, duration }) => {
      if (!el || typeof el.animate !== "function") return;
      el.style.willChange = "transform, opacity";

      const anim = el.animate(
        [
          { opacity: 0, transform: `translateY(${fromY}px) scale(${fromScale})` },
          { opacity: 1, transform: "translateY(0px) scale(1)" }
        ],
        {
          duration,
          delay,
          easing: EASE_OUT_EXPO,
          fill: "backwards"
        }
      );

      anim.onfinish = () => {
        el.style.willChange = "auto";
      };
      anim.oncancel = () => {
        el.style.willChange = "auto";
      };

      activeAnimations.push(anim);
    });
  }

  function pulseSelectedCard(card) {
    if (!card || prefersReducedMotion() || typeof card.animate !== "function") return;
    card.animate(
      [
        { transform: "scale(0.975)" },
        { transform: "scale(1)" }
      ],
      {
        duration: 180,
        easing: EASE_OUT_EXPO
      }
    );
  }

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
    const cleanMessage = stripSlop(message);
    if (!cleanMessage) return;

    let toastEl = document.getElementById("gfPaketToast");
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.id = "gfPaketToast";
      toastEl.className = "gf-paket-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }

    toastEl.textContent = cleanMessage;
    toastEl.classList.add("is-visible");

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove("is-visible");
    }, 3000);
  }

  function bindSectionEvents(sec) {
    if (!sec) return;

    sec.querySelectorAll("[data-gf-fallback]").forEach((img) => {
      if (img.dataset.gfImgBound === "1") return;
      img.dataset.gfImgBound = "1";
      const key = img.getAttribute("data-gf-fallback");
      const fallbackSrc = FALLBACK_ICONS[key];
      if (!fallbackSrc) return;

      img.addEventListener("error", () => {
        if (img.src !== fallbackSrc) {
          img.src = fallbackSrc;
        }
      });

      if (img.complete && img.naturalWidth === 0) {
        img.src = fallbackSrc;
      }
    });

    sec.querySelectorAll("[data-gf-select]").forEach((btn) => {
      if (btn.dataset.gfBound === "1") return;
      btn.dataset.gfBound = "1";
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-gf-select");
        const selected = PAKET_CATALOG[key];
        if (!selected) return;

        pulseSelectedCard(btn.closest(".gf-plan-card"));

        window.GENZ_SELECTED_PAKET = selected;
        if (window.GenZHub && typeof window.GenZHub.emit === "function") {
          window.GenZHub.emit("paket:selected", selected);
        }

        showPaketToast(
          `Paket ${selected.nama} • ${selected.hargaLabel} • ~${selected.usdtAmount.toFixed(2)} USDT BEP20 dipilih`
        );
      });
    });
  }

  function observeVisibility(sec) {
    if (!sec || typeof MutationObserver === "undefined" || sec.dataset.gfObserved === "1") return;
    sec.dataset.gfObserved = "1";

    if (classObserver) classObserver.disconnect();

    let wasHidden = sec.classList.contains("hidden");
    classObserver = new MutationObserver(() => {
      const isHidden = sec.classList.contains("hidden");
      if (wasHidden && !isHidden) {
        requestAnimationFrame(() => runScaleInEntrance(sec));
      } else if (!wasHidden && isHidden) {
        syncBannerPlayback(sec);
      }
      wasHidden = isHidden;
    });

    classObserver.observe(sec, { attributes: true, attributeFilter: ["class"] });
  }

  function ensureSection(host, force = false) {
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

    if (sec.dataset.gfRendered !== "1" || force) {
      sec.innerHTML = PAKET_MARKUP;
      sec.dataset.gfRendered = "1";
    }

    bindSectionEvents(sec);
    observeVisibility(sec);
    syncBannerPlayback(sec);

    if (!sec.classList.contains("hidden")) {
      requestAnimationFrame(() => runScaleInEntrance(sec));
    }

    return sec;
  }

  const boot = () => {
    const sec = ensureSection();
    if (window.GenZHub && typeof window.GenZHub.register === "function") {
      window.GenZHub.register(MODULE_NAME, {
        ensureView: ensureSection,
        replayScaleIn: () => runScaleInEntrance(document.getElementById(VIEW_ID)),
        getCatalog: () => PAKET_CATALOG,
        stripSlop
      });
    }
    if (window.GenZHub && typeof window.GenZHub.on === "function") {
      window.GenZHub.on("tab:changed", (payload) => {
        if (payload && payload.tab === MODULE_NAME) {
          requestAnimationFrame(() => runScaleInEntrance(document.getElementById(VIEW_ID) || sec));
        } else {
          syncBannerPlayback(document.getElementById(VIEW_ID) || sec);
        }
      });
    }
  };

  window.GenZPaketModule = {
    ready: true,
    antiSlop: true,
    module: "Paket.js",
    ensureView: ensureSection,
    replayScaleIn: () => runScaleInEntrance(document.getElementById(VIEW_ID)),
    getCatalog: () => PAKET_CATALOG,
    stripSlop
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
