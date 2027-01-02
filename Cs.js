(() => {
  "use strict";

  const MODULE_NAME = "cs";
  const VIEW_ID = "view-cs";
  const STYLE_ID = "gf-cs-scoped-style";
  const MAX_FILE_BYTES = 2 * 1024 * 1024;
  const ALLOWED_MIME = new Set(["image/png", "image/jpeg", "image/webp"]);
  const SUBMIT_COOLDOWN_MS = 15000;
  const FETCH_TIMEOUT_MS = 18000;

  let cooldownUntil = 0;

  const SCOPED_CSS = `
#${VIEW_ID}.hidden {
  display: none !important;
}

#${VIEW_ID} {
  width: 100vw;
  max-width: 100vw;
  margin-left: calc(50% - 50vw);
  box-sizing: border-box;
  overflow-x: hidden;
  color: #f1f5f9;
}

#${VIEW_ID} *,
#${VIEW_ID} *::before,
#${VIEW_ID} *::after {
  box-sizing: border-box;
}

#${VIEW_ID} .gfcs-root {
  --gfcs-bg: rgba(11, 18, 30, 0.9);
  --gfcs-surface: rgba(15, 23, 38, 0.92);
  --gfcs-input-bg: rgba(9, 14, 24, 0.94);
  --gfcs-border: rgba(148, 163, 184, 0.22);
  --gfcs-muted: #94a3b8;
  width: 100%;
  max-width: 100%;
  margin: 0;
  padding: 14px 4px calc(108px + env(safe-area-inset-bottom, 0px));
  font-family: inherit;
  -webkit-font-smoothing: antialiased;
}

@media (min-width: 768px) {
  #${VIEW_ID} .gfcs-root {
    max-width: 720px;
    margin: 0 auto;
    padding-left: 16px;
    padding-right: 16px;
  }
}

#${VIEW_ID} .gfcs-header {
  text-align: center;
  margin-bottom: 16px;
}

#${VIEW_ID} .gfcs-title {
  margin: 0;
  font-size: clamp(18px, 4.8vw, 22px);
  font-weight: 800;
  letter-spacing: 0.02em;
  line-height: 1.25;
  color: #f8fafc;
}

#${VIEW_ID} .gfcs-subtitle {
  margin: 6px 0 0;
  font-size: 12.5px;
  color: var(--gfcs-muted);
}

#${VIEW_ID} .gfcs-hero {
  border-radius: 18px;
  padding: 16px 14px 14px;
  border: 1.5px solid transparent;
  background:
    linear-gradient(180deg, rgba(16, 36, 62, 0.95) 0%, rgba(10, 20, 34, 0.97) 100%) padding-box,
    linear-gradient(135deg, rgba(56, 189, 248, 0.85), rgba(34, 211, 238, 0.55) 50%, rgba(16, 185, 129, 0.8)) border-box;
  box-shadow: 0 0 28px rgba(34, 211, 238, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  margin-bottom: 18px;
}

#${VIEW_ID} .gfcs-hero[data-ai-state="waking"] {
  background:
    linear-gradient(180deg, rgba(16, 48, 56, 0.96) 0%, rgba(9, 24, 34, 0.98) 100%) padding-box,
    linear-gradient(135deg, #22d3ee, #34d399) border-box;
  box-shadow: 0 0 32px rgba(16, 185, 129, 0.28);
}

#${VIEW_ID} .gfcs-hero-top {
  text-align: center;
}

#${VIEW_ID} .gfcs-state-line {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #e2e8f0;
}

#${VIEW_ID} .gfcs-zzz {
  font-size: 11px;
  font-weight: 800;
  color: #60a5fa;
}

#${VIEW_ID} .gfcs-token-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin: 10px auto 12px;
  padding: 7px 14px;
  border-radius: 10px;
  background: rgba(14, 116, 144, 0.28);
  border: 1px solid rgba(56, 189, 248, 0.45);
  color: #e0f2fe;
  font-size: clamp(11.5px, 3.3vw, 13.5px);
  font-weight: 800;
  letter-spacing: 0.03em;
}

#${VIEW_ID} .gfcs-dot,
#${VIEW_ID} .gfcs-dot-sm {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #38bdf8;
  flex-shrink: 0;
}

#${VIEW_ID} .gfcs-hero[data-ai-state="waking"] .gfcs-dot {
  background: #34d399;
  animation: gfcs-pulse 1.1s ease-in-out infinite;
}

#${VIEW_ID} .gfcs-dot-sm {
  background: #2dd4bf;
}

#${VIEW_ID} .gfcs-hero-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: #cbd5e1;
}

#${VIEW_ID} .gfcs-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid rgba(148, 163, 184, 0.18);
  text-align: center;
}

#${VIEW_ID} .gfcs-metric {
  min-width: 0;
}

#${VIEW_ID} .gfcs-metric-key {
  display: block;
  font-size: 10.5px;
  color: var(--gfcs-muted);
  margin-bottom: 3px;
}

#${VIEW_ID} .gfcs-metric-val {
  display: block;
  font-size: clamp(10.5px, 2.7vw, 11.5px);
  font-weight: 800;
  line-height: 1.25;
  overflow-wrap: anywhere;
}

#${VIEW_ID} .gfcs-metric-val.is-cyan { color: #22d3ee; }
#${VIEW_ID} .gfcs-metric-val.is-slate { color: #cbd5e1; }
#${VIEW_ID} .gfcs-metric-val.is-emerald { color: #34d399; }

#${VIEW_ID} .gfcs-section-block {
  margin-bottom: 14px;
}

#${VIEW_ID} .gfcs-section-label {
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: #f8fafc;
  margin: 0 0 10px 2px;
}

#${VIEW_ID} .gfcs-categories {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

@media (min-width: 430px) {
  #${VIEW_ID} .gfcs-categories {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

#${VIEW_ID} .gfcs-cat {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 40px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--gfcs-border);
  background: var(--gfcs-surface);
  color: #cbd5e1;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease;
}

#${VIEW_ID} .gfcs-cat svg,
#${VIEW_ID} .gfcs-attach-btn svg {
  width: 15px;
  height: 15px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
  flex-shrink: 0;
}

#${VIEW_ID} .gfcs-cat.is-active {
  border-color: rgba(56, 189, 248, 0.72);
  background: rgba(14, 116, 144, 0.28);
  color: #f0f9ff;
}

#${VIEW_ID} .gfcs-card {
  border-radius: 16px;
  padding: 16px 14px 14px;
  background: var(--gfcs-bg);
  border: 1px solid var(--gfcs-border);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  margin-bottom: 14px;
}

#${VIEW_ID} .gfcs-card-title {
  margin: 0 0 14px;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: #f8fafc;
}

#${VIEW_ID} .gfcs-field {
  margin-bottom: 13px;
}

#${VIEW_ID} .gfcs-label {
  display: block;
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 700;
  color: #e2e8f0;
}

#${VIEW_ID} .gfcs-input,
#${VIEW_ID} .gfcs-textarea {
  width: 100%;
  border-radius: 10px;
  border: 1px solid var(--gfcs-border);
  background: var(--gfcs-input-bg);
  color: #f8fafc;
  font-size: 13px;
  line-height: 1.45;
  padding: 10px 12px;
  outline: none;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

#${VIEW_ID} .gfcs-input::placeholder,
#${VIEW_ID} .gfcs-textarea::placeholder {
  color: #64748b;
}

#${VIEW_ID} .gfcs-input:focus,
#${VIEW_ID} .gfcs-textarea:focus {
  border-color: rgba(56, 189, 248, 0.72);
  box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.16);
}

#${VIEW_ID} .gfcs-textarea {
  resize: vertical;
  min-height: 94px;
}

#${VIEW_ID} .gfcs-char-count {
  margin-top: 4px;
  text-align: right;
  font-size: 10.5px;
  color: var(--gfcs-muted);
}

#${VIEW_ID} .gfcs-priority-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

#${VIEW_ID} .gfcs-prio {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 36px;
  padding: 6px 11px;
  border-radius: 9px;
  border: 1px solid var(--gfcs-border);
  background: rgba(15, 23, 38, 0.8);
  color: #cbd5e1;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}

#${VIEW_ID} .gfcs-prio input {
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
  pointer-events: none;
}

#${VIEW_ID} .gfcs-radio-dot {
  width: 13px;
  height: 13px;
  border-radius: 999px;
  border: 1.5px solid #64748b;
  flex-shrink: 0;
}

#${VIEW_ID} .gfcs-prio.is-selected {
  border-color: rgba(56, 189, 248, 0.72);
  background: rgba(14, 116, 144, 0.24);
  color: #f0f9ff;
}

#${VIEW_ID} .gfcs-prio.is-selected .gfcs-radio-dot {
  border-color: #38bdf8;
  background: radial-gradient(circle, #38bdf8 0 42%, transparent 48%);
}

#${VIEW_ID} .gfcs-prio.is-emergency.is-selected {
  border-color: rgba(248, 113, 113, 0.78);
  background: rgba(153, 27, 27, 0.34);
  color: #fee2e2;
}

#${VIEW_ID} .gfcs-prio.is-emergency.is-selected .gfcs-radio-dot {
  border-color: #f87171;
  background: radial-gradient(circle, #f87171 0 42%, transparent 48%);
}

#${VIEW_ID} .gfcs-file-input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  overflow: hidden;
  pointer-events: none;
}

#${VIEW_ID} .gfcs-file-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

#${VIEW_ID} .gfcs-attach-btn {
  flex: 1;
  min-width: 0;
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 10px;
  border: 1px dashed rgba(148, 163, 184, 0.38);
  background: rgba(15, 23, 38, 0.72);
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

#${VIEW_ID} .gfcs-attach-btn span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

#${VIEW_ID} .gfcs-clear-file {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  border: 1px solid rgba(248, 113, 113, 0.45);
  background: rgba(127, 29, 29, 0.3);
  color: #fecaca;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  flex-shrink: 0;
}

#${VIEW_ID} .gfcs-file-meta {
  margin-top: 6px;
  font-size: 11px;
  color: var(--gfcs-muted);
}

#${VIEW_ID} .gfcs-feedback {
  margin: 0 0 12px;
  padding: 10px 12px;
  border-radius: 10px;
  font-size: 12px;
  line-height: 1.45;
  border: 1px solid rgba(56, 189, 248, 0.45);
  background: rgba(14, 116, 144, 0.22);
  color: #e0f2fe;
}

#${VIEW_ID} .gfcs-feedback.is-error {
  border-color: rgba(248, 113, 113, 0.55);
  background: rgba(127, 29, 29, 0.32);
  color: #fee2e2;
}

#${VIEW_ID} .gfcs-feedback.is-success {
  border-color: rgba(52, 211, 153, 0.55);
  background: rgba(6, 78, 59, 0.36);
  color: #d1fae5;
}

#${VIEW_ID} .gfcs-submit-btn {
  width: 100%;
  min-height: 46px;
  border: 0;
  border-radius: 12px;
  padding: 12px 16px;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: #03151a;
  background: linear-gradient(90deg, #38bdf8 0%, #2dd4bf 55%, #10b981 100%);
  box-shadow: 0 10px 24px rgba(16, 185, 129, 0.24);
  cursor: pointer;
  transition: opacity 0.16s ease, transform 0.12s ease;
}

#${VIEW_ID} .gfcs-submit-btn:active {
  transform: scale(0.99);
}

#${VIEW_ID} .gfcs-submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

#${VIEW_ID} .gfcs-submit-note {
  margin: 8px 0 0;
  text-align: center;
  font-size: 11px;
  color: var(--gfcs-muted);
}

#${VIEW_ID} .gfcs-workflow {
  border-radius: 14px;
  padding: 12px 14px;
  background: var(--gfcs-bg);
  border: 1px solid var(--gfcs-border);
  margin-bottom: 12px;
}

#${VIEW_ID} .gfcs-workflow-title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 11.5px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: #f8fafc;
  margin-bottom: 6px;
}

#${VIEW_ID} .gfcs-workflow-flow {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.5;
  color: #cbd5e1;
}

#${VIEW_ID} .gfcs-footer-note {
  border-radius: 10px;
  padding: 9px 12px;
  text-align: center;
  font-size: 11px;
  color: var(--gfcs-muted);
  background: rgba(15, 23, 38, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.14);
}

@keyframes gfcs-pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.45; transform: scale(0.86); }
}

@media (prefers-reduced-motion: reduce) {
  #${VIEW_ID} .gfcs-hero[data-ai-state="waking"] .gfcs-dot {
    animation: none;
  }
}
`;

  const MARKUP = `
<div class="gfcs-root" id="gfcs-root">
  <header class="gfcs-header">
    <h1 class="gfcs-title">GENZ FOREX CS &amp; EMERGENCY ALERT</h1>
    <p class="gfcs-subtitle">Sistem Terpadu Python &bull; Rust &bull; AI Event-Triggered</p>
  </header>

  <div class="gfcs-hero" data-ai-state="sleeping">
    <div class="gfcs-hero-top">
      <div class="gfcs-state-line">
        <span id="gfcsStatusLabel">STATUS ENGINE AI: SLEEPING / TERTIDUR</span>
        <span class="gfcs-zzz" aria-hidden="true">zZ</span>
      </div>
      <div class="gfcs-token-pill">
        <span class="gfcs-dot" aria-hidden="true"></span>
        <span id="gfcsTokenText">0 TOKEN &bull; STANDBY (MODE TIDUR)</span>
      </div>
      <p class="gfcs-hero-desc">
        Sistem AI nonaktif saat idle &amp; refresh (0 token cost). Hanya terbangun otomatis saat laporan masuk untuk menganalisis dan langsung memicu notifikasi ke Engineer via Rust &amp; Python.
      </p>
    </div>

    <div class="gfcs-metrics" aria-label="Status komponen server">
      <div class="gfcs-metric">
        <span class="gfcs-metric-key">Rust Router</span>
        <span class="gfcs-metric-val is-cyan" id="gfcsRustStatus">SIAGA (Event)</span>
      </div>
      <div class="gfcs-metric">
        <span class="gfcs-metric-key">Python Worker</span>
        <span class="gfcs-metric-val is-slate" id="gfcsPythonStatus">IDLE / READY</span>
      </div>
      <div class="gfcs-metric">
        <span class="gfcs-metric-key">Alert Engineer</span>
        <span class="gfcs-metric-val is-emerald" id="gfcsAlertStatus">STANDBY</span>
      </div>
    </div>
  </div>

  <div class="gfcs-section-block">
    <div class="gfcs-section-label">PILIH KATEGORI</div>
    <div class="gfcs-categories" role="radiogroup" aria-label="Kategori laporan">
      <button type="button" class="gfcs-cat is-active" data-cat="Error &amp; Bug" data-no-auto-loading="1" role="radio" aria-checked="true">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8v4m0 4h.01M8 4l2 2h4l2-2M5 10h2m10 0h2M6 17l2-1.5M18 17l-2-1.5M9 7a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0V7Z"/></svg>
        <span>Error &amp; Bug</span>
      </button>
      <button type="button" class="gfcs-cat" data-cat="Akun &amp; 2FA" data-no-auto-loading="1" role="radio" aria-checked="false">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3M6 11h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Z"/></svg>
        <span>Akun &amp; 2FA</span>
      </button>
      <button type="button" class="gfcs-cat" data-cat="Transaksi" data-no-auto-loading="1" role="radio" aria-checked="false">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h11l-3-3m3 13H7l3 3M17 7v4M7 17v-4"/></svg>
        <span>Transaksi</span>
      </button>
      <button type="button" class="gfcs-cat" data-cat="Fitur Trading" data-no-auto-loading="1" role="radio" aria-checked="false">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19h16M7 16l4-5 4 3 4-7"/></svg>
        <span>Fitur Trading</span>
      </button>
    </div>
  </div>

  <form id="gfcsForm" class="gfcs-card" novalidate>
    <h2 class="gfcs-card-title">LAPORAN DARURAT KE ENGINEER</h2>

    <div class="gfcs-field">
      <label class="gfcs-label" for="gfcsSubject">Subjek Laporan</label>
      <input
        id="gfcsSubject"
        class="gfcs-input"
        type="text"
        maxlength="120"
        autocomplete="off"
        placeholder="Contoh: Error saat setup kartu member / MFA"
        required
      />
    </div>

    <div class="gfcs-field">
      <span class="gfcs-label">Prioritas Penanganan</span>
      <div class="gfcs-priority-group" role="radiogroup" aria-label="Prioritas penanganan">
        <label class="gfcs-prio is-selected">
          <input type="radio" name="gfcs_priority" value="normal" checked />
          <span class="gfcs-radio-dot" aria-hidden="true"></span>
          <span>Normal</span>
        </label>
        <label class="gfcs-prio">
          <input type="radio" name="gfcs_priority" value="high" />
          <span class="gfcs-radio-dot" aria-hidden="true"></span>
          <span>Tinggi</span>
        </label>
        <label class="gfcs-prio is-emergency">
          <input type="radio" name="gfcs_priority" value="emergency" />
          <span class="gfcs-radio-dot" aria-hidden="true"></span>
          <span>DARURAT (Immediate Alert)</span>
        </label>
      </div>
    </div>

    <div class="gfcs-field">
      <label class="gfcs-label" for="gfcsMessage">Detail Kendala</label>
      <textarea
        id="gfcsMessage"
        class="gfcs-textarea"
        rows="4"
        maxlength="2000"
        placeholder="Tulis detail kendala Anda di sini..."
        required
      ></textarea>
      <div class="gfcs-char-count"><span id="gfcsCharCount">0</span>/2000</div>
    </div>

    <div class="gfcs-field">
      <input
        id="gfcsFile"
        class="gfcs-file-input"
        type="file"
        accept="image/png,image/jpeg,image/webp"
      />
      <div class="gfcs-file-row">
        <button type="button" id="gfcsAttachBtn" class="gfcs-attach-btn" data-no-auto-loading="1">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21.44 11.05-8.49 8.49a6 6 0 0 1-8.49-8.49l8.49-8.49a4 4 0 0 1 5.66 5.66l-8.5 8.48a2 2 0 0 1-2.82-2.83l7.78-7.77"/></svg>
          <span id="gfcsAttachText">Tambahkan Screenshot / Bukti Pendukung</span>
        </button>
        <button type="button" id="gfcsClearFileBtn" class="gfcs-clear-file" data-no-auto-loading="1" hidden aria-label="Hapus lampiran">&times;</button>
      </div>
      <div id="gfcsFileMeta" class="gfcs-file-meta" hidden></div>
    </div>

    <div id="gfcsFeedback" class="gfcs-feedback" role="status" aria-live="polite" hidden></div>

    <button type="submit" id="gfcsSubmitBtn" class="gfcs-submit-btn" data-no-auto-loading="1">
      KIRIM LAPORAN &amp; BANGUNKAN AI
    </button>
    <p class="gfcs-submit-note">
      Seketika memicu AI &rarr; Python Handler &rarr; Notifikasi Server Engineer
    </p>
  </form>

  <div class="gfcs-workflow">
    <div class="gfcs-workflow-title">
      <span class="gfcs-dot-sm" aria-hidden="true"></span>
      <span>ALUR KERJA EVENT-DRIVEN</span>
    </div>
    <p class="gfcs-workflow-flow">
      Laporan Masuk &rarr; Rust Event Router &rarr; AI Wakes Up (Analisis) &rarr; Python Script &rarr; Notif Engineer Server
    </p>
  </div>

  <div class="gfcs-footer-note">
    Sistem Serverless &amp; Event-Driven &bull; Tidak menghabiskan token saat halaman direfresh
  </div>
</div>
`;

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = SCOPED_CSS;
    document.head.appendChild(style);
  }

  function resolveHost(host) {
    if (host && host.nodeType === 1) return host;
    if (window.GenZHub && typeof window.GenZHub.ensureMainHost === "function") {
      return window.GenZHub.ensureMainHost();
    }
    const beranda = document.getElementById("view-beranda");
    return document.querySelector("main") || (beranda && beranda.parentElement) || document.body;
  }

  function resolveEndpoint() {
    const cfg = window.APP_CONFIG || {};
    if (typeof cfg.csEndpoint === "string" && cfg.csEndpoint.trim()) {
      return cfg.csEndpoint.trim();
    }
    const sbUrl = cfg.supabase && typeof cfg.supabase.url === "string"
      ? cfg.supabase.url.replace(/\/+$/, "")
      : "";
    if (sbUrl && /^https?:\/\//.test(sbUrl)) {
      return sbUrl + "/functions/v1/cs-report";
    }
    return "";
  }

  function formatSize(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / 1048576).toFixed(2) + " MB";
  }

  async function readOptionalJwt() {
    try {
      const sb = window.GenzDB && window.GenzDB.sb;
      if (!sb || !sb.auth || typeof sb.auth.getSession !== "function") return "";
      const sesRes = await sb.auth.getSession();
      const token = sesRes && sesRes.data && sesRes.data.session && sesRes.data.session.access_token;
      return typeof token === "string" && token.split(".").length === 3 ? token : "";
    } catch (_) {
      return "";
    }
  }

  function bindUI(section) {
    const root = section.querySelector("#gfcs-root");
    if (!root || root.dataset.gfcsInit === "1") return;
    root.dataset.gfcsInit = "1";

    const hero = root.querySelector(".gfcs-hero");
    const statusLabel = root.querySelector("#gfcsStatusLabel");
    const tokenText = root.querySelector("#gfcsTokenText");
    const rustStatus = root.querySelector("#gfcsRustStatus");
    const pythonStatus = root.querySelector("#gfcsPythonStatus");
    const alertStatus = root.querySelector("#gfcsAlertStatus");

    const catButtons = Array.from(root.querySelectorAll(".gfcs-cat"));
    const prioLabels = Array.from(root.querySelectorAll(".gfcs-prio"));
    const form = root.querySelector("#gfcsForm");
    const subjectEl = root.querySelector("#gfcsSubject");
    const msgEl = root.querySelector("#gfcsMessage");
    const charEl = root.querySelector("#gfcsCharCount");

    const fileInput = root.querySelector("#gfcsFile");
    const attachBtn = root.querySelector("#gfcsAttachBtn");
    const attachText = root.querySelector("#gfcsAttachText");
    const clearFileBtn = root.querySelector("#gfcsClearFileBtn");
    const fileMeta = root.querySelector("#gfcsFileMeta");

    const feedbackEl = root.querySelector("#gfcsFeedback");
    const submitBtn = root.querySelector("#gfcsSubmitBtn");

    if (!form || !subjectEl || !msgEl || !submitBtn) return;

    let selectedCat = "Error & Bug";
    let selectedFile = null;
    let busy = false;
    let resetTimer = null;

    function setFeedback(text, kind) {
      if (!feedbackEl) return;
      feedbackEl.hidden = !text;
      feedbackEl.textContent = text || "";
      feedbackEl.classList.remove("is-error", "is-success");
      if (kind === "error") feedbackEl.classList.add("is-error");
      if (kind === "success") feedbackEl.classList.add("is-success");
    }

    function setEngineState(state) {
      if (resetTimer) {
        clearTimeout(resetTimer);
        resetTimer = null;
      }
      if (hero) hero.setAttribute("data-ai-state", state === "waking" ? "waking" : "sleeping");

      if (state === "waking") {
        if (statusLabel) statusLabel.textContent = "STATUS ENGINE AI: MEMPROSES LAPORAN...";
        if (tokenText) tokenText.textContent = "AI BANGUN • ANALISIS BERJALAN";
        if (rustStatus) rustStatus.textContent = "ROUTING";
        if (pythonStatus) pythonStatus.textContent = "TRIGGERING";
        if (alertStatus) alertStatus.textContent = "DISPATCHING";
        return;
      }

      if (state === "done") {
        if (statusLabel) statusLabel.textContent = "STATUS ENGINE AI: SELESAI -> KEMBALI TIDUR";
        if (tokenText) tokenText.textContent = "TERKIRIM • KEMBALI 0 TOKEN";
        if (rustStatus) rustStatus.textContent = "TRIGGERED";
        if (pythonStatus) pythonStatus.textContent = "QUEUED";
        if (alertStatus) alertStatus.textContent = "TERKIRIM";
        resetTimer = setTimeout(() => setEngineState("sleeping"), 6500);
        return;
      }

      if (statusLabel) statusLabel.textContent = "STATUS ENGINE AI: SLEEPING / TERTIDUR";
      if (tokenText) tokenText.textContent = "0 TOKEN • STANDBY (MODE TIDUR)";
      if (rustStatus) rustStatus.textContent = "SIAGA (Event)";
      if (pythonStatus) pythonStatus.textContent = "IDLE / READY";
      if (alertStatus) alertStatus.textContent = "STANDBY";
    }

    function resetAttachment() {
      selectedFile = null;
      if (fileInput) fileInput.value = "";
      if (attachText) attachText.textContent = "Tambahkan Screenshot / Bukti Pendukung";
      if (clearFileBtn) clearFileBtn.hidden = true;
      if (fileMeta) {
        fileMeta.hidden = true;
        fileMeta.textContent = "";
      }
    }

    catButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedCat = btn.getAttribute("data-cat") || "Error & Bug";
        catButtons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-checked", active ? "true" : "false");
        });
      });
    });

    function syncPriorityUI() {
      prioLabels.forEach((lbl) => {
        const inp = lbl.querySelector("input[type='radio']");
        lbl.classList.toggle("is-selected", Boolean(inp && inp.checked));
      });
    }
    prioLabels.forEach((lbl) => {
      const inp = lbl.querySelector("input[type='radio']");
      if (inp) inp.addEventListener("change", syncPriorityUI);
    });
    syncPriorityUI();

    msgEl.addEventListener("input", () => {
      if (charEl) charEl.textContent = String(msgEl.value.length);
    });

    if (attachBtn && fileInput) {
      attachBtn.addEventListener("click", () => fileInput.click());
      fileInput.addEventListener("change", () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        if (!ALLOWED_MIME.has(file.type)) {
          resetAttachment();
          setFeedback("Format bukti harus PNG, JPG, atau WebP.", "error");
          return;
        }
        if (file.size > MAX_FILE_BYTES) {
          resetAttachment();
          setFeedback("Ukuran screenshot maksimal 2 MB agar pengiriman cepat di HP.", "error");
          return;
        }
        selectedFile = file;
        if (attachText) attachText.textContent = file.name;
        if (clearFileBtn) clearFileBtn.hidden = false;
        if (fileMeta) {
          fileMeta.hidden = false;
          fileMeta.textContent = formatSize(file.size) + " • Metadata siap dicatat pada tiket";
        }
        setFeedback("", "");
      });
    }

    if (clearFileBtn) {
      clearFileBtn.addEventListener("click", resetAttachment);
    }

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (busy) return;

      const now = Date.now();
      if (now < cooldownUntil) {
        const waitSec = Math.ceil((cooldownUntil - now) / 1000);
        setFeedback("Tunggu " + waitSec + " detik sebelum mengirim laporan berikutnya.", "error");
        return;
      }

      const subject = subjectEl.value.trim();
      const message = msgEl.value.trim();
      const checkedPrio = form.querySelector("input[name='gfcs_priority']:checked");
      const priority = checkedPrio ? checkedPrio.value : "normal";

      if (subject.length < 4) {
        setFeedback("Subjek laporan minimal 4 karakter.", "error");
        subjectEl.focus();
        return;
      }
      if (message.length < 10) {
        setFeedback("Jelaskan kendala minimal 10 karakter agar AI dan Engineer mudah menindaklanjuti.", "error");
        msgEl.focus();
        return;
      }

      const endpoint = resolveEndpoint();
      if (!endpoint) {
        setFeedback("Endpoint server cs-report belum siap. Tidak ada token AI yang terpakai.", "error");
        return;
      }

      busy = true;
      submitBtn.disabled = true;
      submitBtn.textContent = "MEMANGGIL AI & MENGIRIM...";
      setFeedback("", "");
      setEngineState("waking");

      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);

      try {
        const attachment = selectedFile
          ? {
              name: selectedFile.name.slice(0, 100),
              type: selectedFile.type,
              size: selectedFile.size
            }
          : null;

        const headers = { "Content-Type": "application/json" };
        const anonKey =
          window.APP_CONFIG &&
          window.APP_CONFIG.supabase &&
          typeof window.APP_CONFIG.supabase.anonKey === "string"
            ? window.APP_CONFIG.supabase.anonKey.trim()
            : "";
        if (anonKey) headers.apikey = anonKey;

        const jwt = await readOptionalJwt();
        if (jwt) headers.Authorization = "Bearer " + jwt;

        const res = await fetch(endpoint, {
          method: "POST",
          headers,
          signal: ctrl.signal,
          body: JSON.stringify({
            category: selectedCat,
            subject,
            priority,
            message,
            attachment,
            page_url: window.location.href.slice(0, 200),
            client_ts: new Date().toISOString()
          })
        });

        const json = await res.json().catch(() => null);
        if (!res.ok || (json && json.ok === false)) {
          const hint = res.status === 404
            ? "Edge Function cs-report belum ter-deploy di Supabase."
            : ((json && json.error) || "Server CS sedang sibuk. Coba beberapa saat lagi.");
          throw new Error(hint);
        }

        const ticketTag = json && json.ticket_id ? " (ID: " + String(json.ticket_id) + ")" : "";
        const issueTag = json && json.issue_number ? " • Issue #" + String(json.issue_number) : "";
        const aiNote = json && json.ai_summary ? " — Ringkasan AI: " + String(json.ai_summary) : "";

        cooldownUntil = Date.now() + SUBMIT_COOLDOWN_MS;
        form.reset();
        resetAttachment();
        syncPriorityUI();
        if (charEl) charEl.textContent = "0";
        setEngineState("done");
        setFeedback(
          "Laporan terkirim" + ticketTag + issueTag + ". Auto-Engineer (Rust + Python) dipicu & AI kembali tidur." + aiNote,
          "success"
        );
      } catch (err) {
        setEngineState("sleeping");
        const msg =
          err && err.name === "AbortError"
            ? "Koneksi ke server CS timeout. Periksa internet lalu coba lagi."
            : (err && err.message) || "Gagal mengirim laporan ke server CS.";
        setFeedback(msg, "error");
      } finally {
        clearTimeout(timer);
        busy = false;
        submitBtn.disabled = false;
        submitBtn.textContent = "KIRIM LAPORAN & BANGUNKAN AI";
      }
    });
  }

  function ensureView(host) {
    ensureStyle();
    let section = document.getElementById(VIEW_ID);
    if (!section) {
      section = document.createElement("section");
      section.id = VIEW_ID;
      section.className = "hidden";
      section.hidden = true;
      section.setAttribute("aria-label", "Pusat Bantuan dan Emergency Alert");
      resolveHost(host).appendChild(section);
    }
    if (!section.querySelector("#gfcs-root")) {
      section.innerHTML = MARKUP;
    }
    bindUI(section);

    const activeTab = document.body && document.body.getAttribute("data-active-tab");
    if (activeTab === MODULE_NAME) {
      section.classList.remove("hidden");
      section.hidden = false;
    } else {
      section.classList.add("hidden");
      section.hidden = true;
    }
    return section;
  }

  function boot() {
    ensureView();
    if (window.GenZHub && typeof window.GenZHub.register === "function") {
      window.GenZHub.register(MODULE_NAME, {
        ensureView,
        onRegister(hub) {
          if (hub && typeof hub.on === "function") {
            hub.on("tab:changed", (payload) => {
              if (payload && payload.tab === MODULE_NAME) {
                ensureView();
              }
            });
          }
        }
      });
    }
  }

  window.GenzCS = {
    ensureView,
    getState: () => ({
      idleTokens: 0,
      mounted: Boolean(document.getElementById("gfcs-root"))
    })
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
