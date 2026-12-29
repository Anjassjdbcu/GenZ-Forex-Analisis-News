// GenZ Forex — Lazy Rust WASM Payment Client (dengan fallback JS deterministik)
const TX_RE = /^0x[a-f0-9]{64}$/;
const PLAN_SPECS = Object.freeze({
  pemula: {
    priceCents: 164,
    expectedWei: "1640000000000000000",
    tier: "pemula",
    chart_unlocked: true,
    scanner_enabled: false,
    scanner_mode: "locked",
    allowed_patterns: [],
  },
  pro: {
    priceCents: 1630,
    expectedWei: "16300000000000000000",
    tier: "pro",
    chart_unlocked: true,
    scanner_enabled: true,
    scanner_mode: "standard",
    allowed_patterns: ["SNR", "SND"],
  },
  eksklusif: {
    priceCents: 2988,
    expectedWei: "29880000000000000000",
    tier: "eksklusif",
    chart_unlocked: true,
    scanner_enabled: true,
    scanner_mode: "fast",
    allowed_patterns: ["FVG", "SNR", "SND", "+OB", "-OB", "RBS", "SBR", "BOS", "CHoCH"],
  },
});

let wasmPromise = null;
let wasmModule = null;

export function loadPaymentWasm() {
  if (wasmModule) return Promise.resolve(wasmModule);
  if (!wasmPromise) {
    wasmPromise = (async () => {
      try {
        const modUrl = new URL("../wasm/gfxc_wasm.js", import.meta.url).href;
        const mod = await import(modUrl);
        if (typeof mod.default === "function") {
          await mod.default();
        }
        if (typeof mod.payment_precheck_json === "function") {
          wasmModule = mod;
          return mod;
        }
      } catch (_) {
        // Fallback ke validator JS murni bila .wasm belum ter-rebuild / jaringan lambat.
      }
      return null;
    })();
  }
  return wasmPromise;
}

export async function precheckPayment(planRaw, txHashRaw) {
  const plan = String(planRaw || "").trim().toLowerCase();
  const txHash = String(txHashRaw || "").trim();

  const mod = await loadPaymentWasm();
  if (mod && typeof mod.payment_precheck_json === "function") {
    try {
      const parsed = JSON.parse(mod.payment_precheck_json(plan, txHash));
      if (parsed && typeof parsed.ok === "boolean") {
        return { ...parsed, engine: "rust-wasm" };
      }
    } catch (_) {}
  }

  const spec = PLAN_SPECS[plan];
  if (!spec) {
    return {
      ok: false,
      code: "INVALID_PLAN",
      message: "Paket tidak dikenali.",
      engine: "js-fallback",
    };
  }
  const normalized = txHash.toLowerCase();
  if (!TX_RE.test(normalized)) {
    return {
      ok: false,
      code: "INVALID_TX",
      message: "TXID wajib diawali 0x dan terdiri dari 66 karakter.",
      engine: "js-fallback",
    };
  }
  return {
    ok: true,
    code: "PRECHECK_OK",
    normalized_tx_hash: normalized,
    expected_wei: spec.expectedWei,
    engine: "js-fallback",
  };
}

export function getPlanEntitlementSnapshot(planRaw, expiresAtIsoOrMs) {
  const plan = String(planRaw || "").trim().toLowerCase();
  const spec = PLAN_SPECS[plan];
  if (!spec) return null;
  let expiresAtMs = 0;
  if (typeof expiresAtIsoOrMs === "number" && Number.isFinite(expiresAtIsoOrMs)) {
    expiresAtMs = expiresAtIsoOrMs;
  } else if (expiresAtIsoOrMs) {
    const parsed = Date.parse(String(expiresAtIsoOrMs));
    if (Number.isFinite(parsed)) expiresAtMs = parsed;
  }
  return {
    tier: spec.tier,
    chart_unlocked: spec.chart_unlocked,
    scanner_enabled: spec.scanner_enabled,
    scanner_mode: spec.scanner_mode,
    allowed_patterns: spec.allowed_patterns.slice(),
    expires_at_ms: expiresAtMs,
  };
}
