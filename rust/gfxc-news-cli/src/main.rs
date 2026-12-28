use serde::{Deserialize, Serialize};
use std::cmp::Ordering;
use std::collections::HashSet;
use std::io::{self, Read};

#[derive(Debug, Clone, Deserialize)]
struct PipelineInput {
    slot_key: String,
    slot_label: String,
    updated_at_wib: String,
    #[serde(default)]
    articles: Vec<RawArticle>,
}

#[derive(Debug, Clone, Deserialize)]
struct RawArticle {
    bucket: String,
    #[serde(default)]
    repo: String,
    #[serde(default)]
    pillar_hint: String,
    #[serde(default)]
    title: String,
    #[serde(default)]
    summary: String,
    #[serde(default)]
    source: String,
    #[serde(default)]
    url: String,
    #[serde(default)]
    published_at: String,
    #[serde(default)]
    published_wib: String,
}

#[derive(Debug, Clone, Serialize)]
struct ScoredArticle {
    id: String,
    rank: usize,
    model: String,
    role: String,
    repo: String,
    pillar: String,
    impact: String,
    currency: String,
    title: String,
    summary: String,
    source: String,
    url: String,
    published_at: String,
    published_wib: String,
    usd_impact: String,
    gold_impact: String,
    usd_score: f64,
    gold_score: f64,
    relevance_score: f64,
    credibility_weight: f64,
    triggers: Vec<String>,
    engine: String,
}

