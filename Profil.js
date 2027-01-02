/* GenZ Forex Analisis & News — Profil & Akun Keamanan ala WhatsApp */
(function () {
  "use strict";

  function generateBase32Secret(len) {
    const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    const rnd = crypto.getRandomValues(new Uint8Array(len || 16));
    let out = "";
    for (let i = 0; i < rnd.length; i++) out += alpha[rnd[i] % 32];
    return out;
  }
  function base32Decode(str) {
    const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    const clean = String(str || "").toUpperCase().replace(/[^A-Z2-7]/g, "");
    let bits = 0, val = 0, out = [];
    for (let i = 0; i < clean.length; i++) {
      const idx = alpha.indexOf(clean[i]);
      if (idx === -1) continue;
      val = (val << 5) | idx; bits += 5;
      if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
    }
    return new Uint8Array(out);
  }
  async function verifyTotpCode(secret, codeInput) {
    const clean = String(codeInput || "").replace(/\D/g, "");
    if (clean.length !== 6 || !secret) return false;
    const keyBytes = base32Decode(secret);
    const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
    const step = Math.floor(Date.now() / 30000);
    for (let d = -1; d <= 1; d++) {
      const msg = new Uint8Array(8);
      let c = step + d;
      for (let i = 7; i >= 0; i--) { msg[i] = c & 255; c = Math.floor(c / 256); }
      const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
      const off = sig[sig.length - 1] & 15;
      const bin = ((sig[off] & 127) << 24) | ((sig[off + 1] & 255) << 16) | ((sig[off + 2] & 255) << 8) | (sig[off + 3] & 255);
      if (String(bin % 1000000).padStart(6, "0") === clean) return true;
    }
    return false;
  }
  function renderQrSvg(text) {
    const bytes = new TextEncoder().encode(String(text || ""));
    const size = 37, mod = Array.from({ length: size }, () => Array(size).fill(null));
    const setFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
        const rr = r0 + r, cc = c0 + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        mod[rr][cc] = (r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4))) ? 1 : 0;
      }
    };
    setFinder(0, 0); setFinder(0, size - 7); setFinder(size - 7, 0);
    [[6, 30], [30, 6], [30, 30]].forEach(([ar, ac]) => {
      for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++)
        mod[ar + r][ac + c] = (Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0)) ? 1 : 0;
    });
    for (let i = 8; i < size - 8; i++) { mod[6][i] = i % 2 === 0 ? 1 : 0; mod[i][6] = i % 2 === 0 ? 1 : 0; }
    mod[29][8] = 1;
    const fmt = 0x77C4;
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >>> i) & 1;
      mod[i < 6 ? i : i < 8 ? i + 1 : size - 15 + i][8] = bit;
      mod[8][i < 8 ? size - 1 - i : i < 9 ? 15 - i : 14 - i] = bit;
    }
    const bits = [0, 1, 0, 0];
    for (let i = 7; i >= 0; i--) bits.push((bytes.length >>> i) & 1);
    bytes.forEach(b => { for (let i = 7; i >= 0; i--) bits.push((b >>> i) & 1); });
    for (let i = 0; i < 4 && bits.length < 864; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) { let v = 0; for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j]; data.push(v); }
    for (let p = 0; data.length < 108; p++) data.push(p % 2 === 0 ? 0xEC : 0x11);
    const exp = new Uint8Array(512), log = new Uint8Array(256);
    for (let i = 0, x = 1; i < 255; i++) { exp[i] = x; log[x] = i; x = (x << 1) ^ (x & 128 ? 0x11D : 0); }
    for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
    const mul = (a, b) => (a && b) ? exp[log[a] + log[b]] : 0;
    let gen = [1];
    for (let i = 0; i < 26; i++) {
      const next = Array(gen.length + 1).fill(0);
      for (let j = 0; j < gen.length; j++) { next[j] ^= gen[j]; next[j + 1] ^= mul(gen[j], exp[i]); }
      gen = next;
    }
    const rem = Array(26).fill(0);
    data.forEach(d => { const f = d ^ rem.shift(); rem.push(0); for (let j = 0; j < 26; j++) rem[j] ^= mul(gen[j + 1], f); });
    const stream = [];
    data.concat(rem).forEach(cw => { for (let i = 7; i >= 0; i--) stream.push((cw >>> i) & 1); });
    let bi = 0, dir = -1;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const row = dir === -1 ? size - 1 - step : step;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (mod[row][c] === null) {
            const b = bi < stream.length ? stream[bi++] : 0;
            mod[row][c] = b ^ ((row + c) % 2 === 0 ? 1 : 0);
          }
        }
      }
      dir = -dir;
    }
    let rects = "";
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (mod[r][c] === 1) rects += '<rect x="' + c + '" y="' + r + '" width="1" height="1"/>';
    return '<svg viewBox="-4 -4 45 45" width="188" height="188" shape-rendering="crispEdges" style="background:#fff;border-radius:12px;display:block;margin:0 auto"><g fill="#0f172a">' + rects + '</g></svg>';
  }
