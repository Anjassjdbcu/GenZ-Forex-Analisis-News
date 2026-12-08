/* === MODUL MANDIRI MENU.JS (PROFIL TRADER, MODAL USERNAME & DEVELOPER DRAWER) === */
(() => {
  "use strict";

  function injectMenuStyles() {
    const css = "#gzfx-menu-widget, #gzfx-username-modal {\n    font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;\n    color: #ffffff;\n    box-sizing: border-box;\n  }\n  #gzfx-menu-widget *, #gzfx-username-modal * {\n    box-sizing: border-box;\n  }\n  .gzfx-stat-card {\n    width: 100%;\n    padding: 20px 22px;\n    border-radius: 22px;\n    background: rgba(18, 20, 26, 0.85);\n    backdrop-filter: blur(20px);\n    -webkit-backdrop-filter: blur(20px);\n    border: 1px solid rgba(255, 255, 255, 0.09);\n    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);\n    display: flex;\n    justify-content: space-between;\n    align-items: center;\n    transition: transform 0.2s ease, border-color 0.2s ease;\n  }\n  .gzfx-stat-card.gzfx-is-dev { cursor: pointer; }\n  .gzfx-stat-card.gzfx-is-dev:hover {\n    transform: translateY(-2px);\n    border-color: rgba(16, 185, 129, 0.5);\n  }\n  .gzfx-stat-label { font-size: 0.92rem; font-weight: 500; color: #9ca3af; margin-bottom: 6px; }\n  .gzfx-stat-value { font-size: 1.8rem; font-weight: 800; line-height: 1.1; letter-spacing: -0.02em; color: #ffffff; }\n  .gzfx-stat-caption { font-size: 1.2rem; font-weight: 700; color: #f3f4f6; margin-top: 3px; }\n  .gzfx-stat-icon {\n    width: 48px; height: 48px; border-radius: 50%;\n    background: rgba(255, 255, 255, 0.06);\n    display: flex; align-items: center; justify-content: center;\n    color: #ffffff; flex-shrink: 0;\n  }\n  #gzfx-dev-drawer {\n    display: none; width: 100%;\n    margin-top: 12px; padding: 18px; border-radius: 24px;\n    background: rgba(15, 17, 23, 0.92);\n    backdrop-filter: blur(22px); -webkit-backdrop-filter: blur(22px);\n    border: 1px solid rgba(255, 255, 255, 0.09);\n    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.5);\n  }\n  .gzfx-dev-topbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }\n  .gzfx-dev-title { font-size: 0.95rem; font-weight: 700; color: #f8fafc; }\n  .gzfx-dev-tag {\n    font-size: 0.7rem; font-weight: 600; color: #10b981;\n    background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.3);\n    padding: 4px 10px; border-radius: 999px;\n  }\n  .gzfx-dev-search {\n    width: 100%; background: rgba(255, 255, 255, 0.05);\n    border: 1px solid rgba(255, 255, 255, 0.09); border-radius: 14px;\n    padding: 11px 14px; color: #ffffff; font-size: 0.88rem;\n    margin-bottom: 14px; outline: none;\n  }\n  .gzfx-dev-search:focus { border-color: rgba(16, 185, 129, 0.5); }\n  .gzfx-trader-list { display: flex; flex-direction: column; gap: 10px; max-height: 380px; overflow-y: auto; }\n  .gzfx-trader-item {\n    background: rgba(255, 255, 255, 0.03);\n    border: 1px solid rgba(255, 255, 255, 0.08);\n    border-radius: 18px; padding: 15px 16px; cursor: pointer;\n  }\n  .gzfx-trader-main { display: flex; justify-content: space-between; align-items: center; gap: 10px; }\n  .gzfx-trader-row-top { display: flex; align-items: center; gap: 10px; }\n  .gzfx-dot {\n    width: 11px; height: 11px; border-radius: 50%;\n    background: #10b981; box-shadow: 0 0 8px rgba(16, 185, 129, 0.7); flex-shrink: 0;\n  }\n  .gzfx-dot.offline { background: #6b7280; box-shadow: none; }\n  .gzfx-trader-name { font-size: 1.05rem; font-weight: 700; color: #ffffff; }\n  .gzfx-trader-sub { margin-top: 5px; font-size: 0.8rem; color: #9ca3af; display: flex; align-items: center; gap: 6px; }\n  .gzfx-badges { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }\n  .gzfx-pill {\n    background: rgba(255, 255, 255, 0.07); border: 1px solid rgba(255, 255, 255, 0.09);\n    color: #f3f4f6; font-size: 0.72rem; font-weight: 700; padding: 6px 10px;\n    border-radius: 10px; text-transform: uppercase; letter-spacing: 0.03em;\n  }\n  .gzfx-pill.vvip { color: #34d399; border-color: rgba(52, 211, 153, 0.35); background: rgba(16, 185, 129, 0.12); }\n  .gzfx-dev-controls {\n    display: none; margin-top: 12px; padding-top: 12px;\n    border-top: 1px solid rgba(255, 255, 255, 0.08); font-size: 0.78rem;\n  }\n  .gzfx-trader-item.expanded .gzfx-dev-controls { display: block; }\n  .gzfx-secret-email { color: #38bdf8; margin-bottom: 10px; word-break: break-all; }\n  .gzfx-ctrl-btns { display: flex; gap: 8px; }\n  .gzfx-mini-btn {\n    flex: 1; padding: 8px 10px; border-radius: 10px;\n    border: 1px solid rgba(255, 255, 255, 0.12); background: rgba(255, 255, 255, 0.06);\n    color: #ffffff; font-size: 0.75rem; font-weight: 600; cursor: pointer;\n  }\n  #gzfx-username-modal {\n    display: none; position: fixed; inset: 0; z-index: 999999;\n    background: rgba(5, 7, 12, 0.88); backdrop-filter: blur(16px);\n    -webkit-backdrop-filter: blur(16px); align-items: center; justify-content: center; padding: 20px;\n  }\n  .gzfx-modal-box {\n    width: 100%; max-width: 400px; padding: 26px 22px; border-radius: 26px;\n    background: rgba(20, 24, 34, 0.96); border: 1px solid rgba(255, 255, 255, 0.14);\n    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.7); text-align: center;\n  }\n  .gzfx-modal-title { font-size: 1.25rem; font-weight: 800; margin: 0 0 8px 0; color: #ffffff; }\n  .gzfx-modal-desc { font-size: 0.85rem; color: #9ca3af; line-height: 1.45; margin: 0 0 18px 0; }\n  .gzfx-modal-input {\n    width: 100%; padding: 13px 16px; border-radius: 14px;\n    background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.16);\n    color: #ffffff; font-size: 0.95rem; outline: none; margin-bottom: 10px;\n  }\n  .gzfx-modal-input:focus { border-color: #10b981; }\n  .gzfx-modal-error { font-size: 0.78rem; color: #f87171; min-height: 18px; margin-bottom: 10px; }\n  .gzfx-modal-btn {\n    width: 100%; padding: 13px; border: none; border-radius: 14px;\n    background: linear-gradient(135deg, #10b981, #059669);\n    color: #ffffff; font-size: 0.95rem; font-weight: 700; cursor: pointer;\n  }";
    if (!css || document.getElementById("gfxc-menu-module-style")) return;
    const st = document.createElement("style");
    st.id = "gfxc-menu-module-style";
    st.textContent = css;
    document.head.appendChild(st);
  }

  function ensureMenuSection(host) {
    injectMenuStyles();
    let sec = document.getElementById("view-menu");
    if (!sec) {
      const main = host || document.querySelector("main") || document.getElementById("view-beranda")?.parentElement || document.body;
      main.insertAdjacentHTML("beforeend", "<section id=\"view-menu\" class=\"hidden space-y-3\">\n      <div class=\"wireframe-box anim-card\">\n        <h2 class=\"text-sm font-bold\">Menu &amp; Pengaturan</h2>\n        <p class=\"text-xs theme-muted mt-1\">Slot profil akun &amp; preferensi aplikasi.</p>\n      </div>\n      <div class=\"wireframe-box anim-card space-y-2.5\">\n        <div class=\"wireframe-slot h-24 flex items-center justify-center\">[ Slot Profil &amp; Status Akses ]</div>\n        <div class=\"wireframe-slot h-24 flex items-center justify-center\">[ Slot Pengaturan &amp; Bantuan ]</div>\n      </div>\n    <div id=\"gzfx-menu-widget\"></div>\n    </section>");
      sec = document.getElementById("view-menu");
    }
    if (!document.getElementById("gzfx-username-modal") && "<div id=\"gzfx-username-modal\">\n  <div class=\"gzfx-modal-box\">\n    <h3 class=\"gzfx-modal-title\">Buat Nama Trader Kamu</h3>\n    <p class=\"gzfx-modal-desc\">\n      Email kamu otomatis disembunyikan demi privasi. Pilih nama trader unik untuk masuk ke GenZ Forex (contoh: <b>Trader malang</b>).\n    </p>\n    <input type=\"text\" class=\"gzfx-modal-input\" id=\"gzfx-new-username\" placeholder=\"Masukkan nama trader...\" maxlength=\"24\" />\n    <div class=\"gzfx-modal-error\" id=\"gzfx-username-err\"></div>\n    <button type=\"button\" class=\"gzfx-modal-btn\" id=\"gzfx-save-username-btn\">Simpan & Masuk Dashboard</button>\n  </div>\n</div>") {
      document.body.insertAdjacentHTML("beforeend", "<div id=\"gzfx-username-modal\">\n  <div class=\"gzfx-modal-box\">\n    <h3 class=\"gzfx-modal-title\">Buat Nama Trader Kamu</h3>\n    <p class=\"gzfx-modal-desc\">\n      Email kamu otomatis disembunyikan demi privasi. Pilih nama trader unik untuk masuk ke GenZ Forex (contoh: <b>Trader malang</b>).\n    </p>\n    <input type=\"text\" class=\"gzfx-modal-input\" id=\"gzfx-new-username\" placeholder=\"Masukkan nama trader...\" maxlength=\"24\" />\n    <div class=\"gzfx-modal-error\" id=\"gzfx-username-err\"></div>\n    <button type=\"button\" class=\"gzfx-modal-btn\" id=\"gzfx-save-username-btn\">Simpan & Masuk Dashboard</button>\n  </div>\n</div>");
    }
    return sec;
  }

  ensureMenuSection();

  (() => {
  const DEV_EMAIL = "anjassghhbv@gmail.com";
  let isDev = false;
  let allTraders = [];
  let activeUser = null;

  // Bersihkan cache Service Worker lama agar perubahan tampil seketika
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistrations().then(regs => {
      regs.forEach(r => r.unregister());
    }).catch(() => {});
  }
  if ("caches" in window) {
    caches.keys().then(keys => keys.forEach(k => caches.delete(k))).catch(() => {});
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function mountMenuWidget() {
    const slot = document.getElementById("gzfx-menu-widget");
    if (!slot || slot.dataset.mounted === "1") return;
    slot.dataset.mounted = "1";
    slot.innerHTML = `
      <div class="gzfx-stat-card" id="gzfx-stat-trigger">
        <div>
          <div class="gzfx-stat-label">Statistik</div>
          <div class="gzfx-stat-value" id="gzfx-counter-total">0</div>
          <div class="gzfx-stat-caption">User / Trader</div>
        </div>
        <div class="gzfx-stat-icon">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
            <rect x="4" y="12" width="4" height="8" rx="1.5"></rect>
            <rect x="10" y="6" width="4" height="14" rx="1.5"></rect>
            <rect x="16" y="10" width="4" height="10" rx="1.5"></rect>
          </svg>
        </div>
      </div>

      <div id="gzfx-dev-drawer">
        <div class="gzfx-dev-topbar">
          <span class="gzfx-dev-title">Daftar Trader GenZ Forex</span>
          <span class="gzfx-dev-tag">● Server Privat Dev</span>
        </div>
        <input type="text" class="gzfx-dev-search" id="gzfx-search-box" placeholder="Cari username trader..." />
        <div class="gzfx-trader-list" id="gzfx-trader-list"></div>
      </div>
    `;

    document.getElementById("gzfx-stat-trigger")?.addEventListener("click", () => {
      if (!isDev) return;
      const drawer = document.getElementById("gzfx-dev-drawer");
      if (drawer) drawer.style.display = drawer.style.display === "block" ? "none" : "block";
    });

    document.getElementById("gzfx-search-box")?.addEventListener("input", renderDevList);
  }

  function forceDeveloperBadge(username) {
    const apply = () => {
      const beranda = document.getElementById("view-beranda");
      const topCard = beranda?.querySelector(".wireframe-box");
      if (topCard && topCard.innerHTML.includes("Free")) {
        topCard.innerHTML = topCard.innerHTML.replace(
          /\(Free[^)]*\)/i,
          `<span style="color:#34d399;font-weight:700;">(DEVELOPER • VVIP UNLIMITED)</span>`
        );
      }
    };
    apply();
    setTimeout(apply, 300);
    setTimeout(apply, 1000);
  }

  async function syncWithGenzDB() {
    mountMenuWidget();
    if (!window.GenzDB || !window.GenzDB.sb) return;
    const sb = window.GenzDB.sb;

    const { data: sessionData } = await sb.auth.getSession();
    if (sessionData?.session?.user) {
      await processUser(sb, sessionData.session.user);
    }

    sb.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        await processUser(sb, session.user);
      }
    });
  }

  async function processUser(sb, user) {
    activeUser = user;
    const email = (user.email || "").toLowerCase();
    isDev = email === DEV_EMAIL;

    // 1. Jika Developer (anjassghhbv@gmail.com): paksa role='dev' & active_plan='DEVELOPER • VVIP UNLIMITED'
    if (isDev) {
      const devUpdates = {
        role: "dev",
        active_plan: "DEVELOPER • VVIP UNLIMITED",
        is_active: true,
        username_set: true
      };
      const { data: updatedDev } = await sb
        .from("users_profile")
        .update(devUpdates)
        .eq("id", user.id)
        .select()
        .maybeSingle();

      const cached = JSON.parse(localStorage.getItem("genz_profile_cache") || "{}");
      const mergedDev = { ...cached, ...devUpdates, ...(updatedDev || {}), email: user.email };
      localStorage.setItem("genz_profile_cache", JSON.stringify(mergedDev));
      forceDeveloperBadge(mergedDev.username || "Anjas Welll");
    } else {
      // 2. Jika User Biasa: wajibkan buat Username Trader unik jika belum pernah menyetelnya
      const { data: prof } = await sb
        .from("users_profile")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      const alreadySet = (prof && prof.username_set === true) || localStorage.getItem("gzfx_uname_set_" + user.id) === "1";
      if (!alreadySet) {
        document.getElementById("gzfx-username-modal").style.display = "flex";
      }
    }

    // 3. Muat angka total Statistik Publik
    const { data: counters } = await sb.rpc("get_app_counters");
    const countEl = document.getElementById("gzfx-counter-total");
    if (countEl && counters && typeof counters.total_users !== "undefined") {
      countEl.innerText = Number(counters.total_users).toLocaleString("id-ID");
    }

    // 4. Buka akses daftar trader khusus Developer di dalam tab Menu
    const statCard = document.getElementById("gzfx-stat-trigger");
    const devDrawer = document.getElementById("gzfx-dev-drawer");

    if (isDev) {
      statCard?.classList.add("gzfx-is-dev");
      await refreshDevList(sb);
    } else if (devDrawer) {
      devDrawer.remove();
    }
  }

  async function refreshDevList(sb) {
    const client = sb || window.GenzDB?.sb;
    if (!client) return;
    const { data: list } = await client
      .from("users_profile")
      .select("*")
      .order("trial_expires_at", { ascending: false });

    allTraders = list || [];
    const countEl = document.getElementById("gzfx-counter-total");
    if (countEl && allTraders.length > 0) {
      countEl.innerText = allTraders.length.toLocaleString("id-ID");
    }
    renderDevList();
  }

  function renderDevList() {
    const keyword = (document.getElementById("gzfx-search-box")?.value || "").toLowerCase();
    const container = document.getElementById("gzfx-trader-list");
    if (!container) return;

    const filtered = allTraders.filter(t =>
      (t.username || "").toLowerCase().includes(keyword) ||
      (t.email || "").toLowerCase().includes(keyword)
    );

    container.innerHTML = filtered.map(t => {
      const nama = escapeHtml(t.username || "Trader Baru");
      const handle = escapeHtml((t.username || "trader").toLowerCase().replace(/\s+/g, ""));
      const isVip = t.role === "dev" || t.role === "vip";
      const tierLabel = t.role === "dev" ? "DEV VVIP" : (t.role === "vip" ? "VVIP" : "FREE");
      const aktif = t.is_active !== false;
      const emailAsli = escapeHtml(t.email || "-");

      return `
        <div class="gzfx-trader-item" onclick="this.classList.toggle('expanded')">
          <div class="gzfx-trader-main">
            <div>
              <div class="gzfx-trader-row-top">
                <span class="gzfx-dot ${aktif ? '' : 'offline'}"></span>
                <span class="gzfx-trader-name">${nama}</span>
              </div>
              <div class="gzfx-trader-sub">
                <span>👤 @${handle}</span>
                <span>•</span>
                <span>GenZ Forex</span>
              </div>
            </div>
            <div class="gzfx-badges">
              <span class="gzfx-pill ${isVip ? 'vvip' : ''}">${tierLabel}</span>
              <span class="gzfx-pill">${aktif ? 'AKTIF' : 'OFF'}</span>
            </div>
          </div>
          <div class="gzfx-dev-controls" onclick="event.stopPropagation()">
            <div class="gzfx-secret-email">🔒 Email Privat: ${emailAsli}</div>
            <div class="gzfx-ctrl-btns">
              <button class="gzfx-mini-btn" onclick="window._gzfxToggleRole('${t.id}', '${t.role || 'trial'}')">
                Ubah Paket (${t.role === 'vip' ? 'Jadi FREE' : 'Jadi VVIP'})
              </button>
              <button class="gzfx-mini-btn" onclick="window._gzfxToggleStatus('${t.id}', ${aktif})">
                ${aktif ? 'Nonaktifkan' : 'Aktifkan'}
              </button>
            </div>
          </div>
        </div>
      `;
    }).join("") || `<div style="text-align:center;color:#6b7280;padding:16px;">Belum ada trader terdaftar.</div>`;
  }

  window._gzfxToggleRole = async (id, currentRole) => {
    if (!isDev || !window.GenzDB?.sb) return;
    const nextRole = currentRole === "vip" ? "trial" : "vip";
    const nextPlan = nextRole === "vip" ? "VVIP Aktif" : "Free Trial 7 Hari";
    await window.GenzDB.sb
      .from("users_profile")
      .update({ role: nextRole, active_plan: nextPlan })
      .eq("id", id);
    await refreshDevList();
  };

  window._gzfxToggleStatus = async (id, currentActive) => {
    if (!isDev || !window.GenzDB?.sb) return;
    await window.GenzDB.sb
      .from("users_profile")
      .update({ is_active: !currentActive })
      .eq("id", id);
    await refreshDevList();
  };

  document.getElementById("gzfx-save-username-btn")?.addEventListener("click", async () => {
    const sb = window.GenzDB?.sb;
    const input = document.getElementById("gzfx-new-username");
    const errBox = document.getElementById("gzfx-username-err");
    const namaBaru = (input.value || "").trim().replace(/[^a-zA-Z0-9_ ]/g, "");

    if (namaBaru.length < 3) {
      errBox.innerText = "Nama trader minimal 3 karakter.";
      return;
    }

    errBox.innerText = "Menyimpan...";
    if (sb && activeUser) {
      const { error } = await sb
        .from("users_profile")
        .update({ username: namaBaru, username_set: true })
        .eq("id", activeUser.id);

      if (error) {
        errBox.innerText = ((typeof err !== "undefined" && err && (err.code === "23505" || /duplicate|unique/i.test(err.message || ""))) || (typeof error !== "undefined" && error && (error.code === "23505" || /duplicate|unique/i.test(error.message || ""))) ? "Nama trader sudah dipakai, coba nama lain." : ("Gagal menyimpan: " + ((typeof error !== "undefined" && error?.message) || (typeof err !== "undefined" && err?.message) || "Periksa koneksi/RLS Supabase")));
        return;
      }

      const cached = JSON.parse(localStorage.getItem("genz_profile_cache") || "{}");
      cached.username = namaBaru;
      localStorage.setItem("genz_profile_cache", JSON.stringify(cached));
      localStorage.setItem("gzfx_uname_set_" + activeUser.id, "1");

      const berandaStrong = document.querySelector("#view-beranda .wireframe-box strong");
      if (berandaStrong) berandaStrong.textContent = namaBaru;
    }

    document.getElementById("gzfx-username-modal").style.display = "none";
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(syncWithGenzDB, 150));
  } else {
    setTimeout(syncWithGenzDB, 150);
  }
})();

  if (window.GenZHub) {
    window.GenZHub.register("menu", {
      ensureView: (host) => {
        const s = ensureMenuSection(host);
        if (typeof mountMenuWidget === "function") mountMenuWidget();
        return s;
      }
    });
  }
  window.GenZMenuModule = { ready: true, module: "menu.js" };
})();
