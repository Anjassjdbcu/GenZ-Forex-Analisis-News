/* === KARTU PEMBUATAN MEMBER (ONBOARDING) === */
(() => {
  "use strict";
  const OV_ID = "gfxc-mc-overlay", ST_ID = "gfxc-mc-style", OPEN_FLAG = "gfxc_open_profil_after_card";
  const DEV_EMAIL = "anjassghhbv@gmail.com", ADMIN_EMAIL = "nupidinikhsan@gmail.com";
  const BAD_NAMES = new Set(["developer","admin","pengembang","owner","superadmin","administrator"]);
  const BAD_HANDLES = new Set(["@developer","@admin","@pengembang","@owner","@superadmin","@administrator","@staff","@mod","@moderator","@cs","@system"]);
  let ovEl = null, busy = false, doneUid = "", escOn = false, subOn = false, tmr = null, tries = 0;

  if (!window.__GFXC_FETCH_406_SHIM__) {
    window.__GFXC_FETCH_406_SHIM__ = true;
    const orig = window.fetch.bind(window), rxR = new RegExp("supabase\\.co/rest/v1/", "i"), rxA = new RegExp("(?:username|trader_name|nama_trader)=eq\\.", "i");
    window.fetch = async (inp, init) => {
      const res = await orig(inp, init), u = typeof inp === "string" ? inp : (inp && inp.url) || "";
      const m = ((init && init.method) || (inp && inp.method) || "GET").toUpperCase();
      if (m === "GET" && res.status === 406 && rxR.test(u) && rxA.test(u)) {
        const b = await res.clone().text().catch(() => "");
        if (b.includes("PGRST116") || b.includes("0 rows")) return new Response("null", { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return res;
    };
  }
  const getSb = () => (window.GenzDB && window.GenzDB.sb) || window.supabaseClient || null;
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const normN = (v) => String(v || "").replace(/\s+/g, " ").trim().slice(0, 40);
  const normH = (v) => { const c = String(v || "").trim().replace(/\s+/g, "").replace(/^@+/, "").replace(/[^a-zA-Z0-9._-]/g, ""); return c ? "@" + c.slice(0, 24) : ""; };
  const rxH = new RegExp("^@[a-zA-Z0-9._-]{3,24}$"), rxPK = new RegExp("gfxc_.*profil", "i"), rxId = new RegExp("[0-9a-f]{8}-[0-9a-f]{4}-", "i");
  const checkIn = (n, h) => n.length < 2 ? "Nama pengguna minimal 2 karakter." : BAD_NAMES.has(n.toLowerCase()) ? "Nama tersebut khusus sistem. Pilih nama lain." : h.length < 4 ? "Username minimal 3 karakter setelah @ (contoh: @bujang)." : !rxH.test(h) ? "Username hanya boleh huruf, angka, titik, _ atau -." : BAD_HANDLES.has(h.toLowerCase()) ? "Username tersebut khusus Admin/Developer. Pilih lain." : "";
  const stopP = () => { if (tmr) { clearInterval(tmr); tmr = null; } }, startP = () => { if (!tmr) tmr = setInterval(checkGate, 700); };
  const closeOv = () => { if (ovEl && ovEl.parentNode) ovEl.parentNode.removeChild(ovEl); ovEl = null; try { document.body.style.overflow = ""; } catch (_) {} };
  const blockEsc = (e) => { if (ovEl && (e.key === "Escape" || e.key === "Esc")) { e.preventDefault(); e.stopPropagation(); } };
  const goProfil = () => { try { window.location.hash = "#profil"; } catch (_) {} try { if (typeof window.switchTab === "function") window.switchTab("profil"); } catch (_) {} try { const b = document.querySelector('#nav-profil, [data-tab="profil"]'); if (b) b.click(); } catch (_) {} };
  function postReload() { try { if (sessionStorage.getItem(OPEN_FLAG) === "1") { sessionStorage.removeItem(OPEN_FLAG); setTimeout(goProfil, 120); setTimeout(goProfil, 700); } } catch (_) {} }
  function addStyle() {
    if (document.getElementById(ST_ID)) return;
    const s = mk("style"); s.id = ST_ID;
    s.textContent = [
      `#${OV_ID}{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(4,9,16,.84);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);font-family:Inter,system-ui,-apple-system,sans-serif;overflow-y:auto}`,
      `#${OV_ID} *{box-sizing:border-box}`,
      `.gfxc-mc-card{width:100%;max-width:420px;max-height:92dvh;overflow-y:auto;border-radius:24px;padding:24px 20px 22px;background:linear-gradient(165deg,rgba(14,24,36,.97),rgba(8,14,22,.98));border:1px solid rgba(56,189,248,.28);box-shadow:0 24px 64px rgba(0,0,0,.62),inset 0 1px 0 rgba(255,255,255,.08);position:relative;color:#f1f5f9}`,
      `.gfxc-mc-card::before{content:"";position:absolute;top:0;left:24px;right:24px;height:2px;border-radius:99px;background:linear-gradient(90deg,transparent,#22d3ee,#f5d07a,transparent)}`,
      `.gfxc-mc-bg{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#67e8f9;background:rgba(34,211,238,.12);border:1px solid rgba(34,211,238,.28);margin-bottom:12px}`,
      `.gfxc-mc-dt{width:6px;height:6px;border-radius:50%;background:#22d3ee;box-shadow:0 0 8px #22d3ee}`,
      `.gfxc-mc-tt{margin:0 0 6px;font-size:22px;font-weight:800;letter-spacing:-.02em;color:#fff}`,
      `.gfxc-mc-sb{margin:0 0 18px;font-size:13px;line-height:1.45;color:#94a3b8}`,
      `.gfxc-mc-pv{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;background:rgba(15,23,42,.72);border:1px solid rgba(148,163,184,.18);margin-bottom:18px}`,
      `.gfxc-mc-av{width:46px;height:46px;border-radius:50%;flex:0 0 46px;display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:800;color:#06121e;background:linear-gradient(135deg,#f5d07a,#22d3ee);box-shadow:0 0 0 2px rgba(34,211,238,.35)}`,
      `.gfxc-mc-pm{min-width:0;flex:1}.gfxc-mc-pl{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px}`,
      `.gfxc-mc-pn{font-size:16px;font-weight:800;color:#fff;word-break:break-word}.gfxc-mc-ph{font-size:13.5px;font-weight:700;color:#22d3ee;word-break:break-all}`,
      `.gfxc-mc-pc{margin-top:3px;font-size:11px;color:#64748b}.gfxc-mc-f{margin-bottom:14px}`,
      `.gfxc-mc-lb{display:block;margin-bottom:6px;font-size:12px;font-weight:700;color:#cbd5e1}`,
      `.gfxc-mc-in{width:100%;height:46px;padding:0 14px;border-radius:13px;border:1px solid rgba(148,163,184,.28);background:rgba(2,6,23,.72);color:#f8fafc;font-size:15px;font-weight:600;outline:none}`,
      `.gfxc-mc-in::placeholder{color:#64748b;font-weight:500}.gfxc-mc-in:focus{border-color:#22d3ee;box-shadow:0 0 0 3px rgba(34,211,238,.16)}`,
      `.gfxc-mc-ht{margin-top:5px;font-size:11.5px;color:#64748b}`,
      `.gfxc-mc-err{display:none;margin:0 0 12px;padding:10px 12px;border-radius:12px;font-size:12.5px;color:#fecaca;background:rgba(127,29,29,.35);border:1px solid rgba(248,113,113,.4)}.gfxc-mc-err.show{display:block}`,
      `.gfxc-mc-btn{width:100%;height:48px;border:0;border-radius:14px;font-size:14.5px;font-weight:800;color:#04121b;background:linear-gradient(135deg,#22d3ee,#34d399);cursor:pointer;box-shadow:0 10px 24px rgba(34,211,238,.25)}`,
      `.gfxc-mc-btn:disabled{opacity:.65;cursor:not-allowed}`
    ].join("");
    document.head.appendChild(s);
  }
  function syncCache(uid, dn, hd, em, row) {
    try { localStorage.setItem("gf_welcome_username", dn); } catch (_) {}
    try {
      const prev = JSON.parse(localStorage.getItem("genz_profile_cache") || "null") || {};
      const next = Object.assign({}, row || {}, prev, { id: uid, email: em || prev.email || "", display_name: dn, full_name: dn, username: dn, handle: hd, username_set: true });
      localStorage.setItem("genz_profile_cache", JSON.stringify(next)); window.__GF_LAST_PROFILE__ = next;
    } catch (_) {}
    try { window.__GF_USER_META_CACHE__ = Object.assign({}, window.__GF_USER_META_CACHE__ || {}, { gfxc_display_name: dn, full_name: dn, gfxc_username: hd, username: hd, gfxc_member_card_done: true }); } catch (_) {}
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !rxPK.test(k) || (uid && rxId.test(k) && !k.includes(uid))) continue;
        const r = localStorage.getItem(k); if (!r || r.charAt(0) !== "{") continue;
        const o = JSON.parse(r); if (o && typeof o === "object") { o.name = dn; o.username = hd; localStorage.setItem(k, JSON.stringify(o)); }
      }
    } catch (_) {}
  }
  function openCard(sb, user, row) {
    if (ovEl || document.getElementById(OV_ID)) return;
    addStyle();
    const ov = mk("div"); ov.id = OV_ID; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
    const c = mk("div", "gfxc-mc-card"), bg = mk("div", "gfxc-mc-bg"); bg.append(mk("span", "gfxc-mc-dt"), document.createTextNode("Member Baru"));
    const tt = mk("h2", "gfxc-mc-tt", "Kartu pembuatan member"), sbTx = mk("p", "gfxc-mc-sb", "Isi nama pengguna dan @username dulu sebelum masuk. Setelah disimpan, otomatis sinkron dan langsung ke halaman Profil.");
    const pv = mk("div", "gfxc-mc-pv"), av = mk("div", "gfxc-mc-av", "K"), pm = mk("div", "gfxc-mc-pm"), pl = mk("div", "gfxc-mc-pl");
    const pn = mk("span", "gfxc-mc-pn", "Kudanil"), ph = mk("span", "gfxc-mc-ph", "@bujang"), pc = mk("div", "gfxc-mc-pc", "Pratinjau tampilan di Profil (contoh)");
    pl.append(pn, ph); pm.append(pl, pc); pv.append(av, pm);
    const fm = mk("form"); fm.setAttribute("novalidate", "novalidate");
    const f1 = mk("div", "gfxc-mc-f"), l1 = mk("label", "gfxc-mc-lb", "Nama pengguna"), i1 = mk("input", "gfxc-mc-in");
    l1.htmlFor = i1.id = "gfxc-mc-name"; i1.type = "text"; i1.maxLength = 40; i1.autocomplete = "nickname"; i1.placeholder = "Contoh: Kudanil"; f1.append(l1, i1);
    const f2 = mk("div", "gfxc-mc-f"), l2 = mk("label", "gfxc-mc-lb", "Username"), i2 = mk("input", "gfxc-mc-in");
    l2.htmlFor = i2.id = "gfxc-mc-handle"; i2.type = "text"; i2.maxLength = 25; i2.autocomplete = "username"; i2.autocapitalize = "none"; i2.spellcheck = false; i2.placeholder = "Contoh: @bujang";
    f2.append(l2, i2, mk("div", "gfxc-mc-ht", "Tanpa spasi, otomatis diawali tanda @."));
    const er = mk("div", "gfxc-mc-err"); er.setAttribute("role", "alert");
    const bt = mk("button", "gfxc-mc-btn", "Simpan & Buka Profil"); bt.type = "submit";
    fm.append(f1, f2, er, bt); c.append(bg, tt, sbTx, pv, fm); ov.appendChild(c);
    const setE = (m) => { er.textContent = m || ""; er.classList.toggle("show", Boolean(m)); };
    const upd = () => {
      const dn = normN(i1.value), hd = normH(i2.value);
      if (dn || hd) { pn.textContent = dn || "Nama Anda"; ph.textContent = hd || "@username"; av.textContent = (dn || hd.replace(/^@/, "") || "M").charAt(0).toUpperCase(); pc.textContent = "Pratinjau tampilan di Profil Anda"; }
      else { pn.textContent = "Kudanil"; ph.textContent = "@bujang"; av.textContent = "K"; pc.textContent = "Pratinjau tampilan di Profil (contoh)"; }
    };
    i1.addEventListener("input", () => { setE(""); upd(); });
    i2.addEventListener("input", () => { setE(""); const ns = i2.value.replace(/\s+/g, ""); if (ns !== i2.value) i2.value = ns; upd(); });
    i2.addEventListener("blur", () => { const hd = normH(i2.value); if (hd) i2.value = hd; upd(); });
    fm.addEventListener("submit", async (e) => {
      e.preventDefault(); const dn = normN(i1.value), hd = normH(i2.value); i1.value = dn; i2.value = hd; upd();
      const bad = checkIn(dn, hd); if (bad) { setE(bad); return; }
      bt.disabled = true; bt.textContent = "Menyimpan..."; setE("");
      try {
        const u1 = await sb.auth.updateUser({ data: { gfxc_display_name: dn, full_name: dn, gfxc_username: hd, username: hd, gfxc_member_card_done: true } });
        if (u1 && u1.error) throw new Error(u1.error.message || "Gagal menyimpan identitas.");
        const u2 = await sb.from("users_profile").update({ username: dn, username_set: true }).eq("id", user.id);
        if (u2 && u2.error) throw new Error(u2.error.code === "23505" ? "Nama pengguna sudah dipakai. Pilih nama lain." : (u2.error.message || "Gagal menyimpan profil."));
        doneUid = user.id; syncCache(user.id, dn, hd, user.email || "", row);
        try { sessionStorage.setItem(OPEN_FLAG, "1"); } catch (_) {}
        closeOv(); try { window.location.hash = "#profil"; } catch (_) {} window.location.reload();
      } catch (ex) { setE((ex && ex.message) || "Gagal menyimpan. Coba lagi."); bt.disabled = false; bt.textContent = "Simpan & Buka Profil"; }
    });
    if (!escOn) { escOn = true; window.addEventListener("keydown", blockEsc, true); }
    document.body.appendChild(ov); ovEl = ov;
    try { document.body.style.overflow = "hidden"; } catch (_) {}
    setTimeout(() => { try { i1.focus(); } catch (_) {} }, 80);
  }
  async function ensureStaff(sb, user, em, hd) {
    if (!String((user.user_metadata || {}).gfxc_username || "").trim()) {
      try { await sb.auth.updateUser({ data: { gfxc_username: hd, username: hd, gfxc_member_card_done: true } }); } catch (_) {}
    }
    if (em === DEV_EMAIL || em === ADMIN_EMAIL) {
      try { await sb.from("users_profile").update({ username_set: true }).eq("id", user.id); } catch (_) {}
    }
  }
  async function checkGate() {
    if (busy || ovEl) return;
    const sb = getSb(); if (!sb || !sb.auth || typeof sb.auth.getSession !== "function") return;
    if (!subOn && typeof sb.auth.onAuthStateChange === "function") {
      subOn = true;
      sb.auth.onAuthStateChange((ev) => {
        if (ev === "SIGNED_OUT") { doneUid = ""; tries = 0; closeOv(); startP(); }
        else if (ev === "SIGNED_IN" || ev === "USER_UPDATED" || ev === "MFA_CHALLENGE_VERIFIED") setTimeout(checkGate, 250);
      });
    }
    busy = true;
    try {
      const ses = await sb.auth.getSession(), user = ses && ses.data && ses.data.session && ses.data.session.user;
      if (!user) { doneUid = ""; return; }
      if (doneUid === user.id) { stopP(); return; }
      if (sb.auth.mfa && typeof sb.auth.mfa.getAuthenticatorAssuranceLevel === "function") {
        try { const a = (await sb.auth.mfa.getAuthenticatorAssuranceLevel())?.data; if (a && a.nextLevel === "aal2" && a.currentLevel !== "aal2") return; } catch (_) {}
      }
      const em = String(user.email || "").trim().toLowerCase();
      if (em === DEV_EMAIL) { doneUid = user.id; stopP(); ensureStaff(sb, user, em, "@Developer"); return; }
      if (em === ADMIN_EMAIL) { doneUid = user.id; stopP(); ensureStaff(sb, user, em, "@Admin"); return; }
      const pr = await sb.from("users_profile").select("id,email,role,username,username_set,active_plan,is_active").eq("id", user.id).maybeSingle();
      if (pr && pr.error) return;
      const row = pr && pr.data; if (!row) { if (++tries > 20) stopP(); return; }
      const rl = String(row.role || "").trim().toLowerCase();
      if (rl === "developer" || rl === "dev") { doneUid = user.id; stopP(); ensureStaff(sb, user, em, "@Developer"); return; }
      if (rl === "admin") { doneUid = user.id; stopP(); ensureStaff(sb, user, em, "@Admin"); return; }
      if (row.username_set === true) { doneUid = user.id; stopP(); return; }
      stopP(); openCard(sb, user, row);
    } catch (_) {} finally { busy = false; }
  }
  const boot = () => { postReload(); checkGate(); startP(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true }); else boot();
})();
