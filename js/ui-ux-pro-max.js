/* ==========================================================================
   GENZ FOREX — RADAR ORBIT & LIVE STREAM HUB CONTROLLER
   ========================================================================== */
(function () {
  "use strict";

  const THEME_STORAGE_KEY = "gfxc_theme";
  const META_COLORS = {
    dark: "#070b12",
    sunset: "#140c14",
    cyberpunk: "#040911"
  };

  function syncDeviceMode() {
    const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
    const mode = isDesktop ? "desktop" : "mobile";
    document.documentElement.setAttribute("data-device", mode);
    const tag = document.getElementById("gfDeviceTag");
    if (tag) tag.textContent = isDesktop ? "Desktop Cockpit" : "Mobile View";
  }

  function resolveUserProfile() {
    try {
      const cached = JSON.parse(localStorage.getItem("genz_profile_cache") || "{}");
      const rawName = String(cached.username || "").trim();
      const email = String(cached.email || "").trim().toLowerCase();
      const userId = String(cached.id || "").trim();
      const rawPlan = String(cached.paket || cached.package || cached.plan || cached.tier || "").trim();

      const isDev = email === "anjassghhbv@gmail.com" || /^developer$/i.test(rawName);
      const displayName = (rawName || (isDev ? "Developer" : "Trader")).toUpperCase();
      const shortId = userId ? "GZ-" + userId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 5).toUpperCase() : "GZ-48CD6";

      let tierBadge = "FREE ACCESS";
      let accessText = "Active: Free Access • Standard Market Radar";

      if (isDev) {
        tierBadge = "DEVELOPER VIP";
        accessText = "Active: VIP Access • Full Terminal & 12-Feed AI";
      } else if (/vip|ultimate|elite/i.test(rawPlan) || cached.is_vip) {
        tierBadge = "VIP ACCESS";
        accessText = "Active: VIP Access • Full Signals & 12-Feed AI";
      } else if (/pro|premium/i.test(rawPlan) || cached.is_pro) {
        tierBadge = "PRO ACCESS";
        accessText = "Active: Pro Access • AI Signals & Macro Synth";
      } else if (/basic|starter/i.test(rawPlan)) {
        tierBadge = "BASIC ACCESS";
        accessText = "Active: Basic Access • Daily News & Radar";
      }

      const titleEl = document.getElementById("gfHeroTitle");
      const subEl = document.getElementById("gfHeroSub");
      const badgeEl = document.getElementById("gfHeroBadge");

      if (titleEl && (rawName || isDev)) titleEl.textContent = displayName + " • ELITE PRO TERMINAL";
      if (subEl) subEl.textContent = "ID: " + shortId + " • " + accessText;
      if (badgeEl) badgeEl.textContent = tierBadge;

      return { displayName, shortId, tierBadge, accessText };
    } catch (_) {
      return {
        displayName: "DEVELOPER",
        shortId: "GZ-48CD6",
        tierBadge: "DEVELOPER VIP",
        accessText: "Active: VIP Access • Full Terminal & 12-Feed AI"
      };
    }
  }

  function applyTerminalTheme(themeName) {
    const validThemes = ["dark", "sunset", "cyberpunk"];
    const target = validThemes.includes(themeName) ? themeName : "dark";

    document.documentElement.setAttribute("data-theme", target);
    if (document.body) document.body.setAttribute("data-theme", target);

    try {
      localStorage.setItem(THEME_STORAGE_KEY, target);
      localStorage.setItem("theme", target);
    } catch (_) {}

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", META_COLORS[target]);

    document.querySelectorAll(".gf-mode-btn").forEach((btn) => {
      const isMatch = btn.getAttribute("data-set-theme") === target;
      btn.classList.toggle("is-active", isMatch);
      btn.setAttribute("aria-pressed", String(isMatch));
    });
  }

  function updateMarketOrbitSession() {
    const badge = document.getElementById("gfSessionBadge");
    if (!badge) return;
    const utcHour = new Date().getUTCHours();
    let label = "SYDNEY / ASIA ORBIT";
    if (utcHour >= 13 && utcHour < 16) label = "LONDON-NY OVERLAP";
    else if (utcHour >= 8 && utcHour < 16) label = "LONDON ORBIT ACTIVE";
    else if (utcHour >= 16 && utcHour < 21) label = "NEW YORK ORBIT ACTIVE";
    badge.textContent = label;
  }

  function showSingleToast(message) {
    // Sembunyikan toast bawaan lain yang bertumpuk jika ada
    document.querySelectorAll(".toast, [id*='toast']:not(#gfMiniToast)").forEach((el) => {
      el.style.display = "none";
    });

    let toast = document.getElementById("gfMiniToast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "gfMiniToast";
      Object.assign(toast.style, {
        position: "fixed",
        left: "50%",
        bottom: "94px",
        transform: "translateX(-50%)",
        background: "rgba(10, 18, 30, 0.96)",
        color: "#2dd4bf",
        border: "1px solid rgba(45, 212, 191, 0.5)",
        padding: "8px 15px",
        borderRadius: "999px",
        fontSize: "12px",
        fontWeight: "700",
        whiteSpace: "nowrap",
        boxShadow: "0 10px 25px rgba(0, 0, 0, 0.55)",
        zIndex: "9999",
        pointerEvents: "none",
        transition: "opacity 0.2s ease"
      });
      document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.style.opacity = "1";
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => { toast.style.opacity = "0"; }, 2200);
  }

  function openHubDrawer(title, bodyHtml) {
    let backdrop = document.getElementById("gfHubDrawer");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.id = "gfHubDrawer";
      backdrop.className = "gf-drawer-backdrop";
      backdrop.innerHTML =
        '<div class="gf-drawer-card" role="dialog" aria-modal="true">' +
          '<div class="gf-drawer-head">' +
            '<strong id="gfDrawerTitle"></strong>' +
            '<button type="button" class="gf-drawer-close" id="gfDrawerClose">Tutup ✕</button>' +
          '</div>' +
          '<div id="gfDrawerBody"></div>' +
        '</div>';
      document.body.appendChild(backdrop);
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.classList.remove("is-open");
      });
      document.getElementById("gfDrawerClose").addEventListener("click", () => {
        backdrop.classList.remove("is-open");
      });
    }
    document.getElementById("gfDrawerTitle").textContent = title;
    document.getElementById("gfDrawerBody").innerHTML = bodyHtml;
    backdrop.classList.add("is-open");
  }

  function handleQuickTool(action) {
    const profile = resolveUserProfile();

    if (action === "news") {
      if (window.GenZHub && typeof window.GenZHub.switchTab === "function") {
        window.GenZHub.switchTab("news");
      } else {
        document.getElementById("nav-news")?.click();
      }
      return;
    }

    if (action === "calc") {
      openHubDrawer(
        "Kalkulator Lot & Manajemen Risiko",
        '<div class="gf-calc-grid">' +
          '<div><label>Modal ($)</label><input id="gfLotBal" type="number" value="1000" min="10"></div>' +
          '<div><label>Risiko (%)</label><input id="gfLotRisk" type="number" value="1" min="0.1" step="0.1"></div>' +
          '<div><label>SL (Pips)</label><input id="gfLotSl" type="number" value="30" min="1"></div>' +
        '</div>' +
        '<div class="gf-drawer-box" style="text-align:center;">' +
          '<div style="font-size:11px;color:var(--text-muted);">REKOMENDASI LOT IDEAL</div>' +
          '<div id="gfLotOut" style="font-size:18px;font-weight:800;color:var(--accent-pos);margin-top:3px;">0.03 Lot &bull; Risiko $10.00</div>' +
        '</div>'
      );
      const recalc = () => {
        const b = Math.max(0, Number(document.getElementById("gfLotBal")?.value) || 0);
        const r = Math.max(0, Number(document.getElementById("gfLotRisk")?.value) || 0);
        const s = Math.max(1, Number(document.getElementById("gfLotSl")?.value) || 1);
        const usd = b * (r / 100);
        const lot = Math.max(0.01, usd / (s * 10));
        const out = document.getElementById("gfLotOut");
        if (out) out.textContent = lot.toFixed(2) + " Lot • Risiko $" + usd.toFixed(2);
      };
      ["gfLotBal", "gfLotRisk", "gfLotSl"].forEach((id) => {
        document.getElementById(id)?.addEventListener("input", recalc);
      });
      return;
    }

    if (action === "paket") {
      openHubDrawer(
        "Paket Sinyal VIP & Status Akses",
        '<div class="gf-drawer-box">' +
          '<div style="font-weight:800;color:var(--accent-gold);">Status Akun: ' + profile.tierBadge + '</div>' +
          '<div style="color:var(--accent-pos);margin-top:3px;">● ' + profile.accessText + '</div>' +
        '</div>' +
        '<div class="gf-drawer-box">' +
          '<strong>Fasilitas Terminal:</strong><br>' +
          '&bull; Sintesis Berita AI 12 Sumber Real-Time<br>' +
          '&bull; Sinyal XAU/USD, BTC/USD &amp; Forex Mayor<br>' +
          '&bull; Radar Sesi Pasar &amp; Kalender Dampak Makro' +
        '</div>'
      );
      return;
    }

    if (action === "cs") {
      openHubDrawer(
        "Priority CS 24/7 (VIP Support)",
        '<div class="gf-drawer-box">' +
          '<div style="font-weight:800;color:var(--accent-primary);">Jalur Bantuan Prioritas Aktif</div>' +
          '<div style="margin-top:4px;">Bantuan aktivasi paket VIP/Pro, sinkronisasi akun, dan panduan indikator TradingView.</div>' +
        '</div>' +
        '<div class="gf-drawer-box">Kontak Resmi: <strong style="color:var(--accent-gold);">support@zainstore.my.id</strong></div>'
      );
    }
  }

  function initHubInteractions() {
    syncDeviceMode();
    window.addEventListener("resize", syncDeviceMode);
    resolveUserProfile();

    let savedTheme = document.documentElement.getAttribute("data-theme") || "dark";
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY) || localStorage.getItem("theme");
      if (stored) savedTheme = stored;
    } catch (_) {}
    applyTerminalTheme(savedTheme);

    document.querySelectorAll(".gf-mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyTerminalTheme(btn.getAttribute("data-set-theme"));
      });
    });

    const playBtn = document.getElementById("gfToggleBriefing");
    const waveBars = document.getElementById("gfWaveBars");
    if (playBtn && waveBars) {
      playBtn.addEventListener("click", () => {
        const playing = waveBars.classList.toggle("is-playing");
        playBtn.innerHTML = playing ? "&#10074;&#10074;" : "&#9654;";
        showSingleToast(playing ? "Memutar Audio Briefing AI 12-Feed..." : "Audio Briefing dijeda");
      });
    }

    document.querySelectorAll(".gf-signal-card").forEach((card) => {
      card.addEventListener("click", (e) => {
        e.stopPropagation();
        const signalText = card.getAttribute("data-copy");
        if (!signalText) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(signalText)
            .then(() => showSingleToast("Setup sinyal disalin ke clipboard"))
            .catch(() => showSingleToast("Setup sinyal disalin"));
        } else {
          showSingleToast("Setup sinyal disalin");
        }
      });
    });

    document.querySelectorAll(".gf-tool-chip[data-hub-action]").forEach((chip) => {
      chip.addEventListener("click", () => {
        handleQuickTool(chip.getAttribute("data-hub-action"));
      });
    });

    const navMenu = document.getElementById("nav-menu");
    if (navMenu) {
      navMenu.addEventListener("click", () => {
        if (document.body) document.body.setAttribute("data-active-tab", "menu");
        const sec = document.getElementById("view-menu");
        if (sec) sec.classList.remove("hidden");
        resolveUserProfile();
      });
    }

    if (typeof MutationObserver !== "undefined") {
      const obs = new MutationObserver(() => {
        const t = document.documentElement.getAttribute("data-theme");
        if (t) {
          document.querySelectorAll(".gf-mode-btn").forEach((btn) => {
            btn.classList.toggle("is-active", btn.getAttribute("data-set-theme") === t);
          });
        }
      });
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    }

    updateMarketOrbitSession();
    setInterval(updateMarketOrbitSession, 60000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initHubInteractions);
  } else {
    initHubInteractions();
  }
})();
