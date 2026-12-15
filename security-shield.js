/* === GENZ FOREX SDK FALLBACK, AUTH RESILIENCE & CYBER SHIELD (UI-SAFE) === */
(() => {
  "use strict";

  if (window.__GFXC_CYBER_SHIELD_V3__) return;
  window.__GFXC_CYBER_SHIELD_V3__ = true;

  const SUPABASE_URL = "https://hirlvprzhpdypjuzfsta.supabase.co";
  const SUPABASE_ANON = "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T";

  // 1. PASTIKAN KONFIGURASI & SDK SUPABASE TERSEDIA UNTUK waitForSupabase()
  if (!window.SUPABASE_URL) window.SUPABASE_URL = SUPABASE_URL;
  if (!window.SUPABASE_ANON_KEY) window.SUPABASE_ANON_KEY = SUPABASE_ANON;

  function ensureSupabaseSdk() {
    if (window.supabase && typeof window.supabase.createClient === "function") return;
    if (document.getElementById("gfxc-sb-sdk-fallback")) return;

    const mirrors = [
      "https://unpkg.com/@supabase/supabase-js@2/dist/umd/supabase.js",
      "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js",
    ];

    function tryMirror(idx) {
      if (idx >= mirrors.length) return;
      if (window.supabase && typeof window.supabase.createClient === "function") return;
      const s = document.createElement("script");
      s.id = "gfxc-sb-sdk-fallback";
      s.src = mirrors[idx];
      s.async = true;
      s.onerror = () => {
        s.remove();
        tryMirror(idx + 1);
      };
      document.body.appendChild(s);
    }

    tryMirror(0);
  }

  // Jalankan pengecekan segera & ulangi setelah 1.2 detik jika CDN utama lambat
  ensureSupabaseSdk();
  setTimeout(ensureSupabaseSdk, 1200);

  // 2. PRE-WARM KONEKSI SERVER AUTH
  function preWarmAuth() {
    try {
      fetch(`${SUPABASE_URL}/auth/v1/health`, {
        method: "GET",
        mode: "no-cors",
        cache: "no-store",
        keepalive: true,
      }).catch(() => {});
    } catch (_) {}
  }
  preWarmAuth();
  window.addEventListener("online", () => {
    ensureSupabaseSdk();
    preWarmAuth();
  });

  // 3. BEBASKAN ANTREAN WEB LOCK (CEGAH HANG 10 DETIK PADA SESI AUTH)
  try {
    if (navigator.locks && typeof navigator.locks.request === "function") {
      const origReq = navigator.locks.request.bind(navigator.locks);
      navigator.locks.request = function safeLock(name, optsOrCb, maybeCb) {
        const hasOpts = typeof optsOrCb === "object" && optsOrCb !== null;
        const opts = hasOpts ? { ...optsOrCb } : {};
        const cb = hasOpts ? maybeCb : optsOrCb;
        if (typeof name === "string" && name.includes("auth-token") && typeof cb === "function" && !opts.signal && typeof AbortController !== "undefined") {
          const ac = new AbortController();
          opts.signal = ac.signal;
          const timer = setTimeout(() => ac.abort(), 1200);
          return origReq(name, opts, async (lock) => {
            clearTimeout(timer);
            return await cb(lock);
          }).catch((err) => {
            clearTimeout(timer);
            if (err && err.name === "AbortError") return cb(null);
            throw err;
          });
        }
        return hasOpts ? origReq(name, opts, cb) : origReq(name, cb);
      };
    }
  } catch (_) {}

  // 4. AUTO-RETRY FETCH & ANTI-BRUTE-FORCE UNTUK ENDPOINT SUPABASE
  const nativeFetch = window.fetch.bind(window);
  const authRateBucket = [];

  window.fetch = async function hardenedFetch(input, init = {}) {
    const urlStr = typeof input === "string" ? input : (input && input.url ? input.url : "");
    if (!urlStr.startsWith(SUPABASE_URL)) return nativeFetch(input, init);

    if (urlStr.includes("/auth/v1/")) {
      const now = Date.now();
      while (authRateBucket.length > 0 && now - authRateBucket[0] > 60000) {
        authRateBucket.shift();
      }
      if (authRateBucket.length >= 30) {
        throw new Error("Terlalu banyak percobaan login dalam 1 menit. Tunggu sebentar.");
      }
      authRateBucket.push(now);
    }

    const delays = [350, 800, 1500];
    let lastErr = null;
    for (let i = 0; i <= 3; i++) {
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), 25000);
      try {
        const res = await nativeFetch(input, { ...init, signal: ac.signal });
        clearTimeout(t);
        if ((res.status === 502 || res.status === 503 || res.status === 504) && i < 3) {
          await new Promise((r) => setTimeout(r, delays[i]));
          continue;
        }
        return res;
      } catch (err) {
        clearTimeout(t);
        lastErr = err;
        if (i < 3) {
          await new Promise((r) => setTimeout(r, delays[i]));
          continue;
        }
      }
    }
    throw lastErr || new Error("Koneksi ke server autentikasi terputus.");
  };

  // 5. PERTAHANAN SIBER, ANTI-MALWARE, ANTI-XSS & ANTI-CLICKJACKING
  const TRUSTED_DOMAINS = [
    "officialzainstore.my.id",
    "zainstore.my.id",
    "supabase.co",
    "google.com",
    "googleapis.com",
    "gstatic.com",
    "googleusercontent.com",
    "facebook.com",
    "fbcdn.net",
    "tradingview.com",
    "jsdelivr.net",
    "unpkg.com",
    "cdnjs.cloudflare.com",
  ];

  function isSafeUrl(raw) {
    if (!raw || raw.startsWith("/") || raw.startsWith("./") || raw.startsWith("../") || raw.startsWith("blob:") || raw.startsWith("data:")) {
      return true;
    }
    try {
      const u = new URL(raw, window.location.origin);
      if (u.protocol === "javascript:" || u.protocol === "vbscript:") return false;
      const h = u.hostname.toLowerCase();
      return TRUSTED_DOMAINS.some((d) => h === d || h.endsWith("." + d));
    } catch (_) {
      return false;
    }
  }

  function guardElement(el) {
    if (!el || el.nodeType !== 1) return;
    const tag = el.tagName;
    if (tag === "SCRIPT") {
      const src = el.getAttribute("src") || "";
      if (src && !isSafeUrl(src)) { el.remove(); return; }
      const txt = el.textContent || "";
      if (/(?:document\.write\s*\(|fromCharCode\s*\(.*eval|atob\s*\(.*eval|coinhive|cryptonight)/i.test(txt)) {
        el.remove();
        return;
      }
    }
    if (tag === "IFRAME" || tag === "OBJECT" || tag === "EMBED") {
      const src = el.getAttribute("src") || el.getAttribute("data") || "";
      if (src && !isSafeUrl(src)) { el.remove(); return; }
    }
    if (el.attributes) {
      for (let i = el.attributes.length - 1; i >= 0; i--) {
        const a = el.attributes[i];
        if (/^on/i.test(a.name) && /(?:eval\(|document\.cookie|window\.location\s*=)/i.test(a.value)) {
          el.removeAttribute(a.name);
        }
      }
    }
  }

  const domGuard = new MutationObserver((muts) => {
    for (const m of muts) {
      for (const n of m.addedNodes) {
        if (n.nodeType === 1) {
          guardElement(n);
          if (n.querySelectorAll) n.querySelectorAll("script, iframe, object, embed").forEach(guardElement);
        }
      }
    }
  });
  if (document.documentElement) {
    domGuard.observe(document.documentElement, { childList: true, subtree: true });
  }

  try {
    if (window.top !== window.self) window.top.location = window.self.location;
  } catch (_) {}
})();
