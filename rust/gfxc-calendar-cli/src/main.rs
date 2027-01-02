use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{BTreeSet, HashMap};
use std::io::{self, Read};

#[derive(Debug, Clone, Deserialize)]
struct CalendarPipelineInput {
    target_iso_date: String,
    target_day_name: String,
    target_date_full: String,
    target_day_key: String,
    #[serde(default)]
    strict_one_day: bool,
    #[serde(default)]
    events: Vec<RawCalendarEvent>,
}

#[derive(Debug, Clone, Deserialize)]
struct RawCalendarEvent {
    #[serde(default)]
    sort_ts: i64,
    #[serde(default)]
    event_iso_date: String,
    #[serde(default)]
    day_name: String,
    #[serde(default)]
    date_full: String,
    #[serde(default)]
    day_key: String,
    #[serde(default)]
    time_wib: String,
    #[serde(default)]
    currency: String,
    #[serde(default)]
    impact: String,
    #[serde(default)]
    title: String,
    #[serde(default)]
    actual: Value,
    #[serde(default)]
    forecast: Value,
    #[serde(default)]
    previous: Value,
    #[serde(default)]
    has_unit: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct NormalizedEvent {
    id: String,
    sort_ts: i64,
    day_name: String,
    date_full: String,
    day_key: String,
    time_wib: String,
    currency: String,
    impact: String,
    title: String,
    actual: String,
    forecast: String,
    previous: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct CalendarEngineStats {
    raw_count: usize,
    accepted_count: usize,
    dropped_empty: usize,
    dropped_holiday: usize,
    dropped_off_day: usize,
    dropped_duplicate: usize,
    high_count: usize,
    medium_count: usize,
    low_count: usize,
    released_count: usize,
    pending_count: usize,
    currencies: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct CalendarPipelineOutput {
    engine: String,
    events: Vec<NormalizedEvent>,
    stats: CalendarEngineStats,
}

fn fnv1a_64(input: &str) -> u64 {
    let mut hash: u64 = 0xcbf29ce484222325;
    for &b in input.as_bytes() {
        hash ^= b as u64;
        hash = hash.wrapping_mul(0x100000001b3);
    }
    hash
}

fn collapse_ws(raw: &str) -> String {
    raw.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn value_to_clean_str(val: &Value) -> Option<String> {
    match val {
        Value::Null | Value::Bool(_) | Value::Array(_) | Value::Object(_) => None,
        Value::Number(n) => Some(n.to_string()),
        Value::String(s) => {
            let t = s.trim();
            if t.is_empty()
                || t.eq_ignore_ascii_case("null")
                || t.eq_ignore_ascii_case("none")
                || t == "-"
            {
                None
            } else {
                Some(t.to_string())
            }
        }
    }
}

fn normalize_currency(raw: &str) -> String {
    let clean = raw.trim().to_ascii_uppercase();
    match clean.as_str() {
        "UNITED STATES" | "US" | "USA" => "USD".to_string(),
        "EURO AREA" | "EUROZONE" | "EUROPEAN UNION" | "EU" | "GERMANY" | "DE" | "FRANCE" | "FR"
        | "ITALY" | "SPAIN" => "EUR".to_string(),
        "UNITED KINGDOM" | "UK" | "GB" | "GREAT BRITAIN" => "GBP".to_string(),
        "JAPAN" | "JP" => "JPY".to_string(),
        "AUSTRALIA" | "AU" => "AUD".to_string(),
        "CANADA" | "CA" => "CAD".to_string(),
        "SWITZERLAND" | "CH" => "CHF".to_string(),
        "NEW ZEALAND" | "NZ" => "NZD".to_string(),
        "CHINA" | "CN" => "CNY".to_string(),
        "INDONESIA" | "ID" => "IDR".to_string(),
        _ if clean.len() == 3 && clean.bytes().all(|b| b.is_ascii_uppercase()) => clean,
        _ => "USD".to_string(),
    }
}

fn normalize_impact(raw: &str) -> &'static str {
    let s = raw.trim().to_ascii_lowercase();
    if matches!(
        s.as_str(),
        "3" | "high" | "high volatility expected" | "red" | "critical"
    ) || s.contains("high")
    {
        "High"
    } else if matches!(
        s.as_str(),
        "2" | "medium" | "moderate" | "moderate volatility expected" | "orange" | "yellow"
    ) || s.contains("med")
        || s.contains("mod")
    {
        "Medium"
    } else {
        "Low"
    }
}

fn impact_rank(impact: &str) -> u8 {
    match impact {
        "High" => 3,
        "Medium" => 2,
        _ => 1,
    }
}

fn has_real_actual(actual: &str) -> bool {
    let t = actual.trim();
    !t.is_empty() && t != "-" && !t.eq_ignore_ascii_case("Menunggu")
}

fn richness_score(ev: &NormalizedEvent) -> u8 {
    let mut score = 0u8;
    if has_real_actual(&ev.actual) {
        score += 4;
    }
    if ev.forecast != "-" {
        score += 2;
    }
    if ev.previous != "-" {
        score += 1;
    }
    score
}

fn process_calendar(input: CalendarPipelineInput) -> CalendarPipelineOutput {
    let raw_count = input.events.len();
    let mut dropped_empty = 0usize;
    let mut dropped_holiday = 0usize;
    let mut dropped_off_day = 0usize;
    let mut dropped_duplicate = 0usize;

    let mut events: Vec<NormalizedEvent> = Vec::new();
    let mut seen: HashMap<String, usize> = HashMap::new();

    for raw in input.events {
        let title = collapse_ws(&raw.title);
        if title.is_empty() {
            dropped_empty += 1;
            continue;
        }
        if raw.impact.to_ascii_lowercase().contains("holiday") {
            dropped_holiday += 1;
            continue;
        }
        if input.strict_one_day
            && !raw.event_iso_date.trim().is_empty()
            && raw.event_iso_date.trim() != input.target_iso_date.trim()
        {
            dropped_off_day += 1;
            continue;
        }

        let currency = normalize_currency(&raw.currency);
        let impact = normalize_impact(&raw.impact).to_string();

        let day_name = if raw.day_name.trim().is_empty() {
            input.target_day_name.clone()
        } else {
            raw.day_name.trim().to_string()
        };
        let date_full = if raw.date_full.trim().is_empty() {
            input.target_date_full.clone()
        } else {
            raw.date_full.trim().to_string()
        };
        let day_key = if raw.day_key.trim().is_empty() {
            input.target_day_key.clone()
        } else {
            raw.day_key.trim().to_string()
        };
        let time_wib = if raw.time_wib.trim().is_empty() {
            "Tentatif".to_string()
        } else {
            raw.time_wib.trim().to_string()
        };

        let forecast = value_to_clean_str(&raw.forecast).unwrap_or_else(|| "-".to_string());
        let previous = value_to_clean_str(&raw.previous).unwrap_or_else(|| "-".to_string());
        let actual = match value_to_clean_str(&raw.actual) {
            Some(a) => a,
            None if forecast == "-" && previous == "-" && !raw.has_unit => "-".to_string(),
            None => "Menunggu".to_string(),
        };

        let fp = format!(
            "{}|{}|{}|{}",
            day_key.to_ascii_lowercase(),
            time_wib.to_ascii_lowercase(),
            currency,
            title.to_ascii_lowercase()
        );
        let id = format!("cal-{:016x}", fnv1a_64(&format!("{fp}|{}", raw.sort_ts)));

        let candidate = NormalizedEvent {
            id,
            sort_ts: raw.sort_ts,
            day_name,
            date_full,
            day_key,
            time_wib,
            currency,
            impact,
            title,
            actual,
            forecast,
            previous,
        };

        if let Some(&pos) = seen.get(&fp) {
            dropped_duplicate += 1;
            let cand_key = (richness_score(&candidate), impact_rank(&candidate.impact));
            let exist_key = (richness_score(&events[pos]), impact_rank(&events[pos].impact));
            if cand_key > exist_key {
                events[pos] = candidate;
            }
            continue;
        }

        seen.insert(fp, events.len());
        events.push(candidate);
    }

    events.sort_by(|a, b| {
        let a_zero = a.sort_ts == 0;
        let b_zero = b.sort_ts == 0;
        a_zero
            .cmp(&b_zero)
            .then_with(|| a.sort_ts.cmp(&b.sort_ts))
            .then_with(|| impact_rank(&b.impact).cmp(&impact_rank(&a.impact)))
            .then_with(|| a.currency.cmp(&b.currency))
            .then_with(|| a.title.to_ascii_lowercase().cmp(&b.title.to_ascii_lowercase()))
    });

    let mut high_count = 0usize;
    let mut medium_count = 0usize;
    let mut low_count = 0usize;
    let mut released_count = 0usize;
    let mut pending_count = 0usize;
    let mut curr_set: BTreeSet<String> = BTreeSet::new();

    for ev in &events {
        match ev.impact.as_str() {
            "High" => high_count += 1,
            "Medium" => medium_count += 1,
            _ => low_count += 1,
        }
        if has_real_actual(&ev.actual) {
            released_count += 1;
        } else if ev.actual.eq_ignore_ascii_case("Menunggu") {
            pending_count += 1;
        }
        curr_set.insert(ev.currency.clone());
    }

    let accepted_count = events.len();
    CalendarPipelineOutput {
        engine: "gfxc-calendar-cli (Rust)".to_string(),
        events,
        stats: CalendarEngineStats {
            raw_count,
            accepted_count,
            dropped_empty,
            dropped_holiday,
            dropped_off_day,
            dropped_duplicate,
            high_count,
            medium_count,
            low_count,
            released_count,
            pending_count,
            currencies: curr_set.into_iter().collect(),
        },
    }
}

fn main() {
    let mut raw = String::new();
    if let Err(e) = io::stdin().read_to_string(&mut raw) {
        eprintln!("Gagal membaca stdin: {e}");
        std::process::exit(1);
    }
    let input: CalendarPipelineInput = match serde_json::from_str(&raw) {
        Ok(v) => v,
        Err(e) => {
            eprintln!("JSON input tidak valid: {e}");
            std::process::exit(1);
        }
    };
    let output = process_calendar(input);
    match serde_json::to_string(&output) {
        Ok(s) => println!("{s}"),
        Err(e) => {
            eprintln!("Gagal serialisasi output: {e}");
            std::process::exit(1);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[allow(clippy::too_many_arguments)]
    fn mk_event(
        sort_ts: i64,
        iso: &str,
        time_wib: &str,
        currency: &str,
        impact: &str,
        title: &str,
        actual: Value,
        forecast: Value,
        previous: Value,
    ) -> RawCalendarEvent {
        RawCalendarEvent {
            sort_ts,
            event_iso_date: iso.to_string(),
            day_name: "Senin".to_string(),
            date_full: "4 Jan 2027".to_string(),
            day_key: "Senin, 4 Jan 2027".to_string(),
            time_wib: time_wib.to_string(),
            currency: currency.to_string(),
            impact: impact.to_string(),
            title: title.to_string(),
            actual,
            forecast,
            previous,
            has_unit: false,
        }
    }

    #[test]
    fn preserves_numeric_zero_and_filters_strict_one_day() {
        let inp = CalendarPipelineInput {
            target_iso_date: "2027-01-04".to_string(),
            target_day_name: "Senin".to_string(),
            target_date_full: "4 Jan 2027".to_string(),
            target_day_key: "Senin, 4 Jan 2027".to_string(),
            strict_one_day: true,
            events: vec![
                mk_event(100, "2027-01-04", "22:00 WIB", "UNITED STATES", "3", "ISM Manufacturing", json!(0), json!(0.0), json!("0%")),
                mk_event(200, "2027-01-05", "03:00 WIB", "USD", "High", "Off-day release", json!(null), json!("1.0"), json!("0.9")),
                mk_event(300, "2027-01-04", "All Day", "JP", "Holiday", "Bank Holiday", json!(null), json!(null), json!(null)),
                mk_event(0, "2027-01-04", "Tentatif", "GERMANY", "2", "  ", json!(null), json!(null), json!(null)),
            ],
        };
        let out = process_calendar(inp);
        assert_eq!(out.stats.raw_count, 4);
        assert_eq!(out.stats.accepted_count, 1);
        assert_eq!(out.stats.dropped_off_day, 1);
        assert_eq!(out.stats.dropped_holiday, 1);
        assert_eq!(out.stats.dropped_empty, 1);
        assert_eq!(out.events[0].currency, "USD");
        assert_eq!(out.events[0].impact, "High");
        assert_eq!(out.events[0].actual, "0");
        assert_eq!(out.events[0].forecast, "0.0");
        assert_eq!(out.events[0].previous, "0%");
    }

    #[test]
    fn deduplicates_keeping_richer_record_and_stable_id() {
        let e_sparse = mk_event(500, "2027-01-04", "20:30 WIB", "US", "2", "Core CPI  MoM", json!(null), json!(null), json!(null));
        let e_rich = mk_event(500, "2027-01-04", "20:30 WIB", "USD", "High", "Core CPI MoM", json!("0.3%"), json!("0.2%"), json!("0.1%"));
        let e_tent = mk_event(0, "2027-01-04", "Tentatif", "GB", "1", "BoE Speech", json!(null), json!(null), json!(null));

        let out_a = process_calendar(CalendarPipelineInput {
            target_iso_date: "2027-01-04".to_string(),
            target_day_name: "Senin".to_string(),
            target_date_full: "4 Jan 2027".to_string(),
            target_day_key: "Senin, 4 Jan 2027".to_string(),
            strict_one_day: true,
            events: vec![e_tent.clone(), e_sparse.clone(), e_rich.clone()],
        });
        let out_b = process_calendar(CalendarPipelineInput {
            target_iso_date: "2027-01-04".to_string(),
            target_day_name: "Senin".to_string(),
            target_date_full: "4 Jan 2027".to_string(),
            target_day_key: "Senin, 4 Jan 2027".to_string(),
            strict_one_day: true,
            events: vec![e_rich, e_sparse, e_tent],
        });

        assert_eq!(out_a.stats.accepted_count, 2);
        assert_eq!(out_a.stats.dropped_duplicate, 1);
        assert_eq!(out_a.events[0].actual, "0.3%");
        assert_eq!(out_a.events[0].impact, "High");
        assert_eq!(out_a.events[0].id, out_b.events[0].id);
        assert_eq!(out_a.events[1].currency, "GBP");
        assert_eq!(out_a.stats.released_count, 1);
        assert_eq!(out_a.stats.currencies, vec!["GBP".to_string(), "USD".to_string()]);
    }
}
