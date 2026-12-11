/* ==========================================================================
   GENZ FOREX — MODUL HALAMAN PROFIL & SINKRONISASI LIQUID GLASS DOCK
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

  function moveLiquidPillTo(targetBtn) {
    const dock = document.getElementById("liquidDock");
    if (!dock || !targetBtn) return;

    const pill = dock.querySelector(".liquid-glass, .dock-pill, .nav-indicator, [data-dock-pill], .glass-indicator");
    if (!pill) return;

    const dockRect = dock.getBoundingClientRect();
    const btnRect = targetBtn.getBoundingClientRect();
    if (!btnRect.width) return;

    const leftOffset = btnRect.left - dockRect.left;
    pill.style.transition = "transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), width 0.34s cubic-bezier(0.22, 1, 0.36, 1)";
    pill.style.width = btnRect.width + "px";
    pill.style.transform = "translate3d(" + leftOffset + "px, 0, 0)";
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
    const profSec = document.getElementById("view-profil");
    const navProfil = document.getElementById("nav-profil");

    // Sembunyikan section lain memakai pola kelas bawaan tanpa merusak inline display loader lain
    document.querySelectorAll("section[id^='view-']").forEach((sec) => {
      if (sec.id === "view-profil") {
        sec.classList.remove("hidden");
        sec.classList.add("active");
        sec.style.display = "block";
      } else {
        sec.classList.add("hidden");
        sec.classList.remove("active");
        sec.style.display = "none";
      }
    });

    document.querySelectorAll("#liquidDock button, #liquidDock a").forEach((btn) => {
      const isProfil = btn.id === "nav-profil";
      btn.classList.toggle("active", isProfil);
      btn.setAttribute("aria-selected", isProfil ? "true" : "false");
    });

    if (navProfil) moveLiquidPillTo(navProfil);
    if (document.body) document.body.setAttribute("data-active-tab", "profil");
    renderProfilData();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function bindProfilEvents() {
    const dock = document.getElementById("liquidDock");
    const navProfil = document.getElementById("nav-profil");

    if (navProfil && !navProfil._profilBound) {
      navProfil._profilBound = true;
      navProfil.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        activateProfilTab();
      });
    }

    // Saat tombol dock selain Profil diklik, pastikan #view-profil tertutup & section target tampil mulus
    if (dock && !dock._delegatedBound) {
      dock._delegatedBound = true;
      dock.addEventListener("click", (e) => {
        const btn = e.target.closest("button, a");
        if (!btn || btn.id === "nav-profil") return;

        const profSec = document.getElementById("view-profil");
        if (profSec) {
          profSec.classList.add("hidden");
          profSec.classList.remove("active");
          profSec.style.display = "none";
        }
        if (navProfil) {
          navProfil.classList.remove("active");
          navProfil.setAttribute("aria-selected", "false");
        }

        // Pastikan target view terbuka jika router utama belum membukanya
        const tabKey = (btn.getAttribute("data-tab") || btn.id.replace(/^nav-/, "")).trim();
        const targetId = tabKey === "beranda" ? "view-home" : "view-" + tabKey;
        const targetSec = document.getElementById(targetId);
        if (targetSec) {
          targetSec.classList.remove("hidden");
          targetSec.style.display = "";
        }

        moveLiquidPillTo(btn);
      }, true);
    }

    window.addEventListener("resize", () => {
      const activeBtn = document.querySelector("#liquidDock button.active, #liquidDock a.active");
      if (activeBtn) moveLiquidPillTo(activeBtn);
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
        document.getElementById("nav-paket")?.click();
      });
    }

    const goCsBtn = document.getElementById("gfProfGoCs");
    if (goCsBtn && !goCsBtn._bound) {
      goCsBtn._bound = true;
      goCsBtn.addEventListener("click", () => {
        document.getElementById("nav-cs")?.click();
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
