/* === MODUL MANDIRI CALENDAR.JS (TERISOLASI VIA GENZHUB) === */
(() => {
  const ensureCalendarSection = (host) => {
    if (document.getElementById("view-calendar")) return document.getElementById("view-calendar");
    const main = host || document.querySelector("main") || document.getElementById("view-beranda")?.parentElement || document.body;
    main.insertAdjacentHTML("beforeend", "<section id=\"view-calendar\" class=\"hidden space-y-3\">\n        <div id=\"gfxc-calendar-content\"></div>\n      </section>");
    return document.getElementById("view-calendar");
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => ensureCalendarSection());
  } else {
    ensureCalendarSection();
  }
  if (window.GenZHub) {
    window.GenZHub.register("calendar", { ensureView: ensureCalendarSection });
  }
})();

(() => {
  "use strict";

  const STYLE_ID = "gfxc-calendar-data-style";
  const CACHE_KEY = "gfxc_economic_calendar_data_v9";
  const SNAPSHOT_URL = "./data/latest_calendar.json";
  const CACHE_TTL_MS = 10 * 60 * 1000;

  const state = {
    loading: false,
    impactFilter: "ALL",
    currencyFilter: "ALL",
    lastUpdatedTs: 0,
    sourceLabel: "1 Hari Trading",
    targetDayKey: "",
    isWeekendPreview: false,
    generatedAtWIB: "",
    events: [],
    isCalendarOpen: false,
  };

  function injectCalendarStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .gfxc-wide-dock {
        left: 4px !important;
        right: 4px !important;
        width: auto !important;
        max-width: calc(100vw - 8px) !important;
        margin-left: 0 !important;
        margin-right: 0 !important;
        padding-left: 4px !important;
        padding-right: 4px !important;
        box-sizing: border-box !important;
        overflow: hidden !important;
      }
      .gfxc-wide-dock-grid {
        display: grid !important;
        grid-template-columns: repeat(7, minmax(0, 1fr)) !important;
        align-items: center !important;
        width: 100% !important;
        gap: 0 !important;
      }
      .gfxc-wide-dock-item {
        min-width: 0 !important;
        width: 100% !important;
        padding-left: 1px !important;
        padding-right: 1px !important;
        display: flex !important;
        flex-direction: column !important;
        align-items: center !important;
        justify-content: center !important;
        text-align: center !important;
        box-sizing: border-box !important;
        position: relative !important;
        z-index: 2 !important;
        touch-action: manipulation !important;
        -webkit-tap-highlight-color: transparent !important;
      }
      .gfxc-wide-dock-item svg {
        width: 18px !important;
        height: 18px !important;
        flex-shrink: 0 !important;
      }
      .gfxc-wide-dock-item span,
      .gfxc-wide-dock-item small,
      .gfxc-wide-dock-item div {
        font-size: 9.2px !important;
        line-height: 1.15 !important;
        letter-spacing: -0.15px !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        max-width: 100% !important;
      }

      .gfxc-liquid-pill-fixed {
        position: absolute !important;
        top: 4px !important;
        bottom: 4px !important;
        height: auto !important;
        margin: 0 !important;
        pointer-events: none !important;
        z-index: 1 !important;
        will-change: transform, width !important;
        transition: transform 0.11s cubic-bezier(0.2, 0.9, 0.25, 1), width 0.11s cubic-bezier(0.2, 0.9, 0.25, 1) !important;
      }

      #gfxc-calendar-content {
        width: 100%;
        box-sizing: border-box;
        display: block;
      }
      .gfxc-cal-wrap {
        width: 100%;
        box-sizing: border-box;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.14);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border-radius: 20px;
        padding: 14px 14px 110px 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .gfxc-cal-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding-bottom: 8px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.12);
      }
      .gfxc-cal-title {
        font-size: 14.5px;
        font-weight: 800;
        letter-spacing: 0.2px;
      }
      .gfxc-cal-subtitle {
        font-size: 10px;
        opacity: 0.84;
        margin-top: 2px;
      }
      .gfxc-cal-badge {
        font-size: 9.2px;
        font-weight: 800;
        padding: 4px 9px;
        border-radius: 999px;
        background: rgba(16, 185, 129, 0.18);
        color: #6ee7b7;
        border: 1px solid rgba(52, 211, 153, 0.42);
        white-space: nowrap;
        flex-shrink: 0;
      }
      .gfxc-cal-banner {
        font-size: 10.5px;
        line-height: 1.35;
        padding: 8px 10px;
        border-radius: 11px;
        background: rgba(245, 158, 11, 0.14);
        border: 1px solid rgba(251, 191, 36, 0.35);
        color: #fde68a;
        font-weight: 600;
      }
      .gfxc-cal-filters {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .gfxc-cal-row {
        display: flex;
        align-items: center;
        gap: 6px;
        overflow-x: auto;
        scrollbar-width: none;
      }
      .gfxc-cal-row::-webkit-scrollbar { display: none; }
      .gfxc-cal-chip {
        flex: 0 0 auto;
        font-size: 10px;
        font-weight: 800;
        padding: 4px 10px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        background: rgba(15, 23, 42, 0.45);
        color: #cbd5e1;
        cursor: pointer;
        white-space: nowrap;
      }
      .gfxc-cal-chip.active {
        background: rgba(16, 185, 129, 0.24);
        border-color: rgba(52, 211, 153, 0.65);
        color: #6ee7b7;
      }
      .gfxc-cal-day-group {
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .gfxc-cal-day-head {
        font-size: 10.5px;
        font-weight: 800;
        letter-spacing: 0.35px;
        text-transform: uppercase;
        color: #fcd34d;
        padding: 4px 2px 1px 2px;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .gfxc-cal-item {
        background: rgba(15, 23, 42, 0.42);
        border: 1px solid rgba(255, 255, 255, 0.11);
        border-radius: 13px;
        padding: 10px 11px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .gfxc-cal-item-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        flex-wrap: wrap;
      }
      .gfxc-cal-meta {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 10.2px;
        font-weight: 800;
        flex-wrap: wrap;
      }
      .gfxc-cal-date-pill {
        color: #e2e8f0;
        opacity: 0.92;
      }
      .gfxc-cal-time {
        color: #38bdf8;
        font-variant-numeric: tabular-nums;
      }
      .gfxc-cal-curr {
        padding: 2px 6px;
        border-radius: 5px;
        background: rgba(255, 255, 255, 0.12);
        font-size: 9.5px;
        font-weight: 800;
      }
      .gfxc-cal-imp {
        font-size: 9.2px;
        font-weight: 800;
        padding: 2px 7px;
        border-radius: 6px;
        text-transform: uppercase;
      }
      .gfxc-imp-high {
        background: rgba(244, 63, 94, 0.24);
        color: #fda4af;
        border: 1px solid rgba(244, 63, 94, 0.45);
      }
      .gfxc-imp-med {
        background: rgba(245, 158, 11, 0.22);
        color: #fcd34d;
        border: 1px solid rgba(245, 158, 11, 0.42);
      }
      .gfxc-imp-low {
        background: rgba(148, 163, 184, 0.18);
        color: #cbd5e1;
        border: 1px solid rgba(148, 163, 184, 0.32);
      }
      .gfxc-cal-ev-name {
        font-size: 12.2px;
        font-weight: 700;
        line-height: 1.35;
      }
      .gfxc-cal-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 6px;
        background: rgba(2, 6, 23, 0.35);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 9px;
        padding: 6px 8px;
      }
      .gfxc-cal-cell {
        display: flex;
        flex-direction: column;
        gap: 1px;
      }
      .gfxc-cal-lbl {
        font-size: 8.8px;
        opacity: 0.72;
        text-transform: uppercase;
        font-weight: 700;
      }
      .gfxc-cal-val {
        font-size: 11px;
        font-weight: 800;
        font-variant-numeric: tabular-nums;
      }
      .gfxc-beat { color: #34d399; }
      .gfxc-miss { color: #f87171; }
    `;
    document.head.appendChild(style);
  }

  function findBottomDockInfo() {
    const allContainers = Array.from(document.querySelectorAll("nav, footer, div"));
    for (const box of allContainers) {
      const rect = box.getBoundingClientRect();
      if (rect.height < 42 || rect.height > 115) continue;
      if (rect.bottom < window.innerHeight - 30) continue;

      const navButtons = Array.from(box.querySelectorAll("button, a, [data-tab], [data-page], [data-view]")).filter(
        (el) => /^(beranda|chart|news|calendar|paket|cs|menu)$/i.test((el.textContent || "").trim())
      );

      if (navButtons.length >= 6) {
        const itemsParent = navButtons[0].parentElement || box;
        const outerDock =
          itemsParent.parentElement &&
          itemsParent.parentElement !== document.body &&
          itemsParent.parentElement.getBoundingClientRect().height <= 115
            ? itemsParent.parentElement
            : itemsParent;

        const indicator =
          outerDock.querySelector(
            '[class*="indicator"], [class*="pill"], [class*="glass"], [class*="slider"], [class*="highlight"], [id*="indicator"], [id*="pill"]'
          ) ||
          Array.from(itemsParent.children).find(
            (ch) =>
              !navButtons.includes(ch) &&
              ch.tagName !== "SVG" &&
              (ch.textContent || "").trim() === ""
          );

        return { outerDock, itemsParent, navButtons, indicator };
      }
    }
    return null;
  }

  function snapLiquidPillToButton(explicitActiveBtn = null) {
    const info = findBottomDockInfo();
    if (!info) return;

    const { outerDock, itemsParent, navButtons, indicator } = info;
    outerDock.classList.add("gfxc-wide-dock");
    itemsParent.classList.add("gfxc-wide-dock-grid");
    navButtons.forEach((btn) => btn.classList.add("gfxc-wide-dock-item"));

    const activeBtn =
      explicitActiveBtn ||
      navButtons.find((b) => /active|selected|current/i.test(b.className || "")) ||
      navButtons[0];

    if (!activeBtn || !indicator) return;

    if (window.gsap && typeof window.gsap.killTweensOf === "function") {
      window.gsap.killTweensOf(indicator);
    }

    const parentRect = itemsParent.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    if (btnRect.width <= 0 || parentRect.width <= 0) return;

    const targetLeft = Math.max(0, Math.round(btnRect.left - parentRect.left));
    const targetWidth = Math.round(btnRect.width);

    indicator.classList.add("gfxc-liquid-pill-fixed");
    indicator.style.left = "0px";
    indicator.style.right = "auto";
    indicator.style.width = `${targetWidth}px`;
    indicator.style.transform = `translate3d(${targetLeft}px, 0, 0)`;
  }

  function restoreCache() {
    try {
      const saved = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (saved && Array.isArray(saved.events) && saved.events.length) {
        state.events = saved.events;
        state.lastUpdatedTs = saved.lastUpdatedTs || 0;
        state.sourceLabel = String(saved.sourceLabel || state.sourceLabel).replace(/^RapidAPI\s*[\u2022\u00b7\-|]\s*/i, "").trim() || state.sourceLabel;
        state.targetDayKey = saved.targetDayKey || "";
        state.isWeekendPreview = Boolean(saved.isWeekendPreview);
        state.generatedAtWIB = saved.generatedAtWIB || "";
        return true;
      }
    } catch (_) {}
    return false;
  }

  function saveCache() {
    try {
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          lastUpdatedTs: state.lastUpdatedTs,
          sourceLabel: state.sourceLabel,
          targetDayKey: state.targetDayKey,
          isWeekendPreview: state.isWeekendPreview,
          generatedAtWIB: state.generatedAtWIB,
          events: state.events,
        })
      );
    } catch (_) {}
  }

  function compareActual(actual, forecast) {
    if (!actual || actual === "Menunggu" || !forecast || forecast === "-") return "";
    const a = parseFloat(actual.replace(/[^0-9.-]/g, ""));
    const f = parseFloat(forecast.replace(/[^0-9.-]/g, ""));
    if (isNaN(a) || isNaN(f) || a === f) return "";
    return a > f ? "gfxc-beat" : "gfxc-miss";
  }

  async function fetchCalendarData(force = false) {
    if (state.loading) return;
    if (!force && state.events.length && Date.now() - state.lastUpdatedTs < CACHE_TTL_MS) {
      render();
      return;
    }

    state.loading = true;
    render();

    try {
      let snap = null;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 7000);
      try {
        const res = await fetch(`${SNAPSHOT_URL}?t=${Math.floor(Date.now() / 60000)}`, {
          cache: "no-store",
          signal: ctrl.signal,
        });
        if (res.ok) snap = await res.json();
      } finally {
        clearTimeout(timer);
      }

      if (snap && Array.isArray(snap.events)) {
        const nextIso = String(snap.targetIsoDate || "");
        const sameDay = Boolean(nextIso && state.targetIsoDate && nextIso === state.targetIsoDate);
        const keepExisting = snap.events.length === 0 && sameDay && state.events.length > 0;
        if (!keepExisting) {
          state.events = snap.events;
        }
        state.targetIsoDate = nextIso || state.targetIsoDate || "";
        state.sourceLabel = String(snap.sourceLabel || "1 Hari Trading").replace(/^RapidAPI\s*[\u2022\u00b7\-|]\s*/i, "").trim() || "1 Hari Trading";
        state.targetDayKey = snap.targetDayKey || "";
        state.isWeekendPreview = Boolean(snap.isWeekendPreview);
        state.generatedAtWIB = snap.generatedAtWIB || "";
        state.syncStatus = String(snap.syncStatus || "");
        state.engine = String(snap.engine || "");
        state.displayIsoDate = String(snap.displayIsoDate || "");
        state.displayDayKey = String(snap.displayDayKey || "");
        state.isFallbackLatestDay = Boolean(snap.isFallbackLatestDay);
        state.rapidApiCooldownUntilWIB = String(snap.rapidApiCooldownUntilWIB || "");
        state.lastUpdatedTs = Date.now();
        saveCache();
      }
    } catch (_) {}

    state.loading = false;
    render();
  }

  function getCalendarHostPanel() {
    const content = document.getElementById("gfxc-calendar-content");
    if (content && content.parentElement && !content.parentElement.closest("nav, footer")) {
      return content.parentElement;
    }
    return (
      document.getElementById("tab-calendar") ||
      document.getElementById("view-calendar") ||
      document.getElementById("page-calendar") ||
      document.getElementById("section-calendar") ||
      document.querySelector('[data-tab="calendar"]:not(button):not(a), [data-page="calendar"]:not(button):not(a), [data-view="calendar"]:not(button):not(a)')
    );
  }

  function ensureTargetContainer() {
    let target = document.getElementById("gfxc-calendar-content");
    if (target) return target;

    const host = getCalendarHostPanel();
    if (host) {
      target = document.createElement("div");
      target.id = "gfxc-calendar-content";
      host.appendChild(target);
      return target;
    }
    return null;
  }

  function render() {
    const target = ensureTargetContainer();
    if (!target) return;

    const filtered = state.events.filter((ev) => {
      if (state.impactFilter === "HIGH" && !/high/i.test(ev.impact)) return false;
      if (state.impactFilter === "MEDIUM" && !/medium/i.test(ev.impact)) return false;
      if (state.currencyFilter === "OTHER") {
        if (/^(USD|EUR|GBP|JPY)$/.test(ev.currency)) return false;
      } else if (state.currencyFilter !== "ALL") {
        if (ev.currency !== state.currencyFilter) return false;
      }
      return true;
    });

    const impactBtns = [
      { id: "ALL", label: "Semua Dampak" },
      { id: "HIGH", label: "High Impact 🔴" },
      { id: "MEDIUM", label: "Medium 🟠" },
    ]
      .map(
        (b) =>
          `<button type="button" class="gfxc-cal-chip ${state.impactFilter === b.id ? "active" : ""}" data-cal-imp="${b.id}">${b.label}</button>`
      )
      .join("");

    const currBtns = [
      { id: "ALL", label: "Semua Pair" },
      { id: "USD", label: "USD" },
      { id: "EUR", label: "EUR" },
      { id: "GBP", label: "GBP" },
      { id: "JPY", label: "JPY" },
      { id: "OTHER", label: "CAD/AUD/CHF" },
    ]
      .map(
        (b) =>
          `<button type="button" class="gfxc-cal-chip ${state.currencyFilter === b.id ? "active" : ""}" data-cal-curr="${b.id}">${b.label}</button>`
      )
      .join("");

    const targetDayLabel = state.targetDayKey || "Jadwal Trading";
    const headerDayLabel = (state.isFallbackLatestDay && state.displayDayKey)
      ? state.displayDayKey
      : (state.targetDayKey || (state.events[0] && state.events[0].dayKey) || "Jadwal Trading");
    const weekendBanner = state.isFallbackLatestDay
      ? `<div class="gfxc-cal-banner">Jadwal pembukaan <strong>${escapeHtml(targetDayLabel)}</strong> belum tersedia di feed gratis — menampilkan rilis trading terakhir <strong>${escapeHtml(headerDayLabel)}</strong>.</div>`
      : state.isWeekendPreview
      ? `<div class="gfxc-cal-banner">Pasar akhir pekan libur — menampilkan seluruh jadwal pembukaan hari <strong>${escapeHtml(headerDayLabel)}</strong> (hemat 1 request/hari).</div>`
      : "";

    let listHtml = "";
    if (!filtered.length) {
      const noSnapshotEvents = !state.loading && state.events.length === 0;
      const emptyTitle = state.loading
        ? "Memuat jadwal 1 hari..."
        : noSnapshotEvents
        ? "Belum ada jadwal rilis tersedia"
        : "Tidak ada jadwal rilis untuk filter ini";
      const emptyDesc = state.loading
        ? "Sinkronisasi Hari, Tanggal, Jam WIB, Forecast, Previous & Actual."
        : noSnapshotEvents
        ? `Snapshot untuk ${escapeHtml(headerDayLabel)} belum berisi jadwal (0 event). Coba muat ulang atau cek sinkronisasi kalender.`
        : "Pilih \"Semua Dampak\" atau \"Semua Pair\" untuk melihat seluruh rilis hari ini.";
      const retryBtn = noSnapshotEvents
        ? `<div style="margin-top:10px;"><button type="button" class="gfxc-cal-chip active" data-cal-retry="1">Muat Ulang</button></div>`
        : "";
      listHtml = `
        <div class="gfxc-cal-item" style="text-align:center;padding:18px;">
          <div class="gfxc-cal-ev-name">${emptyTitle}</div>
          <div style="font-size:10.5px;opacity:0.78;">${emptyDesc}</div>
          ${retryBtn}
        </div>
      `;
    } else {
      const cards = filtered
        .map((ev) => {
          const impClass = /high/i.test(ev.impact)
            ? "gfxc-imp-high"
            : /medium/i.test(ev.impact)
            ? "gfxc-imp-med"
            : "gfxc-imp-low";
          const actualClass = compareActual(ev.actual, ev.forecast);
          const dayAndDate = ev.dayKey || headerDayLabel;
          return `
            <div class="gfxc-cal-item">
              <div class="gfxc-cal-item-top">
                <div class="gfxc-cal-meta">
                  <span class="gfxc-cal-date-pill">${escapeHtml(dayAndDate)}</span>
                  <span>•</span>
                  <span class="gfxc-cal-time">${escapeHtml(ev.timeWib)}</span>
                  <span class="gfxc-cal-curr">${escapeHtml(ev.currency)}</span>
                </div>
                <span class="gfxc-cal-imp ${impClass}">${escapeHtml(ev.impact)}</span>
              </div>
              <div class="gfxc-cal-ev-name">${escapeHtml(ev.title)}</div>
              <div class="gfxc-cal-grid">
                <div class="gfxc-cal-cell">
                  <span class="gfxc-cal-lbl">Actual</span>
                  <span class="gfxc-cal-val ${actualClass}">${escapeHtml(ev.actual)}</span>
                </div>
                <div class="gfxc-cal-cell">
                  <span class="gfxc-cal-lbl">Forecast</span>
                  <span class="gfxc-cal-val">${escapeHtml(ev.forecast)}</span>
                </div>
                <div class="gfxc-cal-cell">
                  <span class="gfxc-cal-lbl">Previous</span>
                  <span class="gfxc-cal-val">${escapeHtml(ev.previous)}</span>
                </div>
              </div>
            </div>
          `;
        })
        .join("");

      listHtml = `
        <div class="gfxc-cal-day-group">
          <div class="gfxc-cal-day-head">
            <span>${escapeHtml(headerDayLabel)}</span>
            <span style="opacity:0.78;font-size:9.5px;">${filtered.length} Berita</span>
          </div>
          ${cards}
        </div>
      `;
    }

    const subInfo = state.generatedAtWIB
      ? `${escapeHtml(state.sourceLabel)} • Update ${escapeHtml(state.generatedAtWIB)}`
      : `${escapeHtml(state.sourceLabel)} • Zona Waktu WIB`;
    const badgeText = state.loading ? "MEMUAT..." : state.isFallbackLatestDay ? "Rilis Terakhir" : "1-Day Mode";

    target.innerHTML = `
      <div class="gfxc-cal-wrap">
        <div class="gfxc-cal-header">
          <div>
            <div class="gfxc-cal-title">Kalender Ekonomi • ${escapeHtml(headerDayLabel)}</div>
            <div class="gfxc-cal-subtitle">${escapeHtml(subInfo)}</div>
          </div>
          <span class="gfxc-cal-badge">${escapeHtml(badgeText)}</span>
        </div>

        ${weekendBanner}

        <div class="gfxc-cal-filters">
          <div class="gfxc-cal-row">${impactBtns}</div>
          <div class="gfxc-cal-row">${currBtns}</div>
        </div>

        ${listHtml}
      </div>
    `;

    target.querySelectorAll("[data-cal-imp]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.impactFilter = btn.getAttribute("data-cal-imp") || "ALL";
        render();
      });
    });

    target.querySelectorAll("[data-cal-curr]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.currencyFilter = btn.getAttribute("data-cal-curr") || "ALL";
        render();
      });
    });

    target.querySelectorAll("[data-cal-retry]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        fetchCalendarData(true);
      });
    });
  }

  function openCalendarPanel() {
    state.isCalendarOpen = true;

    const tickerBar = document.getElementById("gfxc-bloomberg-fixed-bar");
    if (tickerBar) tickerBar.style.display = "none";

    render();

    const host = getCalendarHostPanel();
    if (host) {
      if (host.parentElement) {
        Array.from(host.parentElement.children).forEach((sib) => {
          if (sib !== host && /^(SECTION|DIV|ARTICLE)$/i.test(sib.tagName)) {
            sib.classList.remove("active", "is-active", "show");
            sib.style.display = "none";
          }
        });
      }
      host.classList.remove("hidden");
      host.classList.add("active");
      host.style.display = "block";
      host.style.opacity = "1";
      host.style.visibility = "visible";
    }

    fetchCalendarData(false);
  }

  function closeCalendarPanel(clickedTabLabel = "") {
    state.isCalendarOpen = false;
    const host = getCalendarHostPanel();
    if (host) {
      host.classList.remove("active", "is-active", "show");
      host.style.display = "none";

      if (host.parentElement) {
        Array.from(host.parentElement.children).forEach((sib) => {
          if (sib !== host) {
            sib.style.removeProperty("display");
            sib.style.removeProperty("opacity");
            sib.style.removeProperty("visibility");
          }
        });
      }
    }

    if (clickedTabLabel && host && host.parentElement) {
      const key = clickedTabLabel.toLowerCase();
      const targetSibling = Array.from(host.parentElement.children).find((sib) => {
        if (sib === host) return false;
        const idCls = `${sib.id || ""} ${sib.className || ""} ${sib.getAttribute("data-tab") || ""} ${sib.getAttribute("data-page") || ""}`.toLowerCase();
        return idCls.includes(key);
      });
      if (targetSibling) {
        targetSibling.classList.add("active");
      }
    }
  }

  window.GenZCalendar = {
    open: openCalendarPanel,
    close: closeCalendarPanel,
    refresh: () => fetchCalendarData(true),
    render,
    syncDock: snapLiquidPillToButton,
  };
  window.loadCalendar = (force = false) => fetchCalendarData(Boolean(force));
  window.fetchCalendarData = (force = false) => fetchCalendarData(Boolean(force));
  window.renderCalendar = render;

  function onDockTouchStart(e) {
    const dockInfo = findBottomDockInfo();
    if (!dockInfo) return;

    const touchedBtn = dockInfo.navButtons.find((b) => b === e.target || b.contains(e.target));
    if (!touchedBtn) return;

    dockInfo.navButtons.forEach((b) => b.classList.remove("active"));
    touchedBtn.classList.add("active");
    snapLiquidPillToButton(touchedBtn);

    const label = (touchedBtn.textContent || "").trim();
    if (/^calendar$/i.test(label)) {
      openCalendarPanel();
    } else {
      closeCalendarPanel(label);
    }
  }

  function init() {
    injectCalendarStyles();
    restoreCache();
    closeCalendarPanel();
    render();
    fetchCalendarData(false);

    snapLiquidPillToButton();
    setTimeout(() => snapLiquidPillToButton(), 120);

    document.addEventListener("touchstart", onDockTouchStart, { capture: true, passive: true });
    document.addEventListener("pointerdown", onDockTouchStart, { capture: true, passive: true });
    document.addEventListener(
      "click",
      (e) => {
        const dockInfo = findBottomDockInfo();
        if (!dockInfo) return;
        const btn = dockInfo.navButtons.find((b) => b === e.target || b.contains(e.target));
        if (!btn) return;
        snapLiquidPillToButton(btn);
        const label = (btn.textContent || "").trim();
        if (/^calendar$/i.test(label)) {
          requestAnimationFrame(openCalendarPanel);
        } else {
          requestAnimationFrame(() => closeCalendarPanel(label));
        }
      },
      { capture: true, passive: true }
    );

    window.addEventListener("resize", () => snapLiquidPillToButton(), { passive: true });
    window.addEventListener("orientationchange", () => setTimeout(() => snapLiquidPillToButton(), 100), {
      passive: true,
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

/* AUTO_MIDNIGHT_WIB_REFRESH */
(() => {
  const getTodayWibIso = () => {
    const nowWib = new Date(Date.now() + 7 * 3600 * 1000);
    return nowWib.toISOString().slice(0, 10);
  };

  const scheduleMidnightWibSync = () => {
    const nowUtc = Date.now();
    const wibOffset = 7 * 3600 * 1000;
    const nowWib = new Date(nowUtc + wibOffset);
    const nextMidnightWibUtc = Date.UTC(
      nowWib.getUTCFullYear(),
      nowWib.getUTCMonth(),
      nowWib.getUTCDate() + 1,
      0, 0, 10
    ) - wibOffset;
    const waitMs = Math.max(5000, nextMidnightWibUtc - nowUtc);

    setTimeout(() => {
      if (typeof fetchCalendarData === "function") {
        fetchCalendarData(true);
        // Cek ulang setelah GitHub Actions selesai commit JSON baru
        setTimeout(() => fetchCalendarData(true), 45000);
        setTimeout(() => fetchCalendarData(true), 90000);
      }
      scheduleMidnightWibSync();
    }, waitMs);
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && typeof state !== "undefined" && typeof fetchCalendarData === "function") {
      const todayIso = getTodayWibIso();
      const staleWeekday = !state.isWeekendPreview && state.targetIsoDate !== todayIso;
      const weekendReachedTarget = state.isWeekendPreview && todayIso >= state.targetIsoDate;
      if (state.targetIsoDate && (staleWeekday || weekendReachedTarget)) {
        fetchCalendarData(true);
      }
    }
  });

  scheduleMidnightWibSync();
})();

})();
