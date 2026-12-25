(() => {
  "use strict";

  const SCRIPT_SRC = document.currentScript?.src || new URL("./js/rust-engine-bridge.js", document.baseURI).href;
  const WORKER_URL = new URL("./rust-engine-worker.js", SCRIPT_SRC).href;

  let worker = null;
  let seq = 0;
  let disabled = false;
  const pending = new Map();

  function failAll(reason) {
    for (const [, entry] of pending) {
      clearTimeout(entry.timer);
      entry.resolve({ ok: false, fallback: true, error: reason });
    }
    pending.clear();
  }

  function getWorker() {
    if (disabled || typeof Worker === "undefined") return null;
    if (worker) return worker;

    try {
      worker = new Worker(WORKER_URL, { type: "module" });
      worker.onmessage = (event) => {
        const msg = event.data || {};
        const entry = pending.get(msg.id);
        if (!entry) return;
        clearTimeout(entry.timer);
        pending.delete(msg.id);
        entry.resolve(msg);
      };
      worker.onerror = (err) => {
        disabled = true;
        worker = null;
        failAll(err?.message || "Rust WASM worker gagal dimuat.");
      };
      return worker;
    } catch (err) {
      disabled = true;
      return null;
    }
  }

  function call(action, payload, timeoutMs = 8000) {
    const w = getWorker();
    if (!w) {
      return Promise.resolve({ ok: false, fallback: true, error: "Web Worker tidak tersedia." });
    }

    return new Promise((resolve) => {
      const id = ++seq;
      const timer = setTimeout(() => {
        pending.delete(id);
        resolve({ ok: false, fallback: true, error: `Timeout aksi ${action}.` });
      }, timeoutMs);

      pending.set(id, { resolve, timer });
      w.postMessage({ id, action, payload });
    });
  }

  window.GFXCRustEngine = {
    isAvailable: () => !disabled && typeof Worker !== "undefined",
    warmup: () => call("warmup", null, 12000),
    analyzeMarket: (candles, config = {}) => call("analyze", { candles, config }),
    calculateLot: (req) => call("calculateLot", req),
    resampleCandles: (candles, bucketSeconds) => call("resample", { candles, bucketSeconds }),
  };
})();