function getTotpMeta() {
  const c = window.__GF_MFA_SERVER_CACHE__;
  return {
    enabled: Boolean(c && c.enabled),
    factorId: (c && c.factorId) || null,
    secret: "",
    activatedAt: (c && c.activatedAt) || ""
  };
}
function promptTotpVerifySheet(titleText, descText) {
  return new Promise(async (resolve) => {
    let st = null;
    try {
      st = window.GenzDB && window.GenzDB.getMfaState ? await window.GenzDB.getMfaState() : null;
    } catch (err) {
      showToast((err && err.message) || "Gagal memeriksa status 2FA server");
      resolve(false);
      return;
    }
    if (!st || !st.enabled || !st.factorId) { resolve(true); return; }
    const old = document.getElementById("gfxc-profil-modal");
    if (old) old.remove();
    const ov = document.createElement("div");
    ov.id = "gfxc-profil-modal";
    ov.className = "gfxc-profil-modal-backdrop";
    ov.innerHTML =
      '<div class="gfxc-profil-modal-sheet" role="dialog" aria-modal="true">' +
      '<div class="gfxc-profil-sheet-head"><h3>' + escapeHtml(titleText || "Verifikasi Google Authenticator") + '</h3></div>' +
      '<div class="gfxc-profil-sheet-body">' +
      '<p class="gfxc-wa-form-desc">' + escapeHtml(descText || "Masukkan kode 6 digit dari Google Authenticator.") + '</p>' +
      '<form id="gfxc-totp-modal-form">' +
      '<input type="text" name="totpCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" required class="gfxc-wa-input" style="letter-spacing:6px;text-align:center;font-weight:700;font-size:18px;margin-bottom:10px;">' +
      '<p id="gfxc-totp-modal-err" style="min-height:16px;font-size:12px;color:#fca5a5;margin:0 0 10px;"></p>' +
      '<button type="submit" class="gfxc-wa-btn-primary">Verifikasi</button>' +
      '<button type="button" data-cancel class="gfxc-wa-btn-ghost" style="margin-top:8px;">Batal</button>' +
      '</form></div></div>';
    document.body.appendChild(ov);
    requestAnimationFrame(() => { ov.classList.add("is-open"); });
    let done = false;
    const end = (ok) => {
      if (done) return;
      done = true;
      if (typeof closeModal === "function") closeModal();
      if (ov.parentNode) ov.remove();
      resolve(Boolean(ok));
    };
    ov.addEventListener("click", (e) => { if (e.target === ov || e.target.closest("[data-cancel]")) end(false); });
    const f = ov.querySelector("form");
    const errEl = ov.querySelector("#gfxc-totp-modal-err");
    const btn = f && f.querySelector('button[type="submit"]');
    if (f) f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const codeVal = String(new FormData(e.target).get("totpCode") || "").replace(/\D/g, "");
      if (btn) btn.disabled = true;
      if (errEl) errEl.textContent = "";
      try {
        await window.GenzDB.mfaVerifyTotp(st.factorId, codeVal);
        end(true);
      } catch (err) {
        if (errEl) errEl.textContent = (err && err.message) || "Kode 6 digit salah atau kedaluwarsa.";
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  });
}
function renderAuthenticatorMarkup(u) {
  return '<div class="gfxc-wa-detail-view gfxc-subview-enter"><p class="gfxc-wa-form-desc">Memuat Google Authenticator dari server Supabase...</p></div>';
}


  function requestOtpVerification(u, subtitleText) {
    return new Promise((resolve) => {
      const old = document.getElementById("gfxc-profil-modal"); if (old) old.remove();
      const ov = document.createElement("div");
      ov.id = "gfxc-profil-modal"; ov.className = "gfxc-profil-modal-backdrop";
      ov.innerHTML = '<div class="gfxc-profil-modal-sheet" role="dialog" aria-modal="true"><div class="gfxc-profil-modal-handle"></div><div class="gfxc-profil-modal-head"><h3 id="gfxc-otp-title">Pilih Metode OTP</h3><button type="button" class="gfxc-profil-modal-close">&times;</button></div><div id="gfxc-otp-stage" class="gfxc-profil-sheet-body"><p class="gfxc-sheet-note">' + escapeHtml(subtitleText || "Pilih tujuan pengiriman kode verifikasi 6-digit:") + '</p><button type="button" class="gfxc-wa-source-row" data-otp-ch="email"><span>&#9993;</span><span>Kirim via Email (' + escapeHtml(u.email) + ')</span></button>' + (u.phone ? '<button type="button" class="gfxc-wa-source-row" data-otp-ch="whatsapp"><span>&#128172;</span><span>Kirim via WhatsApp (' + escapeHtml(u.phone) + ')</span></button>' : '') + '</div></div>';
      document.body.appendChild(ov);
      requestAnimationFrame(() => ov.classList.add("is-open"));
      let done = false, timer = null, currentToken = "", activeCh = "email", activeTarget = u.email;
      const end = (ok) => { if (!done) { done = true; clearInterval(timer); closeModal(); resolve(ok); } };
      ov.addEventListener("click", (ev) => { if (ev.target === ov || ev.target.closest(".gfxc-profil-modal-close") || ev.target.closest("[data-cancel]")) end(false); });

      const dispatchCode = async (ch) => {
        activeCh = ch;
        activeTarget = ch === "email" ? u.email : u.phone;
        const stage = ov.querySelector("#gfxc-otp-stage");
        stage.innerHTML = '<p class="gfxc-sheet-note">Mengirim kode OTP ke ' + escapeHtml(activeTarget) + '...</p>';
        const sb = (window.GenzDB && window.GenzDB.sb) || window.supabaseClient;
        try {
          if (!sb) throw new Error("Koneksi Supabase belum aktif.");
          if (ch === "email") {
            let { error } = await sb.auth.signInWithOtp({ email: activeTarget, options: { shouldCreateUser: false } });
            if (error && /signups not allowed|user not found/i.test(error.message || "")) {
              const retry = await sb.auth.signInWithOtp({ email: activeTarget, options: { shouldCreateUser: true } });
              error = retry.error;
            }
            if (error) throw new Error(error.message || "Gagal mengirim OTP email.");
            showToast("Kode OTP terkirim ke " + activeTarget);
          } else {
            const { data, error } = await sb.functions.invoke("send-otp", {
              body: { action: "send", channel: ch, target: activeTarget }
            });
            if (error) {
              let msg = error.message || "Edge Function send-otp belum aktif.";
              try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch (_) {}
              throw new Error(msg);
            }
            if (!data || !data.ok) throw new Error((data && data.error) || "Gagal mengirim OTP.");
            currentToken = data.otpToken;
            if (data.demoCode) showToast("Kode OTP (Mode Uji): " + data.demoCode);
            else showToast("Kode OTP terkirim ke " + ch.toUpperCase());
          }

          ov.querySelector("#gfxc-otp-title").textContent = "Masukkan Kode OTP";
          stage.innerHTML = '<form id="gfxc-otp-verify-form" class="gfxc-profil-form"><p class="gfxc-sheet-note">Kode 6-digit dikirim ke <strong>' + escapeHtml(activeTarget) + '</strong></p><label><span>Kode OTP</span><input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" name="otpCode" placeholder="______" style="letter-spacing:6px;text-align:center;font-size:20px;font-weight:700" required /></label><div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;color:#94a3b8"><span id="gfxc-otp-cd">Kirim ulang dalam 60d</span><button type="button" id="gfxc-otp-resend" class="gfxc-wa-forgot-link" disabled>Kirim ulang kode</button></div><div class="gfxc-profil-form-actions"><button type="button" class="gfxc-btn-ghost" data-cancel>Batal</button><button type="submit" class="gfxc-btn-primary">Verifikasi</button></div></form>';
          const inp = stage.querySelector("input"); if (inp) inp.focus();
          let secLeft = 60;
          clearInterval(timer);
          timer = setInterval(() => {
            secLeft--;
            const cdEl = ov.querySelector("#gfxc-otp-cd"), rsBtn = ov.querySelector("#gfxc-otp-resend");
            if (!cdEl || !rsBtn) { clearInterval(timer); return; }
            if (secLeft > 0) cdEl.textContent = "Kirim ulang dalam " + secLeft + "d";
            else { clearInterval(timer); cdEl.textContent = "Belum terima kode?"; rsBtn.disabled = false; }
          }, 1000);
          ov.querySelector("#gfxc-otp-resend").onclick = () => dispatchCode(activeCh);
          ov.querySelector("#gfxc-otp-verify-form").onsubmit = async (ev) => {
            ev.preventDefault();
            const val = String(new FormData(ev.target).get("otpCode") || "").trim();
            if (activeCh === "email") {
              const { error } = await sb.auth.verifyOtp({ email: activeTarget, token: val, type: "email" });
              if (error) { showToast("Kode OTP email salah atau kedaluwarsa."); return; }
            } else {
              const { data, error } = await sb.functions.invoke("send-otp", {
                body: { action: "verify", target: activeTarget, otpToken: currentToken, code: val }
              });
              if (error) {
                let msg = "Kode OTP salah.";
                try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch (_) {}
                showToast(msg); return;
              }
              if (!data || !data.ok) { showToast((data && data.error) || "Kode OTP salah."); return; }
            }
            showToast("Verifikasi OTP berhasil!");
            end(true);
          };
        } catch (err) {
          showToast((err && err.message) || "Gagal memproses OTP.");
          end(false);
        }
      };

      ov.querySelectorAll("[data-otp-ch]").forEach(btn => {
        btn.onclick = () => dispatchCode(btn.getAttribute("data-otp-ch"));
      });
    });
  }


  async function hashPasswordSha256(plain, salt) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode((salt || "gfxc_v1") + ":" + String(plain || "")));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
  }
  function getStoredPasswordMeta() {
    const s = loadLocalProfile();
    const _um = window.__GF_USER_META_CACHE__ || {};
    const _pm = { hasPassword: Boolean(s.passwordHash), hash: s.passwordHash || "", salt: s.passwordSalt || "gfxc_v1", updatedAt: s.passwordUpdatedAt || "" };
    if (!_pm.hasPassword && _um.gfxc_has_password) {
      _pm.hasPassword = true;
      if (!_pm.updatedAt && _um.gfxc_password_updated_at) _pm.updatedAt = _um.gfxc_password_updated_at;
    }
    return _pm;
  }
  async function verifyStoredPassword(plain) {
    const m = getStoredPasswordMeta();
    return m.hasPassword ? (await hashPasswordSha256(plain, m.salt)) === m.hash : false;
  }
  function promptPasswordVerifySheet(titleText, descText) {
    return new Promise((resolve) => {
      const _pmChk = getStoredPasswordMeta(); if (!_pmChk.hasPassword || !_pmChk.hash) { resolve(true); return; }
      const old = document.getElementById("gfxc-profil-modal"); if (old) old.remove();
      const ov = document.createElement("div");
      ov.id = "gfxc-profil-modal"; ov.className = "gfxc-profil-modal-backdrop";
      ov.innerHTML = '<div class="gfxc-profil-modal-sheet" role="dialog" aria-modal="true"><div class="gfxc-profil-modal-handle"></div><div class="gfxc-profil-modal-head"><h3>' + escapeHtml(titleText) + '</h3><button type="button" class="gfxc-profil-modal-close">&times;</button></div><form class="gfxc-profil-form"><p class="gfxc-sheet-note">' + escapeHtml(descText) + '</p><label><span>Kata sandi akun</span><input type="password" name="curPw" placeholder="Masukkan kata sandi Anda" autocomplete="current-password" required /></label><div class="gfxc-profil-form-actions"><button type="button" class="gfxc-btn-ghost" data-cancel>Batal</button><button type="submit" class="gfxc-btn-primary">Verifikasi</button></div></form></div>';
      document.body.appendChild(ov);
      requestAnimationFrame(() => { ov.classList.add("is-open"); const i = ov.querySelector("input"); if (i) i.focus(); });
      let done = false;
      const end = (ok) => { if (!done) { done = true; closeModal(); resolve(ok); } };
      ov.addEventListener("click", (e) => { if (e.target === ov || e.target.closest(".gfxc-profil-modal-close") || e.target.closest("[data-cancel]")) end(false); });
      ov.querySelector("form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const ok = await verifyStoredPassword(String(new FormData(e.target).get("curPw") || ""));
        if (!ok) { showToast("Kata sandi salah"); const i = ov.querySelector("input"); if (i) { i.value = ""; i.focus(); } return; }
        end(true);
      });
    });
  }


  function __gfRealPasskeys(list) {
    return (Array.isArray(list) ? list : []).filter(p => p && p.isReal && p.credentialId);
  }
  function isWebAuthnSupported() {
    return Boolean(window.isSecureContext && window.PublicKeyCredential && navigator.credentials && navigator.credentials.create && navigator.credentials.get);
  }
  function bufToB64u(buf) {
    return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }
  function b64uToBuf(s) {
    const b = String(s || "").replace(/-/g, "+").replace(/_/g, "/");
    return Uint8Array.from(atob(b + "=".repeat((4 - b.length % 4) % 4)), c => c.charCodeAt(0)).buffer;
  }
  async function syncPkSupabase(list) {
    try {
      const sb = (window.GenzDB && window.GenzDB.sb) || window.supabaseClient;
      if (sb && sb.auth) {
        const r = await sb.auth.getUser();
        if (r && r.data && r.data.user) await sb.auth.updateUser({ data: { gfxc_passkeys: list } });
      }
    } catch (_) {}
  }
  async function registerRealWebAuthnPasskey(u) {
    if (!isWebAuthnSupported()) throw new Error("Browser belum mendukung WebAuthn HTTPS.");
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = new Uint8Array(32);
    userId.set(new TextEncoder().encode((u.accountId || "GZ") + ":" + (u.email || "user")).slice(0, 32));
    const excludeCredentials = __gfRealPasskeys(u.passkeys).map(p => ({ type: "public-key", id: b64uToBuf(p.credentialId) }));
    const rpId = location.hostname || "localhost";
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge, rp: { name: "GenZ Forex Analisis & News", id: rpId },
        user: { id: userId, name: u.email || "akun@zainstore.my.id", displayName: u.name || "Developer" },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "required", userVerification: "required" },
        timeout: 60000, attestation: "none", excludeCredentials
      }
    });
    if (!cred || !cred.rawId) throw new Error("Kredensial tidak diterima.");
    const pub = cred.response && cred.response.getPublicKey && cred.response.getPublicKey() ? bufToB64u(cred.response.getPublicKey()) : "";
    const now = typeof formatTanggalIndo === "function" ? formatTanggalIndo(new Date()) : new Date().toLocaleString("id-ID");
    const rec = { id: "pk-" + Date.now(), credentialId: bufToB64u(cred.rawId), publicKey: pub, rpId, alg: "ES256", isReal: true, verifiedCount: 1, label: "Google Password Manager", createdAt: now, lastUsedAt: now };
    const next = __gfRealPasskeys(u.passkeys).concat([rec]);
    saveLocalProfile({ passkeys: next });
    await syncPkSupabase(next);
    return rec;
  }
  async function verifyRealWebAuthnPasskey(u, targetId) {
    const keys = __gfRealPasskeys(u.passkeys);
    if (!keys.length) throw new Error("Belum ada Passkey terdaftar.");
    const list = (targetId ? keys.filter(p => p.credentialId === targetId) : keys).map(p => ({ type: "public-key", id: b64uToBuf(p.credentialId) }));
    const res = await navigator.credentials.get({
      publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rpId: location.hostname || "localhost", allowCredentials: list, userVerification: "required", timeout: 60000 }
    });
    if (!res || !res.rawId) throw new Error("Verifikasi dibatalkan.");
    const id = bufToB64u(res.rawId);
    const now = typeof formatTanggalIndo === "function" ? formatTanggalIndo(new Date()) : new Date().toLocaleString("id-ID");
    const updated = keys.map(p => p.credentialId === id ? Object.assign({}, p, { lastUsedAt: now, verifiedCount: (p.verifiedCount || 1) + 1 }) : p);
    saveLocalProfile({ passkeys: updated });
    await syncPkSupabase(updated);
    const flags = new Uint8Array(res.response.authenticatorData)[32] || 0;
    return { ok: true, userVerified: (flags & 4) !== 0 };
  }
  async function removeRealWebAuthnPasskey(u, targetId) {
    const id = String(targetId || "").trim();
    const keys = __gfRealPasskeys(u && u.passkeys);
    const next = keys.filter(p => p.id !== id && p.credentialId !== id);
    if (next.length === keys.length) throw new Error("Passkey tidak ditemukan.");
    saveLocalProfile({ passkeys: next });
    await syncPkSupabase(next);
    return { ok: true, removedId: id, passkeys: next };
  }
  function fmtPkErr(e) {
    if (e && e.name === "NotAllowedError") return "Verifikasi biometrik dibatalkan.";
    if (e && e.name === "InvalidStateError") return "Passkey perangkat ini sudah terdaftar.";
    return (e && e.message) || "Gagal memproses Passkey.";
  }


  const PROFILE_STORAGE_KEY = "gfxc_user_profile_v1";
  const DB_NAME = "gfxc_banner_media_db";
  const DB_STORE = "media";
  const BANNER_KEY = "active_banner";
  const MAX_BANNER_VIDEO_BYTES = 20 * 1024 * 1024;
  const MAX_BANNER_IMAGE_BYTES = 8 * 1024 * 1024;
  function __gfBannerStorageKey() {
    const sk = (typeof __gfProfileStorageKey === "function") ? __gfProfileStorageKey() : "";
    return sk ? (BANNER_KEY + "__" + sk) : BANNER_KEY;
  }
  function __gfServerBannerFallback() {
    const _srv = window.__GF_LAST_PROFILE__ || {};
    const _raw = String(_srv.banner_url || _srv.bannerUrl || _srv.cover_url || "").trim();
    if (!/^https:\/\//i.test(_raw)) return null;
    const _isVid = /\.(mp4|webm|mov)(\?|$)/i.test(_raw);
    return { type: _isVid ? "video" : "image", url: _raw, scale: 1, panX: 0, panY: 0, fromServer: true };
  }
  function __gfSyncMetaToSupabase(patch) {
    try {
      if (!patch || typeof patch !== "object") return;
      const payload = {};
      if (typeof patch.name === "string" && patch.name.trim()) { const _dn = patch.name.trim().slice(0, 80); payload.gfxc_display_name = _dn; payload.full_name = _dn; try { localStorage.setItem("gf_welcome_username", _dn); const _pc = JSON.parse(localStorage.getItem("genz_profile_cache") || "null") || {}; _pc.display_name = _dn; _pc.full_name = _dn; _pc.username = _dn; localStorage.setItem("genz_profile_cache", JSON.stringify(_pc)); } catch (_) {} }
      if (typeof patch.username === "string" && patch.username.trim()) { const _un = patch.username.trim().slice(0, 40); payload.gfxc_username = _un; payload.username = _un; }
      if (typeof patch.phone === "string") payload.gfxc_phone = patch.phone.trim().slice(0, 24);
      if (typeof patch.bio === "string") payload.gfxc_bio = patch.bio.trim().slice(0, 160);
      if (typeof patch.subtitle === "string") payload.gfxc_subtitle = patch.subtitle.trim().slice(0, 80);
      if (typeof patch.avatarUrl === "string") {
        const _av = patch.avatarUrl.trim();
        if (!_av || /^https:\/\//i.test(_av)) payload.gfxc_avatar_url = _av;
      }
      if (Array.isArray(patch.passkeys)) payload.gfxc_passkeys = __gfFilterPasskeys(patch.passkeys);
      if (typeof patch.passwordUpdatedAt === "string" && patch.passwordUpdatedAt.trim() && !patch.passwordHash) {
        payload.gfxc_has_password = true;
        payload.gfxc_password_updated_at = patch.passwordUpdatedAt.trim().slice(0, 40);
      }
      if (!Object.keys(payload).length) return;
      window.__GF_USER_META_CACHE__ = Object.assign({}, window.__GF_USER_META_CACHE__ || {}, payload);
      const sb = (window.GenzDB && window.GenzDB.sb) || window.supabaseClient;
      if (sb && sb.auth && typeof sb.auth.updateUser === "function") {
        sb.auth.updateUser({ data: payload }).catch(function () {}); if (payload.gfxc_display_name && typeof sb.from === "function" && typeof sb.auth.getUser === "function") { const _dnDb = payload.gfxc_display_name; sb.auth.getUser().then(function (_ur) { const _uid = _ur && _ur.data && _ur.data.user && _ur.data.user.id; if (_uid) return sb.from("users_profile").update({ username: _dnDb, username_set: true }).eq("id", _uid); }).catch(function () {}); }
      }
    } catch (_) {}
  }

  let isProfilTabActive = false;
  let currentSubPage = "hub";
  let activeBannerState = null;
  let pendingCropState = null;
  let bannerAspectRatio = 3.4;

  const PROFILE_STORAGE_KEY_PREFIX = "gfxc_profil_v1__";
  function __gfProfileOwnerKey() {
    try {
      const pick = (o) => {
        if (!o || typeof o !== "object") return "";
        return String(o.id || o.user_id || o.userId || o.email || "").trim().toLowerCase();
      };
      let raw = "";
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || "";
        if (!/^sb-.*-auth-token$/i.test(k)) continue;
        try {
          const parsed = JSON.parse(localStorage.getItem(k) || "null");
          const usr = (parsed && parsed.user) || (parsed && parsed.currentSession && parsed.currentSession.user);
          raw = pick(usr);
          if (raw) break;
        } catch (_) {}
      }
      if (!raw) raw = pick(window.__GF_LAST_PROFILE__);
      if (!raw) {
        try { raw = pick(JSON.parse(localStorage.getItem("genz_profile_cache") || "null")); } catch (_) {}
      }
      if (!raw) raw = String(localStorage.getItem("gf_user_email") || "").trim().toLowerCase();
      return raw ? raw.replace(/[^a-z0-9._@-]+/g, "_") : "";
    } catch (_) {
      return "";
    }
  }
  function __gfProfileStorageKey() {
    const owner = __gfProfileOwnerKey();
    return owner ? (PROFILE_STORAGE_KEY_PREFIX + owner) : "";
  }
  try { window.__gfProfileStorageKey = __gfProfileStorageKey; } catch (_) {}
  function __gfFilterPasskeys(list) {
    if (!Array.isArray(list)) return [];
    return list.filter((p) => p && typeof p === "object" && p.id !== "pk-default" && Boolean(String(p.credentialId || "").trim()));
  }
  function loadLocalProfile() {
    try {
      const key = __gfProfileStorageKey();
      if (!key) return {};
      const raw = localStorage.getItem(key);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return {};
      if (Array.isArray(parsed.passkeys)) parsed.passkeys = __gfFilterPasskeys(parsed.passkeys);
      return parsed;
    } catch (_) {
      return {};
    }
  }

  function saveLocalProfile(patch) {
    // gfxc-save-notif-hook
    try {
      const __sk = __gfProfileStorageKey();
    const __prevP = __sk ? (JSON.parse(localStorage.getItem(__sk) || "{}") || {}) : {};
      if (window.GenZSecurityNotif && patch && typeof patch === "object") {
        if (typeof patch.totpEnabled === "boolean" && patch.totpEnabled !== Boolean(__prevP.totpEnabled)) {
          window.GenZSecurityNotif.notify(
            patch.totpEnabled ? "Google Authenticator (2FA) Diaktifkan" : "Google Authenticator (2FA) Dinonaktifkan",
            patch.totpEnabled
              ? "Autentikator 6-digit sekarang melindungi akun GenZ Forex Anda."
              : "Perlindungan Google Authenticator (2FA) telah dinonaktifkan.",
            "gfxc-sec-totp"
          );
        }
        if (patch.email && __prevP.email && patch.email !== __prevP.email) {
          window.GenZSecurityNotif.notify(
            "Alamat Email Diperbarui",
            "Email akun diubah menjadi " + patch.email + ".",
            "gfxc-sec-email"
          );
        }
        if (patch.phone && __prevP.phone && patch.phone !== __prevP.phone) {
          window.GenZSecurityNotif.notify(
            "Nomor Pemulihan Diperbarui",
            "Nomor telepon akun diubah menjadi " + patch.phone + ".",
            "gfxc-sec-phone"
          );
        }
      }
    } catch (_) {}
    try {
      const next = Object.assign({}, loadLocalProfile(), patch);
      if (Array.isArray(next.passkeys)) next.passkeys = __gfFilterPasskeys(next.passkeys);
    const __saveKey = __gfProfileStorageKey();
    if (__saveKey) localStorage.setItem(__saveKey, JSON.stringify(next));
      __gfSyncMetaToSupabase(patch);
      return next;
    } catch (_) {
      return patch;
    }
  }

  function formatTanggalIndo(dateObj) {
    const bulan = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    const d = dateObj || new Date();
    return d.getDate() + " " + bulan[d.getMonth()] + " " + d.getFullYear();
  }

  function openBannerDB() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error("IndexedDB tidak didukung")); return; }
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  async function saveBannerToDB(record) {
    const db = await openBannerDB();
    const _bKey = __gfBannerStorageKey();
    return await Promise.race([
      new Promise(function (resolve, reject) {
        const tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).put(record, _bKey);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error || new Error("Gagal menulis penyimpanan lokal")); };
        tx.onabort = function () { reject(tx.error || new Error("Penyimpanan banner dibatalkan")); };
      }),
      new Promise(function (_, reject) {
        setTimeout(function () { reject(new Error("Waktu simpan habis. Coba video lebih kecil.")); }, 15000);
      })
    ]);
  }

  async function loadBannerFromDB() {
    try {
      const db = await openBannerDB();
      return await new Promise(function (resolve) {
        const tx = db.transaction(DB_STORE, "readonly");
        const req = tx.objectStore(DB_STORE).get(__gfBannerStorageKey());
        req.onsuccess = function () { resolve(req.result || __gfServerBannerFallback()); };
        req.onerror = function () { resolve(__gfServerBannerFallback()); };
      });
    } catch (_) { return __gfServerBannerFallback(); }
  }

  async function deleteBannerFromDB() {
    try {
      const db = await openBannerDB();
      return await new Promise(function (resolve) {
        const tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).delete(__gfBannerStorageKey());
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      });
    } catch (_) {}
  }

  async function ensureActiveBannerLoaded() {
    if (activeBannerState) return activeBannerState;
    const rec = await loadBannerFromDB();
    if (rec && rec.blob) {
      const url = URL.createObjectURL(rec.blob);
      activeBannerState = { type: rec.type || "image", url: url, blob: rec.blob, scale: Number(rec.scale) || 1, panX: Number(rec.panX) || 0, panY: Number(rec.panY) || 0 };
      return activeBannerState;
    }
    return null;
  }

  function applyMediaCoverLayout(mediaEl, containerEl, scale, panX, panY) {
    if (!mediaEl || !containerEl) return;
    const cw = containerEl.clientWidth || 360;
    const ch = containerEl.clientHeight || 106;
    const mw = mediaEl.videoWidth || mediaEl.naturalWidth || cw;
    const mh = mediaEl.videoHeight || mediaEl.naturalHeight || ch;
    if (!mw || !mh || !cw || !ch) return;
    const containerRatio = cw / ch;
    const mediaRatio = mw / mh;
    let baseW, baseH;
    if (mediaRatio > containerRatio) { baseH = ch; baseW = ch * mediaRatio; }
    else { baseW = cw; baseH = cw / mediaRatio; }
    const z = Math.max(1, Number(scale) || 1);
    const renderW = baseW * z;
    const renderH = baseH * z;
    const maxOffsetX = Math.max(0, (renderW - cw) / 2);
    const maxOffsetY = Math.max(0, (renderH - ch) / 2);
    const cx = Math.max(-1, Math.min(1, Number(panX) || 0));
    const cy = Math.max(-1, Math.min(1, Number(panY) || 0));
    mediaEl.style.width = renderW + "px";
    mediaEl.style.height = renderH + "px";
    mediaEl.style.maxWidth = "none";
    mediaEl.style.maxHeight = "none";
    mediaEl.style.left = "50%";
    mediaEl.style.top = "50%";
    mediaEl.style.transform = "translate(calc(-50% + " + (cx * maxOffsetX).toFixed(2) + "px), calc(-50% + " + (cy * maxOffsetY).toFixed(2) + "px))";
  }

  function hydrateBannerMediaElements(root) {
    root.querySelectorAll("[data-gfxc-banner-stage]").forEach(function (stage) {
      const media = stage.querySelector("[data-gfxc-banner-media]");
      if (!media) return;
      const scale = parseFloat(stage.getAttribute("data-scale") || "1");
      const panX = parseFloat(stage.getAttribute("data-pan-x") || "0");
      const panY = parseFloat(stage.getAttribute("data-pan-y") || "0");
      const update = function () { applyMediaCoverLayout(media, stage, scale, panX, panY); };
      if (media.tagName === "VIDEO") {
        if (media.readyState >= 1) update();
        media.addEventListener("loadedmetadata", update, { once: true });
        media.addEventListener("loadeddata", update, { once: true });
        media.muted = true;
        media.play().catch(function () {});
      } else {
        if (media.complete) update();
        media.addEventListener("load", update, { once: true });
      }
    });
  }

  function isProtectedChrome(el) {
    if (!el || !el.tagName) return false;
    const id = String(el.id || "").toLowerCase();
    if (
      id === "view-profil" ||
      id === "liquiddock" ||
      id === "gfxc-profil-modal" ||
      id === "gfxc-profil-toast" ||
      id === "gfxc-lang-modal" ||
      id === "gfxc-lang-status" ||
      id === "gfxc-lang-click-shield"
    ) return true;
    if (el.classList && (el.classList.contains("liquid-dock-wrap") || el.classList.contains("gfxc-lang-modal"))) return true;
    if (el.closest && el.closest("#gfxc-lang-modal, #gfxc-lang-status, #liquidDock, .liquid-dock-wrap")) return true;
    const role = el.getAttribute && el.getAttribute("role");
    if (role === "dialog" || role === "alertdialog") return true;
    return false;
  }

  function syncFullscreenFlags() {
    const isFullscreenSubpage = isProfilTabActive && currentSubPage !== "hub";
    document.documentElement.classList.toggle("gfxc-profil-active", isProfilTabActive);
    document.body.classList.toggle("gfxc-profil-active", isProfilTabActive);
    document.body.classList.toggle("gfxc-profil-fullbleed", isProfilTabActive);
    document.documentElement.classList.toggle("gfxc-wa-fullscreen", isFullscreenSubpage);
    document.body.classList.toggle("gfxc-wa-fullscreen", isFullscreenSubpage);
  }

  function navigateSubPage(nextPage, pushHistory) {
    currentSubPage = nextPage;
    if (pushHistory && nextPage !== "hub") {
      try { window.history.pushState({ gfxcProfilSub: nextPage }, ""); } catch (_) {}
    }
    renderProfilView(true);
  }

  function setProfilActive(active) {
    isProfilTabActive = Boolean(active);
    const sec = document.getElementById("view-profil");
    document.querySelectorAll("[data-gfxc-hidden-by-profil]").forEach(function (el) {
      el.removeAttribute("data-gfxc-hidden-by-profil");
      if (el.style && el.style.display === "none") el.style.removeProperty("display");
    });
    if (document.body) {
      document.body.classList.toggle("gfxc-profil-active", isProfilTabActive);
      if (isProfilTabActive && document.body.getAttribute("data-active-tab") !== "profil") {
        document.body.setAttribute("data-active-tab", "profil");
      }
    }
    if (!sec) return;
    if (isProfilTabActive) {
      sec.classList.remove("hidden");
      sec.hidden = false;
      sec.classList.add("is-profil-active");
      if (sec.style && sec.style.display === "none") sec.style.removeProperty("display");
      sec.querySelectorAll("video").forEach(function (v) {
        if (v.paused && v.readyState >= 2) v.play().catch(function () {});
      });
    } else {
      sec.classList.add("hidden");
      sec.hidden = true;
      sec.classList.remove("is-profil-active");
    }
  }

  function detectDockTabName(target) {
    if (!target || !target.closest) return "";
    if (target.closest("#gfxc-lang-modal, #gfxc-lang-status, #gfxc-profil-modal")) return "";
    const btn = target.closest("#liquidDock button, #liquidDock [role='tab'], #liquidDock [data-tab]");
    if (!btn) return "";
    const raw = (
      btn.getAttribute("data-tab") ||
      btn.getAttribute("data-view") ||
      btn.getAttribute("data-target") ||
      btn.id ||
      ""
    ).toLowerCase().trim();
    return raw.replace(/^nav-|^view-/, "");
  }

  function syncWithDockState() {
    const bodyTab = (document.body && document.body.getAttribute("data-active-tab")) || "";
    let shouldBeProfil = bodyTab === "profil";
    if (!bodyTab) {
      const act = document.querySelector("#liquidDock .is-active, #liquidDock .active, #liquidDock [aria-selected='true']");
      if (act) {
        const key = (act.getAttribute("data-tab") || act.getAttribute("data-view") || act.id || "").toLowerCase();
        shouldBeProfil = key === "profil" || key === "nav-profil";
      }
    }
    if (shouldBeProfil !== isProfilTabActive) setProfilActive(shouldBeProfil);
  }

  async function resolveUserData() {
    const saved = loadLocalProfile();
    let email = saved.email || "";
    let fullName = saved.name || "";
    let username = saved.username || "";
    let bio = saved.bio || "";
    let subtitle = saved.subtitle || "";
    let joined = saved.joined || "-";
    let accountId = saved.accountId || "-";
    try {
      const __pc = JSON.parse(localStorage.getItem("genz_profile_cache") || "null") || {};
      const __rl = String((window.__GF_LAST_PROFILE__ && window.__GF_LAST_PROFILE__.role) || __pc.role || saved.role || "").trim().toLowerCase();
      if (__rl !== "developer" && __rl !== "dev") {
        if (/^developer$/i.test(String(fullName).trim())) fullName = "";
        if (/^@?developer$/i.test(String(username).trim())) username = "";
        if (/^developer\s+gfx/i.test(String(subtitle).trim())) subtitle = "";
        if (/^gz-48cd6$/i.test(String(accountId).trim())) accountId = "-";
      }
    } catch (_) {}
    let avatarUrl = saved.avatarUrl || "";
    let phone = saved.phone || "";
    let twoFactor = (window.__GF_MFA_SERVER_CACHE__ && typeof window.__GF_MFA_SERVER_CACHE__.enabled === "boolean") ? Boolean(window.__GF_MFA_SERVER_CACHE__.enabled) : (saved.totpEnabled === true);
    let twoFactorPin = saved.twoFactorPin || "";
    let securityAlerts = saved.securityAlerts !== false;
    let notifications = saved.notifications !== false;
    let privateAccount = Boolean(saved.privateAccount);
    let autoReportAccount = Boolean(saved.autoReportAccount);
    let autoReportActivity = Boolean(saved.autoReportActivity);
    let passkeys = __gfFilterPasskeys(saved.passkeys);
    let trustedDevices = Array.isArray(saved.trustedDevices) ? saved.trustedDevices : [
      { id: "dev-1", name: "Perangkat Ini", location: "-", active: true }
    ];

    try {
      const sb = (window.GenzDB && window.GenzDB.sb) || window.supabaseClient || null;
      if (sb && sb.auth && typeof sb.auth.getUser === "function") {
        const res = await sb.auth.getUser();
        const u = res && res.data && res.data.user;
        if (u) {
          email = u.email || email;
          const meta = u.user_metadata || {};
          const _srv = window.__GF_LAST_PROFILE__ || {};
          window.__GF_USER_META_CACHE__ = Object.assign({}, meta, { _phone: u.phone || "" });
          fullName = fullName || meta.gfxc_display_name || meta.full_name || meta.name || _srv.full_name || _srv.display_name || _srv.nama || (email ? email.split("@")[0] : "Trader");
          username = username || meta.gfxc_username || meta.username || (_srv.username && /^@/.test(String(_srv.username).trim()) ? _srv.username : "") || ("@" + (email ? email.split("@")[0].replace(/[^a-zA-Z0-9._-]/g, "").toLowerCase() : "trader"));
          if (!phone) phone = u.phone || meta.gfxc_phone || meta.phone || _srv.phone || _srv.phone_number || _srv.no_hp || "";
          if (!Array.isArray(saved.passkeys) && Array.isArray(meta.gfxc_passkeys)) passkeys = __gfFilterPasskeys(meta.gfxc_passkeys);
          if (!bio && typeof meta.gfxc_bio === "string") bio = meta.gfxc_bio;
          if (!subtitle && typeof meta.gfxc_subtitle === "string") subtitle = meta.gfxc_subtitle;
          if (typeof meta.gfxc_avatar_url === "string") {
            if (/^https:\/\//i.test(meta.gfxc_avatar_url)) avatarUrl = meta.gfxc_avatar_url;
            else if (meta.gfxc_avatar_url === "") avatarUrl = "";
          }
          if (u.id) accountId = "GZ-" + String(u.id).replace(/-/g, "").slice(0, 5).toUpperCase();
          if (u.created_at) {
            const d = new Date(u.created_at);
            if (!isNaN(d.getTime())) joined = d.toLocaleDateString("id-ID", { month: "short", year: "numeric" });
          }
          if (!avatarUrl && meta.gfxc_avatar_url !== "") avatarUrl = meta.avatar_url || meta.picture || _srv.avatar_url || _srv.avatarUrl || _srv.photo_url || "";
        }
      }
    } catch (_) {}

    const _srvFb = window.__GF_LAST_PROFILE__ || {};
    const _metaFb = window.__GF_USER_META_CACHE__ || {};
    if (!email) email = _srvFb.email || "";
    if (!avatarUrl && _metaFb.gfxc_avatar_url !== "") avatarUrl = _metaFb.gfxc_avatar_url || _metaFb.avatar_url || _metaFb.picture || _srvFb.avatar_url || _srvFb.avatarUrl || _srvFb.photo_url || "";
    if (!bio && typeof _metaFb.gfxc_bio === "string") bio = _metaFb.gfxc_bio;
    if (!subtitle && typeof _metaFb.gfxc_subtitle === "string") subtitle = _metaFb.gfxc_subtitle;
    if (!fullName) fullName = _metaFb.gfxc_display_name || _metaFb.full_name || _metaFb.name || _srvFb.full_name || _srvFb.display_name || _srvFb.nama || (email ? email.split("@")[0] : "Trader");
    if (!username) username = _metaFb.gfxc_username || _metaFb.username || (_srvFb.username && /^@/.test(String(_srvFb.username).trim()) ? _srvFb.username : "") || "";
    if (!username) username = email ? "@" + email.split("@")[0].replace(/[^a-zA-Z0-9._-]/g, "") : "@trader";
    if (!username.startsWith("@")) username = "@" + username;
    if (!email) email = "akun@zainstore.my.id";

    return {
      name: fullName, username: username, email: email, bio: bio, subtitle: subtitle,
      joined: joined, accountId: accountId, avatarUrl: avatarUrl, phone: phone,
      twoFactor: twoFactor, twoFactorPin: twoFactorPin, securityAlerts: securityAlerts,
      notifications: notifications, privateAccount: privateAccount,
      autoReportAccount: autoReportAccount, autoReportActivity: autoReportActivity,
      passkeys: __gfRealPasskeys(passkeys), trustedDevices: trustedDevices
    };
  }

  function showToast(msg) {
    if (typeof window.showToast === "function") { window.showToast(msg); return; }
    let el = document.getElementById("gfxc-profil-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "gfxc-profil-toast";
      el.className = "gfxc-profil-toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("is-visible");
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove("is-visible"); }, 2300);
  }

  function closeModal() {
    const existing = document.getElementById("gfxc-profil-modal");
    if (!existing) return;
    existing.classList.remove("is-open");
    setTimeout(function () { existing.remove(); }, 170);
  }

  function openSingleFieldSheet(opts) {
    const existing = document.getElementById("gfxc-profil-modal");
    if (existing) existing.remove();
    const overlay = document.createElement("div");
    overlay.id = "gfxc-profil-modal";
    overlay.className = "gfxc-profil-modal-backdrop";
    const inputType = opts.inputType || "text";
    const fieldHtml = opts.multiline
      ? '<textarea name="fieldVal" rows="3" maxlength="' + (opts.maxLength || 120) + '" placeholder="' + escapeHtml(opts.placeholder || "") + '">' + escapeHtml(opts.value) + '</textarea>'
      : '<input type="' + inputType + '" name="fieldVal" maxlength="' + (opts.maxLength || 54) + '" placeholder="' + escapeHtml(opts.placeholder || "") + '" value="' + escapeHtml(opts.value) + '" required />';
    overlay.innerHTML = [
      '<div class="gfxc-profil-modal-sheet" role="dialog" aria-modal="true" aria-label="' + escapeHtml(opts.title) + '">',
      '  <div class="gfxc-profil-modal-handle"></div>',
      '  <div class="gfxc-profil-modal-head"><h3>' + escapeHtml(opts.title) + '</h3><button type="button" class="gfxc-profil-modal-close" aria-label="Tutup">&times;</button></div>',
      '  <form id="gfxc-single-field-form" class="gfxc-profil-form">',
      '    <label><span>' + escapeHtml(opts.label) + '</span>' + fieldHtml + '</label>',
      '    <div class="gfxc-profil-form-actions"><button type="button" class="gfxc-btn-ghost" data-cancel>Batal</button><button type="submit" class="gfxc-btn-primary">Simpan</button></div>',
      '  </form>',
      '</div>'
    ].join("");
    document.body.appendChild(overlay);
    requestAnimationFrame(function () {
      overlay.classList.add("is-open");
      const inp = overlay.querySelector("input, textarea");
      if (inp) { inp.focus(); try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (_) {} }
    });
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay || e.target.closest(".gfxc-profil-modal-close") || e.target.closest("[data-cancel]")) closeModal();
    });
    const form = overlay.querySelector("#gfxc-single-field-form");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const val = String(new FormData(form).get("fieldVal") || "").trim();
      closeModal();
      if (typeof opts.onSave === "function") opts.onSave(val);
    });
  }

  function openPhotoSourceSheet(u, onPickGallery, onRemovePhoto) {
    const existing = document.getElementById("gfxc-profil-modal");
    if (existing) existing.remove();
    const overlay = document.createElement("div");
    overlay.id = "gfxc-profil-modal";
    overlay.className = "gfxc-profil-modal-backdrop";
    const trashBtn = u.avatarUrl
      ? '<button type="button" class="gfxc-wa-icon-btn gfxc-wa-trash" data-remove-photo aria-label="Hapus foto"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg></button>'
      : '<span style="width:32px"></span>';
    overlay.innerHTML = [
      '<div class="gfxc-profil-modal-sheet" role="dialog" aria-modal="true" aria-label="Foto profil">',
      '  <div class="gfxc-profil-modal-handle"></div>',
      '  <div class="gfxc-wa-sheet-top"><button type="button" class="gfxc-wa-icon-btn" data-cancel aria-label="Tutup">&times;</button><h3>Foto profil</h3>' + trashBtn + '</div>',
      '  <div class="gfxc-wa-source-list">',
      '    <button type="button" class="gfxc-wa-source-row" data-pick-camera><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg><span>Kamera</span></button>',
      '    <button type="button" class="gfxc-wa-source-row" data-pick-gallery><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg><span>Galeri</span></button>',
      '  </div>',
      '</div>'
    ].join("");
    document.body.appendChild(overlay);
    requestAnimationFrame(function () { overlay.classList.add("is-open"); });
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay || e.target.closest("[data-cancel]")) closeModal();
      else if (e.target.closest("[data-pick-camera]")) { closeModal(); onPickGallery(true); }
      else if (e.target.closest("[data-pick-gallery]")) { closeModal(); onPickGallery(false); }
      else if (e.target.closest("[data-remove-photo]")) { closeModal(); onRemovePhoto(); }
    });
  }

  function openTikTokBannerSheet(hasCustomBanner, onUploadMedia, onRemoveBanner) {
    const existing = document.getElementById("gfxc-profil-modal");
    if (existing) existing.remove();
    const overlay = document.createElement("div");
    overlay.id = "gfxc-profil-modal";
    overlay.className = "gfxc-profil-modal-backdrop";
    const removeRow = hasCustomBanner ? '<button type="button" class="gfxc-tt-sheet-item is-danger" data-tt-remove>Hapus</button>' : "";
    overlay.innerHTML = [
      '<div class="gfxc-tt-sheet" role="dialog" aria-modal="true" aria-label="Ubah latar belakang">',
      '  <div class="gfxc-tt-sheet-title">Ubah latar belakang</div>',
      '  <button type="button" class="gfxc-tt-sheet-item" data-tt-upload>Unggah foto / video</button>',
      removeRow,
      '  <div class="gfxc-tt-sheet-gap"></div>',
      '  <button type="button" class="gfxc-tt-sheet-item is-cancel" data-cancel>Batal</button>',
      '</div>'
    ].join("");
    document.body.appendChild(overlay);
    requestAnimationFrame(function () { overlay.classList.add("is-open"); });
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay || e.target.closest("[data-cancel]")) closeModal();
      else if (e.target.closest("[data-tt-upload]")) { closeModal(); onUploadMedia(); }
      else if (e.target.closest("[data-tt-remove]")) { closeModal(); onRemoveBanner(); }
    });
  }

  function openSecuritySheet(title, rowsHtml) {
    const existing = document.getElementById("gfxc-profil-modal");
    if (existing) existing.remove();
    const overlay = document.createElement("div");
    overlay.id = "gfxc-profil-modal";
    overlay.className = "gfxc-profil-modal-backdrop";
    overlay.innerHTML = [
      '<div class="gfxc-profil-modal-sheet" role="dialog" aria-modal="true" aria-label="' + escapeHtml(title) + '">',
      '  <div class="gfxc-profil-modal-handle"></div>',
      '  <div class="gfxc-profil-modal-head"><h3>' + escapeHtml(title) + '</h3><button type="button" class="gfxc-profil-modal-close" aria-label="Tutup">&times;</button></div>',
      '  <div class="gfxc-profil-sheet-body">' + rowsHtml + '</div>',
      '</div>'
    ].join("");
    document.body.appendChild(overlay);
    requestAnimationFrame(function () { overlay.classList.add("is-open"); });
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay || e.target.closest(".gfxc-profil-modal-close") || e.target.closest("[data-close-sheet]")) closeModal();
    });
    return overlay;
  }

  function processAvatarFile(file, done) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      const img = new Image();
      img.onload = async function () {
        const canvas = document.createElement("canvas");
        const size = 320;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        const minSide = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - minSide) / 2, (img.height - minSide) / 2, minSide, minSide, 0, 0, size, size);
        saveLocalProfile({ avatarUrl: canvas.toDataURL("image/jpeg", 0.88) });
        let _avToast = "Foto profil diperbarui";
        try {
          const _sb = (window.GenzDB && window.GenzDB.sb) || window.supabaseClient;
          if (_sb && _sb.storage && _sb.auth && typeof _sb.auth.getUser === "function") {
            const _ur = await _sb.auth.getUser();
            const _uid = _ur && _ur.data && _ur.data.user && _ur.data.user.id;
            const _blob = await new Promise(function (res) { canvas.toBlob(res, "image/jpeg", 0.86); });
            if (_uid && _blob) {
              const _path = _uid + "/avatar.jpg";
              const _up = await _sb.storage.from("avatars").upload(_path, _blob, { upsert: true, contentType: "image/jpeg", cacheControl: "3600" });
              if (_up && !_up.error) {
                const _pub = _sb.storage.from("avatars").getPublicUrl(_path);
                const _pubUrl = _pub && _pub.data && _pub.data.publicUrl ? (_pub.data.publicUrl + "?t=" + Date.now()) : "";
                if (_pubUrl) {
                  const _mu = await _sb.auth.updateUser({ data: { gfxc_avatar_url: _pubUrl } });
                  window.__GF_USER_META_CACHE__ = Object.assign({}, window.__GF_USER_META_CACHE__ || {}, { gfxc_avatar_url: _pubUrl });
                  saveLocalProfile({ avatarUrl: _pubUrl });
                  if (_mu && _mu.error) _avToast = "Foto tersimpan lokal (meta gagal)";
                }
              } else {
                _avToast = "Foto tersimpan lokal (upload gagal)";
              }
            }
          }
        } catch (_) { _avToast = "Foto tersimpan lokal (upload gagal)"; }
        showToast(_avToast);
        if (typeof done === "function") done();
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  }

  function handleBannerFileSelected(file) {
    if (!file) return;
    const isVideo = String(file.type || "").startsWith("video/");
    const isImage = String(file.type || "").startsWith("image/");
    if (!isVideo && !isImage) { showToast("Pilih file foto atau video yang didukung"); return; }
    if (isVideo && file.size > MAX_BANNER_VIDEO_BYTES) { showToast("Ukuran video maksimal 20 MB agar tidak macet saat disimpan."); return; }
    if (isImage && file.size > MAX_BANNER_IMAGE_BYTES) { showToast("Ukuran foto banner maksimal 8 MB."); return; }
    if (pendingCropState && pendingCropState.url && (!activeBannerState || pendingCropState.url !== activeBannerState.url)) { try { URL.revokeObjectURL(pendingCropState.url); } catch (_) {} }
    pendingCropState = { type: isVideo ? "video" : "image", url: URL.createObjectURL(file), file: file, scale: 1, panX: 0, panY: 0, aspect: bannerAspectRatio || 3.4 };
    navigateSubPage("banner-crop", true);
  }

  async function commitPendingBannerCrop(sec) {
    if (!pendingCropState) return;
    const overlay = document.createElement("div");
    overlay.className = "gfxc-tt-uploading-pill";
    overlay.innerHTML = '<span class="gfxc-tt-dots"><i></i><i></i></span><span>Mengunggah...</span>';
    sec.appendChild(overlay);
    const p = pendingCropState;
    const _cropMedia = sec.querySelector("#gfxc-crop-media");
    if (p.type === "video" && _cropMedia && _cropMedia.error) {
      overlay.remove();
      showToast("Format video tidak didukung di browser ini. Gunakan MP4 (H.264).");
      return;
    }
    try {
      const _oldUrl = (activeBannerState && activeBannerState.url && !activeBannerState.fromServer && activeBannerState.url !== p.url) ? activeBannerState.url : "";
      await saveBannerToDB({ type: p.type, blob: p.file, scale: p.scale, panX: p.panX, panY: p.panY });
      if (_oldUrl) { try { URL.revokeObjectURL(_oldUrl); } catch (_) {} }
      activeBannerState = { type: p.type, url: p.url, blob: p.file, scale: p.scale, panX: p.panX, panY: p.panY };
      pendingCropState = null;
      await new Promise(function (r) { setTimeout(r, 250); });
      showToast(p.type === "video" ? "Banner video diterapkan" : "Sampul profil diperbarui");
      navigateSubPage("hub", false);
    } catch (err) {
      showToast("Gagal menyimpan sampul: " + ((err && err.message) || "memori atau codec tidak didukung"));
    } finally {
      overlay.remove();
    }
  }

  function downloadActiveBanner() {
    if (activeBannerState && activeBannerState.blob) {
      const ext = activeBannerState.type === "video" ? "mp4" : "jpg";
      const a = document.createElement("a");
      a.href = activeBannerState.url;
      a.download = "genz-forex-banner." + ext;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast("Mengunduh latar belakang...");
      return;
    }
    const svg = document.querySelector(".gfxc-x8-grid-svg");
    if (svg) {
      const xml = new XMLSerializer().serializeToString(svg);
      const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "genz-forex-banner.svg";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      showToast("Mengunduh latar belakang...");
    }
  }

  function downloadAccountReport(u, kind) {
    const payload = {
      aplikasi: "GenZ Forex Analisis & News",
      jenisLaporan: kind === "activity" ? "Laporan Aktivitas & Keamanan" : "Laporan Informasi Akun",
      waktuDibuat: new Date().toISOString(),
      akun: { id: u.accountId, nama: u.name, username: u.username, email: u.email, telepon: u.phone, bergabung: u.joined },
      keamanan: { verifikasiDuaLangkah2FA: u.twoFactor ? "Aktif" : "Nonaktif", jumlahPasskey: __gfRealPasskeys(u.passkeys).length, notifikasiKeamanan: u.securityAlerts ? "Aktif" : "Nonaktif", perangkatTepercaya: u.trustedDevices }
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "genz-forex-" + (kind === "activity" ? "aktivitas" : "info-akun") + "-" + u.accountId.toLowerCase() + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1200);
    showToast("Laporan berhasil dibuat & diunduh");
  }

  function renderDefaultGridSvg() {
    return [
      '<svg class="gfxc-x8-grid-svg" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">',
      '  <defs>',
      '    <linearGradient id="gfxcHorizonGlow" x1="0%" y1="0%" x2="100%" y2="0%">',
      '      <stop offset="0%" stop-color="var(--pf-horizon-edge)" stop-opacity="0.15" />',
      '      <stop offset="25%" stop-color="var(--pf-horizon-edge)" stop-opacity="0.75" />',
      '      <stop offset="50%" stop-color="var(--pf-horizon-core)" stop-opacity="1" />',
      '      <stop offset="75%" stop-color="var(--pf-horizon-edge)" stop-opacity="0.75" />',
      '      <stop offset="100%" stop-color="var(--pf-horizon-edge)" stop-opacity="0.15" />',
      '    </linearGradient>',
      '    <radialGradient id="gfxcCoreFlare" cx="50%" cy="46%" r="48%">',
      '      <stop offset="0%" stop-color="var(--pf-horizon-core)" stop-opacity="0.52" />',
      '      <stop offset="45%" stop-color="var(--pf-horizon-edge)" stop-opacity="0.22" />',
      '      <stop offset="100%" stop-color="transparent" stop-opacity="0" />',
      '    </radialGradient>',
      '  </defs>',
      '  <rect width="400" height="120" fill="url(#gfxcCoreFlare)" />',
      '  <g stroke="var(--pf-grid-line)" stroke-width="0.85" opacity="0.55">',
      '    <line x1="200" y1="55" x2="-40" y2="120" /><line x1="200" y1="55" x2="35" y2="120" />',
      '    <line x1="200" y1="55" x2="105" y2="120" /><line x1="200" y1="55" x2="165" y2="120" />',
      '    <line x1="200" y1="55" x2="235" y2="120" /><line x1="200" y1="55" x2="295" y2="120" />',
      '    <line x1="200" y1="55" x2="365" y2="120" /><line x1="200" y1="55" x2="440" y2="120" />',
      '    <line x1="0" y1="64" x2="400" y2="64" /><line x1="0" y1="75" x2="400" y2="75" />',
      '    <line x1="0" y1="89" x2="400" y2="89" /><line x1="0" y1="106" x2="400" y2="106" />',
      '  </g>',
      '  <rect x="0" y="53.5" width="400" height="3" fill="url(#gfxcHorizonGlow)" />',
      '  <line x1="0" y1="55" x2="400" y2="55" stroke="#ffffff" stroke-opacity="0.65" stroke-width="0.8" />',
      '</svg>'
    ].join("");
  }

  function renderBannerMediaInner(banner) {
    if (!banner || !banner.url) return renderDefaultGridSvg();
    if (banner.type === "video") {
      return '<video data-gfxc-banner-media class="gfxc-banner-media-el" src="' + escapeHtml(banner.url) + '" autoplay loop muted playsinline preload="auto"></video>';
    }
    return '<img data-gfxc-banner-media class="gfxc-banner-media-el" src="' + escapeHtml(banner.url) + '" alt="Sampul profil" />';
  }

  function renderWaTopbar(title, backAction, rightHtml) {
    return [
      '<div class="gfxc-wa-topbar">',
      '  <button type="button" class="gfxc-wa-back-btn" data-action="' + escapeHtml(backAction) + '" aria-label="Kembali"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg></button>',
      '  <h2 class="gfxc-wa-topbar-title">' + escapeHtml(title) + '</h2>',
      (rightHtml ? '  <div class="gfxc-wa-topbar-actions">' + rightHtml + '</div>' : ''),
      '</div>'
    ].join("");
  }

  function renderHubMarkup(u, initials, banner) {
    const scale = banner ? banner.scale : 1;
    const panX = banner ? banner.panX : 0;
    const panY = banner ? banner.panY : 0;
    const avatarHtml = u.avatarUrl
      ? '<img src="' + escapeHtml(u.avatarUrl) + '" alt="' + escapeHtml(u.name) + '" class="gfxc-x8-avatar-img" />'
      : '<div class="gfxc-x8-avatar-fallback" aria-hidden="true">' + escapeHtml(initials) + '</div>';

    return [
      '<div class="gfxc-x8-shell gfxc-hub-instant">',
      '  <header class="gfxc-x8-header">',
      '    <div class="gfxc-x8-banner" data-action="open-banner-preview" data-gfxc-banner-stage data-scale="' + scale + '" data-pan-x="' + panX + '" data-pan-y="' + panY + '" role="button" tabindex="0" aria-label="Lihat atau ubah latar belakang profil">',
      renderBannerMediaInner(banner),
      '    </div>',
      '    <div class="gfxc-x8-action-row">',
      '      <div class="gfxc-x8-avatar-ring" data-action="open-detail" role="button" tabindex="0" aria-label="Buka detail profil">' + avatarHtml + '</div>',
      '      <button type="button" class="gfxc-x8-pencil-btn" data-action="open-detail" aria-label="Edit Detail Profil"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg></button>',
      '    </div>',
      '    <div class="gfxc-x8-identity" data-action="open-detail" role="button" tabindex="0">',
      '      <div class="gfxc-x8-name-line"><h2 class="gfxc-x8-name notranslate" translate="no">' + escapeHtml(u.name) + '</h2><span class="gfxc-x8-handle">' + escapeHtml(u.username) + '</span></div>',
      '      <p class="gfxc-x8-sub">' + escapeHtml(u.subtitle) + '</p>',
      '      <p class="gfxc-x8-meta">Bergabung: ' + escapeHtml(u.joined) + ' &bull; ID: ' + '<bdi dir=\"ltr\" class=\"notranslate\" translate=\"no\">' + escapeHtml(u.accountId) + '</bdi>' + '</p>',
      '    </div>',
      '  </header>',
      '  <div class="gfxc-x8-cards">',
      '    <article class="gfxc-x8-card">',
      '      <div class="gfxc-x8-card-head"><span class="gfxc-x8-dot" aria-hidden="true"></span><span>PENGATURAN &amp; KEAMANAN</span></div>',
      '      <div class="gfxc-x8-list">',
      '        <button type="button" class="gfxc-wa-hub-row" data-action="open-security"><span class="gfxc-wa-hub-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"></path></svg></span><span class="gfxc-wa-hub-text"><strong>Akun &amp; Keamanan</strong><small>Passkey, sandi, 2FA &amp; keamanan</small></span><span class="gfxc-x8-menu-right"><span class="gfxc-x8-pill-accent">' + (u.twoFactor ? "2FA Aktif" : "Atur") + '</span><svg class="gfxc-x8-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"></polyline></svg></span></button>',
      '<button type="button" class="gfxc-wa-hub-row gfxc-lang-hub-row" data-action="open-language" aria-label="Bahasa"><span class="gfxc-wa-hub-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M2 12h20"></path><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg></span><span class="gfxc-wa-hub-text"><strong class="gfxc-lang-hub-title" data-gfxc-lang-title="1">' + escapeHtml(((window.GFXCAppLang && window.GFXCAppLang.getHubMeta && window.GFXCAppLang.getHubMeta().title) || "Bahasa")) + '</strong></span><span class="gfxc-x8-menu-right"><span class="gfxc-x8-pill-accent gfxc-lang-pill notranslate" translate="no" id="gfxc-lang-active-pill" data-lang-pill="1">' + escapeHtml(((window.GFXCAppLang && window.GFXCAppLang.getHubMeta && window.GFXCAppLang.getHubMeta().nativeName) || "Indonesia")) + '</span><svg class="gfxc-x8-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"></polyline></svg></span></button>',
      '      </div>',
      '    </article>',
      '    <button type="button" class="gfxc-x8-logout" data-action="logout"><span class="gfxc-x8-logout-left"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg><span>Keluar dari Akun</span></span><svg class="gfxc-x8-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"></polyline></svg></button>',
      '  </div>',
      '</div>'
    ].join("");
  }

  /* ===== SUBPAGE: AKUN & KEAMANAN (GAYA WHATSAPP) ===== */
  function renderAccountSecurityMarkup(u) {
    const __gauthMeta = typeof getTotpMeta === "function" ? getTotpMeta() : null;
    const __gauthOn = window.__GF_MFA_SERVER_CACHE__
      ? Boolean(window.__GF_MFA_SERVER_CACHE__.enabled)
      : Boolean(__gauthMeta && __gauthMeta.enabled);
    const dotsBtn = '<button type="button" class="gfxc-wa-top-icon" data-action="toggle-sec-more" aria-label="Opsi lainnya"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.9"></circle><circle cx="12" cy="12" r="1.9"></circle><circle cx="12" cy="19" r="1.9"></circle></svg></button>';
    return [
      '<div class="gfxc-wa-detail-view gfxc-subview-enter">',
      renderWaTopbar("Akun & Keamanan", "back-hub", dotsBtn),
      '  <div class="gfxc-wa-more-popover" id="gfxc-sec-more-menu" hidden>',
      '    <button type="button" class="gfxc-wa-more-item" data-nav-sec="sec-report">Minta info akun</button>',
      '    <button type="button" class="gfxc-wa-more-item is-danger" data-action="delete-account-prompt"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg><span>Hapus permanen akun</span></button>',
      '  </div>',
      '  <div class="gfxc-wa-scroll-body">',
      '    <div class="gfxc-wa-sec-group">',
      '      <div class="gfxc-wa-sec-label">Login dan keamanan</div>',
      '      <button type="button" class="gfxc-wa-sec-row" data-nav-sec="sec-passkey"><span class="gfxc-wa-sec-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="8.5" cy="7" r="4"></circle><circle cx="19" cy="11" r="2.2"></circle><path d="M19 13.2V18h2"></path></svg></span><span class="gfxc-wa-sec-title">Passkey</span><span class="gfxc-wa-sec-meta">' + __gfRealPasskeys(u.passkeys).length + ' aktif</span></button>',
      '      <button type="button" class="gfxc-wa-sec-row" data-nav-sec="sec-password"><span class="gfxc-wa-sec-ico"><span class="gfxc-wa-asterisks">***</span></span><span class="gfxc-wa-sec-title">Kata sandi</span><span class="gfxc-wa-sec-meta">' + (getStoredPasswordMeta().hasPassword ? "Aktif" : "Belum diatur") + '</span></button>',
      '      <button type="button" class="gfxc-wa-sec-row" data-nav-sec="sec-email"><span class="gfxc-wa-sec-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="2" y="4" width="20" height="16" rx="2"></rect><polyline points="22,6 12,13 2,6"></polyline></svg></span><span class="gfxc-wa-sec-title">Alamat email</span><span class="gfxc-wa-sec-meta">Terverifikasi</span></button>',
      '      <button type="button" class="gfxc-wa-sec-row" data-nav-sec="sec-authenticator"><span class="gfxc-wa-sec-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="7" height="7" rx="1"></rect><rect x="14" y="3" width="7" height="7" rx="1"></rect><rect x="3" y="14" width="7" height="7" rx="1"></rect><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h3"></path></svg></span><span class="gfxc-wa-sec-title">Google Authenticator (2FA)</span><span class="' + (__gauthOn ? "gfxc-x8-pill-accent" : "gfxc-wa-sec-meta") + '" style="' + (__gauthOn ? "background:rgba(16,185,129,.16);color:#34d399;border:1px solid rgba(52,211,153,.32);padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;line-height:1.2" : "") + '">' + (__gauthOn ? "Aktif" : "Siapkan") + '</span></button>',
      '      <button type="button" class="gfxc-wa-sec-row" data-nav-sec="sec-notif"><span class="gfxc-wa-sec-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg></span><span class="gfxc-wa-sec-title">Notifikasi keamanan</span></button>',
      '    </div>',
      '    <div class="gfxc-wa-sec-divider"></div>',
      '    <div class="gfxc-wa-sec-group">',
      '      <div class="gfxc-wa-sec-label">Akun Anda</div>',
      '      <button type="button" class="gfxc-wa-sec-row" data-edit-field="phone"><span class="gfxc-wa-sec-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"></path></svg></span><span class="gfxc-wa-sec-title">Ganti nomor telepon</span><span class="gfxc-wa-sec-meta">' + escapeHtml(u.phone) + '</span></button>',
      '      <button type="button" class="gfxc-wa-sec-row" data-nav-sec="sec-report"><span class="gfxc-wa-sec-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg></span><span class="gfxc-wa-sec-title">Minta info akun</span></button>',
      '      <button type="button" class="gfxc-wa-sec-row is-danger" data-action="logout"><span class="gfxc-wa-sec-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg></span><span class="gfxc-wa-sec-title">Logout</span></button>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join("");
  }

  /* ===== SUBPAGE: PASSKEY ===== */
  function renderPasskeyMarkup(u) {
  const keys = __gfRealPasskeys(u.passkeys);
  const rows = !keys.length ? "" : '<div class="gfxc-wa-sec-divider"></div><div class="gfxc-wa-sec-label">Passkey Anda</div>' + keys.map(p => {
    const label = (!p.label || p.label.includes("Pengelola Sandi")) ? "Google Password Manager" : p.label;
    const rawDate = String(p.createdAt || "").split("•")[0].trim();
    return '<div class="gfxc-wa-pk-row"><span class="gfxc-wa-pk-keyico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="4.5"></circle><path d="M10.85 12.15L19 4"></path><path d="M18 5l2 2"></path><path d="M15 8l2 2"></path></svg></span><div class="gfxc-wa-pk-body"><strong>' + escapeHtml(label) + '</strong><small>Dibuat pada ' + escapeHtml(rawDate) + '</small></div><div class="gfxc-wa-pk-morewrap"><button type="button" class="gfxc-wa-pk-dots" data-pk-menu="' + escapeHtml(p.id) + '" aria-label="Opsi passkey"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"></circle><circle cx="12" cy="12" r="2"></circle><circle cx="19" cy="12" r="2"></circle></svg></button><div class="gfxc-wa-pk-pop" id="pk-pop-' + escapeHtml(p.id) + '" hidden><button type="button" class="gfxc-wa-more-item is-danger" data-del-passkey="' + escapeHtml(p.id) + '">Hapus</button></div></div></div>';
  }).join("");
  return '<div class="gfxc-wa-detail-view gfxc-subview-enter">' + renderWaTopbar("Passkey", "back-security", "") + '<div class="gfxc-wa-scroll-body"><div class="gfxc-wa-hero-box"><div class="gfxc-wa-hero-emblem"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="8.5" cy="7" r="4"></circle><circle cx="19" cy="11" r="2.2"></circle><path d="M19 13.2V18h2"></path></svg></div><h3>Kelola passkey Anda</h3><p>Akses GenZ Forex sebagaimana Anda membuka kunci telepon: memakai sidik jari, wajah, atau kunci layar.</p><p class="is-sub">Passkey Anda disimpan dengan aman di pengelola kata sandi. Passkey memungkinkan Anda login lebih cepat saat verifikasi dua langkah aktif.</p></div><button type="button" class="gfxc-wa-add-pk-btn" data-action="add-passkey"><span class="gfxc-wa-plus-circle">+</span><span>Tambah passkey</span></button>' + rows + '</div></div>';
}

  /* ===== SUBPAGE: KATA SANDI & UBAH KATA SANDI ===== */
  function renderPasswordInfoMarkup() {
  const m = getStoredPasswordMeta();
  const statusBadge = m.hasPassword
    ? '<div class="gfxc-wa-pk-status is-ok">&#10003; Aktif &bull; Diubah: ' + escapeHtml(m.updatedAt) + '</div>'
    : '<div class="gfxc-wa-pk-status is-warn">Belum diatur &bull; Buat sandi untuk mengamankan email &amp; 2FA</div>';
  return '<div class="gfxc-wa-detail-view gfxc-subview-enter">' + renderWaTopbar("Kata sandi", "back-security", "") + '<div class="gfxc-wa-scroll-body"><div class="gfxc-wa-hero-box"><div class="gfxc-wa-pw-pill">* * *</div><p>Kata sandi ini dipakai untuk login dan memverifikasi perubahan alamat email serta verifikasi dua langkah (2FA).</p>' + statusBadge + '</div><div class="gfxc-wa-sec-divider"></div><button type="button" class="gfxc-wa-sec-row" data-nav-sec="sec-password-edit"><span class="gfxc-wa-sec-ico"><span class="gfxc-wa-asterisks">***</span></span><span class="gfxc-wa-sec-title">' + (m.hasPassword ? "Ubah kata sandi" : "Buat kata sandi") + '</span></button></div></div>';
}

  function renderPasswordEditMarkup() {
  const m = getStoredPasswordMeta();
  const curField = m.hasPassword ? '<div class="gfxc-wa-input-wrap gfxc-no-green-focus"><input type="password" id="gfxc-pw-current" placeholder="Kata sandi saat ini" autocomplete="current-password" /><button type="button" class="gfxc-wa-eye-btn" data-toggle-pw="gfxc-pw-current" aria-label="Tampilkan"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg></button></div>' : '';
  const resetBtn = m.hasPassword ? '<button type="button" class="gfxc-wa-forgot-link" id="gfxc-forgot-pw-btn">Lupa kata sandi? Kirim tautan reset ke email</button>' : '';
  return '<div class="gfxc-wa-detail-view gfxc-subview-enter">' + renderWaTopbar(m.hasPassword ? "Ubah kata sandi" : "Buat kata sandi", "back-password", "") + '<form class="gfxc-wa-form-page" id="gfxc-wa-pw-form" novalidate>' + curField + '<div class="gfxc-wa-input-wrap gfxc-no-green-focus"><input type="password" id="gfxc-pw-new" placeholder="Kata sandi baru" autocomplete="new-password" /><button type="button" class="gfxc-wa-eye-btn" data-toggle-pw="gfxc-pw-new" aria-label="Tampilkan"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg></button></div><div class="gfxc-wa-input-wrap gfxc-no-green-focus"><input type="password" id="gfxc-pw-confirm" placeholder="Masukkan ulang kata sandi..." autocomplete="new-password" /><button type="button" class="gfxc-wa-eye-btn" data-toggle-pw="gfxc-pw-confirm" aria-label="Tampilkan"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg></button></div><ul class="gfxc-wa-pw-rules gfxc-pw-rules-clean"><li id="gfxc-rule-len"><span>&bull;</span> Minimal 8 karakter</li><li id="gfxc-rule-mix"><span>&bull;</span> Minimal 1 huruf dan 1 angka</li><li id="gfxc-rule-match"><span>&bull;</span> Kata sandi cocok</li></ul>' + resetBtn + '<div class="gfxc-wa-bottom-submit"><button type="submit" class="gfxc-wa-pill-submit" id="gfxc-pw-submit">Simpan</button></div></form></div>';
}

  /* ===== SUBPAGE: ALAMAT EMAIL & UBAH EMAIL ===== */
  function renderEmailInfoMarkup(u) {
    return [
      '<div class="gfxc-wa-detail-view gfxc-subview-enter">',
      renderWaTopbar("Alamat email", "back-security", ""),
      '  <div class="gfxc-wa-scroll-body">',
      '    <div class="gfxc-wa-hero-box">',
      '      <div class="gfxc-wa-hero-emblem"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"></rect><polyline points="22,6 12,13 2,6"></polyline></svg></div>',
      '      <p>Email membantu kami menghubungi Anda untuk login, dukungan, atau pembaruan akun. Alamat email tidak bisa dilihat pengguna lain.</p>',
      '    </div>',
      '    <div class="gfxc-wa-email-card">',
      '      <small>Email</small>',
      '      <div class="gfxc-wa-email-row"><strong>' + escapeHtml(u.email) + '</strong><button type="button" class="gfxc-wa-field-edit" data-nav-sec="sec-email-edit" aria-label="Ubah email"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg></button></div>',
      '      <div class="gfxc-wa-verified-tag"><span class="gfxc-wa-check-circle">&#10003;</span><span>Terverifikasi</span></div>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join("");
  }

  function renderEmailEditMarkup(u) {
    return [
      '<div class="gfxc-wa-detail-view gfxc-subview-enter">',
      renderWaTopbar("Ubah email Anda", "back-email", ""),
      '  <form class="gfxc-wa-form-page" id="gfxc-wa-email-form">',
      '    <p class="gfxc-wa-form-desc">Email membantu kami menghubungi Anda untuk login, dukungan, atau pembaruan akun. Alamat email tidak bisa dilihat pengguna lain.</p>',
      '    <div class="gfxc-wa-input-wrap is-focused"><input type="email" id="gfxc-email-input" value="' + escapeHtml(u.email) + '" placeholder="nama@gmail.com" required /></div>',
      '    <div class="gfxc-wa-domain-chips">',
      '      <button type="button" data-domain="@gmail.com">@gmail.com</button>',
      '      <button type="button" data-domain="@outlook.com">@outlook.com</button>',
      '      <button type="button" data-domain="@hotmail.com">@hotmail.com</button>',
      '    </div>',
      '    <div class="gfxc-wa-bottom-submit"><button type="submit" class="gfxc-wa-pill-submit">Berikutnya</button></div>',
      '  </form>',
      '</div>'
    ].join("");
  }

  /* ===== SUBPAGE: VERIFIKASI DUA LANGKAH (2FA) ===== */
  function render2FAMarkup(u) {
    const pinMask = u.twoFactorPin ? "••••••••" : "Belum diatur";
    return [
      '<div class="gfxc-wa-detail-view gfxc-subview-enter">',
      renderWaTopbar("Verifikasi dua langkah (2FA)", "back-security", ""),
      '  <div class="gfxc-wa-scroll-body">',
      '    <div class="gfxc-wa-hero-box">',
      '      <div class="gfxc-wa-hero-emblem"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="13" height="10" rx="2"></rect><path d="M6 11V7a3.5 3.5 0 0 1 7 0v4"></path><path d="M18 13l3 1.2v3c0 2.2-1.4 3.8-3 4.5-1.6-.7-3-2.3-3-4.5v-3L18 13z"></path></svg></div>',
      '      <p>Bantu lindungi akun Anda dengan menambahkan lapisan keamanan ekstra (Autentikasi Dua Faktor).</p>',
      '    </div>',
      '    <div class="gfxc-wa-switch-row">',
      '      <span class="gfxc-wa-sec-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="11" width="18" height="11" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg></span>',
      '      <span class="gfxc-wa-sec-title">Verifikasi dua langkah</span>',
      '      <label class="gfxc-wa-switch"><input type="checkbox" data-toggle-setting="twoFactor" ' + (u.twoFactor ? "checked" : "") + ' /><span class="gfxc-wa-slider"></span></label>',
      '    </div>',
      '    <div class="gfxc-wa-sec-group">',
      '      <div class="gfxc-wa-sec-label">Metode verifikasi</div>',
      '      <button type="button" class="gfxc-wa-method-row" data-edit-field="phone"><span class="gfxc-wa-sec-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"></path></svg></span><span class="gfxc-wa-method-body"><strong>Nomor telepon (SMS atau telepon)</strong><small>' + escapeHtml(u.phone) + '</small></span><span class="gfxc-wa-check-circle">&#10003;</span></button>',
      '      <button type="button" class="gfxc-wa-method-row" data-edit-field="twoFactorPin"><span class="gfxc-wa-sec-ico"><span class="gfxc-wa-asterisks">***</span></span><span class="gfxc-wa-method-body"><strong>PIN / Kata sandi 2FA</strong><small>' + pinMask + '</small></span><span class="gfxc-wa-check-circle">&#10003;</span></button>',
      '      ',
      '    </div>',
      '    <div class="gfxc-wa-sec-divider"></div>',
      '    <button type="button" class="gfxc-wa-trusted-row" data-action="open-trusted-devices"><strong>Perangkat tepercaya</strong><small>Lihat dan kelola daftar perangkat tepercaya (' + u.trustedDevices.length + ' aktif).</small></button>',
      '  </div>',
      '</div>'
    ].join("");
  }

  /* ===== SUBPAGE: NOTIFIKASI KEAMANAN ===== */
  function renderSecurityNotifMarkup(u) {
    return [
      '<div class="gfxc-wa-detail-view gfxc-subview-enter">',
      renderWaTopbar("Notifikasi keamanan", "back-security", ""),
      '  <div class="gfxc-wa-scroll-body">',
      '    <div class="gfxc-wa-hero-box is-left">',
      '      <div class="gfxc-wa-hero-emblem"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg></div>',
      '      <h3>Akun dan sesi Anda bersifat privat</h3>',
      '      <p>Perlindungan sesi terenkripsi menjaga data profil, sinyal, dan akses akun tetap terlindungi. Peringatan keamanan memantau aktivitas penting seperti:</p>',
      '      <ul class="gfxc-wa-sec-bullets">',
      '        <li>Login dari perangkat atau browser baru</li>',
      '        <li>Perubahan kata sandi &amp; kunci Passkey</li>',
      '        <li>Perubahan status Verifikasi Dua Langkah (2FA)</li>',
      '        <li>Pembaruan alamat email &amp; nomor pemulihan</li>',
      '      </ul>',
      '    </div>',
      '    <div class="gfxc-wa-sec-divider"></div>',
      '    <div class="gfxc-wa-switch-block">',
      '      <div class="gfxc-wa-switch-top"><strong>Tampilkan notifikasi keamanan di perangkat ini</strong><label class="gfxc-wa-switch"><input type="checkbox" data-toggle-setting="securityAlerts" ' + (u.securityAlerts ? "checked" : "") + ' /><span class="gfxc-wa-slider"></span></label></div>',
      '      <p>Dapatkan peringatan instan setiap kali kode keamanan atau status verifikasi akun berubah pada salah satu perangkat tertaut Anda.</p>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join("");
  }

  /* ===== SUBPAGE: MINTA INFO AKUN ===== */
  function renderAccountReportMarkup(u) {
    return [
      '<div class="gfxc-wa-detail-view gfxc-subview-enter">',
      renderWaTopbar("Minta info akun", "back-security", ""),
      '  <div class="gfxc-wa-scroll-body">',
      '    <div class="gfxc-wa-sec-label">Informasi akun</div>',
      '    <button type="button" class="gfxc-wa-sec-row" data-download-report="account"><span class="gfxc-wa-sec-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg></span><span class="gfxc-wa-sec-title">Minta laporan akun</span></button>',
      '    <p class="gfxc-wa-report-note">Buat laporan informasi dan pengaturan akun GenZ Forex Anda yang dapat diakses atau diekspor kapan saja.</p>',
      '    <div class="gfxc-wa-switch-row">',
      '      <span class="gfxc-wa-sec-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg></span>',
      '      <span class="gfxc-wa-sec-title">Buat laporan secara otomatis</span>',
      '      <label class="gfxc-wa-switch"><input type="checkbox" data-toggle-setting="autoReportAccount" ' + (u.autoReportAccount ? "checked" : "") + ' /><span class="gfxc-wa-slider"></span></label>',
      '    </div>',
      '    <p class="gfxc-wa-report-note">Laporan baru akan dibuat setiap bulan secara berkala.</p>',
      '    <div class="gfxc-wa-sec-divider"></div>',
      '    <div class="gfxc-wa-sec-label">Aktivitas keamanan &amp; sesi</div>',
      '    <button type="button" class="gfxc-wa-sec-row" data-download-report="activity"><span class="gfxc-wa-sec-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg></span><span class="gfxc-wa-sec-title">Minta laporan aktivitas</span></button>',
      '    <p class="gfxc-wa-report-note">Buat ringkasan riwayat login, perangkat tepercaya, dan status verifikasi dua langkah (2FA).</p>',
      '    <div class="gfxc-wa-switch-row">',
      '      <span class="gfxc-wa-sec-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg></span>',
      '      <span class="gfxc-wa-sec-title">Buat laporan secara otomatis</span>',
      '      <label class="gfxc-wa-switch"><input type="checkbox" data-toggle-setting="autoReportActivity" ' + (u.autoReportActivity ? "checked" : "") + ' /><span class="gfxc-wa-slider"></span></label>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join("");
  }

  function renderDetailMarkup(u, initials, banner) {
    const bannerDesc = banner
      ? (banner.type === "video" ? "Video sampul aktif • Ketuk untuk ubah" : "Foto sampul aktif • Ketuk untuk ubah")
      : "Tambah gambar atau video sampul";
    const avatarBigHtml = u.avatarUrl
      ? '<img src="' + escapeHtml(u.avatarUrl) + '" alt="' + escapeHtml(u.name) + '" class="gfxc-wa-avatar-big" />'
      : '<div class="gfxc-wa-avatar-big-fallback">' + escapeHtml(initials) + '</div>';
    return [
      '<div class="gfxc-wa-detail-view gfxc-subview-enter">',
      renderWaTopbar("Profil", "back-hub", ""),
      '  <div class="gfxc-wa-scroll-body">',
      '    <div class="gfxc-wa-avatar-stage"><div class="gfxc-wa-avatar-wrap"><button type="button" class="gfxc-wa-avatar-tap" data-action="open-photo-viewer" aria-label="Lihat foto profil">' + avatarBigHtml + '</button><button type="button" class="gfxc-wa-cam-fab" data-action="photo-source-sheet" aria-label="Ubah foto profil"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg></button></div></div>',
      '    <div class="gfxc-wa-fields">',
      '      <button type="button" class="gfxc-wa-field-row" data-edit-field="name"><span class="gfxc-wa-field-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg></span><span class="gfxc-wa-field-body"><small>Nama</small><strong>' + escapeHtml(u.name) + '</strong></span><span class="gfxc-wa-field-edit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg></span></button>',
      '      <button type="button" class="gfxc-wa-field-row" data-edit-field="subtitle"><span class="gfxc-wa-field-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg></span><span class="gfxc-wa-field-body"><small>Bio</small><strong>' + escapeHtml(u.subtitle) + '</strong></span><span class="gfxc-wa-field-edit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg></span></button>',
      '      <div class="gfxc-wa-field-row is-readonly"><span class="gfxc-wa-field-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="2" y="4" width="20" height="16" rx="2"></rect><polyline points="22,6 12,13 2,6"></polyline></svg></span><span class="gfxc-wa-field-body"><small>Email terdaftar</small><strong>' + escapeHtml(u.email) + '</strong></span><span class="gfxc-wa-id-chip">' + escapeHtml(u.accountId) + '</span></div>',
      '      <button type="button" class="gfxc-wa-field-row" data-action="open-banner-preview"><span class="gfxc-wa-field-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg></span><span class="gfxc-wa-field-body"><small>Sampul Banner (Foto / Video)</small><strong class="gfxc-wa-accent-val">' + escapeHtml(bannerDesc) + '</strong></span><span class="gfxc-wa-field-edit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg></span></button>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join("");
  }

  function renderPhotoViewerMarkup(u, initials) {
    const fullHtml = u.avatarUrl
      ? '<img src="' + escapeHtml(u.avatarUrl) + '" alt="' + escapeHtml(u.name) + '" class="gfxc-wa-photo-full" />'
      : '<div class="gfxc-wa-photo-placeholder">' + escapeHtml(initials) + '</div>';
    const icons = '<button type="button" class="gfxc-wa-top-icon" data-action="photo-source-sheet" aria-label="Edit foto profil"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg></button><button type="button" class="gfxc-wa-top-icon" data-action="share-profile" aria-label="Bagikan profil"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg></button>';
    return [
      '<div class="gfxc-wa-photo-viewer gfxc-subview-enter">',
      renderWaTopbar("Foto profil", "back-detail", icons),
      '  <div class="gfxc-wa-photo-canvas">' + fullHtml + '</div>',
      '</div>'
    ].join("");
  }

  function renderBannerPreviewMarkup(banner) {
    const scale = banner ? banner.scale : 1;
    const panX = banner ? banner.panX : 0;
    const panY = banner ? banner.panY : 0;
    const chip = (banner && banner.type === "video") ? '<span class="gfxc-tt-mode-chip">VIDEO BANNER</span>' : '<span></span>';
    return [
      '<div class="gfxc-tt-fullscreen gfxc-subview-enter">',
      '  <div class="gfxc-tt-topbar"><button type="button" class="gfxc-tt-close-btn" data-action="back-hub" aria-label="Tutup"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>' + chip + '</div>',
      '  <div class="gfxc-tt-preview-center"><div class="gfxc-tt-banner-box" style="aspect-ratio: ' + bannerAspectRatio + ' / 1" data-gfxc-banner-stage data-scale="' + scale + '" data-pan-x="' + panX + '" data-pan-y="' + panY + '">' + renderBannerMediaInner(banner) + '</div></div>',
      '  <div class="gfxc-tt-bottom-bar"><button type="button" class="gfxc-tt-pill-btn is-secondary" data-action="download-banner">Unduh</button><button type="button" class="gfxc-tt-pill-btn is-primary" data-action="open-tt-sheet">Ubah</button></div>',
      '</div>'
    ].join("");
  }

  function renderBannerCropMarkup() {
    if (!pendingCropState) return "";
    const isVideo = pendingCropState.type === "video";
    const mediaTag = isVideo
      ? '<video id="gfxc-crop-media" class="gfxc-tt-crop-media" src="' + escapeHtml(pendingCropState.url) + '" autoplay loop muted playsinline preload="auto"></video>'
      : '<img id="gfxc-crop-media" class="gfxc-tt-crop-media" src="' + escapeHtml(pendingCropState.url) + '" alt="Pratinjau pangkas" draggable="false" />';
    return [
      '<div class="gfxc-tt-fullscreen gfxc-subview-enter">',
      '  <div class="gfxc-tt-crop-header"><h2>Pangkas</h2><p>Geser atau perbesar untuk memilih bagian yang pas</p></div>',
      '  <div class="gfxc-tt-crop-workspace" id="gfxc-crop-workspace"><div class="gfxc-tt-crop-window" id="gfxc-crop-window" style="aspect-ratio: ' + pendingCropState.aspect + ' / 1">' + mediaTag + '<div class="gfxc-tt-crop-frame-lines" aria-hidden="true"></div></div></div>',
      '  <div class="gfxc-tt-zoom-bar"><span class="gfxc-tt-zoom-label">Zoom</span><input type="range" id="gfxc-crop-zoom" min="1" max="3" step="0.02" value="' + (pendingCropState.scale || 1) + '" aria-label="Perbesar tampilan" /><span class="gfxc-tt-zoom-val" id="gfxc-crop-zoom-val">' + Number(pendingCropState.scale || 1).toFixed(1) + 'x</span></div>',
      '  <div class="gfxc-tt-bottom-bar"><button type="button" class="gfxc-tt-pill-btn is-secondary" data-action="cancel-crop">Batal</button><button type="button" class="gfxc-tt-pill-btn is-primary" data-action="save-crop">Simpan</button></div>',
      '</div>'
    ].join("");
  }

  function setupInteractiveCropper(sec) {
    if (!pendingCropState) return;
    const workspace = sec.querySelector("#gfxc-crop-workspace");
    const windowEl = sec.querySelector("#gfxc-crop-window");
    const mediaEl = sec.querySelector("#gfxc-crop-media");
    const zoomSlider = sec.querySelector("#gfxc-crop-zoom");
    const zoomLabel = sec.querySelector("#gfxc-crop-zoom-val");
    if (!workspace || !windowEl || !mediaEl) return;
    const refreshLayout = function () {
      applyMediaCoverLayout(mediaEl, windowEl, pendingCropState.scale, pendingCropState.panX, pendingCropState.panY);
      if (zoomLabel) zoomLabel.textContent = Number(pendingCropState.scale).toFixed(1) + "x";
    };
    if (mediaEl.tagName === "VIDEO") {
      if (mediaEl.readyState >= 1) refreshLayout();
      mediaEl.addEventListener("loadedmetadata", refreshLayout);
      mediaEl.addEventListener("loadeddata", refreshLayout);
      mediaEl.addEventListener("canplay", refreshLayout);
      mediaEl.addEventListener("error", function () {
        if (workspace && !workspace.querySelector(".gfxc-crop-err-note")) {
          const _errBox = document.createElement("p");
          _errBox.className = "gfxc-crop-err-note";
          _errBox.style.cssText = "position:absolute;inset:12px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:12px;line-height:1.45;color:#fecaca;background:rgba(15,23,42,.88);border:1px solid rgba(248,113,113,.45);border-radius:12px;padding:12px;z-index:5;";
          _errBox.textContent = "Video ini tidak dapat diputar di browser perangkat. Pilih file MP4 (H.264).";
          workspace.appendChild(_errBox);
        }
      }, { once: true });
      mediaEl.muted = true; mediaEl.play().catch(function () {});
    } else {
      if (mediaEl.complete) refreshLayout();
      mediaEl.addEventListener("load", refreshLayout);
    }
    if (zoomSlider) {
      zoomSlider.addEventListener("input", function () {
        pendingCropState.scale = parseFloat(zoomSlider.value) || 1;
        refreshLayout();
      });
    }
    let isDragging = false, startX = 0, startY = 0, startPanX = 0, startPanY = 0, pinchStartDist = 0, pinchStartScale = 1;
    function getMaxOffsets() {
      const cw = windowEl.clientWidth || 360, ch = windowEl.clientHeight || 106;
      const mw = mediaEl.videoWidth || mediaEl.naturalWidth || cw, mh = mediaEl.videoHeight || mediaEl.naturalHeight || ch;
      const containerRatio = cw / ch, mediaRatio = mw / mh;
      let baseW, baseH;
      if (mediaRatio > containerRatio) { baseH = ch; baseW = ch * mediaRatio; } else { baseW = cw; baseH = cw / mediaRatio; }
      const z = Math.max(1, pendingCropState.scale);
      return { maxX: Math.max(0, (baseW * z - cw) / 2), maxY: Math.max(0, (baseH * z - ch) / 2) };
    }
    workspace.addEventListener("touchstart", function (e) {
      if (e.touches.length === 2) { isDragging = false; pinchStartDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY) || 1; pinchStartScale = pendingCropState.scale; }
      else if (e.touches.length === 1) { isDragging = true; startX = e.touches[0].clientX; startY = e.touches[0].clientY; startPanX = pendingCropState.panX; startPanY = pendingCropState.panY; }
    }, { passive: true });
    workspace.addEventListener("touchmove", function (e) {
      e.preventDefault();
      if (e.touches.length === 2 && pinchStartDist > 0) {
        const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        const nextScale = Math.max(1, Math.min(3, pinchStartScale * (dist / pinchStartDist)));
        pendingCropState.scale = nextScale;
        if (zoomSlider) zoomSlider.value = String(nextScale);
        refreshLayout();
      } else if (e.touches.length === 1 && isDragging) {
        const off = getMaxOffsets();
        if (off.maxX > 0) pendingCropState.panX = Math.max(-1, Math.min(1, startPanX + (e.touches[0].clientX - startX) / off.maxX));
        if (off.maxY > 0) pendingCropState.panY = Math.max(-1, Math.min(1, startPanY + (e.touches[0].clientY - startY) / off.maxY));
        refreshLayout();
      }
    }, { passive: false });
    workspace.addEventListener("touchend", function () { isDragging = false; pinchStartDist = 0; });
  }

  let __gfxcRenderSeq = 0;
  let __gfxcCachedUser = null;
  let __gfxcCachedBanner = null;
  let __gfxcLastBannerSig = "";
  const __GFXC_SNAP_KEY = "gfxc_profil_snap_v1";
  function __readSnapUser() {
    if (__gfxcCachedUser) return __gfxcCachedUser;
    try {
      const raw = localStorage.getItem(__GFXC_SNAP_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.name) {
          __gfxcCachedUser = parsed;
          return parsed;
        }
      }
    } catch (_) {}
    return {
      name: "Trader", username: "@User", subtitle: "Pengembang",
      joined: "2026", accountId: "-", phone: "", twoFactor: false,
      avatarUrl: "", passkeys: []
    };
  }
  function __writeSnapUser(u) {
    if (!u || typeof u !== "object") return;
    __gfxcCachedUser = u;
    try {
      localStorage.setItem(__GFXC_SNAP_KEY, JSON.stringify({
        name: u.name || "Trader",
        username: u.username || "@User",
        subtitle: u.subtitle || "",
        joined: u.joined || "",
        accountId: u.accountId || "-",
        phone: u.phone || "",
        twoFactor: Boolean(u.twoFactor),
        avatarUrl: u.avatarUrl || "",
        passkeys: Array.isArray(u.passkeys) ? u.passkeys : []
      }));
    } catch (_) {}
  }
  function __bannerSig(b) {
    if (!b) return "none";
    return [
      b.id || "", b.key || "", b.type || b.mime || "", b.updatedAt || "",
      b.objectUrl || b.blobUrl || b.url || b.src || b.dataUrl || "",
      b.scale || 1, b.panX || 0, b.panY || 0
    ].join("|");
  }
  function __buildProfilMarkup(u, initials, banner) {
    let viewHtml = "";
    if (currentSubPage === "detail") viewHtml = renderDetailMarkup(u, initials, banner);
    else if (currentSubPage === "photo") viewHtml = renderPhotoViewerMarkup(u, initials);
    else if (currentSubPage === "banner-preview") viewHtml = renderBannerPreviewMarkup(banner);
    else if (currentSubPage === "banner-crop") viewHtml = renderBannerCropMarkup();
    else if (currentSubPage === "security") viewHtml = renderAccountSecurityMarkup(u);
    else if (currentSubPage === "sec-passkey") viewHtml = renderPasskeyMarkup(u);
    else if (currentSubPage === "sec-password") viewHtml = renderPasswordInfoMarkup();
    else if (currentSubPage === "sec-password-edit") viewHtml = renderPasswordEditMarkup();
    else if (currentSubPage === "sec-email") viewHtml = renderEmailInfoMarkup(u);
    else if (currentSubPage === "sec-email-edit") viewHtml = renderEmailEditMarkup(u);
    else if (currentSubPage === "sec-2fa" || currentSubPage === "sec-authenticator") viewHtml = renderAccountSecurityMarkup(u);
    else if (currentSubPage === "sec-notif") viewHtml = renderSecurityNotifMarkup(u);
    else if (currentSubPage === "sec-report") viewHtml = renderAccountReportMarkup(u);
    else viewHtml = renderHubMarkup(u, initials, banner);
    return viewHtml;
  }
  async function renderProfilView(activateAfterRender, opts) {
    const seq = ++__gfxcRenderSeq;
    const soft = Boolean(opts && opts.soft);
    let sec = document.getElementById("view-profil");
    if (!sec) {
      const targetParent = (document.getElementById("view-beranda") && document.getElementById("view-beranda").parentElement) || document.querySelector("main") || document.body;
      sec = document.createElement("section");
      sec.id = "view-profil";
      sec.className = "hidden";
      sec.hidden = true;
      targetParent.appendChild(sec);
    }

    const paint = function (u, banner, keepShell) {
      const initials = String(u.name || "GZ").split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join("") || "GZ";
      const liveWantActive = activateAfterRender === true || (document.body && document.body.getAttribute("data-active-tab") === "profil");
      if (!keepShell) {
        const viewHtml = __buildProfilMarkup(u, initials, banner);
        sec.innerHTML = viewHtml + '<input type="file" id="gfxc-avatar-input" accept="image/*" hidden /><input type="file" id="gfxc-camera-input" accept="image/*" capture="user" hidden /><input type="file" id="gfxc-banner-media-input" accept="image/*,video/*" hidden />';
        bindProfilEvents(sec, u, banner);
        __gfxcLastBannerSig = __bannerSig(banner);
        if (window.GFXCAppLang && typeof window.GFXCAppLang.applyDictSync === "function") {
          window.GFXCAppLang.applyDictSync(sec);
        }
        if (window.GFXCAppLang && typeof window.GFXCAppLang.refreshUI === "function") {
          window.GFXCAppLang.refreshUI();
        }
      } else {
        const nameEl = sec.querySelector(".gfxc-x8-name");
        if (nameEl && u.name && nameEl.textContent !== u.name) nameEl.textContent = u.name;
        const handleEl = sec.querySelector(".gfxc-x8-handle");
        if (handleEl && u.username && handleEl.textContent !== u.username) handleEl.textContent = u.username;
        const nextSig = __bannerSig(banner);
        if (banner && nextSig !== __gfxcLastBannerSig) {
          const bWrap = sec.querySelector(".gfxc-x8-banner");
          if (bWrap) {
            const hasMediaUrl = Boolean(banner.objectUrl || banner.blobUrl || banner.url || banner.src || banner.dataUrl);
            const hasDomMedia = Boolean(bWrap.querySelector("video, img"));
            if (hasMediaUrl || !hasDomMedia) {
              bWrap.dataset.scale = String(banner.scale || 1);
              bWrap.dataset.panX = String(banner.panX || 0);
              bWrap.dataset.panY = String(banner.panY || 0);
              bWrap.innerHTML = renderBannerMediaInner(banner);
              __gfxcLastBannerSig = nextSig;
              requestAnimationFrame(function () { hydrateBannerMediaElements(sec); });
            }
          }
        }
        if (window.GFXCAppLang && typeof window.GFXCAppLang.applyDictSync === "function") {
          window.GFXCAppLang.applyDictSync(sec);
        }
        if (window.GFXCAppLang && typeof window.GFXCAppLang.refreshUI === "function") {
          window.GFXCAppLang.refreshUI();
        }
      }
      setProfilActive(liveWantActive);
      requestAnimationFrame(function () {
        const bannerEl = sec.querySelector(".gfxc-x8-banner");
        if (bannerEl && bannerEl.clientWidth > 0 && bannerEl.clientHeight > 0) {
          bannerAspectRatio = Number((bannerEl.clientWidth / bannerEl.clientHeight).toFixed(3));
        }
        if (!keepShell) hydrateBannerMediaElements(sec);
        if (currentSubPage === "banner-crop") setupInteractiveCropper(sec);
        sec.querySelectorAll("video").forEach(function (v) {
          if (v.paused && v.readyState >= 2) v.play().catch(function () {});
        });
      });
    };

    const hasHubShell = currentSubPage === "hub" && Boolean(sec.querySelector(".gfxc-x8-shell"));
    const cachedU = __readSnapUser();
    paint(cachedU, __gfxcCachedBanner, hasHubShell && (soft || currentSubPage === "hub"));

    try {
      const res = await Promise.all([resolveUserData(), ensureActiveBannerLoaded()]);
      if (seq !== __gfxcRenderSeq) return sec;
      const freshU = res[0] || cachedU;
      const freshBanner = res[1];
      const prevKey = JSON.stringify([cachedU.name, cachedU.username, cachedU.subtitle, cachedU.joined, cachedU.accountId, cachedU.avatarUrl, Boolean(cachedU.twoFactor), __gfRealPasskeys(cachedU.passkeys).length]);
      const nextKey = JSON.stringify([freshU.name, freshU.username, freshU.subtitle, freshU.joined, freshU.accountId, freshU.avatarUrl, Boolean(freshU.twoFactor), __gfRealPasskeys(freshU.passkeys).length]);
      __writeSnapUser(freshU);
      const bannerChanged = Boolean(freshBanner) && (__bannerSig(freshBanner) !== __gfxcLastBannerSig);
      if (freshBanner) __gfxcCachedBanner = freshBanner;
      const stillHub = currentSubPage === "hub" && Boolean(sec.querySelector(".gfxc-x8-shell"));
      if (stillHub) {
        if (prevKey !== nextKey) paint(freshU, freshBanner || __gfxcCachedBanner, false);
        else if (bannerChanged) paint(freshU, freshBanner || __gfxcCachedBanner, true);
      } else if (prevKey !== nextKey || bannerChanged) {
        paint(freshU, freshBanner || __gfxcCachedBanner, false);
      }
    } catch (_) {}
    return sec;
  }

  function bindProfilEvents(sec, u, banner) {
    if (Array.isArray(sec._gfxcBoundListeners)) {
      sec._gfxcBoundListeners.forEach(function (entry) {
        try { sec.removeEventListener(entry.type, entry.fn, entry.opts); } catch (_) {}
      });
    }
    sec._gfxcBoundListeners = [];
    function __gfxcBindSec(type, fn, opts) {
      const capture = typeof opts === "boolean" ? opts : Boolean(opts && opts.capture);
      sec.addEventListener(type, fn, opts);
      sec._gfxcBoundListeners.push({ type: type, fn: fn, opts: capture });
    }
    const _hubSecPill = sec.querySelector('[data-action="open-security"] .gfxc-x8-pill-accent');
    if (_hubSecPill && window.GenzDB && typeof window.GenzDB.getMfaState === "function") {
      const _applyHubPill = function (st) {
        const on = Boolean(st && st.enabled);
        _hubSecPill.textContent = on ? "2FA Aktif" : "Atur";
        _hubSecPill.style.background = on ? "rgba(16,185,129,.16)" : "";
        _hubSecPill.style.color = on ? "#34d399" : "";
      };
      if (window.__GF_MFA_SERVER_CACHE__) _applyHubPill(window.__GF_MFA_SERVER_CACHE__);
      window.GenzDB.getMfaState().then(_applyHubPill).catch(function () {});
    }
    if (!sec._gfxcTouchLocked) {
      sec.addEventListener("touchmove", function (e) {
        if (document.getElementById("gfxc-profil-modal")) return;
        if (e.target.closest(".gfxc-wa-scroll-body") || e.target.closest("#gfxc-crop-workspace") || e.target.closest("#gfxc-crop-zoom")) return;
        e.preventDefault();
      }, { passive: false });
      sec._gfxcTouchLocked = true;
    }

    const avatarInput = sec.querySelector("#gfxc-avatar-input");
    const cameraInput = sec.querySelector("#gfxc-camera-input");
    const bannerInput = sec.querySelector("#gfxc-banner-media-input");

    if (avatarInput) avatarInput.addEventListener("change", function () { processAvatarFile(avatarInput.files && avatarInput.files[0], function () { renderProfilView(true); }); });
    if (cameraInput) cameraInput.addEventListener("change", function () { processAvatarFile(cameraInput.files && cameraInput.files[0], function () { renderProfilView(true); }); });
    if (bannerInput) bannerInput.addEventListener("change", function () { handleBannerFileSelected(bannerInput.files && bannerInput.files[0]); });

    sec.querySelectorAll("[data-nav-sec]").forEach(function (el) {
      el.addEventListener("click", function () {
        const target = el.getAttribute("data-nav-sec");
        if (target) navigateSubPage(target, true);
      });
    });

    sec.querySelectorAll('[data-action="open-security"]').forEach(function (el) {
      el.addEventListener("click", function () { navigateSubPage("security", true); });
    });
    sec.querySelectorAll('[data-action="back-security"]').forEach(function (el) {
      el.addEventListener("click", function () { navigateSubPage("security", false); });
    });
    sec.querySelectorAll('[data-action="back-password"]').forEach(function (el) {
      el.addEventListener("click", function () { navigateSubPage("sec-password", false); });
    });
    sec.querySelectorAll('[data-action="back-email"]').forEach(function (el) {
      el.addEventListener("click", function () { navigateSubPage("sec-email", false); });
    });

    const moreBtn = sec.querySelector('[data-action="toggle-sec-more"]');
    const moreMenu = sec.querySelector("#gfxc-sec-more-menu");
    if (moreBtn && moreMenu) {
      moreBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        moreMenu.hidden = !moreMenu.hidden;
      });
      __gfxcBindSec("click", function (e) {
        if (!moreMenu.hidden && !e.target.closest("#gfxc-sec-more-menu") && !e.target.closest('[data-action="toggle-sec-more"]')) {
          moreMenu.hidden = true;
        }
      });
    }

    const delAccBtn = sec.querySelector('[data-action="delete-account-prompt"]');
    if (delAccBtn) {
      delAccBtn.addEventListener("click", function () {
        if (moreMenu) moreMenu.hidden = true;
        const sheet = openSecuritySheet("Hapus permanen akun", '<p class="gfxc-sheet-note">Menghapus akun akan menghapus profil lokal, passkey, dan pengaturan 2FA dari perangkat ini secara permanen.</p><div class="gfxc-profil-form-actions"><button type="button" class="gfxc-btn-ghost" data-close-sheet>Batal</button><button type="button" class="gfxc-btn-danger" id="gfxc-confirm-del-acc">Hapus Akun</button></div>');
        const cBtn = sheet.querySelector("#gfxc-confirm-del-acc");
        if (cBtn) {
          cBtn.addEventListener("click", async function () {
            try { localStorage.removeItem(PROFILE_STORAGE_KEY); localStorage.removeItem("gfxc_profil_v1"); const __rk = __gfProfileStorageKey(); if (__rk) localStorage.removeItem(__rk); } catch (_) {}
            await deleteBannerFromDB();
            closeModal();
            showToast("Data akun lokal telah dihapus");
            setTimeout(function () { window.location.reload(); }, 500);
          });
        }
      });
    }


    
  sec.querySelectorAll("[data-pk-menu]").forEach(btn => {
    btn.onclick = (ev) => {
      ev.stopPropagation();
      const target = sec.querySelector("#pk-pop-" + btn.dataset.pkMenu);
      sec.querySelectorAll(".gfxc-wa-pk-pop").forEach(p => { if (p !== target) p.hidden = true; });
      if (target) target.hidden = !target.hidden;
    };
  });
  __gfxcBindSec("click", (ev) => {
    if (!ev.target.closest(".gfxc-wa-pk-morewrap")) sec.querySelectorAll(".gfxc-wa-pk-pop").forEach(p => p.hidden = true);
  });


    
  const addPkActionBtn = sec.querySelector('[data-action="add-passkey"]');
  if (addPkActionBtn) {
    addPkActionBtn.onclick = async () => {
      if (addPkActionBtn.disabled) return;
      addPkActionBtn.disabled = true;
      try {
        if (window.GenZPasskey && typeof window.GenZPasskey.register === "function") {
          await window.GenZPasskey.register();
        } else {
          await registerRealWebAuthnPasskey(await resolveUserData());
        }
        showToast("Passkey biometrik terdaftar!");
        renderProfilView(true);
      } catch (err) {
        showToast(fmtPkErr(err));
      } finally {
        addPkActionBtn.disabled = false;
      }
    };
  }
  sec.querySelectorAll("[data-test-passkey]").forEach((b) => {
    b.onclick = async () => {
      if (b.disabled) return;
      b.disabled = true;
      try {
        const r = (window.GenZPasskey && typeof window.GenZPasskey.authenticate === "function")
          ? await window.GenZPasskey.authenticate(b.dataset.testPasskey)
          : await verifyRealWebAuthnPasskey(await resolveUserData(), b.dataset.testPasskey);
        showToast(r && r.userVerified ? "Biometrik terverifikasi!" : "Perangkat terverifikasi!");
        renderProfilView(true);
      } catch (err) {
        showToast(fmtPkErr(err));
      } finally {
        b.disabled = false;
      }
    };
  });
  sec.querySelectorAll("[data-del-passkey]").forEach((b) => {
    b.onclick = async () => {
      if (b.disabled) return;
      const pkId = b.dataset.delPasskey || b.getAttribute("data-del-passkey");
      b.disabled = true;
      try {
        if (window.GenZPasskey && typeof window.GenZPasskey.remove === "function") {
          await window.GenZPasskey.remove(pkId);
        } else {
          await removeRealWebAuthnPasskey(await resolveUserData(), pkId);
        }
        showToast("Passkey dihapus");
        renderProfilView(true);
      } catch (err) {
        showToast(fmtPkErr(err));
      } finally {
        b.disabled = false;
      }
    };
  });

  const EYE_OFF_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';
    const EYE_ON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
    sec.querySelectorAll("[data-toggle-pw]").forEach(function (eyeBtn) {
      const targetId = eyeBtn.getAttribute("data-toggle-pw");
      const inp = sec.querySelector("#" + targetId);
      const syncEye = function () {
        const shown = inp && inp.type === "text";
        eyeBtn.innerHTML = shown ? EYE_ON_SVG : EYE_OFF_SVG;
        eyeBtn.style.color = shown ? "#38bdf8" : "";
        eyeBtn.setAttribute("aria-label", shown ? "Sembunyikan sandi" : "Tampilkan sandi");
      };
      syncEye();
      eyeBtn.addEventListener("click", function () {
        if (!inp) return;
        inp.type = inp.type === "password" ? "text" : "password";
        syncEye();
      });
    });

    const pwForm = sec.querySelector("#gfxc-wa-pw-form");
    if (pwForm) {
      const pwCur = sec.querySelector("#gfxc-pw-current"), pwNew = sec.querySelector("#gfxc-pw-new"), pwConfirm = sec.querySelector("#gfxc-pw-confirm");
      const rLen = sec.querySelector("#gfxc-rule-len"), rMix = sec.querySelector("#gfxc-rule-mix"), rMatch = sec.querySelector("#gfxc-rule-match"), submitBtn = sec.querySelector("#gfxc-pw-submit");
      let savingPw = false;
      const setRule = (el, ok) => {
        if (!el) return;
        el.classList.toggle("is-met", ok);
        const ic = el.querySelector("span");
        if (ic) ic.innerHTML = ok ? "&#10003;" : "&bull;";
      };
      const checkPw = () => {
        const v1 = pwNew.value || "", v2 = pwConfirm.value || "";
        const okLen = v1.length >= 8, okMix = /[a-zA-Z]/.test(v1) && /[0-9]/.test(v1), okMatch = v1.length > 0 && v1 === v2;
        setRule(rLen, okLen); setRule(rMix, okMix); setRule(rMatch, okMatch);
      };
      checkPw();
      if (pwCur) pwCur.addEventListener("input", checkPw);
      pwNew.addEventListener("input", checkPw); pwConfirm.addEventListener("input", checkPw);
      const forgotBtn = sec.querySelector("#gfxc-forgot-pw-btn");
      if (forgotBtn) forgotBtn.onclick = async () => {
        try {
          const sb = (window.GenzDB && window.GenzDB.sb) || window.supabaseClient;
          if (sb && sb.auth && typeof sb.auth.resetPasswordForEmail === "function") {
            const { error } = await sb.auth.resetPasswordForEmail(u.email, { redirectTo: location.origin });
            if (error) { showToast("Gagal kirim reset: " + error.message); return; }
          }
          showToast("Tautan reset sandi dikirim ke " + u.email);
        } catch (_) { showToast("Gagal menghubungi server pemulihan."); }
      };
      const handleSavePassword = async (e) => {
        if (e) e.preventDefault();
        if (savingPw) return;
        const v1 = pwNew.value || "", v2 = pwConfirm.value || "";
        if (v1.length < 8) { showToast("Kata sandi minimal 8 karakter"); pwNew.focus(); return; }
        if (!(/[a-zA-Z]/.test(v1) && /[0-9]/.test(v1))) { showToast("Gunakan kombinasi minimal 1 huruf dan 1 angka"); pwNew.focus(); return; }
        if (v1 !== v2) { showToast("Konfirmasi kata sandi tidak cocok"); pwConfirm.focus(); return; }
        savingPw = true;
        if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Menyimpan..."; }
        try {
          const m = getStoredPasswordMeta();
          if (m.hasPassword && m.hash && pwCur) {
            if (!(await verifyStoredPassword(pwCur.value))) {
              showToast("Kata sandi saat ini salah");
              pwCur.focus();
              return;
            }
          }
          const salt = "gfxc_" + Date.now();
          const hash = await hashPasswordSha256(v1, salt);
          const _pwUpdatedAt = formatTanggalIndo(new Date()) ;
      const sb = (window.GenzDB && window.GenzDB.sb) || window.supabaseClient;
      if (sb && sb.auth && typeof sb.auth.updateUser === "function") {
        const _pwRes = await sb.auth.updateUser({ password: v1, data: { gfxc_has_password: true, gfxc_password_updated_at: _pwUpdatedAt } });
        if (_pwRes && _pwRes.error) {
          const _em = String(_pwRes.error.message || "");
          showToast(/different/i.test(_em) ? "Kata sandi baru harus berbeda dari yang lama." : ("Gagal menyimpan sandi: " + (_em || "ditolak server")));
          return;
        }
        window.__GF_USER_META_CACHE__ = Object.assign({}, window.__GF_USER_META_CACHE__ || {}, { gfxc_has_password: true, gfxc_password_updated_at: _pwUpdatedAt });
      }
      saveLocalProfile({ passwordHash: hash, passwordSalt: salt, passwordUpdatedAt: _pwUpdatedAt });
      showToast("Kata sandi berhasil disimpan");
          navigateSubPage("sec-password", false);
        } catch (err) {
          showToast("Gagal menyimpan sandi: " + ((err && err.message) || "coba lagi"));
        } finally {
          savingPw = false;
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Simpan"; }
        }
      };
      pwForm.addEventListener("submit", handleSavePassword);
      if (submitBtn) submitBtn.addEventListener("click", handleSavePassword);
    }

    const emailForm = sec.querySelector("#gfxc-wa-email-form");
    if (emailForm) {
      const emailInp = sec.querySelector("#gfxc-email-input");
      sec.querySelectorAll("[data-domain]").forEach(chip => {
        chip.onclick = () => { emailInp.value = (String(emailInp.value || "").split("@")[0] || "developer") + (chip.dataset.domain || ""); emailInp.focus(); };
      });
      emailForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const nextEmail = String(emailInp.value || "").trim();
        if (!nextEmail || !nextEmail.includes("@")) return;
        const okPw = await promptPasswordVerifySheet("Verifikasi Kata Sandi", "Masukkan kata sandi Anda sebelum mengubah alamat email."); if (!okPw) return; const ok = await requestOtpVerification(u, "Pilih metode pengiriman kode OTP untuk konfirmasi perubahan email.");
        if (!ok) return;
        const sb = (window.GenzDB && window.GenzDB.sb) || window.supabaseClient;
      if (sb && sb.auth && typeof sb.auth.updateUser === "function") {
        const _emRes = await sb.auth.updateUser({ email: nextEmail });
        if (_emRes && _emRes.error) { showToast("Gagal mengubah email: " + (_emRes.error.message || "coba lagi")); return; }
      }
      saveLocalProfile({ email: nextEmail });
      showToast("Konfirmasi ubah email dikirim ke " + nextEmail);
        navigateSubPage("sec-email", false);
      });
    }

    sec.querySelectorAll("[data-toggle-setting]").forEach(function (chk) {
      chk.addEventListener("change", function () {
        const key = chk.getAttribute("data-toggle-setting");
        const patch = {};
        patch[key] = chk.checked;
        saveLocalProfile(patch);
        if (key === "twoFactor") showToast(chk.checked ? "Verifikasi dua langkah (2FA) aktif" : "Verifikasi dua langkah (2FA) dinonaktifkan");
        else if (key === "securityAlerts") showToast(chk.checked ? "Notifikasi keamanan diaktifkan" : "Notifikasi keamanan dimatikan");
        else showToast("Pengaturan laporan otomatis diperbarui");
      });
    });

    sec.querySelectorAll("[data-download-report]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        downloadAccountReport(u, btn.getAttribute("data-download-report"));
      });
    });

    
    const copyTotpBtn = sec.querySelector("#gfxc-copy-totp-key");
    if (copyTotpBtn) copyTotpBtn.onclick = async () => {
      try { await navigator.clipboard.writeText(copyTotpBtn.dataset.key || ""); showToast("Kunci penyiapan disalin!"); }
      catch (_) { showToast("Kunci: " + (copyTotpBtn.dataset.key || "")); }
    };
    const actTotpForm = sec.querySelector("#gfxc-totp-activate-form");
    if (actTotpForm) actTotpForm.onsubmit = (ev) => { ev.preventDefault(); showToast("Gunakan menu Google Authenticator untuk aktivasi server."); };
    const disTotpBtn = sec.querySelector("#gfxc-totp-disable-btn");
    if (disTotpBtn) disTotpBtn.onclick = async () => {
      const ok = await promptTotpVerifySheet("Nonaktifkan Google Authenticator", "Masukkan kode 6 digit untuk menonaktifkan 2FA di server Supabase.");
      if (!ok) return;
      try {
        await window.GenzDB.mfaUnenrollTotp();
        showToast("Google Authenticator dinonaktifkan di server");
        navigateSubPage("sec-2fa", false);
      } catch (err) { showToast((err && err.message) || "Gagal menonaktifkan 2FA di server"); }
    };
    const tfaToggle = sec.querySelector('#gfxc-2fa-toggle, [data-action="toggle-2fa"], .gfxc-wa-toggle-row input[type="checkbox"]');
    if (tfaToggle) {
      tfaToggle.addEventListener("click", async function (ev) {
        const isCheckbox = tfaToggle.tagName === "INPUT";
        const currentlyOn = isCheckbox ? !tfaToggle.checked : Boolean(u.twoFactorEnabled);
        if (!currentlyOn) return;
        ev.preventDefault();
        ev.stopImmediatePropagation();
        if (isCheckbox) tfaToggle.checked = true;
        if (getStoredPasswordMeta().hasPassword) {
          const okPw = await promptPasswordVerifySheet("Langkah 1/3: Kata Sandi", "Masukkan kata sandi Anda untuk mematikan verifikasi 2 langkah.");
          if (!okPw) return;
        }
        if (window.GenZPasskey && window.GenZPasskey.hasPasskey()) {
          showToast("Langkah 2/3: Konfirmasi Passkey biometrik...");
          try { await window.GenZPasskey.authenticate(); }
          catch (_) { showToast("Verifikasi Passkey dibatalkan."); return; }
        }
        const okTotp = await promptTotpVerifySheet("Langkah 3/3: Google Authenticator", "Masukkan 6-digit kode unik dari aplikasi Google Authenticator.");
        if (!okTotp) return;
        const __mfaT = window.GenzDB && window.GenzDB.getMfaState ? await window.GenzDB.getMfaState() : null;
        if (__mfaT && __mfaT.enabled && __mfaT.factorId) {
          try { await window.GenzDB.mfaUnenrollTotp(__mfaT.factorId); }
          catch (e) { showToast((e && e.message) || "Gagal menonaktifkan 2FA di server"); return; }
        }
        saveLocalProfile({ twoFactorEnabled: false });
        showToast("Verifikasi dua langkah (2FA) dinonaktifkan");
        renderProfilView(true);
      }, true);
    }

        
    
    // gfxc-gauth-full-v3
    const generateBase32Secret = (len) => {
      const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
      const rnd = crypto.getRandomValues(new Uint8Array(len || 16));
      let out = "";
      for (let i = 0; i < rnd.length; i++) out += alpha[rnd[i] % 32];
      return out;
    };
    const base32Decode = (str) => {
      const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
      const clean = String(str || "").toUpperCase().replace(/[^A-Z2-7]/g, "");
      let bits = 0, val = 0, out = [];
      for (let i = 0; i < clean.length; i++) {
        const idx = alpha.indexOf(clean[i]);
        if (idx === -1) continue;
        val = (val << 5) | idx; bits += 5;
        if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
      }
      return new Uint8Array(out);
    };
    const verifyTotpCode = async (secret, codeInput) => {
      const clean = String(codeInput || "").replace(/[^0-9]/g, "");
      if (clean.length !== 6 || !secret) return false;
      const keyBytes = base32Decode(secret);
      const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
      const step = Math.floor(Date.now() / 30000);
      for (let d = -1; d <= 1; d++) {
        const msg = new Uint8Array(8);
        let c = step + d;
        for (let i = 7; i >= 0; i--) { msg[i] = c & 255; c = Math.floor(c / 256); }
        const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
        const off = sig[sig.length - 1] & 15;
        const bin = ((sig[off] & 127) << 24) | ((sig[off + 1] & 255) << 16) | ((sig[off + 2] & 255) << 8) | (sig[off + 3] & 255);
        if (String(bin % 1000000).padStart(6, "0") === clean) return true;
      }
      return false;
    };
    const renderQrSvg = (text) => {
      let bytes = new TextEncoder().encode(String(text || ""));
      if (bytes.length > 106) {
        const fallback = String(text || "").replace(/GenZForex:[^?]+/, "GenZForex:User");
        bytes = new TextEncoder().encode(fallback);
      }
      const size = 37, mod = Array.from({ length: size }, () => Array(size).fill(null));
      const setFinder = (r0, c0) => {
        for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
          const rr = r0 + r, cc = c0 + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          mod[rr][cc] = (r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4))) ? 1 : 0;
        }
      };
      setFinder(0, 0); setFinder(0, size - 7); setFinder(size - 7, 0);
      for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++)
        mod[30 + r][30 + c] = (Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0)) ? 1 : 0;
      for (let i = 8; i < size - 8; i++) { mod[6][i] = i % 2 === 0 ? 1 : 0; mod[i][6] = i % 2 === 0 ? 1 : 0; }
      mod[29][8] = 1;
      const fmt = 0x77C4;
      for (let i = 0; i < 15; i++) {
        const bit = (fmt >>> i) & 1;
        mod[i < 6 ? i : i < 8 ? i + 1 : size - 15 + i][8] = bit;
        mod[8][i < 8 ? size - 1 - i : i < 9 ? 15 - i : 14 - i] = bit;
      }
      const bits = [0, 1, 0, 0];
      for (let i = 7; i >= 0; i--) bits.push((bytes.length >>> i) & 1);
      bytes.forEach(b => { for (let i = 7; i >= 0; i--) bits.push((b >>> i) & 1); });
      for (let i = 0; i < 4 && bits.length < 864; i++) bits.push(0);
      while (bits.length % 8) bits.push(0);
      const data = [];
      for (let i = 0; i < bits.length; i += 8) { let v = 0; for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j]; data.push(v); }
      for (let p = 0; data.length < 108; p++) data.push(p % 2 === 0 ? 0xEC : 0x11);
      const exp = new Uint8Array(512), log = new Uint8Array(256);
      for (let i = 0, x = 1; i < 255; i++) { exp[i] = x; log[x] = i; x = (x << 1) ^ (x & 128 ? 0x11D : 0); }
      for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
      const mul = (a, b) => (a && b) ? exp[log[a] + log[b]] : 0;
      let gen = [1];
      for (let i = 0; i < 26; i++) {
        const next = Array(gen.length + 1).fill(0);
        for (let j = 0; j < gen.length; j++) { next[j] ^= gen[j]; next[j + 1] ^= mul(gen[j], exp[i]); }
        gen = next;
      }
      const rem = Array(26).fill(0);
      data.forEach(d => { const f = d ^ rem.shift(); rem.push(0); for (let j = 0; j < 26; j++) rem[j] ^= mul(gen[j + 1], f); });
      const stream = [];
      data.concat(rem).forEach(cw => { for (let i = 7; i >= 0; i--) stream.push((cw >>> i) & 1); });
      let bi = 0, dir = -1;
      for (let col = size - 1; col > 0; col -= 2) {
        if (col === 6) col--;
        for (let step = 0; step < size; step++) {
          const row = dir === -1 ? size - 1 - step : step;
          for (let dc = 0; dc < 2; dc++) {
            const c = col - dc;
            if (mod[row][c] === null) {
              const b = bi < stream.length ? stream[bi++] : 0;
              mod[row][c] = b ^ ((row + c) % 2 === 0 ? 1 : 0);
            }
          }
        }
        dir = -dir;
      }
      let rects = "";
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (mod[r][c] === 1) rects += '<rect x="' + c + '" y="' + r + '" width="1" height="1"/>';
      return '<svg viewBox="-4 -4 45 45" width="184" height="184" shape-rendering="crispEdges" style="background:#fff;border-radius:12px;display:block;margin:0 auto"><g fill="#0f172a">' + rects + '</g></svg>';
    };