#[derive(Debug, Clone, Serialize)]
struct ConsensusSide {
    symbol: String,
    verdict: String,
    bias: String,
    score: f64,
    explanation: String,
    drivers: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
struct Consensus {
    updated_at_wib: String,
    slot_label: String,
    gold: ConsensusSide,
    usd: ConsensusSide,
}

#[derive(Debug, Clone, Serialize)]
struct BucketCounts {
    ultra_550b: usize,
    lightning: usize,
    #[serde(rename = "super")]
    super_bucket: usize,
    bolt_nano: usize,
}

#[derive(Debug, Clone, Serialize)]
struct EngineStats {
    engine: String,
    raw_count: usize,
    accepted_count: usize,
    dropped_irrelevant: usize,
    dropped_duplicate: usize,
    bucket_counts: BucketCounts,
}

#[derive(Debug, Clone, Serialize)]
struct PipelineOutput {
    slot_key: String,
    slot_label: String,
    updated_at_wib: String,
    ultra_550b: Vec<ScoredArticle>,
    lightning: Vec<ScoredArticle>,
    #[serde(rename = "super")]
    super_bucket: Vec<ScoredArticle>,
    bolt_nano: Vec<ScoredArticle>,
    combined: Vec<ScoredArticle>,
    consensus: Consensus,
    stats: EngineStats,
}

fn round2(val: f64) -> f64 {
    (val * 100.0).round() / 100.0
}

fn truncate_chars(s: &str, max_chars: usize) -> String {
    let mut out = String::new();
    for (i, ch) in s.chars().enumerate() {
        if i >= max_chars {
            out.push_str("...");
            break;
        }
        out.push(ch);
    }
    out
}

fn strip_html_and_ws(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut in_tag = false;
    let mut prev_space = true;
    for ch in raw.chars() {
        match ch {
            '<' => {
                in_tag = true;
                if !prev_space {
                    out.push(' ');
                    prev_space = true;
                }
            }
            '>' => in_tag = false,
            _ if in_tag => {}
            c if c.is_whitespace() => {
                if !prev_space {
                    out.push(' ');
                    prev_space = true;
                }
            }
            c => {
                out.push(c);
                prev_space = false;
            }
        }
    }
    out.trim().to_string()
}

fn tokenize(text: &str) -> Vec<String> {
    let mut tokens = Vec::new();
    let mut cur = String::new();
    for ch in text.chars() {
        if ch.is_alphanumeric() {
            for lc in ch.to_lowercase() {
                cur.push(lc);
            }
        } else if !cur.is_empty() {
            tokens.push(std::mem::take(&mut cur));
        }
    }
    if !cur.is_empty() {
        tokens.push(cur);
    }
    tokens
}

fn contains_phrase(tokens: &[String], phrase: &str) -> bool {
    let p = tokenize(phrase);
    if p.is_empty() || tokens.len() < p.len() {
        return false;
    }
    tokens.windows(p.len()).any(|w| w == p.as_slice())
}

fn fnv1a_short(s: &str) -> String {
    let mut hash: u64 = 0xcbf29ce484222325;
    for b in s.as_bytes() {
        hash ^= *b as u64;
        hash = hash.wrapping_mul(0x100000001b3);
    }
    format!("{:012x}", hash & 0x0000_ffff_ffff_ffff)
}

fn jaccard_set(tokens: &[String]) -> HashSet<String> {
    let stop: &[&str] = &[
        "the", "and", "for", "with", "from", "that", "this", "are", "was", "were", "will",
        "has", "have", "had", "into", "over", "after", "before", "amid", "says", "said",
        "dan", "yang", "untuk", "dari", "pada", "ini", "itu", "akan", "bisa", "atau",
        "dalam", "dengan", "atas", "saat", "baru", "hari", "news",
    ];
    tokens
        .iter()
        .filter(|w| w.len() >= 3 && !stop.contains(&w.as_str()))
        .cloned()
        .collect()
}

fn is_duplicate(sig: &HashSet<String>, seen: &[HashSet<String>]) -> bool {
    if sig.is_empty() {
        return true;
    }
    for prev in seen {
        let inter = sig.intersection(prev).count();
        let union = sig.len() + prev.len() - inter;
        if union > 0 && (inter as f64 / union as f64) >= 0.46 {
            return true;
        }
    }
    false
}

fn is_noise(title_tokens: &[String], blob_tokens: &[String]) -> bool {
    let hard_noise = [
        "pope", "flight chaos", "flood", "flood warning", "flood warnings",
        "tornado", "blizzard", "storms bring", "hurricane warning",
        "weather forecast", "recipe", "football", "soccer", "premier league",
        "champions league", "nba", "nfl", "mlb", "ufc", "celebrity", "box office",
        "movie review", "concert", "horoscope", "lottery", "first female pm",
        "general election", "local election", "mayor race",
    ];
    if hard_noise.iter().any(|p| contains_phrase(title_tokens, p)) {
        return true;
    }
    let holiday_noise = ["christmas", "easter", "santa", "holiday travel"];
    if holiday_noise.iter().any(|p| contains_phrase(title_tokens, p)) {
        let market_anchors = [
            "gold", "xau", "xauusd", "emas", "usd", "dollar", "dolar", "dxy",
            "forex", "fed", "fomc", "oil", "crude", "brent", "wti", "bitcoin",
            "btc", "crypto", "inflation", "yield", "yields", "bond", "ecb",
            "boj", "boe", "rupiah", "idr", "markets", "market",
        ];
        if !market_anchors.iter().any(|a| contains_phrase(title_tokens, a)) {
            return true;
        }
    }

    let is_claims = contains_phrase(blob_tokens, "unemployment claims")
        || contains_phrase(blob_tokens, "jobless claims");
    if is_claims {
        let local_states = [
            "ohio", "ny", "new york", "texas", "california", "florida", "illinois",
            "michigan", "pennsylvania", "georgia", "arizona", "county", "virginia",
        ];
        let federal_markers = [
            "federal", "national", "labor department", "department of labor",
            "bls", "new york fed", "ny fed", "u s", "weekly jobless",
            "initial jobless", "initial claims", "us weekly",
        ];
        if local_states.iter().any(|s| contains_phrase(title_tokens, s))
            && !federal_markers.iter().any(|m| contains_phrase(title_tokens, m))
        {
            return true;
        }
    }
    false
}

fn market_relevance(title_tokens: &[String], blob_tokens: &[String]) -> f64 {
    let core_terms: &[(&str, f64)] = &[
        ("xauusd", 3.0), ("xau", 2.5), ("gold", 2.4), ("bullion", 2.4), ("emas", 2.4),
        ("antam", 2.2), ("dxy", 2.8), ("dollar", 2.0), ("dolar", 2.0), ("usd", 2.2),
        ("rupiah", 2.2), ("idr", 2.0), ("eurusd", 2.5), ("gbpusd", 2.5), ("usdjpy", 2.5),
        ("forex", 2.2), ("fed", 2.4), ("fomc", 2.8), ("powell", 2.4),
        ("federal reserve", 2.8), ("interest rate", 2.4), ("interest rates", 2.4),
        ("rate cut", 2.5), ("rate hike", 2.5), ("suku bunga", 2.4), ("fedwatch", 2.8),
        ("cme group", 2.6), ("cmegroup", 2.6), ("cpi", 2.4), ("core cpi", 2.6),
        ("pce", 2.4), ("core pce", 2.6), ("ppi", 2.2), ("nfp", 2.8),
        ("non farm payrolls", 2.8), ("nonfarm payrolls", 2.8), ("payrolls", 2.3),
        ("jobless claims", 2.5), ("unemployment claims", 2.2), ("unemployment rate", 2.4),
        ("gdp", 2.0), ("pmi", 2.2), ("ism", 2.2), ("retail sales", 2.3),
        ("consumer confidence", 2.0), ("inflation", 2.0), ("inflasi", 2.0),
        ("treasury", 2.1), ("yield", 1.8), ("yields", 1.9), ("bond", 1.6),
        ("bonds", 1.6), ("ecb", 2.2), ("boj", 2.2), ("boe", 2.2),
        ("bank indonesia", 2.5), ("bi rate", 2.5), ("oil", 1.8), ("crude", 1.9),
        ("brent", 2.0), ("wti", 2.0), ("opec", 2.2), ("minyak", 1.8),
        ("hormuz", 2.6), ("red sea", 2.4), ("safe haven", 2.5), ("geopolitical", 2.1),
        ("sanctions", 1.8), ("tariff", 1.9), ("tariffs", 1.9), ("missile", 2.0),
        ("airstrike", 2.2), ("bitcoin", 2.1), ("btc", 2.1), ("btcusd", 2.4),
        ("crypto", 1.8), ("kripto", 1.8), ("ethereum", 1.8), ("komoditas", 1.8),
        ("hawkish", 2.4), ("dovish", 2.4), ("central bank", 2.2), ("bank sentral", 2.2),
    ];

    let mut score = 0.0;
    for (term, w) in core_terms {
        if contains_phrase(title_tokens, term) {
            score += *w;
        } else if contains_phrase(blob_tokens, term) {
            score += *w * 0.45;
        }
    }
    score
}

fn credibility_weight(source: &str) -> f64 {
    let s = source.to_lowercase();
    let tier1 = [
        "reuters", "bloomberg", "wsj", "wall street journal", "financial times",
        "cnbc", "marketwatch", "associated press", "cme", "fedwatch",
    ];
    let tier2 = [
        "fxstreet", "investing", "kitco", "bbc", "al jazeera", "forexlive",
        "cnbc indonesia", "kontan", "bisnis", "katadata", "barron", "tradingview",
    ];
    if tier1.iter().any(|k| s.contains(k)) {
        1.25
    } else if tier2.iter().any(|k| s.contains(k)) {
        1.10
    } else {
        0.90
    }
}

fn detect_pillar(tokens: &[String], hint: &str) -> String {
    let rules: &[(&str, &[&str])] = &[
        (
            "Tenaga Kerja (NFP/Claims/ADP)",
            &["nfp", "nonfarm", "non farm", "payroll", "payrolls", "jobless claims", "unemployment", "adp"],
        ),
        (
            "Inflasi CPI, PCE & PPI",
            &["cpi", "core cpi", "pce", "core pce", "ppi", "inflation", "inflasi"],
        ),
        (
            "Kebijakan Moneter FOMC & Minutes",
            &["fomc", "federal reserve", "fed", "powell", "interest rate", "rate cut", "rate hike", "suku bunga", "ecb", "boj", "boe", "bank indonesia", "bi rate"],
        ),
        (
            "CME Group & FedWatch",
            &["fedwatch", "cme group", "cmegroup", "rate probability"],
        ),
        (
            "Pertumbuhan & Produksi (GDP/PMI/ISM)",
            &["gdp", "pmi", "ism", "manufacturing", "services index"],
        ),
        (
            "Konsumsi (Retail Sales/Confidence)",
            &["retail sales", "consumer confidence", "consumer sentiment"],
        ),
        (
            "Geopolitik & Safe-Haven XAU/USD",
            &["hormuz", "red sea", "middle east", "missile", "airstrike", "sanctions", "safe haven", "geopolitical", "ceasefire", "tariff", "tariffs", "oil", "crude", "brent", "wti", "opec"],
        ),
    ];

    for (label, kws) in rules {
        if kws.iter().any(|k| contains_phrase(tokens, k)) {
            return (*label).to_string();
        }
    }
    if !hint.trim().is_empty() {
        hint.trim().to_string()
    } else {
        "Makro & Pasar Global".to_string()
    }
}

fn score_sentiment(blob_tokens: &[String]) -> (f64, f64, String, String, Vec<String>) {
    let mut usd = 0.0;
    let mut gold = 0.0;
    let mut triggers: Vec<String> = Vec::new();

    let mut push_trig = |t: &str| {
        if triggers.len() < 5 && !triggers.iter().any(|x| x == t) {
            triggers.push(t.to_string());
        }
    };

    let no_cut = [
        "no rate cut", "no rate cuts", "pause cuts", "pause rate cut", "skip rate cut",
        "unlikely to cut", "delay rate cut", "push back rate cut",
    ]
    .iter()
    .any(|p| contains_phrase(blob_tokens, p));

    let no_hike = ["no rate hike", "pause rate hike", "unlikely to hike"]
        .iter()
        .any(|p| contains_phrase(blob_tokens, p));

    let peace_broken = ["ceasefire collapses", "truce breaks", "truce fails", "no ceasefire", "no truce"]
        .iter()
        .any(|p| contains_phrase(blob_tokens, p));

    let hawk_muted = [
        "lose voting", "loses voting", "lost voting", "losing voting",
        "lose their vote", "loses their vote", "lost their vote",
        "no longer voting", "no longer a voting", "fewer hawks",
        "hawks lose", "hawks lost", "hawkish members lose",
        "hawkish dissenter leaves", "hawkish dissenters leave",
    ]
    .iter()
    .any(|p| contains_phrase(blob_tokens, p));

    let usd_bull: &[(&str, f64)] = &[
        ("hawkish", 2.4), ("higher for longer", 2.4), ("hold rates", 1.6),
        ("hot inflation", 2.3), ("inflation rises", 2.2), ("cpi rises", 2.3),
        ("core cpi rises", 2.1), ("pce rises", 2.2), ("ppi rises", 2.0),
        ("strong payrolls", 2.4), ("nfp beats", 2.5), ("jobless claims fall", 1.9),
        ("claims fall", 1.8), ("claims drop", 1.9), ("adp beats", 1.8),
        ("gdp beats", 2.0), ("pmi expands", 1.7), ("ism beats", 1.9),
        ("retail sales rise", 1.9), ("yields jump", 2.1), ("yields rise", 1.9),
        ("treasury yields rise", 2.1), ("dollar surges", 2.0), ("dollar jumps", 2.0),
        ("dollar strengthens", 1.8), ("dxy climbs", 1.9), ("dxy rises", 1.8),
        ("no rate cut", 2.1), ("pause cuts", 2.0), ("dolar menguat", 1.8),
        ("suku bunga tinggi", 1.8), ("inflasi panas", 1.8),
    ];

    let usd_bear: &[(&str, f64)] = &[
        ("dovish", 2.4), ("cuts interest rates", 2.5), ("easing", 1.8),
        ("inflation cools", 2.3), ("cpi slows", 2.3), ("cpi falls", 2.3),
        ("pce cools", 2.2), ("weak payrolls", 2.4), ("nfp misses", 2.5),
        ("unemployment rises", 2.2), ("jobless claims rise", 2.0), ("claims surge", 2.1),
        ("adp misses", 1.8), ("gdp slows", 2.0), ("pmi contracts", 1.9),
        ("ism misses", 1.9), ("retail sales fall", 2.0), ("consumer confidence drops", 1.8),
        ("yields fall", 2.1), ("yields drop", 1.9), ("treasury yields drop", 2.1),
        ("dollar weakens", 1.9), ("dollar slides", 1.9), ("dxy drops", 1.9),
        ("dolar melemah", 1.8), ("pangkas suku bunga", 2.0),
    ];

    let gold_bull: &[(&str, f64)] = &[
        ("safe haven", 2.5), ("geopolitical risk", 2.2), ("geopolitical tension", 2.2),
        ("geopolitical tensions", 2.2), ("conflict escalates", 2.3), ("missile strike", 2.3),
        ("drone strike", 2.3), ("military strike", 2.2), ("missile", 2.3),
        ("airstrike", 2.3), ("sanctions", 1.7), ("red sea", 2.2),
        ("strait of hormuz", 2.4), ("middle east", 1.9), ("central bank buying", 2.4),
        ("gold reserves", 2.1), ("gold surges", 2.1), ("gold rallies", 2.1),
        ("gold climbs", 1.9), ("gold jumps", 2.0), ("dovish", 2.2), ("yields fall", 2.0),
        ("dollar weakens", 2.0), ("stagflation", 2.2), ("recession fears", 2.1),
        ("emas melonjak", 2.0), ("emas naik", 1.8), ("aset aman", 2.0),
        ("gold price rises", 1.9), ("gold price climbs", 1.9), ("gold price surges", 2.1),
        ("gold price rallies", 2.1), ("gold price jumps", 2.0), ("gold strengthens", 1.9),
        ("gold gains", 1.8), ("emas menguat", 1.9),
    ];

    let gold_bear: &[(&str, f64)] = &[
        ("hawkish", 2.2), ("higher for longer", 2.2), ("yields jump", 2.1),
        ("treasury yields rise", 2.1), ("dollar surges", 2.1), ("gold drops", 2.0),
        ("gold slides", 2.0), ("gold falls", 1.9), ("profit taking", 1.5),
        ("emas turun", 1.8),
        ("gold price falls", 2.0), ("gold price drops", 2.0), ("gold price slides", 2.0),
        ("gold price slips", 1.9), ("gold price weakens", 1.9), ("gold weakens", 1.9),
        ("gold slips", 1.8), ("gold retreats", 1.8), ("gold declines", 1.9),
        ("gold bearish", 1.8), ("emas melemah", 1.9), ("emas tertekan", 1.8),
    ];

    let has_core_cpi_rises = contains_phrase(blob_tokens, "core cpi rises");
    let has_treasury_yields_rise = contains_phrase(blob_tokens, "treasury yields rise");
    let has_treasury_yields_drop = contains_phrase(blob_tokens, "treasury yields drop");
    let has_jobless_claims_fall = contains_phrase(blob_tokens, "jobless claims fall");
    let has_missile_strike = contains_phrase(blob_tokens, "missile strike");

    for (term, w) in usd_bull {
        if (*term == "cpi rises" && has_core_cpi_rises)
            || (*term == "yields rise" && has_treasury_yields_rise)
            || (*term == "claims fall" && has_jobless_claims_fall)
        {
            continue;
        }
        if hawk_muted && (*term == "hawkish" || *term == "higher for longer") {
            continue;
        }
        if contains_phrase(blob_tokens, term) {
            usd += *w;
            push_trig(term);
        }
    }
    if !no_hike && (contains_phrase(blob_tokens, "rate hike")
        || contains_phrase(blob_tokens, "rate hikes")
        || contains_phrase(blob_tokens, "fed hike")
        || contains_phrase(blob_tokens, "fed hikes")) {
        usd += 2.5;
        gold -= 2.3;
        push_trig("rate hike");
    }
    for (term, w) in usd_bear {
        if *term == "yields drop" && has_treasury_yields_drop {
            continue;
        }
        if contains_phrase(blob_tokens, term) {
            usd -= *w;
            push_trig(term);
        }
    }
    if !no_cut && (contains_phrase(blob_tokens, "rate cut") || contains_phrase(blob_tokens, "rate cuts")) {
        usd -= 2.3;
        gold += 2.1;
        push_trig("rate cut");
    }
    for (term, w) in gold_bull {
        if *term == "missile" && has_missile_strike {
            continue;
        }
        if contains_phrase(blob_tokens, term) {
            gold += *w;
            push_trig(term);
        }
    }
    // Kata "war" HANYA dihitung jika konteks geopolitik/makro ikut muncul
    let geo_ctx = [
        "trade", "tariff", "tariffs", "middle east", "iran", "israel", "gaza",
        "ukraine", "russia", "taiwan", "china", "oil", "gold", "sanctions", "military",
    ]
    .iter()
    .any(|c| contains_phrase(blob_tokens, c));
    if contains_phrase(blob_tokens, "war") && geo_ctx {
        gold += 2.1;
        push_trig("war");
    }
    for (term, w) in gold_bear {
        if hawk_muted && (*term == "hawkish" || *term == "higher for longer") {
            continue;
        }
        if contains_phrase(blob_tokens, term) {
            gold -= *w;
            push_trig(term);
        }
    }
    if !peace_broken {
        for (term, w) in [("ceasefire", 2.2), ("peace deal", 2.2), ("de escalation", 2.1), ("truce", 1.9)] {
            if contains_phrase(blob_tokens, term) {
                gold -= w;
                push_trig(term);
            }
        }
    }

    let has_gold_ctx = contains_phrase(blob_tokens, "gold")
        || contains_phrase(blob_tokens, "xau")
        || contains_phrase(blob_tokens, "emas");
    if has_gold_ctx
        && (contains_phrase(blob_tokens, "bearish note")
            || contains_phrase(blob_tokens, "bearish tone"))
        && !contains_phrase(blob_tokens, "dollar bearish")
        && !contains_phrase(blob_tokens, "usd bearish")
    {
        gold -= 1.8;
        push_trig("bearish note");
    }
    let is_oil_only = (contains_phrase(blob_tokens, "brent")
        || contains_phrase(blob_tokens, "wti")
        || contains_phrase(blob_tokens, "crude"))
        && !has_gold_ctx;
    if is_oil_only && gold > 0.0 {
        gold *= 0.5;
    }
    let is_explainer = contains_phrase(blob_tokens, "core differences between")
        || contains_phrase(blob_tokens, "differences between")
        || contains_phrase(blob_tokens, "difference between")
        || contains_phrase(blob_tokens, "beginner guide")
        || contains_phrase(blob_tokens, "beginners guide")
        || contains_phrase(blob_tokens, "guide to understanding");
    if is_explainer {
        return (0.0, 0.0, "NETRAL USD".to_string(), "NETRAL GOLD".to_string(), Vec::new());
    }
    if gold.abs() < 0.5 && usd.abs() >= 1.5 {
        gold += -0.65 * usd;
    }

    let usd_tag = if usd >= 1.2 {
        "GOOD FOR USD"
    } else if usd <= -1.2 {
        "BAD FOR USD"
    } else {
        "NETRAL USD"
    };
    let gold_tag = if gold >= 1.2 {
        "GOOD FOR GOLD"
    } else if gold <= -1.2 {
        "BAD FOR GOLD"
    } else {
        "NETRAL GOLD"
    };

    (round2(usd), round2(gold), usd_tag.to_string(), gold_tag.to_string(), triggers)
}

fn bucket_meta(bucket: &str) -> (&'static str, &'static str, usize) {
    match bucket {
        "ultra_550b" => ("Nemotron Ultra 550B", "ultra_550b", 6),
        "lightning" => ("Nemotron Lightning", "lightning", 5),
        "super" => ("Nemotron Super", "super", 5),
        _ => ("Nemotron Bolt & Nano", "bolt_nano", 5),
    }
}

fn build_fallback_summary(
    pillar: &str,
    title: &str,
    usd_tag: &str,
    gold_tag: &str,
    triggers: &[String],
    role: &str,
) -> String {
    let trig = if triggers.is_empty() {
        "belum ada katalis arah kuat pada teks judul/ringkasan".to_string()
    } else {
        format!("katalis terdeteksi: {}", triggers.join(", "))
    };
    let focus = match role {
        "ultra_550b" => "Fokus makro ekonomi dunia, FedWatch, The Fed & arah emas",
        "lightning" => "FXStreet, forex, mata uang dunia, yield & crypto global",
        "super" => "Geopolitik penggerak pasar, oil dunia & ekonomi global",
        _ => "Sentimen pasar & komoditas regional",
    };
    let _ = (usd_tag, gold_tag, title);
    format!(
        "{focus} ({pillar}) — {trig}. Ringkasan AI belum tersedia untuk artikel ini."
    )
}

fn process_pipeline(input: PipelineInput) -> PipelineOutput {
    let raw_count = input.articles.len();
    let mut dropped_irrelevant = 0usize;
    let mut candidates: Vec<(f64, RawArticle, String, String, f64, f64, String, String, Vec<String>, f64, f64, HashSet<String>)> =
        Vec::new();

    for art in input.articles {
        let title = strip_html_and_ws(&art.title);
        let summary = strip_html_and_ws(&art.summary);
        if title.chars().count() < 14 {
            dropped_irrelevant += 1;
            continue;
        }
        let title_tokens = tokenize(&title);
        let blob_tokens = tokenize(&format!("{title} {summary}"));

        if is_noise(&title_tokens, &blob_tokens) {
            dropped_irrelevant += 1;
            continue;
        }

        let rel = market_relevance(&title_tokens, &blob_tokens);
        if rel < 1.5 {
            dropped_irrelevant += 1;
            continue;
        }

        let cred = credibility_weight(&art.source);
        let pillar = detect_pillar(&blob_tokens, &art.pillar_hint);
        let (u_score, g_score, u_tag, g_tag, triggers) = score_sentiment(&blob_tokens);
        let sig = jaccard_set(&title_tokens);
        let rank_score = rel * cred + (u_score.abs() + g_score.abs()) * 0.25;

        candidates.push((
            rank_score, art, title, pillar, u_score, g_score, u_tag, g_tag, triggers, rel, cred, sig,
        ));
    }

    // Urutkan berdasarkan relevansi * kredibilitas tertinggi terlebih dulu
    candidates.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap_or(Ordering::Equal));

