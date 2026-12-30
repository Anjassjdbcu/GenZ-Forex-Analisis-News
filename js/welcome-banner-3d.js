/* === GENZ FOREX 3D WELCOME BANNER: LOCKED TO #view-beranda TOP SLOT (v=105) === */
(() => {
  "use strict";

  let cachedUsername = "";
  let forcedScene = "";
  let rafScheduled = false;

  try {
    const _pc = JSON.parse(localStorage.getItem("genz_profile_cache") || "null") || {};
    const _role = String(_pc.role || "").trim().toLowerCase();
    const _isDev = _role === "developer" || _role === "dev";
      const _isAdmin = _role === "admin";
    const _raw = String(
      _pc.username ||
      (_pc && (_pc.full_name || _pc.display_name || _pc.name)) ||
        localStorage.getItem("gf_welcome_username") ||
      localStorage.getItem("gf_username") ||
      localStorage.getItem("trader_username") ||
      localStorage.getItem("username") || ""
    ).trim();
    cachedUsername = (!_isDev && /^@?developer$/i.test(_raw))
      ? "Trader"
      : (_raw || (_isDev ? "Developer" : _isAdmin ? "Admin" : "Trader"));
  } catch (_) {}

  function detectActiveScene() {
    if (forcedScene) return forcedScene;

    const attrTheme = (
      document.documentElement.getAttribute("data-theme") ||
      document.body?.getAttribute("data-theme") ||
      ""
    ).toLowerCase();
    const cls = `${document.documentElement.className} ${document.body?.className || ""}`.toLowerCase();

    if (attrTheme.includes("cyber") || cls.includes("cyber")) return "cyber";
    if (attrTheme.includes("sunset") || cls.includes("sunset")) return "sunset";

    try {
      const saved = (
        localStorage.getItem("gf_theme") ||
        localStorage.getItem("theme") ||
        localStorage.getItem("genz_theme") ||
        ""
      ).toLowerCase();
      if (saved.includes("cyber")) return "cyber";
      if (saved.includes("sunset")) return "sunset";
    } catch (_) {}

    return "dark";
  }

  function syncSceneAttribute() {
    document.querySelectorAll(".gf-welcome-card").forEach((card) => {
      const scene = detectActiveScene();
      if (card.getAttribute("data-active-scene") !== scene) {
        card.setAttribute("data-active-scene", scene);
      }
    });
  }

  function buildWelcomeHTML(username) {
    const safeUser = String(username || cachedUsername || "Trader")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    return `
      <div class="gf-welcome-bg" aria-hidden="true">
        <div class="gf-scene-dark">
          <span class="gf-twinkle t1"></span>
          <span class="gf-twinkle t2"></span>
          <span class="gf-twinkle t3"></span>
          <span class="gf-twinkle t4"></span>
          <span class="gf-twinkle t5"></span>
          <span class="gf-shooting-star s1"></span>
          <span class="gf-shooting-star s2"></span>
          <span class="gf-shooting-star s3"></span>
        </div>
        <div class="gf-scene-sunset">
          <div class="gf-sunset-glow"></div>
          <div class="gf-sunset-sun"></div>
          <div class="gf-sunset-horizon"></div>
          <div class="gf-sunset-shimmer"></div>
        </div>
        <div class="gf-scene-cyber">
          <div class="gf-cyber-scanlines"></div>
          <div class="gf-cyber-glitch-bar"></div>
        </div>
      </div>
      <p class="gf-welcome-text-3d">
        Selamat datang <span class="gf-welcome-user">${safeUser}</span> Di aplikasi <span class="gf-welcome-brand">GenZ Forex Analisis News</span>
      </p>
    `;
  }

  function findBerandaTopSlot() {
    const beranda = document.getElementById("view-beranda");
    if (beranda) {
      const firstBox = beranda.querySelector(".wireframe-box");
      if (firstBox) return firstBox;
    }

    const candidates = Array.from(document.querySelectorAll("div, section"));
    for (const el of candidates) {
      if (el.id === "liquidDock" || el.closest("#liquidDock")) continue;
      const t = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (t.length > 0 && t.length <= 160 && (/akses:\s*free\s*7\s*hari/i.test(t) || /free\s*•\s*7\s*hari/i.test(t) || /^akun:/i.test(t))) {
        return el;
      }
    }
    return null;
  }

  function ensureWelcomeRendered() {
    const slot = findBerandaTopSlot();
    if (!slot) {
      syncSceneAttribute();
      return;
    }

    if (!slot.querySelector(".gf-welcome-text-3d")) {
      slot.classList.add("gf-welcome-card");
      slot.innerHTML = buildWelcomeHTML(cachedUsername);
    }
    syncSceneAttribute();
  }

  function scheduleSync() {
    if (rafScheduled) return;
    rafScheduled = true;
    requestAnimationFrame(() => {
      rafScheduled = false;
      ensureWelcomeRendered();
    });
  }

  function bindThemeClicks() {
    document.addEventListener(
      "click",
      (e) => {
        const el = e.target && e.target.closest ? e.target.closest("button, [role='button'], a") : null;
        if (!el || el.closest("#liquidDock")) return;
        const meta = `${el.id || ""} ${el.className || ""} ${el.getAttribute("aria-label") || ""} ${el.getAttribute("data-theme") || ""} ${el.title || ""}`.toLowerCase();

        if (meta.includes("cyber")) {
          forcedScene = "cyber";
        } else if (meta.includes("sunset")) {
          forcedScene = "sunset";
        } else if (meta.includes("dark") || meta.includes("moon")) {
          forcedScene = "dark";
        }

        if (forcedScene) {
          setTimeout(syncSceneAttribute, 30);
          setTimeout(syncSceneAttribute, 200);
        }
      },
      true
    );
  }

  function boot() {
    bindThemeClicks();
    scheduleSync();
    setTimeout(scheduleSync, 300);
    setTimeout(scheduleSync, 900);
    setTimeout(scheduleSync, 2000);

    if (document.body) {
      const obs = new MutationObserver(scheduleSync);
      obs.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["data-theme", "class"]
      });
    }

    const obsHtml = new MutationObserver(syncSceneAttribute);
    obsHtml.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"]
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