const purgeLegacyTotpLocal = () => {
  try {
    const key = typeof PROFILE_STORAGE_KEY !== "undefined" ? PROFILE_STORAGE_KEY : "gfxc_profil_v1";
    const raw = localStorage.getItem(key);
    if (!raw) return;
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== "object") return;
    let changed = false;
    for (const k of ["totpSecret", "totpDraftSecret", "totpEnabled"]) {
      if (Object.prototype.hasOwnProperty.call(obj, k)) { delete obj[k]; changed = true; }
    }
    if (changed) localStorage.setItem(key, JSON.stringify(obj));
  } catch (_) {}
};
purgeLegacyTotpLocal();

const getTotpMeta = () => {
  const c = window.__GF_MFA_SERVER_CACHE__;
  return {
    enabled: Boolean(c && c.enabled),
    factorId: (c && c.factorId) || null,
    secret: "",
    activatedAt: (c && c.activatedAt) || ""
  };
};

const promptTotpChallenge = (titleText, descText) => promptTotpVerifySheet(titleText, descText);

let __gfPendingTotpEnroll = null;

const refreshSecAuthPill = (st) => {
  try {
    const liveRow = sec.querySelector('[data-nav-sec="sec-authenticator"]');
    const pill = liveRow && liveRow.querySelector("span:last-child");
    if (!pill) return;
    const on = Boolean(st && st.enabled);
    pill.textContent = on ? "Aktif" : "Nonaktif";
    pill.style.background = on ? "rgba(16,185,129,.16)" : "";
    pill.style.color = on ? "#34d399" : "";
  const hubPill = sec.querySelector('[data-action="open-security"] .gfxc-x8-pill-accent');
        if (hubPill) {
          hubPill.textContent = on ? "2FA Aktif" : "Atur";
          hubPill.style.background = on ? "rgba(16,185,129,.16)" : "";
          hubPill.style.color = on ? "#34d399" : "";
        }
      } catch (_) {}
};

