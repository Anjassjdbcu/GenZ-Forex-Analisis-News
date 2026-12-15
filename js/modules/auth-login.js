(() => {
  "use strict";

  const OLD_CACHE_KEY = "gfx_google_client_id_cache";

  function cleanId(val) {
    return String(val || "").replace(/\s+/g, "").trim();
  }

  function getRedirectUrl() {
    if (/officialzainstore\.my\.id$/i.test(window.location.hostname)) {
      return window.location.origin + "/";
    }
    return "https://www.zainstore.my.id/";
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

  async function completeGoogleRedirectLogin() {
    const idToken = extractIdTokenFromHash();
    if (!idToken) return;
    try {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch (_) {}

    if (window.GenzDB?.init && !window.GenzDB?.sb) {
      try { window.GenzDB.init(); } catch (_) {}
    }
    const sb = window.GenzDB?.sb || (await waitForSupabase(12000));
    if (!sb) {
      alert("Koneksi ke server GenZForex terputus saat memproses login. Silakan muat ulang halaman.");
      return;
    }

    let savedNonce = "";
    try {
      savedNonce = sessionStorage.getItem("gfx_google_nonce") || "";
      sessionStorage.removeItem("gfx_google_nonce");
      sessionStorage.removeItem("gfx_manual_logout");
    } catch (_) {}

    const tokenPayload = { provider: "google", token: idToken };
    if (savedNonce) tokenPayload.nonce = savedNonce;

    const { data, error } = await sb.auth.signInWithIdToken(tokenPayload);

    if (error) {
      console.error("[AuthLogin] signInWithIdToken gagal:", error);
      alert("Gagal menyelesaikan login Google: " + error.message);
      return;
    }

    const user = data?.session?.user || data?.user;
    if (user && typeof window.unlockApp === "function") {
      let prof = null;
      if (window.GenzDB?.getProfile) {
        try { prof = await window.GenzDB.getProfile(); } catch (_) {}
      }
      window.unlockApp(prof || {
        id: user.id,
        email: user.email,
        username: (user.email || "user").split("@")[0],
        role: "trial",
        trial_expires_at: new Date(Date.now() + 7 * 86400000).toISOString(),
      });
      return;
    }

    window.location.replace(getRedirectUrl());
  }

  function clearAllAuthStorage() {
    try {
      localStorage.removeItem(OLD_CACHE_KEY);
      Object.keys(localStorage).forEach((key) => {
        if (/supabase|sb-|genz|gfx|auth|token|user|session|vip|dev/i.test(key)) {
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
    sessionStorage.removeItem("gfx_manual_logout");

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
      const nonce = Math.random().toString(36).slice(2) + Date.now().toString(36);
      try { sessionStorage.setItem("gfx_google_nonce", nonce); } catch (_) {}
      const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
      authUrl.searchParams.set("client_id", clientId);
      authUrl.searchParams.set("redirect_uri", getRedirectUrl());
      authUrl.searchParams.set("response_type", "id_token");
      authUrl.searchParams.set("scope", "openid email profile");
      authUrl.searchParams.set("nonce", nonce);
      authUrl.searchParams.set("prompt", "select_account");
      window.location.assign(authUrl.toString());
      return;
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
