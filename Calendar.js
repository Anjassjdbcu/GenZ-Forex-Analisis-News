(() => {
  "use strict";

  const STYLE_ID = "gfxc-calendar-data-style";
  const CACHE_KEY = "gfxc_economic_calendar_data_v3";
  const CACHE_TTL_MS = 30 * 60 * 1000;

  const state = {
    loading: false,
    impactFilter: "ALL",
    currencyFilter: "ALL",
    lastUpdatedTs: 0,
    events: [],
  };

  function injectCalendarStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #gfxc-calendar-content {
        width: 100%;
        box-sizing: border-box;
      }
      .gfxc-cal-wrap {
        width: 100%;
        box-sizing: border-box;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.14);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border-radius: 20px;
        padding: 14px 14px 104px 14px;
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
        font-size: 9.5px;
        font-weight: 800;
        padding: 4px 9px;
        border-radius: 999px;
        background: rgba(56, 189, 248, 0.18);
        color: #7dd3fc;
        border: 1px solid rgba(56, 189, 248, 0.38);
        white-space: nowrap;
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
    if (h >= 19 && h < 23) return "Sesi London + New York";
    if (h >= 14 && h < 19) return "Sesi Eropa / London";
    if (h >= 6 && h < 14) return "Sesi Asia / Tokyo";
    return "Sesi New York / Late US";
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

  function ensureTargetContainer() {
    let target = document.getElementById("gfxc-calendar-content");
    if (target) return target;

    const panel =
      document.getElementById("tab-calendar") ||
      document.getElementById("view-calendar") ||
      document.getElementById("page-calendar") ||
      document.getElementById("section-calendar") ||
      document.querySelector('[data-tab="calendar"], [data-page="calendar"], [data-view="calendar"], [data-section="calendar"]');

    if (panel) {
      target = document.createElement("div");
      target.id = "gfxc-calendar-content";
      panel.appendChild(target);
      return target;
    }

    // Fallback jika panel calendar belum ada di DOM: pasang sejajar dengan panel tab lainnya
    const siblingPanel =
      document.querySelector('[data-gfxc-news-host="1"]') ||
      document.getElementById("tab-news") ||
      document.getElementById("view-news") ||
      document.getElementById("page-news") ||
      document.querySelector('[data-tab="news"], [data-page="news"], [data-view="news"], [data-section="news"]');

    if (siblingPanel && siblingPanel.parentElement) {
      const host = document.createElement("section");
      host.id = "gfxc-calendar-panel-host";
      host.className = siblingPanel.className || "";
      host.style.display = "none";
      target = document.createElement("div");
      target.id = "gfxc-calendar-content";
      host.appendChild(target);
      siblingPanel.parentElement.appendChild(host);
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

    const badgeText = state.loading ? "MEMUAT JADWAL..." : getActiveSessionWIB();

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

  function showCalendarPanelOnly() {
    const tickerBar = document.getElementById("gfxc-bloomberg-fixed-bar");
    if (tickerBar) tickerBar.style.display = "none";

    const target = ensureTargetContainer();
    if (!target || !target.parentElement) return;

    const panel = target.parentElement;
    const parent = panel.parentElement;
    if (parent) {
      Array.from(parent.children).forEach((sib) => {
        if (sib !== panel && /^(SECTION|DIV|ARTICLE)$/i.test(sib.tagName)) {
          const txt = sib.textContent || "";
          if (/akun:\s*anjas|ringkasan market|ai chart pattern scanner|nvidia nemotron|daftar paket|customer service|menu & pengaturan/i.test(txt)) {
            sib.style.display = "none";
          }
        }
      });
    }

    panel.style.display = "block";
    panel.classList.remove("hidden");
    render();
    fetchCalendarData(false);
  }

  window.GenZCalendar = {
    open: showCalendarPanelOnly,
    refresh: () => fetchCalendarData(true),
    render,
  };

  function init() {
    injectCalendarStyles();
    restoreCache();
    render();

    document.addEventListener(
      "click",
      (e) => {
        const navTrigger = e.target.closest(
          '[data-tab="calendar"], [data-page="calendar"], [data-view="calendar"], [data-section="calendar"], [data-target="calendar"], [href="#calendar"], #nav-calendar, #btn-calendar'
        );
        if (navTrigger) {
          requestAnimationFrame(showCalendarPanelOnly);
          return;
        }

        const otherNav = e.target.closest(
          '[data-tab]:not([data-tab="calendar"]), [data-page]:not([data-page="calendar"]), [data-view]:not([data-view="calendar"]), [data-section]:not([data-section="calendar"])'
        );
        if (otherNav) {
          const host = document.getElementById("gfxc-calendar-panel-host");
          if (host) host.style.display = "none";
        }
      },
      true
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
