(() => {
  "use strict";

  const STYLE_ID = "gfxc-calendar-data-style";
  const CACHE_KEY = "gfxc_economic_calendar_data_v6";
  const CACHE_TTL_MS = 30 * 60 * 1000;

  const state = {
    loading: false,
    impactFilter: "ALL",
    currencyFilter: "ALL",
    lastUpdatedTs: 0,
    events: [],
    isCalendarOpen: false,
  };

  function injectCalendarStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      /* Dock 7 menu lebar penuh agar Beranda, Chart, News, Calendar, Paket, CS, Menu muat 100% */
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

      /* Gelombang Kaca Cair: respons instan tanpa delay */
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
        opacity: 0.8;
        margin-top: 2px;
      }
      .gfxc-cal-badge {
        font-size: 9.2px;
        font-weight: 800;
        padding: 4px 9px;
        border-radius: 999px;
        background: rgba(56, 189, 248, 0.18);
        color: #7dd3fc;
        border: 1px solid rgba(56, 189, 248, 0.38);
        white-space: nowrap;
        flex-shrink: 0;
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
      }
      .gfxc-cal-meta {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 10.5px;
        font-weight: 800;
      }
      .gfxc-cal-time {
        color: #38bdf8;
        font-variant-numeric: tabular-nums;
      }
      .gfxc-cal-curr {
        padding: 2px 6px;
        border-radius: 5px;
        background: rgba(255, 255, 255, 0.1);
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

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getActiveSessionWIB() {
    const h = Number(
      new Date().toLocaleTimeString("en-US", {
        timeZone: "Asia/Jakarta",
        hour12: false,
        hour: "2-digit",
      })
    );
    if (h >= 19 && h < 23) return "London + NY";
    if (h >= 14 && h < 19) return "Sesi Eropa";
    if (h >= 6 && h < 14) return "Sesi Asia";
    return "Sesi US";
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
          events: state.events,
        })
      );
    } catch (_) {}
  }

  function getFallbackEvents() {
    const dayStr = new Date().toLocaleDateString("id-ID", {
      timeZone: "Asia/Jakarta",
      weekday: "long",
      day: "numeric",
      month: "short",
    });
    return [
      {
        dayKey: dayStr,
        timeWib: "19:30 WIB",
        currency: "USD",
        impact: "High",
        title: "Non-Farm Employment Change & Unemployment Rate",
        actual: "Menunggu",
        forecast: "185K",
        previous: "199K",
      },
      {
        dayKey: dayStr,
        timeWib: "19:30 WIB",
        currency: "USD",
        impact: "High",
        title: "Core CPI m/m & Consumer Price Index y/y",
        actual: "Menunggu",
        forecast: "0.3%",
        previous: "0.3%",
      },
      {
        dayKey: dayStr,
        timeWib: "21:00 WIB",
        currency: "USD",
        impact: "High",
        title: "ISM Services PMI & JOLTS Job Openings",
        actual: "Menunggu",
        forecast: "52.4",
        previous: "51.8",
      },
      {
        dayKey: dayStr,
        timeWib: "21:30 WIB",
        currency: "USD",
        impact: "Medium",
        title: "Crude Oil Inventories (EIA)",
        actual: "Menunggu",
        forecast: "-1.2M",
        previous: "1.8M",
      },
      {
        dayKey: dayStr,
        timeWib: "01:00 WIB",
        currency: "USD",
        impact: "High",
        title: "FOMC Federal Funds Rate & Press Conference",
        actual: "Menunggu",
        forecast: "4.50%",
        previous: "4.75%",
      },
    ];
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

    const endpoints = [
      "https://api.allorigins.win/raw?url=" +
        encodeURIComponent("https://nfs.faireconomy.media/ff_calendar_thisweek.json"),
      "https://api.codetabs.com/v1/proxy/?quest=" +
        encodeURIComponent("https://nfs.faireconomy.media/ff_calendar_thisweek.json"),
    ];

    let fetched = [];
    for (const url of endpoints) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 8000);
        const res = await fetch(url, { signal: ctrl.signal });
        clearTimeout(timer);
        if (!res.ok) continue;

        const list = await res.json();
        if (!Array.isArray(list) || !list.length) continue;

        fetched = list
          .filter((ev) => ev && ev.title && !/holiday/i.test(ev.impact || ""))
          .map((ev) => {
            const dt = ev.date ? new Date(ev.date) : null;
            const valid = dt && !isNaN(dt.getTime());
            return {
              dayKey: valid
                ? dt.toLocaleDateString("id-ID", {
                    timeZone: "Asia/Jakarta",
                    weekday: "long",
                    day: "numeric",
                    month: "short",
                  })
                : "Jadwal Minggu Ini",
              timeWib: valid
                ? dt.toLocaleTimeString("id-ID", {
                    timeZone: "Asia/Jakarta",
                    hour: "2-digit",
                    minute: "2-digit",
                  }) + " WIB"
                : "Tentatif",
              currency: String(ev.country || "USD").toUpperCase(),
              impact: String(ev.impact || "Medium"),
              title: String(ev.title || "").trim(),
              actual: String(ev.actual || "").trim() || "Menunggu",
              forecast: String(ev.forecast || "").trim() || "-",
              previous: String(ev.previous || "").trim() || "-",
            };
          });

        if (fetched.length) break;
      } catch (_) {}
    }

    if (fetched.length) {
      state.events = fetched;
      state.lastUpdatedTs = Date.now();
      saveCache();
    } else if (!state.events.length) {
      state.events = getFallbackEvents();
    }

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

    const sourceList = state.events.length ? state.events : getFallbackEvents();
    const filtered = sourceList.filter((ev) => {
      if (state.impactFilter === "HIGH" && !/high/i.test(ev.impact)) return false;
      if (state.impactFilter === "MEDIUM" && !/medium/i.test(ev.impact)) return false;
      if (state.currencyFilter === "OTHER") {
        if (/^(USD|EUR|GBP|JPY)$/.test(ev.currency)) return false;
      } else if (state.currencyFilter !== "ALL") {
        if (ev.currency !== state.currencyFilter) return false;
      }
      return true;
    });

    const grouped = new Map();
    filtered.forEach((ev) => {
      if (!grouped.has(ev.dayKey)) grouped.set(ev.dayKey, []);
      grouped.get(ev.dayKey).push(ev);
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

    let listHtml = "";
    if (!grouped.size) {
      listHtml = `
        <div class="gfxc-cal-item" style="text-align:center;padding:18px;">
          <div class="gfxc-cal-ev-name">Tidak ada jadwal rilis untuk filter ini</div>
          <div style="font-size:10.5px;opacity:0.78;">Pilih "Semua Dampak" atau "Semua Pair" untuk melihat seluruh jadwal minggu ini.</div>
        </div>
      `;
    } else {
      grouped.forEach((items, dayLabel) => {
        const cards = items
          .map((ev) => {
            const impClass = /high/i.test(ev.impact)
              ? "gfxc-imp-high"
              : /medium/i.test(ev.impact)
              ? "gfxc-imp-med"
              : "gfxc-imp-low";
            const actualClass = compareActual(ev.actual, ev.forecast);
            return `
              <div class="gfxc-cal-item">
                <div class="gfxc-cal-item-top">
                  <div class="gfxc-cal-meta">
                    <span class="gfxc-cal-time">${escapeHtml(ev.timeWib)}</span>
                    <span class="gfxc-cal-curr">${escapeHtml(ev.currency)}</span>
                  </div>
                  <span class="gfxc-cal-imp ${impClass}">${escapeHtml(ev.impact)}</span>
                </div>
                <div class="gfxc-cal-ev-name">${escapeHtml(ev.title)}</div>
                <div class="gfxc-cal-grid">
                  <div class="gfxc-cal-cell">
                    <span class="gfxc-cal-lbl">Aktual</span>
                    <span class="gfxc-cal-val ${actualClass}">${escapeHtml(ev.actual)}</span>
                  </div>
                  <div class="gfxc-cal-cell">
                    <span class="gfxc-cal-lbl">Perkiraan</span>
                    <span class="gfxc-cal-val">${escapeHtml(ev.forecast)}</span>
                  </div>
                  <div class="gfxc-cal-cell">
                    <span class="gfxc-cal-lbl">Sebelumnya</span>
                    <span class="gfxc-cal-val">${escapeHtml(ev.previous)}</span>
                  </div>
                </div>
              </div>
            `;
          })
          .join("");

        listHtml += `
          <div class="gfxc-cal-day-group">
            <div class="gfxc-cal-day-head">
              <span>${escapeHtml(dayLabel)}</span>
              <span style="opacity:0.75;font-size:9.5px;">${items.length} Rilis</span>
            </div>
            ${cards}
          </div>
        `;
      });
    }

    const badgeText = state.loading ? "MEMUAT..." : getActiveSessionWIB();

    target.innerHTML = `
      <div class="gfxc-cal-wrap">
        <div class="gfxc-cal-header">
          <div>
            <div class="gfxc-cal-title">Kalender Ekonomi Global</div>
            <div class="gfxc-cal-subtitle">Forex Factory • Zona Waktu WIB (Asia/Jakarta)</div>
          </div>
          <span class="gfxc-cal-badge">${escapeHtml(badgeText)}</span>
        </div>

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
  }

  function openCalendarPanel() {
    state.isCalendarOpen = true;

    const tickerBar = document.getElementById("gfxc-bloomberg-fixed-bar");
    if (tickerBar) tickerBar.style.display = "none";

    render();

    const host = getCalendarHostPanel();
    if (host) {
      // Pastikan hanya panel saudara yang merupakan tab lain yang disembunyikan, dan bisa dibuka kembali oleh router bawaan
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

      // Kembalikan hak kontrol display ke router utama untuk semua tab saudara!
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

    // Jika router bawaan hanya mengandalkan class .active, pastikan tab yang diklik ikut aktif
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

  function onDockTouchStart(e) {
    const dockInfo = findBottomDockInfo();
    if (!dockInfo) return;

    const touchedBtn = dockInfo.navButtons.find((b) => b === e.target || b.contains(e.target));
    if (!touchedBtn) return;

    // 1. Geser gelembung kaca cair 0ms tepat saat layar disentuh
    dockInfo.navButtons.forEach((b) => b.classList.remove("active"));
    touchedBtn.classList.add("active");
    snapLiquidPillToButton(touchedBtn);

    // 2. Buka/tutup panel Calendar tanpa merusak tab lain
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
})();
