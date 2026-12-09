/* === GENZ FOREX 3D WELCOME BANNER: STRICT THEME ISOLATION (v=90) === */
(() => {
  "use strict";

  function detectActiveScene() {
    const attrTheme = (
      document.documentElement.getAttribute("data-theme") ||
      document.body?.getAttribute("data-theme") ||
      ""
    ).toLowerCase();
    const cls = `${document.documentElement.className} ${document.body?.className || ""}`.toLowerCase();

    if (attrTheme.includes("cyber") || cls.includes("cyber")) return "cyber";
    if (attrTheme.includes("sunset") || cls.includes("sunset")) return "sunset";
    return "dark";
  }

  function syncSceneAttribute() {
    const card = document.querySelector(".gf-welcome-card");
    if (!card) return;
    const scene = detectActiveScene();
    if (card.getAttribute("data-active-scene") !== scene) {
      card.setAttribute("data-active-scene", scene);
    }
  }

  function extractTraderName(rawText) {
    const cleaned = String(rawText || "").replace(/\s+/g, " ").trim();
    const afterLabel = cleaned.replace(/^Akun:\s*/i, "");
    const beforeParen = afterLabel.split("(")[0].trim();
    const candidate = beforeParen.replace(/keluar$/i, "").trim();
    if (candidate && candidate.length >= 2 && candidate.length <= 32) {
      return candidate;
    }
    try {
      const stored =
        localStorage.getItem("gf_username") ||
        localStorage.getItem("trader_username") ||
        localStorage.getItem("username");
      if (stored && stored.trim()) return stored.trim();
    } catch (_) {}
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

  function findAccountBarContainer() {
    const candidates = Array.from(document.querySelectorAll("div, section, header"));
    for (const el of candidates) {
      if (el.id === "liquidDock" || el.closest("#liquidDock")) continue;
      if (el.classList.contains("gf-welcome-card")) continue;
      const text = (el.textContent || "").replace(/\s+/g, " ").trim();
      if (!text.includes("Akun:") || !/keluar/i.test(text)) continue;
      if (text.length > 140) continue;
      if (el.offsetHeight >= 36 && el.offsetHeight <= 150) {
        return el;
      }
    }
    return null;
  }

  function transformAccountBar() {
    const existing = document.querySelector(".gf-welcome-card");
    if (existing) {
      syncSceneAttribute();
      return true;
    }

    const bar = findAccountBarContainer();
    if (!bar) return false;

    const username = extractTraderName(bar.textContent);
    const preservedBtns = Array.from(bar.querySelectorAll("button, a")).filter((btn) =>
      /keluar|logout/i.test(btn.textContent || "")
    );

    bar.classList.add("gf-welcome-card");
    bar.innerHTML = buildWelcomeHTML(username);

    preservedBtns.forEach((btn) => {
      btn.style.display = "none";
      btn.setAttribute("aria-hidden", "true");
      bar.appendChild(btn);
    });

    syncSceneAttribute();
    return true;
  }

  function boot() {
    transformAccountBar();
    let tries = 0;
    const interval = setInterval(() => {
      tries += 1;
      if (transformAccountBar() || tries > 35) {
        clearInterval(interval);
      }
    }, 350);

    if (document.body) {
      const obs = new MutationObserver(() => {
        if (!document.querySelector(".gf-welcome-card")) {
          transformAccountBar();
        } else {
          syncSceneAttribute();
        }
      });
      obs.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["data-theme", "class"]
      });
    }

    obsHtml = new MutationObserver(syncSceneAttribute);
    obsHtml.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"]
    });
  }

  let obsHtml;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