    let mut seen: Vec<HashSet<String>> = Vec::new();
    let mut dropped_duplicate = 0usize;
    let mut ultra_550b: Vec<ScoredArticle> = Vec::new();
    let mut lightning: Vec<ScoredArticle> = Vec::new();
    let mut super_bucket: Vec<ScoredArticle> = Vec::new();
    let mut bolt_nano: Vec<ScoredArticle> = Vec::new();

    for (_rank_score, art, title, pillar, u_score, g_score, u_tag, g_tag, triggers, rel, cred, sig) in candidates {
        if is_duplicate(&sig, &seen) {
            dropped_duplicate += 1;
            continue;
        }
        let (model_name, role, cap) = bucket_meta(&art.bucket);
        let target = match role {
            "ultra_550b" => &mut ultra_550b,
            "lightning" => &mut lightning,
            "super" => &mut super_bucket,
            _ => &mut bolt_nano,
        };
        if target.len() >= cap {
            continue;
        }
        seen.push(sig);
        let rank = target.len() + 1;
        let id = format!("gfxc-{role}-{}", fnv1a_short(&format!("{role}:{title}")));
        let summary_id = build_fallback_summary(&pillar, &title, &u_tag, &g_tag, &triggers, role);
        let currency = format!("{u_tag} • {g_tag}");

        target.push(ScoredArticle {
            id,
            rank,
            model: model_name.to_string(),
            role: role.to_string(),
            repo: art.repo,
            pillar: pillar.clone(),
            impact: pillar,
            currency,
            title,
            summary: summary_id,
            source: if art.source.trim().is_empty() {
                "Market Feed".to_string()
            } else {
                art.source
            },
            url: art.url,
            published_at: art.published_at,
            published_wib: art.published_wib,
            usd_impact: u_tag,
            gold_impact: g_tag,
            usd_score: u_score,
            gold_score: g_score,
            relevance_score: round2(rel),
            credibility_weight: round2(cred),
            triggers,
            engine: "rust-gfxc-news-cli/0.1.0".to_string(),
        });
    }

