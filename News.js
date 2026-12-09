/* === GENZ FOREX - HOST BRIDGE UNTUK NEWS-CAROUSEL ORI (735aaa5) === */
(() => {
  "use strict";
  const CAROUSEL_ID = "gfxc-news-swiper-root";

  function ensureNewsHost() {
    const viewNews = document.getElementById("view-news");
    if (!viewNews) return;
    let host = viewNews.querySelector("[data-gfxc-news-host=\"1\"]");
    if (!host) {
      host = document.createElement("div");
      host.setAttribute("data-gfxc-news-host", "1");
      host.className = "space-y-3";
      viewNews.appendChild(host);
    }
    if (!document.getElementById(CAROUSEL_ID)) {
      const root = document.createElement("div");
      root.id = CAROUSEL_ID;
      root.className = "space-y-3";
      host.appendChild(root);
    }
  }

  function triggerCarouselRender() {
    ensureNewsHost();
    if (typeof window.renderCarouselContent === "function") {
      try { window.renderCarouselContent(); } catch (_) {}
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ensureNewsHost, { once: true });
  } else {
    ensureNewsHost();
  }

  window.addEventListener("load", triggerCarouselRender, { once: true });
  document.addEventListener("click", (ev) => {
    const navNews = ev.target && ev.target.closest ? ev.target.closest("#nav-news, [data-target=\"view-news\"], [data-view=\"news\"]") : null;
    if (navNews) setTimeout(triggerCarouselRender, 60);
  });
})();
