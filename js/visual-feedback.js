/* === GENZ FOREX VISUAL FEEDBACK ENGINE: LOGIN TO LIVE TERMINAL (v=83) === */
(() => {
  "use strict";

  let lastToastMsg = "";
  let lastToastAt = 0;
  let themeBooted = false;
  let sessionToastShown = false;
  const priceMemory = new WeakMap();

  /* 1. Dock-Safe Toast Notification */
  function ensureToastContainer() {
    let container = document.getElementById("gfToastContainer");
    if (!container && document.body) {
      container = document.createElement("div");
      container.id = "gfToastContainer";
      container.setAttribute("aria-live", "polite");
      container.setAttribute("aria-atomic", "true");
      document.body.appendChild(container);
    }
    return container;
  }

  function showToast(message, type = "info", duration = 2200) {
    const clean = String(message || "").trim();
    if (!clean) return;

    const now = Date.now();
    if (clean === lastToastMsg && now - lastToastAt < 1200) return;
    lastToastMsg = clean;
    lastToastAt = now;

    const container = ensureToastContainer();
    if (!container) return;

    while (container.children.length >= 2) {
      container.removeChild(container.firstChild);
    }

    const toast = document.createElement("div");
    toast.className = "gf-toast";
    toast.setAttribute("data-type", type);
    toast.innerHTML = `<span class="gf-toast__dot" aria-hidden="true"></span><span></span>`;
    toast.lastElementChild.textContent = clean;
    container.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add("is-visible");
    });

    setTimeout(() => {
      toast.classList.remove("is-visible");
      setTimeout(() => {
        if (toast.parentElement) toast.remove();
      }, 200);
    }, duration);
  }

  window.GenZToast = showToast;

  /* 2. Umpan Balik Sentuh Taktil Universal (Android Touch & Pointer) */
  function bindTactileFeedback() {
    const interactiveSelector =
      "button, [role='button'], #liquidDock a, #liquidDock button, .asset-card, .market-card, .ticker-item";

    document.addEventListener(
      "pointerdown",
      (e) => {
        const target = e.target && e.target.closest ? e.target.closest(interactiveSelector) : null;
        if (!target || target.disabled) return;
        target.classList.add("gf-vf-pressed");
        const clear = () => target.classList.remove("gf-vf-pressed");
        target.addEventListener("pointerup", clear, { once: true });
        target.addEventListener("pointercancel", clear, { once: true });
        setTimeout(clear, 260);
      },
      { passive: true }
    );
  }

  /* 3. Feedback Alur Login, Logout & Modal Buat Nama Trader */
  function bindAuthAndModalFeedback() {
    document.addEventListener(
      "click",
      (e) => {
        const btn = e.target && e.target.closest ? e.target.closest("button, [role='button']") : null;
        if (!btn || btn.disabled) return;
        const skipAuto =
          btn.hasAttribute("data-no-auto-loading") ||
          btn.hasAttribute("data-quick-email") ||
          btn.hasAttribute("data-remove-quick") ||
          /^(btnQuickEmpty|btnSwitchEmailOtp|btnCancelOtp|btnResendOtp)$/.test(btn.id || "");
        if (skipAuto) return;

        const label = (btn.textContent || "").replace(/\s+/g, " ").trim();
        if (!label) return;

        if (/google|masuk|login|sign in|lanjutkan/i.test(label) && !/keluar|logout|sign out|kembali|daftar dengan kode|ganti email|hapus/i.test(label)) {
          btn.classList.add("gf-vf-loading");
          showToast("Menghubungkan sesi akun...", "info", 1800);
          setTimeout(() => btn.classList.remove("gf-vf-loading"), 3200);
        } else if (/ya,\s*yakin\s*&\s*simpan/i.test(label)) {
          btn.classList.add("gf-vf-loading");
          showToast("Mengunci nama trader permanen...", "info", 2200);
          setTimeout(() => {
            btn.classList.remove("gf-vf-loading");
            showToast("Nama trader berhasil dikunci", "success", 2400);
          }, 650);
        } else if (/keluar|logout|sign out/i.test(label)) {
          showToast("Keluar dari sesi akun...", "warning", 1800);
        }
      },
      true
    );

    // Getar halus otomatis jika muncul pesan error pada form login atau modal username
    const errorObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        const node = m.target.nodeType === Node.TEXT_NODE ? m.target.parentElement : m.target;
        if (!node || !(node instanceof HTMLElement)) continue;
        const txt = (node.textContent || "").trim();
        if (!txt || txt.length > 140) continue;

        if (/gagal|salah|sudah dipakai|minimal 3|tidak valid|error|ditolak/i.test(txt)) {
          const box = node.closest("form, [role='dialog'], div[class]") || node;
          box.classList.remove("gf-vf-shake");
          void box.offsetWidth;
          box.classList.add("gf-vf-shake");
        }
      }
    });

    if (document.body) {
      errorObserver.observe(document.body, {
        childList: true,
        characterData: true,
        subtree: true
      });
    }
  }

  /* 4. Deteksi Berhasil Masuk ke Dalam Aplikasi */
  function monitorSessionEntry() {
    const checkLoggedIn = () => {
      if (sessionToastShown) return true;
      const accountEl = Array.from(document.querySelectorAll("span, div, p")).find((el) => {
        if (el.children.length > 1) return false;
        const t = (el.textContent || "").trim();
        return t.startsWith("Akun:") && el.offsetParent !== null;
      });
      if (accountEl) {
        sessionToastShown = true;
        const raw = (accountEl.textContent || "").replace(/\s+/g, " ").trim();
        const shortName = raw.replace(/^Akun:\s*/, "").split("(")[0].trim();
        if (shortName) {
          showToast(`Sesi aktif • ${shortName}`, "success", 2200);
        }
        return true;
      }
      return false;
    };

    if (checkLoggedIn()) return;
    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;
      if (checkLoggedIn() || attempts > 30) {
        clearInterval(timer);
      }
    }, 500);
  }

  /* 5. Feedback Pergantian Tema (Dark / Sunset / Cyberpunk) */
  function bindThemeFeedback() {
    const themeNames = {
      dark: "Dark Terminal",
      sunset: "Sunset Aurora",
      cyberpunk: "Cyberpunk Glitch"
    };

    let prevTheme = (
      document.documentElement.getAttribute("data-theme") ||
      document.body?.getAttribute("data-theme") ||
      "dark"
    ).toLowerCase();

    setTimeout(() => {
      themeBooted = true;
    }, 900);

    const observer = new MutationObserver(() => {
      const current = (
        document.documentElement.getAttribute("data-theme") ||
        document.body?.getAttribute("data-theme") ||
        "dark"
      ).toLowerCase();

      if (current !== prevTheme) {
        prevTheme = current;
        if (themeBooted) {
          showToast(`Tema aktif: ${themeNames[current] || current.toUpperCase()}`, "info", 1700);
        }
      }
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"]
    });
    if (document.body) {
      observer.observe(document.body, {
        attributes: true,
        attributeFilter: ["data-theme"]
      });
    }
  }

  /* 6. Kilatan Perubahan Harga Live (Tick Flash Hijau/Merah) */
  function parseNumericQuote(text) {
    const cleaned = String(text || "").trim();
    if (!cleaned || cleaned.length > 18) return null;
    if (!/^[+-]?\$?\d[\d.,]*%?$/.test(cleaned)) return null;
    const normalized = cleaned.replace(/[$,%+]/g, "").replace(/,(?=\d{3}(?:\D|$))/g, "");
    const num = Number(normalized);
    return Number.isFinite(num) ? num : null;
  }

  function triggerTickFlash(el, direction) {
    el.classList.remove("gf-tick-up", "gf-tick-down");
    void el.offsetWidth;
    el.classList.add(direction === "up" ? "gf-tick-up" : "gf-tick-down");
    setTimeout(() => {
      el.classList.remove("gf-tick-up", "gf-tick-down");
    }, 480);
  }

  function bindLiveTickFlash() {
    const tickObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        const el = m.target.nodeType === Node.TEXT_NODE ? m.target.parentElement : m.target;
        if (!el || !(el instanceof HTMLElement) || el.children.length > 0) continue;

        const nextVal = parseNumericQuote(el.textContent);
        if (nextVal === null) continue;

        const prevVal = priceMemory.get(el);
        priceMemory.set(el, nextVal);

        if (typeof prevVal === "number" && prevVal !== nextVal) {
          triggerTickFlash(el, nextVal > prevVal ? "up" : "down");
        }
      }
    });

    if (document.body) {
      tickObserver.observe(document.body, {
        characterData: true,
        childList: true,
        subtree: true
      });
    }
  }

  /* 7. Ketuk Ganda Ringkasan Analisis AI untuk Salin Cepat */
  function bindSummaryCopyFeedback() {
    document.addEventListener("dblclick", async (e) => {
      const target = e.target && e.target.closest ? e.target.closest("p, div") : null;
      if (!target || target.children.length > 2) return;
      const text = (target.textContent || "").replace(/\s+/g, " ").trim();
      if (text.length < 60 || text.length > 1200) return;

      try {
        await navigator.clipboard.writeText(text);
        target.classList.add("gf-vf-copied");
        showToast("Ringkasan analisis disalin", "success", 1900);
        setTimeout(() => target.classList.remove("gf-vf-copied"), 500);
      } catch (_) {}
    });
  }

  /* 8. Feedback Status Koneksi Real-Time */
  function bindConnectionFeedback() {
    window.addEventListener("offline", () => {
      showToast("Koneksi terputus • Mode offline aktif", "error", 3200);
    });
    window.addEventListener("online", () => {
      showToast("Kembali online • Data tersinkron", "success", 2200);
    });
  }

  function boot() {
    ensureToastContainer();
    bindTactileFeedback();
    bindAuthAndModalFeedback();
    monitorSessionEntry();
    bindThemeFeedback();
    bindLiveTickFlash();
    bindSummaryCopyFeedback();
    bindConnectionFeedback();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
