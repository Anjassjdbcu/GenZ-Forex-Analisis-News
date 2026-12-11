/* ==========================================================================
   GENZ FOREX — MODUL HALAMAN PROFIL (PENGGANTI MENU)
   ========================================================================== */
(function () {
  "use strict";

  function readCachedProfile() {
    try {
      return JSON.parse(localStorage.getItem("genz_profile_cache") || "{}");
    } catch (_) {
      return {};
    }
  }

  function showProfilToast(msg) {
    let el = document.getElementById("gfProfilToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "gfProfilToast";
      Object.assign(el.style, {
        position: "fixed",
        left: "50%",
        bottom: "96px",
        transform: "translateX(-50%)",
        background: "rgba(10, 18, 30, 0.96)",
        color: "#2dd4bf",
        border: "1px solid rgba(45, 212, 191, 0.48)",
        padding: "8px 15px",
        borderRadius: "999px",
        fontSize: "12px",
        fontWeight: "700",
        maxWidth: "88vw",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
        boxShadow: "0 10px 24px rgba(0,0,0,0.55)",
        zIndex: "9999",
        pointerEvents: "none",
        transition: "opacity 0.2s ease"
      });
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = "1";
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.opacity = "0"; }, 2300);
  }

  function renderProfilData() {
    const cached = readCachedProfile();
    const rawName = String(cached.username || "").trim();
    const email = String(cached.email || "").trim();
    const userId = String(cached.id || "").trim();
    const rawPlan = String(cached.paket || cached.package || cached.plan || cached.tier || "").trim();

    const isDev = email.toLowerCase() === "anjassghhbv@gmail.com" || /^developer$/i.test(rawName);
    const displayName = rawName || (isDev ? "Developer" : "Trader GenZ");
    const shortId = userId ? "GZ-" + userId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 5).toUpperCase() : "GZ-48CD6";

    let tierBadge = "FREE ACCESS";
    let statusPaket = "Free Tier";
    if (isDev) {
      tierBadge = "DEVELOPER VIP";
      statusPaket = "VIP Unlimited";
    } else if (/vip|ultimate|elite/i.test(rawPlan) || cached.is_vip) {
      tierBadge = "VIP ACCESS";
      statusPaket = "VIP Aktif";
    } else if (/pro|premium/i.test(rawPlan) || cached.is_pro) {
      tierBadge = "PRO ACCESS";
      statusPaket = "Pro Aktif";
    } else if (/basic|starter/i.test(rawPlan)) {
      tierBadge = "BASIC ACCESS";
      statusPaket = "Basic Aktif";
    }

    const avatarEl = document.getElementById("gfProfAvatar");
    const nameEl = document.getElementById("gfProfName");
    const tierEl = document.getElementById("gfProfTier");
    const emailEl = document.getElementById("gfProfEmail");
    const uidEl = document.getElementById("gfProfUid");
    const planEl = document.getElementById("gfProfPlanStat");
    const feedEl = document.getElementById("gfProfFeedStat");
    const inputEl = document.getElementById("gfProfUsernameInput");

    if (avatarEl) avatarEl.textContent = displayName.slice(0, 2).toUpperCase();
    if (nameEl) nameEl.textContent = displayName;
    if (tierEl) tierEl.textContent = tierBadge;
    if (emailEl) emailEl.textContent = email || "Belum terhubung email Supabase";
    if (uidEl) uidEl.textContent = "ID Terminal: " + shortId;
    if (planEl) planEl.textContent = statusPaket;
    if (feedEl) feedEl.textContent = "Siap Sinkron";
    if (inputEl && !inputEl.matches(":focus") && rawName) {
      inputEl.value = rawName;
    }
  }

  function activateProfilTab() {
    document.querySelectorAll("section[id^='view-']").forEach((sec) => {
      if (sec.id === "view-profil") {
        sec.classList.remove("hidden");
        sec.style.display = "block";
      } else {
        sec.classList.add("hidden");
        sec.style.display = "";
      }
    });

    document.querySelectorAll("#liquidDock button, #liquidDock a, [id^='nav-']").forEach((btn) => {
      const isProfil = btn.id === "nav-profil" || btn.getAttribute("data-tab") === "profil";
      btn.classList.toggle("active", isProfil);
      btn.setAttribute("aria-selected", isProfil ? "true" : "false");
    });

    if (document.body) document.body.setAttribute("data-active-tab", "profil");
    renderProfilData();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function bindProfilEvents() {
    const navProfil = document.getElementById("nav-profil");
    if (navProfil && !navProfil._profilBound) {
      navProfil._profilBound = true;
      navProfil.addEventListener("click", (e) => {
        e.preventDefault();
        activateProfilTab();
      });
    }

    // Pastikan tombol dock lain menyembunyikan #view-profil saat diklik
    document.querySelectorAll("#liquidDock button, #liquidDock a, [id^='nav-']").forEach((btn) => {
      if (btn.id === "nav-profil" || btn._hideProfilBound) return;
      btn._hideProfilBound = true;
      btn.addEventListener("click", () => {
        const profSec = document.getElementById("view-profil");
        if (profSec) {
          profSec.classList.add("hidden");
          profSec.style.display = "";
        }
        if (navProfil) {
          navProfil.classList.remove("active");
          navProfil.setAttribute("aria-selected", "false");
        }
      });
    });

    const saveBtn = document.getElementById("gfProfSaveBtn");
    if (saveBtn && !saveBtn._bound) {
      saveBtn._bound = true;
      saveBtn.addEventListener("click", async () => {
        const inputEl = document.getElementById("gfProfUsernameInput");
        const nextName = String(inputEl ? inputEl.value : "").trim();
        if (nextName.length < 3) {
          showProfilToast("Username minimal 3 karakter");
          return;
        }

        const cached = readCachedProfile();
        cached.username = nextName;
        try {
          localStorage.setItem("genz_profile_cache", JSON.stringify(cached));
        } catch (_) {}

        try {
          const sb = window.supabaseClient || window._supabase;
          if (sb && cached.id) {
            await sb.from("profiles").update({ username: nextName }).eq("id", cached.id);
          }
        } catch (_) {}

        renderProfilData();
        showProfilToast("Username profil diperbarui: " + nextName);
      });
    }

    const goPaketBtn = document.getElementById("gfProfGoPaket");
    if (goPaketBtn && !goPaketBtn._bound) {
      goPaketBtn._bound = true;
      goPaketBtn.addEventListener("click", () => {
        const navPaket = document.getElementById("nav-paket") || document.querySelector("[data-tab='paket']");
        if (navPaket) navPaket.click();
      });
    }

    const goCsBtn = document.getElementById("gfProfGoCs");
    if (goCsBtn && !goCsBtn._bound) {
      goCsBtn._bound = true;
      goCsBtn.addEventListener("click", () => {
        const navCs = document.getElementById("nav-cs") || document.querySelector("[data-tab='cs']");
        if (navCs) navCs.click();
      });
    }

    const logoutBtn = document.getElementById("gfProfLogoutBtn");
    if (logoutBtn && !logoutBtn._bound) {
      logoutBtn._bound = true;
      logoutBtn.addEventListener("click", async () => {
        try {
          const sb = window.supabaseClient || window._supabase;
          if (sb && sb.auth && typeof sb.auth.signOut === "function") {
            await sb.auth.signOut();
          }
          localStorage.removeItem("genz_profile_cache");
        } catch (_) {}
        showProfilToast("Sesi akun ditutup, memuat ulang...");
        setTimeout(() => window.location.reload(), 700);
      });
    }

    renderProfilData();
  }

  window.GenZProfil = {
    open: activateProfilTab,
    refresh: renderProfilData
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindProfilEvents);
  } else {
    bindProfilEvents();
  }
  [400, 1400, 2800].forEach((ms) => setTimeout(bindProfilEvents, ms));
})();
