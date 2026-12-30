(function () {
  let authMode = 'signin';
  let otpPendingEmail = '';
  let otpPendingType = 'email';
  let otpResendSec = 0;
  let otpResendTimer = null;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  function hideAuthToast() {
  const el = document.getElementById('genzAuthToast');
  if (!el) return;
  clearTimeout(el._t);
  el.style.opacity = '0';
}

function showAuthToast(msg, isError = false) {
  let el = document.getElementById('genzAuthToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'genzAuthToast';
    el.style.cssText = 'position:fixed;top:max(12px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:10002;max-width:min(92vw,420px);padding:10px 16px;border-radius:14px;font-size:12px;font-weight:600;line-height:1.35;text-align:center;pointer-events:none;backdrop-filter:blur(16px);box-shadow:0 12px 32px rgba(0,0,0,0.4);transition:opacity .25s ease;';
    document.body.appendChild(el);
  }
  el.setAttribute('role', isError ? 'alert' : 'status');
  el.style.background = isError ? 'rgba(220,38,38,0.95)' : 'rgba(15,23,42,0.95)';
  el.style.color = '#fff';
  el.style.border = isError ? '1px solid rgba(254,202,202,0.45)' : '1px solid rgba(56,189,248,0.5)';
  el.textContent = msg;
  el.style.opacity = '1';
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.style.opacity = '0'; }, 3800);
}

  function injectAuthStyles() {
    if (document.getElementById('genzAuthStyles')) return;
    const st = document.createElement('style');
    st.id = 'genzAuthStyles';
    st.textContent = `
      #genzAuthGate.hidden { display: none !important; }
      .auth-otp-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 7px; margin: 10px 0 14px; }
      .auth-otp-digit { width: 100%; height: 48px; text-align: center; font-size: 20px; font-weight: 700; font-variant-numeric: tabular-nums; border-radius: 12px; border: 1px solid rgba(148,163,184,0.3); background: rgba(15,23,42,0.85); color: #fff; outline: none; }
      .auth-otp-digit:focus { border-color: #38bdf8; }
      .auth-otp-alt-btn { width: 100%; padding: 10px 12px; border-radius: 12px; border: 1px solid rgba(56,189,248,0.35); background: rgba(56,189,248,0.1); color: #7dd3fc; font-size: 12.5px; font-weight: 600; cursor: pointer; }
      #genzAuthGate {
        position: fixed;
        inset: 0;
        z-index: 9990;
        overflow-y: auto;
        padding: 24px 16px 36px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--bg-main, #070b14);
        backdrop-filter: blur(22px);
      }
      #genzAuthGate.hidden { display: none !important; }
      .auth-shell { width: 100%; max-width: 400px; }
      .auth-oauth-btn {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        padding: 11px 14px;
        border-radius: 12px;
        font-size: 13px;
        font-weight: 600;
        border: 1px solid rgba(148,163,184,0.28);
        background: rgba(255,255,255,0.06);
        color: var(--text-main, #f8fafc);
        transition: transform .15s ease, background .15s ease;
      }
      .auth-oauth-btn:active { transform: scale(0.985); }
      .auth-quick-card {
        width: 100%;
        padding: 10px 12px;
        border-radius: 13px;
        border: 1px solid rgba(56,189,248,0.45);
        background: linear-gradient(135deg, rgba(14,165,233,0.18), rgba(99,102,241,0.18));
      }
      .auth-input {
        width: 100%;
        padding: 11px 13px;
        border-radius: 11px;
        font-size: 13px;
        border: 1px solid rgba(148,163,184,0.28);
        background: rgba(15,23,42,0.35);
        color: var(--text-main, #f8fafc);
        outline: none;
      }
      .auth-input:focus { border-color: #38bdf8; }
      .auth-submit-btn {
        width: 100%;
        padding: 12px;
        border-radius: 12px;
        font-size: 14px;
        font-weight: 700;
        color: #fff;
        background: linear-gradient(135deg, #2563eb, #3b82f6);
        box-shadow: 0 8px 20px rgba(37,99,235,0.35);
      }
    `;
    document.head.appendChild(st);
  }

  function renderAuthGate() {
    injectAuthStyles();
    let gate = document.getElementById('genzAuthGate');
    if (!gate) {
      gate = document.createElement('div');
      gate.id = 'genzAuthGate';
      document.body.appendChild(gate);
    }

    const isSignUp = authMode === 'signup';
    const savedAccounts = window.GenzDB ? window.GenzDB.getQuickAccounts() : [];

    const quickHtml = savedAccounts.length
      ? savedAccounts.map((acc) => {
        const prov = String(acc.provider || 'email').trim().toLowerCase();
        const isOauth = prov === 'google' || prov === 'facebook';
        const hasTrusted = !isOauth && Boolean(window.GenzDB && window.GenzDB.hasTrustedDevice && window.GenzDB.hasTrustedDevice(acc.email));
        const initChar = esc((String(acc.username || acc.email || 'G').trim()[0] || 'G').toUpperCase());
        const titleTxt = (isOauth || hasTrusted) ? 'Login Cepat' : 'Akun Tersimpan';
        const badgeTxt = isOauth ? '1x Tap' : (hasTrusted ? '2FA Langsung' : 'Sandi / OTP');
        const badgeStyle = (isOauth || hasTrusted)
          ? 'background:rgba(16,185,129,0.2);color:#34d399;'
          : 'background:rgba(56,189,248,0.16);color:#7dd3fc;';
        return `
        <div class="auth-quick-card flex items-center justify-between gap-2">
          <button type="button" data-quick-email="${esc(acc.email)}" data-no-auto-loading="1" class="flex-1 min-w-0 flex items-center gap-2.5 text-left">
            <span class="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-xs font-extrabold" style="background:rgba(56,189,248,0.28);color:#7dd3fc;">
              ${initChar}
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-xs font-extrabold truncate" style="color:var(--text-main)">${titleTxt} • ${esc(acc.username)}</span>
              <span class="block text-[11px] theme-muted truncate">${esc(acc.email)}</span>
            </span>
            <span data-quick-badge class="shrink-0 whitespace-nowrap px-2 py-0.5 rounded-md text-[10px] font-bold" style="${badgeStyle}">${badgeTxt}</span>
          </button>
          <button type="button" data-remove-quick="${esc(acc.email)}" data-no-auto-loading="1" title="Hapus akun tersimpan" class="px-2 py-1 text-xs theme-muted shrink-0">X</button>
        </div>
        `;
      }).join('')
      : `
          <button type="button" id="btnQuickEmpty" data-no-auto-loading="1" class="auth-quick-card flex items-center justify-between text-left opacity-85">
            <span class="flex items-center gap-2.5">
              <i data-lucide="zap" class="w-4 h-4" style="color:#38bdf8;"></i>
              <span>
                <span class="block text-xs font-bold" style="color:var(--text-main)">Login Langsung</span>
                <span class="block text-[10px] theme-muted">Otomatis aktif setelah akun terdaftar di perangkat ini</span>
              </span>
            </span>
            <span class="text-[10px] font-bold theme-muted">Siap</span>
          </button>
        `;

    gate.innerHTML = `
      <div class="auth-shell space-y-4">
        <div class="text-center space-y-1">
          <div class="text-[11px] font-bold uppercase tracking-widest" style="color:#38bdf8;">GenZ Forex Security</div>
          <h1 class="text-2xl font-extrabold tracking-tight" style="color:var(--text-main)">
            ${isSignUp ? 'Create your account' : 'Welcome back'}
          </h1>
          <p class="text-xs theme-muted">
            ${isSignUp ? 'Already have an account?' : "Don't have an account?"}
            <button type="button" id="btnToggleAuthMode" class="font-bold underline" style="color:#38bdf8;">
              ${isSignUp ? 'Sign in.' : 'Sign up.'}
            </button>
          </p>
        </div>

        <div class="wireframe-box space-y-3" style="padding:18px;">
          <!-- 1. GOOGLE -->
          <button type="button" data-oauth="google" class="auth-oauth-btn">
            <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"/><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"/><path fill="#FBBC05" d="M5.3 14.8c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L1.6 7.4C.6 9.4 0 11.6 0 14s.6 4.6 1.6 6.6l3.7-2.8z"/><path fill="#34A853" d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 20.4 7.4 23 12 23z"/></svg>
            <span>Continue with Google</span>
          </button>

          <!-- 2. LOGIN LANGSUNG (DI TENGAH ANTARA GOOGLE DAN FACEBOOK) -->
          <div class="space-y-1.5">
            ${quickHtml}
          </div>

          <!-- 3. FACEBOOK -->
          <button type="button" data-oauth="facebook" class="auth-oauth-btn">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="#1877F2"><path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.32l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07z"/></svg>
            <span>Continue with Facebook</span>
          </button>

          <!-- PEMISAH -->
          <div class="flex items-center gap-2 py-1">
            <div class="flex-1 h-px" style="background:rgba(148,163,184,0.25);"></div>
            <span class="text-[11px] theme-muted">Or continue with username/email</span>
            <div class="flex-1 h-px" style="background:rgba(148,163,184,0.25);"></div>
          </div>

          <!-- TOMBOL MASUK CEPAT VIA KODE OTP EMAIL -->
          ${authMode !== 'otp-verify' ? `
            <button type="button" id="btnSwitchEmailOtp" data-no-auto-loading="1" class="auth-otp-alt-btn">
              ${authMode === 'otp-request' ? 'Kembali ke Login Password' : 'Masuk / Daftar dengan Kode OTP Email (6 Digit)'}
            </button>
          ` : ''}

          ${authMode === 'otp-verify' ? `
            <div class="space-y-3">
              <div class="text-xs theme-muted" style="line-height:1.5;">
                Kode OTP 6 digit telah dikirim ke <strong style="color:#38bdf8;">${esc(otpPendingEmail)}</strong>. Periksa Kotak Masuk atau folder Spam.
              </div>
              <div class="auth-otp-grid">
                <input class="auth-otp-digit" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="1" />
                <input class="auth-otp-digit" type="text" inputmode="numeric" maxlength="1" />
                <input class="auth-otp-digit" type="text" inputmode="numeric" maxlength="1" />
                <input class="auth-otp-digit" type="text" inputmode="numeric" maxlength="1" />
                <input class="auth-otp-digit" type="text" inputmode="numeric" maxlength="1" />
                <input class="auth-otp-digit" type="text" inputmode="numeric" maxlength="1" />
              </div>
              <button type="button" id="btnVerifyOtpSubmit" class="auth-submit-btn">Verifikasi 6 Digit OTP</button>
              <div class="flex items-center justify-between gap-2 pt-1">
                <button type="button" id="btnResendOtp" class="text-xs font-medium underline" style="color:#38bdf8;">Kirim Ulang Kode</button>
                <button type="button" id="btnCancelOtp" class="text-xs theme-muted underline">Ganti Email / Kembali</button>
              </div>
            </div>
          ` : authMode === 'otp-request' ? `
            <form id="genzOtpRequestForm" class="space-y-3">
              <div class="space-y-1">
                <label class="block text-xs font-semibold">Alamat Email Aktif</label>
                <input id="authOtpEmailInput" type="email" required placeholder="nama@gmail.com" value="${esc(otpPendingEmail)}" class="auth-input" />
              </div>
              <p class="text-[11px] theme-muted">Kode verifikasi 6 digit akan dikirim langsung ke email kamu.</p>
              <button type="submit" id="btnSendOtpSubmit" class="auth-submit-btn">Kirim Kode OTP 6 Digit</button>
            </form>
          ` : `
          <!-- FORM EMAIL / USERNAME -->
          <form id="genzMainAuthForm" class="space-y-3">
            ${isSignUp ? `
              <div class="space-y-1">
                <label class="block text-xs font-semibold">Username</label>
                <input id="authUsername" type="text" required placeholder="Contoh: anjas_fx" class="auth-input" />
              </div>
            ` : ''}

            <div class="space-y-1">
              <label class="block text-xs font-semibold">${isSignUp ? 'Email address' : 'Username or email address'}</label>
              <input id="authIdentifier" type="${isSignUp ? 'email' : 'text'}" required placeholder="${isSignUp ? 'nama@email.com' : 'Username atau email'}" class="auth-input" />
            </div>

            <div class="space-y-1">
              <div class="flex items-center justify-between">
                <label class="block text-xs font-semibold">Password</label>
                <button type="button" id="btnTogglePass" class="text-xs font-semibold" style="color:#38bdf8;">Show</button>
              </div>
              <input id="authPassword" type="password" minlength="6" required placeholder="••••••••" class="auth-input" />
            </div>

            ${!isSignUp ? `
              <div>
                <button type="button" id="btnForgotPass" class="text-xs font-medium underline" style="color:#38bdf8;">Forgot your password?</button>
              </div>
            ` : `
              <p class="text-[11px] theme-muted">Gratis akses penuh <strong>Free Trial 7 Hari</strong> setelah pendaftaran.</p>
            `}

            <button type="submit" id="btnAuthSubmit" class="auth-submit-btn">
              ${isSignUp ? 'Create account' : 'Sign in'}
            </button>
          </form>
          `}
        </div>
      </div>
    `;

    const toggleModeBtn = document.getElementById('btnToggleAuthMode');
    if (toggleModeBtn) {
      toggleModeBtn.onclick = () => {
        authMode = authMode === 'signin' ? 'signup' : 'signin';
        renderAuthGate();
      };
    }
    const switchOtpBtn = document.getElementById('btnSwitchEmailOtp');
    if (switchOtpBtn) {
      switchOtpBtn.onclick = () => {
        authMode = authMode === 'otp-request' ? 'signin' : 'otp-request';
        renderAuthGate();
      };
    }
    const otpReqForm = document.getElementById('genzOtpRequestForm');
    if (otpReqForm) {
      otpReqForm.onsubmit = async (e) => {
        e.preventDefault();
        const btn = document.getElementById('btnSendOtpSubmit');
        const em = document.getElementById('authOtpEmailInput').value.trim().toLowerCase();
        btn.disabled = true;
        try {
          await window.GenzDB.sendEmailOtp(em);
          otpPendingEmail = em;
          otpPendingType = 'email';
          authMode = 'otp-verify';
          renderAuthGate();
          showAuthToast('Kode OTP 6 digit terkirim ke ' + em + '.');
        } catch (err) {
          showAuthToast(err.message || 'Gagal mengirim kode OTP.', true);
        } finally {
          btn.disabled = false;
        }
      };
    }
    const otpBoxes = Array.from(gate.querySelectorAll('.auth-otp-digit'));
    if (otpBoxes.length === 6) {
      otpBoxes[0].focus();
      otpBoxes.forEach((box, idx) => {
        box.addEventListener('input', (e) => {
          const digits = e.target.value.replace(/\D/g, '');
          if (digits.length > 1) {
            digits.slice(0, 6).split('').forEach((d, i) => { if (otpBoxes[i]) otpBoxes[i].value = d; });
            otpBoxes[Math.min(digits.length, 6) - 1].focus();
            return;
          }
          e.target.value = digits.slice(0, 1);
          if (e.target.value && idx < 5) otpBoxes[idx + 1].focus();
        });
        box.addEventListener('keydown', (e) => {
          if (e.key === 'Backspace' && !e.target.value && idx > 0) otpBoxes[idx - 1].focus();
        });
        box.addEventListener('paste', (e) => {
          const pasted = ((e.clipboardData || window.clipboardData).getData('text') || '').replace(/\D/g, '').slice(0, 6);
          if (pasted.length === 6) {
            e.preventDefault();
            otpBoxes.forEach((b, i) => { b.value = pasted[i] || ''; });
            otpBoxes[5].focus();
          }
        });
      });
      const verifyOtpBtn = document.getElementById('btnVerifyOtpSubmit');
      if (verifyOtpBtn) {
        verifyOtpBtn.onclick = async () => {
          const code = otpBoxes.map((b) => b.value).join('');
          verifyOtpBtn.disabled = true;
          try {
            const prof = await window.GenzDB.verifyEmailOtp(otpPendingEmail, code, otpPendingType);
            authMode = 'signin';
            if (prof && prof.__mfaRequired) {
              if (typeof verifyOtpBtn !== 'undefined' && verifyOtpBtn) verifyOtpBtn.disabled = false;
              ensureServerMfaChallenge(prof);
              return;
            }
            if (prof) {
              unlockApp(prof);
              showAuthToast('Verifikasi berhasil! Selamat datang, ' + prof.username + '!');
            }
          } catch (err) {
            showAuthToast(err.message || 'Kode OTP salah atau kedaluwarsa.', true);
          } finally {
            verifyOtpBtn.disabled = false;
          }
        };
      }
      const resendBtn = document.getElementById('btnResendOtp');
      if (resendBtn) {
        if (otpResendTimer) clearInterval(otpResendTimer);
        otpResendSec = 60;
        resendBtn.disabled = true;
        resendBtn.textContent = 'Kirim Ulang (' + otpResendSec + 'd)';
        otpResendTimer = setInterval(() => {
          otpResendSec -= 1;
          if (otpResendSec <= 0) {
            clearInterval(otpResendTimer);
            resendBtn.disabled = false;
            resendBtn.textContent = 'Kirim Ulang Kode';
          } else {
            resendBtn.textContent = 'Kirim Ulang (' + otpResendSec + 'd)';
          }
        }, 1000);
        resendBtn.onclick = async () => {
          resendBtn.disabled = true;
          try {
            await window.GenzDB.sendEmailOtp(otpPendingEmail);
            showAuthToast('Kode OTP baru telah dikirim ulang.');
            renderAuthGate();
          } catch (err) {
            showAuthToast(err.message || 'Gagal mengirim ulang OTP.', true);
            resendBtn.disabled = false;
          }
        };
      }
      const cancelOtpBtn = document.getElementById('btnCancelOtp');
      if (cancelOtpBtn) {
        cancelOtpBtn.onclick = () => {
          if (otpResendTimer) clearInterval(otpResendTimer);
          authMode = 'otp-request';
          renderAuthGate();
        };
      }
    }

    const passInput = document.getElementById('authPassword');
    const togglePassBtn = document.getElementById('btnTogglePass'); if (togglePassBtn) togglePassBtn.onclick = (e) => {
      const show = passInput.type === 'password';
      passInput.type = show ? 'text' : 'password';
      e.target.textContent = show ? 'Hide' : 'Show';
    };

    gate.querySelectorAll('[data-oauth]').forEach((btn) => {
      btn.onclick = async () => {
        const prov = btn.getAttribute('data-oauth');
        try {
          showAuthToast(`Menghubungkan ke ${prov.toUpperCase()}...`);
          await window.GenzDB.loginWithOAuth(prov);
        } catch (err) {
          showAuthToast(err.message || `Gagal login dengan ${prov}`, true);
        }
      };
    });

    gate.querySelectorAll('[data-quick-email]').forEach((btn) => {
    btn.onclick = async () => {
      if (btn.dataset.busy === '1') return;
      const em = btn.getAttribute('data-quick-email');
      if (!em) return;
      const badge = btn.querySelector('[data-quick-badge]');
      const origBadge = badge ? badge.textContent : '';
      btn.dataset.busy = '1';
      btn.disabled = true;
      if (badge) badge.textContent = '...';
      try {
        showAuthToast('Memeriksa sesi akun...');
        const prof = await window.GenzDB.quickLogin(em);
        if (prof && prof.__needsReauth) {
          authMode = (authMode === 'otp-request') ? 'otp-request' : 'signin';
          renderAuthGate();
          const idEl = document.getElementById(authMode === 'otp-request' ? 'authOtpEmailInput' : 'authIdentifier');
          const pwEl = document.getElementById('authPassword');
          if (idEl) idEl.value = prof.email || em;
          if (pwEl && authMode === 'signin') {
            try { pwEl.focus(); } catch (_) {}
          } else if (idEl) {
            try { idEl.focus(); } catch (_) {}
          }
          showAuthToast('Sesi sebelumnya sudah ditutup. Email terisi otomatis — lanjutkan dengan kata sandi, OTP email, atau Google.');
          return;
        }
        if (prof && prof.__mfaRequired) {
          showAuthToast('Masukkan kode 2FA dari aplikasi Authenticator.');
          ensureServerMfaChallenge(prof);
          return;
        }
        if (prof) {
          hideAuthToast();
          unlockApp(prof);
          return;
        }
        showAuthToast('Email siap digunakan. Silakan masuk dengan sandi, OTP, atau Google.');
      } catch (err) {
        showAuthToast((err && err.message) || 'Gagal membuka akun. Coba masuk dengan Google, sandi, atau OTP.', true);
      } finally {
        delete btn.dataset.busy;
        btn.disabled = false;
        btn.classList.remove('gf-vf-loading');
        if (badge) badge.textContent = origBadge;
      }
    };
  });

    gate.querySelectorAll('[data-remove-quick]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        window.GenzDB.removeQuickAccount(btn.getAttribute('data-remove-quick'));
        renderAuthGate();
        showAuthToast('Akun & akses cepat perangkat dihapus.');
      };
    });

    const emptyQuick = document.getElementById('btnQuickEmpty');
    if (emptyQuick) {
      emptyQuick.onclick = () => showAuthToast('Daftar atau masuk sekali terlebih dahulu agar akunmu tersimpan di Login Langsung.');
    }

    const forgotBtn = document.getElementById('btnForgotPass');
    if (forgotBtn) {
      forgotBtn.onclick = async () => {
        const idVal = document.getElementById('authIdentifier').value;
        try {
          await window.GenzDB.resetPassword(idVal);
          showAuthToast('Link reset password telah dikirim ke email kamu!');
        } catch (err) {
          showAuthToast(err.message || 'Gagal mengirim reset password', true);
        }
      };
    }

    const mainAuthForm = document.getElementById('genzMainAuthForm'); if (mainAuthForm) mainAuthForm.onsubmit = async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById('btnAuthSubmit');
      submitBtn.disabled = true;
      try {
        const idVal = document.getElementById('authIdentifier').value;
        const pwVal = document.getElementById('authPassword').value;
        if (authMode === 'signup') {
          const uVal = document.getElementById('authUsername').value;
          const res = await window.GenzDB.register(idVal, pwVal, uVal);
          if (res?.session) {
            const _prevTab = document.body.getAttribute('data-active-tab') || 'beranda';
        const prof = await window.GenzDB.getProfile();
        if (prof) {
          unlockApp(prof);
          if (_prevTab && _prevTab !== 'beranda') document.body.setAttribute('data-active-tab', _prevTab);
              showAuthToast('Akun berhasil dibuat! Free Trial 7 Hari aktif.');
            } else {
              lockApp();
            }
          } else {
            otpPendingEmail = idVal.trim().toLowerCase();
            otpPendingType = 'signup';
            authMode = 'otp-verify';
            renderAuthGate();
            showAuthToast('Kode OTP 6 digit telah dikirim ke ' + otpPendingEmail + '.');
          }
        } else {
          const prof = await window.GenzDB.login(idVal, pwVal);
          if (prof && prof.__mfaRequired) { ensureServerMfaChallenge(prof); return; }
          if (prof) {
            unlockApp(prof);
            showAuthToast(`Selamat datang kembali, ${prof.username}!`);
          }
        }
      } catch (err) {
        showAuthToast(err.message || 'Autentikasi gagal. Periksa kembali data kamu.', true);
      } finally {
        submitBtn.disabled = false;
      }
    };
  }

  function updateBerandaBadge(profile) {
  if (profile && typeof window.GenzGetUserPackage === 'function') {
    const _pSync = window.GenzGetUserPackage(profile);
    window.dispatchEvent(new CustomEvent('gf:package-changed', { detail: _pSync }));
  }
    const beranda = document.getElementById('view-beranda');
    if (!beranda) return;
    const topCard = beranda.querySelector('.wireframe-box');
    if (!topCard) return;
    const status = window.GenzDB.getAccessStatus(profile);
    topCard.innerHTML = `
      
    `;
    const outBtn = document.getElementById('btnQuickLogout');
    if (outBtn) {
      outBtn.onclick = async () => {
        await window.GenzDB.logout();
        lockApp();
        showAuthToast('Kamu telah keluar. Pilih akun tersimpan untuk masuk kembali.');
      };
    }
  }

  

