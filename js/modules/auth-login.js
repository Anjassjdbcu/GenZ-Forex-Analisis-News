(() => {
  "use strict";

  const OLD_CACHE_KEY = "gfx_google_client_id_cache";

  function cleanId(val) {
    return String(val || "").replace(/\s+/g, "").trim();
  }

  function getRedirectUrl() {
    if (/(?:^|\.)officialzainstore\.my\.id$/i.test(window.location.hostname)) {
      return window.location.origin + "/";
    }
    return "https://www.officialzainstore.my.id/";
  }

  function getSbClient() {
    if (window.GenzDB?.sb) return window.GenzDB.sb;
    if (window.supabaseClient) return window.supabaseClient;
    if (window.sb && typeof window.sb.auth === "object") return window.sb;
    if (window.supabase?.createClient && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
      const client = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
      window.GenzDB = window.GenzDB || {};
      window.GenzDB.sb = client;
      return client;
    }
    return null;
  }

  async function waitForSupabase(maxMs = 10000) {
    const start = Date.now();
    while (Date.now() - start < maxMs) {
      const client = getSbClient();
      if (client) return client;
      await new Promise((r) => setTimeout(r, 150));
    }
    return null;
  }

  async function fetchValidGoogleClientId(sb) {
    try {
      const { data } = await sb
        .from("ai_keys")
        .select("api_key")
        .eq("id", "google_client_id")
        .maybeSingle();
      const cleaned = cleanId(data?.api_key);
      if (cleaned && cleaned.endsWith(".apps.googleusercontent.com")) {
        return cleaned;
      }
    } catch (_) {}
    return "";
  }

  function extractIdTokenFromHash() {
    const rawHash = window.location.hash || "";
    if (!rawHash.includes("id_token=")) return "";
    const params = new URLSearchParams(rawHash.replace(/^#/, ""));
    return params.get("id_token") || "";
  }

  const OAUTH_STATE_KEY = "gfx_oauth_state";
  const OAUTH_NONCE_KEY = "gfx_oauth_nonce";
  function createOAuthToken() {
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
        const buf = new Uint8Array(24);
        window.crypto.getRandomValues(buf);
        return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
    }
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
  function extractOAuthStateFromHash() {
    const rawHash = window.location.hash || "";
    if (!rawHash.includes("state=")) return "";
    return new URLSearchParams(rawHash.replace(/^#/, "")).get("state") || "";
  }
  function decodeJwtPayload(token) {
    try {
        const part = String(token || "").split(".")[1];
        if (!part) return null;
        const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
        const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
        const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
        const json = typeof TextDecoder === "function" ? new TextDecoder("utf-8").decode(bytes) : bin;
        return JSON.parse(json);
    } catch (_) { return null; }
  }

  async function completeGoogleRedirectLogin() {
    const idToken = extractIdTokenFromHash();
    if (!idToken) return;
    const returnedState = extractOAuthStateFromHash();

    try {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch (_) {}

    let expectedState = "";
    let expectedNonce = "";
    try {
        expectedState = sessionStorage.getItem(OAUTH_STATE_KEY) || "";
        expectedNonce = sessionStorage.getItem(OAUTH_NONCE_KEY) || "";
        sessionStorage.removeItem(OAUTH_STATE_KEY);
        sessionStorage.removeItem(OAUTH_NONCE_KEY);
    } catch (_) {}
    if (!expectedState || !returnedState || returnedState !== expectedState) {
        alert("Sesi login Google tidak valid atau kedaluwarsa. Silakan ketuk masuk kembali.");
        return;
    }
    const jwtPayload = decodeJwtPayload(idToken);
    if (!expectedNonce || !jwtPayload || jwtPayload.nonce !== expectedNonce) {
        alert("Verifikasi token login Google gagal. Silakan ketuk masuk kembali.");
        return;
    }
    const sb = await waitForSupabase(12000);
    if (!sb) {
      alert("Koneksi ke server GenZForex terputus saat memproses login. Silakan muat ulang halaman.");
      return;
    }

    try { sessionStorage.removeItem("gfx_manual_logout"); } catch (_) {}
    const { error } = await sb.auth.signInWithIdToken({
      provider: "google",
      token: idToken,
    });

    if (error) {
      console.error("[AuthLogin] signInWithIdToken gagal:", error);
      alert("Gagal menyelesaikan login Google: " + error.message);
      return;
    }

    window.location.replace(getRedirectUrl());
  }

  function clearAllAuthStorage() {
    try {
      localStorage.removeItem(OLD_CACHE_KEY);
      Object.keys(localStorage).forEach((key) => {
        if (/supabase|sb-|genz|gfx|auth|token|user|session|vip|dev|gf_active_plan|gf_welcome_username|gf_username|trader_username|^username$/i.test(key)) {
          localStorage.removeItem(key);
        }
      });
      sessionStorage.clear();
      sessionStorage.setItem("gfx_manual_logout", "1");
    } catch (_) {}
  }

  function openLoginScreen() {
    if (typeof window.lockApp === "function") return window.lockApp();
    if (typeof window.openAuthModal === "function") return window.openAuthModal();
    if (typeof window.openLoginModal === "function") return window.openLoginModal();
    if (typeof window.showLoginModal === "function") return window.showLoginModal();

    const modal = document.querySelector(
      "#auth-modal, #login-modal, #authModal, #loginModal, [data-modal='auth'], [data-modal='login']"
    );
    if (modal) {
      modal.style.display = "flex";
      modal.classList.remove("hidden", "d-none");
      return;
    }

    const triggerBtn = Array.from(document.querySelectorAll("button, a")).find((el) =>
      /free 7 hari|masuk|login/i.test((el.textContent || "").trim())
    );
    if (triggerBtn) triggerBtn.click();
  }

  async function handleLogoutClick(e) {
    const btn = e.target.closest("button, a, [role='button']");
    if (!btn) return;
    const text = (btn.textContent || "").trim();
    if (!/^keluar$/i.test(text)) return;

    e.preventDefault();
    e.stopImmediatePropagation();

    btn.textContent = "KELUAR...";
    btn.style.opacity = "0.7";

    const sb = getSbClient();
    if (sb?.auth) {
      try {
        await sb.auth.signOut({ scope: "local" });
      } catch (_) {}
    }

    clearAllAuthStorage();
    if (typeof window.lockApp === "function") window.lockApp();

    document.querySelectorAll("div, span, p").forEach((el) => {
      if (el.children.length === 0 && /akun:\s*anjas/i.test(el.textContent || "")) {
        el.textContent = "Akses: Free 7 Hari / Dev";
      }
    });

    btn.textContent = "FREE 7 HARI";
    btn.style.opacity = "1";

    setTimeout(openLoginScreen, 150);
  }

  async function onGoogleButtonClick(e) {
    const targetBtn = e.target.closest("button, a, [role='button']");
    if (!targetBtn) return;
    const label = (targetBtn.textContent || "").trim();
    if (!/continue with google|masuk dengan google|login google/i.test(label)) return;

    e.preventDefault();
    e.stopImmediatePropagation();
    try { sessionStorage.removeItem("gfx_manual_logout"); } catch (_) {}

    const origHTML = targetBtn.innerHTML;
    targetBtn.style.opacity = "0.75";
    targetBtn.style.pointerEvents = "none";
    targetBtn.innerHTML = "<span>Membuka akun Google GenZForex...</span>";

    const sb = await waitForSupabase();
    if (!sb) {
      targetBtn.style.opacity = "1";
      targetBtn.style.pointerEvents = "auto";
      targetBtn.innerHTML = origHTML;
      alert("Server GenZForex belum merespons. Periksa koneksi lalu ketuk sekali lagi.");
      return;
    }

    const clientId = await fetchValidGoogleClientId(sb);
    if (clientId) {
      const state = createOAuthToken();
      const nonce = createOAuthToken();
      let oauthStored = false;
      try {
          sessionStorage.setItem(OAUTH_STATE_KEY, state);
          sessionStorage.setItem(OAUTH_NONCE_KEY, nonce);
          oauthStored = true;
      } catch (_) {}
      if (oauthStored) {
          const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
          authUrl.searchParams.set("client_id", clientId);
          authUrl.searchParams.set("redirect_uri", getRedirectUrl());
          authUrl.searchParams.set("response_type", "id_token");
          authUrl.searchParams.set("scope", "openid email profile");
          authUrl.searchParams.set("state", state);
          authUrl.searchParams.set("nonce", nonce);
          authUrl.searchParams.set("prompt", "select_account");
          window.location.assign(authUrl.toString());
          return;
      }
    }

    await sb.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: getRedirectUrl(),
        queryParams: { prompt: "select_account" },
      },
    });
  }

  function patchSupabaseNotReadyToast() {
    const observer = new MutationObserver(() => {
      document.querySelectorAll("div, span, p").forEach((el) => {
        if (el.children.length === 0 && /supabase belum siap/i.test(el.textContent || "")) {
          el.textContent = "Menyiapkan koneksi GenZForex...";
          el.style.background = "rgba(16, 185, 129, 0.2)";
          el.style.color = "#34d399";
          waitForSupabase().then((sb) => {
            if (sb) el.style.display = "none";
          });
        }
      });
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function init() {
    try { localStorage.removeItem(OLD_CACHE_KEY); } catch (_) {}
    completeGoogleRedirectLogin();
    document.addEventListener("click", handleLogoutClick, true);
    document.addEventListener("click", onGoogleButtonClick, true);
    patchSupabaseNotReadyToast();
    waitForSupabase();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
