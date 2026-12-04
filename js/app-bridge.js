(function () {
  let authMode = 'signin';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  function showAuthToast(msg, isError = false) {
    let el = document.getElementById('genzAuthToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'genzAuthToast';
      el.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:10002;max-width:92vw;padding:10px 16px;border-radius:14px;font-size:12px;font-weight:600;backdrop-filter:blur(16px);box-shadow:0 12px 32px rgba(0,0,0,0.4);transition:opacity .25s ease;';
      document.body.appendChild(el);
    }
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
      ? savedAccounts.map((acc) => `
          <div class="auth-quick-card flex items-center justify-between gap-2">
            <button type="button" data-quick-email="${esc(acc.email)}" class="flex-1 flex items-center gap-2.5 text-left">
              <span class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold" style="background:rgba(56,189,248,0.28);color:#7dd3fc;">
                ${esc((acc.username || 'G')[0].toUpperCase())}
              </span>
              <span class="min-w-0 flex-1">
                <span class="block text-xs font-extrabold truncate" style="color:var(--text-main)">Login Langsung • ${esc(acc.username)}</span>
                <span class="block text-[11px] theme-muted truncate">${esc(acc.email)}</span>
              </span>
              <span class="px-2 py-0.5 rounded-md text-[10px] font-bold" style="background:rgba(16,185,129,0.22);color:#34d399;">1x Tap</span>
            </button>
            <button type="button" data-remove-quick="${esc(acc.email)}" title="Hapus akun tersimpan" class="px-2 py-1 text-xs theme-muted">✕</button>
          </div>
        `).join('')
      : `
          <button type="button" id="btnQuickEmpty" class="auth-quick-card flex items-center justify-between text-left opacity-85">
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
        </div>
      </div>
    `;

    document.getElementById('btnToggleAuthMode').onclick = () => {
      authMode = authMode === 'signin' ? 'signup' : 'signin';
      renderAuthGate();
    };

    const passInput = document.getElementById('authPassword');
    document.getElementById('btnTogglePass').onclick = (e) => {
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
        const em = btn.getAttribute('data-quick-email');
        try {
          showAuthToast('Memasukkan akun via Login Langsung...');
          const prof = await window.GenzDB.quickLogin(em);
          if (prof) unlockApp(prof);
        } catch (err) {
          showAuthToast(err.message || 'Gagal Login Langsung', true);
        }
      };
    });

    gate.querySelectorAll('[data-remove-quick]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        window.GenzDB.removeQuickAccount(btn.getAttribute('data-remove-quick'));
        renderAuthGate();
        showAuthToast('Akun dihapus dari daftar Login Langsung.');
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

    document.getElementById('genzMainAuthForm').onsubmit = async (e) => {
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
            const prof = await window.GenzDB.getProfile();
            unlockApp(prof);
            showAuthToast('Akun berhasil dibuat! Free Trial 7 Hari aktif.');
          } else {
            showAuthToast('Pendaftaran berhasil! Cek email untuk klik link verifikasi, lalu Sign in.');
            authMode = 'signin';
            renderAuthGate();
          }
        } else {
          const prof = await window.GenzDB.login(idVal, pwVal);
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
    const beranda = document.getElementById('view-beranda');
    if (!beranda) return;
    const topCard = beranda.querySelector('.wireframe-box');
    if (!topCard) return;
    const status = window.GenzDB.getAccessStatus(profile);
    topCard.innerHTML = `
      <span class="text-xs theme-muted">Akun: <strong style="color:var(--text-main)">${esc(profile.username)}</strong> (${esc(status.label)})</span>
      <button type="button" id="btnQuickLogout" class="px-2.5 py-1 rounded-full theme-sub text-[10px] font-bold tracking-wider">KELUAR</button>
    `;
    const outBtn = document.getElementById('btnQuickLogout');
    if (outBtn) {
      outBtn.onclick = async () => {
        await window.GenzDB.logout();
        lockApp();
        showAuthToast('Kamu telah keluar. Gunakan Login Langsung untuk masuk kembali dengan 1 ketukan.');
      };
    }
  }

  function unlockApp(profile) {
    const gate = document.getElementById('genzAuthGate');
    if (gate) gate.classList.add('hidden');
    if (profile) updateBerandaBadge(profile);
  }

  function lockApp() {
    renderAuthGate();
    const gate = document.getElementById('genzAuthGate');
    if (gate) gate.classList.remove('hidden');
  }

  window.addEventListener('DOMContentLoaded', async () => {
    if (!window.GenzDB) return;
    window.GenzDB.init();

    if (window.GenzDB.sb) {
      window.GenzDB.sb.auth.onAuthStateChange(async (event, session) => {
        if (session?.user) {
          const prof = await window.GenzDB.getProfile();
          if (prof) unlockApp(prof);
        }
      });
    }

    const profile = await window.GenzDB.getProfile();
    if (profile) {
      unlockApp(profile);
    } else {
      lockApp();
    }
  });
})();
