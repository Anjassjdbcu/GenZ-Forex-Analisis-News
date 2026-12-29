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
        if (session?.user?.id && session?.access_token) {
          return { userId: String(session.user.id), token: String(session.access_token) };
        }
      }
    } catch (_) {}

    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || "";
        if (!k.startsWith("sb-") || !k.endsWith("-auth-token")) continue;
        const raw = localStorage.getItem(k);
        if (!raw || raw[0] !== "{") continue;
        const parsed = JSON.parse(raw);
        const uid = parsed?.user?.id || parsed?.currentSession?.user?.id || "";
        const token = parsed?.access_token || parsed?.currentSession?.access_token || "";
        if (uid && typeof token === "string" && token.split(".").length === 3) {
          return { userId: String(uid), token };
        }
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

  const _gfPayScriptEl =
    (typeof document !== "undefined" &&
      (document.currentScript || document.querySelector('script[src*="paket-checkout.js"]'))) ||
    null;
  const _gfPayWasmUrl =
    _gfPayScriptEl && _gfPayScriptEl.src
      ? new URL("payment-wasm-client.js", _gfPayScriptEl.src).href
      : "./js/payment-wasm-client.js";
  let _gfPayWasmClientPromise = null;

  function loadPayWasmClient() {
    if (!_gfPayWasmClientPromise) {
      _gfPayWasmClientPromise = import(_gfPayWasmUrl).catch(() => null);
    }
    return _gfPayWasmClientPromise;
  }

  function isHardPaymentError(status, code, message) {
    const c = String(code || "").toUpperCase();
    const m = String(message || "").toLowerCase();
    const hardCodes = [
      "TX_ALREADY_USED",
      "AMOUNT_INSUFFICIENT",
      "NO_MATCHING_TRANSFER",
      "DOWNGRADE_BLOCKED",
      "TX_FAILED",
      "INVALID_TX",
      "INVALID_PLAN",
      "MFA_REQUIRED",
      "OWNER_WALLET_MISSING",
    ];
    if (hardCodes.includes(c)) return true;
    if (status === 401 || status === 403 || status === 422) return true;
    return /sudah digunakan|sudah pernah|already used|sudah dipakai|nominal kurang|tidak cocok|reverted|gagal di jaringan|downgrade|wajib mfa|login ulang/.test(m);
  }

  function isRetryablePaymentResult(status, data) {
    const code = String((data && data.code) || "").toUpperCase();
    const message = String((data && data.message) || "");
    if (isHardPaymentError(status, code, message)) return false;
    if (data && data.retryable === true) return true;
    if (code === "WAIT_CONFIRMATIONS") return true;
    if (status === 202 || status === 409 || status === 429 || status === 502 || status === 503 || status === 504) {
      return true;
    }
    return /konfirmasi|belum ditemukan|belum masuk|pending|sedang sibuk|timeout|rate.?limit/i.test(message);
  }

  function sleepMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function handleVerifySubmit() {
    if (!activePlan) return;
    const submitBtn = document.getElementById("gfPaySubmitBtn");
    const inputEl = document.getElementById("gfPayTxInput");
    const rawTxHash = String(inputEl?.value || "").trim();

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Memvalidasi TXID...";
    }

    try {
      const wasmClient = await loadPayWasmClient();
      let txHash = rawTxHash;
      if (wasmClient && typeof wasmClient.precheckPayment === "function") {
        const pre = await wasmClient.precheckPayment(activePlan.id, rawTxHash);
        if (!pre.ok) {
          setStatus("error", pre.message || "TXID harus diawali 0x dan terdiri dari 66 karakter.");
          return;
        }
        txHash = pre.normalized_tx_hash || rawTxHash.toLowerCase();
      } else {
        if (!/^0x[a-fA-F0-9]{64}$/.test(rawTxHash)) {
          setStatus("error", "TXID harus diawali 0x dan terdiri dari 66 karakter.");
          return;
        }
        txHash = rawTxHash.toLowerCase();
      }

      const { userId, token } = await resolveCurrentUser();
      if (!userId || !token) {
        setStatus("error", "Sesi login tidak ditemukan atau sudah berakhir. Silakan login ulang sebelum verifikasi.");
        return;
      }

      const { url, anonKey } = getSupabaseConfig();
      const headers = { "Content-Type": "application/json" };
      if (anonKey) headers["apikey"] = anonKey;
      headers["Authorization"] = `Bearer ${token}`;

      const MAX_ATTEMPTS = 5;
      const RETRY_DELAY_MS = 3500;
      let res = null;
      let data = {};

      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        if (submitBtn) {
          submitBtn.textContent =
            attempt === 1 ? "Mengecek BSC..." : `Menunggu blok (${attempt}/${MAX_ATTEMPTS})...`;
        }
        setStatus(
          "",
          attempt === 1
            ? "Mengecek transaksi di jaringan BNB Smart Chain..."
            : `Menunggu konfirmasi blok BSC (percobaan ${attempt}/${MAX_ATTEMPTS})...`,
        );

        const vpCtrl = new AbortController();
        const vpTimer = setTimeout(() => vpCtrl.abort(), 16000);
        try {
          res = await fetch(`${url}/functions/v1/verify-payment`, {
            method: "POST",
            headers,
            signal: vpCtrl.signal,
            body: JSON.stringify({
              tx_hash: txHash,
              plan_id: activePlan.id,
            }),
          });
          data = await res.json().catch(() => ({}));
        } catch (_) {
          if (attempt < 2) {
            await sleepMs(1800);
            continue;
          }
          setStatus("error", "Gagal terhubung ke server verifikasi. Coba beberapa saat lagi.");
          return;
        } finally {
          clearTimeout(vpTimer);
        }

        if (res && res.ok && data && data.ok) {
          break;
        }

        if (attempt < MAX_ATTEMPTS && isRetryablePaymentResult(res ? res.status : 0, data)) {
          await sleepMs(RETRY_DELAY_MS);
          continue;
        }

        setStatus(
          "error",
          (data && data.message) || "Verifikasi gagal. Periksa kembali TXID dan jaringan BEP20.",
        );
        return;
      }

      if (!res || !res.ok || !data || !data.ok) {
        setStatus(
          "error",
          (data && data.message) || "Konfirmasi blok belum cukup. Tunggu sebentar lalu coba lagi.",
        );
        return;
      }

      const entitlement =
        wasmClient && typeof wasmClient.getPlanEntitlementSnapshot === "function"
          ? wasmClient.getPlanEntitlementSnapshot(activePlan.id, data.expires_at)
          : null;

      setStatus("success", data.message || `Paket ${activePlan.name} berhasil diaktifkan!`);
      try {
        localStorage.setItem("gf_active_plan", activePlan.id);
        window.dispatchEvent(
          new CustomEvent("gfxc:plan-updated", {
            detail: { plan: activePlan.id, expiresAt: data.expires_at || null, entitlement },
          }),
        );
      } catch (_) {}
      window.dispatchEvent(
        new CustomEvent("gf:plan-activated", {
          detail: { planId: activePlan.id, expiresAt: data.expires_at || null, entitlement },
        }),
      );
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
