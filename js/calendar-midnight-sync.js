/* === GENZ FOREX: AUTO MIDNIGHT WIB (00:00) CALENDAR ROLLOVER === */
(() => {
  "use strict";

  const TZ = "Asia/Jakarta";

  function getWibDateKey(date = new Date()) {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(date);
  }

  function msUntilNextWibMidnight() {
    const now = new Date();
    const wibNow = new Date(now.toLocaleString("en-US", { timeZone: TZ }));
    const nextMidnight = new Date(wibNow);
    nextMidnight.setHours(24, 0, 2, 0);
    return Math.max(1500, nextMidnight.getTime() - wibNow.getTime());
  }

  let activeWibDay = getWibDateKey();

  /* Pastikan setiap fetch ke file data/*.json selalu melewati cache lama */
  const origFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    const url = typeof input === "string" ? input : input && input.url;
    if (url && /\/?data\/[^?]+\.json/i.test(url)) {
      const sep = url.includes("?") ? "&" : "?";
      const freshUrl = `${url}${sep}_wib=${getWibDateKey()}_${Math.floor(Date.now() / 60000)}`;
      const nextInit = Object.assign({}, init, { cache: "no-store" });
      return origFetch(typeof input === "string" ? freshUrl : new Request(freshUrl, input), nextInit);
    }
    return origFetch(input, init);
  };

  function triggerCalendarRefresh(reason) {
    const currentDay = getWibDateKey();
    const dayChanged = currentDay !== activeWibDay;
    activeWibDay = currentDay;

    if (typeof window.loadCalendar === "function") {
      window.loadCalendar(true);
    } else if (typeof window.fetchCalendarData === "function") {
      window.fetchCalendarData(true);
    } else if (typeof window.renderCalendar === "function") {
      window.renderCalendar();
    } else if (dayChanged) {
      const url = new URL(window.location.href);
      url.searchParams.set("day", currentDay);
      window.location.replace(url.toString());
    }

    window.dispatchEvent(
      new CustomEvent("gf:wib-midnight-check", {
        detail: { wibDate: currentDay, dayChanged, reason }
      })
    );
  }

  function scheduleNextMidnight() {
    const waitMs = msUntilNextWibMidnight();
    setTimeout(() => {
      triggerCalendarRefresh("midnight-00:00-wib");
      scheduleNextMidnight();
    }, waitMs);
  }

  window.GenZCalendarSync = {
    getWibDate: getWibDateKey,
    refreshNow: () => triggerCalendarRefresh("manual")
  };

  function boot() {
    scheduleNextMidnight();

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && getWibDateKey() !== activeWibDay) {
        triggerCalendarRefresh("tab-visible-new-day");
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
