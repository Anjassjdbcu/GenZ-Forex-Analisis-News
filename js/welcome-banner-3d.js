/* === GENZ FOREX 3D WELCOME BANNER & ANTI-DUPLICATE LOGIN GUARD (v=102) === */
(() => {
  "use strict";

  let cachedUsername = "";
  let forcedScene = "";
  let rafScheduled = false;

  try {
    cachedUsername =
      localStorage.getItem("gf_welcome_username") ||
      localStorage.getItem("gf_username") ||
      localStorage.getItem("trader_username") ||
      localStorage.getItem("username") ||
      "";
  } catch (_) {}

  function persistUsername(name) {
    const clean = String(name || "").trim();
    if (!clean || clean.length < 2 || clean.length > 32) return;
    cachedUsername = clean;
    try {
      localStorage.setItem("gf_welcome_username", clean);
    } catch (_) {}
  }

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

  function extractTraderName(rawText) {
    const cleaned = String(rawText || "").replace(/\s+/g, " ").trim();
    const afterLabel = cleaned.replace(/^Akun:\s*/i, "").replace(/^Akses:\s*/i, "");
    const beforeParen = afterLabel.split("(")[0].split("/")[0].trim();
    const candidate = beforeParen.replace(/keluar$/i, "").replace(/free\s*7\s*hari/i, "").trim();
    if (candidate && candidate.length >= 2 && candidate.length <= 32 && !/^akun$/i.test(candidate)) {
      persistUsername(candidate);
      return candidate;
    }
    if (cachedUsername) return cachedUsername;
    return "Developer";
  }

  function buildWelcomeHTML(username) {
    const safeUser = String(username || "Developer")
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

  function deduplicateLoginPrompts() {
    if (!document.body) return;
    const matched = [];
    document.querySelectorAll("div, section, aside").forEach((el) => {
      if (el.id === "liquidDock" || el.closest("#liquidDock")) return;
      const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (txt.length <= 260 && /kamu telah keluar\.?\s*gunakan login langsung/i.test(txt)) {
        matched.push(el);
      }
    });
    // Sisakan paling banyak 1 elemen prompt jika benar-benar dibutuhkan, sembunyikan duplikatnya
    for (let i = 1; i < matched.length; i++) {
      matched[i].classList.add("gf-dedup-login-hidden");
    }
  }

  function findAccountBarContainer() {
    const candidates = Array.from(document.querySelectorAll("div, section"));
    for (const el of candidates) {
      if (el.id === "liquidDock" || el.closest("#liquidDock")) continue;
      if (el.classList.contains("gf-welcome-card")) continue;
      if (el.querySelector(".gf-welcome-card")) continue;

      const text = (el.textContent || "").replace(/\s+/g, " ").trim();
      const hasActionBtn = Array.from(el.querySelectorAll("button, a")).some((b) =>
        /keluar|logout|free\s*7\s*hari/i.test(b.textContent || "")
      );

      if (text.length <= 220 && ((text.includes("Akun:") && hasActionBtn) || /^Akses:\s*Free\s*7\s*Hari/i.test(text))) {
        return el;
      }
    }
    return null;
  }

  function transformAccountBar() {
    deduplicateLoginPrompts();

    const bar = findAccountBarContainer();
    if (!bar) {
      syncSceneAttribute();
      return;
    }

    const username = extractTraderName(bar.textContent);
    const preservedBtns = Array.from(bar.querySelectorAll("button, a")).filter((btn) =>
      /keluar|logout|free\s*7\s*hari/i.test(btn.textContent || "")
    );

    bar.classList.add("gf-welcome-card");
    bar.innerHTML = buildWelcomeHTML(username);

    preservedBtns.forEach((btn) => {
      btn.style.display = "none";
      btn.setAttribute("aria-hidden", "true");
      bar.appendChild(btn);
    });

    syncSceneAttribute();
  }

  function scheduleSync() {
    if (rafScheduled) return;
    rafScheduled = true;
    requestAnimationFrame(() => {
      rafScheduled = false;
      transformAccountBar();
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
          setTimeout(syncSceneAttribute, 40);
          setTimeout(syncSceneAttribute, 200);
        }
      },
      true
    );
  }

  function boot() {
    bindThemeClicks();
    scheduleSync();
    setTimeout(scheduleSync, 700);
    setTimeout(scheduleSync, 1800);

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