const renderGoogleAuthPage = (st, enrollData, errMsg) => {
  const topbar = '<div class="gfxc-wa-topbar"><button type="button" class="gfxc-wa-icon-btn" id="gfxc-gauth-back" aria-label="Kembali">&#8592;</button><h3>Google Authenticator</h3></div>';
  if (errMsg) {
    return '<div class="gfxc-wa-detail-view gfxc-subview-enter">' + topbar +
      '<div class="gfxc-wa-form-desc" style="color:#fca5a5;margin-top:12px;">' + escapeHtml(errMsg) + '</div></div>';
  }
  if (!st) {
    return '<div class="gfxc-wa-detail-view gfxc-subview-enter">' + topbar +
      '<p class="gfxc-wa-form-desc" style="margin-top:12px;">Memeriksa status 2FA di server Supabase...</p></div>';
  }
  if (st.enabled) {
    let tgl = "-";
    if (st.activatedAt) {
      try { tgl = new Date(st.activatedAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }); } catch (_) {}
    }
    return '<div class="gfxc-wa-detail-view gfxc-subview-enter">' + topbar +
      '<div class="gfxc-wa-pk-status is-ok" style="margin:12px 0 14px;padding:10px 12px;line-height:1.5;">&#10003; Aktif (Server Supabase)<br>Sejak ' + escapeHtml(tgl) + '</div>' +
      '<p class="gfxc-wa-form-desc">Kunci 2FA disimpan aman di server Supabase. Setiap login baru mewajibkan kode 6 digit.</p>' +
      '<form id="gfxc-totp-test-form" style="margin-top:14px;">' +
      '<label class="gfxc-wa-form-desc" style="display:block;margin-bottom:6px;">Uji kode 6 digit saat ini:</label>' +
      '<input type="text" id="gfxc-totp-test-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" required class="gfxc-wa-input" style="letter-spacing:6px;text-align:center;font-weight:700;font-size:18px;margin-bottom:10px;">' +
      '<button type="submit" class="gfxc-wa-btn-primary">Uji Kode 6 Digit</button>' +
      '</form>' +
      '<button type="button" id="gfxc-totp-disable-btn" class="gfxc-wa-btn-ghost" style="margin-top:12px;color:#fca5a5;">Nonaktifkan Google Authenticator</button>' +
      '</div>';
  }
  const secret = (enrollData && enrollData.secret) || "";
  const formattedKey = secret ? secret.replace(/(.{4})/g, "$1 ").trim() : "-";
  return '<div class="gfxc-wa-detail-view gfxc-subview-enter">' + topbar +
    '<h3 style="margin:12px 0 6px;">Pindai QR atau Salin Kunci</h3>' +
    '<p class="gfxc-wa-form-desc" style="margin-bottom:12px;">Buka aplikasi <strong>Google Authenticator</strong>, pindai kode QR di bawah atau masukkan kunci manual, lalu verifikasi 6 digit angka.</p>' +
    '<div id="gfxc-totp-qr-slot" style="display:flex;justify-content:center;margin:12px 0;"></div>' +
    '<div style="font-family:monospace;font-size:14px;font-weight:700;text-align:center;padding:10px;border-radius:10px;background:rgba(148,163,184,0.12);letter-spacing:1px;word-break:break-all;margin-bottom:10px;">' + escapeHtml(formattedKey) + '</div>' +
    '<button type="button" id="gfxc-copy-totp-key" data-key="' + escapeHtml(secret) + '" class="gfxc-wa-btn-ghost" style="margin-bottom:14px;">Salin Kunci Manual</button>' +
    '<form id="gfxc-totp-activate-form">' +
    '<input type="text" id="gfxc-totp-setup-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" required class="gfxc-wa-input" style="letter-spacing:6px;text-align:center;font-weight:700;font-size:18px;margin-bottom:10px;">' +
    '<button type="submit" class="gfxc-wa-btn-primary">Aktifkan 2FA Server</button>' +
    '</form></div>';
};

