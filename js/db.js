window.GenzDB = {
  sb: null,
  QUICK_KEY: 'genz_quick_accounts_v1',
  TRUSTED_KEY: 'genz_trusted_devices_v1',
  _quickMfaInProgress: false,

  init() {
    const cfg = window.APP_CONFIG || {};
    if (window.supabase && cfg.supabase?.url?.startsWith('http')) {
      this.sb = window.supabase.createClient(cfg.supabase.url, cfg.supabase.anonKey);
    }
    this.getQuickAccounts();
    return { supabase: Boolean(this.sb), firebase: false };
  },

  // === 1. SIMPAN & KELOLA AKUN "LOGIN LANGSUNG" ===
  getQuickAccounts() {
    try {
      const raw = JSON.parse(localStorage.getItem(this.QUICK_KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      let dirty = false;
      const clean = raw
        .filter((item) => item && typeof item === 'object' && item.email)
        .map((item) => {
          if (Object.prototype.hasOwnProperty.call(item, 'secret')) {
            dirty = true;
            const { secret, ...rest } = item;
            return rest;
          }
          return item;
        });
      if (clean.length !== raw.length) dirty = true;
      if (dirty) {
        localStorage.setItem(this.QUICK_KEY, JSON.stringify(clean.slice(0, 5)));
      }
      return clean;
    } catch (_) {
      return [];
    }
  },

  saveQuickAccount(profile) {
    if (!profile || !profile.email) return;
    const cleanEmail = String(profile.email).trim().toLowerCase();
    if (!cleanEmail) return;
    const fallbackName = cleanEmail.split('@')[0];
    const prov = String(profile.provider || 'email').trim().toLowerCase() || 'email';
    const list = this.getQuickAccounts().filter(
      (a) => String((a && a.email) || '').trim().toLowerCase() !== cleanEmail
    );
    list.unshift({
      id: profile.id || cleanEmail,
      username: String(profile.username || fallbackName).trim() || fallbackName,
      email: cleanEmail,
      provider: prov,
      savedAt: Date.now()
    });
    try { localStorage.setItem(this.QUICK_KEY, JSON.stringify(list.slice(0, 5))); } catch (_) {}
  },

  getTrustedDevices() {
    try {
      const raw = JSON.parse(localStorage.getItem(this.TRUSTED_KEY) || '{}');
      return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    } catch (_) {
      return {};
    }
  },

  getTrustedDeviceEntry(email) {
    const k = String(email || '').trim().toLowerCase();
    if (!k) return null;
    const entry = this.getTrustedDevices()[k];
    if (!entry || typeof entry !== 'object' || typeof entry.token !== 'string' || entry.token.length < 32) {
      return null;
    }
    if (entry.expiresAt) {
      const expMs = Date.parse(entry.expiresAt);
      if (Number.isFinite(expMs) && expMs <= Date.now()) {
        this.clearTrustedDeviceToken(k);
        return null;
      }
    }
    return entry;
  },

  hasTrustedDevice(email) {
    return Boolean(this.getTrustedDeviceEntry(email));
  },

  saveTrustedDeviceToken(email, token, expiresAt) {
    const k = String(email || '').trim().toLowerCase();
    if (!k || typeof token !== 'string' || token.length < 32) return;
    const map = this.getTrustedDevices();
    map[k] = { token, expiresAt: expiresAt || '', savedAt: Date.now() };
    try { localStorage.setItem(this.TRUSTED_KEY, JSON.stringify(map)); } catch (_) {}
  },

  clearTrustedDeviceToken(email) {
    const k = String(email || '').trim().toLowerCase();
    if (!k) return;
    const map = this.getTrustedDevices();
    if (Object.prototype.hasOwnProperty.call(map, k)) {
      delete map[k];
      try { localStorage.setItem(this.TRUSTED_KEY, JSON.stringify(map)); } catch (_) {}
    }
  },

  async registerTrustedDevice(profile, force = false) {
    try {
      if (!this.sb) return false;
      const cfgSb = (window.APP_CONFIG && window.APP_CONFIG.supabase) || {};
      const sbUrl = String(cfgSb.url || '').replace(/\/+$/, '');
      const sbAnon = String(cfgSb.anonKey || '').trim();
      if (!sbUrl || !sbAnon) return false;

      const sesRes = await this.sb.auth.getSession();
      const session = sesRes && sesRes.data && sesRes.data.session;
      const user = session && session.user;
      const accessToken = session && session.access_token;
      const email = String((profile && profile.email) || (user && user.email) || '').trim().toLowerCase();
      if (!accessToken || !email) return false;

      const aal = await this.getAalStatus();
      if (!aal || aal.currentLevel !== 'aal2') return false;

      const existing = this.getTrustedDeviceEntry(email);
      if (!force && existing && existing.expiresAt) {
        const expMs = Date.parse(existing.expiresAt);
        if (Number.isFinite(expMs) && expMs - Date.now() > 7 * 86400000) return true;
      }

      const label = String((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || 'Browser').slice(0, 80);
      const res = await fetch(`${sbUrl}/functions/v1/quick-session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: sbAnon,
          Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({
          action: 'register',
          old_device_token: existing ? existing.token : '',
          label
        })
      });
      if (!res.ok) return false;
      const json = await res.json().catch(() => null);
      if (json && json.ok && typeof json.device_token === 'string') {
        this.saveTrustedDeviceToken(json.email || email, json.device_token, json.expires_at || '');
        return true;
      }
      return false;
    } catch (_) {
      return false;
    }
  },

  async revokeTrustedDevice(email) {
    const k = String(email || '').trim().toLowerCase();
    const entry = this.getTrustedDeviceEntry(k);
    this.clearTrustedDeviceToken(k);
    if (!entry) return;
    try {
      const cfgSb = (window.APP_CONFIG && window.APP_CONFIG.supabase) || {};
      const sbUrl = String(cfgSb.url || '').replace(/\/+$/, '');
      const sbAnon = String(cfgSb.anonKey || '').trim();
      if (!sbUrl || !sbAnon) return;
      await fetch(`${sbUrl}/functions/v1/quick-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: sbAnon },
        body: JSON.stringify({ action: 'revoke', email: k, device_token: entry.token })
      });
    } catch (_) {}
  },

  removeQuickAccount(email) {
    const target = String(email || '').trim().toLowerCase();
    this.revokeTrustedDevice(target).catch(() => {});
    const list = this.getQuickAccounts().filter(
      (a) => String((a && a.email) || '').trim().toLowerCase() !== target
    );
    try { localStorage.setItem(this.QUICK_KEY, JSON.stringify(list)); } catch (_) {}
  },

  async quickLogin(email) {
    if (!this.sb) throw new Error('Supabase belum siap');
    const target = String(email || '').trim().toLowerCase();
    const acc = this.getQuickAccounts().find(
      (a) => String((a && a.email) || '').trim().toLowerCase() === target
    );
    if (!acc) throw new Error('Akun tersimpan tidak ditemukan.');

    const sesRes = await this.sb.auth.getSession();
    const session = sesRes && sesRes.data && sesRes.data.session;
    const sesEmail = String((session && session.user && session.user.email) || '').trim().toLowerCase();
    if (session && sesEmail && sesEmail === target) {
      const aal = await this.getAalStatus();
      if (aal && aal.needsMfa) return { __mfaRequired: true, email: session.user.email || acc.email };
      const prof = await this.getProfile();
      if (prof) return prof;
    }

    const prov = String(acc.provider || 'email').trim().toLowerCase();
    if (prov === 'google' || prov === 'facebook') {
      return await this.loginWithOAuth(prov);
    }

    const trusted = this.getTrustedDeviceEntry(target);
    if (trusted) {
      const cfgSb = (window.APP_CONFIG && window.APP_CONFIG.supabase) || {};
      const sbUrl = String(cfgSb.url || '').replace(/\/+$/, '');
      const sbAnon = String(cfgSb.anonKey || '').trim();
      if (sbUrl && sbAnon) {
        let res;
        try {
          res = await fetch(`${sbUrl}/functions/v1/quick-session`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: sbAnon },
            body: JSON.stringify({ action: 'init', email: acc.email, device_token: trusted.token })
          });
        } catch (_) {
          throw new Error('Koneksi ke server gagal. Periksa internet kamu.');
        }

        const json = await res.json().catch(() => null);
        if (res.status === 429) {
          throw new Error((json && json.error) || 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.');
        }
        if (res.status >= 500) {
          throw new Error((json && json.error) || 'Layanan Login Cepat sedang sibuk. Coba lagi.');
        }
        if (json && json.ok && typeof json.token_hash === 'string' && json.token_hash) {
          this._quickMfaInProgress = true;
          try {
            const otpRes = await this.sb.auth.verifyOtp({
              token_hash: json.token_hash,
              type: json.verification_type || 'magiclink'
            });
            if (otpRes && otpRes.error) {
              this._quickMfaInProgress = false;
              return { __needsReauth: true, email: acc.email, username: acc.username || '', provider: prov || 'email' };
            }
            const aal = await this.getAalStatus();
            if (!aal || !aal.needsMfa) {
              await this.sb.auth.signOut().catch(() => {});
              this.clearTrustedDeviceToken(target);
              this._quickMfaInProgress = false;
              return { __needsReauth: true, email: acc.email, username: acc.username || '', provider: prov || 'email' };
            }
            const outEmail = (otpRes && otpRes.data && otpRes.data.user && otpRes.data.user.email) || json.email || acc.email;
            return { __mfaRequired: true, email: outEmail };
          } catch (e) {
            this._quickMfaInProgress = false;
            throw e;
          } finally {
            setTimeout(() => { this._quickMfaInProgress = false; }, 1500);
          }
        }

        if (json && json.code === 'reauth_required') {
          this.clearTrustedDeviceToken(target);
        }
      }
    }

    return {
      __needsReauth: true,
      email: acc.email,
      username: acc.username || '',
      provider: prov || 'email'
    };
  },

  // === 2. OAUTH (GOOGLE & FACEBOOK) & EMAIL/USERNAME ===
  async loginWithOAuth(provider) {
    if (!this.sb) throw new Error('Supabase belum siap');
    const { data, error } = await this.sb.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: window.APP_CONFIG.redirectUrl
      }
    });
    if (error) throw error;
    return data;
  },

  async register(email, password, username) {
    if (!this.sb) throw new Error('Supabase belum siap');
    const cleanUser = (username || email.split('@')[0]).trim();
    const { data, error } = await this.sb.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { username: cleanUser },
        emailRedirectTo: window.APP_CONFIG.redirectUrl
      }
    });
    if (error) throw error;
    this.saveQuickAccount({
      id: data?.user?.id || email.trim(),
      username: cleanUser,
      email: email.trim(),
      provider: 'email'
    });
    return data;
  },

  async login(identifier, password, isQuick = false) {
    if (!this.sb) throw new Error('Supabase belum siap');
    const cleanId = String(identifier || '').trim();
    const rawPass = String(password || '');
    if (!cleanId || !rawPass) {
      throw new Error('Email/username dan kata sandi wajib diisi.');
    }

    const sbUrl = (window.APP_CONFIG && window.APP_CONFIG.supabase && window.APP_CONFIG.supabase.url || '').replace(/\/+$/, '');
    const sbAnon = (window.APP_CONFIG && window.APP_CONFIG.supabase && window.APP_CONFIG.supabase.anonKey) || '';
    if (!sbUrl || !sbAnon) throw new Error('Konfigurasi login belum siap.');

    let res;
    try {
      res = await fetch(`${sbUrl}/functions/v1/auth-login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: sbAnon
        },
        body: JSON.stringify({ identifier: cleanId, password: rawPass })
      });
    } catch (_) {
      throw new Error('Koneksi ke server login gagal. Periksa internet kamu.');
    }

    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json || !json.ok || !json.session || !json.session.access_token || !json.session.refresh_token) {
      throw new Error((json && json.error) || 'Email/username atau kata sandi salah.');
    }

    const { data: sessData, error: sessErr } = await this.sb.auth.setSession({
      access_token: json.session.access_token,
      refresh_token: json.session.refresh_token
    });
    if (sessErr) throw sessErr;

    const aal = await this.getAalStatus();
    const authedEmail = (sessData && sessData.user && sessData.user.email) || (cleanId.includes('@') ? cleanId : '');
    if (aal.needsMfa) return { __mfaRequired: true, email: authedEmail };
    const profile = await this.getProfile();
    if (!profile) throw new Error('Profil akun tidak dapat dimuat. Silakan coba lagi.');
    if (!isQuick) {
      this.saveQuickAccount({ ...profile, provider: 'email' });
    }
    return profile;
  },

  async resetPassword(email) {
    if (!this.sb) throw new Error('Supabase belum siap');
    if (!email || !email.includes('@')) {
      throw new Error('Masukkan alamat email kamu di kolom di atas terlebih dahulu.');
    }
    const { error } = await this.sb.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.APP_CONFIG.redirectUrl
    });
    if (error) throw error;
  },

  async logout() {
    if (this.sb) await this.sb.auth.signOut();
    window.__GF_MFA_SERVER_CACHE__ = null;
    window.__GF_USER_META_CACHE__ = null;
    try {
      localStorage.removeItem('genz_profile_cache');
      if (window.GFXCNewsStore?.clear) window.GFXCNewsStore.clear(); else localStorage.removeItem('gfxc_news_all_nvidia_cache_v26');
      localStorage.removeItem('gfxc_last_auto2h_slot');
    } catch (_) {}
  },

  async getProfile() {
    if (!this.sb) return null;
    const { data: { user } } = await this.sb.auth.getUser();
    if (!user) return null;
    const aal = await this.getAalStatus();
    if (aal.needsMfa) return null;

    window.__GF_USER_META_CACHE__ = Object.assign({}, user.user_metadata || {}, { _phone: user.phone || '' });
      const provider = user.app_metadata?.provider || 'email';
    const metaName = user.user_metadata?.gfxc_display_name || user.user_metadata?.full_name || user.user_metadata?.name || user.user_metadata?.username;

    const { data: existingProfile, error: selErr } = await this.sb
      .from('users_profile')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();
    if (selErr) return null;

    let profile = existingProfile;
    if (!profile) {
      const fallback = {
        id: user.id,
        username: (metaName || String(user.email || 'user').split('@')[0]).trim(),
        email: user.email || '',
        role: 'trial',
        active_plan: 'Free Trial 7 Hari',
        trial_expires_at: new Date(Date.now() + 7 * 86400000).toISOString()
      };
      const res = await this.sb.from('users_profile').upsert(fallback).select().single();
      if (res.error || !res.data) return null;
      profile = res.data;
    }

    const _gfDn = String(user.user_metadata?.gfxc_display_name || '').trim(); if (_gfDn) { profile = { ...profile, display_name: _gfDn, full_name: _gfDn, username: _gfDn }; try { localStorage.setItem('gf_welcome_username', _gfDn); } catch (_) {} } else if (profile && profile.username) { const _pu = String(profile.username).trim(); if (_pu && !/^@?developer$/i.test(_pu)) { try { localStorage.setItem('gf_welcome_username', _pu); } catch (_) {} } } try { localStorage.setItem('genz_profile_cache', JSON.stringify(profile)); } catch (_) {}
    this.saveQuickAccount({ ...profile, provider });
    return profile;
  },

  getAccessStatus(profile) {
    if (!profile) return { loggedIn: false, allowed: false, label: 'Belum Login' };
    const role = String(profile.role || '').trim().toLowerCase();
    if (role === 'developer' || role === 'dev') {
      return { loggedIn: true, allowed: true, role: profile.role, label: profile.active_plan || 'VIP Aktif' };
    }
    if (profile.is_active === false || role === 'banned' || role === 'suspended') {
      return { loggedIn: true, allowed: false, expired: true, role: 'banned', label: 'Akun Dinonaktifkan' };
    }
    if (role === 'admin') {
      return { loggedIn: true, allowed: true, role: profile.role, label: profile.active_plan || 'ADMIN • UNLIMITED' };
    }
    if (role === 'vip') {
      const planExpMs = profile.plan_expires_at ? Date.parse(String(profile.plan_expires_at)) : NaN;
      if (!Number.isFinite(planExpMs) || planExpMs <= Date.now()) {
        return { loggedIn: true, allowed: false, expired: true, role: 'expired', label: 'Paket Berakhir' };
      }
      return { loggedIn: true, allowed: true, role: profile.role, label: profile.active_plan || 'VIP Aktif' };
    }
    const trialExpMs = profile.trial_expires_at ? Date.parse(String(profile.trial_expires_at)) : NaN;
    const diffMs = trialExpMs - Date.now();
    if (!Number.isFinite(diffMs) || diffMs <= 0) {
      return { loggedIn: true, allowed: false, expired: true, role: 'expired', label: 'Trial Berakhir' };
    }
    const days = Math.floor(diffMs / 86400000);
    const hours = Math.floor((diffMs % 86400000) / 3600000);
    return {
      loggedIn: true,
      allowed: true,
      expired: false,
      role: 'trial',
      label: `Free ${days}h ${hours}j`
    };
  },
  async sendEmailOtp(email) {
    if (!this.sb) throw new Error('Supabase belum siap');
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('Masukkan alamat email yang valid.');
    }
    const { data, error } = await this.sb.auth.signInWithOtp({
      email: cleanEmail,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: window.APP_CONFIG?.redirectUrl
      }
    });
    if (error) throw error;
    return data;
  },
  async verifyEmailOtp(email, token, preferredType = 'email') {
    if (!this.sb) throw new Error('Supabase belum siap');
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanToken = String(token || '').replace(/\D/g, '');
    if (cleanToken.length !== 6) {
      throw new Error('Masukkan lengkap 6 digit angka OTP.');
    }
    const typesToTry = preferredType === 'signup' ? ['signup', 'email'] : ['email', 'signup'];
    let lastError = null;
    for (const otpType of typesToTry) {
      const res = await this.sb.auth.verifyOtp({
        email: cleanEmail,
        token: cleanToken,
        type: otpType
      });
      if (!res.error) {
        const aal = await this.getAalStatus();
        if (aal.needsMfa) return { __mfaRequired: true, email: cleanEmail };
        const profile = await this.getProfile();
        if (profile) {
          this.saveQuickAccount({ ...profile, provider: 'email' });
        }
        return profile;
      }
      lastError = res.error;
    }
    throw lastError || new Error('Kode OTP salah atau sudah kedaluwarsa.');
  },
  async getAalStatus() {
    if (!this.sb || !this.sb.auth || !this.sb.auth.mfa) {
      return { currentLevel: null, nextLevel: null, needsMfa: false };
    }
    const { data, error } = await this.sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error || !data) {
      return { currentLevel: null, nextLevel: null, needsMfa: false };
    }
    const currentLevel = data.currentLevel || null;
    const nextLevel = data.nextLevel || null;
    return { currentLevel, nextLevel, needsMfa: Boolean(currentLevel !== 'aal2' && nextLevel === 'aal2') };
  },
  async getMfaState() {
    if (!this.sb || !this.sb.auth || !this.sb.auth.mfa) {
      return { supported: false, enabled: false, factor: null, factorId: null, activatedAt: '', currentLevel: null, nextLevel: null, needsMfa: false, factors: [], unverifiedFactors: [] };
    }
    const [aalRes, facRes] = await Promise.all([
      this.sb.auth.mfa.getAuthenticatorAssuranceLevel(),
      this.sb.auth.mfa.listFactors()
    ]);
    if (facRes.error) throw facRes.error;
    const allFactors = ((facRes.data && (facRes.data.all || facRes.data.totp)) || []).filter((f) => f && f.factor_type === 'totp');
    const verified = allFactors.find((f) => f.status === 'verified') || null;
    const currentLevel = (aalRes.data && aalRes.data.currentLevel) || null;
    const nextLevel = (aalRes.data && aalRes.data.nextLevel) || null;
    const state = {
      supported: true,
      enabled: Boolean(verified),
      factor: verified,
      factorId: verified ? verified.id : null,
      activatedAt: verified && verified.created_at ? verified.created_at : '',
      currentLevel,
      nextLevel,
      needsMfa: Boolean(currentLevel !== 'aal2' && nextLevel === 'aal2'),
      factors: allFactors,
      unverifiedFactors: allFactors.filter((f) => f.status !== 'verified')
    };
    window.__GF_MFA_SERVER_CACHE__ = {
      enabled: state.enabled,
      factorId: state.factorId,
      activatedAt: state.activatedAt,
      currentLevel: state.currentLevel,
      nextLevel: state.nextLevel
    };
    return state;
  },
  async mfaEnrollTotp(friendlyName) {
    if (!this.sb || !this.sb.auth || !this.sb.auth.mfa) throw new Error('Supabase MFA belum siap');
    const st = await this.getMfaState();
    for (const uv of st.unverifiedFactors) {
      try { await this.sb.auth.mfa.unenroll({ factorId: uv.id }); } catch (_) {}
    }
    const fname = friendlyName || ('GenZForex-' + Date.now());
    const { data, error } = await this.sb.auth.mfa.enroll({
      factorType: 'totp',
      issuer: 'GenZForex',
      friendlyName: fname
    });
    if (error) throw error;
    return {
      factorId: data.id,
      uri: (data.totp && data.totp.uri) || '',
      secret: (data.totp && data.totp.secret) || '',
      qrCode: (data.totp && data.totp.qr_code) || ''
    };
  },
  async mfaVerifyTotp(factorId, code) {
    if (!this.sb || !this.sb.auth || !this.sb.auth.mfa) throw new Error('Supabase MFA belum siap');
    const cleanCode = String(code || '').replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      throw new Error('Masukkan lengkap 6 digit kode Google Authenticator.');
    }
    let targetId = factorId;
    if (!targetId) {
      const st = await this.getMfaState();
      targetId = st.factorId;
    }
    if (!targetId) throw new Error('Faktor Google Authenticator belum ditemukan.');
    const ch = await this.sb.auth.mfa.challenge({ factorId: targetId });
    if (ch.error) throw new Error(/invalid totp|invalid.*code|expired/i.test(String(ch.error.message || '')) ? 'Kode 6 digit salah atau sudah kedaluwarsa.' : (ch.error.message || 'Gagal memulai verifikasi 2FA.'));
      const vf = await this.sb.auth.mfa.verify({
      factorId: targetId,
      challengeId: ch.data.id,
      code: cleanCode
    });
    if (vf.error) throw new Error(/invalid totp|invalid.*code|expired/i.test(String(vf.error.message || '')) ? 'Kode 6 digit salah atau sudah kedaluwarsa. Periksa waktu HP lalu coba lagi.' : (/rate|many/i.test(String(vf.error.message || '')) ? 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.' : (vf.error.message || 'Verifikasi 2FA gagal.')));
    try { await this.getMfaState(); } catch (_) {}
    return { ok: true, factorId: targetId, data: vf.data };
  },
  async mfaUnenrollTotp(factorId) {
    if (!this.sb || !this.sb.auth || !this.sb.auth.mfa) throw new Error('Supabase MFA belum siap');
    let targetId = factorId;
    if (!targetId) {
      const st = await this.getMfaState();
      targetId = st.factorId;
    }
    if (!targetId) return { ok: true };
    const { data, error } = await this.sb.auth.mfa.unenroll({ factorId: targetId });
    if (error) throw error;
    try { await this.sb.auth.refreshSession(); } catch (_) {}
    window.__GF_MFA_SERVER_CACHE__ = {
      enabled: false,
      factorId: null,
      activatedAt: '',
      currentLevel: 'aal1',
      nextLevel: 'aal1'
    };
    return data;
  }
};