function gfResolveUserPackage(profile) {
  const p = profile || window.__GF_LAST_PROFILE__ || {};
  let cachedEmail = "";
  let cachedPlan = "";
  try {
    cachedEmail = (localStorage.getItem("gf_user_email") || "").trim().toLowerCase();
    cachedPlan = (localStorage.getItem("gf_active_plan") || "").trim().toLowerCase();
  } catch (_) {}

  const email = String(p.email || p.user_email || "").trim().toLowerCase();
  const dbStatus = (window.GenzDB && typeof window.GenzDB.getAccessStatus === "function")
    ? (window.GenzDB.getAccessStatus(p) || {})
    : {};
  const profileRole = String(p.role || "").trim().toLowerCase();
  const hasServerProfile = Boolean(profileRole || p.active_plan || p.subscription_tier);
  if (profileRole !== "developer" && profileRole !== "dev" && (!hasServerProfile || dbStatus.allowed === false || p.is_active === false)) {
    return {
      tier: "unsubscribed",
      label: "BELUM BERLANGGANAN • TERKUNCI",
      unlimited: false,
      locked: true,
      maxSources: 0,
      maxArticles: 0,
      nemotronLevel: "locked",
      email,
    };
  }
  const rawRole = String(
    p.active_plan || p.subscription_tier || p.paket || p.plan || p.tier || ""
  ).trim().toLowerCase();

  if (profileRole === "developer" || profileRole === "dev") {
    return {
      tier: "developer",
      label: "DEVELOPER • UNLIMITED",
      unlimited: true,
      locked: false,
      maxSources: 12,
      maxArticles: 36,
      nemotronLevel: "unlimited",
      email,
    };
  }
    if (profileRole === "admin") {
      return {
        tier: "admin",
        label: "ADMIN • UNLIMITED",
        unlimited: true,
        locked: false,
        maxSources: 12,
        maxArticles: 36,
        nemotronLevel: "unlimited",
        email,
      };
    }
  if (rawRole.includes("eksklusif") || rawRole.includes("exclusive")) {
    return {
      tier: "eksklusif",
      label: "PAKET EKSKLUSIF • 12 SUMBER",
      unlimited: false,
      locked: false,
      maxSources: 12,
      maxArticles: 36,
      nemotronLevel: "ultra",
      email,
    };
  }
  if (/\bpro\b/.test(rawRole)) {
    return {
      tier: "pro",
      label: "PAKET PRO • NEMOTRON STABIL",
      unlimited: false,
      locked: false,
      maxSources: 6,
      maxArticles: 12,
      nemotronLevel: "standard",
      email,
    };
  }
  if (rawRole.includes("pemula") || rawRole.includes("starter") || rawRole.includes("basic")) {
    return {
      tier: "pemula",
      label: "PAKET PEMULA • TERKUNCI",
      unlimited: false,
      locked: true,
      maxSources: 0,
      maxArticles: 0,
      nemotronLevel: "locked",
      email,
    };
  }
  return {
    tier: "unsubscribed",
    label: "BELUM BERLANGGANAN • TERKUNCI",
    unlimited: false,
    locked: true,
    maxSources: 0,
    maxArticles: 0,
    nemotronLevel: "locked",
    email,
  };
}

