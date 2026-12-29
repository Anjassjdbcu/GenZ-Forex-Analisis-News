use gfxc_core::profile::{profile_storage_keys, resolve_profile_view, ProfileResolveInput};
use gfxc_core::payment::{precheck_checkout, verify_bep20_receipt, ReceiptVerifyInput};
use gfxc_core::{
    analyze_market, calculate_lot, resample_candles, AnalysisConfig, Candle, LotRequest,
};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn engine_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[wasm_bindgen]
pub fn analyze_market_json(candles_json: &str, config_json: &str) -> Result<String, JsValue> {
    let candles: Vec<Candle> = serde_json::from_str(candles_json)
        .map_err(|e| JsValue::from_str(&format!("Data candle tidak valid: {e}")))?;

    let cfg: AnalysisConfig = if config_json.trim().is_empty() {
        AnalysisConfig::default()
    } else {
        serde_json::from_str(config_json)
            .map_err(|e| JsValue::from_str(&format!("Config tidak valid: {e}")))?
    };

    let result = analyze_market(&candles, &cfg);
    serde_json::to_string(&result)
        .map_err(|e| JsValue::from_str(&format!("Gagal serialisasi hasil: {e}")))
}

#[wasm_bindgen]
pub fn calculate_lot_json(req_json: &str) -> Result<String, JsValue> {
    let req: LotRequest = serde_json::from_str(req_json)
        .map_err(|e| JsValue::from_str(&format!("Input lot tidak valid: {e}")))?;

    let result = calculate_lot(&req).map_err(|e| JsValue::from_str(&e))?;
    serde_json::to_string(&result)
        .map_err(|e| JsValue::from_str(&format!("Gagal serialisasi hasil lot: {e}")))
}

#[wasm_bindgen]
pub fn resample_candles_json(candles_json: &str, bucket_seconds: u32) -> Result<String, JsValue> {
    let candles: Vec<Candle> = serde_json::from_str(candles_json)
        .map_err(|e| JsValue::from_str(&format!("Data candle tidak valid: {e}")))?;

    let out = resample_candles(&candles, bucket_seconds as i64);
    serde_json::to_string(&out)
        .map_err(|e| JsValue::from_str(&format!("Gagal serialisasi candle: {e}")))
}

#[wasm_bindgen]
pub fn payment_precheck_json(plan: &str, tx_hash: &str) -> Result<String, JsValue> {
    let result = precheck_checkout(plan, tx_hash);
    serde_json::to_string(&result)
        .map_err(|e| JsValue::from_str(&format!("Gagal serialisasi precheck payment: {e}")))
}

#[wasm_bindgen]
pub fn verify_bep20_receipt_json(input_json: &str) -> Result<String, JsValue> {
    let input: ReceiptVerifyInput = serde_json::from_str(input_json)
        .map_err(|e| JsValue::from_str(&format!("Input receipt BSC tidak valid: {e}")))?;
    let result = verify_bep20_receipt(&input);
    serde_json::to_string(&result)
        .map_err(|e| JsValue::from_str(&format!("Gagal serialisasi verifikasi receipt: {e}")))
}

#[wasm_bindgen]
pub fn resolve_profile_view_json(input_json: &str) -> Result<String, JsValue> {
    let input: ProfileResolveInput = serde_json::from_str(input_json)
        .map_err(|e| JsValue::from_str(&format!("Input profil tidak valid: {e}")))?;
    let result = resolve_profile_view(&input);
    serde_json::to_string(&result)
        .map_err(|e| JsValue::from_str(&format!("Gagal serialisasi profil: {e}")))
}

#[wasm_bindgen]
pub fn profile_storage_keys_json() -> Result<String, JsValue> {
    serde_json::to_string(profile_storage_keys())
        .map_err(|e| JsValue::from_str(&format!("Gagal serialisasi key profil: {e}")))
}
