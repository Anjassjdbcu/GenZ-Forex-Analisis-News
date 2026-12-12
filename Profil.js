/* GenZ Forex Analisis & News — Profil Fokus Layar Penuh & Terkunci ala WhatsApp */
(function () {
  "use strict";

  const PROFILE_STORAGE_KEY = "gfxc_user_profile_v1";
  let isProfilTabActive = false;
  let currentSubPage = "hub"; // "hub" | "detail" | "photo"

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadLocalProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function saveLocalProfile(patch) {
    try {
      const next = Object.assign({}, loadLocalProfile(), patch);
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
      return next;
    } catch (_) {
      return patch;
    }
  }

  function isProtectedChrome(el) {
    if (!el || el.nodeType !== 1) return true;
    const id = (el.id || "").toLowerCase();
    const tag = el.tagName;
    if (
      id === "view-profil" ||
      id === "liquiddock" ||
      id === "gfxc-profil-modal" ||
      id === "gfxc-profil-toast"
    ) {
      return true;
    }
    if (tag === "HEADER" || tag === "NAV" || tag === "SCRIPT" || tag === "STYLE") {
      return true;
    }
    if (el.closest("#liquidDock") || el.querySelector("#liquidDock")) {
      return true;
    }
    return false;
  }

  function syncFullscreenFlags() {
    const isFullscreenSubpage =
      isProfilTabActive && (currentSubPage === "detail" || currentSubPage === "photo");
    document.documentElement.classList.toggle("gfxc-profil-active", isProfilTabActive);
    document.body.classList.toggle("gfxc-profil-active", isProfilTabActive);
    document.body.classList.toggle("gfxc-profil-fullbleed", isProfilTabActive);
    document.documentElement.classList.toggle("gfxc-wa-fullscreen", isFullscreenSubpage);
    document.body.classList.toggle("gfxc-wa-fullscreen", isFullscreenSubpage);
  }

  function navigateSubPage(nextPage, pushHistory) {
    currentSubPage = nextPage;
    if (pushHistory && (nextPage === "detail" || nextPage === "photo")) {
      try {
        window.history.pushState({ gfxcProfilSub: nextPage }, "");
      } catch (_) {}
    }
    renderProfilView(true);
  }

  function setProfilActive(active) {
    const sec = document.getElementById("view-profil");
    if (!sec) return;

    isProfilTabActive = Boolean(active);
    if (!isProfilTabActive) {
      currentSubPage = "hub";
    }
    syncFullscreenFlags();

    const parent = sec.parentElement;
    if (parent && parent !== document.body && parent !== document.documentElement) {
      parent.classList.toggle("gfxc-profil-parent-flush", isProfilTabActive);
    }

    if (isProfilTabActive) {
      sec.hidden = false;
      sec.classList.remove("hidden");
      sec.classList.add("is-profil-active");
      sec.style.setProperty("display", "block", "important");

      // Sembunyikan semua panel/view lain agar fokus hitam penuh tanpa bocor layar belakang
      [parent, document.querySelector("main"), document.body].forEach((container) => {
        if (!container) return;
        Array.from(container.children).forEach((child) => {
          if (child === sec || child.contains(sec) || isProtectedChrome(child)) return;
          if (!child.hasAttribute("data-gfxc-hidden-by-profil")) {
            child.setAttribute("data-gfxc-prev-display", child.style.display || "");
            child.setAttribute("data-gfxc-hidden-by-profil", "1");
          }
          child.style.setProperty("display", "none", "important");
        });
      });

      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      if (parent) parent.scrollTop = 0;
    } else {
      sec.hidden = true;
      sec.classList.add("hidden");
      sec.classList.remove("is-profil-active");
      sec.style.setProperty("display", "none", "important");

      document.querySelectorAll("[data-gfxc-hidden-by-profil]").forEach((child) => {
        const prev = child.getAttribute("data-gfxc-prev-display");
        child.removeAttribute("data-gfxc-hidden-by-profil");
        child.removeAttribute("data-gfxc-prev-display");
        if (prev) {
          child.style.display = prev;
        } else {
          child.style.removeProperty("display");
        }
      });
    }
  }

  function detectDockTabName(target) {
    if (!target) return "";
    const item = target.closest(
      '#liquidDock [data-tab], #liquidDock [data-view], #liquidDock [data-target], #liquidDock button, #liquidDock a, nav [data-tab], nav [data-view]'
    );
    if (!item) return "";
    const raw =
      item.getAttribute("data-tab") ||
      item.getAttribute("data-view") ||
      item.getAttribute("data-target") ||
      item.id ||
      item.textContent ||
      "";
    return String(raw).trim().toLowerCase();
  }

  function syncWithDockState() {
    const dock = document.getElementById("liquidDock") || document.querySelector("nav");
    if (!dock) return;
    const activeItem = dock.querySelector(
      '.active, [aria-selected="true"], [aria-current="page"], .is-active'
    );
    if (!activeItem) return;
    const label = detectDockTabName(activeItem);
    if (!label) return;
    const shouldBeProfil = label.includes("profil");
    if (shouldBeProfil !== isProfilTabActive) {
      setProfilActive(shouldBeProfil);
    }
  }

  async function resolveUserData() {
    const saved = loadLocalProfile();
    let email = saved.email || "";
    let fullName = saved.name || "";
    let username = saved.username || "";
    let bio = saved.bio || "Analisis pasar & pengembangan sistem";
    let subtitle = saved.subtitle || "Developer GFX • Tangerang ID";
    let joined = saved.joined || "Des 2026";
    let accountId = saved.accountId || "GZ-48CD6";
    let avatarUrl = saved.avatarUrl || "";
    let coverUrl = saved.coverUrl || "";
    let twoFactor = saved.twoFactor !== false;
    let notifications = saved.notifications !== false;
    let privateAccount = Boolean(saved.privateAccount);

    try {
      const sb = (window.GenzDB && window.GenzDB.sb) || window.supabaseClient || null;
      if (sb && sb.auth && typeof sb.auth.getUser === "function") {
        const { data } = await sb.auth.getUser();
        const u = data && data.user;
        if (u) {
          email = u.email || email;
          const meta = u.user_metadata || {};
          fullName = fullName || meta.full_name || meta.name || (email ? email.split("@")[0] : "Pengguna GenZ");
          username = username || meta.username || ("@" + (email ? email.split("@")[0].replace(/[^a-zA-Z0-9._]/g, "").toLowerCase() : "trader"));
          if (u.id) accountId = "GZ-" + String(u.id).replace(/-/g, "").slice(0, 5).toUpperCase();
          if (u.created_at) {
            const d = new Date(u.created_at);
            if (!isNaN(d.getTime())) {
              joined = d.toLocaleDateString("id-ID", { month: "short", year: "numeric" });
            }
          }
          if (meta.avatar_url && !avatarUrl) avatarUrl = meta.avatar_url;
        }
      }
    } catch (_) {}

    if (!fullName) fullName = "Developer";
    if (!username) username = "@Developer";
    if (!username.startsWith("@")) username = "@" + username;
    if (!email) email = "akun@zainstore.my.id";

    return {
      name: fullName,
      username,
      email,
      bio,
      subtitle,
      joined,
      accountId,
      avatarUrl,
      coverUrl,
      twoFactor,
      notifications,
      privateAccount
    };
  }

  function showToast(msg) {
    if (typeof window.showToast === "function") {
      window.showToast(msg);
      return;
    }
    let el = document.getElementById("gfxc-profil-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "gfxc-profil-toast";
      el.className = "gfxc-profil-toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("is-visible");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("is-visible"), 2300);
  }

  function closeModal() {
    const existing = document.getElementById("gfxc-profil-modal");
    if (!existing) return;
    existing.classList.remove("is-open");
    setTimeout(() => existing.remove(), 170);
  }

  function openSingleFieldSheet(opts) {
    const existing = document.getElementById("gfxc-profil-modal");
    if (existing) existing.remove();

    const overlay = document.createElement("div");
    overlay.id = "gfxc-profil-modal";
    overlay.className = "gfxc-profil-modal-backdrop";
    const fieldHtml = opts.multiline
      ? `<textarea name="fieldVal" rows="3" maxlength="${opts.maxLength || 120}" placeholder="${escapeHtml(opts.placeholder || "")}">${escapeHtml(opts.value)}</textarea>`
      : `<input type="text" name="fieldVal" maxlength="${opts.maxLength || 54}" placeholder="${escapeHtml(opts.placeholder || "")}" value="${escapeHtml(opts.value)}" required />`;

    overlay.innerHTML = `
      <div class="gfxc-profil-modal-sheet" role="dialog" aria-modal="true" aria-label="${escapeHtml(opts.title)}">
        <div class="gfxc-profil-modal-handle"></div>
        <div class="gfxc-profil-modal-head">
          <h3>${escapeHtml(opts.title)}</h3>
          <button type="button" class="gfxc-profil-modal-close" aria-label="Tutup">&times;</button>
        </div>
        <form id="gfxc-single-field-form" class="gfxc-profil-form">
          <label>
            <span>${escapeHtml(opts.label)}</span>
            ${fieldHtml}
          </label>
          <div class="gfxc-profil-form-actions">
            <button type="button" class="gfxc-btn-ghost" data-cancel>Batal</button>
            <button type="submit" class="gfxc-btn-primary">Simpan</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(overlay);
    requestAnimationFrame(() => {
      overlay.classList.add("is-open");
      const inp = overlay.querySelector("input, textarea");
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    });

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay || e.target.closest(".gfxc-profil-modal-close") || e.target.closest("[data-cancel]")) {
        closeModal();
      }
    });

    const form = overlay.querySelector("#gfxc-single-field-form");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = String(new FormData(form).get("fieldVal") || "").trim();
      closeModal();
      if (typeof opts.onSave === "function") opts.onSave(val);
    });
  }

  function openPhotoSourceSheet(u, onPickGallery, onRemovePhoto) {
    const existing = document.getElementById("gfxc-profil-modal");
    if (existing) existing.remove();

    const overlay = document.createElement("div");
    overlay.id = "gfxc-profil-modal";
    overlay.className = "gfxc-profil-modal-backdrop";
    overlay.innerHTML = `
      <div class="gfxc-profil-modal-sheet" role="dialog" aria-modal="true" aria-label="Foto profil">
        <div class="gfxc-profil-modal-handle"></div>
        <div class="gfxc-wa-sheet-top">
          <button type="button" class="gfxc-wa-icon-btn" data-cancel aria-label="Tutup">&times;</button>
          <h3>Foto profil</h3>
          ${
            u.avatarUrl
              ? `<button type="button" class="gfxc-wa-icon-btn gfxc-wa-trash" data-remove-photo aria-label="Hapus foto">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>
                </button>`
              : `<span style="width:32px"></span>`
          }
        </div>
        <div class="gfxc-wa-source-list">
          <button type="button" class="gfxc-wa-source-row" data-pick-camera>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
            <span>Kamera</span>
          </button>
          <button type="button" class="gfxc-wa-source-row" data-pick-gallery>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
            <span>Galeri</span>
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add("is-open"));

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay || e.target.closest("[data-cancel]")) {
        closeModal();
      } else if (e.target.closest("[data-pick-camera]")) {
        closeModal();
        onPickGallery(true);
      } else if (e.target.closest("[data-pick-gallery]")) {
        closeModal();
        onPickGallery(false);
      } else if (e.target.closest("[data-remove-photo]")) {
        closeModal();
        onRemovePhoto();
      }
    });
  }

  function openSecuritySheet(title, rowsHtml) {
    const existing = document.getElementById("gfxc-profil-modal");
    if (existing) existing.remove();

    const overlay = document.createElement("div");
    overlay.id = "gfxc-profil-modal";
    overlay.className = "gfxc-profil-modal-backdrop";
    overlay.innerHTML = `
      <div class="gfxc-profil-modal-sheet" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
        <div class="gfxc-profil-modal-handle"></div>
        <div class="gfxc-profil-modal-head">
          <h3>${escapeHtml(title)}</h3>
          <button type="button" class="gfxc-profil-modal-close" aria-label="Tutup">&times;</button>
        </div>
        <div class="gfxc-profil-sheet-body">${rowsHtml}</div>
      </div>
    `;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add("is-open"));
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay || e.target.closest(".gfxc-profil-modal-close") || e.target.closest("[data-close-sheet]")) {
        closeModal();
      }
    });
    return overlay;
  }

  function processAvatarFile(file, done) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const size = 320;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        saveLocalProfile({ avatarUrl: canvas.toDataURL("image/jpeg", 0.88) });
        showToast("Foto profil diperbarui");
        if (typeof done === "function") done();
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  }

  function processCoverFile(file, done) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 720;
        canvas.height = 240;
        const ctx = canvas.getContext("2d");
        const targetRatio = 3;
        const srcRatio = img.width / img.height;
        let sw = img.width, sh = img.height, sx = 0, sy = 0;
        if (srcRatio > targetRatio) {
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / targetRatio;
          sy = (img.height - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 720, 240);
        saveLocalProfile({ coverUrl: canvas.toDataURL("image/jpeg", 0.84) });
        showToast("Sampul profil diperbarui");
        if (typeof done === "function") done();
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  }

  function renderHubMarkup(u, initials) {
    return `
      <div class="gfxc-x8-shell gfxc-subview-enter">
        <header class="gfxc-x8-header">
          <div class="gfxc-x8-banner" ${u.coverUrl ? `style="background-image:url('${escapeHtml(u.coverUrl)}')"` : ""}>
            ${
              u.coverUrl
                ? ""
                : `<svg class="gfxc-x8-grid-svg" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
                    <defs>
                      <linearGradient id="gfxcHorizonGlow" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stop-color="var(--pf-horizon-edge)" stop-opacity="0.15" />
                        <stop offset="25%" stop-color="var(--pf-horizon-edge)" stop-opacity="0.75" />
                        <stop offset="50%" stop-color="var(--pf-horizon-core)" stop-opacity="1" />
                        <stop offset="75%" stop-color="var(--pf-horizon-edge)" stop-opacity="0.75" />
                        <stop offset="100%" stop-color="var(--pf-horizon-edge)" stop-opacity="0.15" />
                      </linearGradient>
                      <radialGradient id="gfxcCoreFlare" cx="50%" cy="46%" r="48%">
                        <stop offset="0%" stop-color="var(--pf-horizon-core)" stop-opacity="0.52" />
                        <stop offset="45%" stop-color="var(--pf-horizon-edge)" stop-opacity="0.22" />
                        <stop offset="100%" stop-color="transparent" stop-opacity="0" />
                      </radialGradient>
                    </defs>
                    <rect width="400" height="120" fill="url(#gfxcCoreFlare)" />
                    <g stroke="var(--pf-grid-line)" stroke-width="0.85" opacity="0.55">
                      <line x1="200" y1="55" x2="-40" y2="120" />
                      <line x1="200" y1="55" x2="35" y2="120" />
                      <line x1="200" y1="55" x2="105" y2="120" />
                      <line x1="200" y1="55" x2="165" y2="120" />
                      <line x1="200" y1="55" x2="235" y2="120" />
                      <line x1="200" y1="55" x2="295" y2="120" />
                      <line x1="200" y1="55" x2="365" y2="120" />
                      <line x1="200" y1="55" x2="440" y2="120" />
                      <line x1="0" y1="64" x2="400" y2="64" />
                      <line x1="0" y1="75" x2="400" y2="75" />
                      <line x1="0" y1="89" x2="400" y2="89" />
                      <line x1="0" y1="106" x2="400" y2="106" />
                    </g>
                    <rect x="0" y="53.5" width="400" height="3" fill="url(#gfxcHorizonGlow)" />
                    <line x1="0" y1="55" x2="400" y2="55" stroke="#ffffff" stroke-opacity="0.65" stroke-width="0.8" />
                  </svg>`
            }
            <button type="button" class="gfxc-x8-cover-cam" data-action="change-cover" aria-label="Ubah Sampul Profil">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
                <circle cx="12" cy="13" r="4"></circle>
              </svg>
            </button>
          </div>

          <div class="gfxc-x8-action-row">
            <div class="gfxc-x8-avatar-ring" data-action="open-detail" role="button" tabindex="0" aria-label="Buka detail profil">
              ${
                u.avatarUrl
                  ? `<img src="${escapeHtml(u.avatarUrl)}" alt="${escapeHtml(u.name)}" class="gfxc-x8-avatar-img" />`
                  : `<div class="gfxc-x8-avatar-fallback" aria-hidden="true">${escapeHtml(initials)}</div>`
              }
              <button type="button" class="gfxc-x8-avatar-cam" data-action="change-photo" aria-label="Ubah Foto Profil">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
                  <circle cx="12" cy="13" r="4"></circle>
                </svg>
              </button>
            </div>

            <button type="button" class="gfxc-x8-pencil-btn" data-action="open-detail" aria-label="Edit Detail Profil">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
              </svg>
            </button>
          </div>

          <div class="gfxc-x8-identity" data-action="open-detail" role="button" tabindex="0">
            <div class="gfxc-x8-name-line">
              <h2 class="gfxc-x8-name">${escapeHtml(u.name)}</h2>
              <span class="gfxc-x8-handle">${escapeHtml(u.username)}</span>
            </div>
            <p class="gfxc-x8-sub">${escapeHtml(u.subtitle)}</p>
            <p class="gfxc-x8-meta">Bergabung: ${escapeHtml(u.joined)} &bull; ID: ${escapeHtml(u.accountId)}</p>
          </div>
        </header>

        <div class="gfxc-x8-cards">
          <article class="gfxc-x8-card">
            <div class="gfxc-x8-card-head">
              <span class="gfxc-x8-dot" aria-hidden="true"></span>
              <span>PENGATURAN &amp; KEAMANAN</span>
            </div>
            <div class="gfxc-x8-list">
              <button type="button" class="gfxc-wa-hub-row" data-menu="password">
                <span class="gfxc-wa-hub-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"></path>
                  </svg>
                </span>
                <span class="gfxc-wa-hub-text">
                  <strong>Kata Sandi &amp; Keamanan</strong>
                  <small>Notifikasi keamanan, ubah kata sandi</small>
                </span>
                <svg class="gfxc-x8-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </button>

              <button type="button" class="gfxc-wa-hub-row" data-menu="2fa">
                <span class="gfxc-wa-hub-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                    <path d="M9 12l2 2 4-4"></path>
                  </svg>
                </span>
                <span class="gfxc-wa-hub-text">
                  <strong>Autentikasi Dua Faktor (2FA)</strong>
                  <small>Perlindungan verifikasi ganda akun</small>
                </span>
                <span class="gfxc-x8-menu-right">
                  <span class="gfxc-x8-pill-accent">${u.twoFactor ? "Aktif" : "Nonaktif"}</span>
                </span>
              </button>

              <button type="button" class="gfxc-wa-hub-row" data-menu="devices">
                <span class="gfxc-wa-hub-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="6" y="2" width="12" height="20" rx="2" ry="2"></rect>
                    <line x1="12" y1="18" x2="12.01" y2="18"></line>
                  </svg>
                </span>
                <span class="gfxc-wa-hub-text">
                  <strong>Perangkat Tertaut</strong>
                  <small>Kelola sesi perangkat aktif</small>
                </span>
                <span class="gfxc-x8-menu-right">
                  <span class="gfxc-x8-pill-muted">1 Perangkat</span>
                </span>
              </button>

              <button type="button" class="gfxc-wa-hub-row" data-menu="privacy">
                <span class="gfxc-wa-hub-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                  </svg>
                </span>
                <span class="gfxc-wa-hub-text">
                  <strong>Privasi</strong>
                  <small>Visibilitas profil &amp; status aktivitas</small>
                </span>
                <span class="gfxc-x8-menu-right">
                  <span class="gfxc-x8-badge-text">${u.privateAccount ? "Privat" : "Standar"}</span>
                </span>
              </button>

              <button type="button" class="gfxc-wa-hub-row" data-menu="notifications">
                <span class="gfxc-wa-hub-icon">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
                    <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
                  </svg>
                </span>
                <span class="gfxc-wa-hub-text">
                  <strong>Notifikasi</strong>
                  <small>Peringatan berita makro &amp; sinyal</small>
                </span>
                <span class="gfxc-x8-menu-right">
                  <span class="gfxc-x8-badge-text">${u.notifications ? "Aktif" : "Senyap"}</span>
                </span>
              </button>
            </div>
          </article>

          <button type="button" class="gfxc-x8-logout" data-action="logout">
            <span class="gfxc-x8-logout-left">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                <polyline points="16 17 21 12 16 7"></polyline>
                <line x1="21" y1="12" x2="9" y2="12"></line>
              </svg>
              <span>Keluar dari Akun</span>
            </span>
            <svg class="gfxc-x8-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"></polyline></svg>
          </button>
        </div>
      </div>
    `;
  }

  function renderDetailMarkup(u, initials) {
    return `
      <div class="gfxc-wa-detail-view gfxc-subview-enter">
        <div class="gfxc-wa-topbar">
          <button type="button" class="gfxc-wa-back-btn" data-action="back-hub" aria-label="Kembali ke Profil">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
          </button>
          <h2 class="gfxc-wa-topbar-title">Profil</h2>
        </div>

        <div class="gfxc-wa-avatar-stage">
          <div class="gfxc-wa-avatar-wrap">
            <button type="button" class="gfxc-wa-avatar-tap" data-action="open-photo-viewer" aria-label="Lihat foto profil">
              ${
                u.avatarUrl
                  ? `<img src="${escapeHtml(u.avatarUrl)}" alt="${escapeHtml(u.name)}" class="gfxc-wa-avatar-big" />`
                  : `<div class="gfxc-wa-avatar-big-fallback">${escapeHtml(initials)}</div>`
              }
            </button>
            <button type="button" class="gfxc-wa-cam-fab" data-action="photo-source-sheet" aria-label="Ubah foto profil">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
                <circle cx="12" cy="13" r="4"></circle>
              </svg>
            </button>
          </div>
        </div>

        <div class="gfxc-wa-fields">
          <button type="button" class="gfxc-wa-field-row" data-edit-field="name">
            <span class="gfxc-wa-field-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
            </span>
            <span class="gfxc-wa-field-body">
              <small>Nama</small>
              <strong>${escapeHtml(u.name)}</strong>
            </span>
            <span class="gfxc-wa-field-edit">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
            </span>
          </button>

          <button type="button" class="gfxc-wa-field-row" data-edit-field="bio">
            <span class="gfxc-wa-field-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
            </span>
            <span class="gfxc-wa-field-body">
              <small>Tentang</small>
              <strong class="gfxc-wa-accent-val">${escapeHtml(u.bio || "Atur isi Tentang")}</strong>
            </span>
            <span class="gfxc-wa-field-edit">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
            </span>
          </button>

          <button type="button" class="gfxc-wa-field-row" data-edit-field="username">
            <span class="gfxc-wa-field-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="4"></circle><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-3.92 7.94"></path></svg>
            </span>
            <span class="gfxc-wa-field-body">
              <small>Nama pengguna</small>
              <strong>${escapeHtml(u.username)}</strong>
            </span>
            <span class="gfxc-wa-field-edit">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
            </span>
          </button>

          <button type="button" class="gfxc-wa-field-row" data-edit-field="subtitle">
            <span class="gfxc-wa-field-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
            </span>
            <span class="gfxc-wa-field-body">
              <small>Keterangan &amp; Lokasi</small>
              <strong>${escapeHtml(u.subtitle)}</strong>
            </span>
            <span class="gfxc-wa-field-edit">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
            </span>
          </button>

          <div class="gfxc-wa-field-row is-readonly">
            <span class="gfxc-wa-field-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="2" y="4" width="20" height="16" rx="2"></rect><polyline points="22,6 12,13 2,6"></polyline></svg>
            </span>
            <span class="gfxc-wa-field-body">
              <small>Email terdaftar</small>
              <strong>${escapeHtml(u.email)}</strong>
            </span>
            <span class="gfxc-wa-id-chip">${escapeHtml(u.accountId)}</span>
          </div>

          <button type="button" class="gfxc-wa-field-row" data-action="change-cover">
            <span class="gfxc-wa-field-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
            </span>
            <span class="gfxc-wa-field-body">
              <small>Sampul Banner</small>
              <strong class="gfxc-wa-accent-val">${u.coverUrl ? "Ubah gambar sampul" : "Tambah gambar sampul"}</strong>
            </span>
            <span class="gfxc-wa-field-edit">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>
            </span>
          </button>
        </div>
      </div>
    `;
  }

  function renderPhotoViewerMarkup(u, initials) {
    return `
      <div class="gfxc-wa-photo-viewer gfxc-subview-enter">
        <div class="gfxc-wa-topbar">
          <button type="button" class="gfxc-wa-back-btn" data-action="back-detail" aria-label="Kembali">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
          </button>
          <h2 class="gfxc-wa-topbar-title">Foto profil</h2>
          <div class="gfxc-wa-topbar-actions">
            <button type="button" class="gfxc-wa-top-icon" data-action="photo-source-sheet" aria-label="Edit foto profil">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path>
              </svg>
            </button>
            <button type="button" class="gfxc-wa-top-icon" data-action="share-profile" aria-label="Bagikan profil">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="18" cy="5" r="3"></circle>
                <circle cx="6" cy="12" r="3"></circle>
                <circle cx="18" cy="19" r="3"></circle>
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
              </svg>
            </button>
          </div>
        </div>
        <div class="gfxc-wa-photo-canvas">
          ${
            u.avatarUrl
              ? `<img src="${escapeHtml(u.avatarUrl)}" alt="${escapeHtml(u.name)}" class="gfxc-wa-photo-full" />`
              : `<div class="gfxc-wa-photo-placeholder">${escapeHtml(initials)}</div>`
          }
        </div>
      </div>
    `;
  }

  async function renderProfilView(activateAfterRender) {
    let sec = document.getElementById("view-profil");
    if (!sec) {
      const targetParent =
        (document.getElementById("view-beranda") && document.getElementById("view-beranda").parentElement) ||
        document.querySelector("main") ||
        document.body;
      sec = document.createElement("section");
      sec.id = "view-profil";
      sec.className = "hidden";
      sec.hidden = true;
      sec.style.setProperty("display", "none", "important");
      targetParent.appendChild(sec);
    }

    const u = await resolveUserData();
    const initials = u.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("") || "GZ";

    let viewHtml = "";
    if (currentSubPage === "detail") {
      viewHtml = renderDetailMarkup(u, initials);
    } else if (currentSubPage === "photo") {
      viewHtml = renderPhotoViewerMarkup(u, initials);
    } else {
      viewHtml = renderHubMarkup(u, initials);
    }

    sec.innerHTML =
      viewHtml +
      `
      <input type="file" id="gfxc-avatar-input" accept="image/*" hidden />
      <input type="file" id="gfxc-camera-input" accept="image/*" capture="user" hidden />
      <input type="file" id="gfxc-cover-input" accept="image/*" hidden />
      `;

    bindProfilEvents(sec, u);
    setProfilActive(activateAfterRender === true ? true : isProfilTabActive);
    return sec;
  }

  function bindProfilEvents(sec, u) {
    // Kunci gestur geser ke bawah (anti scroll / anti pull-to-refresh) di seluruh tampilan Profil
    if (!sec._gfxcTouchLocked) {
      sec.addEventListener(
        "touchmove",
        (e) => {
          if (document.getElementById("gfxc-profil-modal")) return;
          e.preventDefault();
        },
        { passive: false }
      );
      sec._gfxcTouchLocked = true;
    }

    const avatarInput = sec.querySelector("#gfxc-avatar-input");
    const cameraInput = sec.querySelector("#gfxc-camera-input");
    const coverInput = sec.querySelector("#gfxc-cover-input");

    if (avatarInput) {
      avatarInput.addEventListener("change", () => {
        const f = avatarInput.files && avatarInput.files[0];
        processAvatarFile(f, () => renderProfilView(true));
      });
    }

    if (cameraInput) {
      cameraInput.addEventListener("change", () => {
        const f = cameraInput.files && cameraInput.files[0];
        processAvatarFile(f, () => renderProfilView(true));
      });
    }

    if (coverInput) {
      coverInput.addEventListener("change", () => {
        const f = coverInput.files && coverInput.files[0];
        processCoverFile(f, () => renderProfilView(true));
      });
    }

    // Klik ikon Pensil -> Fokus penuh halaman <- Profil ala WhatsApp
    sec.querySelectorAll('[data-action="open-detail"]').forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest('[data-action="change-photo"]')) return;
        navigateSubPage("detail", true);
      });
    });

    // Kembali ke Hub Profil
    sec.querySelectorAll('[data-action="back-hub"]').forEach((el) => {
      el.addEventListener("click", () => {
        navigateSubPage("hub", false);
      });
    });

    // Buka viewer Foto Profil hitam penuh
    sec.querySelectorAll('[data-action="open-photo-viewer"]').forEach((el) => {
      el.addEventListener("click", () => {
        navigateSubPage("photo", true);
      });
    });

    // Kembali dari Foto Profil ke <- Profil
    sec.querySelectorAll('[data-action="back-detail"]').forEach((el) => {
      el.addEventListener("click", () => {
        navigateSubPage("detail", false);
      });
    });

    sec.querySelectorAll('[data-action="photo-source-sheet"]').forEach((el) => {
      el.addEventListener("click", () => {
        openPhotoSourceSheet(
          u,
          (useCamera) => {
            if (useCamera && cameraInput) cameraInput.click();
            else if (avatarInput) avatarInput.click();
          },
          () => {
            saveLocalProfile({ avatarUrl: "" });
            showToast("Foto profil dihapus");
            renderProfilView(true);
          }
        );
      });
    });

    sec.querySelectorAll('[data-action="change-photo"]').forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (avatarInput) avatarInput.click();
      });
    });

    sec.querySelectorAll('[data-action="change-cover"]').forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (coverInput) coverInput.click();
      });
    });

    sec.querySelectorAll('[data-action="share-profile"]').forEach((el) => {
      el.addEventListener("click", async () => {
        const shareText = `${u.name} (${u.username}) • GenZ Forex Analisis & News`;
        try {
          if (navigator.share) {
            await navigator.share({ title: u.name, text: shareText });
            return;
          }
        } catch (_) {}
        try {
          await navigator.clipboard.writeText(shareText);
          showToast("Info profil disalin");
        } catch (_) {
          showToast(shareText);
        }
      });
    });

    sec.querySelectorAll("[data-edit-field]").forEach((row) => {
      row.addEventListener("click", () => {
        const field = row.getAttribute("data-edit-field");
        if (field === "name") {
          openSingleFieldSheet({
            title: "Masukkan nama Anda",
            label: "Nama tampilan",
            value: u.name,
            maxLength: 48,
            onSave: (val) => {
              if (!val) return;
              saveLocalProfile({ name: val });
              showToast("Nama diperbarui");
              renderProfilView(true);
            }
          });
        } else if (field === "bio") {
          openSingleFieldSheet({
            title: "Tentang",
            label: "Bio atau status singkat",
            value: u.bio,
            multiline: true,
            maxLength: 120,
            onSave: (val) => {
              saveLocalProfile({ bio: val });
              showToast("Tentang diperbarui");
              renderProfilView(true);
            }
          });
        } else if (field === "username") {
          openSingleFieldSheet({
            title: "Nama pengguna",
            label: "Username",
            value: u.username,
            maxLength: 32,
            onSave: (val) => {
              const clean = val.replace(/\s+/g, "");
              if (!clean) return;
              saveLocalProfile({ username: clean.startsWith("@") ? clean : "@" + clean });
              showToast("Username diperbarui");
              renderProfilView(true);
            }
          });
        } else if (field === "subtitle") {
          openSingleFieldSheet({
            title: "Keterangan & Lokasi",
            label: "Peran & kota",
            value: u.subtitle,
            maxLength: 54,
            onSave: (val) => {
              if (!val) return;
              saveLocalProfile({ subtitle: val });
              showToast("Keterangan diperbarui");
              renderProfilView(true);
            }
          });
        }
      });
    });

    sec.querySelectorAll("[data-menu]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-menu");
        if (key === "password") {
          const sheet = openSecuritySheet(
            "Kata Sandi & Keamanan",
            `<p class="gfxc-sheet-note">Kirim tautan pengaturan ulang kata sandi ke email terdaftar <strong>${escapeHtml(u.email)}</strong>.</p>
             <div class="gfxc-profil-form-actions">
               <button type="button" class="gfxc-btn-ghost" data-close-sheet>Tutup</button>
               <button type="button" class="gfxc-btn-primary" id="gfxc-reset-pw-btn">Kirim Tautan Reset</button>
             </div>`
          );
          const resetBtn = sheet.querySelector("#gfxc-reset-pw-btn");
          if (resetBtn) {
            resetBtn.addEventListener("click", async () => {
              try {
                const sb = (window.GenzDB && window.GenzDB.sb) || window.supabaseClient;
                if (sb && sb.auth && typeof sb.auth.resetPasswordForEmail === "function") {
                  await sb.auth.resetPasswordForEmail(u.email);
                }
              } catch (_) {}
              closeModal();
              showToast("Tautan reset dikirim ke email");
            });
          }
        } else if (key === "2fa") {
          const next = !u.twoFactor;
          saveLocalProfile({ twoFactor: next });
          showToast(next ? "Autentikasi 2FA diaktifkan" : "Autentikasi 2FA dinonaktifkan");
          renderProfilView(true);
        } else if (key === "devices") {
          openSecuritySheet(
            "Perangkat Tertaut",
            `<div class="gfxc-device-item">
               <div>
                 <strong>Perangkat Seluler Ini</strong>
                 <p class="gfxc-sheet-note">Sesi aktif saat ini • Terverifikasi</p>
               </div>
               <span class="gfxc-x8-pill-accent">Aktif</span>
             </div>
             <div class="gfxc-profil-form-actions">
               <button type="button" class="gfxc-btn-primary" data-close-sheet>Selesai</button>
             </div>`
          );
        } else if (key === "privacy") {
          const next = !u.privateAccount;
          saveLocalProfile({ privateAccount: next });
          showToast(next ? "Privasi akun diatur ke Privat" : "Privasi akun diatur ke Standar");
          renderProfilView(true);
        } else if (key === "notifications") {
          const next = !u.notifications;
          saveLocalProfile({ notifications: next });
          showToast(next ? "Notifikasi diaktifkan" : "Notifikasi disenapkan");
          renderProfilView(true);
        }
      });
    });

    const logoutBtn = sec.querySelector('[data-action="logout"]');
    if (logoutBtn) {
      logoutBtn.addEventListener("click", async () => {
        try {
          const sb = (window.GenzDB && window.GenzDB.sb) || window.supabaseClient;
          if (sb && sb.auth && typeof sb.auth.signOut === "function") {
            await sb.auth.signOut();
          }
        } catch (_) {}
        showToast("Berhasil keluar dari akun");
        setTimeout(() => window.location.reload(), 450);
      });
    }
  }

  function installNavigationBridge() {
    document.addEventListener(
      "click",
      (e) => {
        const label = detectDockTabName(e.target);
        if (!label) return;
        if (label.includes("profil")) {
          currentSubPage = "hub";
          renderProfilView(true);
        } else {
          setProfilActive(false);
        }
      },
      true
    );

    window.addEventListener("popstate", () => {
      if (!isProfilTabActive) return;
      if (currentSubPage === "photo") {
        currentSubPage = "detail";
        renderProfilView(true);
      } else if (currentSubPage === "detail") {
        currentSubPage = "hub";
        renderProfilView(true);
      }
    });

    const dock = document.getElementById("liquidDock");
    if (dock && !dock._gfxcDockObs) {
      const obs = new MutationObserver(() => syncWithDockState());
      obs.observe(dock, { subtree: true, attributes: true, attributeFilter: ["class", "aria-selected", "aria-current"] });
      dock._gfxcDockObs = obs;
    }
  }

  function bootProfil() {
    const startActive =
      window.location.hash.toLowerCase().includes("profil") ||
      Boolean(
        document.querySelector(
          '#liquidDock [data-tab="profil"].active, #liquidDock [data-view="profil"].active'
        )
      );

    renderProfilView(startActive).then(() => {
      installNavigationBridge();
      syncWithDockState();
    });

    if (window.GenZHub && typeof window.GenZHub.register === "function") {
      window.GenZHub.register("profil", {
        ensureView: () => renderProfilView(true),
        refresh: () => renderProfilView(isProfilTabActive),
        show: () => {
          currentSubPage = "hub";
          renderProfilView(true);
        },
        hide: () => setProfilActive(false)
      });
    }
  }

  window.GenZProfil = {
    ready: true,
    version: "x8-whatsapp-fullscreen-locked",
    ensureView: () => renderProfilView(true),
    refresh: () => renderProfilView(isProfilTabActive),
    show: () => {
      currentSubPage = "hub";
      renderProfilView(true);
    },
    hide: () => setProfilActive(false)
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootProfil, { once: true });
  } else {
    bootProfil();
  }
})();
