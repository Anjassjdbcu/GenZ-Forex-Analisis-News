window.GenzDB = {
  sb: null,
  fbDb: null,

  init() {
    const cfg = window.APP_CONFIG || {};
    if (window.supabase && cfg.supabase?.url?.startsWith('http')) {
      this.sb = window.supabase.createClient(cfg.supabase.url, cfg.supabase.anonKey);
    }
    if (window.firebase && cfg.firebase?.apiKey) {
      if (!firebase.apps.length) firebase.initializeApp(cfg.firebase);
      this.fbDb = firebase.database();
    }
    return { supabase: Boolean(this.sb), firebase: Boolean(this.fbDb) };
  },

  // === 1. SUPABASE AUTH & PROFIL ===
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
    return data;
  },

  async login(email, password) {
    if (!this.sb) throw new Error('Supabase belum siap');
    const { data, error } = await this.sb.auth.signInWithPassword({
      email: email.trim(),
      password
    });
    if (error) throw error;
    return await this.getProfile();
  },

  async logout() {
    if (this.sb) await this.sb.auth.signOut();
    localStorage.removeItem('genz_profile_cache');
  },

  async getProfile() {
    if (!this.sb) return JSON.parse(localStorage.getItem('genz_profile_cache') || 'null');
    const { data: { user } } = await this.sb.auth.getUser();
    if (!user) return null;

    let { data: profile } = await this.sb
      .from('users_profile')
      .select('*')
      .eq('id', user.id)
      .single();

    if (!profile) {
      const fallback = {
        id: user.id,
        username: user.user_metadata?.username || user.email.split('@')[0],
        email: user.email,
        role: 'trial',
        active_plan: 'Free Trial 7 Hari',
        trial_expires_at: new Date(Date.now() + 7 * 86400000).toISOString()
      };
      const res = await this.sb.from('users_profile').upsert(fallback).select().single();
      profile = res.data || fallback;
    }
    localStorage.setItem('genz_profile_cache', JSON.stringify(profile));
    return profile;
  },

  getAccessStatus(profile) {
    if (!profile) return { loggedIn: false, allowed: false, label: 'Belum Login' };
    if (profile.role === 'dev' || profile.role === 'vip') {
      return { loggedIn: true, allowed: true, role: profile.role, label: profile.active_plan || 'VIP Aktif' };
    }
    const now = Date.now();
    const exp = new Date(profile.trial_expires_at).getTime();
    const diffMs = exp - now;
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
      daysLeft: days,
      hoursLeft: hours,
      label: `Trial: ${days}h ${hours}j tersisa`
    };
  },

  // === 2. SUPABASE PEMBAYARAN PAKET ===
  async submitSubscription(planName, amountIdr, paymentMethod, proofNote) {
    const profile = await this.getProfile();
    if (!profile) throw new Error('Silakan login terlebih dahulu');
    const { data, error } = await this.sb.from('subscriptions').insert({
      user_id: profile.id,
      username: profile.username,
      plan_name: planName,
      amount_idr: amountIdr,
      payment_method: paymentMethod,
      proof_note: proofNote || ''
    }).select().single();
    if (error) throw error;
    return data;
  },

  // === 3. FIREBASE REALTIME (SINYAL, NEWS, CS) ===
  listenSignals(onUpdate) {
    if (!this.fbDb) return;
    this.fbDb.ref('signals').limitToLast(20).on('value', (snap) => {
      const val = snap.val() || {};
      const list = Object.entries(val).map(([id, item]) => ({ id, ...item })).reverse();
      onUpdate(list);
    });
  },

  async pushSignal(signal) {
    if (!this.fbDb) throw new Error('Firebase belum siap');
    return await this.fbDb.ref('signals').push({
      ...signal,
      createdAt: Date.now()
    });
  },

  listenNews(onUpdate) {
    if (!this.fbDb) return;
    this.fbDb.ref('news').limitToLast(25).on('value', (snap) => {
      const val = snap.val() || {};
      const list = Object.entries(val).map(([id, item]) => ({ id, ...item })).reverse();
      onUpdate(list);
    });
  },

  async pushNews(newsItem) {
    if (!this.fbDb) throw new Error('Firebase belum siap');
    return await this.fbDb.ref('news').push({
      ...newsItem,
      createdAt: Date.now()
    });
  },

  listenCSChat(userId, onUpdate) {
    if (!this.fbDb || !userId) return;
    this.fbDb.ref(`cs_chats/${userId}`).limitToLast(50).on('value', (snap) => {
      const val = snap.val() || {};
      const msgs = Object.entries(val).map(([id, item]) => ({ id, ...item }));
      onUpdate(msgs);
    });
  },

  async sendCSMessage(userId, username, text, sender = 'user') {
    if (!this.fbDb || !userId) throw new Error('Login dulu untuk chat CS');
    return await this.fbDb.ref(`cs_chats/${userId}`).push({
      username,
      sender,
      text: text.trim(),
      timestamp: Date.now()
    });
  }
};
