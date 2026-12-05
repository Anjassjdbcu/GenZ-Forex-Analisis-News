(() => {
  "use strict";

  const SITE_URL = "https://www.officialzainstore.my.id/";
  const FALLBACK_GOOGLE_CLIENT_ID = "947041316202-o632mrohib8cfgamg1b2crqh78t6dd0.apps.googleusercontent.com";
  let gsiReady = false;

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

  async function fetchGoogleClientId(sb) {
    if (window.GOOGLE_CLIENT_ID) return window.GOOGLE_CLIENT_ID;
    try {
      const { data } = await sb
        .from("ai_keys")
        .select("api_key")
        .eq("id", "google_client_id")
        .maybeSingle();
      if (data?.api_key) {
        window.GOOGLE_CLIENT_ID = data.api_key.trim();
        return window.GOOGLE_CLIENT_ID;
      }
    } catch (_) {}
    return FALLBACK_GOOGLE_CLIENT_ID;
  }

  function ensureGsiScript() {
    return new Promise((resolve) => {
      if (gsiReady || window.google?.accounts?.id) {
        gsiReady = true;
        return resolve(true);
      }
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => {
        gsiReady = true;
        resolve(true);
      };
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
  }

  function triggerGsiPopup(clientId, sb, restoreBtn) {
    window.google.accounts.id.disableAutoSelect();
    window.google.accounts.id.initialize({
      client_id: clientId,
      auto_select: false,
      ux_mode: "popup",
      callback: async (response) => {
        if (!response?.credential) {
          restoreBtn();
          return;
        }
        sessionStorage.removeItem("gfx_manual_logout");
        const { error } = await sb.auth.signInWithIdToken({
          provider: "google",
          token: response.credential,
        });
        if (error) {
          await sb.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: SITE_URL },
          });
        } else {
          window.location.replace(SITE_URL);
        }
      },
    });

    let hiddenWrap = document.getElementById("gfx-gsi-hidden-btn");
    if (!hiddenWrap) {
      hiddenWrap = document.createElement("div");
      hiddenWrap.id = "gfx-gsi-hidden-btn";
      hiddenWrap.style.cssText = "position:fixed;left:-9999px;top:-9999px;opacity:0;pointer-events:none;";
      document.body.appendChild(hiddenWrap);
    }
    hiddenWrap.innerHTML = "";
    window.google.accounts.id.renderButton(hiddenWrap, {
      type: "standard",
      size: "large",
    });

    const gsiBtn = hiddenWrap.querySelector("div[role='button'], iframe");
    if (gsiBtn) {
      restoreBtn();
      gsiBtn.click();
      return;
    }

    window.google.accounts.id.prompt((notification) => {
      if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
        sb.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: SITE_URL },
        });
      } else {
        restoreBtn();
      }
    });
  }

  async function onGoogleButtonClick(e) {
    const targetBtn = e.target.closest("button, a, [role='button']");
    if (!targetBtn) return;
    const label = (targetBtn.textContent || "").trim();
    if (!/continue with google|masuk dengan google|login google/i.test(label)) return;

    e.preventDefault();
    e.stopImmediatePropagation();
    sessionStorage.removeItem("gfx_manual_logout");

    const originalHTML = targetBtn.innerHTML;
    const restoreBtn = () => {
      targetBtn.style.opacity = "1";
      targetBtn.style.pointerEvents = "auto";
      targetBtn.innerHTML = originalHTML;
    };

    targetBtn.style.opacity = "0.75";
    targetBtn.style.pointerEvents = "none";
    targetBtn.innerHTML = "<span>Menghubungkan ke GenZForex...</span>";

    const sb = await waitForSupabase();
    if (!sb) {
      restoreBtn();
      alert("Server GenZForex belum merespons. Periksa koneksi lalu ketuk sekali lagi.");
      return;
    }

    const clientId = await fetchGoogleClientId(sb);
    const loaded = await ensureGsiScript();

    if (clientId && loaded && window.google?.accounts?.id) {
      triggerGsiPopup(clientId, sb, restoreBtn);
      return;
    }

    await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: SITE_URL },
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
