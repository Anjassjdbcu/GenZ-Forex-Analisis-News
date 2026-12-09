/* === GENZ FOREX: USERNAME MODAL AUTO-TRIGGER & SUPABASE SYNC (v=76) === */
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

  function isUsernameConfirmed(userId) {
    try {
      return localStorage.getItem(getConfirmedKey(userId)) === "1";
    } catch (_) {
      return false;
    }
  }

  function getSavedCustomName(userId) {
    try {
      return localStorage.getItem(getValueKey(userId)) || "";
    } catch (_) {
      return "";
    }
  }

  function saveCustomNameLocal(userId, name) {
    try {
      localStorage.setItem(getConfirmedKey(userId), "1");
      localStorage.setItem(getValueKey(userId), name);
    } catch (_) {}
  }

  /* 1. Bedakan cek ketersediaan username vs cek profil awal di Supabase */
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

  /* 2. Temukan & kontrol modal "Buat Nama Trader Kamu" */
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

  function applyCustomNameToHeader(customName) {
    if (!customName) return;
    const candidates = Array.from(document.querySelectorAll("span, div, p, strong"));
    for (const el of candidates) {
      if (el.children.length > 1) continue;
      const txt = (el.textContent || "").trim();
      if (txt.startsWith("Akun:")) {
        el.textContent = txt.replace(/^Akun:\s*[^(]+/, `Akun: ${customName} `);
        break;
      }
    }
  }

  async function syncMetadataToSupabase(name) {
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

    if (inputEl) {
      inputEl.addEventListener("input", () => {
        lastSupabaseIssue = null;
        if (statusEl) statusEl.textContent = "";
      });
    }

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

    if (submitBtn && inputEl) {
      submitBtn.addEventListener("click", () => {
        const raw = (inputEl.value || "").trim();
        if (raw.length < 3) {
          if (statusEl) statusEl.textContent = "Minimal 3 karakter untuk nama trader.";
          return;
        }
        setTimeout(() => {
          if (lastSupabaseIssue && lastSupabaseIssue.type === "duplicate_username") return;
          const session = getStoredSession();
          const uid = session && session.user ? session.user.id : "guest";
          saveCustomNameLocal(uid, raw);
          syncMetadataToSupabase(raw);
          applyCustomNameToHeader(raw);
          modal.style.display = "none";
          modal.setAttribute("aria-hidden", "true");
        }, 450);
      });
    }
  }

  function openUsernameModal(prefill = "") {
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
      inputEl.value = prefill;
      setTimeout(() => inputEl.focus(), 120);
    }
    return true;
  }

  /* 3. Tambahkan tombol Ubah ringkas di samping Akun & buka modal otomatis jika belum diatur */
  function checkAccountAndPrompt() {
    const session = getStoredSession();
    if (!session || !session.user) return false;

    const accountBadge = Array.from(document.querySelectorAll("span, div, p")).find((el) => {
      if (el.children.length > 1) return false;
      const t = (el.textContent || "").trim();
      return t.startsWith("Akun:") && el.offsetParent !== null;
    });

    if (!accountBadge) return false;

    const uid = session.user.id;
    const savedName = getSavedCustomName(uid);
    if (savedName) {
      applyCustomNameToHeader(savedName);
    }

    const parentBar = accountBadge.parentElement;
    if (parentBar && !parentBar.querySelector("[data-gf-edit-username]")) {
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.setAttribute("data-gf-edit-username", "1");
      editBtn.textContent = "Ubah";
      editBtn.style.cssText =
        "margin-left:8px;padding:3px 9px;font-size:11px;font-weight:600;border-radius:999px;" +
        "border:1px solid rgba(148,163,184,0.35);background:transparent;color:inherit;cursor:pointer;";
      editBtn.addEventListener("click", () => {
        openUsernameModal(getSavedCustomName(uid));
      });
      accountBadge.insertAdjacentElement("afterend", editBtn);
    }

    if (!isUsernameConfirmed(uid)) {
      openUsernameModal("");
    }
    return true;
  }

  window.GenZUsernameModal = {
    open: () => openUsernameModal("")
  };

  function boot() {
    if (checkAccountAndPrompt()) return;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (checkAccountAndPrompt() || tries > 25) {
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
