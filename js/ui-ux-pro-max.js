/* === GENZ FOREX: SHADCN/UI + RADIX UI ACCESSIBLE PRIMITIVES & MOBILE TABLE === */
(() => {
  "use strict";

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

  function boot() {
    bindGlobalTriggers();
    refreshAll(document);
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