const bindGoogleAuthHandlers = (st, enrollData) => {
  const backBtn = sec.querySelector("#gfxc-gauth-back");
  if (backBtn) backBtn.onclick = (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    __gfPendingTotpEnroll = null;
    navigateSubPage("sec-security", false);
  };
  const qrSlot = sec.querySelector("#gfxc-totp-qr-slot");
  if (qrSlot && enrollData) {
    if (enrollData.qrCode && /^data:image\/svg\+xml/i.test(enrollData.qrCode)) {
      const img = document.createElement("img");
      img.src = enrollData.qrCode;
      img.alt = "QR Google Authenticator";
      img.width = 184;
      img.height = 184;
      img.style.cssText = "display:block;border-radius:10px;background:#fff;padding:6px;";
      qrSlot.appendChild(img);
    } else if (enrollData.uri && typeof renderQrSvg === "function") {
      qrSlot.innerHTML = renderQrSvg(enrollData.uri);
    }
  }
  const cBtn = sec.querySelector("#gfxc-copy-totp-key");
  if (cBtn) cBtn.onclick = async () => {
    const keyVal = cBtn.dataset.key || "";
    try { await navigator.clipboard.writeText(keyVal); showToast("Kunci disalin"); }
    catch (_) { showToast("Kunci: " + keyVal); }
  };
  const aForm = sec.querySelector("#gfxc-totp-activate-form");
  if (aForm) aForm.onsubmit = async (ev) => {
    ev.preventDefault();
    if (!enrollData || !enrollData.factorId) { showToast("Sesi pendaftaran 2FA tidak ditemukan."); return; }
    const val = String((sec.querySelector("#gfxc-totp-setup-code") || {}).value || "").replace(/\D/g, "");
    const btn = aForm.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      await window.GenzDB.mfaVerifyTotp(enrollData.factorId, val);
      __gfPendingTotpEnroll = null;
      purgeLegacyTotpLocal();
      if (window.GenZSecurityNotif && window.GenZSecurityNotif.notify) {
        window.GenZSecurityNotif.notify("Google Authenticator (2FA) Diaktifkan", "Autentikator 6-digit sekarang aktif di server Supabase.", "gfxc-sec-totp");
      }
      showToast("Google Authenticator (2FA) aktif di server!");
      navigateSubPage("sec-security", false);
    } catch (err) {
      showToast((err && err.message) || "Kode 6-digit tidak cocok. Periksa jam HP Anda.");
    } finally {
      if (btn) btn.disabled = false;
    }
  };
  const tForm = sec.querySelector("#gfxc-totp-test-form");
  if (tForm) tForm.onsubmit = async (ev) => {
    ev.preventDefault();
    const val = String((sec.querySelector("#gfxc-totp-test-code") || {}).value || "").replace(/\D/g, "");
    const btn = tForm.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    try {
      await window.GenzDB.mfaVerifyTotp(st.factorId, val);
      showToast("Kode Google Authenticator valid (terverifikasi server)!");
      tForm.reset();
    } catch (err) {
      showToast((err && err.message) || "Kode salah atau sudah kedaluwarsa.");
    } finally {
      if (btn) btn.disabled = false;
    }
  };
  const dBtn = sec.querySelector("#gfxc-totp-disable-btn");
  if (dBtn) dBtn.onclick = async () => {
    const ok = await promptTotpChallenge("Nonaktifkan Google Authenticator", "Masukkan kode 6 digit untuk menonaktifkan 2FA di server Supabase.");
    if (!ok) return;
    dBtn.disabled = true;
    try {
      await window.GenzDB.mfaUnenrollTotp(st.factorId);
      purgeLegacyTotpLocal();
      if (window.GenZSecurityNotif && window.GenZSecurityNotif.notify) {
        window.GenZSecurityNotif.notify("Google Authenticator (2FA) Dinonaktifkan", "Perlindungan 2FA server telah dimatikan.", "gfxc-sec-totp");
      }
      showToast("Google Authenticator (2FA) dinonaktifkan di server");
      navigateSubPage("sec-security", false);
    } catch (err) {
      showToast((err && err.message) || "Gagal menonaktifkan 2FA di server");
    } finally {
      dBtn.disabled = false;
    }
  };
};

