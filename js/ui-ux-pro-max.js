/* === GENZ FOREX: UI/UX PRO MAX V15 + SHADCN/RADIX PRIMITIVES === */
(() => {
  "use strict";

  const LAST_NUMBERS = new WeakMap();

  function wrapWideTables() {
    document.querySelectorAll("table").forEach((tbl) => {
      if (!tbl.parentElement || !tbl.parentElement.classList.contains("ux-mobile-scroll")) {
        const wrap = document.createElement("div");
        wrap.className = "ux-mobile-scroll";
        tbl.parentNode.insertBefore(wrap, tbl);
        wrap.appendChild(tbl);
      }
    });
  }

  /* Terapkan presisi tabular-nums & deteksi arah tick harga tanpa menggeser layout */
  function enhanceFinancialTelemetry(root = document) {
    if (!root || !root.querySelectorAll) return;
    const targets = root.querySelectorAll(
      "[data-q-price], [data-q-change], [data-q-spread], .price, .quote-price, .gf-stat-val"
    );

    targets.forEach((el) => {
      el.classList.add("gf-tabular");
      if (el.dataset.v15Observed === "1") return;
      el.dataset.v15Observed = "1";

      const parseNum = (str) => {
        const cleaned = String(str || "").replace(/[^0-9.-]/g, "");
        const n = parseFloat(cleaned);
        return Number.isFinite(n) ? n : null;
      };

      LAST_NUMBERS.set(el, parseNum(el.textContent));

      const numObserver = new MutationObserver(() => {
        const next = parseNum(el.textContent);
        const prev = LAST_NUMBERS.get(el);
        if (next !== null && prev !== null && next !== prev) {
          el.setAttribute("data-v15-tick", next > prev ? "up" : "down");
          clearTimeout(el._v15Timer);
          el._v15Timer = setTimeout(() => {
            el.removeAttribute("data-v15-tick");
          }, 900);
        }
        if (next !== null) LAST_NUMBERS.set(el, next);
      });

      numObserver.observe(el, { childList: true, characterData: true, subtree: true });
    });
  }

  /* Sinkronisasi status aria-pressed pada tombol pemilih tema (Dark, Sunset, Cyberpunk) */
  function syncThemeControls() {
    const activeTheme =
      document.documentElement.getAttribute("data-theme") ||
      document.body?.getAttribute("data-theme") ||
      "dark";

    document.querySelectorAll(".theme-icon-btn, [data-set-theme], [data-theme-btn]").forEach((btn) => {
      const target =
        btn.getAttribute("data-set-theme") ||
        btn.getAttribute("data-theme-btn") ||
        btn.getAttribute("data-theme") ||
        "";
      const isMatch = target && target.toLowerCase() === activeTheme.toLowerCase();
      btn.setAttribute("aria-pressed", isMatch ? "true" : "false");
    });
  }

  /* Radix-style Tabs (ARIA + ArrowLeft/ArrowRight navigation) */
  function setTab(tabsRoot, targetValue) {
    if (!tabsRoot) return;
    const triggers = Array.from(tabsRoot.querySelectorAll("[data-ui-tab-trigger]"));
    const panels = Array.from(tabsRoot.querySelectorAll("[data-ui-tab-content]"));

    triggers.forEach((btn) => {
      const active = btn.getAttribute("data-ui-tab-trigger") === targetValue;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", active ? "true" : "false");
      btn.setAttribute("tabindex", active ? "0" : "-1");
      btn.setAttribute("data-state", active ? "active" : "inactive");
    });

    panels.forEach((panel) => {
      const active = panel.getAttribute("data-ui-tab-content") === targetValue;
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("data-state", active ? "active" : "inactive");
    });

    tabsRoot.dispatchEvent(new CustomEvent("ui:tab-change", { detail: { value: targetValue } }));
  }

  function initTabs(root = document) {
    root.querySelectorAll("[data-ui-tabs]").forEach((tabsRoot) => {
      if (tabsRoot.dataset.radixBound === "1") return;
      tabsRoot.dataset.radixBound = "1";

      const list = tabsRoot.querySelector(".ui-tabs-list");
      if (list) list.setAttribute("role", "tablist");

      const triggers = Array.from(tabsRoot.querySelectorAll("[data-ui-tab-trigger]"));
      const initial =
        triggers.find((t) => t.getAttribute("data-state") === "active" || t.getAttribute("aria-selected") === "true") ||
        triggers[0];
      if (initial) setTab(tabsRoot, initial.getAttribute("data-ui-tab-trigger"));

      triggers.forEach((btn, idx) => {
        btn.addEventListener("click", () => {
          setTab(tabsRoot, btn.getAttribute("data-ui-tab-trigger"));
        });
        btn.addEventListener("keydown", (e) => {
          if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
          e.preventDefault();
          const dir = e.key === "ArrowRight" ? 1 : -1;
          const next = triggers[(idx + dir + triggers.length) % triggers.length];
          if (next) {
            next.focus();
            setTab(tabsRoot, next.getAttribute("data-ui-tab-trigger"));
          }
        });
      });
    });
  }

  /* Radix-style Dialog & Drawer (Escape + Backdrop close + ARIA modal) */
  function setOverlayState(id, isOpen) {
    const target = document.getElementById(id);
    if (!target) return;
    const state = isOpen ? "open" : "closed";
    target.setAttribute("role", "dialog");
    target.setAttribute("aria-modal", "true");
    target.setAttribute("data-state", state);

    const overlay = document.querySelector(`[data-ui-overlay-for="${id}"]`);
    if (overlay) overlay.setAttribute("data-state", state);

    const anyOpen = document.querySelector('.ui-dialog-content[data-state="open"], .ui-drawer-content[data-state="open"]');
    document.body.style.overflow = anyOpen ? "hidden" : "";
    target.dispatchEvent(new CustomEvent("ui:open-change", { detail: { open: isOpen } }));
  }

  function closeAllOverlays() {
    document
      .querySelectorAll('.ui-dialog-content[data-state="open"], .ui-drawer-content[data-state="open"]')
      .forEach((el) => {
        if (el.id) setOverlayState(el.id, false);
      });
  }

  function initSwitches(root = document) {
    root.querySelectorAll("[data-ui-switch]").forEach((sw) => {
      if (sw.dataset.radixBound === "1") return;
      sw.dataset.radixBound = "1";
      sw.setAttribute("role", "switch");
      const checked = sw.getAttribute("aria-checked") === "true" || sw.getAttribute("data-state") === "checked";
      sw.setAttribute("aria-checked", checked ? "true" : "false");
      sw.setAttribute("data-state", checked ? "checked" : "unchecked");

      sw.addEventListener("click", () => {
        const next = sw.getAttribute("aria-checked") !== "true";
        sw.setAttribute("aria-checked", next ? "true" : "false");
        sw.setAttribute("data-state", next ? "checked" : "unchecked");
        sw.dispatchEvent(new CustomEvent("ui:checked-change", { detail: { checked: next } }));
      });
    });
  }

  function initAccordions(root = document) {
    root.querySelectorAll("[data-ui-accordion-trigger]").forEach((btn) => {
      if (btn.dataset.radixBound === "1") return;
      btn.dataset.radixBound = "1";
      btn.addEventListener("click", () => {
        const item = btn.closest(".ui-accordion-item");
        const content = item ? item.querySelector(".ui-accordion-content") : null;
        const expanded = btn.getAttribute("aria-expanded") === "true";
        const next = !expanded;
        btn.setAttribute("aria-expanded", next ? "true" : "false");
        if (item) item.setAttribute("data-state", next ? "open" : "closed");
        if (content) content.setAttribute("data-state", next ? "open" : "closed");
      });
    });
  }

  function bindGlobalTriggers() {
    if (document.body.dataset.radixGlobal === "1") return;
    document.body.dataset.radixGlobal = "1";

    document.addEventListener("click", (e) => {
      const openBtn = e.target.closest("[data-ui-open]");
      if (openBtn) {
        setOverlayState(openBtn.getAttribute("data-ui-open"), true);
        return;
      }
      const closeBtn = e.target.closest("[data-ui-close]");
      if (closeBtn) {
        const explicitId = closeBtn.getAttribute("data-ui-close");
        if (explicitId) {
          setOverlayState(explicitId, false);
        } else {
          const parent = closeBtn.closest(".ui-dialog-content, .ui-drawer-content");
          if (parent && parent.id) setOverlayState(parent.id, false);
        }
        return;
      }
      const overlay = e.target.closest(".ui-dialog-overlay[data-ui-overlay-for]");
      if (overlay) {
        setOverlayState(overlay.getAttribute("data-ui-overlay-for"), false);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllOverlays();
    });
  }

  function refreshAll(root = document) {
    wrapWideTables();
    enhanceFinancialTelemetry(root);
    syncThemeControls();
    initTabs(root);
    initSwitches(root);
    initAccordions(root);
  }

  window.GenZUI = {
    openDialog: (id) => setOverlayState(id, true),
    closeDialog: (id) => setOverlayState(id, false),
    openDrawer: (id) => setOverlayState(id, true),
    closeDrawer: (id) => setOverlayState(id, false),
    closeAll: closeAllOverlays,
    setTab,
    refresh: refreshAll
  };

  window.GenZUIProMaxV15 = {
    version: "15.0",
    refresh: refreshAll,
    syncThemes: syncThemeControls
  };

  function boot() {
    bindGlobalTriggers();
    refreshAll(document);

    const themeObs = new MutationObserver(() => syncThemeControls());
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  const mo = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType === 1) refreshAll(node);
      }
    }
  });
  if (document.body) {
    mo.observe(document.body, { childList: true, subtree: true });
  }
})();

/* === GENZ FOREX: MOON ICON FOR DARK THEME === */
(() => {
  const MOON_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
  function applyMoonIcon() {
    const header = document.querySelector("header");
    if (!header) return;
    const themeBtns = header.querySelectorAll("button, [data-theme], [data-set-theme]");
    for (const btn of themeBtns) {
      if (btn.closest("#liquidDock")) continue;
      const html = btn.innerHTML || "";
      if (html.includes("polygon") || html.includes("15.09") || html.includes("21.02") || html.includes("☆") || html.includes("★")) {
        btn.innerHTML = MOON_SVG;
        break;
      }
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyMoonIcon);
  } else {
    applyMoonIcon();
  }
})();
