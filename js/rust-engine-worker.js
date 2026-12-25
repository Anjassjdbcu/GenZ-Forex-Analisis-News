import init, {
  engine_version,
  analyze_market_json,
  calculate_lot_json,
  resample_candles_json,
} from "../wasm/gfxc_wasm.js";

let readyPromise = null;

function ensureReady() {
  if (!readyPromise) {
    readyPromise = init().then(() => engine_version());
  }
  return readyPromise;
}

self.onmessage = async (event) => {
  const { id, action, payload } = event.data || {};
  try {
    const version = await ensureReady();
    let result = null;

    if (action === "warmup") {
      result = { version };
    } else if (action === "analyze") {
      const candlesJson = JSON.stringify(payload?.candles || []);
      const configJson = JSON.stringify(payload?.config || {});
      result = JSON.parse(analyze_market_json(candlesJson, configJson));
    } else if (action === "calculateLot") {
      result = JSON.parse(calculate_lot_json(JSON.stringify(payload || {})));
    } else if (action === "resample") {
      const candlesJson = JSON.stringify(payload?.candles || []);
      const bucket = Number(payload?.bucketSeconds) || 0;
      result = JSON.parse(resample_candles_json(candlesJson, bucket));
    } else {
      throw new Error(`Aksi Rust engine tidak dikenal: ${action}`);
    }

    self.postMessage({ id, ok: true, result });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      fallback: true,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