const openGoogleAuthScreen = async () => {
  sec.innerHTML = renderGoogleAuthPage(null, null, "");
  bindGoogleAuthHandlers(null, null);
  if (!window.GenzDB || !window.GenzDB.getMfaState) {
    sec.innerHTML = renderGoogleAuthPage(null, null, "Modul Supabase MFA belum siap.");
    bindGoogleAuthHandlers(null, null);
    return;
  }
  try {
    const st = await window.GenzDB.getMfaState();
    refreshSecAuthPill(st);
    if (st.enabled) {
      __gfPendingTotpEnroll = null;
      sec.innerHTML = renderGoogleAuthPage(st, null, "");
      bindGoogleAuthHandlers(st, null);
    } else {
      const enrollData = __gfPendingTotpEnroll || await window.GenzDB.mfaEnrollTotp();
      __gfPendingTotpEnroll = enrollData;
      sec.innerHTML = renderGoogleAuthPage(st, enrollData, "");
      bindGoogleAuthHandlers(st, enrollData);
    }
  } catch (err) {
    sec.innerHTML = renderGoogleAuthPage(null, null, (err && err.message) || "Gagal menghubungi server MFA Supabase.");
    bindGoogleAuthHandlers(null, null);
  }
};

    try {
      const gRow = sec.querySelector('[data-nav-sec="sec-authenticator"]');
      if (gRow && !gRow.dataset.gfxcGauthBound) {
        gRow.dataset.gfxcGauthBound = "1";
        gRow.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          ev.stopImmediatePropagation();
          openGoogleAuthScreen();
        }, true);
      }
      if (gRow && window.GenzDB && window.GenzDB.getMfaState) {
        window.GenzDB.getMfaState().then((st) => refreshSecAuthPill(st)).catch(() => {});
      }

      if (subPage === "sec-authenticator" || subPage === "sec-2fa") {
        openGoogleAuthScreen();
      }
    } catch (gAuthErr) {
      console.error("[GAuth]", gAuthErr);
    }

    
    // gfxc-sec-notif-ui-v1
    try {
      if (subPage === "sec-notif") {
        const tw = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT);
        let tn;
        while ((tn = tw.nextNode())) {
            if (tn.nodeValue && tn.nodeValue.includes("Verifikasi Dua Langkah (2FA)")) {
                tn.nodeValue = tn.nodeValue.replace(/Verifikasi Dua Langkah \(2FA\)/g, "Google Authenticator (2FA)");
            }
        }
        const cb = sec.querySelector('input[type="checkbox"]');
        const permState = ("Notification" in window) ? Notification.permission : "unsupported";
        const profNow = loadLocalProfile();
        const isTrulyOn = permState === "granted" && profNow.securityAlerts !== false;

        if (cb) {
          cb.checked = isTrulyOn;
          const freshCb = cb.cloneNode(true);
          cb.parentNode.replaceChild(freshCb, cb);
          freshCb.addEventListener("change", async () => {
            if (freshCb.checked) {
              const res = await window.GenZSecurityNotif.requestPermission(true);
              freshCb.checked = res.ok;
              showToast(res.msg);
              renderProfilView(true);
            } else {
              saveLocalProfile({ securityAlerts: false });
              showToast("Notifikasi keamanan di perangkat ini dimatikan");
              renderProfilView(true);
            }
          });
        }

        const scrollBody = sec.querySelector(".gfxc-wa-scroll-body") || sec;
        if (scrollBody && !sec.querySelector("#gfxc-sec-notif-panel")) {
          const badgeText = permState === "granted"
            ? (isTrulyOn ? "Diizinkan & Aktif" : "Diizinkan (Nonaktif)")
            : permState === "denied" ? "Diblokir Browser" : "Belum Diizinkan";
          const badgeColor = permState === "granted" && isTrulyOn ? "#34d399"
            : permState === "denied" ? "#f87171" : "#fbbf24";

          const logs = (window.GenZSecurityNotif && window.GenZSecurityNotif.getLogs()) || [];
          const logsHtml = logs.length
            ? logs.slice(0, 5).map((item) =>
                '<div style="padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);margin-bottom:8px">' +
                  '<div style="display:flex;justify-content:space-between;gap:8px;font-size:12.5px;font-weight:600;color:#f1f5f9">' +
                    '<span>' + escapeHtml(item.title) + '</span>' +
                    '<span style="font-size:11px;color:#94a3b8;white-space:nowrap">' + escapeHtml(item.time) + '</span>' +
                  '</div>' +
                  '<div style="font-size:12px;color:#cbd5e1;margin-top:3px">' + escapeHtml(item.body) + '</div>' +
                '</div>'
              ).join("")
            : '<p style="font-size:12.5px;color:#94a3b8;margin:0">Belum ada riwayat peringatan keamanan di perangkat ini.</p>';

          const panel = document.createElement("div");
          panel.id = "gfxc-sec-notif-panel";
          panel.style.cssText = "margin-top:14px;padding:14px;border-radius:14px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.09)";
          panel.innerHTML =
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px">' +
              '<span style="font-size:13px;color:#cbd5e1;font-weight:600">Izin Notifikasi HP</span>' +
              '<span style="font-size:12px;font-weight:700;color:' + badgeColor + '">' + badgeText + '</span>' +
            '</div>' +
            (permState === "denied"
              ? '<p style="font-size:12px;color:#fca5a5;margin:0 0 10px">Izin notifikasi diblokir. Ketuk ikon pengaturan/gembok di sebelah kiri alamat <strong>zainstore.my.id</strong> → <strong>Izin</strong> → aktifkan <strong>Notifikasi</strong>.</p>'
              : '') +
            '<button type="button" id="gfxc-test-sec-notif" class="gfxc-wa-pill-submit" style="width:100%;margin-bottom:14px">' +
              (permState === "granted" ? "Kirim Notifikasi Uji Coba ke HP" : "Izinkan & Tes Notifikasi HP") +
            '</button>' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
              '<span style="font-size:12.5px;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:.5px">Riwayat Peringatan</span>' +
              (logs.length ? '<button type="button" id="gfxc-clear-sec-logs" class="gfxc-wa-forgot-link" style="font-size:12px">Bersihkan</button>' : '') +
            '</div>' +
            logsHtml;

          scrollBody.appendChild(panel);

          const testBtn = panel.querySelector("#gfxc-test-sec-notif");
          if (testBtn) testBtn.onclick = async () => {
            const res = await window.GenZSecurityNotif.requestPermission(false);
            if (!res.ok) {
              showToast(res.msg);
              renderProfilView(true);
              return;
            }
            const sent = await window.GenZSecurityNotif.notify(
              "Uji Coba Notifikasi Keamanan",
              "Berhasil! Notifikasi keamanan GenZ Forex muncul di bilah notifikasi HP Anda.",
              "gfxc-sec-test-" + Date.now()
            );
            showToast(sent ? "Notifikasi terkirim ke bilah status HP!" : "Izin aktif, periksa panel notifikasi HP.");
            renderProfilView(true);
          };

          const clrBtn = panel.querySelector("#gfxc-clear-sec-logs");
          if (clrBtn) clrBtn.onclick = () => {
            window.GenZSecurityNotif.clearLogs();
            showToast("Riwayat peringatan dibersihkan");
            renderProfilView(true);
          };
        }
      }
    } catch (notifUiErr) {
      console.error("[SecNotifUI]", notifUiErr);
    }

    const trustedBtn = sec.querySelector('[data-action="open-trusted-devices"]');
    if (trustedBtn) {
      trustedBtn.addEventListener("click", function () {
        const rows = u.trustedDevices.map(function (d) {
          return '<div class="gfxc-device-item"><div><strong>' + escapeHtml(d.name) + '</strong><p class="gfxc-sheet-note">' + escapeHtml(d.location) + ' &bull; Terverifikasi 2FA</p></div><span class="gfxc-x8-pill-accent">Aktif</span></div>';
        }).join("");
        openSecuritySheet("Perangkat tepercaya", rows + '<div class="gfxc-profil-form-actions"><button type="button" class="gfxc-btn-primary" data-close-sheet>Selesai</button></div>');
      });
    }

    sec.querySelectorAll('[data-action="open-banner-preview"]').forEach(function (el) {
      el.addEventListener("click", function (e) { e.stopPropagation(); navigateSubPage("banner-preview", true); });
    });
    sec.querySelectorAll('[data-action="open-tt-sheet"]').forEach(function (el) {
      el.addEventListener("click", function () {
        openTikTokBannerSheet(Boolean(banner && banner.url), function () { if (bannerInput) bannerInput.click(); }, async function () {
          if (activeBannerState && activeBannerState.url) { try { URL.revokeObjectURL(activeBannerState.url); } catch (_) {} }
          activeBannerState = null; await deleteBannerFromDB(); saveLocalProfile({ coverUrl: "" });
          showToast("Latar belakang dihapus"); navigateSubPage("hub", false);
        });
      });
    });
    sec.querySelectorAll('[data-action="download-banner"]').forEach(function (el) {
      el.addEventListener("click", function () { downloadActiveBanner(); });
    });
    sec.querySelectorAll('[data-action="cancel-crop"]').forEach(function (el) {
      el.addEventListener("click", function () {
        if (pendingCropState && pendingCropState.url) { try { URL.revokeObjectURL(pendingCropState.url); } catch (_) {} }
        pendingCropState = null; navigateSubPage("banner-preview", false);
      });
    });
    sec.querySelectorAll('[data-action="save-crop"]').forEach(function (el) {
      el.addEventListener("click", function () { commitPendingBannerCrop(sec); });
    });
    sec.querySelectorAll('[data-action="open-detail"]').forEach(function (el) {
      el.addEventListener("click", function () { navigateSubPage("detail", true); });
    });
    sec.querySelectorAll('[data-action="back-hub"]').forEach(function (el) {
      el.addEventListener("click", function () { navigateSubPage("hub", false); });
    });
    sec.querySelectorAll('[data-action="open-photo-viewer"]').forEach(function (el) {
      el.addEventListener("click", function () { navigateSubPage("photo", true); });
    });
    sec.querySelectorAll('[data-action="back-detail"]').forEach(function (el) {
      el.addEventListener("click", function () { navigateSubPage("detail", false); });
    });
    sec.querySelectorAll('[data-action="photo-source-sheet"]').forEach(function (el) {
      el.addEventListener("click", function () {
        openPhotoSourceSheet(u, function (useCamera) {
          if (useCamera && cameraInput) cameraInput.click(); else if (avatarInput) avatarInput.click();
        }, function () {
          saveLocalProfile({ avatarUrl: "" }); showToast("Foto profil dihapus"); renderProfilView(true);
        });
      });
    });
    sec.querySelectorAll('[data-action="share-profile"]').forEach(function (el) {
      el.addEventListener("click", async function () {
        const shareText = u.name + " (" + u.username + ") • GenZ Forex Analisis & News";
        try { if (navigator.share) { await navigator.share({ title: u.name, text: shareText }); return; } } catch (_) {}
        try { await navigator.clipboard.writeText(shareText); showToast("Info profil disalin"); } catch (_) { showToast(shareText); }
      });
    });

    sec.querySelectorAll("[data-edit-field]").forEach(function (row) {
      row.addEventListener("click", function () {
        const field = row.getAttribute("data-edit-field");
        if (field === "name") {
          openSingleFieldSheet({ title: "Masukkan nama Anda", label: "Nama tampilan", value: u.name, maxLength: 48, onSave: function (val) { if (!val) return; saveLocalProfile({ name: val }); showToast("Nama diperbarui"); renderProfilView(true); } });
        } else if (field === "username") {
          openSingleFieldSheet({ title: "Nama pengguna", label: "Username", value: u.username, maxLength: 32, onSave: function (val) { const clean = val.replace(/\s+/g, ""); if (!clean) return; saveLocalProfile({ username: clean.startsWith("@") ? clean : "@" + clean }); showToast("Username diperbarui"); renderProfilView(true); } });
        } else if (field === "subtitle") {
          openSingleFieldSheet({ title: "Bio", label: "Bio", value: u.subtitle, maxLength: 54, onSave: function (val) { if (!val) return; saveLocalProfile({ subtitle: val }); showToast("Bio diperbarui"); renderProfilView(true); } });
        } else if (field === "phone") {
          openSingleFieldSheet({ title: "Nomor telepon", label: "Nomor aktif untuk pemulihan & 2FA", value: u.phone, inputType: "tel", maxLength: 24, onSave: async function (val) { if (!val) return; if (!(await requestOtpVerification(u, "Pilih metode OTP untuk mengonfirmasi penggantian nomor telepon."))) return; saveLocalProfile({ phone: val }); showToast("Nomor telepon diperbarui"); renderProfilView(true); } });
        } else if (field === "twoFactorPin") {
          openSingleFieldSheet({ title: "PIN Verifikasi 2FA", label: "Masukkan 6 digit PIN keamanan", value: u.twoFactorPin, inputType: "password", maxLength: 6, onSave: function (val) { if (val.length < 4) { showToast("PIN minimal 4 digit"); return; } saveLocalProfile({ twoFactorPin: val, twoFactor: true }); showToast("PIN 2FA diperbarui"); renderProfilView(true); } });
        }
      });
    });

    sec.querySelectorAll("[data-menu]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const key = btn.getAttribute("data-menu");
        if (key === "devices") {
          const rows = u.trustedDevices.map(function (d) {
            return '<div class="gfxc-device-item"><div><strong>' + escapeHtml(d.name) + '</strong><p class="gfxc-sheet-note">' + escapeHtml(d.location) + ' &bull; Sesi aktif</p></div><span class="gfxc-x8-pill-accent">Aktif</span></div>';
          }).join("");
          openSecuritySheet("Perangkat Tertaut", rows + '<div class="gfxc-profil-form-actions"><button type="button" class="gfxc-btn-primary" data-close-sheet>Selesai</button></div>');
        } else if (key === "privacy") {
          const next = !u.privateAccount;
          saveLocalProfile({ privateAccount: next });
          showToast(next ? "Privasi akun diatur ke Privat" : "Privasi akun diatur ke Standar");
          renderProfilView(true);
        } else if (key === "notifications") {
          const next = !u.notifications;
          saveLocalProfile({ notifications: next });
          showToast(next ? "Notifikasi diaktifkan" : "Notifikasi disenapkan");
          renderProfilView(true);
        }
      });
    });

    sec.querySelectorAll('[data-action="logout"]').forEach(function (logoutBtn) {
      logoutBtn.addEventListener("click", async function () {
        try {
          const sb = (window.GenzDB && window.GenzDB.sb) || window.supabaseClient;
          if (sb && sb.auth && typeof sb.auth.signOut === "function") await sb.auth.signOut();
        } catch (_) {}
        showToast("Berhasil keluar dari akun");
        setTimeout(function () { window.location.reload(); }, 450);
      });
    });
  }

  function installNavigationBridge() {
    if (window.__gfxcProfilBridgeInstalled) return;
    window.__gfxcProfilBridgeInstalled = true;
    const __v50DetectTab = function (target) {
      if (!target || !target.closest) return "";
      if (target.closest("#gfxc-lang-modal, #gfxc-lang-status, #gfxc-profil-modal")) return "";
      const btn = target.closest("#liquidDock button, #liquidDock [role='tab'], #liquidDock [data-tab]");
      if (!btn) return "";
      return (btn.getAttribute("data-tab") || btn.getAttribute("data-view") || btn.getAttribute("data-target") || btn.id || "")
        .toLowerCase().trim().replace(/^nav-|^view-/, "");
    };
    document.addEventListener("click", function (e) {
      const label = __v50DetectTab(e.target);
      if (!label) return;
      if (label === "profil") {
        const keepHub = currentSubPage === "hub";
        currentSubPage = "hub";
        renderProfilView(true, { soft: keepHub });
      } else {
        setProfilActive(false);
      }
    }, true);

    window.addEventListener("popstate", function () {
      if (window.__GFXC_LANG_POP_GUARD__ && Date.now() < window.__GFXC_LANG_POP_GUARD__) return;
      if (document.querySelector("#gfxc-lang-modal.is-open")) return;
      if (!isProfilTabActive) return;
      if (currentSubPage === "sec-password-edit") { currentSubPage = "sec-password"; renderProfilView(true); }
      else if (currentSubPage === "sec-email-edit") { currentSubPage = "sec-email"; renderProfilView(true); }
      else if (currentSubPage.startsWith("sec-")) { currentSubPage = "security"; renderProfilView(true); }
      else if (currentSubPage === "security") { currentSubPage = "hub"; renderProfilView(true, { soft: false }); }
      else if (currentSubPage === "banner-crop") { currentSubPage = "banner-preview"; renderProfilView(true); }
      else if (currentSubPage === "banner-preview") { currentSubPage = "hub"; renderProfilView(true, { soft: false }); }
      else if (currentSubPage === "photo") { currentSubPage = "detail"; renderProfilView(true); }
      else if (currentSubPage === "detail") { currentSubPage = "hub"; renderProfilView(true, { soft: false }); }
    });

    window.addEventListener("resize", function () {
      if (!isProfilTabActive) return;
      const sec = document.getElementById("view-profil");
      if (sec) hydrateBannerMediaElements(sec);
    });

    const dock = document.getElementById("liquidDock");
    if (dock && !dock._gfxcDockObs) {
      const obs = new MutationObserver(function () { syncWithDockState(); });
      obs.observe(dock, { subtree: true, attributes: true, attributeFilter: ["class", "aria-selected", "aria-current"] });
      dock._gfxcDockObs = obs;
    }
  }

  function bootProfil() {
    const startActive = window.location.hash.toLowerCase().includes("profil") || (document.body && document.body.getAttribute("data-active-tab") === "profil") || Boolean(document.querySelector("#liquidDock [data-tab='profil'].active, #liquidDock [data-tab='profil'].is-active"));
    installNavigationBridge();
    renderProfilView(startActive, { soft: true }).then(function () {
      syncWithDockState();
    });
    if (window.GenZHub && typeof window.GenZHub.register === "function") {
      window.GenZHub.register("profil", {
        ensureView: function () { return renderProfilView(true, { soft: true }); },
        refresh: function () {
          const active = (document.body && document.body.getAttribute("data-active-tab") === "profil") || isProfilTabActive;
          return renderProfilView(active, { soft: true });
        },
        show: function () { currentSubPage = "hub"; return renderProfilView(true, { soft: true }); },
        hide: function () { setProfilActive(false); }
      });
    }
  }

  window.GenZPasskey = {
    isSupported: isWebAuthnSupported,
    hasPasskey: () => __gfRealPasskeys(loadLocalProfile().passkeys).length > 0,
    register: async () => registerRealWebAuthnPasskey(await resolveUserData()),
    authenticate: async (id) => verifyRealWebAuthnPasskey(await resolveUserData(), id),
    remove: async (id) => removeRealWebAuthnPasskey(await resolveUserData(), id)
  };
  window.GenZPassword = { hasPassword: () => getStoredPasswordMeta().hasPassword, verify: verifyStoredPassword, promptVerify: promptPasswordVerifySheet };
  window.GenZProfil = {
    ready: true,
    version: "x9-wa-account-security-2fa",
    ensureView: function () { return renderProfilView(true, { soft: true }); },
    refresh: function () { const a = (document.body && document.body.getAttribute("data-active-tab") === "profil") || isProfilTabActive; return renderProfilView(a, { soft: true }); },
    show: function () { currentSubPage = "hub"; return renderProfilView(true, { soft: true }); },
    hide: function () { setProfilActive(false); }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootProfil, { once: true });
  } else {
    bootProfil();
  }
})();


