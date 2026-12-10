/* === GENZ FOREX - SUPABASE 6-DIGIT EMAIL OTP AUTH === */
(() => {
  "use strict";

  const SUPABASE_URL = "https://htrlvprxnpdypjuzfata.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T";
  const MODAL_ID = "gfxc-otp-auth-modal";
  const BTN_ID = "gfxc-header-auth-btn";

  let sbClient = null;
  let activeEmail = "";
  let resendTimer = null;
  let resendSeconds = 0;

  function loadSupabaseSdk() {
    return new Promise((resolve, reject) => {
      if (window.supabase && typeof window.supabase.createClient === "function") {
        return resolve(window.supabase);
      }
      const existing = document.querySelector('script[data-gfxc-sb-sdk="1"]');
      if (existing) {
        existing.addEventListener("load", () => resolve(window.supabase));
        existing.addEventListener("error", reject);
        return;
      }
      const s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
      s.async = true;
      s.setAttribute("data-gfxc-sb-sdk", "1");
      s.onload = () => resolve(window.supabase);
      s.onerror = () => reject(new Error("Gagal memuat SDK Supabase."));
      document.head.appendChild(s);
    });
  }

  async function getClient() {
    if (sbClient) return sbClient;
    const sdk = await loadSupabaseSdk();
    sbClient = sdk.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
    return sbClient;
  }

  function injectStyles() {
    if (document.getElementById("gfxc-otp-auth-style")) return;
    const style = document.createElement("style");
    style.id = "gfxc-otp-auth-style";
    style.textContent = `
      #${BTN_ID} {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        height: 32px;
        padding: 0 11px;
        margin-left: auto;
        margin-right: 8px;
        border-radius: 999px;
        border: 1px solid rgba(16, 185, 129, 0.42);
        background: rgba(16, 185, 129, 0.14);
        color: #6ee7b7;
        font-size: 11.5px;
        font-weight: 700;
        letter-spacing: 0.2px;
        white-space: nowrap;
        cursor: pointer;
        flex-shrink: 0;
        font-variant-numeric: tabular-nums;
      }
      #${BTN_ID}.is-logged-in {
        border-color: rgba(52, 211, 153, 0.6);
        background: rgba(16, 185, 129, 0.22);
        color: #ecfdf5;
      }
      #${MODAL_ID} {
        position: fixed;
        inset: 0;
        z-index: 99999;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 16px;
        background: rgba(3, 7, 18, 0.8);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-sizing: border-box;
      }
      #${MODAL_ID}.open {
        display: flex;
      }
      #${MODAL_ID} * {
        box-sizing: border-box;
      }
      .gfxc-otp-card {
        width: 100%;
        max-width: 368px;
        padding: 22px 18px;
        border-radius: 18px;
        background: #0b111e;
        border: 1px solid rgba(16, 185, 129, 0.3);
        color: #f8fafc;
        box-shadow: 0 22px 48px rgba(0, 0, 0, 0.65);
        font-variant-numeric: tabular-nums;
      }
      .gfxc-otp-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 10px;
      }
      .gfxc-otp-pill {
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 700;
        color: #34d399;
        background: rgba(16, 185, 129, 0.12);
        border: 1px solid rgba(16, 185, 129, 0.3);
      }
      .gfxc-otp-close {
        width: 34px;
        height: 34px;
        border-radius: 999px;
        border: 1px solid #1e293b;
        background: #111827;
        color: #94a3b8;
        font-size: 18px;
        line-height: 1;
        cursor: pointer;
      }
      .gfxc-otp-title {
        margin: 0 0 6px;
        font-size: 18px;
        font-weight: 700;
      }
      .gfxc-otp-sub {
        margin: 0 0 16px;
        font-size: 12.5px;
        color: #94a3b8;
        line-height: 1.45;
      }
      .gfxc-otp-input {
        width: 100%;
        height: 46px;
        padding: 0 14px;
        border-radius: 11px;
        border: 1px solid #263247;
        background: #121b2d;
        color: #ffffff;
        font-size: 14px;
        margin-bottom: 12px;
        outline: none;
      }
      .gfxc-otp-input:focus {
        border-color: #10b981;
      }
      .gfxc-otp-grid {
        display: grid;
        grid-template-columns: repeat(6, 1fr);
        gap: 7px;
        margin: 12px 0 14px;
      }
      .gfxc-otp-digit {
        width: 100%;
        height: 48px;
        text-align: center;
        font-size: 20px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
        border-radius: 10px;
        border: 1px solid #263247;
        background: #121b2d;
        color: #ffffff;
        outline: none;
      }
      .gfxc-otp-digit:focus {
        border-color: #10b981;
        background: #16233b;
      }
      .gfxc-otp-submit {
        width: 100%;
        height: 44px;
        border: none;
        border-radius: 11px;
        background: #10b981;
        color: #042f2e;
        font-size: 13.5px;
        font-weight: 700;
        cursor: pointer;
      }
      .gfxc-otp-submit:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
      .gfxc-otp-secondary {
        width: 100%;
        height: 40px;
        margin-top: 9px;
        border-radius: 10px;
        border: 1px solid #243044;
        background: transparent;
        color: #94a3b8;
        font-size: 12px;
        cursor: pointer;
      }
      .gfxc-otp-status {
        margin-top: 12px;
        font-size: 12px;
        line-height: 1.45;
        min-height: 16px;
      }
    `;
    document.head.appendChild(style);
  }

  function buildModal() {
    if (document.getElementById(MODAL_ID)) return;
    const modal = document.createElement("div");
    modal.id = MODAL_ID;
    modal.innerHTML = `
      <div class="gfxc-otp-card" role="dialog" aria-modal="true" aria-labelledby="gfxc-otp-heading">
        <div class="gfxc-otp-top">
          <span class="gfxc-otp-pill">AKUN GENZ FOREX</span>
          <button type="button" class="gfxc-otp-close" id="gfxc-otp-close-btn" aria-label="Tutup">&times;</button>
        </div>
        <h3 class="gfxc-otp-title" id="gfxc-otp-heading">Masuk / Daftar Akun</h3>
        <p class="gfxc-otp-sub" id="gfxc-otp-desc">Masukkan email aktif untuk menerima kode verifikasi OTP 6 digit.</p>

        <div id="gfxc-otp-step-email">
          <input id="gfxc-otp-email" class="gfxc-otp-input" type="email" autocomplete="email" placeholder="nama@gmail.com" />
          <button id="gfxc-otp-send-btn" class="gfxc-otp-submit" type="button">Kirim Kode OTP</button>
        </div>

        <div id="gfxc-otp-step-code" style="display:none;">
          <div class="gfxc-otp-grid">
            <input class="gfxc-otp-digit" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="1" />
            <input class="gfxc-otp-digit" type="text" inputmode="numeric" maxlength="1" />
            <input class="gfxc-otp-digit" type="text" inputmode="numeric" maxlength="1" />
            <input class="gfxc-otp-digit" type="text" inputmode="numeric" maxlength="1" />
            <input class="gfxc-otp-digit" type="text" inputmode="numeric" maxlength="1" />
            <input class="gfxc-otp-digit" type="text" inputmode="numeric" maxlength="1" />
          </div>
          <button id="gfxc-otp-verify-btn" class="gfxc-otp-submit" type="button">Verifikasi 6 Digit OTP</button>
          <button id="gfxc-otp-resend-btn" class="gfxc-otp-secondary" type="button">Kirim Ulang Kode</button>
          <button id="gfxc-otp-change-btn" class="gfxc-otp-secondary" type="button">Ganti Alamat Email</button>
        </div>

        <div id="gfxc-otp-step-user" style="display:none;">
          <div style="padding:12px;border-radius:11px;background:#111827;border:1px solid #1f2937;margin-bottom:12px;">
            <div style="font-size:11px;color:#94a3b8;margin-bottom:3px;">Email Terverifikasi</div>
            <div id="gfxc-otp-user-email" style="font-size:13.5px;font-weight:700;color:#34d399;word-break:break-all;"></div>
          </div>
          <button id="gfxc-otp-logout-btn" class="gfxc-otp-secondary" style="color:#fca5a5;border-color:rgba(248,113,113,0.35);" type="button">Keluar Akun</button>
        </div>

        <div id="gfxc-otp-msg" class="gfxc-otp-status"></div>
      </div>
    `;
    document.body.appendChild(modal);

    const closeBtn = document.getElementById("gfxc-otp-close-btn");
    const emailInput = document.getElementById("gfxc-otp-email");
    const sendBtn = document.getElementById("gfxc-otp-send-btn");
    const verifyBtn = document.getElementById("gfxc-otp-verify-btn");
    const resendBtn = document.getElementById("gfxc-otp-resend-btn");
    const changeBtn = document.getElementById("gfxc-otp-change-btn");
    const logoutBtn = document.getElementById("gfxc-otp-logout-btn");
    const boxes = Array.from(modal.querySelectorAll(".gfxc-otp-digit"));

    closeBtn.addEventListener("click", () => modal.classList.remove("open"));
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("open");
    });

    boxes.forEach((box, idx) => {
      box.addEventListener("input", (e) => {
        const clean = e.target.value.replace(/\D/g, "");
        if (clean.length > 1) {
          clean.slice(0, 6).split("").forEach((ch, i) => {
            if (boxes[i]) boxes[i].value = ch;
          });
          boxes[Math.min(clean.length, 6) - 1].focus();
          return;
        }
        e.target.value = clean.slice(0, 1);
        if (e.target.value && idx < boxes.length - 1) boxes[idx + 1].focus();
      });
      box.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !e.target.value && idx > 0) boxes[idx - 1].focus();
      });
      box.addEventListener("paste", (e) => {
        const pasted = ((e.clipboardData || window.clipboardData).getData("text") || "")
          .replace(/\D/g, "")
          .slice(0, 6);
        if (pasted.length === 6) {
          e.preventDefault();
          boxes.forEach((b, i) => (b.value = pasted[i] || ""));
          boxes[5].focus();
        }
      });
    });

    sendBtn.addEventListener("click", () => sendOtpCode(emailInput.value));
    resendBtn.addEventListener("click", () => sendOtpCode(activeEmail));
    changeBtn.addEventListener("click", () => {
      showStep("email");
      setStatus("", true);
    });
    verifyBtn.addEventListener("click", () => {
      const token = boxes.map((b) => b.value).join("");
      verifyOtpCode(token);
    });
    logoutBtn.addEventListener("click", async () => {
      try {
        const sb = await getClient();
        await sb.auth.signOut();
        updateAuthTrigger(null);
        showStep("email");
        setStatus("Anda telah keluar dari akun.", true);
      } catch (err) {
        setStatus(err.message, false);
      }
    });
  }

  function setStatus(text, ok) {
    const el = document.getElementById("gfxc-otp-msg");
    if (!el) return;
    el.style.color = ok ? "#34d399" : "#f87171";
    el.textContent = text;
  }

  function showStep(step) {
    const stepEmail = document.getElementById("gfxc-otp-step-email");
    const stepCode = document.getElementById("gfxc-otp-step-code");
    const stepUser = document.getElementById("gfxc-otp-step-user");
    const heading = document.getElementById("gfxc-otp-heading");
    const desc = document.getElementById("gfxc-otp-desc");
    if (!stepEmail || !stepCode || !stepUser) return;

    stepEmail.style.display = step === "email" ? "block" : "none";
    stepCode.style.display = step === "code" ? "block" : "none";
    stepUser.style.display = step === "user" ? "block" : "none";

    if (step === "email") {
      heading.textContent = "Masuk / Daftar Akun";
      desc.textContent = "Masukkan email aktif untuk menerima kode verifikasi OTP 6 digit.";
    } else if (step === "code") {
      heading.textContent = "Masukkan Kode OTP";
      desc.textContent = "Kode 6 digit telah dikirim ke " + activeEmail + ".";
    } else if (step === "user") {
      heading.textContent = "Status Akun Aktif";
      desc.textContent = "Sesi akun Anda telah terverifikasi via OTP email.";
    }
  }

  function startResendCooldown() {
    const btn = document.getElementById("gfxc-otp-resend-btn");
    if (!btn) return;
    if (resendTimer) clearInterval(resendTimer);
    resendSeconds = 60;
    btn.disabled = true;
    btn.textContent = "Kirim Ulang (" + resendSeconds + "d)";
    resendTimer = setInterval(() => {
      resendSeconds -= 1;
      if (resendSeconds <= 0) {
        clearInterval(resendTimer);
        btn.disabled = false;
        btn.textContent = "Kirim Ulang Kode";
      } else {
        btn.textContent = "Kirim Ulang (" + resendSeconds + "d)";
      }
    }, 1000);
  }

  async function sendOtpCode(rawEmail) {
    const email = String(rawEmail || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setStatus("Masukkan alamat email yang valid.", false);
      return;
    }
    const sendBtn = document.getElementById("gfxc-otp-send-btn");
    if (sendBtn) sendBtn.disabled = true;
    setStatus("Mengirim kode OTP 6 digit ke email...", true);

    try {
      const sb = await getClient();
      const { error } = await sb.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true },
      });
      if (error) throw error;

      activeEmail = email;
      showStep("code");
      startResendCooldown();
      const boxes = document.querySelectorAll(".gfxc-otp-digit");
      boxes.forEach((b) => (b.value = ""));
      if (boxes[0]) boxes[0].focus();
      setStatus("Kode OTP terkirim. Periksa kotak masuk atau folder Spam.", true);
    } catch (err) {
      setStatus("Gagal mengirim OTP: " + (err.message || "Periksa pengaturan SMTP Supabase."), false);
    } finally {
      if (sendBtn) sendBtn.disabled = false;
    }
  }

  async function verifyOtpCode(token) {
    const cleanToken = String(token || "").replace(/\D/g, "");
    if (cleanToken.length !== 6) {
      setStatus("Isi lengkap 6 digit angka OTP.", false);
      return;
    }
    const verifyBtn = document.getElementById("gfxc-otp-verify-btn");
    if (verifyBtn) verifyBtn.disabled = true;
    setStatus("Memverifikasi kode OTP...", true);

    try {
      const sb = await getClient();
      let res = await sb.auth.verifyOtp({
        email: activeEmail,
        token: cleanToken,
        type: "email",
      });
      if (res.error) {
        res = await sb.auth.verifyOtp({
          email: activeEmail,
          token: cleanToken,
          type: "signup",
        });
      }
      if (res.error) throw res.error;

      const userEmail = (res.data && res.data.user && res.data.user.email) || activeEmail;
      updateAuthTrigger(userEmail);
      const userEmailEl = document.getElementById("gfxc-otp-user-email");
      if (userEmailEl) userEmailEl.textContent = userEmail;
      showStep("user");
      setStatus("Verifikasi berhasil! Akun aktif.", true);
    } catch (_) {
      setStatus("Kode OTP salah atau sudah kedaluwarsa.", false);
    } finally {
      if (verifyBtn) verifyBtn.disabled = false;
    }
  }

  function updateAuthTrigger(email) {
    const btn = document.getElementById(BTN_ID);
    if (!btn) return;
    if (email) {
      const shortName = email.split("@")[0].slice(0, 10);
      btn.classList.add("is-logged-in");
      btn.textContent = shortName;
      btn.title = "Login sebagai " + email;
    } else {
      btn.classList.remove("is-logged-in");
      btn.textContent = "Masuk";
      btn.title = "Masuk / Daftar dengan OTP Email";
    }
  }

  function mountHeaderButton() {
    if (document.getElementById(BTN_ID)) return;
    const header = document.querySelector("header, .app-header, .top-header, #appHeader");
    if (!header) return;
    const btn = document.createElement("button");
    btn.id = BTN_ID;
    btn.type = "button";
    btn.textContent = "Masuk";
    btn.addEventListener("click", openGfxcOtpModal);

    const themeGroup = header.querySelector(".theme-switcher, #themeSwitcher, [data-theme-toggle]");
    if (themeGroup && themeGroup.parentElement) {
      themeGroup.parentElement.insertBefore(btn, themeGroup);
    } else {
      header.appendChild(btn);
    }
  }

  async function openGfxcOtpModal() {
    injectStyles();
    buildModal();
    const modal = document.getElementById(MODAL_ID);
    modal.classList.add("open");
    setStatus("", true);

    try {
      const sb = await getClient();
      const { data } = await sb.auth.getSession();
      const user = data && data.session && data.session.user;
      if (user && user.email) {
        const userEmailEl = document.getElementById("gfxc-otp-user-email");
        if (userEmailEl) userEmailEl.textContent = user.email;
        showStep("user");
      } else {
        showStep(activeEmail ? "code" : "email");
      }
    } catch (_) {
      showStep("email");
    }
  }

  window.openGfxcOtpModal = openGfxcOtpModal;

  async function init() {
    injectStyles();
    buildModal();
    mountHeaderButton();
    try {
      const sb = await getClient();
      const { data } = await sb.auth.getSession();
      const user = data && data.session && data.session.user;
      updateAuthTrigger(user ? user.email : null);
    } catch (_) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