window.GenzGetUserPackage = function (profileOverride) {
  const pkg = gfResolveUserPackage(profileOverride);
  window.GenzActivePackage = pkg;
  return pkg;
};

function ensureServerMfaChallenge(mfaInfo) {
  const gate = document.getElementById('genzAuthGate');
  if (gate) gate.classList.remove('hidden');
  if (document.getElementById('gfxc-mfa-aal2-gate')) return;

  const ov = document.createElement('div');
  ov.id = 'gfxc-mfa-aal2-gate';
  ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(4,9,20,0.84);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;';

  const card = document.createElement('div');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.style.cssText = 'width:100%;max-width:360px;background:rgba(15,23,42,0.96);border:1px solid rgba(148,163,184,0.22);border-radius:20px;padding:24px;color:#f8fafc;box-shadow:0 24px 60px rgba(0,0,0,0.5);font-family:system-ui,-apple-system,sans-serif;';

  const title = document.createElement('h3');
  title.textContent = 'Verifikasi 2FA (Server)';
  title.style.cssText = 'margin:0 0 8px;font-size:18px;font-weight:700;';

  const desc = document.createElement('p');
  desc.textContent = 'Masukkan kode 6 digit dari Google Authenticator untuk membuka akun Anda.';
  desc.style.cssText = 'margin:0 0 16px;font-size:13px;line-height:1.5;color:#cbd5e1;';

  const form = document.createElement('form');
  form.autocomplete = 'off';

  const inp = document.createElement('input');
  inp.type = 'text';
  inp.inputMode = 'numeric';
  inp.autocomplete = 'one-time-code';
  inp.maxLength = 6;
  inp.placeholder = '000000';
  inp.required = true;
  inp.style.cssText = 'width:100%;box-sizing:border-box;padding:12px 14px;font-size:22px;font-weight:700;letter-spacing:8px;text-align:center;border-radius:12px;border:1px solid rgba(148,163,184,0.3);background:rgba(2,6,23,0.7);color:#f8fafc;outline:none;margin-bottom:10px;';

  const errEl = document.createElement('p');
  errEl.style.cssText = 'margin:0 0 12px;min-height:18px;font-size:12px;color:#fca5a5;';

  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.textContent = 'Verifikasi Kode';
  submitBtn.style.cssText = 'width:100%;padding:12px;border:none;border-radius:12px;background:#10b981;color:#052e16;font-weight:700;font-size:14px;cursor:pointer;margin-bottom:10px;';

  const outBtn = document.createElement('button');
  outBtn.type = 'button';
  outBtn.textContent = 'Keluar / Ganti Akun';
  outBtn.style.cssText = 'width:100%;padding:10px;border:1px solid rgba(148,163,184,0.28);border-radius:12px;background:transparent;color:#e2e8f0;font-weight:600;font-size:13px;cursor:pointer;';

  form.appendChild(inp);
  form.appendChild(errEl);
  form.appendChild(submitBtn);
  form.appendChild(outBtn);
  card.appendChild(title);
  card.appendChild(desc);
  card.appendChild(form);
  ov.appendChild(card);
  document.body.appendChild(ov);
  setTimeout(() => { try { inp.focus(); } catch (_) {} }, 50);

  let busy = false;
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (busy) return;
    const code = String(inp.value || '').replace(/\D/g, '');
    if (code.length !== 6) {
      errEl.textContent = 'Masukkan lengkap 6 digit angka.';
      return;
    }
    busy = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Memverifikasi...';
    errEl.textContent = '';
    try {
      const fid = (mfaInfo && mfaInfo.factorId) || null;
      await window.GenzDB.mfaVerifyTotp(fid, code);
      ov.remove();
      const prof = await window.GenzDB.getProfile();
      if (prof) {
        unlockApp(prof);
        if (typeof showAuthToast === 'function') showAuthToast('Verifikasi 2FA berhasil!');
          try { const __em = String(prof.email || '').trim().toLowerCase(); const __ex = (window.GenzDB.getQuickAccounts ? window.GenzDB.getQuickAccounts() : []).find((a) => String((a && a.email) || '').trim().toLowerCase() === __em); if (window.GenzDB.saveQuickAccount) window.GenzDB.saveQuickAccount({ ...prof, provider: (__ex && __ex.provider) || 'email' }); if (window.GenzDB.registerTrustedDevice) window.GenzDB.registerTrustedDevice(prof, true).catch(() => {}); } catch (_) {}
      } else {
        lockApp();
      }
    } catch (err) {
      const _mfaMsg = String((err && err.message) || '');
      errEl.textContent = /invalid totp|invalid.*code|expired/i.test(_mfaMsg) ? 'Kode 6 digit salah atau sudah kedaluwarsa.' : (_mfaMsg || 'Kode 6 digit salah atau kedaluwarsa.');
      try { inp.select(); } catch (_) {}
    } finally {
      busy = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Verifikasi Kode';
    }
  });

  outBtn.addEventListener('click', async () => {
    outBtn.disabled = true;
    try {
      if (window.GenzDB && window.GenzDB.logout) await window.GenzDB.logout();
    } catch (_) {}
    ov.remove();
    lockApp();
  });
}
window.ensureServerMfaChallenge = ensureServerMfaChallenge;

