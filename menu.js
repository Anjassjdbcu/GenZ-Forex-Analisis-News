/* === MODUL MANDIRI MENU.JS (PROFIL TRADER, MODAL USERNAME & DEVELOPER DRAWER) === */
(() => {
  "use strict";

  function injectMenuStyles() {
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

    if (isDev) {
    statCard?.classList.add("gzfx-is-dev");
  } else {
    if (statCard) statCard.style.display = "none";
    if (devDrawer) {
      devDrawer.style.display = "block";
      const devBadge = devDrawer.querySelector(".gzfx-dev-badge, [class*='badge']");
      if (devBadge) devBadge.style.display = "none";
      const searchInput = document.getElementById("gzfx-search-box");
      if (searchInput) searchInput.style.display = "none";
      const drawerTitle = devDrawer.querySelector("h3, h4, .gzfx-drawer-title");
      if (drawerTitle) drawerTitle.textContent = "Member Terdaftar";
    }
  }
  await refreshDevList(sb);
  }

  async function refreshDevList(sb) {
  const client = sb || window.GenzDB?.sb;
  if (!client) return;
  const { data: list } = await client
    .from("users_profile")
    .select("*");

  // Owner tidak pernah ditampilkan di Statistik maupun daftar member
  allTraders = (list || []).filter((t) => {
    const email = (t.email || "").toLowerCase().trim();
    const role = (t.role || "").toLowerCase().trim();
    if (email && email === DEV_EMAIL.toLowerCase()) return false;
    if (["dev", "owner", "admin"].includes(role)) return false;
    if (isDev && activeUser && t.id === activeUser.id) return false;
    return true;
  });

  const countEl = document.getElementById("gzfx-counter-total");
  if (countEl) {
    countEl.innerText = isDev ? allTraders.length.toLocaleString("id-ID") : "";
  }
  renderDevList();
}

function renderDevList() {
  const keyword = isDev
    ? (document.getElementById("gzfx-search-box")?.value || "").toLowerCase()
    : "";
  const container = document.getElementById("gzfx-trader-list");
  if (!container) return;

  const filtered = allTraders.filter((t) =>
    (t.username || "").toLowerCase().includes(keyword) ||
    (isDev && (t.email || "").toLowerCase().includes(keyword))
  );

  if (!filtered.length) {
    container.innerHTML = '<div style="padding:12px;text-align:center;font-size:12px;opacity:0.7;">Belum ada member terdaftar.</div>';
    return;
  }

  // Member biasa: HANYA tampilkan bulatan hijau + username untuk menjaga privasi & keamanan
  if (!isDev) {
    container.innerHTML = filtered
      .map((t) => {
        const nama = escapeHtml(t.username || "Trader");
        return `
          <div class="gzfx-trader-item" style="cursor:default;padding:10px 14px;">
            <div class="gzfx-trader-main">
              <div class="gzfx-trader-row-top" style="display:flex;align-items:center;gap:10px;">
                <span class="gzfx-dot" style="background:#10b981;box-shadow:0 0 8px rgba(16,185,129,0.65);flex-shrink:0;"></span>
                <span style="font-weight:600;font-size:13px;">${nama}</span>
              </div>
            </div>
          </div>
        `;
      })
      .join("");
    return;
  }

  // Owner: tampilkan statistik & daftar member lengkap
  container.innerHTML = filtered
    .map((t) => {
      const nama = escapeHtml(t.username || "Trader Baru");
      const handle = escapeHtml((t.username || "trader").toLowerCase().replace(/\s+/g, ""));
      const isVip = t.role === "dev" || t.role === "vip";
      const aktif = t.is_active !== false;
      const emailAsli = escapeHtml(t.email || "-");

      return `
        <div class="gzfx-trader-item" onclick="this.classList.toggle('expanded')">
          <div class="gzfx-trader-main">
            <div>
              <div class="gzfx-trader-row-top">
                <span class="gzfx-dot ${aktif ? '' : 'offline'}"></span>
                <strong>${nama}</strong>
              </div>
              <div class="gzfx-trader-sub">@${handle} • GenZ Forex</div>
            </div>
            <div class="gzfx-trader-badges">
              <span class="gzfx-pill ${isVip ? 'vip' : ''}">${tierLabel}</span>
              <span class="gzfx-pill">${aktif ? 'AKTIF' : 'NONAKTIF'}</span>
            </div>
          </div>
          <div class="gzfx-trader-detail" onclick="event.stopPropagation()">
            <div>Email: <b>${emailAsli}</b></div>
            <div class="gzfx-detail-actions">
              <button class="gzfx-mini-btn" onclick="window._gzfxToggleRole('${t.id}', '${t.role || 'trial'}')">Ubah Paket</button>
              <button class="gzfx-mini-btn" onclick="window._gzfxToggleStatus('${t.id}', ${aktif})">${aktif ? 'Nonaktifkan' : 'Aktifkan'}</button>
            </div>
          </div>
        </div>
      `;
    })
    .join("");
}

window._gzfxToggleRole = async (id, currentRole) => {
    if (!isDev || !window.GenzDB?.sb) return;
    const nextRole = currentRole === "vip" ? "trial" : "vip";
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
        if (window.GenzProDesign && typeof window.GenzProDesign.renderProMenu === "function") window.GenzProDesign.renderProMenu();
        return s;
      }
    });
  }
  window.GenZMenuModule = { ready: true, module: "menu.js" };
})();