// gfxc-sec-notif-real-v1
(function () {
  if (window.GenZSecurityNotif) return;

  const LOG_KEY = "gfxc_sec_alerts_log_v1";
  const DEV_KEY = "gfxc_known_device_v1";
  const ASK_KEY = "gfxc_notif_prompted_v1";

  function readProfileSafe() {
    try {
      const __k = typeof __gfProfileStorageKey === "function" ? __gfProfileStorageKey() : (typeof window.__gfProfileStorageKey === "function" ? window.__gfProfileStorageKey() : "");
      return __k ? (JSON.parse(localStorage.getItem(__k) || "{}") || {}) : {};
    } catch (_) { return {}; }
  }

  function writeProfileSafe(patch) {
    try {
      const __k = typeof __gfProfileStorageKey === "function" ? __gfProfileStorageKey() : (typeof window.__gfProfileStorageKey === "function" ? window.__gfProfileStorageKey() : "");
      if (!__k) return;
      const cur = readProfileSafe();
      localStorage.setItem(__k, JSON.stringify(Object.assign({}, cur, patch)));
    } catch (_) {}
  }

  function getDeviceLabel() {
    const ua = navigator.userAgent || "";
    const browser = /EdgA|Edg/i.test(ua) ? "Edge"
      : /OPR|Opera/i.test(ua) ? "Opera"
      : /Chrome/i.test(ua) ? "Chrome"
      : /Firefox/i.test(ua) ? "Firefox"
      : /Safari/i.test(ua) ? "Safari" : "Browser";
    const os = /Android/i.test(ua) ? "Android"
      : /iPhone|iPad|iPod/i.test(ua) ? "iOS"
      : /Windows/i.test(ua) ? "Windows"
      : /Mac/i.test(ua) ? "macOS" : "Perangkat";
    return browser + " di " + os;
  }

  function appendAlertLog(title, body) {
    try {
      const list = JSON.parse(localStorage.getItem(LOG_KEY) || "[]");
      const waktu = new Date().toLocaleString("id-ID", {
        day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
      });
      list.unshift({ title: title, body: body, time: waktu, device: getDeviceLabel() });
      localStorage.setItem(LOG_KEY, JSON.stringify(list.slice(0, 15)));
    } catch (_) {}
  }

  function getAlertLogs() {
    try { return JSON.parse(localStorage.getItem(LOG_KEY) || "[]") || []; }
    catch (_) { return []; }
  }

  function clearAlertLogs() {
    try { localStorage.removeItem(LOG_KEY); } catch (_) {}
  }

  async function ensureSwRegistration() {
    if (!("serviceWorker" in navigator)) return null;
    try {
      const existing = await navigator.serviceWorker.getRegistration();
      if (existing) return existing;
      return await navigator.serviceWorker.register("./sw-notif.js");
    } catch (_) {
      return null;
    }
  }

  async function dispatchSystemNotification(title, body, tag) {
    appendAlertLog(title, body);
    const prof = readProfileSafe();
    if (prof.securityAlerts === false) return false;
    if (!("Notification" in window) || Notification.permission !== "granted") return false;

    const options = {
      body: body,
      tag: tag || ("gfxc-sec-" + Date.now()),
      renotify: true,
      vibrate: [200, 100, 200],
      data: { url: location.href }
    };

    try {
      const reg = await ensureSwRegistration();
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(title, options);
        return true;
      }
    } catch (_) {}

    try {
      new Notification(title, options);
      return true;
    } catch (_) {
      return false;
    }
  }

  async function requestDevicePermission(sendWelcome) {
    if (!("Notification" in window)) {
      return { ok: false, state: "unsupported", msg: "Browser ini tidak mendukung notifikasi sistem." };
    }
    await ensureSwRegistration();
    let perm = Notification.permission;
    if (perm === "default") {
      try { perm = await Notification.requestPermission(); }
      catch (_) { perm = Notification.permission; }
    }
    try { localStorage.setItem(ASK_KEY, "1"); } catch (_) {}

    if (perm === "granted") {
      writeProfileSafe({ securityAlerts: true });
      if (sendWelcome) {
        await dispatchSystemNotification(
          "Notifikasi Keamanan GenZ Forex Aktif",
          "Perangkat " + getDeviceLabel() + " siap menerima peringatan keamanan instan.",
          "gfxc-sec-welcome"
        );
      }
      return { ok: true, state: "granted", msg: "Notifikasi keamanan aktif di perangkat ini." };
    }
    writeProfileSafe({ securityAlerts: false });
    if (perm === "denied") {
      return { ok: false, state: "denied", msg: "Izin notifikasi diblokir browser. Aktifkan lewat ikon gembok di bilah alamat." };
    }
    return { ok: false, state: "default", msg: "Izin notifikasi belum diberikan." };
  }

  // Pantau login perangkat / browser baru secara otomatis
  function checkNewDeviceLogin() {
    return; // dinonaktifkan sementara: pengecekan lokal rawan false positive
    try {
      const _w = Math.min(screen.width || 0, screen.height || 0);
      const _h = Math.max(screen.width || 0, screen.height || 0);
      const currentSig = getDeviceLabel() + "|" + _w + "x" + _h;
      const savedSig = localStorage.getItem(DEV_KEY);
      if (!savedSig) {
        localStorage.setItem(DEV_KEY, currentSig);
      } else if (savedSig !== currentSig) {
        localStorage.setItem(DEV_KEY, currentSig);
        dispatchSystemNotification(
          "Login Perangkat Baru Terdeteksi",
          "Akun GenZ Forex diakses melalui " + getDeviceLabel() + ".",
          "gfxc-sec-new-device"
        );
      }
    } catch (_) {}
  }

  // Minta izin notifikasi pada sentuhan pertama pengguna baru agar disetujui Chrome Android
  function initAutoPromptForUsers() {
    ensureSwRegistration();
    checkNewDeviceLogin();
    if (!("Notification" in window) || Notification.permission !== "default") return;
    if (readProfileSafe().securityAlerts === false) return;

    const askOnFirstGesture = () => {
      document.removeEventListener("pointerdown", askOnFirstGesture, true);
      document.removeEventListener("keydown", askOnFirstGesture, true);
      if (Notification.permission === "default") {
        requestDevicePermission(true);
      }
    };
    document.addEventListener("pointerdown", askOnFirstGesture, { capture: true, once: true });
    document.addEventListener("keydown", askOnFirstGesture, { capture: true, once: true });
  }

  // Pantau perubahan Passkey & Kata Sandi
  function hookSecurityApis() {
    if (window.GenZPasskey && !window.GenZPasskey.__notifHooked) {
      window.GenZPasskey.__notifHooked = true;
      ["register", "create", "remove", "deletePasskey"].forEach((fnName) => {
        if (typeof window.GenZPasskey[fnName] === "function") {
          const orig = window.GenZPasskey[fnName];
          window.GenZPasskey[fnName] = async function () {
            const res = await orig.apply(this, arguments);
            const actionLabel = /remove|delete/i.test(fnName) ? "dihapus dari" : "ditambahkan ke";
            dispatchSystemNotification(
              "Perubahan Kunci Passkey",
              "Kunci Passkey biometrik " + actionLabel + " akun Anda (" + getDeviceLabel() + ").",
              "gfxc-sec-passkey"
            );
            return res;
          };
        }
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => { initAutoPromptForUsers(); hookSecurityApis(); });
  } else {
    initAutoPromptForUsers();
    hookSecurityApis();
  }
  setTimeout(hookSecurityApis, 1200);

  window.GenZSecurityNotif = {
    requestPermission: requestDevicePermission,
    notify: dispatchSystemNotification,
    getLogs: getAlertLogs,
    clearLogs: clearAlertLogs,
    getDeviceLabel: getDeviceLabel
  };
})();
// end-gfxc-sec-notif-real-v1

;(function restoreProfilVideoAndTop() {
  if (!document.getElementById('gfxc-profil-video-clarity-css')) {
    const st = document.createElement('style');
    st.id = 'gfxc-profil-video-clarity-css';
    st.textContent = "\nhtml body.gz-no-top-header #view-profil,\n#view-profil {\n  margin-top: 0px !important;\n  padding-top: 0px !important;\n  top: 0px !important;\n}\n#view-profil .gfxc-x8-banner {\n  margin-top: 0px !important;\n  border-radius: 0px !important;\n  overflow: hidden !important;\n}\n#view-profil .gfxc-x8-banner::before,\n#view-profil .gfxc-x8-banner::after {\n  background: transparent !important;\n  opacity: 0 !important;\n  pointer-events: none !important;\n}\n#view-profil [data-gfxc-banner-media],\n#view-profil .gfxc-x8-banner video,\n#view-profil .gfxc-x8-banner img {\n  opacity: 1 !important;\n  filter: none !important;\n  mix-blend-mode: normal !important;\n}\n";
    document.head.appendChild(st);
  }
  const syncBannerVideo = () => {
    const sec = document.getElementById('view-profil');
    if (!sec) return;
    sec.style.setProperty('margin-top', '0px', 'important');
    sec.style.setProperty('padding-top', '0px', 'important');
    sec.querySelectorAll('video').forEach((v) => {
      v.muted = true;
      v.playsInline = true;
      v.loop = true;
      v.autoplay = true;
      v.style.setProperty('opacity', '1', 'important');
      v.style.setProperty('filter', 'none', 'important');
      if (v.paused && v.readyState >= 2) {
        v.play().catch(() => {});
      }
    });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncBannerVideo, { once: true });
  } else {
    syncBannerVideo();
  }
  document.addEventListener('click', (e) => {
    if (e.target && e.target.closest('[data-tab="profil"], #nav-profil')) {
      requestAnimationFrame(syncBannerVideo);
    }
  }, { passive: true });
})();