    let mut combined: Vec<ScoredArticle> = Vec::new();
    combined.extend(ultra_550b.iter().cloned());
    combined.extend(lightning.iter().cloned());
    combined.extend(super_bucket.iter().cloned());
    combined.extend(bolt_nano.iter().cloned());

    let mut total_usd = 0.0;
    let mut total_gold = 0.0;
    let mut gold_drivers: Vec<String> = Vec::new();
    let mut usd_drivers: Vec<String> = Vec::new();

    for it in &combined {
        total_usd += it.usd_score * it.credibility_weight;
        total_gold += it.gold_score * it.credibility_weight;
        if it.gold_score.abs() >= 1.2 && gold_drivers.len() < 3 {
            gold_drivers.push(format!("{} — {}", truncate_chars(&it.title, 82), it.gold_impact));
        }
        if it.usd_score.abs() >= 1.2 && usd_drivers.len() < 3 {
            usd_drivers.push(format!("{} — {}", truncate_chars(&it.title, 82), it.usd_impact));
        }
    }

    let (gold_verdict, gold_bias, gold_why) = if total_gold >= 1.8 {
        (
            "GOOD FOR GOLD",
            "BULLISH XAU/USD",
            format!(
                "Slot {} · {} berita terverifikasi: XAU/USD didukung katalis safe-haven atau ekspektasi yield/suku bunga lebih lunak. Pemicu utama: {}.",
                input.slot_label,
                combined.len(),
                if gold_drivers.is_empty() {
                    "sentimen lindung nilai lintas pasar menguat".to_string()
                } else {
                    gold_drivers.join("; ")
                }
            ),
        )
    } else if total_gold <= -1.8 {
        (
            "BAD FOR GOLD",
            "BEARISH XAU/USD",
            format!(
                "Slot {} · {} berita terverifikasi: XAU/USD tertekan oleh penguatan USD, kenaikan yield, atau meredanya risiko geopolitik. Pemicu utama: {}.",
                input.slot_label,
                combined.len(),
                if gold_drivers.is_empty() {
                    "tekanan imbal hasil obligasi menahan emas".to_string()
                } else {
                    gold_drivers.join("; ")
                }
            ),
        )
    } else {
        (
            "NETRAL UNTUK GOLD",
            "SIDEWAYS / KONSOLIDASI XAU/USD",
            format!(
                "Slot {} · {} berita terverifikasi: katalis emas berimbang; tidak ada pemicu arah kuat yang dominan pada sesi ini.",
                input.slot_label,
                combined.len()
            ),
        )
    };

