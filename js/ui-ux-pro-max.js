/* ==========================================================================
   GENZ FOREX — CONCEPT 5 CONTROLLER (v60)
   ========================================================================== */
(function () {
  "use strict";

  const THEME_STORAGE_KEY = "gfxc_theme";
  const META_COLORS = {
    dark: "#070b12",
    sunset: "#140c14",
    cyberpunk: "#040911"
  };

  function syncTraderProfile() {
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
    } catch (_) {}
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

  function showMiniToast(message) {
    let toast = document.getElementById("gfMiniToast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "gfMiniToast";
      Object.assign(toast.style, {
        position: "fixed",
        left: "50%",
        bottom: "92px",
        transform: "translateX(-50%)",
        background: "rgba(15, 23, 42, 0.96)",
        color: "#2dd4bf",
        border: "1px solid rgba(45, 212, 191, 0.45)",
        padding: "8px 14px",
        borderRadius: "999px",
        fontSize: "12px",
        fontWeight: "700",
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

  function initHubInteractions() {
    syncTraderProfile();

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
        showMiniToast(playing ? "Memutar Audio Briefing AI 12-Feed..." : "Audio Briefing dijeda");
      });
    }

    document.querySelectorAll(".gf-signal-card").forEach((card) => {
      card.addEventListener("click", () => {
        const signalText = card.getAttribute("data-copy");
        if (!signalText) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(signalText)
            .then(() => showMiniToast("Setup sinyal disalin ke clipboard"))
            .catch(() => showMiniToast("Setup sinyal siap disalin"));
        } else {
          showMiniToast("Setup sinyal siap disalin");
        }
      });
    });

    document.querySelectorAll(".gf-tool-chip[data-nav-target]").forEach((chip) => {
      chip.addEventListener("click", () => {
        const targetId = chip.getAttribute("data-nav-target");
        const clean = String(targetId || "").replace(/^nav-|^view-/, "");
        if (window.GenZHub && typeof window.GenZHub.switchTab === "function") {
          window.GenZHub.switchTab(clean);
          return;
        }
        const dockTrigger = document.getElementById(targetId) || document.querySelector('[data-target="' + clean + '"]');
        if (dockTrigger) dockTrigger.click();
      });
    });

    const navMenu = document.getElementById("nav-menu");
    if (navMenu) {
      navMenu.addEventListener("click", () => {
        const sec = document.getElementById("view-menu");
        if (sec) sec.classList.remove("hidden");
        syncTraderProfile();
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
