(() => {
  "use strict";

  const SITE_URL = "https://www.officialzainstore.my.id/";
  let gsiScriptPromise = null;
  let cachedClientId = "";

  function cleanId(val) {
    return String(val || "").replace(/\s+/g, "").trim();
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

  async function waitForSupabase(maxMs = 8000) {
    const start = Date.now();
    while (Date.now() - start < maxMs) {
      const client = getSbClient();
      if (client) return client;
      await new Promise((r) => setTimeout(r, 150));
    }
    return null;
  }

  async function fetchGoogleClientId(sb) {
    if (cachedClientId) return cachedClientId;
    if (window.GOOGLE_CLIENT_ID) {
      cachedClientId = cleanId(window.GOOGLE_CLIENT_ID);
      return cachedClientId;
    }
    try {
      const { data } = await sb
        .from("ai_keys")
        .select("api_key")
        .eq("id", "google_client_id")
        .maybeSingle();
      if (data?.api_key) {
        cachedClientId = cleanId(data.api_key);
        window.GOOGLE_CLIENT_ID = cachedClientId;
        return cachedClientId;
      }
    } catch (_) {}
    return "";
  }

  function ensureGsiScript() {
    if (window.google?.accounts?.id) return Promise.resolve(true);
    if (gsiScriptPromise) return gsiScriptPromise;

    gsiScriptPromise = new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(Boolean(window.google?.accounts?.id));
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
    return gsiScriptPromise;
  }

  function clearAllAuthStorage() {
    try {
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

    document.querySelectorAll("div, span, p").forEach((el) => {
      if (el.children.length === 0 && /akun:\s*anjas/i.test(el.textContent || "")) {
        el.textContent = "Akses: Free 7 Hari / Dev";
      }
    });

    btn.textContent = "FREE 7 HARI";
    btn.style.opacity = "1";

    setTimeout(openLoginScreen, 150);
  }

  async function mountGoogleOverlayOnButton(btn) {
    if (!btn || btn.dataset.gfxGsiMounted === "1") return;
    btn.dataset.gfxGsiMounted = "1";

    const sb = await waitForSupabase();
    if (!sb) return;

    const clientId = await fetchGoogleClientId(sb);
    const loaded = await ensureGsiScript();
    if (!clientId || !loaded) return;

    window.google.accounts.id.initialize({
      client_id: clientId,
      ux_mode: "popup",
      auto_select: false,
      callback: async (response) => {
        if (!response?.credential) return;
        sessionStorage.removeItem("gfx_manual_logout");
        const { error } = await sb.auth.signInWithIdToken({
          provider: "google",
          token: response.credential,
        });
        if (error) {
          alert("Gagal memverifikasi akun Google: " + error.message);
        } else {
          window.location.replace(SITE_URL);
        }
      },
    });

    const computedPos = window.getComputedStyle(btn).position;
    if (computedPos === "static") {
      btn.style.position = "relative";
    }
    btn.style.overflow = "hidden";

    const overlay = document.createElement("div");
    overlay.style.cssText =
      "position:absolute;inset:0;opacity:0.01;z-index:20;display:flex;align-items:center;justify-content:center;cursor:pointer;";
    btn.appendChild(overlay);

    const btnWidth = Math.max(btn.offsetWidth || 280, 240);
    window.google.accounts.id.renderButton(overlay, {
      type: "standard",
      theme: "outline",
      size: "large",
      width: btnWidth,
    });
  }

  function scanAndMountGoogleButtons() {
    document.querySelectorAll("button, a, [role='button']").forEach((el) => {
      const label = (el.textContent || "").trim();
      if (/continue with google|masuk dengan google|login google/i.test(label)) {
        mountGoogleOverlayOnButton(el);
      }
    });
  }

  async function fallbackGoogleClick(e) {
    const targetBtn = e.target.closest("button, a, [role='button']");
    if (!targetBtn) return;
    const label = (targetBtn.textContent || "").trim();
    if (!/continue with google|masuk dengan google|login google/i.test(label)) return;

    // Jika overlay resmi Google sudah terpasang, biarkan klik diteruskan ke iframe Google
    if (targetBtn.dataset.gfxGsiMounted === "1" && targetBtn.querySelector("iframe")) {
      return;
    }

    e.preventDefault();
    e.stopImmediatePropagation();

    const sb = await waitForSupabase();
    if (!sb) {
      alert("Server GenZForex belum merespons. Periksa koneksi lalu ketuk sekali lagi.");
      return;
    }

    await sb.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: SITE_URL,
        queryParams: { prompt: "select_account" },
      },
    });
  }

  function patchSupabaseNotReadyToast() {
    const observer = new MutationObserver(() => {
      scanAndMountGoogleButtons();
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
    document.addEventListener("click", handleLogoutClick, true);
    document.addEventListener("click", fallbackGoogleClick, true);
    patchSupabaseNotReadyToast();
    scanAndMountGoogleButtons();
    waitForSupabase().then(() => scanAndMountGoogleButtons());
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
