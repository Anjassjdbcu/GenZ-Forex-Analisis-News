/* === MODUL MANDIRI CS.JS (DIKOSONGKAN SEMENTARA) === */
(() => {
  "use strict";

  function ensureSection(host) {
    let sec = document.getElementById("view-cs");
    if (!sec) {
      const main = host || document.querySelector("main") || document.getElementById("view-beranda")?.parentElement || document.body;
      main.insertAdjacentHTML("beforeend", '<section id="view-cs" class="hidden space-y-3"></section>');
      sec = document.getElementById("view-cs");
    } else {
      sec.innerHTML = "";
    }
    return sec;
  }

  const boot = () => {
    ensureSection();
    if (window.GenZHub) {
      window.GenZHub.register("cs", { ensureView: ensureSection });
    }
  };

  window.GenZCsModule = { ready: true, module: "Cs.js" };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
