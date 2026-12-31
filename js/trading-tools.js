/* === GENZ FOREX: HOME DESK LOADER (SINYAL CEPAT & KALKULATOR LOT) === */
(() => {
  "use strict";

  function findHosts() {
    let signalHost = document.querySelector("[data-gfxc-quick-signals]");
    let calcHost = document.querySelector("[data-gfxc-lot-calc]");

    if (!signalHost || !calcHost) {
      document.querySelectorAll("div, section, article").forEach((el) => {
        if (el.id === "liquidDock" || el.closest("#liquidDock")) return;
        const txt = (el.textContent || "").trim();
        if (!signalHost && txt.length < 180 && /SINYAL CEPAT|Menunggu konfirmasi setup/i.test(txt)) {
          signalHost = el.closest(".gfxc-card, .ui-card, .anim-card") || el;
        }
        if (!calcHost && txt.length < 180 && /KALKULATOR LOT|Hitung ukuran lot/i.test(txt)) {
          calcHost = el.closest(".gfxc-card, .ui-card, .anim-card") || el;
        }
      });
    }
    return { signalHost, calcHost };
  }

  function mountHomeDesk() {
    const { signalHost, calcHost } = findHosts();
    if (!signalHost && !calcHost) return;
    if (signalHost) {
      signalHost.classList.remove("wireframe-box", "ui-card", "space-y-2.5");
      signalHost.setAttribute("data-gfxc-quick-signals", "");
    }
    if (calcHost) {
      calcHost.classList.remove("wireframe-box", "ui-card", "space-y-2.5");
      calcHost.setAttribute("data-gfxc-lot-calc", "");
    }
    if (typeof window.gfxcMountHomeDesk === "function") {
      window.gfxcMountHomeDesk({ signalsEl: signalHost, calcEl: calcHost });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountHomeDesk);
  } else {
    mountHomeDesk();
  }
})();
