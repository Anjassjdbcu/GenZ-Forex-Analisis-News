/* === GENZ FOREX SYSTEM & CYBER SECURITY SHIELD V2 (NON-INVASIVE) === */
(() => {
  "use strict";

  if (window.__GFXC_SECURITY_SHIELD_V2__) return;
  window.__GFXC_SECURITY_SHIELD_V2__ = true;

  const SUPABASE_ORIGINS = [
    "https://hirlvprzhpdypjuzfsta.supabase.co",
  ];

  // 1. WEB LOCK DEADLOCK BREAKER: Cegah signInWithOAuth & OTP tertahan 10 detik di browser HP
  try {
    if (navigator.locks && typeof navigator.locks.request === "function") {
      const origLockRequest = navigator.locks.request.bind(navigator.locks);
      navigator.locks.request = function safeLockRequest(name, optionsOrCb, maybeCb) {
        const hasOpts = typeof optionsOrCb === "object" && optionsOrCb !== null;
        const opts = hasOpts ? { ...optionsOrCb } : {};
        const cb = hasOpts ? maybeCb : optionsOrCb;

        if (typeof name === "string" && name.includes("auth-token") && typeof cb === "function") {
          if (!opts.signal && typeof AbortController !== "undefined") {
            const ac = new AbortController();
            opts.signal = ac.signal;
            const timer = setTimeout(() => ac.abort(), 1200);
            return origLockRequest(name, opts, async (lock) => {
              clearTimeout(timer);
              return await cb(lock);
            }).catch((err) => {
              clearTimeout(timer);
              if (err && err.name === "AbortError") {
                return cb(null);
              }
              throw err;
            });
          }
        }
        return hasOpts ? origLockRequest(name, opts, cb) : origLockRequest(name, cb);
      };
    }
  } catch (_) {}

  // 2. AUTH PRE-WARM: Hangatkan jalur koneksi Supabase sebelum tombol login ditekan
  function preWarmAuthServers() {
    SUPABASE_ORIGINS.forEach((origin) => {
      try {
        fetch(`${origin}/auth/v1/health`, {
          method: "GET",
          mode: "no-cors",
          cache: "no-store",
          keepalive: true,
        }).catch(() => {});
      } catch (_) {}
    });
  }

  preWarmAuthServers();
  window.addEventListener("online", preWarmAuthServers);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") preWarmAuthServers();
  });

  // 3. RESILIENT FETCH & ANTI-BRUTE-FORCE RATE LIMITER UNTUK ENDPOINT AUTH
  const nativeFetch = window.fetch.bind(window);
  const authRateBucket = [];

  window.fetch = async function hardenedFetch(input, init = {}) {
    const urlStr = typeof input === "string"
      ? input
      : (input && typeof input.url === "string" ? input.url : "");

    const isSupabase = SUPABASE_ORIGINS.some((o) => urlStr.startsWith(o));
    if (!isSupabase) {
      return nativeFetch(input, init);
    }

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

    const maxRetries = 3;
    const delays = [350, 800, 1500];
    let lastError = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000);
      try {
        const res = await nativeFetch(input, { ...init, signal: controller.signal });
        clearTimeout(timeoutId);
        if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, delays[attempt]));
          continue;
        }
        return res;
      } catch (err) {
        clearTimeout(timeoutId);
        lastError = err;
        if (attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, delays[attempt]));
          continue;
        }
      }
    }
    throw lastError || new Error("Koneksi ke server autentikasi terputus.");
  };

  // 4. PERTAHANAN SIBER, ANTI-MALWARE, ANTI-XSS & ANTI-CLICKJACKING
  const ALLOWED_HOSTS = [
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
    "fonts.googleapis.com",
    "fonts.gstatic.com",
  ];

  function isTrustedUrl(rawUrl) {
    if (!rawUrl || rawUrl.startsWith("/") || rawUrl.startsWith("./") || rawUrl.startsWith("../") || rawUrl.startsWith("blob:") || rawUrl.startsWith("data:")) {
      return true;
    }
    try {
      const parsed = new URL(rawUrl, window.location.origin);
      if (parsed.protocol === "javascript:" || parsed.protocol === "vbscript:") return false;
      const host = parsed.hostname.toLowerCase();
      return ALLOWED_HOSTS.some((suffix) => host === suffix || host.endsWith("." + suffix));
    } catch (_) {
      return false;
    }
  }

  function sanitizeNode(node) {
    if (!node || node.nodeType !== 1) return;
    const tag = node.tagName;

    if (tag === "SCRIPT") {
      const src = node.getAttribute("src") || "";
      if (src && !isTrustedUrl(src)) {
        node.remove();
        return;
      }
      const code = node.textContent || "";
      if (/(?:document\.write\s*\(|fromCharCode\s*\(.*eval|atob\s*\(.*eval|coinhive|cryptonight)/i.test(code)) {
        node.remove();
        return;
      }
    }

    if (tag === "IFRAME" || tag === "OBJECT" || tag === "EMBED") {
      const src = node.getAttribute("src") || node.getAttribute("data") || "";
      if (src && !isTrustedUrl(src)) {
        node.remove();
        return;
      }
    }

    if (node.attributes) {
      for (let i = node.attributes.length - 1; i >= 0; i--) {
        const attr = node.attributes[i];
        if (/^on/i.test(attr.name) && /(?:eval\(|document\.cookie|window\.location\s*=)/i.test(attr.value)) {
          node.removeAttribute(attr.name);
        }
      }
    }
  }

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const added of m.addedNodes) {
        if (added.nodeType === 1) {
          sanitizeNode(added);
          if (added.querySelectorAll) {
            added.querySelectorAll("script, iframe, object, embed").forEach(sanitizeNode);
          }
        }
      }
    }
  });

  if (document.documentElement) {
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  try {
    if (window.top !== window.self) {
      window.top.location = window.self.location;
    }
  } catch (_) {}
})();
