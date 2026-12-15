/* === GENZ FOREX AUTH RESILIENCE & SECURITY SHIELD (UI-SAFE) === */
(() => {
  "use strict";
  if (window.__GFXC_SECURITY_SHIELD_SAFE__) return;
  window.__GFXC_SECURITY_SHIELD_SAFE__ = true;

  const SUPABASE_ORIGIN = "https://hirlvprzhpdypjuzfsta.supabase.co";

  // Bebaskan antrean Web Lock auth-token agar tombol Google/OTP tidak hang 10 detik
  try {
    if (navigator.locks && typeof navigator.locks.request === "function") {
      const origReq = navigator.locks.request.bind(navigator.locks);
      navigator.locks.request = function(name, optsOrCb, maybeCb) {
        const hasOpts = typeof optsOrCb === "object" && optsOrCb !== null;
        const opts = hasOpts ? { ...optsOrCb } : {};
        const cb = hasOpts ? maybeCb : optsOrCb;
        if (typeof name === "string" && name.includes("auth-token") && typeof cb === "function" && !opts.signal && typeof AbortController !== "undefined") {
          const ac = new AbortController();
          opts.signal = ac.signal;
          const t = setTimeout(() => ac.abort(), 1200);
          return origReq(name, opts, async (lock) => { clearTimeout(t); return await cb(lock); })
            .catch((e) => { clearTimeout(t); if (e && e.name === "AbortError") return cb(null); throw e; });
        }
        return hasOpts ? origReq(name, opts, cb) : origReq(name, cb);
      };
    }
  } catch (_) {}

  // Pre-warm koneksi server login
  const preWarm = () => {
    try { fetch(`${SUPABASE_ORIGIN}/auth/v1/health`, { method: "GET", mode: "no-cors", cache: "no-store", keepalive: true }).catch(() => {}); } catch (_) {}
  };
  preWarm();
  window.addEventListener("online", preWarm);

  // Auto-retry fetch khusus endpoint Supabase tanpa menyentuh aset CSS/JS
  const nativeFetch = window.fetch.bind(window);
  window.fetch = async function(input, init = {}) {
    const urlStr = typeof input === "string" ? input : (input && input.url ? input.url : "");
    if (!urlStr.startsWith(SUPABASE_ORIGIN)) return nativeFetch(input, init);
    const delays = [350, 800, 1500];
    let lastErr = null;
    for (let i = 0; i <= 3; i++) {
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 25000);
      try {
        const res = await nativeFetch(input, { ...init, signal: ac.signal });
        clearTimeout(timer);
        if ((res.status === 502 || res.status === 503 || res.status === 504) && i < 3) {
          await new Promise((r) => setTimeout(r, delays[i]));
          continue;
        }
        return res;
      } catch (err) {
        clearTimeout(timer);
        lastErr = err;
        if (i < 3) { await new Promise((r) => setTimeout(r, delays[i])); continue; }
      }
    }
    throw lastErr || new Error("Koneksi ke server autentikasi terputus.");
  };

  // Anti-Clickjacking
  try { if (window.top !== window.self) window.top.location = window.self.location; } catch (_) {}
})();