function unlockApp(profile) {
  try { delete document.documentElement.dataset.gfAuthBoot; } catch (_) {}
  if (!profile || typeof profile !== 'object') { lockApp(); return; }
  if (profile.__mfaRequired) { ensureServerMfaChallenge(profile); return; }
  if (profile && typeof profile === 'object') {
    const __prevP = window.__GF_LAST_PROFILE__ || {};
      const __sameUser = (__prevP.id && profile.id && String(__prevP.id) === String(profile.id)) || (!__prevP.id && !profile.id && __prevP.email && profile.email && String(__prevP.email).toLowerCase() === String(profile.email).toLowerCase());
      window.__GF_LAST_PROFILE__ = __sameUser ? Object.assign({}, __prevP, profile) : Object.assign({}, profile);
    try {
      if (profile.email) localStorage.setItem('gf_user_email', String(profile.email).trim().toLowerCase());
      else localStorage.removeItem('gf_user_email');
      const r = profile.subscription_tier || profile.paket || profile.plan || profile.role;
      if (r) localStorage.setItem('gf_active_plan', String(r).trim().toLowerCase());
      else localStorage.removeItem('gf_active_plan');
      if (!__sameUser) { ['gfxc_profil_v1', 'gfxc_user_profile_v1', 'gf_welcome_username', 'gf_username', 'trader_username', 'username'].forEach(function (k) { localStorage.removeItem(k); }); Object.keys(localStorage).forEach(function (k) { if (k.indexOf('gfxc_profil_v1__') === 0) localStorage.removeItem(k); }); }
    } catch (_) {}
  }
  const _pkgNow = window.GenzGetUserPackage(window.__GF_LAST_PROFILE__);
  window.dispatchEvent(new CustomEvent('gf:package-changed', { detail: _pkgNow }));
    const gate = document.getElementById('genzAuthGate');
    if (gate) gate.classList.add('hidden');
    if (profile) updateBerandaBadge(profile);
  }

  function lockApp() {
  try { delete document.documentElement.dataset.gfAuthBoot; } catch (_) {}
  window.__GF_LAST_PROFILE__ = null;
  try { ['genz_profile_cache', 'gfxc_profil_v1', 'gfxc_user_profile_v1', 'gf_user_email', 'gf_active_plan', 'gf_welcome_username', 'gf_username', 'trader_username', 'username'].forEach(function (k) { localStorage.removeItem(k); }); Object.keys(localStorage).forEach(function (k) { if (k.indexOf('gfxc_profil_v1__') === 0) localStorage.removeItem(k); }); } catch (_) {}
  window.GenzGetUserPackage({});
    renderAuthGate();
    const gate = document.getElementById('genzAuthGate');
    if (gate) gate.classList.remove('hidden');
  }

  window.lockApp = lockApp;
  window.unlockApp = unlockApp;

  window.addEventListener('DOMContentLoaded', async () => {
    if (!window.GenzDB) {
      lockApp();
      return;
    }
    window.GenzDB.init();
    if (window.GenzDB.sb) {
      try {
        const { data } = await window.GenzDB.sb.auth.getSession();
        if (data && data.session && data.session.user) {
          const __aal = window.GenzDB.getAalStatus ? await window.GenzDB.getAalStatus() : { needsMfa: false };
          if (__aal.needsMfa) {
            ensureServerMfaChallenge({ email: data.session.user.email });
          } else {
          const prof = await window.GenzDB.getProfile();
          if (prof) {
            unlockApp(prof); if (window.GenzDB.registerTrustedDevice) window.GenzDB.registerTrustedDevice(prof, false).catch(() => {});
          } else {
            const __aalRetry = window.GenzDB.getAalStatus ? await window.GenzDB.getAalStatus() : { needsMfa: false };
            if (__aalRetry.needsMfa) {
              ensureServerMfaChallenge({ email: data.session.user.email });
            } else {
              lockApp();
            }
          }
                  }
        } else {
          lockApp();
        }
      } catch (_) {
        lockApp();
      }
      window.GenzDB.sb.auth.onAuthStateChange(async (event, session) => {
      if (event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') return;
      if (window.GenzDB && window.GenzDB._quickMfaInProgress) return;
      if (session && session.user) {
          const __aal = window.GenzDB.getAalStatus ? await window.GenzDB.getAalStatus() : { needsMfa: false };
          if (__aal.needsMfa) {
            ensureServerMfaChallenge({ email: session.user.email });
            return;
          }
          const prof = await window.GenzDB.getProfile();
          if (prof) unlockApp(prof);
        if (prof && window.GenzDB.registerTrustedDevice) window.GenzDB.registerTrustedDevice(prof, false).catch(() => {});
        } else if (event === 'SIGNED_OUT') {
          lockApp();
        }
      });
    } else {
      lockApp();
    }
  });
})();

window.addEventListener("gf:plan-activated", function (ev) {
  const planId = String(ev?.detail?.planId || "").trim().toLowerCase();
  if (planId) {
    try { localStorage.setItem("gf_active_plan", planId); } catch (_) {}
  }
  const pkg = window.GenzGetUserPackage();
  window.dispatchEvent(new CustomEvent("gf:package-changed", { detail: pkg }));
});
