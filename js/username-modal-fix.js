/* === GENZ FOREX: PERMANENT USERNAME MODAL WITH 2-STEP CONFIRMATION (v=77) === */
(() => {
  "use strict";

  let lastSupabaseIssue = null;
  let detectedSupabaseUrl = "";
  let detectedAnonKey = "";

  function getStoredSession() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && /^sb-.*-auth-token$/i.test(key)) {
          const parsed = JSON.parse(localStorage.getItem(key) || "null");
          if (parsed && parsed.user && parsed.access_token) return parsed;
          if (parsed && parsed.currentSession && parsed.currentSession.user) {
            return parsed.currentSession;
          }
        }
      }
    } catch (_) {}
    return null;
  }

  function getConfirmedKey(userId) {
    return `gf_trader_username_confirmed_${userId || "guest"}`;
  }

  function getValueKey(userId) {
    return `gf_trader_username_value_${userId || "guest"}`;
  }

  function getPermanentUsername(session) {
    if (!session || !session.user) return "";
    const uid = session.user.id;
    const meta = session.user.user_metadata || {};
    const metaUsername = (meta.username || meta.trader_name || "").trim();
    if (metaUsername) return metaUsername;

    try {
      if (localStorage.getItem(getConfirmedKey(uid)) === "1") {
        return (localStorage.getItem(getValueKey(uid)) || "").trim();
      }
    } catch (_) {}
    return "";
  }

  function lockPermanentUsernameLocal(userId, name) {
    try {
      localStorage.setItem(getConfirmedKey(userId), "1");
      localStorage.setItem(getValueKey(userId), name);
    } catch (_) {}
  }

  /* 1. Tangani cek ketersediaan nama Supabase tanpa false-positive 406 */
  const origFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const url = typeof input === "string" ? input : (input && input.url) || "";
    const method = ((init && init.method) || (input && input.method) || "GET").toUpperCase();

    if (/supabase\.co\//i.test(url)) {
      try {
        detectedSupabaseUrl = new URL(url).origin;
      } catch (_) {}

      const headers = (init && init.headers) || (input && input.headers);
      if (headers) {
        const apikey =
          typeof headers.get === "function"
            ? headers.get("apikey")
            : headers.apikey || headers.Apikey;
        if (apikey) detectedAnonKey = apikey;
      }
    }

    const response = await origFetch(input, init);
    if (!/supabase\.co\/rest\/v1\//i.test(url)) return response;

    const isAvailabilityCheck =
      method === "GET" &&
      /(?:username|trader_name|nama_trader)=eq\./i.test(url);

    if (isAvailabilityCheck && response.status === 406) {
      const bodyText = await response.clone().text().catch(() => "");
      if (bodyText.includes("PGRST116") || bodyText.includes("0 rows")) {
        lastSupabaseIssue = null;
        return new Response("null", {
          status: 200,
          statusText: "OK",
          headers: { "Content-Type": "application/json" }
        });
      }
    }

    if (!response.ok && !(method === "GET" && response.status === 406)) {
      const bodyText = await response.clone().text().catch(() => "");
      const isDuplicate =
        response.status === 409 &&
        /username|nama_trader|trader_name/i.test(bodyText);

      lastSupabaseIssue = isDuplicate
        ? { type: "duplicate_username", status: response.status, detail: bodyText }
        : { type: "db_error", status: response.status, detail: bodyText };
    } else if (method === "POST" || method === "PATCH") {
      lastSupabaseIssue = null;
    }

    return response;
  };

  function findUsernameModal() {
    const direct = document.querySelector(
      "#usernameModal, #modalUsername, #createUsernameModal, [data-username-modal]"
    );
    if (direct) return direct;

    const nodes = Array.from(document.querySelectorAll("h1, h2, h3, h4, p, div, span"));
    const titleEl = nodes.find((el) =>
      (el.textContent || "").trim().includes("Buat Nama Trader Kamu")
    );
    if (!titleEl) return null;

    let cur = titleEl.parentElement;
    while (cur && cur !== document.body) {
      const st = window.getComputedStyle(cur);
      const idCls = `${cur.id || ""} ${cur.className || ""}`.toLowerCase();
      if (
        st.position === "fixed" ||
        idCls.includes("modal") ||
        idCls.includes("overlay") ||
        idCls.includes("backdrop") ||
        idCls.includes("popup")
      ) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return titleEl.closest("section, form, div") || titleEl.parentElement;
  }

  function applyPermanentNameToHeader(fixedName) {
    if (!fixedName) return;
    const candidates = Array.from(document.querySelectorAll("span, div, p, strong"));
    for (const el of candidates) {
      if (el.children.length > 1) continue;
      const txt = (el.textContent || "").trim();
      if (txt.startsWith("Akun:")) {
        el.textContent = txt.replace(/^Akun:\s*[^(]+/, `Akun: ${fixedName} `);
        break;
      }
    }
  }

  async function syncPermanentNameToSupabase(name) {
    const session = getStoredSession();
    if (!session || !detectedSupabaseUrl || !detectedAnonKey) return;
    try {
      await origFetch(`${detectedSupabaseUrl}/auth/v1/user`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          apikey: detectedAnonKey,
          Authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          data: {
            username: name,
            trader_name: name
          }
        })
      });
    } catch (_) {}
  }

  /* 2. Konfirmasi keyakinan 2 tahap di dalam modal pembuatan username */
  function bindModalEvents(modal) {
    if (!modal || modal.dataset.gfBound === "1") return;
    modal.dataset.gfBound = "1";

    const inputEl = modal.querySelector("input");
    const submitBtn = Array.from(modal.querySelectorAll("button")).find((btn) =>
      /simpan|lanjut|buat|save|konfirmasi/i.test((btn.textContent || "").trim())
    );
    const statusEl = Array.from(modal.querySelectorAll("p, span, div")).find((el) => {
      if (el.contains(inputEl) || el.contains(submitBtn)) return false;
      const t = (el.textContent || "").trim();
      return (
        t.includes("Nama trader sudah dipakai") ||
        (el.id || "").toLowerCase().includes("error") ||
        (el.id || "").toLowerCase().includes("msg") ||
        (el.className || "").toLowerCase().includes("error")
      );
    });

    if (!inputEl || !submitBtn) return;

    let isConfirmedStep = false;

    const confirmBox = document.createElement("div");
    confirmBox.setAttribute("data-gf-confirm-box", "1");
    confirmBox.style.cssText =
      "display:none;margin-top:12px;padding:12px 14px;border-radius:12px;" +
      "border:1px solid rgba(250,204,21,0.38);background:rgba(250,204,21,0.08);";

    confirmBox.innerHTML = [
      '<p style="margin:0 0 4px;font-size:12px;font-weight:600;opacity:0.9;">Konfirmasi Nama Trader Permanen</p>',
      '<p data-gf-preview-name style="margin:0 0 6px;font-size:15px;font-weight:700;"></p>',
      '<p style="margin:0 0 12px;font-size:11.5px;line-height:1.45;opacity:0.82;">',
      "  Pastikan kamu benar-benar yakin. Setelah disimpan, nama trader bersifat permanen dan tidak dapat diubah lagi.",
      "</p>",
      '<div style="display:flex;gap:8px;">',
      '  <button type="button" data-gf-reedit style="flex:1;padding:9px 10px;border-radius:10px;border:1px solid rgba(148,163,184,0.35);background:transparent;color:inherit;font-size:12px;font-weight:600;cursor:pointer;">Ubah Nama</button>',
      '  <button type="button" data-gf-confirm-save style="flex:1.3;padding:9px 10px;border-radius:10px;border:none;background:#10b981;color:#04130d;font-size:12px;font-weight:700;cursor:pointer;">Ya, Yakin &amp; Simpan</button>',
      "</div>"
    ].join("");

    submitBtn.insertAdjacentElement("afterend", confirmBox);

    const previewNameEl = confirmBox.querySelector("[data-gf-preview-name]");
    const reeditBtn = confirmBox.querySelector("[data-gf-reedit]");
    const finalSaveBtn = confirmBox.querySelector("[data-gf-confirm-save]");

    function resetToEditMode() {
      isConfirmedStep = false;
      confirmBox.style.display = "none";
      inputEl.disabled = false;
      submitBtn.style.display = "";
      inputEl.focus();
    }

    inputEl.addEventListener("input", () => {
      lastSupabaseIssue = null;
      if (statusEl) statusEl.textContent = "";
    });

    if (statusEl) {
      const obs = new MutationObserver(() => {
        const txt = (statusEl.textContent || "").trim();
        if (
          txt.includes("Nama trader sudah dipakai") &&
          lastSupabaseIssue &&
          lastSupabaseIssue.type === "db_error"
        ) {
          statusEl.textContent = "";
        }
      });
      obs.observe(statusEl, { childList: true, characterData: true, subtree: true });
    }

    /* Tahap 1: Tahan klik simpan pertama & minta konfirmasi keyakinan */
    submitBtn.addEventListener(
      "click",
      (e) => {
        if (isConfirmedStep) return;

        e.preventDefault();
        e.stopImmediatePropagation();

        const raw = (inputEl.value || "").trim().replace(/\s{2,}/g, " ");
        inputEl.value = raw;

        if (raw.length < 3 || raw.length > 24) {
          if (statusEl) {
            statusEl.textContent = "Nama trader harus 3 hingga 24 karakter.";
          }
          return;
        }

        if (!/^[a-zA-Z0-9 _.-]+$/.test(raw)) {
          if (statusEl) {
            statusEl.textContent = "Gunakan huruf, angka, spasi, titik, atau garis bawah.";
          }
          return;
        }

        if (statusEl) statusEl.textContent = "";
        previewNameEl.textContent = `"${raw}"`;
        inputEl.disabled = true;
        submitBtn.style.display = "none";
        confirmBox.style.display = "block";
      },
      true
    );

    /* Jika belum yakin, kembali ubah nama */
    reeditBtn.addEventListener("click", () => {
      resetToEditMode();
    });

    /* Tahap 2: Sudah yakin -> kunci permanen & simpan */
    finalSaveBtn.addEventListener("click", () => {
      const raw = (inputEl.value || "").trim();
      if (raw.length < 3) {
        resetToEditMode();
        return;
      }

      isConfirmedStep = true;
      inputEl.disabled = false;
      submitBtn.style.display = "";
      confirmBox.style.display = "none";
      submitBtn.click();

      setTimeout(() => {
        if (lastSupabaseIssue && lastSupabaseIssue.type === "duplicate_username") {
          resetToEditMode();
          return;
        }
        const session = getStoredSession();
        const uid = session && session.user ? session.user.id : "guest";
        lockPermanentUsernameLocal(uid, raw);
        syncPermanentNameToSupabase(raw);
        applyPermanentNameToHeader(raw);
        modal.style.display = "none";
        modal.setAttribute("aria-hidden", "true");
      }, 500);
    });
  }

  function openUsernameModal() {
    const modal = findUsernameModal();
    if (!modal) return false;
    bindModalEvents(modal);

    modal.classList.remove("hidden", "d-none");
    modal.removeAttribute("hidden");
    modal.style.display = "flex";
    modal.style.visibility = "visible";
    modal.style.opacity = "1";
    modal.setAttribute("aria-hidden", "false");

    const inputEl = modal.querySelector("input");
    if (inputEl) {
      inputEl.disabled = false;
      inputEl.value = "";
      setTimeout(() => inputEl.focus(), 120);
    }
    return true;
  }

  /* 3. Pastikan TIDAK ADA tombol Ubah di Beranda & hanya buka modal jika belum punya nama fix */
  function verifyAccountState() {
    document.querySelectorAll("[data-gf-edit-username]").forEach((el) => el.remove());

    const session = getStoredSession();
    if (!session || !session.user) return false;

    const accountBadge = Array.from(document.querySelectorAll("span, div, p")).find((el) => {
      if (el.children.length > 1) return false;
      const t = (el.textContent || "").trim();
      return t.startsWith("Akun:") && el.offsetParent !== null;
    });

    if (!accountBadge) return false;

    const badgeText = (accountBadge.textContent || "").trim();
    const isDeveloperAccount = /^Akun:\s*Developer\b/i.test(badgeText);
    const permanentName = getPermanentUsername(session);

    if (permanentName) {
      applyPermanentNameToHeader(permanentName);
      return true;
    }

    if (!isDeveloperAccount) {
      openUsernameModal();
    }
    return true;
  }

  function boot() {
    if (verifyAccountState()) return;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (verifyAccountState() || tries > 25) {
        clearInterval(timer);
      }
    }, 400);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
