(() => {
  "use strict";

  if (window.__GFXC_RUST_CHART_PANEL_V1__) return;
  window.__GFXC_RUST_CHART_PANEL_V1__ = true;

  const STYLE_ID = "gfxc-rust-panel-style";
  const PANEL_ID = "gfxc-rust-panel";

  const state = {
    mounted: false,
    warmed: false,
    loading: false,
    open: true,
    activeTab: "scanner",
    resampleSec: 0,
    lastSymbol: "",
    lastTf: "",
    lastCount: 0,
    lastAnalysis: null,
    lastElapsedMs: null,
    engineVersion: "",
    lastError: "",
    lotSymbol: "",
    lotOutput: null,
    lotError: "",
  };

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #${PANEL_ID} {
        margin: 14px 0 92px;
        border-radius: 18px;
        border: 1px solid rgba(212, 175, 55, 0.24);
        background: linear-gradient(155deg, rgba(16, 20, 29, 0.84), rgba(10, 12, 18, 0.90));
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        color: #e5e7eb;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.08);
        overflow: hidden;
        font-family: inherit;
      }
      :is([data-theme="light"], .light-theme, .theme-light) #${PANEL_ID} {
        background: linear-gradient(155deg, rgba(255, 255, 255, 0.92), rgba(244, 246, 250, 0.95));
        color: #111827;
        border-color: rgba(180, 138, 30, 0.28);
        box-shadow: 0 10px 28px rgba(15, 23, 42, 0.08);
      }
      .gfxc-rust-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 12px 14px;
        border-bottom: 1px solid rgba(148, 163, 184, 0.14);
      }
      .gfxc-rust-title-wrap { min-width: 0; }
      .gfxc-rust-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 13px;
        font-weight: 700;
        letter-spacing: 0.02em;
      }
      .gfxc-rust-badge {
        display: inline-flex;
        align-items: center;
        padding: 2px 7px;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 700;
        letter-spacing: 0.04em;
        color: #0b0d12;
        background: linear-gradient(135deg, #f3d77c, #c9a12d);
      }
      .gfxc-rust-sub {
        margin-top: 2px;
        font-size: 11px;
        color: #94a3b8;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .gfxc-rust-toggle {
        min-height: 36px;
        padding: 0 12px;
        border-radius: 10px;
        border: 1px solid rgba(148, 163, 184, 0.24);
        background: rgba(255, 255, 255, 0.05);
        color: inherit;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        flex-shrink: 0;
      }
      .gfxc-rust-body { padding: 12px 14px 14px; }
      .gfxc-rust-body.is-collapsed { display: none; }
      .gfxc-rust-tabs {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
        margin-bottom: 12px;
      }
      .gfxc-rust-tab {
        min-height: 40px;
        border-radius: 11px;
        border: 1px solid rgba(148, 163, 184, 0.2);
        background: rgba(255, 255, 255, 0.04);
        color: inherit;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      .gfxc-rust-tab.is-active {
        border-color: rgba(212, 175, 55, 0.65);
        background: linear-gradient(135deg, rgba(212, 175, 55, 0.22), rgba(148, 163, 184, 0.12));
        color: #f8e59a;
      }
      :is([data-theme="light"], .light-theme, .theme-light) .gfxc-rust-tab.is-active {
        color: #7c5b08;
      }
      .gfxc-rust-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-bottom: 12px;
      }
      .gfxc-rust-select, .gfxc-rust-input {
        min-height: 40px;
        border-radius: 10px;
        border: 1px solid rgba(148, 163, 184, 0.24);
        background: rgba(15, 23, 42, 0.55);
        color: inherit;
        padding: 0 10px;
        font-size: 12px;
        width: 100%;
        box-sizing: border-box;
      }
      .gfxc-rust-toolbar .gfxc-rust-select { width: auto; flex: 1; min-width: 130px; }
      :is([data-theme="light"], .light-theme, .theme-light) :is(.gfxc-rust-select, .gfxc-rust-input) {
        background: #ffffff;
      }
      .gfxc-rust-btn {
        min-height: 40px;
        padding: 0 14px;
        border-radius: 10px;
        border: 1px solid rgba(212, 175, 55, 0.55);
        background: linear-gradient(135deg, #e7c967, #b89122);
        color: #0b0d12;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }
      .gfxc-rust-btn-ghost {
        min-height: 40px;
        padding: 0 12px;
        border-radius: 10px;
        border: 1px solid rgba(148, 163, 184, 0.24);
        background: rgba(255, 255, 255, 0.05);
        color: inherit;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }
      .gfxc-rust-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
        margin-bottom: 12px;
      }
      .gfxc-rust-kpi {
        padding: 10px;
        border-radius: 12px;
        border: 1px solid rgba(148, 163, 184, 0.14);
        background: rgba(255, 255, 255, 0.03);
      }
      .gfxc-rust-kpi-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #94a3b8; }
      .gfxc-rust-kpi-val { margin-top: 3px; font-size: 14px; font-weight: 700; font-variant-numeric: tabular-nums; }
      .gfxc-rust-bull { color: #34d399; }
      .gfxc-rust-bear { color: #f87171; }
      .gfxc-rust-neutral { color: #cbd5e1; }
      .gfxc-rust-section-title {
        margin: 10px 0 6px;
        font-size: 11px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #d4af37;
      }
      .gfxc-rust-list { display: grid; gap: 6px; }
      .gfxc-rust-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 10px;
        border-radius: 10px;
        border: 1px solid rgba(148, 163, 184, 0.13);
        background: rgba(255, 255, 255, 0.025);
        font-size: 12px;
        font-variant-numeric: tabular-nums;
      }
      .gfxc-rust-tag {
        display: inline-block;
        padding: 2px 6px;
        border-radius: 6px;
        font-size: 10px;
        font-weight: 700;
        margin-right: 6px;
      }
      .gfxc-rust-tag.is-bull { background: rgba(16, 185, 129, 0.18); color: #34d399; }
      .gfxc-rust-tag.is-bear { background: rgba(239, 68, 68, 0.18); color: #f87171; }
      .gfxc-rust-tag.is-flip { background: rgba(212, 175, 55, 0.22); color: #f3d77c; margin-left: 4px; margin-right: 0; }
      .gfxc-rust-muted { font-size: 11px; color: #94a3b8; line-height: 1.45; }
      .gfxc-rust-err {
        padding: 9px 10px;
        border-radius: 10px;
        border: 1px solid rgba(239, 68, 68, 0.35);
        background: rgba(239, 68, 68, 0.1);
        color: #fca5a5;
        font-size: 12px;
        margin-bottom: 10px;
      }
      .gfxc-rust-field { display: flex; flex-direction: column; gap: 4px; }
      .gfxc-rust-label { font-size: 11px; color: #94a3b8; font-weight: 600; }
      .gfxc-rust-actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0; }
      .gfxc-rust-actions .gfxc-rust-btn { flex: 1; }
    `;
    document.head.appendChild(style);
  }

  function findChartView() {
    return document.getElementById("view-chart");
  }

  function isViewVisible(el) {
    if (!el || el.classList.contains("hidden")) return false;
    const cs = window.getComputedStyle(el);
    return cs.display !== "none" && cs.visibility !== "hidden";
  }

  function findActiveSlot(chartView) {
    const slots = Array.from(chartView.querySelectorAll('[data-source="pepperstone"][data-symbol]'));
    if (!slots.length) return { symbol: "XAU/USD", timeframe: "H1" };
    const vis = slots.find((el) => el.offsetParent !== null && !el.closest(".hidden"));
    const pick = vis || slots[0];
    return {
      symbol: (pick.getAttribute("data-symbol") || "XAU/USD").trim(),
      timeframe: (pick.getAttribute("data-timeframe") || "H1").trim().toUpperCase(),
    };
  }

  function readSlotCandles(sym, tf) {
    const api = window.GFXC_PEPPERSTONE_CHART;
    if (!api || typeof api.getLatestCandles !== "function") return [];
    const raw = api.getLatestCandles(sym, tf);
    const arr = Array.isArray(raw) ? raw : Array.isArray(raw?.candles) ? raw.candles : [];
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      const c = arr[i];
      if (!c) continue;
      const time = Number(c.time);
      const open = Number(c.open);
      const high = Number(c.high);
      const low = Number(c.low);
      const close = Number(c.close);
      const volume = Number(c.volume) || 0;
      if (
        Number.isFinite(time) &&
        Number.isFinite(open) &&
        Number.isFinite(high) &&
        Number.isFinite(low) &&
        Number.isFinite(close)
      ) {
        out.push({ time, open, high, low, close, volume });
      }
    }
    return out;
  }

  function priceDigits(sym, refPrice) {
    const s = String(sym || "").toUpperCase();
    if (s.includes("JPY")) return 3;
    if (s.includes("XAU") || s.includes("GOLD") || s.includes("XAG")) return 2;
    if (s.includes("BTC") || s.includes("ETH") || s.includes("SOL")) return 2;
    if (Number.isFinite(refPrice) && refPrice > 0 && refPrice < 10) return 5;
    return 2;
  }

  function fmt(v, digits) {
    return typeof v === "number" && Number.isFinite(v) ? v.toFixed(digits) : "-";
  }

  function presetContract(sym) {
    const s = String(sym || "").toUpperCase().replace(/[^A-Z]/g, "");
    if (s.includes("XAU") || s.includes("GOLD")) return { size: 100, note: "Preset XAU/USD: 100 oz/lot." };
    if (s.includes("XAG") || s.includes("SILVER")) return { size: 5000, note: "Preset XAG/USD: 5.000 oz/lot." };
    if (/^(BTC|ETH|SOL|XRP|BNB|DOGE|LTC|ADA|KAS)/.test(s)) {
      return { size: 1, note: "Preset Crypto: 1 koin/lot (cek spesifikasi broker)." };
    }
    if (s.length === 6 && s.endsWith("USD")) {
      return { size: 100000, note: "Preset Forex USD: 100.000 unit/lot." };
    }
    if (s.length === 6) {
      return { size: 100000, note: "Pair non-USD: sesuaikan nilai risiko/contract size manual ke USD." };
    }
    return { size: 1, note: "Sesuaikan contract size dengan spesifikasi instrumen." };
  }

  function tfLabel(sec) {
    if (sec === 900) return "M15";
    if (sec === 3600) return "H1";
    if (sec === 14400) return "H4";
    return "Asli";
  }

  function renderScannerHtml() {
    const a = state.lastAnalysis;
    const digits = priceDigits(state.lastSymbol, a?.last_close || 0);

    let errHtml = "";
    if (state.lastError) {
      errHtml = `<div class="gfxc-rust-err">${esc(state.lastError)}</div>`;
    }

    const toolbar = `
      <div class="gfxc-rust-toolbar">
        <select class="gfxc-rust-select" id="gfxcRustResample" aria-label="Timeframe analisis Rust">
          <option value="0" ${state.resampleSec === 0 ? "selected" : ""}>Candle: Asli (${esc(state.lastTf || "Chart")})</option>
          <option value="900" ${state.resampleSec === 900 ? "selected" : ""}>Resample: M15</option>
          <option value="3600" ${state.resampleSec === 3600 ? "selected" : ""}>Resample: H1</option>
          <option value="14400" ${state.resampleSec === 14400 ? "selected" : ""}>Resample: H4</option>
        </select>
        <button type="button" class="gfxc-rust-btn" id="gfxcRustScanBtn" ${state.loading ? "disabled" : ""}>
          ${state.loading ? "Memproses..." : "Scan Rust"}
        </button>
      </div>
    `;

    if (!a) {
      return `${toolbar}${errHtml}<p class="gfxc-rust-muted">Klik <strong>Scan Rust</strong> untuk menghitung SNR, FVG, dan bias EMA 20/50 langsung di WebAssembly Worker tanpa membebani thread chart.</p>`;
    }

    const biasCls = a.trend_bias === "BULLISH" ? "gfxc-rust-bull" : a.trend_bias === "BEARISH" ? "gfxc-rust-bear" : "gfxc-rust-neutral";
    const snrRows = (a.snr_zones || []).slice(0, 6).map((z) => {
      const isSup = z.kind === "support";
      return `
        <div class="gfxc-rust-row">
          <div>
            <span class="gfxc-rust-tag ${isSup ? "is-bull" : "is-bear"}">${isSup ? "SUP" : "RES"}</span>
            <strong>${esc(fmt(z.level, digits))}</strong>
            ${z.flipped ? '<span class="gfxc-rust-tag is-flip">FLIP</span>' : ""}
          </div>
          <div class="gfxc-rust-muted">${esc(z.touches)}x &bull; ${esc(fmt(z.distance_bps, 1))} bps</div>
        </div>
      `;
    }).join("") || `<p class="gfxc-rust-muted">Belum ada cluster SNR yang kuat pada rentang candle ini.</p>`;

    const fvgRows = (a.fvg_zones || []).slice(0, 6).map((f) => {
      const isBull = f.kind === "bullish";
      const st = f.filled ? "FILLED" : f.mitigated ? "MITIGATED" : "OPEN";
      return `
        <div class="gfxc-rust-row">
          <div>
            <span class="gfxc-rust-tag ${isBull ? "is-bull" : "is-bear"}">${isBull ? "FVG+" : "FVG-"}</span>
            <strong>${esc(fmt(f.bottom, digits))} – ${esc(fmt(f.top, digits))}</strong>
          </div>
          <div class="gfxc-rust-muted">Mid ${esc(fmt(f.mid, digits))} &bull; ${esc(st)}</div>
        </div>
      `;
    }).join("") || `<p class="gfxc-rust-muted">Tidak ada FVG signifikan (≥ 5 bps) yang terdeteksi.</p>`;

    return `
      ${toolbar}${errHtml}
      <div class="gfxc-rust-grid">
        <div class="gfxc-rust-kpi">
          <div class="gfxc-rust-kpi-label">Bias EMA 20/50</div>
          <div class="gfxc-rust-kpi-val ${biasCls}">${esc(a.trend_bias)}</div>
        </div>
        <div class="gfxc-rust-kpi">
          <div class="gfxc-rust-kpi-label">Close Terakhir</div>
          <div class="gfxc-rust-kpi-val">${esc(fmt(a.last_close, digits))}</div>
        </div>
        <div class="gfxc-rust-kpi">
          <div class="gfxc-rust-kpi-label">EMA 20 / EMA 50</div>
          <div class="gfxc-rust-kpi-val" style="font-size:12px;">${esc(fmt(a.ema_fast, digits))} / ${esc(fmt(a.ema_slow, digits))}</div>
        </div>
        <div class="gfxc-rust-kpi">
          <div class="gfxc-rust-kpi-label">Candle / Kecepatan</div>
          <div class="gfxc-rust-kpi-val" style="font-size:12px;">${esc(a.candle_count)} bar &bull; ${state.lastElapsedMs !== null ? esc(state.lastElapsedMs.toFixed(2)) + " ms" : "-"}</div>
        </div>
      </div>
      <div class="gfxc-rust-section-title">Zona Support &amp; Resistance</div>
      <div class="gfxc-rust-list">${snrRows}</div>
      <div class="gfxc-rust-section-title">Fair Value Gap (FVG)</div>
      <div class="gfxc-rust-list">${fvgRows}</div>
      <p class="gfxc-rust-muted" style="margin-top:8px;">
        Resample hanya akurat untuk timeframe tujuan ≥ timeframe chart. Output bersifat analisis teknikal otomatis, bukan saran keuangan.
      </p>
    `;
  }

  function renderLotHtml(sym) {
    const preset = presetContract(sym);
    const prevBal = document.getElementById("gfxcRustBal")?.value ?? "1000";
    const prevRisk = document.getElementById("gfxcRustRisk")?.value ?? "1";
    const prevEntry = document.getElementById("gfxcRustEntry")?.value ?? "";
    const prevSl = document.getElementById("gfxcRustSl")?.value ?? "";
    const prevTp = document.getElementById("gfxcRustTp")?.value ?? "";
    const sameSym = state.lotSymbol === sym;
    const prevContract = sameSym
      ? (document.getElementById("gfxcRustContract")?.value ?? String(preset.size))
      : String(preset.size);
    state.lotSymbol = sym;

    const r = state.lotOutput;
    let outHtml = "";
    if (state.lotError) {
      outHtml = `<div class="gfxc-rust-err">${esc(state.lotError)}</div>`;
    } else if (r) {
      const dirCls = r.direction === "BUY" ? "gfxc-rust-bull" : "gfxc-rust-bear";
      outHtml = `
        <div class="gfxc-rust-grid">
          <div class="gfxc-rust-kpi">
            <div class="gfxc-rust-kpi-label">Arah / Lot Aman</div>
            <div class="gfxc-rust-kpi-val ${dirCls}">${esc(r.direction)} &bull; ${esc(fmt(r.lots, 2))} lot</div>
          </div>
          <div class="gfxc-rust-kpi">
            <div class="gfxc-rust-kpi-label">Risiko Aktual</div>
            <div class="gfxc-rust-kpi-val">$${esc(fmt(r.actual_risk_amount, 2))}</div>
          </div>
          <div class="gfxc-rust-kpi">
            <div class="gfxc-rust-kpi-label">Jarak SL / Target Risk</div>
            <div class="gfxc-rust-kpi-val" style="font-size:12px;">${esc(r.sl_distance)} / $${esc(fmt(r.target_risk_amount, 2))}</div>
          </div>
          <div class="gfxc-rust-kpi">
            <div class="gfxc-rust-kpi-label">R:R / Potensi Profit</div>
            <div class="gfxc-rust-kpi-val" style="font-size:12px;">${r.rr_ratio ? "1 : " + esc(fmt(r.rr_ratio, 2)) : "-"} ${r.potential_profit ? "($" + esc(fmt(r.potential_profit, 2)) + ")" : ""}</div>
          </div>
        </div>
        ${r.below_min_lot ? '<div class="gfxc-rust-err">Lot ideal di bawah batas minimum 0.01 — perkecil jarak SL atau sesuaikan saldo/risiko.</div>' : ""}
      `;
    }

    return `
      <p class="gfxc-rust-muted" style="margin:0 0 10px;">Instrumen aktif: <strong>${esc(sym)}</strong> &bull; ${esc(preset.note)}</p>
      <div class="gfxc-rust-grid">
        <div class="gfxc-rust-field">
          <label class="gfxc-rust-label" for="gfxcRustBal">Saldo (USD)</label>
          <input class="gfxc-rust-input" id="gfxcRustBal" type="number" step="any" inputmode="decimal" value="${esc(prevBal)}">
        </div>
        <div class="gfxc-rust-field">
          <label class="gfxc-rust-label" for="gfxcRustRisk">Risiko (%)</label>
          <input class="gfxc-rust-input" id="gfxcRustRisk" type="number" step="any" inputmode="decimal" value="${esc(prevRisk)}">
        </div>
        <div class="gfxc-rust-field">
          <label class="gfxc-rust-label" for="gfxcRustEntry">Entry</label>
          <input class="gfxc-rust-input" id="gfxcRustEntry" type="number" step="any" inputmode="decimal" value="${esc(prevEntry)}" placeholder="Harga entry">
        </div>
        <div class="gfxc-rust-field">
          <label class="gfxc-rust-label" for="gfxcRustSl">Stop Loss</label>
          <input class="gfxc-rust-input" id="gfxcRustSl" type="number" step="any" inputmode="decimal" value="${esc(prevSl)}" placeholder="Harga SL">
        </div>
        <div class="gfxc-rust-field">
          <label class="gfxc-rust-label" for="gfxcRustTp">Take Profit (Opsional)</label>
          <input class="gfxc-rust-input" id="gfxcRustTp" type="number" step="any" inputmode="decimal" value="${esc(prevTp)}" placeholder="Harga TP">
        </div>
        <div class="gfxc-rust-field">
          <label class="gfxc-rust-label" for="gfxcRustContract">Contract Size</label>
          <input class="gfxc-rust-input" id="gfxcRustContract" type="number" step="any" inputmode="decimal" value="${esc(prevContract)}">
        </div>
      </div>
      <div class="gfxc-rust-actions">
        <button type="button" class="gfxc-rust-btn-ghost" id="gfxcRustFillPrice">Ambil Harga Live</button>
        <button type="button" class="gfxc-rust-btn" id="gfxcRustCalcLot">Hitung Lot (Rust)</button>
      </div>
      ${outHtml}
    `;
  }

  function render() {
    const panel = document.getElementById(PANEL_ID);
    const chartView = findChartView();
    if (!panel || !chartView) return;

    const slot = findActiveSlot(chartView);
    const subText = state.engineVersion
      ? `${slot.symbol} • ${slot.timeframe} • WASM v${state.engineVersion}`
      : `${slot.symbol} • ${slot.timeframe} • Lazy Worker Siap`;

    panel.innerHTML = `
      <div class="gfxc-rust-head">
        <div class="gfxc-rust-title-wrap">
          <div class="gfxc-rust-title">
            <span class="gfxc-rust-badge">RUST WASM</span>
            <span>Engine SNR, FVG &amp; Lot</span>
          </div>
          <div class="gfxc-rust-sub">${esc(subText)}</div>
        </div>
        <button type="button" class="gfxc-rust-toggle" id="gfxcRustToggle">
          ${state.open ? "Tutup" : "Buka"}
        </button>
      </div>
      <div class="gfxc-rust-body ${state.open ? "" : "is-collapsed"}">
        <div class="gfxc-rust-tabs">
          <button type="button" class="gfxc-rust-tab ${state.activeTab === "scanner" ? "is-active" : ""}" data-rust-tab="scanner">
            SNR &amp; FVG (${esc(tfLabel(state.resampleSec))})
          </button>
          <button type="button" class="gfxc-rust-tab ${state.activeTab === "lot" ? "is-active" : ""}" data-rust-tab="lot">
            Kalkulator Lot
          </button>
        </div>
        ${state.activeTab === "scanner" ? renderScannerHtml() : renderLotHtml(slot.symbol)}
      </div>
    `;

    bindEvents(panel, chartView);
  }

  function bindEvents(panel, chartView) {
    panel.querySelector("#gfxcRustToggle")?.addEventListener("click", () => {
      state.open = !state.open;
      render();
    });

    panel.querySelectorAll("[data-rust-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeTab = btn.getAttribute("data-rust-tab") || "scanner";
        render();
      });
    });

    panel.querySelector("#gfxcRustResample")?.addEventListener("change", (ev) => {
      state.resampleSec = Number(ev.target.value) || 0;
      runScan(chartView);
    });

    panel.querySelector("#gfxcRustScanBtn")?.addEventListener("click", () => {
      runScan(chartView);
    });

    panel.querySelector("#gfxcRustFillPrice")?.addEventListener("click", () => {
      const slot = findActiveSlot(chartView);
      const candles = readSlotCandles(slot.symbol, slot.timeframe);
      if (!candles.length) {
        state.lotError = `Data candle ${slot.symbol} (${slot.timeframe}) belum tersedia di cache chart.`;
        render();
        return;
      }
      const last = candles[candles.length - 1].close;
      const digits = priceDigits(slot.symbol, last);
      const entryEl = document.getElementById("gfxcRustEntry");
      if (entryEl) entryEl.value = last.toFixed(digits);
      state.lotError = "";
    });

    panel.querySelector("#gfxcRustCalcLot")?.addEventListener("click", () => {
      runLotCalc(chartView);
    });
  }

  async function ensureWarmed() {
    if (state.warmed) return true;
    const eng = window.GFXCRustEngine;
    if (!eng || !eng.isAvailable()) {
      state.lastError = "Rust WASM worker tidak tersedia di browser ini.";
      return false;
    }
    const res = await eng.warmup();
    if (!res?.ok) {
      state.lastError = res?.error || "Gagal memuat modul Rust WASM.";
      return false;
    }
    state.warmed = true;
    state.engineVersion = res.result?.version || "0.1.0";
    return true;
  }

  async function runScan(chartView) {
    if (state.loading) return;
    state.loading = true;
    state.lastError = "";
    render();

    try {
      const ok = await ensureWarmed();
      if (!ok) return;

      const slot = findActiveSlot(chartView);
      state.lastSymbol = slot.symbol;
      state.lastTf = slot.timeframe;

      let candles = readSlotCandles(slot.symbol, slot.timeframe);
      if (!candles.length) {
        state.lastError = `Data candle ${slot.symbol} (${slot.timeframe}) belum siap. Tunggu chart memuat lalu klik Scan Rust.`;
        return;
      }

      const t0 = performance.now();
      if (state.resampleSec > 0) {
        const rs = await window.GFXCRustEngine.resampleCandles(candles, state.resampleSec);
        if (!rs?.ok) {
          state.lastError = rs?.error || "Resample candle gagal.";
          return;
        }
        candles = Array.isArray(rs.result) ? rs.result : candles;
      }

      const res = await window.GFXCRustEngine.analyzeMarket(candles, {
        left: 3,
        right: 3,
        snr_tolerance_bps: 15,
        min_fvg_bps: 5,
        max_snr_zones: 8,
        max_fvg_zones: 10,
        ema_fast: 20,
        ema_slow: 50,
      });

      if (!res?.ok) {
        state.lastError = res?.error || "Analisis Rust WASM gagal.";
        return;
      }

      state.lastAnalysis = res.result;
      state.lastCount = res.result?.candle_count || candles.length;
      state.lastElapsedMs = Math.max(0, performance.now() - t0);
    } catch (err) {
      state.lastError = err instanceof Error ? err.message : String(err);
    } finally {
      state.loading = false;
      render();
    }
  }

  async function runLotCalc(chartView) {
    state.lotError = "";
    const bal = Number(document.getElementById("gfxcRustBal")?.value);
    const risk = Number(document.getElementById("gfxcRustRisk")?.value);
    const entry = Number(document.getElementById("gfxcRustEntry")?.value);
    const sl = Number(document.getElementById("gfxcRustSl")?.value);
    const tpRaw = document.getElementById("gfxcRustTp")?.value?.trim() || "";
    const contract = Number(document.getElementById("gfxcRustContract")?.value);

    const payload = {
      balance: bal,
      risk_percent: risk,
      entry_price: entry,
      stop_loss: sl,
      contract_size: contract,
      lot_step: 0.01,
      min_lot: 0.01,
      max_lot: 100,
    };
    if (tpRaw !== "") {
      payload.take_profit = Number(tpRaw);
    }

    const ok = await ensureWarmed();
    if (!ok) {
      state.lotError = state.lastError || "Rust WASM belum siap.";
      render();
      return;
    }

    const res = await window.GFXCRustEngine.calculateLot(payload);
    if (!res?.ok) {
      state.lotOutput = null;
      state.lotError = res?.error || "Input kalkulator lot tidak valid.";
    } else {
      state.lotOutput = res.result;
    }
    const slot = findActiveSlot(chartView);
    state.lotSymbol = slot.symbol;
    render();
  }

  function mountIfReady() {
    const chartView = findChartView();
    if (!chartView) return false;
    injectStyles();

    if (!document.getElementById(PANEL_ID)) {
      const panel = document.createElement("section");
      panel.id = PANEL_ID;
      chartView.appendChild(panel);
      state.mounted = true;
      render();
    }

    if (isViewVisible(chartView) && !state.warmed && !state.loading) {
      ensureWarmed().then((ok) => {
        if (ok) {
          const slot = findActiveSlot(chartView);
          const candles = readSlotCandles(slot.symbol, slot.timeframe);
          if (candles.length >= 10) {
            runScan(chartView);
          } else {
            render();
          }
        } else {
          render();
        }
      });
    }
    return true;
  }

  function boot() {
    mountIfReady();
    const obs = new MutationObserver(() => {
      const chartView = findChartView();
      if (!chartView) return;
      if (!document.getElementById(PANEL_ID)) {
        mountIfReady();
      } else if (isViewVisible(chartView) && !state.warmed && !state.loading) {
        mountIfReady();
      }
    });
    obs.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "data-symbol", "data-timeframe"],
      childList: false,
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
