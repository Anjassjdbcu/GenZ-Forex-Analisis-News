(function () {
  const state = {
    profile: null,
    access: { loggedIn: false, allowed: false, label: 'Belum Login' },
    signals: [],
    news: [],
    chats: [],
    subs: [],
    devUnlocked: localStorage.getItem('genz_dev_unlocked') === '1'
  };

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const fmtTime = (ts) => {
    if (!ts) return 'Baru saja';
    const d = new Date(ts);
    return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
  };

  function showToast(msg, isError = false) {
    let el = document.getElementById('genzToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'genzToast';
      el.style.cssText = 'position:fixed;top:68px;left:50%;transform:translateX(-50%);z-index:9999;max-width:92vw;padding:10px 16px;border-radius:14px;font-size:12px;font-weight:600;backdrop-filter:blur(14px);box-shadow:0 10px 30px rgba(0,0,0,0.35);transition:opacity .25s ease;';
      document.body.appendChild(el);
    }
    el.style.background = isError ? 'rgba(220,38,38,0.92)' : 'rgba(15,23,42,0.92)';
    el.style.color = '#fff';
    el.style.border = isError ? '1px solid rgba(254,202,202,0.4)' : '1px solid rgba(56,189,248,0.45)';
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.style.opacity = '0'; }, 3600);
  }

  function renderAccessBadge() {
    const beranda = document.getElementById('view-beranda');
    if (!beranda) return;
    const topCard = beranda.querySelector('.wireframe-box');
    if (!topCard) return;
    const label = state.profile
      ? `${esc(state.profile.username)} (${esc(state.access.label)})`
      : 'Mode Tamu — Login di Menu';
    const badge = state.profile
      ? (state.access.allowed ? 'AKTIF' : 'EXPIRED')
      : 'DAFTAR 7H';
    topCard.innerHTML = `
      <span class="text-xs theme-muted">Akses: <strong style="color:var(--text-main)">${label}</strong></span>
      <button type="button" onclick="window.switchTab('menu', true, true)" class="px-2.5 py-1 rounded-full theme-sub text-[10px] font-bold tracking-wider">${badge}</button>
    `;
  }

  function renderSignals() {
    const beranda = document.getElementById('view-beranda');
    if (!beranda) return;
    let box = document.getElementById('liveSignalsBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'liveSignalsBox';
      box.className = 'wireframe-box anim-card space-y-2.5';
      beranda.appendChild(box);
    }
    const list = state.signals.length ? state.signals : [
      { pair: 'XAU/USD', action: 'BUY', entry: '2648.50', sl: '2638.00', tp1: '2662.00', tp2: '2675.00', note: 'Menunggu sinyal live dari server...', createdAt: Date.now() }
    ];
    box.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="text-[11px] font-bold uppercase tracking-wider theme-muted">Sinyal Trading Live (Realtime)</span>
        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full theme-sub">● LIVE</span>
      </div>
      <div class="space-y-2">
        ${list.slice(0, 6).map((s) => {
          const isBuy = String(s.action).toUpperCase() === 'BUY';
          const pillBg = isBuy ? 'background:rgba(16,185,129,0.18);color:#34d399;' : 'background:rgba(244,63,94,0.18);color:#fb7185;';
          return `
            <div class="p-3 rounded-xl theme-sub space-y-1.5">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <strong class="text-xs">${esc(s.pair)}</strong>
                  <span style="${pillBg}" class="px-2 py-0.5 rounded-md text-[10px] font-extrabold">${esc(s.action)}</span>
                </div>
                <span class="text-[10px] theme-muted">${fmtTime(s.createdAt)}</span>
              </div>
              <div class="grid grid-cols-3 gap-1.5 text-[11px]">
                <div><span class="theme-muted">Entry:</span> <strong>${esc(s.entry)}</strong></div>
                <div><span class="theme-muted">SL:</span> <strong>${esc(s.sl)}</strong></div>
                <div><span class="theme-muted">TP:</span> <strong>${esc(s.tp1 || s.tp2 || '-')}</strong></div>
              </div>
              ${s.note ? `<p class="text-[11px] theme-muted">${esc(s.note)}</p>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderNews() {
    const sec = document.getElementById('view-news');
    if (!sec) return;
    const boxes = sec.querySelectorAll('.wireframe-box');
    const target = boxes[1] || sec;
    const items = state.news.length ? state.news : [
      { title: 'US Non-Farm Payrolls (NFP)', currency: 'USD', impact: 'HIGH', forecast: '185K', previous: '199K', detail: 'Menunggu rilis data ekonomi real-time dari server.', createdAt: Date.now() },
      { title: 'FOMC Interest Rate Decision', currency: 'USD', impact: 'HIGH', forecast: '4.50%', previous: '4.75%', detail: 'Volatilitas tinggi pada XAU/USD & EUR/USD.', createdAt: Date.now() }
    ];
    target.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="text-[11px] font-bold uppercase tracking-wider theme-muted">Feed Berita & Kalender Makro</span>
        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full theme-sub">${items.length} Update</span>
      </div>
      <div class="space-y-2">
        ${items.map((n) => {
          const high = String(n.impact).toUpperCase() === 'HIGH';
          const badgeStyle = high ? 'background:rgba(239,68,68,0.2);color:#f87171;' : 'background:rgba(245,158,11,0.2);color:#fbbf24;';
          return `
            <div class="p-3 rounded-xl theme-sub space-y-1">
              <div class="flex items-center justify-between gap-2">
                <span class="text-[10px] font-extrabold px-2 py-0.5 rounded" style="${badgeStyle}">${esc(n.currency || 'USD')} • ${esc(n.impact || 'HIGH')}</span>
                <span class="text-[10px] theme-muted">${fmtTime(n.createdAt)}</span>
              </div>
              <div class="text-xs font-bold">${esc(n.title)}</div>
              <div class="text-[11px] theme-muted">Forecast: <strong>${esc(n.forecast || '-')}</strong> | Prev: <strong>${esc(n.previous || '-')}</strong></div>
              ${n.detail ? `<p class="text-[11px] theme-muted">${esc(n.detail)}</p>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderPaket() {
    const sec = document.getElementById('view-paket');
    if (!sec) return;
    const boxes = sec.querySelectorAll('.wireframe-box');
    const target = boxes[1] || sec;
    const plans = [
      { name: 'Klasik (30 Hari)', price: 99000, desc: 'Sinyal Harian XAU/USD & News Alert' },
      { name: 'Pro Trader (30 Hari)', price: 199000, desc: 'Semua Pair + AI Scanner + Prioritas CS' },
      { name: 'Supper VIP (Lifetime)', price: 499000, desc: 'Akses Penuh Tanpa Batas & Mentoring' }
    ];
    target.innerHTML = `
      <div class="text-[11px] font-bold uppercase tracking-wider theme-muted">Pilih Paket Langganan</div>
      <div class="space-y-2">
        ${plans.map((p) => `
          <div class="p-3 rounded-xl theme-sub flex items-center justify-between gap-2">
            <div>
              <div class="text-xs font-bold">${esc(p.name)}</div>
              <div class="text-[11px] theme-muted">${esc(p.desc)}</div>
              <div class="text-xs font-extrabold mt-0.5">Rp ${p.price.toLocaleString('id-ID')}</div>
            </div>
            <button type="button" onclick="window.GenzUI.selectPlan('${esc(p.name)}', ${p.price})" class="px-3 py-1.5 rounded-lg text-[11px] font-bold" style="background:rgba(56,189,248,0.22);border:1px solid rgba(56,189,248,0.4);">Pilih</button>
          </div>
        `).join('')}
      </div>
      <form id="subPayForm" class="p-3 rounded-xl theme-sub space-y-2.5">
        <div class="text-xs font-bold">Konfirmasi Pembayaran (Supabase)</div>
        <input id="payPlanName" type="text" readonly value="Pro Trader (30 Hari)" class="w-full px-3 py-2 rounded-lg text-xs theme-sub" />
        <input id="payAmount" type="hidden" value="199000" />
        <select id="payMethod" class="w-full px-3 py-2 rounded-lg text-xs theme-sub">
          <option value="QRIS All Payment">QRIS (DANA / OVO / GoPay / Mobile Banking)</option>
          <option value="Transfer Bank BNI">Transfer Bank BNI</option>
          <option value="Transfer Bank BCA">Transfer Bank BCA</option>
        </select>
        <input id="payNote" type="text" required placeholder="Nama pengirim / No. Referensi transfer..." class="w-full px-3 py-2 rounded-lg text-xs theme-sub" />
        <button type="submit" class="w-full py-2 rounded-lg text-xs font-bold" style="background:linear-gradient(135deg,#0ea5e9,#6366f1);color:#fff;">Kirim Konfirmasi Pembayaran</button>
      </form>
      ${state.subs.length ? `
        <div class="space-y-1.5">
          <div class="text-[11px] font-bold theme-muted">Riwayat Pengajuan Paket Kamu:</div>
          ${state.subs.map((r) => `
            <div class="p-2.5 rounded-lg theme-sub flex items-center justify-between text-[11px]">
              <span><strong>${esc(r.plan_name)}</strong> (${esc(r.payment_method)})</span>
              <span class="uppercase font-bold">${esc(r.status)}</span>
            </div>
          `).join('')}
        </div>
      ` : ''}
    `;
    const form = document.getElementById('subPayForm');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        try {
          const plan = document.getElementById('payPlanName').value;
          const amt = Number(document.getElementById('payAmount').value || 0);
          const method = document.getElementById('payMethod').value;
          const note = document.getElementById('payNote').value;
          await window.GenzDB.submitSubscription(plan, amt, method, note);
          showToast('Konfirmasi pembayaran terkirim! Admin akan segera memverifikasi.');
          await loadUserSubscriptions();
          renderPaket();
        } catch (err) {
          showToast(err.message || 'Gagal mengirim pembayaran. Login dulu di Menu.', true);
        }
      };
    }
  }

  function renderCS() {
    const sec = document.getElementById('view-cs');
    if (!sec) return;
    const boxes = sec.querySelectorAll('.wireframe-box');
    const target = boxes[1] || sec;
    if (!state.profile) {
      target.innerHTML = `
        <div class="p-4 text-center space-y-2">
          <p class="text-xs theme-muted">Silakan login terlebih dahulu di tab <strong>Menu</strong> untuk memulai Live Chat CS.</p>
          <button type="button" onclick="window.switchTab('menu', true, true)" class="px-4 py-2 rounded-xl text-xs font-bold" style="background:linear-gradient(135deg,#0ea5e9,#6366f1);color:#fff;">Buka Menu Login</button>
        </div>
      `;
      return;
    }
    target.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="text-[11px] font-bold uppercase tracking-wider theme-muted">Live Chat CS (Realtime Firebase)</span>
        <span class="text-[10px] theme-muted">ID: ${esc(state.profile.username)}</span>
      </div>
      <div id="csChatStream" class="space-y-2 max-h-64 overflow-y-auto p-2 rounded-xl theme-sub">
        ${state.chats.length ? state.chats.map((m) => {
          const isMe = m.sender === 'user';
          return `
            <div class="p-2.5 rounded-xl text-xs ${isMe ? 'ml-6' : 'mr-6'}" style="${isMe ? 'background:rgba(14,165,233,0.22);' : 'background:rgba(148,163,184,0.16);'}">
              <div class="flex justify-between text-[10px] theme-muted mb-0.5">
                <strong>${esc(m.username || (isMe ? 'Kamu' : 'Admin CS'))}</strong>
                <span>${fmtTime(m.timestamp)}</span>
              </div>
              <div>${esc(m.text)}</div>
            </div>
          `;
        }).join('') : '<div class="text-center text-xs theme-muted py-6">Belum ada pesan. Tulis kendala atau pertanyaan kamu di bawah.</div>'}
      </div>
      <form id="csChatForm" class="flex gap-2">
        <input id="csInputMsg" type="text" required placeholder="Ketik pesan ke Customer Service..." class="flex-1 px-3 py-2 rounded-xl text-xs theme-sub" />
        <button type="submit" class="px-4 py-2 rounded-xl text-xs font-bold" style="background:linear-gradient(135deg,#0ea5e9,#6366f1);color:#fff;">Kirim</button>
      </form>
    `;
    const stream = document.getElementById('csChatStream');
    if (stream) stream.scrollTop = stream.scrollHeight;
    const form = document.getElementById('csChatForm');
    if (form) {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const inp = document.getElementById('csInputMsg');
        const txt = inp.value.trim();
        if (!txt) return;
        inp.value = '';
        try {
          await window.GenzDB.sendCSMessage(state.profile.id, state.profile.username, txt, 'user');
        } catch (err) {
          showToast(err.message || 'Gagal mengirim pesan', true);
        }
      };
    }
  }

  function renderMenu() {
    const sec = document.getElementById('view-menu');
    if (!sec) return;
    const boxes = sec.querySelectorAll('.wireframe-box');
    const target = boxes[1] || sec;

    if (!state.profile) {
      target.innerHTML = `
        <div class="space-y-3">
          <div class="flex gap-2">
            <button type="button" id="tabBtnLogin" class="flex-1 py-2 rounded-xl text-xs font-bold theme-sub">Masuk (Login)</button>
            <button type="button" id="tabBtnReg" class="flex-1 py-2 rounded-xl text-xs font-bold" style="background:rgba(56,189,248,0.22);border:1px solid rgba(56,189,248,0.4);">Daftar (Free 7 Hari)</button>
          </div>
          <form id="authRegForm" class="space-y-2.5">
            <input id="regUsername" type="text" required placeholder="Username (contoh: anjas_fx)" class="w-full px-3 py-2.5 rounded-xl text-xs theme-sub" />
            <input id="regEmail" type="email" required placeholder="Alamat Email Aktif" class="w-full px-3 py-2.5 rounded-xl text-xs theme-sub" />
            <input id="regPass" type="password" minlength="6" required placeholder="Password (minimal 6 karakter)" class="w-full px-3 py-2.5 rounded-xl text-xs theme-sub" />
            <button type="submit" class="w-full py-2.5 rounded-xl text-xs font-bold" style="background:linear-gradient(135deg,#0ea5e9,#6366f1);color:#fff;">Daftar & Kirim Link Verifikasi Email</button>
            <p class="text-[11px] theme-muted">Setelah mendaftar, buka kotak masuk/spam email kamu dan klik tautan verifikasi sebelum login.</p>
          </form>
          <form id="authLoginForm" class="hidden space-y-2.5">
            <input id="logEmail" type="email" required placeholder="Email Terdaftar" class="w-full px-3 py-2.5 rounded-xl text-xs theme-sub" />
            <input id="logPass" type="password" required placeholder="Password" class="w-full px-3 py-2.5 rounded-xl text-xs theme-sub" />
            <button type="submit" class="w-full py-2.5 rounded-xl text-xs font-bold" style="background:linear-gradient(135deg,#10b981,#0ea5e9);color:#fff;">Masuk ke Akun</button>
          </form>
        </div>
      `;
      const fReg = document.getElementById('authRegForm');
      const fLog = document.getElementById('authLoginForm');
      document.getElementById('tabBtnLogin').onclick = () => { fReg.classList.add('hidden'); fLog.classList.remove('hidden'); };
      document.getElementById('tabBtnReg').onclick = () => { fLog.classList.add('hidden'); fReg.classList.remove('hidden'); };

      fReg.onsubmit = async (e) => {
        e.preventDefault();
        try {
          const u = document.getElementById('regUsername').value;
          const em = document.getElementById('regEmail').value;
          const pw = document.getElementById('regPass').value;
          await window.GenzDB.register(em, pw, u);
          showToast('Pendaftaran berhasil! Cek email kamu & klik link verifikasi sebelum login.');
          fReg.reset();
          fReg.classList.add('hidden');
          fLog.classList.remove('hidden');
        } catch (err) {
          showToast(err.message || 'Pendaftaran gagal', true);
        }
      };

      fLog.onsubmit = async (e) => {
        e.preventDefault();
        try {
          const em = document.getElementById('logEmail').value;
          const pw = document.getElementById('logPass').value;
          await window.GenzDB.login(em, pw);
          showToast('Login berhasil! Selamat datang kembali.');
          await syncAll();
        } catch (err) {
          showToast(err.message || 'Login gagal. Pastikan email sudah diverifikasi.', true);
        }
      };
      return;
    }

    const p = state.profile;
    const isDev = p.role === 'dev' || state.devUnlocked;
    target.innerHTML = `
      <div class="space-y-3">
        <div class="p-3 rounded-xl theme-sub space-y-1.5">
          <div class="flex items-center justify-between">
            <strong class="text-sm">${esc(p.username)}</strong>
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold" style="background:rgba(16,185,129,0.2);color:#34d399;">${esc(state.access.label)}</span>
          </div>
          <div class="text-[11px] theme-muted">Email: ${esc(p.email)}</div>
          <div class="text-[10px] theme-muted font-mono">User ID: ${esc(p.id)}</div>
        </div>

        ${!isDev ? `
          <form id="unlockDevForm" class="flex gap-2">
            <input id="devCodeInput" type="password" placeholder="Kode Akses Developer..." class="flex-1 px-3 py-2 rounded-xl text-xs theme-sub" />
            <button type="submit" class="px-3 py-2 rounded-xl text-xs font-bold theme-sub">Buka Dev</button>
          </form>
        ` : `
          <div class="p-3 rounded-xl theme-sub space-y-3" style="border:1px solid rgba(56,189,248,0.45);">
            <div class="text-xs font-extrabold">Panel Broadcast Real-Time (Dev Mode)</div>
            <form id="devSignalForm" class="space-y-2">
              <div class="text-[11px] font-bold theme-muted">Kirim Sinyal Trading Live</div>
              <div class="grid grid-cols-2 gap-2">
                <input id="sigPair" type="text" value="XAU/USD" required placeholder="Pair" class="px-2.5 py-1.5 rounded-lg text-xs theme-sub" />
                <select id="sigAction" class="px-2.5 py-1.5 rounded-lg text-xs theme-sub">
                  <option value="BUY">BUY</option>
                  <option value="SELL">SELL</option>
                </select>
              </div>
              <div class="grid grid-cols-3 gap-1.5">
                <input id="sigEntry" type="text" required placeholder="Entry" class="px-2 py-1.5 rounded-lg text-xs theme-sub" />
                <input id="sigSl" type="text" required placeholder="SL" class="px-2 py-1.5 rounded-lg text-xs theme-sub" />
                <input id="sigTp" type="text" required placeholder="TP1" class="px-2 py-1.5 rounded-lg text-xs theme-sub" />
              </div>
              <input id="sigNote" type="text" placeholder="Catatan analisa (opsional)..." class="w-full px-2.5 py-1.5 rounded-lg text-xs theme-sub" />
              <button type="submit" class="w-full py-2 rounded-lg text-xs font-bold" style="background:linear-gradient(135deg,#10b981,#0ea5e9);color:#fff;">Broadcast Sinyal Sekarang</button>
            </form>
            <hr style="opacity:0.15;" />
            <form id="devNewsForm" class="space-y-2">
              <div class="text-[11px] font-bold theme-muted">Kirim Breaking News / Kalender Ekonomi</div>
              <input id="newsTitle" type="text" required placeholder="Judul Berita (contoh: CPI US Rilis!)" class="w-full px-2.5 py-1.5 rounded-lg text-xs theme-sub" />
              <div class="grid grid-cols-3 gap-1.5">
                <input id="newsCurr" type="text" value="USD" placeholder="Mata Uang" class="px-2 py-1.5 rounded-lg text-xs theme-sub" />
                <select id="newsImpact" class="px-2 py-1.5 rounded-lg text-xs theme-sub">
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                </select>
                <input id="newsForecast" type="text" placeholder="Forecast" class="px-2 py-1.5 rounded-lg text-xs theme-sub" />
              </div>
              <input id="newsDetail" type="text" placeholder="Dampak ke XAU/USD..." class="w-full px-2.5 py-1.5 rounded-lg text-xs theme-sub" />
              <button type="submit" class="w-full py-2 rounded-lg text-xs font-bold" style="background:linear-gradient(135deg,#f59e0b,#ef4444);color:#fff;">Broadcast News Sekarang</button>
            </form>
          </div>
        `}

        <button type="button" id="btnLogout" class="w-full py-2.5 rounded-xl text-xs font-bold" style="background:rgba(239,68,68,0.2);color:#fca5a5;">Keluar dari Akun (Logout)</button>
      </div>
    `;

    const btnOut = document.getElementById('btnLogout');
    if (btnOut) {
      btnOut.onclick = async () => {
        await window.GenzDB.logout();
        state.profile = null;
        state.access = window.GenzDB.getAccessStatus(null);
        state.chats = [];
        state.subs = [];
        showToast('Berhasil keluar dari akun.');
        renderAll();
      };
    }

    const fUnlock = document.getElementById('unlockDevForm');
    if (fUnlock) {
      fUnlock.onsubmit = (e) => {
        e.preventDefault();
        const code = document.getElementById('devCodeInput').value.trim();
        if (code === window.APP_CONFIG.devCode) {
          state.devUnlocked = true;
          localStorage.setItem('genz_dev_unlocked', '1');
          showToast('Panel Developer Aktif!');
          renderMenu();
        } else {
          showToast('Kode Developer salah.', true);
        }
      };
    }

    const fSig = document.getElementById('devSignalForm');
    if (fSig) {
      fSig.onsubmit = async (e) => {
        e.preventDefault();
        try {
          await window.GenzDB.pushSignal({
            pair: document.getElementById('sigPair').value.trim(),
            action: document.getElementById('sigAction').value,
            entry: document.getElementById('sigEntry').value.trim(),
            sl: document.getElementById('sigSl').value.trim(),
            tp1: document.getElementById('sigTp').value.trim(),
            note: document.getElementById('sigNote').value.trim()
          });
          fSig.reset();
          showToast('Sinyal live berhasil dikirim ke semua pengguna!');
        } catch (err) {
          showToast(err.message || 'Gagal kirim sinyal', true);
        }
      };
    }

    const fNews = document.getElementById('devNewsForm');
    if (fNews) {
      fNews.onsubmit = async (e) => {
        e.preventDefault();
        try {
          await window.GenzDB.pushNews({
            title: document.getElementById('newsTitle').value.trim(),
            currency: document.getElementById('newsCurr').value.trim(),
            impact: document.getElementById('newsImpact').value,
            forecast: document.getElementById('newsForecast').value.trim(),
            detail: document.getElementById('newsDetail').value.trim()
          });
          fNews.reset();
          showToast('Breaking News berhasil dikirim real-time!');
        } catch (err) {
          showToast(err.message || 'Gagal kirim news', true);
        }
      };
    }
  }

  async function loadUserSubscriptions() {
    if (!window.GenzDB?.sb || !state.profile) return;
    const { data } = await window.GenzDB.sb
      .from('subscriptions')
      .select('*')
      .eq('user_id', state.profile.id)
      .order('created_at', { ascending: false });
    state.subs = data || [];
  }

  function renderAll() {
    renderAccessBadge();
    renderSignals();
    renderNews();
    renderPaket();
    renderCS();
    renderMenu();
  }

  async function syncAll() {
    try {
      state.profile = await window.GenzDB.getProfile();
    } catch (_) {
      state.profile = null;
    }
    state.access = window.GenzDB.getAccessStatus(state.profile);
    if (state.profile) {
      await loadUserSubscriptions();
      window.GenzDB.listenCSChat(state.profile.id, (msgs) => {
        state.chats = msgs;
        renderCS();
      });
    }
    renderAll();
  }

  window.GenzUI = {
    selectPlan(name, price) {
      const pInp = document.getElementById('payPlanName');
      const aInp = document.getElementById('payAmount');
      if (pInp) pInp.value = name;
      if (aInp) aInp.value = price;
      showToast(`Paket "${name}" dipilih. Lengkapi konfirmasi di bawah.`);
    }
  };

  window.addEventListener('DOMContentLoaded', async () => {
    if (!window.GenzDB) return;
    window.GenzDB.init();

    let firstSig = true;
    window.GenzDB.listenSignals((list) => {
      state.signals = list;
      renderSignals();
      if (!firstSig && list.length) {
        showToast(`Sinyal Baru: ${list[0].pair} ${list[0].action} @ ${list[0].entry}`);
      }
      firstSig = false;
    });

    let firstNews = true;
    window.GenzDB.listenNews((list) => {
      state.news = list;
      renderNews();
      if (!firstNews && list.length) {
        showToast(`Breaking News (${list[0].currency}): ${list[0].title}`);
      }
      firstNews = false;
    });

    await syncAll();
  });
})();
