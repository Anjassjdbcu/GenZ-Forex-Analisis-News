/* === GENZ FOREX: USERNAME MODAL & SUPABASE CHECK FIX === */
(() => {
  "use strict";

  let lastSupabaseIssue = null;

  /* 1. Tangani false-positive .single() (PGRST116 = 0 baris / nama tersedia) & catat error asli */
  const origFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const url = typeof input === "string" ? input : (input && input.url) || "";
    const method = ((init && init.method) || (input && input.method) || "GET").toUpperCase();
    const isSupabaseRest = /supabase\.co\/rest\/v1\//i.test(url);

    const response = await origFetch(input, init);
    if (!isSupabaseRest) return response;

    if (method === "GET" && response.status === 406) {
      const cloned = response.clone();
      const bodyText = await cloned.text().catch(() => "");
      if (bodyText.includes("PGRST116") || bodyText.includes("0 rows")) {
        lastSupabaseIssue = null;
        return new Response("null", {
          status: 200,
          statusText: "OK",
          headers: { "Content-Type": "application/json" }
        });
      }
    }

    if (!response.ok) {
      const cloned = response.clone();
      const bodyText = await cloned.text().catch(() => "");
      const isUsernameDuplicate =
        response.status === 409 &&
        /username|nama_trader|trader_name/i.test(bodyText);

      if (isUsernameDuplicate) {
        lastSupabaseIssue = { type: "duplicate_username", status: response.status, detail: bodyText };
      } else {
        lastSupabaseIssue = { type: "db_error", status: response.status, detail: bodyText };
      }
    } else if (method === "POST" || method === "PATCH") {
      lastSupabaseIssue = null;
    }

    return response;
  };

  /* 2. Bersihkan pesan error otomatis saat mengetik & tampilkan penyebab asli bila bukan duplikat */
  function attachModalEnhancements() {
    const headings = Array.from(document.querySelectorAll("h1, h2, h3, div, p"));
    const titleEl = headings.find((el) =>
      (el.textContent || "").trim().includes("Buat Nama Trader Kamu")
    );
    if (!titleEl) return false;

    const modalCard = titleEl.closest("div[class], section, form") || titleEl.parentElement;
    if (!modalCard || modalCard.dataset.gfUsernameFixed === "1") return true;
    modalCard.dataset.gfUsernameFixed = "1";

    const inputEl = modalCard.querySelector("input");
    const statusEl = Array.from(modalCard.querySelectorAll("p, span, div")).find((el) => {
      if (el === titleEl || el.contains(inputEl)) return false;
      const txt = (el.textContent || "").trim();
      return (
        txt.includes("Nama trader sudah dipakai") ||
        el.id.toLowerCase().includes("error") ||
        el.id.toLowerCase().includes("msg") ||
        el.className.toLowerCase().includes("error")
      );
    });

    if (inputEl) {
      inputEl.addEventListener("input", () => {
        lastSupabaseIssue = null;
        if (statusEl) {
          const cur = (statusEl.textContent || "").trim();
          if (cur && !cur.includes("Menyimpan")) {
            statusEl.textContent = "";
          }
        }
      });
    }

    if (statusEl) {
      const observer = new MutationObserver(() => {
        const text = (statusEl.textContent || "").trim();
        if (
          text.includes("Nama trader sudah dipakai") &&
          lastSupabaseIssue &&
          lastSupabaseIssue.type === "db_error"
        ) {
          if (lastSupabaseIssue.status === 401 || lastSupabaseIssue.status === 403) {
            statusEl.textContent =
              "Izin simpan profil ditolak database (RLS Supabase). Periksa policy tabel profil.";
          } else {
            statusEl.textContent = `Gagal menyimpan nama (kode ${lastSupabaseIssue.status}). Coba lagi.`;
          }
        }
      });
      observer.observe(statusEl, { childList: true, characterData: true, subtree: true });
    }

    return true;
  }

  function boot() {
    if (attachModalEnhancements()) return;
    const domObserver = new MutationObserver(() => {
      if (attachModalEnhancements()) {
        domObserver.disconnect();
      }
    });
    if (document.body) {
      domObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
