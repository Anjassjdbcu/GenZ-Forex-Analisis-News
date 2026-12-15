/* === GENZ FOREX SYSTEM & CYBER SECURITY SHIELD V1 (NON-INVASIVE) === */
(() => {
  "use strict";

  if (window.__GFXC_SECURITY_SHIELD_V1__) return;
  window.__GFXC_SECURITY_SHIELD_V1__ = true;

  // 1. DETEKSI OTOMATIS ENDPOINT SUPABASE DARI HALAMAN TANPA MENGUBAH KODE ASLI
  function discoverSupabaseOrigins() {
    const origins = new Set(["https://hirlvprzhpdypjuzfsta.supabase.co"]);
    try {
      const html = document.documentElement ? document.documentElement.innerHTML : "";
      const matches = html.match(/https:\/\/[a-z0-9-]+\.supabase\.co/gi) || [];
      matches.forEach((u) => origins.add(u.toLowerCase()));
    } catch (_) {}
    return Array.from(origins);
  }

  const SUPABASE_ORIGINS = discoverSupabaseOrigins();

  // 2. AUTH PRE-WARM: BANGUNKAN SERVER LOGIN SEBELUM TOMBOL GOOGLE / OTP DIKLIK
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

  // 3. RESILIENT FETCH INTERCEPTOR (AUTO-RETRY 3X + PERPANJANG TIMEOUT UNTUK LOGIN)
  const nativeFetch = window.fetch.bind(window);
  const authRateBucket = [];

  function isAuthOrBackendUrl(urlStr) {
    return SUPABASE_ORIGINS.some((origin) => urlStr.startsWith(origin));
  }

  function checkClientFloodProtection(urlStr) {
    if (!urlStr.includes("/auth/v1/")) return true;
    const now = Date.now();
    while (authRateBucket.length > 0 && now - authRateBucket[0] > 60000) {
      authRateBucket.shift();
    }
    if (authRateBucket.length >= 25) {
      return false;
    }
    authRateBucket.push(now);
    return true;
  }

  window.fetch = async function hardenedFetch(input, init = {}) {
    const urlStr = typeof input === "string"
      ? input
      : (input && typeof input.url === "string" ? input.url : "");

    if (!isAuthOrBackendUrl(urlStr)) {
      return nativeFetch(input, init);
    }

    if (!checkClientFloodProtection(urlStr)) {
      throw new Error("Terlalu banyak percobaan login dalam 1 menit. Tunggu sebentar.");
    }

    const maxRetries = 3;
    const delays = [450, 1000, 1800];
    let lastError = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 25000);

      // Gabungkan sinyal pembatalan asli jika ada, namun beri waktu minimal 25 detik
      const mergedInit = { ...init, signal: controller.signal };

      try {
        const response = await nativeFetch(input, mergedInit);
        clearTimeout(timeoutId);

        if ((response.status === 502 || response.status === 503 || response.status === 504) && attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, delays[attempt]));
          continue;
        }
        return response;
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

  // 4. PERTAHANAN SIBER & ANTI-MALWARE / ANTI-XSS RUNTIME GUARD
  const ALLOWED_HOST_SUFFIXES = [
    "officialzainstore.my.id",
    "zainstore.my.id",
    "supabase.co",
    "google.com",
    "googleapis.com",
    "gstatic.com",
    "facebook.com",
    "fbcdn.net",
    "tradingview.com",
    "jsdelivr.net",
    "unpkg.com",
    "cdnjs.cloudflare.com",
    "fonts.googleapis.com",
    "fonts.gstatic.com",
  ];

  function isTrustedExternalUrl(rawUrl) {
    if (!rawUrl || rawUrl.startsWith("/") || rawUrl.startsWith("./") || rawUrl.startsWith("../") || rawUrl.startsWith("blob:") || rawUrl.startsWith("data:")) {
      return true;
    }
    try {
      const parsed = new URL(rawUrl, window.location.origin);
      if (parsed.protocol === "javascript:" || parsed.protocol === "vbscript:") return false;
      const host = parsed.hostname.toLowerCase();
      return ALLOWED_HOST_SUFFIXES.some((suffix) => host === suffix || host.endsWith("." + suffix));
    } catch (_) {
      return false;
    }
  }

  function sanitizeSuspiciousNode(node) {
    if (!node || node.nodeType !== 1) return;
    const tag = node.tagName;

    if (tag === "SCRIPT") {
      const src = node.getAttribute("src") || "";
      if (src && !isTrustedExternalUrl(src)) {
        node.remove();
        return;
      }
      const inlineCode = node.textContent || "";
      if (/(?:document\.write\s*\(|fromCharCode\s*\(.*eval|atob\s*\(.*eval|coinhive|cryptonight)/i.test(inlineCode)) {
        node.remove();
        return;
      }
    }

    if (tag === "IFRAME" || tag === "OBJECT" || tag === "EMBED") {
      const src = node.getAttribute("src") || node.getAttribute("data") || "";
      if (src && !isTrustedExternalUrl(src)) {
        node.remove();
        return;
      }
    }

    // Blokir atribut event berbahaya yang disuntikkan dari luar
    if (node.attributes) {
      for (let i = node.attributes.length - 1; i >= 0; i--) {
        const attr = node.attributes[i];
        if (/^on/i.test(attr.name) && /(?:eval\(|document\.cookie|window\.location\s*=)/i.test(attr.value)) {
          node.removeAttribute(attr.name);
        }
      }
    }
  }

  const domShieldObserver = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const added of m.addedNodes) {
        if (added.nodeType === 1) {
          sanitizeSuspiciousNode(added);
          if (added.querySelectorAll) {
            added.querySelectorAll("script, iframe, object, embed").forEach(sanitizeSuspiciousNode);
          }
        }
      }
    }
  });

  if (document.documentElement) {
    domShieldObserver.observe(document.documentElement, { childList: true, subtree: true });
  }

  // Anti-Clickjacking: Cegah situs dibungkus iframe pihak ketiga
  try {
    if (window.top !== window.self) {
      window.top.location = window.self.location;
    }
  } catch (_) {}
})();
