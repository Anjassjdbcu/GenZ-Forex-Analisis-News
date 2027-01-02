/*!
 * uiMotion.js — Lazy-loaded Anime.js v5 motion layer untuk UI dalam aplikasi GenZ FOREX
 * (Beranda, News/Calendar.js, Chart drawer, CS, Paket, Profil)
 * - Engine depan (Lenis / ScrollTrigger) dijeda otomatis saat masuk app & aktif lagi saat logout
 * - Hanya menganimasikan transform & opacity (aman untuk Liquid Glass di Android)
 * - Tidak menyentuh kanvas chart TradingView / @luxalgo/vela & tick harga live
 */
(function () {
  "use strict";
  if (window.__GFXC_MOTION_LOADED__) return;
  window.__GFXC_MOTION_LOADED__ = true;

  const ANIME_ESM_URL = "https://cdn.jsdelivr.net/npm/animejs/+esm";
  const LOGIN_SELECTOR =
    '[id*="login" i], [id*="auth-screen" i], [id*="auth-overlay" i], [class*="login-screen" i], [class*="login-overlay" i], [class*="auth-screen" i], [class*="landing" i]';
  const PANEL_SELECTOR = [
    '[role="tabpanel"]',
    "[data-tab-panel]",
    "[data-panel]",
    '[class*="tab-pane"]',
    '[class*="tab-content"]',
    '[id^="tab-"]',
    '[id^="view-"]',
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
  const EXCLUDE_SELECTOR = [
    "canvas",
    "script",
    "style",
    "input",
    "textarea",
    "select",
    "video",
    "iframe",
    ".tradingview-widget-container",
    '[class*="vela"]',
    '[class*="chart-canvas"]',
    '[class*="tv-lightweight"]',
    '[class*="tv-embed"]',
    "[data-no-motion]",
  ].join(",");

  const LIVE_PRICE_RE = /(price|tick|countdown|timer|clock|live-num|quote-val)/i;
  const MAX_STAGGER_ITEMS = 10;

  let libPromise = null;
  let libModule = null;
  let failedAt = 0;
  let frontPaused = false;
  const pausedTriggers = [];
  const lastPanelAnim = new WeakMap();
  const panelVisibility = new WeakMap();
  const panelSignature = new WeakMap();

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

  function collectCards(root, customSelector) {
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
      if (r.width < 40 || r.height < 24) continue;
      if (r.top > window.innerHeight * 1.25 || r.bottom < -40) continue;

      let nested = false;
      for (let j = 0; j < chosen.length; j++) {
        if (chosen[j].contains(el)) {
          nested = true;
          break;
        }
      }
      if (!nested) chosen.push(el);
    }
    return chosen;
  }

  function getPanelSig(el) {
    try {
      const child = el.firstElementChild;
      const txtLen = el.textContent ? el.textContent.length : 0;
      return (child ? child.tagName + ":" + child.className : "empty") + "|" + el.children.length + "|" + txtLen;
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
      ? { opacity: [0.65, 1] }
      : { opacity: [0.45, 1], y: [10, 0] };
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

    const items = collectCards(panelEl, customSelector);
    if (items.length) {
      const delayFn =
        typeof mod.stagger === "function" ? mod.stagger(30) : (_, i) => i * 30;
      try {
        mod.animate(items, {
          opacity: [0, 1],
          y: [14, 0],
          duration: 280,
          delay: delayFn,
          ease: "outQuint",
          onComplete: () => clearInlineStyles(items),
        });
      } catch (_) {
        clearInlineStyles(items);
      }
    }
  }

  async function animateStagger(containerEl, selector) {
    if (!containerEl || prefersReduced() || isExcluded(containerEl)) return;
    const mod = await getAnime();
    if (!mod) return;
    const items = collectCards(containerEl, selector);
    if (!items.length) return;
    const delayFn =
      typeof mod.stagger === "function" ? mod.stagger(26) : (_, i) => i * 26;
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

  async function scrambleText(el, finalText, durationMs) {
    if (!el || isExcluded(el) || isLiveElement(el)) return;
    const target = String(finalText != null ? finalText : el.textContent || "");
    if (prefersReduced() || !target) {
      el.textContent = target;
      return;
    }
    const mod = await getAnime();
    if (mod && typeof mod.scrambleText === "function") {
      try {
        mod.animate(el, {
          textContent: mod.scrambleText(target, { duration: durationMs || 380 }),
        });
        return;
      } catch (_) {}
    }
    el.textContent = target;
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
    const downScale = r.width > 200 ? 0.985 : 0.95;
    try {
      libModule.animate(btn, {
        scale: downScale,
        duration: 90,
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
    version: "1.0.0-anime5",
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
