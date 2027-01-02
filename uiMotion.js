/*!
 * uiMotion.js v2 — Lazy-loaded Anime.js v5 motion layer khusus GenZ FOREX
 * Terkalibrasi ke selector aktual index.html (.gf-card, .gf-kpi-box, .anim-card,
 * .wireframe-box, .wireframe-slot, .gf-radar-svg, .theme-pill-btn, #view-*)
 */
(function () {
  "use strict";
  if (window.__GFXC_MOTION_VERSION__ === "2.0.0-anime5") return;
  window.__GFXC_MOTION_LOADED__ = true;
  window.__GFXC_MOTION_VERSION__ = "2.0.0-anime5";

  const ANIME_ESM_URL = "https://cdn.jsdelivr.net/npm/animejs/+esm";
  const LOGIN_SELECTOR =
    '[id*="login" i], [id*="auth-screen" i], [id*="auth-overlay" i], [class*="login-screen" i], [class*="login-overlay" i], [class*="auth-screen" i], [class*="landing" i]';
  const PANEL_SELECTOR = [
    '[id^="view-"]',
    '[role="tabpanel"]',
    "[data-tab-panel]",
    "[data-panel]",
    '[class*="tab-pane"]',
    '[class*="tab-content"]',
    '[id^="tab-"]',
    '[id^="page-"]',
    '[id^="section-"]',
    '[id$="-tab"]',
    '[id$="-view"]',
    '[id$="-panel"]',
    "main > section",
    "main > div[data-tab]",
    ".gfxc-cal-root",
  ].join(",");
  const NAV_SELECTOR = [
    "nav button",
    "nav a",
    '[role="tab"]',
    "[data-tab]",
    "[data-tab-target]",
    "[data-nav-sec]",
    "[data-page]",
    "[data-view]",
    '[class*="bottom-nav"] button',
    '[class*="bottom-nav"] a',
    '[class*="nav-item"]',
    '[class*="tab-btn"]',
    '[class*="bnav"] button',
  ].join(",");
  const FILTER_SELECTOR =
    '.gfxc-cal-root button, .gfxc-cal-root [role="button"], [class*="gfxc-cal-pill"], [class*="filter"] button';
  const CARD_CANDIDATE_SELECTOR = [
    ".gfxc-anim-item",
    ".gf-card",
    ".gf-hero-card",
    ".gf-radar-card",
    ".gf-beranda-slot",
    ".anim-card",
    ".wireframe-box",
    ".gfxc-cal-card",
    ".gfxc-cal-row",
    ".gfxc-cal-banner",
    ".gfxc-cal-item",
    ".card",
    '[class*="plan"]',
    '[class*="tier"]',
    '[class*="menu-item"]',
    '[class*="profile-item"]',
    '[class*="faq"]',
    '[class*="cs-"]',
    "article",
  ].join(",");
  const SUB_GRID_SELECTOR =
    ".gf-kpi-grid > .gf-kpi-box, [data-gfxc-market-summary] .wireframe-slot, .gf-snr-strip";
  const RADAR_ARC_SELECTOR =
    ".gf-radar-svg .gf-arc-london, .gf-radar-svg .gf-arc-ny, .gf-radar-svg .gf-arc-sydney";
  const RADAR_NODE_SELECTOR =
    ".gf-radar-svg .gf-node-cyan, .gf-radar-svg .gf-node-gold";
  const SCRAMBLE_IDS = ["gfSnrPairLabel", "gfKpiPair", "gfSessionBadge"];

  const EXCLUDE_SELECTOR = [
    "canvas",
    "script",
    "style",
    "input",
    "textarea",
    "select",
    "video",
    "iframe",
    ".aurora-layer",
    ".aurora-orb",
    ".gf-radar-sweep",
    ".app-header",
    "[data-g2-full-topbar]",
    ".tradingview-widget-container",
    '[class*="vela"]',
    '[class*="chart-canvas"]',
    '[class*="tv-lightweight"]',
    '[class*="tv-embed"]',
    "[data-no-motion]",
  ].join(",");

  const LIVE_PRICE_RE =
    /(price|tick|countdown|timer|clock|live-num|quote-val|gf-num|gfVal[SR]\d|gfSnrStatus|gfKpiWinRate|gfKpiNetPips|gfKpiLiveSignal)/i;
  const MAX_STAGGER_ITEMS = 12;

  let libPromise = null;
  let libModule = null;
  let failedAt = 0;
  let frontPaused = false;
  const pausedTriggers = [];
  const lastPanelAnim = new WeakMap();
  const panelVisibility = new WeakMap();
  const panelSignature = new WeakMap();
  const scramblingEls = new WeakSet();
  const lastFinalText = new WeakMap();

  function prefersReduced() {
    try {
      return !!(
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );
    } catch (_) {
      return false;
    }
  }

  function isExcluded(el) {
    if (!el || el.nodeType !== 1) return true;
    try {
      if (el.closest(EXCLUDE_SELECTOR)) return true;
    } catch (_) {}
    return false;
  }

  function isLiveElement(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag =
      (el.id || "") + " " + (typeof el.className === "string" ? el.className : "");
    return LIVE_PRICE_RE.test(tag) || el.hasAttribute("data-live");
  }

  function isVisible(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.hidden || el.getAttribute("aria-hidden") === "true") return false;
    try {
      const st = window.getComputedStyle(el);
      if (st.display === "none" || st.visibility === "hidden") return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    } catch (_) {
      return false;
    }
  }

  function isLoginCovering() {
    try {
      const nodes = document.querySelectorAll(LOGIN_SELECTOR);
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!isVisible(n)) continue;
        const r = n.getBoundingClientRect();
        if (r.width >= window.innerWidth * 0.7 && r.height >= window.innerHeight * 0.5) {
          return true;
        }
      }
    } catch (_) {}
    return false;
  }

  function getAnime() {
    if (libModule) return Promise.resolve(libModule);
    if (libPromise) return libPromise;
    if (failedAt && Date.now() - failedAt < 10000) return Promise.resolve(null);

    libPromise = import(ANIME_ESM_URL)
      .then((mod) => {
        if (!mod || typeof mod.animate !== "function") {
          throw new Error("animejs missing animate()");
        }
        libModule = mod;
        if (!window.__GFXC_MOTION_VIS_HOOK__) {
          window.__GFXC_MOTION_VIS_HOOK__ = true;
          document.addEventListener("visibilitychange", () => {
            if (!libModule || !libModule.engine) return;
            try {
              if (document.hidden) libModule.engine.pause();
              else libModule.engine.resume();
            } catch (_) {}
          });
        }
        return mod;
      })
      .catch(() => {
        failedAt = Date.now();
        libPromise = null;
        return null;
      });
    return libPromise;
  }

  function clearInlineStyles(els) {
    const arr = Array.isArray(els) ? els : els ? [els] : [];
    for (let i = 0; i < arr.length; i++) {
      const el = arr[i];
      if (!el || !el.style) continue;
      el.style.transform = "";
      el.style.opacity = "";
      el.style.willChange = "";
    }
  }

  function buildTimingOpts(mod, opts) {
    const ms = opts.duration || 260;
    if (opts.spring && typeof mod.spring === "function") {
      try {
        const sp = mod.spring({ bounce: opts.bounce != null ? opts.bounce : 0.16 });
        if (sp && typeof sp.stretch === "function") {
          return { ease: sp.stretch(ms) };
        }
        return { ease: sp };
      } catch (_) {}
    }
    return { duration: ms, ease: opts.ease || "outQuint" };
  }

  function collectCards(root, customSelector, allowNested) {
    if (!root || !root.querySelectorAll) return [];
    const selector = customSelector || CARD_CANDIDATE_SELECTOR;
    let raw = [];
    try {
      raw = Array.from(root.querySelectorAll(selector));
    } catch (_) {
      return [];
    }

    const chosen = [];
    for (let i = 0; i < raw.length; i++) {
      if (chosen.length >= MAX_STAGGER_ITEMS) break;
      const el = raw[i];
      if (isExcluded(el) || isLiveElement(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 36 || r.height < 22) continue;
      if (r.top > window.innerHeight * 1.35 || r.bottom < -40) continue;

      if (!allowNested) {
        let nested = false;
        for (let j = 0; j < chosen.length; j++) {
          if (chosen[j].contains(el)) {
            nested = true;
            break;
          }
        }
        if (nested) continue;
      }
      chosen.push(el);
    }
    return chosen;
  }

  function getPanelSig(el) {
    try {
      const child = el.firstElementChild;
      const txtLen = el.textContent ? el.textContent.length : 0;
      return (
        (child ? child.tagName + ":" + (child.className || "") : "empty") +
        "|" +
        el.children.length +
        "|" +
        txtLen
      );
    } catch (_) {
      return "";
    }
  }

  function pauseFrontEngines() {
    if (frontPaused) return;
    frontPaused = true;
    try {
      if (window.lenis && typeof window.lenis.stop === "function") {
        window.lenis.stop();
      }
    } catch (_) {}
    try {
      if (window.ScrollTrigger && typeof window.ScrollTrigger.getAll === "function") {
        pausedTriggers.length = 0;
        const all = window.ScrollTrigger.getAll();
        for (let i = 0; i < all.length; i++) {
          const st = all[i];
          const trg = st && st.trigger;
          if (trg && trg.closest && trg.closest(LOGIN_SELECTOR)) {
            if (typeof st.disable === "function" && st.enabled !== false) {
              st.disable(false);
              pausedTriggers.push(st);
            }
          }
        }
      }
    } catch (_) {}
  }

  function resumeFrontEngines() {
    if (!frontPaused) return;
    frontPaused = false;
    try {
      if (window.lenis && typeof window.lenis.start === "function") {
        window.lenis.start();
      }
    } catch (_) {}
    try {
      for (let i = 0; i < pausedTriggers.length; i++) {
        const st = pausedTriggers[i];
        if (st && typeof st.enable === "function") st.enable(false);
      }
      pausedTriggers.length = 0;
    } catch (_) {}
  }

  function animateRadarEnter(panelEl, mod) {
    if (!panelEl || !mod || prefersReduced()) return;
    let arcs = [];
    let nodes = [];
    try {
      arcs = Array.from(panelEl.querySelectorAll(RADAR_ARC_SELECTOR));
      nodes = Array.from(panelEl.querySelectorAll(RADAR_NODE_SELECTOR));
    } catch (_) {
      return;
    }

    arcs.forEach((path, idx) => {
      if (isExcluded(path)) return;
      try {
        if (typeof path.getTotalLength !== "function") return;
        const len = path.getTotalLength();
        if (!len || !isFinite(len)) return;
        path.style.strokeDasharray = String(len);
        path.style.strokeDashoffset = String(len);
        mod.animate(path, {
          strokeDashoffset: [len, 0],
          opacity: [0.25, 1],
          duration: 520,
          delay: 120 + idx * 75,
          ease: "outQuint",
          onComplete: () => {
            path.style.strokeDasharray = "";
            path.style.strokeDashoffset = "";
            path.style.opacity = "";
          },
        });
      } catch (_) {}
    });

    const safeNodes = nodes.filter((n) => !isExcluded(n));
    if (safeNodes.length) {
      try {
        const delayFn =
          typeof mod.stagger === "function"
            ? mod.stagger(65, { start: 180 })
            : (_, i) => 180 + i * 65;
        mod.animate(safeNodes, {
          opacity: [0, 1],
          duration: 280,
          delay: delayFn,
          ease: "outQuint",
          onComplete: () => clearInlineStyles(safeNodes),
        });
      } catch (_) {
        clearInlineStyles(safeNodes);
      }
    }
  }

  async function animateTabEnter(panelEl, customSelector) {
    if (!panelEl || prefersReduced() || isExcluded(panelEl)) return;
    const now = Date.now();
    const prev = lastPanelAnim.get(panelEl) || 0;
    if (now - prev < 180) return;
    lastPanelAnim.set(panelEl, now);
    panelSignature.set(panelEl, getPanelSig(panelEl));

    const mod = await getAnime();
    if (!mod || !isVisible(panelEl)) return;

    const hasChart = !!(
      panelEl.querySelector &&
      panelEl.querySelector('canvas, .tradingview-widget-container, [class*="vela"]')
    );
    const panelProps = hasChart
      ? { opacity: [0.7, 1] }
      : { opacity: [0.5, 1], y: [10, 0] };
    const timing = buildTimingOpts(mod, { duration: 240, ease: "outQuint" });
    try {
      mod.animate(panelEl, {
        ...panelProps,
        ...timing,
        onComplete: () => clearInlineStyles(panelEl),
      });
    } catch (_) {
      clearInlineStyles(panelEl);
    }

    const items = collectCards(panelEl, customSelector, false);
    if (items.length) {
      const delayFn =
        typeof mod.stagger === "function" ? mod.stagger(38) : (_, i) => i * 38;
      try {
        mod.animate(items, {
          opacity: [0, 1],
          y: [14, 0],
          duration: 300,
          delay: delayFn,
          ease: "outQuint",
          onComplete: () => clearInlineStyles(items),
        });
      } catch (_) {
        clearInlineStyles(items);
      }
    }

    const subItems = collectCards(panelEl, SUB_GRID_SELECTOR, true);
    if (subItems.length) {
      const delayFn =
        typeof mod.stagger === "function"
          ? mod.stagger(32, { start: 60 })
          : (_, i) => 60 + i * 32;
      try {
        mod.animate(subItems, {
          opacity: [0, 1],
          y: [8, 0],
          duration: 260,
          delay: delayFn,
          ease: "outQuint",
          onComplete: () => clearInlineStyles(subItems),
        });
      } catch (_) {
        clearInlineStyles(subItems);
      }
    }

    animateRadarEnter(panelEl, mod);
  }

  async function animateStagger(containerEl, selector) {
    if (!containerEl || prefersReduced() || isExcluded(containerEl)) return;
    const mod = await getAnime();
    if (!mod) return;
    const items = collectCards(containerEl, selector, false);
    if (!items.length) return;
    const delayFn =
      typeof mod.stagger === "function" ? mod.stagger(28) : (_, i) => i * 28;
    try {
      mod.animate(items, {
        opacity: [0.25, 1],
        y: [10, 0],
        duration: 240,
        delay: delayFn,
        ease: "outQuint",
        onComplete: () => clearInlineStyles(items),
      });
    } catch (_) {
      clearInlineStyles(items);
    }
  }

  async function animateSheetOpen(sheetEl) {
    if (!sheetEl || prefersReduced() || isExcluded(sheetEl)) return;
    const mod = await getAnime();
    if (!mod) return;
    const timing = buildTimingOpts(mod, { spring: true, bounce: 0.14, duration: 290 });
    try {
      mod.animate(sheetEl, {
        y: [36, 0],
        opacity: [0.25, 1],
        ...timing,
        onComplete: () => clearInlineStyles(sheetEl),
      });
    } catch (_) {
      clearInlineStyles(sheetEl);
    }
  }

  async function moveActivePill(pillEl, targetX, targetWidth) {
    if (!pillEl || isExcluded(pillEl)) return;
    const mod = await getAnime();
    if (!mod) return;
    if (prefersReduced()) {
      try {
        mod.utils.set(pillEl, { x: targetX, width: targetWidth });
      } catch (_) {
        pillEl.style.transform = "translateX(" + targetX + "px)";
        if (targetWidth != null) pillEl.style.width = targetWidth + "px";
      }
      return;
    }
    const timing = buildTimingOpts(mod, { spring: true, bounce: 0.2, duration: 260 });
    const props = { x: targetX, ...timing };
    if (targetWidth != null) props.width = targetWidth;
    try {
      mod.animate(pillEl, props);
    } catch (_) {}
  }

  function scrambleText(el, finalText, durationMs) {
    if (!el || el.nodeType !== 1 || isExcluded(el) || isLiveElement(el)) return;
    if (el.children && el.children.length > 0) return;
    const target = String(finalText != null ? finalText : el.textContent || "").trim();
    if (!target || target.length > 32 || prefersReduced()) {
      el.textContent = target;
      lastFinalText.set(el, target);
      return;
    }
    const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+-";
    const dur = durationMs || 280;
    const start = performance.now();
    scramblingEls.add(el);
    lastFinalText.set(el, target);

    function step(now) {
      const p = Math.min(1, (now - start) / dur);
      if (p >= 1) {
        el.textContent = target;
        scramblingEls.delete(el);
        return;
      }
      const locked = Math.floor(p * target.length);
      let out = "";
      for (let i = 0; i < target.length; i++) {
        const ch = target[i];
        if (i < locked || ch === " " || ch === "•" || ch === "/" || ch === "(" || ch === ")") {
          out += ch;
        } else {
          out += GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
      }
      el.textContent = out;
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function observeScrambleBadges() {
    if (typeof MutationObserver === "undefined") return;
    SCRAMBLE_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (!el || el.dataset.gfxcScrambleHooked === "1") return;
      el.dataset.gfxcScrambleHooked = "1";
      lastFinalText.set(el, (el.textContent || "").trim());
      const obs = new MutationObserver(() => {
        if (scramblingEls.has(el) || !isVisible(el)) return;
        const txt = (el.textContent || "").trim();
        if (!txt || txt === lastFinalText.get(el)) return;
        if (txt.includes("...") || txt.includes("--")) {
          lastFinalText.set(el, txt);
          return;
        }
        scrambleText(el, txt, 260);
      });
      obs.observe(el, { childList: true, characterData: true, subtree: true });
    });
  }

  function animateThemePillPop(btn) {
    if (!btn || prefersReduced()) return;
    getAnime().then((mod) => {
      if (!mod) return;
      const timing = buildTimingOpts(mod, { spring: true, bounce: 0.28, duration: 280 });
      try {
        mod.animate(btn, {
          scale: [0.88, 1],
          ...timing,
          onComplete: () => {
            btn.style.transform = "";
          },
        });
      } catch (_) {
        btn.style.transform = "";
      }
    });
  }

  function handlePointerPress(ev) {
    if (!libModule || prefersReduced() || isLoginCovering()) return;
    const btn =
      ev.target && ev.target.closest
        ? ev.target.closest(
            'button, a[role="button"], [data-tab], [class*="nav-item"], [class*="gfxc-cal-pill"]'
          )
        : null;
    if (!btn || btn.disabled || isExcluded(btn)) return;

    const r = btn.getBoundingClientRect();
    if (r.height > 120) return;
    const downScale = r.width > 200 ? 0.985 : 0.94;
    try {
      libModule.animate(btn, {
        scale: downScale,
        duration: 85,
        ease: "outQuad",
      });
    } catch (_) {
      return;
    }

    const release = () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      if (!libModule) {
        clearInlineStyles(btn);
        return;
      }
      const timing = buildTimingOpts(libModule, {
        spring: true,
        bounce: 0.22,
        duration: 220,
      });
      try {
        libModule.animate(btn, {
          scale: 1,
          ...timing,
          onComplete: () => {
            btn.style.transform = "";
          },
        });
      } catch (_) {
        btn.style.transform = "";
      }
    };
    window.addEventListener("pointerup", release, { once: true });
    window.addEventListener("pointercancel", release, { once: true });
  }

  function scanVisiblePanelsAndAnimate(fromNavClick) {
    if (isLoginCovering()) {
      resumeFrontEngines();
      return;
    }
    pauseFrontEngines();

    let panels = [];
    try {
      panels = Array.from(document.querySelectorAll(PANEL_SELECTOR));
    } catch (_) {
      return;
    }

    let animated = false;
    const visiblePanels = [];
    for (let i = 0; i < panels.length; i++) {
      const p = panels[i];
      if (isExcluded(p)) continue;
      if (p.closest && p.closest(LOGIN_SELECTOR)) continue;
      const nowVis = isVisible(p);
      const wasVis = panelVisibility.get(p);
      panelVisibility.set(p, nowVis);
      if (nowVis) {
        visiblePanels.push(p);
        if (wasVis === false) {
          animateTabEnter(p);
          animated = true;
        }
      }
    }

    if (fromNavClick && !animated) {
      for (let i = 0; i < visiblePanels.length; i++) {
        const p = visiblePanels[i];
        const sig = getPanelSig(p);
        if (sig && sig !== panelSignature.get(p)) {
          animateTabEnter(p);
          break;
        }
      }
    }
  }

  function initAutoMotion() {
    observeScrambleBadges();

    try {
      const panels = document.querySelectorAll(PANEL_SELECTOR);
      for (let i = 0; i < panels.length; i++) {
        panelVisibility.set(panels[i], isVisible(panels[i]));
        panelSignature.set(panels[i], getPanelSig(panels[i]));
      }
    } catch (_) {}

    if (!isLoginCovering()) {
      pauseFrontEngines();
      setTimeout(() => {
        if (isLoginCovering()) return;
        const panels = document.querySelectorAll(PANEL_SELECTOR);
        for (let i = 0; i < panels.length; i++) {
          const p = panels[i];
          if (isVisible(p) && !isExcluded(p) && !(p.closest && p.closest(LOGIN_SELECTOR))) {
            animateTabEnter(p);
            break;
          }
        }
      }, 120);
    }

    document.addEventListener(
      "click",
      (ev) => {
        if (isLoginCovering()) return;
        const t = ev.target;
        if (!t || !t.closest) return;

        const themeBtn = t.closest(".theme-pill-btn, [data-theme-btn]");
        if (themeBtn) {
          animateThemePillPop(themeBtn);
          return;
        }
        const navBtn = t.closest(NAV_SELECTOR);
        if (navBtn) {
          getAnime();
          setTimeout(() => scanVisiblePanelsAndAnimate(true), 50);
          return;
        }
        const filterBtn = t.closest(FILTER_SELECTOR);
        if (filterBtn) {
          const calRoot = filterBtn.closest(".gfxc-cal-root") || filterBtn.parentElement;
          getAnime();
          setTimeout(() => {
            if (calRoot) {
              animateStagger(calRoot, ".gfxc-cal-card, .gfxc-cal-row, .gfxc-cal-banner");
            }
          }, 55);
        }
      },
      { passive: true }
    );

    document.addEventListener("pointerdown", handlePointerPress, { passive: true });

    if (typeof MutationObserver !== "undefined" && document.body) {
      let scheduled = false;
      const obs = new MutationObserver((mutations) => {
        let relevant = false;
        for (let i = 0; i < mutations.length; i++) {
          const el = mutations[i].target;
          if (!el || el.nodeType !== 1 || isLiveElement(el)) continue;
          try {
            if (el.matches(PANEL_SELECTOR) || el.matches(LOGIN_SELECTOR)) {
              relevant = true;
              break;
            }
          } catch (_) {}
        }
        if (!relevant || scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
          scheduled = false;
          scanVisiblePanelsAndAnimate(false);
        });
      });
      obs.observe(document.body, {
        attributes: true,
        attributeFilter: ["class", "style", "hidden", "aria-hidden"],
        subtree: true,
      });
    }
  }

  window.GFXC_MOTION = {
    version: "2.0.0-anime5",
    getAnime,
    animateTabEnter,
    animateStagger,
    animateSheetOpen,
    moveActivePill,
    scrambleText,
    pauseFrontEngines,
    resumeFrontEngines,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAutoMotion, { once: true });
  } else {
    initAutoMotion();
  }
})();