    let (usd_verdict, usd_bias, usd_why) = if total_usd >= 1.8 {
        (
            "GOOD FOR USD",
            "BULLISH DXY",
            format!(
                "Slot {} · {} berita terverifikasi: Dolar AS ditopang nada hawkish The Fed, yield tinggi, atau data makro AS solid. Pemicu utama: {}.",
                input.slot_label,
                combined.len(),
                if usd_drivers.is_empty() {
                    "permintaan Dolar AS bertahan solid".to_string()
                } else {
                    usd_drivers.join("; ")
                }
            ),
        )
    } else if total_usd <= -1.8 {
        (
            "BAD FOR USD",
            "BEARISH DXY",
            format!(
                "Slot {} · {} berita terverifikasi: Dolar AS tertekan sentimen dovish, pelonggaran suku bunga, atau perlambatan data AS. Pemicu utama: {}.",
                input.slot_label,
                combined.len(),
                if usd_drivers.is_empty() {
                    "ekspektasi pemangkasan suku bunga meningkat".to_string()
                } else {
                    usd_drivers.join("; ")
                }
            ),
        )
    } else {
        (
            "NETRAL UNTUK USD",
            "SIDEWAYS / MENUNGGU KATALIS DXY",
            format!(
                "Slot {} · {} berita terverifikasi: arah Dolar AS cenderung mendatar sembari pasar menunggu rilis data makro berikutnya.",
                input.slot_label,
                combined.len()
            ),
        )
    };

