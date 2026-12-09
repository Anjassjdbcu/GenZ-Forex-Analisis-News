/* === GENZ FOREX - PENANDA HOST #view-news UNTUK NEWS-CAROUSEL ORI (735aaa5) === */
(() => {
  "use strict";

  function bindNewsHost() {
    const viewNews = document.getElementById("view-news");
    if (!viewNews) return;
    if (viewNews.getAttribute("data-gfxc-news-host") !== "1") {
      viewNews.setAttribute("data-gfxc-news-host", "1");
    }
    if (!document.getElementById("gfxc-news-swiper-root")) {
      viewNews.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindNewsHost, { once: true });
  } else {
    bindNewsHost();
  }
  window.addEventListener("load", bindNewsHost, { once: true });
})();
