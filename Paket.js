/* === MODUL MANDIRI PAKET.JS (DIKOSONGKAN SEMENTARA) === */
(() => {
  "use strict";

  function ensureSection(host) {
    let sec = document.getElementById("view-paket");
    if (!sec) {
      const main = host || document.querySelector("main") || document.getElementById("view-beranda")?.parentElement || document.body;
      main.insertAdjacentHTML("beforeend", '<section id="view-paket" class="hidden space-y-3"></section>');
      sec = document.getElementById("view-paket");
    } else {
      sec.innerHTML = "";
    }
    return sec;
  }

  const boot = () => {
    ensureSection();
    if (window.GenZHub) {
      window.GenZHub.register("paket", { ensureView: ensureSection });
    }
  };

  window.GenZPaketModule = { ready: true, module: "Paket.js" };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