    let consensus = Consensus {
        updated_at_wib: input.updated_at_wib.clone(),
        slot_label: input.slot_label.clone(),
        gold: ConsensusSide {
            symbol: "XAU/USD".to_string(),
            verdict: gold_verdict.to_string(),
            bias: gold_bias.to_string(),
            score: round2(total_gold),
            explanation: gold_why,
            drivers: gold_drivers,
        },
        usd: ConsensusSide {
            symbol: "USD / DXY".to_string(),
            verdict: usd_verdict.to_string(),
            bias: usd_bias.to_string(),
            score: round2(total_usd),
            explanation: usd_why,
            drivers: usd_drivers,
        },
    };

    let stats = EngineStats {
        engine: "rust-gfxc-news-cli/0.1.0".to_string(),
        raw_count,
        accepted_count: combined.len(),
        dropped_irrelevant,
        dropped_duplicate,
        bucket_counts: BucketCounts {
            ultra_550b: ultra_550b.len(),
            lightning: lightning.len(),
            super_bucket: super_bucket.len(),
            bolt_nano: bolt_nano.len(),
        },
    };

    PipelineOutput {
        slot_key: input.slot_key,
        slot_label: input.slot_label,
        updated_at_wib: input.updated_at_wib,
        ultra_550b,
        lightning,
        super_bucket,
        bolt_nano,
        combined,
        consensus,
        stats,
    }
}

