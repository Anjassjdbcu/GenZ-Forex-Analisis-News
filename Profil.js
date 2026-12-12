/* GenZ Forex — Profil View (Empty State) */
(function () {
  "use strict";

  function clearProfilSection() {
    let sec = document.getElementById("view-profil");
    if (!sec) {
      const main = document.querySelector("main") || document.body;
      sec = document.createElement("section");
      sec.id = "view-profil";
      sec.className = "hidden";
      main.appendChild(sec);
    }
    if (sec.innerHTML !== "") {
      sec.innerHTML = "";
    }
    return sec;
  }

  function bootEmptyProfil() {
    const sec = clearProfilSection();
    if (window.GenZHub && typeof window.GenZHub.register === "function") {
      window.GenZHub.register("profil", {
        ensureView: clearProfilSection,
        refresh: clearProfilSection
      });
    }
    if (typeof MutationObserver !== "undefined" && sec) {
      const obs = new MutationObserver(() => {
        if (sec.innerHTML !== "") sec.innerHTML = "";
      });
      obs.observe(sec, { childList: true, subtree: true });
    }
  }

  window.GenZProfil = {
    ready: true,
    version: "empty-v1",
    ensureView: clearProfilSection,
    refresh: clearProfilSection
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootEmptyProfil, { once: true });
  } else {
    bootEmptyProfil();
  }
})();
