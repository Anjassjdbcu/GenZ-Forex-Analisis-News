/* PURGE_ERROR_SLOTS_V2 */
try {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k && (k.startsWith("gf_news_2h_slot_") || k === "gf_news_2h_fail_cooldown")) {
      const v = localStorage.getItem(k) || "";
      if (k === "gf_news_2h_fail_cooldown" || /belum ditemukan|Smart Fallback|Worker NIM gagal/i.test(v)) {
        localStorage.removeItem(k);
      }
    }
  }
} catch (_) {}
/* RESET_STALE_COOLDOWN */
try { localStorage.removeItem("gf_news_2h_fail_cooldown"); } catch (_) {}
/* ==========================================================================
   GENZ FOREX — STRICT 2-HOUR NEWS SYNTHESIS LOCK
   Mencegah pemanggilan ulang API NVIDIA NIM saat refresh atau update kode
   ========================================================================== */
(function () {
  "use strict";

  const TWO_HOURS_MS = 2 * 60 * 60 * 1000; // 7.200.000 ms (2 Jam)
  const SLOT_PREFIX = "gf_news_2h_slot_";
  const COOLDOWN_KEY = "gf_news_2h_fail_cooldown";
  const FAIL_COOLDOWN_MS = 15 * 60 * 1000; // Jeda 15 menit jika worker gagal
  const inFlightRequests = new Map();

  function getCurrentSlot() {
    return Math.floor(Date.now() / TWO_HOURS_MS);
  }

  function getNextSlotWIB(slot) {
    const nextMs = (slot + 1) * TWO_HOURS_MS;
    const d = new Date(nextMs + 7 * 3600 * 1000);
    const hh = String(d.getUTCHours()).padStart(2, "0");
    const mm = String(d.getUTCMinutes()).padStart(2, "0");
    return hh + ":" + mm + " WIB";
  }

  function pruneOldSlots(activeSlot) {
    try {
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(SLOT_PREFIX)) {
          const parts = k.slice(SLOT_PREFIX.length).split("_");
          const s = Number(parts[0]);
          if (!Number.isNaN(s) && s < activeSlot) {
            toRemove.push(k);
          }
        }
      }
      toRemove.forEach((k) => localStorage.removeItem(k));
    } catch (_) {}
  }

  function hashKey(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  function isNewsSynthesisRequest(urlStr, bodyStr) {
    const target = (String(urlStr || "") + " " + String(bodyStr || "")).toLowerCase();
    // Abaikan endpoint harga live, chart, auth, dan aset statis
    if (/(pepperstone|tradingview|kline|ticker|quote|supabase\.co\/auth|\.css|\.png|\.jpg|\.svg)/.test(target)) {
      return false;
    }
    // Tangkap semua endpoint sintesis berita / NIM / Nemotron / RSS AI
    return /(nvidia|nemotron|nim|merajut|news-ai|ai-news|synth|news_worker|fetch-news|rss)/.test(target);
  }

  function getCachedSlotPayload(cacheKey) {
    try {
      const raw = localStorage.getItem(cacheKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.body && parsed.slot === getCurrentSlot()) {
        return parsed;
      }
    } catch (_) {}
    return null;
  }

  function saveCachedSlotPayload(cacheKey, slot, status, contentType, bodyText) {
    try {
      pruneOldSlots(slot);
      localStorage.setItem(
        cacheKey,
        JSON.stringify({
          slot: slot,
          savedAt: Date.now(),
          status: status || 200,
          contentType: contentType || "application/json",
          body: bodyText
        })
      );
    } catch (_) {}
  }

  // Intercept window.fetch agar setiap refresh membaca cache 2-jam (0 token terpakai)
  const originalFetch = window.fetch;
  if (typeof originalFetch === "function") {
    window.fetch = function (input, init) {
      const urlStr = typeof input === "string" ? input : (input && input.url) || "";
      const bodyStr = init && typeof init.body === "string" ? init.body : "";

      if (!isNewsSynthesisRequest(urlStr, bodyStr)) {
        return originalFetch.apply(this, arguments);
      }

      const activeSlot = getCurrentSlot();
      const cleanUrl = urlStr.replace(/([?&])(_t|t|ts|nocache|v)=[^&]+/gi, "");
      const cacheKey = SLOT_PREFIX + activeSlot + "_" + hashKey(cleanUrl + "|" + bodyStr);

      // 1. Jika slot 2-jam saat ini sudah pernah dirajut, langsung kembalikan hasil cache
      const cached = getCachedSlotPayload(cacheKey);
      if (cached) {
        return Promise.resolve(
          new Response(cached.body, {
            status: cached.status,
            headers: {
              "Content-Type": cached.contentType,
              "X-GenZ-Cache": "LOCKED-2H-SLOT-" + activeSlot
            }
          })
        );
      }

      // 2. Jika worker baru saja gagal < 15 menit lalu, tahan agar tidak spam API
      try {
        const cooldownUntil = Number(localStorage.getItem(COOLDOWN_KEY) || 0);
        if (Date.now() < cooldownUntil) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                ok: false,
                cached: true,
                message: "Menunggu jeda pemulihan worker NIM (Auto 2 Jam aktif)"
              }),
              { status: 200, headers: { "Content-Type": "application/json" } }
            )
          );
        }
      } catch (_) {}

      // 3. Gabungkan request paralel yang identik agar tidak menembak API berkali-kali
      if (inFlightRequests.has(cacheKey)) {
        return inFlightRequests.get(cacheKey).then((res) => res.clone());
      }

      const fetchPromise = originalFetch
        .apply(this, arguments)
        .then(async (response) => {
          const clone = response.clone();
          const text = await clone.text();
          if (response.ok && text && !/"error"s*:/i.test(text)) {
            saveCachedSlotPayload(
              cacheKey,
              activeSlot,
              response.status,
              response.headers.get("Content-Type"),
              text
            );
          } else {
            try {
              localStorage.setItem(COOLDOWN_KEY, String(Date.now() + FAIL_COOLDOWN_MS));
            } catch (_) {}
          }
          return response;
        })
        .catch((err) => {
          try {
            localStorage.setItem(COOLDOWN_KEY, String(Date.now() + FAIL_COOLDOWN_MS));
          } catch (_) {}
          throw err;
        })
        .finally(() => {
          inFlightRequests.delete(cacheKey);
        });

      inFlightRequests.set(cacheKey, fetchPromise);
      return fetchPromise.then((res) => res.clone());
    };
  }

  // Perbarui label status di tab News agar menampilkan jadwal siklus 2 jam berikutnya
  function updateNewsLockBadges() {
    const slot = getCurrentSlot();
    const nextWib = getNextSlotWIB(slot);
    const newsView = document.getElementById("view-news");
    if (!newsView) return;

    newsView.querySelectorAll("span, div, p, small").forEach((el) => {
      if (el.children.length === 0) {
        const txt = (el.textContent || "").trim();
        if (/^Merajut.{0,3}$/i.test(txt)) {
          el.textContent = "Terkunci • " + nextWib;
        }
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      pruneOldSlots(getCurrentSlot());
      setTimeout(updateNewsLockBadges, 1500);
    });
  } else {
    pruneOldSlots(getCurrentSlot());
    setTimeout(updateNewsLockBadges, 1500);
  }
})();