fn main() {
    let mut raw = String::new();
    if let Err(e) = io::stdin().read_to_string(&mut raw) {
        eprintln!("Gagal membaca stdin: {e}");
        std::process::exit(1);
    }
    let input: PipelineInput = match serde_json::from_str(&raw) {
        Ok(v) => v,
        Err(e) => {
            eprintln!("JSON input tidak valid: {e}");
            std::process::exit(1);
        }
    };
    let output = process_pipeline(input);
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

    fn mk(bucket: &str, title: &str, source: &str) -> RawArticle {
        RawArticle {
            bucket: bucket.to_string(),
            repo: "test".to_string(),
            pillar_hint: String::new(),
            title: title.to_string(),
            summary: String::new(),
            source: source.to_string(),
            url: String::new(),
            published_at: String::new(),
            published_wib: String::new(),
        }
    }

    #[test]
    fn rejects_christmas_warnings_and_fiji_pm_and_state_claims() {
        let inp = PipelineInput {
            slot_key: "2026-12-25_WIB_14".to_string(),
            slot_label: "14:00 - 16:00 WIB".to_string(),
            updated_at_wib: "2026-12-25 15:00:00 WIB".to_string(),
            articles: vec![
                mk("lightning", "Christmas Eve storms bring flight chaos and flood warnings to US", "BBC"),
                mk("ultra_550b", "Qereqeretabua could be Fiji's first female PM: Prasad", "FBC News"),
                mk("ultra_550b", "Ohio sees surge in unemployment claims as continued filings top 45,000", "Cleveland.com"),
                mk("ultra_550b", "US weekly jobless claims fall to 215k as Fed stays hawkish", "Reuters"),
                mk("super", "US weekly jobless claims fall to 215k as Fed stays hawkish", "MarketWatch"),
            ],
        };
        let out = process_pipeline(inp);
        assert_eq!(out.stats.accepted_count, 1);
        assert_eq!(out.stats.dropped_irrelevant, 3);
        assert_eq!(out.stats.dropped_duplicate, 1);
        assert_eq!(out.ultra_550b[0].usd_impact, "GOOD FOR USD");
    }

    #[test]
    fn warna_and_goldman_never_trigger_war_or_gold() {
        let t = tokenize("TS Lombard Warna: 2027 To Bring US Stocks' Last Hurrah, With GDP Growth Plunging to 0.3%");
        let (_u, g, _ut, _gt, trigs) = score_sentiment(&t);
        assert_eq!(g, 0.0);
        assert!(!trigs.iter().any(|x| x == "war"));

        let gm = tokenize("Goldman Sachs Sees Computer Prices Rising 10% and Smartphone Prices 5% by 2027");
        assert!(market_relevance(&gm, &gm) < 1.5);
    }

    #[test]
    fn handles_no_rate_cut_negation_and_real_geopolitics() {
        let neg = tokenize("Powell signals no rate cut in January as inflation rises");
        let (u, _g, ut, _gt, _trigs) = score_sentiment(&neg);
        assert!(u > 1.2);
        assert_eq!(ut, "GOOD FOR USD");

        let geo = tokenize("Gold rallies on Middle East missile strike and safe-haven demand");
        let (_u2, g2, _ut2, gt2, _trigs2) = score_sentiment(&geo);
        assert!(g2 > 1.2);
        assert_eq!(gt2, "GOOD FOR GOLD");
    }

    #[test]
    fn keeps_christmas_market_news_and_blocks_strike_false_gold() {
        let inp = PipelineInput {
            slot_key: "2026-12-25_WIB_18".to_string(),
            slot_label: "18:00 - 20:00 WIB".to_string(),
            updated_at_wib: "2026-12-25 18:02:00 WIB".to_string(),
            articles: vec![
                mk("ultra_550b", "Christmas Eve Gold holds steady as Fed stays hawkish", "Reuters"),
                mk("ultra_550b", "New York Fed reports US weekly jobless claims rise", "Bloomberg"),
            ],
        };
        let out = process_pipeline(inp);
        assert_eq!(out.stats.accepted_count, 2);

        let (u, g, _ut, _gt, trigs) = score_sentiment(&tokenize("Fed officials strike cautious tone as treasury yields rise"));
        assert!((u - 2.1).abs() < 1e-6);
        assert!((g + 2.1).abs() < 1e-6);
        assert!(!trigs.iter().any(|x| x == "strike"));
    }

    #[test]
    fn hawkish_lose_voting_stays_neutral() {
        let (u, g, ut, gt, trigs) = score_sentiment(&tokenize("Hawkish Fed officials lose voting rights in 2027 rotation"));
        assert!(u.abs() < 1e-6);
        assert!(g.abs() < 1e-6);
        assert_eq!(ut, "NETRAL USD");
        assert_eq!(gt, "NETRAL GOLD");
        assert!(!trigs.iter().any(|x| x == "hawkish"));
    }
}
