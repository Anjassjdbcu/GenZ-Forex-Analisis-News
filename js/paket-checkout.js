(() => {
  "use strict";

  const MERCHANT_WALLET = "0xf58c530f18706a5963e07a1bf002caa5a2b20c0a";
  const PLANS = {
    pemula: { id: "pemula", name: "Paket Pemula", usdt: "1.64", idr: "Rp 30.000" },
    pro: { id: "pro", name: "Paket Pro", usdt: "16.30", idr: "Rp 300.000" },
    eksklusif: { id: "eksklusif", name: "Paket Eksklusif", usdt: "29.88", idr: "Rp 550.000" },
  };

  let activePlan = null;
  let sbClient = null;

  function getSupabaseConfig() {
    const cfg = window.APP_CONFIG?.supabase || {};
    return {
      url: String(cfg.url || "https://hirlvprzhpdypjuzfsta.supabase.co").replace(/\/+$/, ""),
      anonKey: String(cfg.anonKey || ""),
    };
  }

  function getSupabaseClient() {
    if (sbClient) return sbClient;
    if (window.supabaseClient) {
      sbClient = window.supabaseClient;
      return sbClient;
    }
    const { url, anonKey } = getSupabaseConfig();
    if (window.supabase?.createClient && url && anonKey) {
      sbClient = window.supabase.createClient(url, anonKey);
    }
    return sbClient;
  }

  async function resolveCurrentUser() {
    try {
      const client = getSupabaseClient();
      if (client?.auth) {
        const { data } = await client.auth.getSession();
        const session = data?.session;
        if (session?.user?.id) {
          return { userId: session.user.id, token: session.access_token || "" };
        }
      }
    } catch (_) {}

    if (window.currentUser?.id) return { userId: String(window.currentUser.id), token: "" };
    if (window.currentUser?.uid) return { userId: String(window.currentUser.uid), token: "" };

    try {
      const fbUser = window.firebase?.auth?.()?.currentUser;
      if (fbUser?.uid) return { userId: String(fbUser.uid), token: "" };
    } catch (_) {}

    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || "";
        if (!k.includes("auth-token") && !k.includes("user")) continue;
        const raw = localStorage.getItem(k);
        if (!raw || raw[0] !== "{") continue;
        const parsed = JSON.parse(raw);
        const uid = parsed?.user?.id || parsed?.currentSession?.user?.id || parsed?.id || parsed?.uid;
        const token = parsed?.access_token || parsed?.currentSession?.access_token || "";
        if (uid) return { userId: String(uid), token: String(token) };
      }
    } catch (_) {}

    return { userId: "", token: "" };
  }

  function copyText(text) {
    if (navigator.clipboard?.writeText) {
      return navigator.clipboard.writeText(text);
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    return Promise.resolve();
  }

  function setStatus(state, message) {
    const el = document.getElementById("gfPayStatus");
    if (!el) return;
    el.dataset.state = state || "";
    el.textContent = message || "";
  }

  function renderWalletQr() {
    const box = document.getElementById("gfPayQrBox");
    if (!box) return;

    const applySvg = () => {
      if (typeof window.qrcode !== "function") return false;
      const qr = window.qrcode(0, "M");
      qr.addData(MERCHANT_WALLET);
      qr.make();
      box.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 0, scalable: true });
      return true;
    };

    if (applySvg()) return;

    const fallbackUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=6&data=${encodeURIComponent(MERCHANT_WALLET)}`;
    box.innerHTML = `<img src="${fallbackUrl}" alt="QR Wallet USDT BEP20" crossorigin="anonymous" />`;

    if (!document.getElementById("gfQrLibScript")) {
      const s = document.createElement("script");
      s.id = "gfQrLibScript";
      s.src = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js";
      s.async = true;
      s.onload = () => {
        applySvg();
      };
      document.head.appendChild(s);
    }
  }

  function downloadWalletQr() {
    const box = document.getElementById("gfPayQrBox");
    if (!box) return;
    const svg = box.querySelector("svg");
    if (svg) {
      const xml = new XMLSerializer().serializeToString(svg);
      const svgBlob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        const size = 320;
        const pad = 24;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, pad, pad, size - pad * 2, size - pad * 2);
        URL.revokeObjectURL(url);
        const a = document.createElement("a");
        a.download = "QR-USDT-BEP20-GenZForex.png";
        a.href = canvas.toDataURL("image/png");
        a.click();
      };
      img.src = url;
      return;
    }
    const imgEl = box.querySelector("img");
    if (imgEl?.src) {
      window.open(imgEl.src, "_blank", "noopener");
    }
  }

  function ensureModal() {
    let backdrop = document.getElementById("gfPayBackdrop");
    if (backdrop) return backdrop;

    backdrop = document.createElement("div");
    backdrop.id = "gfPayBackdrop";
    backdrop.className = "gf-pay-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.innerHTML = `
      <div class="gf-pay-sheet">
        <div class="gf-pay-header">
          <h3 class="gf-pay-title" id="gfPayPlanName">Checkout Paket</h3>
          <button type="button" class="gf-pay-close" id="gfPayCloseBtn" aria-label="Tutup">&times;</button>
        </div>

        <div class="gf-pay-summary">
          <div>
            <div style="font-size:0.75rem;opacity:0.75;">Total Transfer (Jaringan BEP20)</div>
            <div class="gf-pay-usdt" id="gfPayUsdt">0.00 USDT</div>
          </div>
          <div class="gf-pay-idr" id="gfPayIdr">Rp 0</div>
        </div>

        <div class="gf-pay-box">
          <label class="gf-pay-label">1. Scan QR atau salin alamat USDT (BEP20):</label>
          <div class="gf-pay-qr-card">
            <div class="gf-pay-qr-box" id="gfPayQrBox" aria-label="QR Code Wallet USDT BEP20"></div>
            <div class="gf-pay-qr-meta">
              <span class="gf-pay-qr-hint">Scan via Wallet / Exchange<br>Jaringan: <strong>BNB Smart Chain (BEP20)</strong></span>
              <button type="button" class="gf-pay-qr-save" id="gfPaySaveQrBtn">Simpan QR</button>
            </div>
          </div>
          <div class="gf-pay-wallet-row" style="margin-top:8px;">
            <span class="gf-pay-wallet-text" id="gfPayWallet">${MERCHANT_WALLET}</span>
            <button type="button" class="gf-pay-copy-btn" id="gfPayCopyBtn">Salin</button>
          </div>
        </div>

        <div class="gf-pay-box">
          <label class="gf-pay-label" for="gfPayTxInput">2. Tempel Transaction Hash (TXID) bukti transfer:</label>
          <input
            type="text"
            id="gfPayTxInput"
            class="gf-pay-input"
            placeholder="0x..."
            autocomplete="off"
            spellcheck="false"
          />
        </div>

        <button type="button" class="gf-pay-submit" id="gfPaySubmitBtn">Verifikasi Pembayaran</button>
        <div class="gf-pay-status" id="gfPayStatus" aria-live="polite"></div>
      </div>
    `;
    document.body.appendChild(backdrop);

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeCheckout();
    });
    document.getElementById("gfPayCloseBtn")?.addEventListener("click", closeCheckout);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && backdrop.dataset.open === "true") closeCheckout();
    });

    document.getElementById("gfPayCopyBtn")?.addEventListener("click", async () => {
      const btn = document.getElementById("gfPayCopyBtn");
      await copyText(MERCHANT_WALLET);
      if (btn) {
        btn.textContent = "Tersalin";
        setTimeout(() => {
          btn.textContent = "Salin";
        }, 1800);
      }
    });

    document.getElementById("gfPaySaveQrBtn")?.addEventListener("click", downloadWalletQr);
    document.getElementById("gfPaySubmitBtn")?.addEventListener("click", handleVerifySubmit);
    renderWalletQr();
    return backdrop;
  }

  function openCheckout(planKey) {
    const plan = PLANS[planKey];
    if (!plan) return;
    activePlan = plan;

    const backdrop = ensureModal();
    const nameEl = document.getElementById("gfPayPlanName");
    const usdtEl = document.getElementById("gfPayUsdt");
    const idrEl = document.getElementById("gfPayIdr");
    const inputEl = document.getElementById("gfPayTxInput");

    if (nameEl) nameEl.textContent = `Aktivasi ${plan.name}`;
    if (usdtEl) usdtEl.textContent = `${plan.usdt} USDT`;
    if (idrEl) idrEl.textContent = `Setara ${plan.idr}`;
    if (inputEl) inputEl.value = "";
    setStatus("", "");

    backdrop.dataset.open = "true";
  }

  function closeCheckout() {
    const backdrop = document.getElementById("gfPayBackdrop");
    if (backdrop) backdrop.dataset.open = "false";
  }

  async function handleVerifySubmit() {
    if (!activePlan) return;
    const submitBtn = document.getElementById("gfPaySubmitBtn");
    const inputEl = document.getElementById("gfPayTxInput");
    const txHash = String(inputEl?.value || "").trim();

    if (!/^0x[a-fA-F0-9]{64}$/.test(txHash)) {
      setStatus("error", "TXID harus diawali 0x dan terdiri dari 66 karakter.");
      return;
    }

    const { userId, token } = await resolveCurrentUser();
    if (!userId) {
      setStatus("error", "Silakan login ke akun kamu terlebih dahulu sebelum verifikasi.");
      return;
    }

    const { url, anonKey } = getSupabaseConfig();
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Memverifikasi di BSC...";
    }
    setStatus("", "Mengecek transaksi di jaringan BNB Smart Chain...");

    try {
      const headers = { "Content-Type": "application/json" };
      if (anonKey) headers["apikey"] = anonKey;
      if (token || anonKey) headers["Authorization"] = `Bearer ${token || anonKey}`;

      const res = await fetch(`${url}/functions/v1/verify-payment`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          tx_hash: txHash,
          plan_id: activePlan.id,
          user_id: userId,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setStatus("error", data.message || "Verifikasi gagal. Periksa kembali TXID dan jaringan BEP20.");
        return;
      }

      setStatus("success", data.message || `Paket ${activePlan.name} berhasil diaktifkan!`);
      try {
        localStorage.setItem("gf_active_plan", activePlan.id);
        window.dispatchEvent(new CustomEvent("gfxc:plan-updated", { detail: { plan: activePlan.id } }));
      } catch (_) {}
      window.dispatchEvent(new CustomEvent("gf:plan-activated", { detail: { planId: activePlan.id } }));
    } catch (_) {
      setStatus("error", "Gagal terhubung ke server verifikasi. Coba beberapa saat lagi.");
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Verifikasi Pembayaran";
      }
    }
  }

  document.addEventListener(
    "click",
    (e) => {
      const target = e.target instanceof Element ? e.target.closest("[data-gf-select]") : null;
      if (!target) return;
      const key = String(target.getAttribute("data-gf-select") || "").trim().toLowerCase();
      if (!PLANS[key]) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      openCheckout(key);
    },
    true
  );

  window.openPaketCheckout = openCheckout;
})();
