use serde::{Deserialize, Serialize};
use std::cmp::Ordering;

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct Candle {
    pub time: i64,
    pub open: f64,
    pub high: f64,
    pub low: f64,
    pub close: f64,
    #[serde(default)]
    pub volume: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SnrZone {
    pub kind: String,
    pub level: f64,
    pub min_price: f64,
    pub max_price: f64,
    pub touches: usize,
    pub flipped: bool,
    pub last_time: i64,
    pub distance_bps: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FvgZone {
    pub kind: String,
    pub bottom: f64,
    pub top: f64,
    pub mid: f64,
    pub gap_bps: f64,
    pub time: i64,
    pub mitigated: bool,
    pub filled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct AnalysisConfig {
    pub left: usize,
    pub right: usize,
    pub snr_tolerance_bps: f64,
    pub min_fvg_bps: f64,
    pub max_snr_zones: usize,
    pub max_fvg_zones: usize,
    pub ema_fast: usize,
    pub ema_slow: usize,
}

impl Default for AnalysisConfig {
    fn default() -> Self {
        Self {
            left: 3,
            right: 3,
            snr_tolerance_bps: 15.0,
            min_fvg_bps: 5.0,
            max_snr_zones: 8,
            max_fvg_zones: 10,
            ema_fast: 20,
            ema_slow: 50,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AnalysisResult {
    pub candle_count: usize,
    pub last_close: f64,
    pub ema_fast: Option<f64>,
    pub ema_slow: Option<f64>,
    pub trend_bias: String,
    pub snr_zones: Vec<SnrZone>,
    pub fvg_zones: Vec<FvgZone>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LotRequest {
    pub balance: f64,
    pub risk_percent: f64,
    pub entry_price: f64,
    pub stop_loss: f64,
    #[serde(default)]
    pub take_profit: Option<f64>,
    #[serde(default = "default_contract_size")]
    pub contract_size: f64,
    #[serde(default = "default_lot_step")]
    pub lot_step: f64,
    #[serde(default = "default_min_lot")]
    pub min_lot: f64,
    #[serde(default = "default_max_lot")]
    pub max_lot: f64,
}

fn default_contract_size() -> f64 {
    100.0
}
fn default_lot_step() -> f64 {
    0.01
}
fn default_min_lot() -> f64 {
    0.01
}
fn default_max_lot() -> f64 {
    100.0
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LotResult {
    pub direction: String,
    pub lots: f64,
    pub raw_lot: f64,
    pub target_risk_amount: f64,
    pub actual_risk_amount: f64,
    pub sl_distance: f64,
    pub below_min_lot: bool,
    pub rr_ratio: Option<f64>,
    pub potential_profit: Option<f64>,
}

#[derive(Debug, Clone)]
struct PivotCluster {
    avg: f64,
    min_price: f64,
    max_price: f64,
    touches: usize,
    last_time: i64,
    high_pivots: usize,
    low_pivots: usize,
}

fn round_dp(val: f64, dp: i32) -> f64 {
    let factor = 10_f64.powi(dp);
    (val * factor).round() / factor
}

pub fn normalize_candles(raw: &[Candle]) -> Vec<Candle> {
    let mut valid: Vec<Candle> = raw
        .iter()
        .copied()
        .filter(|c| {
            c.time >= 0
                && c.open.is_finite()
                && c.high.is_finite()
                && c.low.is_finite()
                && c.close.is_finite()
                && c.high >= c.low
        })
        .collect();

    valid.sort_by_key(|c| c.time);

    let mut out: Vec<Candle> = Vec::with_capacity(valid.len());
    for c in valid {
        if let Some(last) = out.last_mut() {
            if last.time == c.time {
                *last = c;
                continue;
            }
        }
        out.push(c);
    }
    out
}

pub fn ema(values: &[f64], period: usize) -> Option<f64> {
    if values.len() < period || period == 0 {
        return None;
    }
    let k = 2.0 / (period as f64 + 1.0);
    let mut acc = values[0];
    for &v in &values[1..] {
        acc = v * k + acc * (1.0 - k);
    }
    Some(acc)
}

pub fn detect_snr(
    candles: &[Candle],
    left: usize,
    right: usize,
    tolerance_bps: f64,
    max_zones: usize,
) -> Vec<SnrZone> {
    let left = left.max(1);
    let right = right.max(1);
    let n = candles.len();
    if max_zones == 0 || n < left.saturating_add(right).saturating_add(1) {
        return Vec::new();
    }

    let last_close = candles[n - 1].close;
    let tol_ratio = tolerance_bps.max(1.0) / 10_000.0;
    let mut clusters: Vec<PivotCluster> = Vec::new();

    let mut add_pivot = |price: f64, ts: i64, is_high: bool| {
        if !price.is_finite() || price <= 0.0 {
            return;
        }
        for cl in &mut clusters {
            let tol = cl.avg * tol_ratio;
            if (price - cl.avg).abs() <= tol {
                let next_cnt = cl.touches + 1;
                cl.avg = (cl.avg * cl.touches as f64 + price) / next_cnt as f64;
                cl.min_price = cl.min_price.min(price);
                cl.max_price = cl.max_price.max(price);
                cl.touches = next_cnt;
                cl.last_time = cl.last_time.max(ts);
                if is_high {
                    cl.high_pivots += 1;
                } else {
                    cl.low_pivots += 1;
                }
                return;
            }
        }
        clusters.push(PivotCluster {
            avg: price,
            min_price: price,
            max_price: price,
            touches: 1,
            last_time: ts,
            high_pivots: usize::from(is_high),
            low_pivots: usize::from(!is_high),
        });
    };

    for i in left..(n - right) {
        let hi = candles[i].high;
        let lo = candles[i].low;

        let is_sh = ((i - left)..i).all(|j| hi >= candles[j].high)
            && ((i + 1)..=(i + right)).all(|j| hi > candles[j].high);
        let is_sl = ((i - left)..i).all(|j| lo <= candles[j].low)
            && ((i + 1)..=(i + right)).all(|j| lo < candles[j].low);

        if is_sh {
            add_pivot(hi, candles[i].time, true);
        }
        if is_sl {
            add_pivot(lo, candles[i].time, false);
        }
    }

    let ref_close = last_close.abs().max(1e-9);
    let mut zones: Vec<SnrZone> = clusters
        .into_iter()
        .map(|cl| {
            let is_res = cl.avg >= last_close;
            let flipped = (cl.high_pivots > 0 && cl.low_pivots > 0)
                || (is_res && cl.low_pivots > cl.high_pivots)
                || (!is_res && cl.high_pivots > cl.low_pivots);
            let dist_bps = (cl.avg - last_close).abs() / ref_close * 10_000.0;

            SnrZone {
                kind: if is_res { "resistance" } else { "support" }.to_string(),
                level: round_dp(cl.avg, 6),
                min_price: round_dp(cl.min_price, 6),
                max_price: round_dp(cl.max_price, 6),
                touches: cl.touches,
                flipped,
                last_time: cl.last_time,
                distance_bps: round_dp(dist_bps, 2),
            }
        })
        .collect();

    zones.sort_by(|a, b| {
        b.touches.cmp(&a.touches).then_with(|| {
            a.distance_bps
                .partial_cmp(&b.distance_bps)
                .unwrap_or(Ordering::Equal)
        })
    });
    zones.truncate(max_zones);
    zones
}

pub fn detect_fvg(candles: &[Candle], min_gap_bps: f64, max_zones: usize) -> Vec<FvgZone> {
    let n = candles.len();
    if max_zones == 0 || n < 3 {
        return Vec::new();
    }

    let min_bps = min_gap_bps.max(0.0);
    let mut zones: Vec<FvgZone> = Vec::new();

    for i in 2..n {
        let c0 = candles[i - 2];
        let c1 = candles[i - 1];
        let c2 = candles[i];
        let ref_price = c1.close.abs().max(1e-9);

        if c2.low > c0.high {
            let bottom = c0.high;
            let top = c2.low;
            let gap_bps = (top - bottom) / ref_price * 10_000.0;
            if gap_bps >= min_bps {
                let mitigated = ((i + 1)..n).any(|j| candles[j].low <= top);
                let filled = ((i + 1)..n).any(|j| candles[j].low <= bottom);
                zones.push(FvgZone {
                    kind: "bullish".to_string(),
                    bottom: round_dp(bottom, 6),
                    top: round_dp(top, 6),
                    mid: round_dp((bottom + top) * 0.5, 6),
                    gap_bps: round_dp(gap_bps, 2),
                    time: c1.time,
                    mitigated,
                    filled,
                });
            }
        } else if c0.low > c2.high {
            let bottom = c2.high;
            let top = c0.low;
            let gap_bps = (top - bottom) / ref_price * 10_000.0;
            if gap_bps >= min_bps {
                let mitigated = ((i + 1)..n).any(|j| candles[j].high >= bottom);
                let filled = ((i + 1)..n).any(|j| candles[j].high >= top);
                zones.push(FvgZone {
                    kind: "bearish".to_string(),
                    bottom: round_dp(bottom, 6),
                    top: round_dp(top, 6),
                    mid: round_dp((bottom + top) * 0.5, 6),
                    gap_bps: round_dp(gap_bps, 2),
                    time: c1.time,
                    mitigated,
                    filled,
                });
            }
        }
    }

    // Prioritaskan FVG yang belum terisi penuh, lalu yang paling baru
    zones.sort_by(|a, b| a.filled.cmp(&b.filled).then_with(|| b.time.cmp(&a.time)));
    zones.truncate(max_zones);
    zones
}

pub fn analyze_market(raw: &[Candle], cfg: &AnalysisConfig) -> AnalysisResult {
    let candles = normalize_candles(raw);
    if candles.is_empty() {
        return AnalysisResult {
            candle_count: 0,
            last_close: 0.0,
            ema_fast: None,
            ema_slow: None,
            trend_bias: "NETRAL".to_string(),
            snr_zones: Vec::new(),
            fvg_zones: Vec::new(),
        };
    }

    let last_close = candles[candles.len() - 1].close;
    let closes: Vec<f64> = candles.iter().map(|c| c.close).collect();
    let ef = ema(&closes, cfg.ema_fast).map(|v| round_dp(v, 6));
    let es = ema(&closes, cfg.ema_slow).map(|v| round_dp(v, 6));

    let trend_bias = match (ef, es) {
        (Some(fast), Some(slow)) => {
            let spread_bps = (fast - slow) / slow.abs().max(1e-9) * 10_000.0;
            if spread_bps > 5.0 {
                "BULLISH"
            } else if spread_bps < -5.0 {
                "BEARISH"
            } else {
                "NETRAL"
            }
        }
        _ => "NETRAL",
    }
    .to_string();

    let snr_zones = detect_snr(
        &candles,
        cfg.left,
        cfg.right,
        cfg.snr_tolerance_bps,
        cfg.max_snr_zones,
    );
    let fvg_zones = detect_fvg(&candles, cfg.min_fvg_bps, cfg.max_fvg_zones);

    AnalysisResult {
        candle_count: candles.len(),
        last_close: round_dp(last_close, 6),
        ema_fast: ef,
        ema_slow: es,
        trend_bias,
        snr_zones,
        fvg_zones,
    }
}

pub fn calculate_lot(req: &LotRequest) -> Result<LotResult, String> {
    if !req.balance.is_finite() || req.balance <= 0.0 {
        return Err("Balance harus berupa angka lebih dari 0.".to_string());
    }
    if !req.risk_percent.is_finite() || req.risk_percent <= 0.0 || req.risk_percent > 100.0 {
        return Err("Risk percent harus di antara 0 dan 100.".to_string());
    }
    if !req.entry_price.is_finite()
        || !req.stop_loss.is_finite()
        || req.entry_price <= 0.0
        || req.stop_loss <= 0.0
    {
        return Err("Entry dan Stop Loss harus berupa angka lebih dari 0.".to_string());
    }
    if !req.contract_size.is_finite() || req.contract_size <= 0.0 {
        return Err("Contract size harus lebih dari 0.".to_string());
    }
    if !req.lot_step.is_finite() || req.lot_step <= 0.0 {
        return Err("Lot step harus lebih dari 0.".to_string());
    }

    let sl_distance = (req.entry_price - req.stop_loss).abs();
    if sl_distance <= 1e-12 {
        return Err("Entry dan Stop Loss tidak boleh sama.".to_string());
    }

    let min_lot = if req.min_lot.is_finite() && req.min_lot > 0.0 {
        req.min_lot
    } else {
        0.01
    };
    let max_lot = if req.max_lot.is_finite() && req.max_lot > 0.0 {
        req.max_lot
    } else {
        100.0
    };

    let target_risk = req.balance * (req.risk_percent / 100.0);
    let raw_lot = target_risk / (sl_distance * req.contract_size);
    let steps = ((raw_lot + 1e-12) / req.lot_step).floor().max(0.0);
    let lots = round_dp((steps * req.lot_step).min(max_lot), 6);
    let below_min_lot = lots + 1e-12 < min_lot;
    let actual_risk = lots * sl_distance * req.contract_size;

    let is_buy = req.entry_price > req.stop_loss;
    let (rr_ratio, potential_profit) = match req.take_profit {
        Some(tp) if tp.is_finite() && ((is_buy && tp > req.entry_price) || (!is_buy && tp < req.entry_price)) => {
            let tp_dist = (tp - req.entry_price).abs();
            let rr = tp_dist / sl_distance;
            let profit = lots * tp_dist * req.contract_size;
            (Some(round_dp(rr, 2)), Some(round_dp(profit, 2)))
        }
        _ => (None, None),
    };

    Ok(LotResult {
        direction: if is_buy { "BUY" } else { "SELL" }.to_string(),
        lots,
        raw_lot: round_dp(raw_lot, 6),
        target_risk_amount: round_dp(target_risk, 2),
        actual_risk_amount: round_dp(actual_risk, 2),
        sl_distance: round_dp(sl_distance, 6),
        below_min_lot,
        rr_ratio,
        potential_profit,
    })
}

pub fn resample_candles(raw: &[Candle], bucket_seconds: i64) -> Vec<Candle> {
    let candles = normalize_candles(raw);
    if candles.is_empty() || bucket_seconds <= 0 {
        return candles;
    }

    let is_ms = candles[0].time > 10_000_000_000;
    let step = if is_ms {
        bucket_seconds.saturating_mul(1000)
    } else {
        bucket_seconds
    };
    if step <= 0 {
        return candles;
    }

    let mut out: Vec<Candle> = Vec::new();
    for c in candles {
        let bucket = (c.time / step) * step;
        if let Some(last) = out.last_mut() {
            if last.time == bucket {
                last.high = last.high.max(c.high);
                last.low = last.low.min(c.low);
                last.close = c.close;
                last.volume += if c.volume.is_finite() { c.volume } else { 0.0 };
                continue;
            }
        }
        out.push(Candle {
            time: bucket,
            open: c.open,
            high: c.high,
            low: c.low,
            close: c.close,
            volume: if c.volume.is_finite() { c.volume } else { 0.0 },
        });
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_candles() -> Vec<Candle> {
        vec![
            Candle { time: 0, open: 2650.0, high: 2652.0, low: 2649.0, close: 2651.0, volume: 10.0 },
            Candle { time: 300, open: 2651.0, high: 2655.0, low: 2650.0, close: 2654.0, volume: 12.0 },
            Candle { time: 600, open: 2654.0, high: 2662.0, low: 2653.5, close: 2661.0, volume: 20.0 },
            Candle { time: 900, open: 2661.0, high: 2666.0, low: 2660.0, close: 2665.0, volume: 18.0 },
            Candle { time: 1200, open: 2665.0, high: 2667.0, low: 2663.0, close: 2664.0, volume: 15.0 },
            Candle { time: 1500, open: 2664.0, high: 2665.0, low: 2658.0, close: 2659.0, volume: 14.0 },
            Candle { time: 1800, open: 2659.0, high: 2660.0, low: 2654.0, close: 2655.0, volume: 11.0 },
            Candle { time: 2100, open: 2655.0, high: 2658.0, low: 2653.0, close: 2657.0, volume: 16.0 },
            Candle { time: 2400, open: 2657.0, high: 2665.0, low: 2656.5, close: 2664.0, volume: 19.0 },
            Candle { time: 2700, open: 2664.0, high: 2667.5, low: 2663.0, close: 2666.0, volume: 22.0 },
            Candle { time: 3000, open: 2666.0, high: 2666.5, low: 2661.0, close: 2662.0, volume: 13.0 },
            Candle { time: 3300, open: 2662.0, high: 2663.0, low: 2659.0, close: 2660.0, volume: 10.0 },
        ]
    }

    #[test]
    fn test_snr_and_fvg() {
        let cfg = AnalysisConfig {
            left: 2,
            right: 2,
            snr_tolerance_bps: 15.0,
            min_fvg_bps: 3.0,
            ..Default::default()
        };
        let res = analyze_market(&sample_candles(), &cfg);
        assert_eq!(res.candle_count, 12);
        assert!(!res.snr_zones.is_empty());
        assert!(!res.fvg_zones.is_empty());
        assert_eq!(res.snr_zones[0].kind, "resistance");
        assert_eq!(res.snr_zones[0].touches, 2);
    }

    #[test]
    fn test_lot_xau_btc_eur() {
        let xau = calculate_lot(&LotRequest {
            balance: 1000.0,
            risk_percent: 1.0,
            entry_price: 2650.0,
            stop_loss: 2645.0,
            take_profit: Some(2665.0),
            contract_size: 100.0,
            lot_step: 0.01,
            min_lot: 0.01,
            max_lot: 100.0,
        })
        .unwrap();
        assert!((xau.lots - 0.02).abs() < 1e-6);
        assert_eq!(xau.rr_ratio, Some(3.0));

        let btc = calculate_lot(&LotRequest {
            balance: 1000.0,
            risk_percent: 2.0,
            entry_price: 95000.0,
            stop_loss: 94000.0,
            take_profit: Some(98000.0),
            contract_size: 1.0,
            lot_step: 0.01,
            min_lot: 0.01,
            max_lot: 100.0,
        })
        .unwrap();
        assert!((btc.lots - 0.02).abs() < 1e-6);

        let eur = calculate_lot(&LotRequest {
            balance: 1000.0,
            risk_percent: 1.0,
            entry_price: 1.0850,
            stop_loss: 1.0830,
            take_profit: Some(1.0900),
            contract_size: 100_000.0,
            lot_step: 0.01,
            min_lot: 0.01,
            max_lot: 100.0,
        })
        .unwrap();
        assert!((eur.lots - 0.05).abs() < 1e-6);
    }

    #[test]
    fn test_resample_m5_to_h1() {
        let h1 = resample_candles(&sample_candles(), 3600);
        assert_eq!(h1.len(), 1);
        assert_eq!(h1[0].time, 0);
        assert!((h1[0].open - 2650.0).abs() < 1e-6);
        assert!((h1[0].high - 2667.5).abs() < 1e-6);
        assert!((h1[0].low - 2649.0).abs() < 1e-6);
        assert!((h1[0].close - 2660.0).abs() < 1e-6);
        assert!((h1[0].volume - 180.0).abs() < 1e-6);
    }
}

pub mod tier_copy;

pub mod payment;
pub mod profile;
