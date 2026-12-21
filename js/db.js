window.GenzDB = {
  sb: null,
  QUICK_KEY: 'genz_quick_accounts_v1',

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
      const clean = raw.map((item) => {
        if (item && Object.prototype.hasOwnProperty.call(item, 'secret')) {
          dirty = true;
          const { secret, ...rest } = item;
          return rest;
        }
        return item;
      });
      if (dirty) {
        localStorage.setItem(this.QUICK_KEY, JSON.stringify(clean.slice(0, 3)));
      }
      return clean;
    } catch (_) {
      return [];
    }
  },

  saveQuickAccount(profile) {
    if (!profile || !profile.email) return;
    const list = this.getQuickAccounts().filter((a) => a.email !== profile.email);
    list.unshift({
      id: profile.id || profile.email,
      username: profile.username || profile.email.split('@')[0],
      email: profile.email,
      provider: profile.provider || 'email',
      savedAt: Date.now()
    });
    try { localStorage.setItem(this.QUICK_KEY, JSON.stringify(list.slice(0, 5))); } catch (_) {}
  },

  removeQuickAccount(email) {
    const list = this.getQuickAccounts().filter((a) => a.email !== email);
    try { localStorage.setItem(this.QUICK_KEY, JSON.stringify(list)); } catch (_) {}
  },

  async quickLogin(email) {
    if (!this.sb) throw new Error('Supabase belum siap');
    const acc = this.getQuickAccounts().find((a) => a.email === email);
    if (!acc) throw new Error('Akun Login Langsung tidak ditemukan.');

    const { data: { session } } = await this.sb.auth.getSession();
    if (session?.user?.email === email) {
      return await this.getProfile();
    }


    if (['google', 'facebook'].includes(acc.provider)) {
      return await this.loginWithOAuth(acc.provider);
    }

    throw new Error('Sesi berakhir, silakan masuk kembali menggunakan email/password atau kode OTP.');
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
    let targetEmail = identifier.trim();

    if (!targetEmail.includes('@')) {
      const { data: resolvedEmail, error: rpcErr } = await this.sb.rpc(
        'resolve_email_by_username',
        { p_username: targetEmail }
      );
      if (rpcErr || !resolvedEmail) {
        throw new Error('Username tidak ditemukan. Silakan masuk menggunakan alamat email terdaftar.');
      }
      targetEmail = String(resolvedEmail).trim();
    }

    const { data, error } = await this.sb.auth.signInWithPassword({
      email: targetEmail,
      password
    });
    if (error) throw error;
    const profile = await this.getProfile();
    if (profile && !isQuick) {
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
    try {
      localStorage.removeItem('genz_profile_cache');
      localStorage.removeItem('gfxc_news_all_nvidia_cache_v26');
      localStorage.removeItem('gfxc_last_auto2h_slot');
    } catch (_) {}
  },

  async getProfile() {
    if (!this.sb) return null;
    const { data: { user } } = await this.sb.auth.getUser();
    if (!user) return null;

    const provider = user.app_metadata?.provider || 'email';
    const metaName = user.user_metadata?.full_name || user.user_metadata?.name || user.user_metadata?.username;

    let { data: profile } = await this.sb
      .from('users_profile')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile) {
      const fallback = {
        id: user.id,
        username: (metaName || user.email.split('@')[0]).trim(),
        email: user.email,
        role: 'trial',
        active_plan: 'Free Trial 7 Hari',
        trial_expires_at: new Date(Date.now() + 7 * 86400000).toISOString()
      };
      const res = await this.sb.from('users_profile').upsert(fallback).select().single();
      profile = res.data || fallback;
    }

    try { localStorage.setItem('genz_profile_cache', JSON.stringify(profile)); } catch (_) {}
    this.saveQuickAccount({ ...profile, provider });
    return profile;
  },

  getAccessStatus(profile) {
    if (!profile) return { loggedIn: false, allowed: false, label: 'Belum Login' };
    const role = String(profile.role || '').trim().toLowerCase();
    if (role === 'developer' || role === 'dev' || role === 'vip') {
      return { loggedIn: true, allowed: true, role: profile.role, label: profile.active_plan || 'VIP Aktif' };
    }
    const diffMs = new Date(profile.trial_expires_at).getTime() - Date.now();
    if (diffMs <= 0) {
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
};
