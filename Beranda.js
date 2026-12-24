/* === GENZ FOREX — MODUL BERANDA MANDIRI (TERISOLASI DARI TAB LAIN) === */
(() => {
  "use strict";

  const VIEW_ID = "view-beranda";
  const STYLE_ID = "gf-beranda-isolation-css";
  const MOUNT_ATTR = "data-gf-beranda-mounted";
  const ACTIVE_ATTR = "data-gf-beranda-active";

  const ISOLATION_CSS = `
#${VIEW_ID}.hidden,
#${VIEW_ID}[hidden],
body.gz-no-top-header #${VIEW_ID}:not([${ACTIVE_ATTR}="1"]),
html.gfxc-profil-active #${VIEW_ID}:not([${ACTIVE_ATTR}="1"]),
body.gfxc-profil-active #${VIEW_ID}:not([${ACTIVE_ATTR}="1"]),
body[data-active-tab]:not([data-active-tab="beranda"]):not([data-active-tab="home"]) #${VIEW_ID} {
  display: none !important;
  visibility: hidden !important;
  pointer-events: none !important;
}
`;

  const BERANDA_HTML = `
      <div class="wireframe-box anim-card flex items-center justify-between">
        <span class="text-xs theme-muted">Akses: <strong style="color:var(--text-main)">Free 7 Hari / Dev</strong></span>
        <span class="px-2.5 py-1 rounded-full theme-sub text-[10px] font-bold tracking-wide">FREE • 7 HARI</span>
      </div>
<div class="gf-card gf-hero-card gf-beranda-slot" id="gfBerandaHeroCard">
  <div class="gf-hero-top">
    <div class="gf-hero-id-wrap">
      <h2 class="gf-hero-title" id="gfHeroTitle">DEVELOPER &bull; ELITE PRO TERMINAL</h2>
      <p class="gf-hero-sub" id="gfHeroSub">ID: GZ-48CD6 &bull; Active: VIP Access &bull; Menunggu Feed Pepperstone</p>
    </div>
    <span class="gf-badge-vip" id="gfHeroBadge">Developer</span>
  </div>

  <div class="gf-kpi-grid">
    <div class="gf-kpi-box">
      <span class="gf-kpi-label">WIN RATE</span>
      <strong class="gf-kpi-val gf-num" id="gfKpiWinRate">0%</strong>
    </div>
    <div class="gf-kpi-box">
      <span class="gf-kpi-label">NET PIPS</span>
      <strong class="gf-kpi-val gf-num" id="gfKpiNetPips">0 Pips</strong>
    </div>
    <div class="gf-kpi-box">
      <span class="gf-kpi-label">LIVE SINYAL</span>
      <strong class="gf-kpi-val gf-num" id="gfKpiLiveSignal">0 Aktif</strong>
    </div>
    <div class="gf-kpi-box">
      <span class="gf-kpi-label">AI SENTIMENT</span>
      <strong class="gf-kpi-val gf-num gf-accent" id="gfKpiSentiment">Standby</strong>
      <span class="gf-kpi-pair" id="gfKpiPair">(BTC/USD)</span>
    </div>
  </div>

  <div class="gf-snr-strip" id="gfLiveSnrBox">
    <div class="gf-snr-head">
      <span id="gfSnrPairLabel">SETUP AI CHART &bull; BTC/USD</span>
      <span class="gf-snr-status" id="gfSnrStatus">Pepperstone Belum Terhubung</span>
    </div>
    <div class="gf-snr-levels gf-num">
      <div><span>SL</span><strong class="gf-neg" id="gfValSl">--</strong></div>
      <div><span>TP</span><strong class="gf-pos" id="gfValTp">--</strong></div>
      <div><span>Support 1</span><strong class="gf-accent" id="gfValS1">--</strong></div>
      <div><span>Resistance 1</span><strong class="gf-gold" id="gfValR1">--</strong></div>
    </div>
  </div>
</div>
      <div class="wireframe-box anim-card space-y-2.5">
        <div class="text-[11px] font-bold uppercase tracking-wider theme-muted">RINGKASAN MARKET</div>
        <div class="grid grid-cols-3 gap-2">
          <div class="wireframe-slot !p-3">BTC/USD</div>
          <div class="wireframe-slot !p-3">XAU/USD</div>
          <div class="wireframe-slot !p-3">EUR/USD</div>
        </div>
      </div>
<div class="gf-card gf-radar-card gf-beranda-slot" id="gfBerandaRadarCard">
  <div class="gf-card-head-row">
    <span class="gf-section-title">MARKET SESSION RADAR ORBIT</span>
    <span class="gf-pill-active" id="gfSessionBadge">LONDON ORBIT ACTIVE</span>
  </div>

  <div class="gf-radar-stage">
    <svg class="gf-radar-svg" viewBox="0 0 260 260" role="img" aria-label="Radar Sesi Pasar London New York Sydney">
      <defs>
        <radialGradient id="gfRadarGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="var(--radar-core)" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="var(--radar-core)" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <circle cx="130" cy="130" r="112" fill="url(#gfRadarGlow)"/>
      <circle cx="130" cy="130" r="108" class="gf-ring"/>
      <circle cx="130" cy="130" r="78" class="gf-ring"/>
      <circle cx="130" cy="130" r="46" class="gf-ring"/>
      <line x1="130" y1="16" x2="130" y2="244" class="gf-axis"/>
      <line x1="16" y1="130" x2="244" y2="130" class="gf-axis"/>

      <path d="M 48 85 A 94 94 0 0 1 135 36" class="gf-arc-london"/>
      <path d="M 115 48 A 82 82 0 0 1 208 115" class="gf-arc-ny"/>
      <path d="M 192 175 A 78 78 0 0 1 72 182" class="gf-arc-sydney"/>

      <g class="gf-radar-sweep">
        <line x1="130" y1="130" x2="215" y2="62" class="gf-sweep-line"/>
      </g>

      <circle cx="84" cy="54" r="4.5" class="gf-node-cyan"/>
      <text x="58" y="42" class="gf-radar-label">London</text>

      <circle cx="168" cy="64" r="4.5" class="gf-node-gold"/>
      <text x="142" y="48" class="gf-radar-label gf-label-gold">New York</text>

      <circle cx="182" cy="192" r="4" class="gf-node-gold"/>
      <text x="192" y="196" class="gf-radar-label">Sydney</text>

      <circle cx="130" cy="130" r="4" class="gf-node-cyan"/>
    </svg>

    <div class="gf-radar-stat">
      <strong class="gf-num" id="gfRadarPairTitle">BTC/USD</strong>
      <span id="gfRadarModeSub">Radar Sesi Aktif &bull; Sync Chart</span>
      <small class="gf-radar-note">Memantau jam likuiditas utama London, New York, dan Sydney secara otomatis.</small>
    </div>
  </div>
</div>

      <div class="wireframe-box anim-card space-y-2.5">
        <div class="text-[11px] font-bold uppercase tracking-wider theme-muted">SINYAL CEPAT</div>
        <div class="wireframe-slot h-28 flex items-center justify-center">Menunggu konfirmasi setup BUY / SELL...</div>
      </div>
      <div class="wireframe-box anim-card space-y-2.5">
        <div class="text-[11px] font-bold uppercase tracking-wider theme-muted">KALKULATOR LOT</div>
        <div class="wireframe-slot h-20 flex items-center justify-center">Hitung ukuran lot & risiko modal</div>
      </div>
    `;

  function injectIsolationStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const head = document.head || document.getElementsByTagName("head")[0];
    if (!head) return;
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = ISOLATION_CSS;
    head.appendChild(st);
  }

  function resolveMainHost(host) {
    return (
      host ||
      document.querySelector("main") ||
      document.getElementById(VIEW_ID)?.parentElement ||
      document.body
    );
  }

  function ensureView(host) {
    injectIsolationStyle();
    let sec = document.getElementById(VIEW_ID);
    if (!sec) {
      const main = resolveMainHost(host);
      if (!main) return null;
      sec = document.createElement("section");
      sec.id = VIEW_ID;
      sec.className = "space-y-3";
      if (main.firstChild) {
        main.insertBefore(sec, main.firstChild);
      } else {
        main.appendChild(sec);
      }
    }

    if (!sec.classList.contains("space-y-3")) {
      sec.classList.add("space-y-3");
    }

    // Hanya isi DOM Beranda sekali agar update dinamis (welcome-banner-3d, KPI, SNR) tidak tertimpa.
    const alreadyFilled =
      sec.getAttribute(MOUNT_ATTR) === "1" ||
      sec.querySelector("#gfBerandaHeroCard") !== null ||
      sec.children.length > 0;

    if (!alreadyFilled) {
      sec.innerHTML = BERANDA_HTML;
    }
    if (sec.getAttribute(MOUNT_ATTR) !== "1") {
      sec.setAttribute(MOUNT_ATTR, "1");
    }
    return sec;
  }

  function isOtherViewVisible() {
    const others = document.querySelectorAll('section[id^="view-"]:not(#' + VIEW_ID + ')');
    for (let i = 0; i < others.length; i += 1) {
      if (!others[i].classList.contains("hidden") && !others[i].hidden) {
        return true;
      }
    }
    return false;
  }

  function showBeranda(host) {
    const sec = ensureView(host);
    if (!sec) return;
    sec.setAttribute(ACTIVE_ATTR, "1");
    sec.hidden = false;
    sec.classList.remove("hidden");
    sec.style.removeProperty("display");
    sec.style.removeProperty("visibility");
    sec.style.removeProperty("pointer-events");
  }

  function hideBeranda() {
    const sec = document.getElementById(VIEW_ID);
    if (!sec) return;
    sec.setAttribute(ACTIVE_ATTR, "0");
    sec.hidden = true;
    sec.classList.add("hidden");
    sec.style.setProperty("display", "none", "important");
  }

  function syncVisibility() {
    const sec = document.getElementById(VIEW_ID);
    if (!sec) return;

    const attrTab = (document.body?.getAttribute("data-active-tab") || "").toLowerCase();
    const isProfilActive =
      document.documentElement.classList.contains("gfxc-profil-active") ||
      document.body?.classList.contains("gfxc-profil-active");
    const isNoTopHeader = document.body?.classList.contains("gz-no-top-header");

    if (
      (attrTab && attrTab !== "beranda" && attrTab !== "home") ||
      isProfilActive ||
      isNoTopHeader ||
      isOtherViewVisible()
    ) {
      hideBeranda();
      return;
    }

    const navBeranda = document.getElementById("nav-beranda");
    if (!sec.classList.contains("hidden") || (navBeranda && navBeranda.classList.contains("is-active"))) {
      showBeranda();
    }
  }

  function handleTabChanged(payload) {
    const tab = String(payload?.tab || "").toLowerCase();
    if (tab === "beranda" || tab === "home") {
      showBeranda();
    } else if (tab) {
      hideBeranda();
    }
  }

  let hubBound = false;
  function bindHub(hub) {
    if (hubBound || !hub || typeof hub.on !== "function") return;
    hubBound = true;
    hub.on("tab:changed", handleTabChanged);
  }

  let bodyObs = null;
  function startBodyObserver() {
    if (bodyObs || !document.body || typeof MutationObserver === "undefined") return;
    bodyObs = new MutationObserver(() => {
      const isProfilActive =
        document.documentElement.classList.contains("gfxc-profil-active") ||
        document.body.classList.contains("gfxc-profil-active");
      const isNoTopHeader = document.body.classList.contains("gz-no-top-header");
      const attrTab = (document.body.getAttribute("data-active-tab") || "").toLowerCase();
      const nonBerandaTab = Boolean(attrTab && attrTab !== "beranda" && attrTab !== "home");

      const sec = document.getElementById(VIEW_ID);
      const navBeranda = document.getElementById("nav-beranda");
      const berandaExplicitlyActive =
        !isOtherViewVisible() &&
        navBeranda &&
        navBeranda.classList.contains("is-active") &&
        sec &&
        sec.getAttribute(ACTIVE_ATTR) === "1";

      if (isProfilActive || isNoTopHeader || nonBerandaTab) {
        if (!berandaExplicitlyActive) {
          hideBeranda();
        }
        return;
      }

      if (navBeranda && navBeranda.classList.contains("is-active") && !isOtherViewVisible()) {
        showBeranda();
      }
    });
    bodyObs.observe(document.body, {
      attributes: true,
      attributeFilter: ["class", "data-active-tab"]
    });
  }

  const api = {
    version: "1.0.0",
    viewId: VIEW_ID,
    ensureView,
    mount: ensureView,
    show: showBeranda,
    hide: hideBeranda,
    refresh: syncVisibility,
    onRegister(hub) {
      bindHub(hub);
    }
  };

  window.GenZBeranda = api;

  function boot() {
    ensureView();
    syncVisibility();
    startBodyObserver();
    if (window.GenZHub && typeof window.GenZHub.register === "function") {
      if (!window.GenZHub.modules || !window.GenZHub.modules.has("beranda")) {
        window.GenZHub.register("beranda", api);
      } else {
        bindHub(window.GenZHub);
      }
    }
  }

  // Eksekusi langsung agar seluruh ID Beranda tersedia sebelum js/ui-ux-pro-max.js & js/welcome-banner-3d.js.
  boot();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      ensureView();
      syncVisibility();
      startBodyObserver();
    }, { once: true });
  }
  window.addEventListener("load", syncVisibility, { once: true });
})();
