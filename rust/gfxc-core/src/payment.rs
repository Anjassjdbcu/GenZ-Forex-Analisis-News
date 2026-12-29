//! Mesin validasi pembayaran on-chain USDT (BEP20 / BNB Smart Chain) dan penentu hak paket.
//! Sinkron 1-ke-1 dengan `supabase/functions/verify-payment/index.ts` & `data/tier_policy.json`.
//! Murni deterministik (bebas akses berkas, jaringan, dan jam sistem) agar aman untuk `wasm32-unknown-unknown`.

use serde::{Deserialize, Serialize};

/// Alamat kontrak resmi USDT BEP20 di BNB Smart Chain (huruf kecil).
pub const USDT_BEP20_CONTRACT: &str = "0x55d398326f99059ff775485246999027b3197955";
/// Signature topic event ERC20/BEP20 `Transfer(address,address,uint256)`.
pub const TRANSFER_TOPIC: &str =
    "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
/// Jumlah konfirmasi blok minimum sebelum transaksi dianggap final.
pub const MIN_CONFIRMATIONS: u64 = 3;
/// Durasi langganan aktif 30 hari dalam milidetik.
pub const THIRTY_DAYS_MS: u64 = 30 * 24 * 60 * 60 * 1000;
/// 1 sen USDT (0.01 USDT) pada token 18 desimal = 10^16 wei.
pub const WEI_PER_CENT: u128 = 10_000_000_000_000_000;
/// 1 USDT penuh pada token 18 desimal = 10^18 wei.
pub const WEI_PER_USDT: u128 = 1_000_000_000_000_000_000;

/// Kunci paket berbayar resmi di GenZ Forex.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PlanKey {
    /// Paket dasar `PEMULA` (1.64 USDT / 30 hari).
    Pemula,
    /// Paket menengah `PRO` (16.30 USDT / 30 hari).
    Pro,
    /// Paket lengkap `EKSKLUSIF` (29.88 USDT / 30 hari).
    Eksklusif,
}

impl PlanKey {
    /// Memetakan string input secara toleran huruf besar/kecil.
    pub fn parse(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "pemula" => Some(Self::Pemula),
            "pro" => Some(Self::Pro),
            "eksklusif" | "exclusive" => Some(Self::Eksklusif),
            _ => None,
        }
    }

    /// Mengembalikan nama kunci kanonik huruf kecil.
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Pemula => "pemula",
            Self::Pro => "pro",
            Self::Eksklusif => "eksklusif",
        }
    }

    /// Peringkat hierarki paket (sinkron dengan `PLAN_RANK` di Edge Function).
    pub fn rank(self) -> u8 {
        match self {
            Self::Pemula => 1,
            Self::Pro => 2,
            Self::Eksklusif => 3,
        }
    }

    /// Harga dalam satuan sen USDT (sinkron dengan `PLAN_PRICES_CENTS` di Edge Function).
    pub fn price_cents(self) -> u64 {
        match self {
            Self::Pemula => 164,
            Self::Pro => 1630,
            Self::Eksklusif => 2988,
        }
    }

    /// Harga persis dalam wei (18 desimal) memakai aritmetika integer `u128`.
    pub fn price_wei(self) -> u128 {
        (self.price_cents() as u128) * WEI_PER_CENT
    }

    /// Label harga tampilan (mis. `"16.30"`).
    pub fn price_usdt_label(self) -> &'static str {
        match self {
            Self::Pemula => "1.64",
            Self::Pro => "16.30",
            Self::Eksklusif => "29.88",
        }
    }
}

/// Snapshot hak fitur yang dibuka otomatis setelah verifikasi sukses.
/// Disinkronkan langsung dengan `data/tier_policy.json`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct EntitlementUnlock {
    pub tier: String,
    pub chart_unlocked: bool,
    pub scanner_enabled: bool,
    pub scanner_mode: String,
    pub allowed_patterns: Vec<String>,
    pub expires_at_ms: u64,
    pub is_upgrade: bool,
    pub is_renewal: bool,
}

/// Satu entri log transaksi dari respons JSON-RPC `eth_getTransactionReceipt`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct RpcLog {
    pub address: String,
    pub topics: Vec<String>,
    pub data: String,
    #[serde(default)]
    pub removed: bool,
}

/// Input verifikasi deterministik receipt BSC untuk dipanggil dari WASM/Edge/Python.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ReceiptVerifyInput {
    pub plan: String,
    pub tx_hash: String,
    pub owner_wallet: String,
    pub status_hex: String,
    pub tx_block_hex: String,
    pub latest_block_hex: String,
    pub logs: Vec<RpcLog>,
    pub now_ms: u64,
    #[serde(default)]
    pub current_tier: Option<String>,
    #[serde(default)]
    pub current_expires_ms: Option<u64>,
    #[serde(default)]
    pub min_confirmations: Option<u64>,
}

/// Hasil validasi instan sebelum request jaringan (untuk tombol 1-klik di frontend/WASM).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CheckoutPrecheckOutput {
    pub ok: bool,
    pub code: String,
    pub message: String,
    pub plan: Option<String>,
    pub normalized_tx_hash: Option<String>,
    pub expected_usdt: Option<String>,
    /// Diserialisasi sebagai string desimal agar aman dari batas presisi IEEE-754 di JavaScript.
    pub expected_wei: Option<String>,
}

/// Hasil verifikasi lengkap receipt on-chain beserta hak fitur yang langsung terbuka.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ReceiptVerifyOutput {
    pub ok: bool,
    pub code: String,
    pub message: String,
    pub confirmations: u64,
    /// Diserialisasi sebagai string desimal untuk menjaga presisi 18 desimal di JavaScript.
    pub expected_wei: String,
    pub received_wei: String,
    pub shortfall_wei: String,
    pub received_usdt: String,
    pub matching_logs: u32,
    pub entitlement: Option<EntitlementUnlock>,
}

fn is_ascii_hex(s: &str) -> bool {
    !s.is_empty() && s.bytes().all(|b| b.is_ascii_hexdigit())
}

/// Validasi & normalisasi Transaction Hash BSC (`0x` + tepat 64 karakter hex).
pub fn validate_tx_hash(raw: &str) -> Result<String, &'static str> {
    let trimmed = raw.trim();
    if trimmed.len() != 66 {
        return Err("TXID harus diawali 0x dan terdiri dari 66 karakter.");
    }
    let rest = trimmed
        .strip_prefix("0x")
        .or_else(|| trimmed.strip_prefix("0X"))
        .ok_or("TXID harus diawali 0x dan terdiri dari 66 karakter.")?;
    if !is_ascii_hex(rest) {
        return Err("TXID hanya boleh memuat karakter heksadesimal (0-9, a-f).");
    }
    Ok(format!("0x{}", rest.to_ascii_lowercase()))
}

/// Validasi & normalisasi alamat wallet/kontrak BSC (`0x` + tepat 40 karakter hex).
pub fn validate_wallet_address(raw: &str) -> Result<String, &'static str> {
    let trimmed = raw.trim();
    if trimmed.len() != 42 {
        return Err("Alamat wallet BEP20 harus diawali 0x dan terdiri dari 42 karakter.");
    }
    let rest = trimmed
        .strip_prefix("0x")
        .or_else(|| trimmed.strip_prefix("0X"))
        .ok_or("Alamat wallet BEP20 harus diawali 0x dan terdiri dari 42 karakter.")?;
    if !is_ascii_hex(rest) {
        return Err("Alamat wallet BEP20 mengandung karakter non-heksadesimal.");
    }
    Ok(format!("0x{}", rest.to_ascii_lowercase()))
}

/// Parsing nilai hex RPC (`0x...`) ke `u128` tanpa overflow >128 bit.
pub fn parse_hex_u128(raw: &str) -> Result<u128, &'static str> {
    let trimmed = raw.trim();
    let rest = trimmed
        .strip_prefix("0x")
        .or_else(|| trimmed.strip_prefix("0X"))
        .ok_or("Nilai hex RPC harus diawali 0x.")?;
    if !is_ascii_hex(rest) {
        return Err("Nilai hex RPC tidak valid.");
    }
    let stripped = rest.trim_start_matches('0');
    if stripped.is_empty() {
        return Ok(0);
    }
    if stripped.len() > 32 {
        return Err("Nilai uint256 melebihi kapasitas aman u128.");
    }
    u128::from_str_radix(stripped, 16).map_err(|_| "Gagal membaca angka hex RPC.")
}

/// Cek apakah `topic` ABI 32-byte (`0x` + 24 nol + 40 hex alamat) cocok dengan `wallet_lower`.
pub fn topic_matches_wallet(topic: &str, wallet_lower: &str) -> bool {
    let t = topic.trim();
    if t.len() != 66 || wallet_lower.len() != 42 {
        return false;
    }
    let t_body = match t.strip_prefix("0x").or_else(|| t.strip_prefix("0X")) {
        Some(b) => b,
        None => return false,
    };
    let w_body = match wallet_lower.strip_prefix("0x") {
        Some(b) => b,
        None => return false,
    };
    if !is_ascii_hex(t_body) {
        return false;
    }
    let (pad, addr) = t_body.split_at(24);
    pad.bytes().all(|b| b == b'0') && addr.eq_ignore_ascii_case(w_body)
}

/// Format persis `wei` (18 desimal) menjadi string desimal USDT tanpa floating-point.
pub fn format_wei_to_usdt(wei: u128) -> String {
    let whole = wei / WEI_PER_USDT;
    let frac = wei % WEI_PER_USDT;
    if frac == 0 {
        return format!("{}.00", whole);
    }
    let mut frac_str = format!("{:018}", frac);
    while frac_str.len() > 2 && frac_str.ends_with('0') {
        frac_str.pop();
    }
    format!("{}.{}", whole, frac_str)
}

/// Menghasilkan daftar fitur aktif untuk paket tertentu sesuai `data/tier_policy.json`.
pub fn build_entitlement_unlock(
    plan: PlanKey,
    expires_at_ms: u64,
    is_upgrade: bool,
    is_renewal: bool,
) -> EntitlementUnlock {
    let (scanner_enabled, scanner_mode, patterns): (bool, &str, Vec<&str>) = match plan {
        PlanKey::Pemula => (false, "locked", vec![]),
        PlanKey::Pro => (true, "standard", vec!["SNR", "SND"]),
        PlanKey::Eksklusif => (
            true,
            "fast",
            vec!["FVG", "SNR", "SND", "+OB", "-OB", "RBS", "SBR", "BOS", "CHoCH"],
        ),
    };
    EntitlementUnlock {
        tier: plan.as_str().to_owned(),
        chart_unlocked: true,
        scanner_enabled,
        scanner_mode: scanner_mode.to_owned(),
        allowed_patterns: patterns.into_iter().map(str::to_owned).collect(),
        expires_at_ms,
        is_upgrade,
        is_renewal,
    }
}

/// Menghitung masa aktif & menolak downgrade ketika paket lebih tinggi masih aktif.
pub fn compute_activation(
    target: PlanKey,
    current_tier: Option<&str>,
    current_expires_ms: Option<u64>,
    now_ms: u64,
) -> Result<EntitlementUnlock, (&'static str, &'static str)> {
    let cur_exp = current_expires_ms.unwrap_or(0);
    let cur_active = cur_exp > now_ms;
    let cur_plan = current_tier.and_then(PlanKey::parse);

    if cur_active {
        if let Some(active_plan) = cur_plan {
            if target.rank() < active_plan.rank() {
                return Err((
                    "DOWNGRADE_BLOCKED",
                    "Tidak bisa menurunkan paket selama paket yang lebih tinggi masih aktif.",
                ));
            }
            if target.rank() == active_plan.rank() {
                let next_exp = cur_exp.saturating_add(THIRTY_DAYS_MS);
                return Ok(build_entitlement_unlock(target, next_exp, false, true));
            }
            let next_exp = now_ms.saturating_add(THIRTY_DAYS_MS);
            return Ok(build_entitlement_unlock(target, next_exp, true, false));
        }
    }

    let next_exp = now_ms.saturating_add(THIRTY_DAYS_MS);
    Ok(build_entitlement_unlock(target, next_exp, false, false))
}

/// Pre-check instan (<1 ms di WASM) sebelum frontend mengirim HTTP ke Edge Function.
pub fn precheck_checkout(plan_raw: &str, tx_hash_raw: &str) -> CheckoutPrecheckOutput {
    let plan = match PlanKey::parse(plan_raw) {
        Some(p) => p,
        None => {
            return CheckoutPrecheckOutput {
                ok: false,
                code: "INVALID_PLAN".to_owned(),
                message: "Paket tidak dikenali. Pilih pemula, pro, atau eksklusif.".to_owned(),
                plan: None,
                normalized_tx_hash: None,
                expected_usdt: None,
                expected_wei: None,
            };
        }
    };
    let tx_hash = match validate_tx_hash(tx_hash_raw) {
        Ok(h) => h,
        Err(msg) => {
            return CheckoutPrecheckOutput {
                ok: false,
                code: "INVALID_TX_HASH".to_owned(),
                message: msg.to_owned(),
                plan: Some(plan.as_str().to_owned()),
                normalized_tx_hash: None,
                expected_usdt: Some(plan.price_usdt_label().to_owned()),
                expected_wei: Some(plan.price_wei().to_string()),
            };
        }
    };
    CheckoutPrecheckOutput {
        ok: true,
        code: "READY".to_owned(),
        message: "Format TXID & paket valid. Siap dikonfirmasi on-chain.".to_owned(),
        plan: Some(plan.as_str().to_owned()),
        normalized_tx_hash: Some(tx_hash),
        expected_usdt: Some(plan.price_usdt_label().to_owned()),
        expected_wei: Some(plan.price_wei().to_string()),
    }
}

fn fail_receipt(
    code: &str,
    message: &str,
    expected_wei: u128,
    received_wei: u128,
    confirmations: u64,
    matching_logs: u32,
) -> ReceiptVerifyOutput {
    let shortfall = expected_wei.saturating_sub(received_wei);
    ReceiptVerifyOutput {
        ok: false,
        code: code.to_owned(),
        message: message.to_owned(),
        confirmations,
        expected_wei: expected_wei.to_string(),
        received_wei: received_wei.to_string(),
        shortfall_wei: shortfall.to_string(),
        received_usdt: format_wei_to_usdt(received_wei),
        matching_logs,
        entitlement: None,
    }
}

/// Verifikasi penuh log `Transfer` USDT BEP20 dari receipt transaksi BSC dan buka fitur paket.
pub fn verify_bep20_receipt(input: &ReceiptVerifyInput) -> ReceiptVerifyOutput {
    let plan = match PlanKey::parse(&input.plan) {
        Some(p) => p,
        None => return fail_receipt("INVALID_PLAN", "Paket tidak dikenali.", 0, 0, 0, 0),
    };
    let expected_wei = plan.price_wei();

    if validate_tx_hash(&input.tx_hash).is_err() {
        return fail_receipt("INVALID_TX_HASH", "Format TXID tidak valid.", expected_wei, 0, 0, 0);
    }
    let owner_wallet = match validate_wallet_address(&input.owner_wallet) {
        Ok(w) => w,
        Err(msg) => return fail_receipt("INVALID_OWNER_WALLET", msg, expected_wei, 0, 0, 0),
    };

    let status = match parse_hex_u128(&input.status_hex) {
        Ok(v) => v,
        Err(msg) => return fail_receipt("INVALID_STATUS", msg, expected_wei, 0, 0, 0),
    };
    if status != 1 {
        return fail_receipt(
            "TX_FAILED_ON_CHAIN",
            "Transaksi gagal (reverted) di jaringan BNB Smart Chain.",
            expected_wei,
            0,
            0,
            0,
        );
    }

    let tx_block = match parse_hex_u128(&input.tx_block_hex) {
        Ok(v) => v,
        Err(msg) => return fail_receipt("INVALID_TX_BLOCK", msg, expected_wei, 0, 0, 0),
    };
    let latest_block = match parse_hex_u128(&input.latest_block_hex) {
        Ok(v) => v,
        Err(msg) => return fail_receipt("INVALID_LATEST_BLOCK", msg, expected_wei, 0, 0, 0),
    };
    let tx_block_u64 = match u64::try_from(tx_block) {
        Ok(v) => v,
        Err(_) => {
            return fail_receipt(
                "INVALID_TX_BLOCK",
                "Nomor blok transaksi di luar batas.",
                expected_wei,
                0,
                0,
                0,
            );
        }
    };
    let latest_block_u64 = match u64::try_from(latest_block) {
        Ok(v) => v,
        Err(_) => {
            return fail_receipt(
                "INVALID_LATEST_BLOCK",
                "Nomor blok terbaru di luar batas.",
                expected_wei,
                0,
                0,
                0,
            );
        }
    };
    let confirmations = if latest_block_u64 >= tx_block_u64 {
        latest_block_u64.saturating_sub(tx_block_u64).saturating_add(1)
    } else {
        0
    };
    let min_conf = input.min_confirmations.unwrap_or(MIN_CONFIRMATIONS);
    if confirmations < min_conf {
        return fail_receipt(
            "WAIT_CONFIRMATIONS",
            "Konfirmasi blok BSC belum mencukupi. Coba klik verifikasi beberapa detik lagi.",
            expected_wei,
            0,
            confirmations,
            0,
        );
    }

    let mut received_wei: u128 = 0;
    let mut matching_logs: u32 = 0;
    for log in &input.logs {
        if log.removed {
            continue;
        }
        if !log.address.trim().eq_ignore_ascii_case(USDT_BEP20_CONTRACT) {
            continue;
        }
        if log.topics.len() < 3 {
            continue;
        }
        if !log.topics[0].trim().eq_ignore_ascii_case(TRANSFER_TOPIC) {
            continue;
        }
        if !topic_matches_wallet(&log.topics[2], &owner_wallet) {
            continue;
        }
        let amount = match parse_hex_u128(&log.data) {
            Ok(v) => v,
            Err(_) => {
                return fail_receipt(
                    "INVALID_LOG_DATA",
                    "Nominal transfer pada log USDT BEP20 tidak valid.",
                    expected_wei,
                    received_wei,
                    confirmations,
                    matching_logs,
                );
            }
        };
        received_wei = match received_wei.checked_add(amount) {
            Some(total) => total,
            None => {
                return fail_receipt(
                    "AMOUNT_OVERFLOW",
                    "Total nominal transfer melebihi batas aman.",
                    expected_wei,
                    u128::MAX,
                    confirmations,
                    matching_logs,
                );
            }
        };
        matching_logs = matching_logs.saturating_add(1);
    }

    if matching_logs == 0 {
        return fail_receipt(
            "NO_MATCHING_TRANSFER",
            "Tidak ditemukan transfer USDT (BEP20) ke alamat wallet tujuan pada TXID ini.",
            expected_wei,
            0,
            confirmations,
            0,
        );
    }
    if received_wei < expected_wei {
        return fail_receipt(
            "AMOUNT_INSUFFICIENT",
            "Nominal USDT BEP20 yang diterima kurang dari harga paket yang dipilih.",
            expected_wei,
            received_wei,
            confirmations,
            matching_logs,
        );
    }

    let entitlement = match compute_activation(
        plan,
        input.current_tier.as_deref(),
        input.current_expires_ms,
        input.now_ms,
    ) {
        Ok(ent) => ent,
        Err((code, msg)) => {
            return fail_receipt(code, msg, expected_wei, received_wei, confirmations, matching_logs);
        }
    };

    ReceiptVerifyOutput {
        ok: true,
        code: "CONFIRMED".to_owned(),
        message: "Pembayaran USDT BEP20 terkonfirmasi. Fitur paket langsung aktif.".to_owned(),
        confirmations,
        expected_wei: expected_wei.to_string(),
        received_wei: received_wei.to_string(),
        shortfall_wei: "0".to_owned(),
        received_usdt: format_wei_to_usdt(received_wei),
        matching_logs,
        entitlement: Some(entitlement),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const OWNER: &str = "0x1111111111111111111111111111111111111111";
    const OWNER_TOPIC: &str = "0x0000000000000000000000001111111111111111111111111111111111111111";
    const SENDER_TOPIC: &str = "0x0000000000000000000000002222222222222222222222222222222222222222";
    const SAMPLE_TX: &str = "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";

    fn valid_log(amount_wei: u128) -> RpcLog {
        RpcLog {
            address: USDT_BEP20_CONTRACT.to_owned(),
            topics: vec![
                TRANSFER_TOPIC.to_owned(),
                SENDER_TOPIC.to_owned(),
                OWNER_TOPIC.to_owned(),
            ],
            data: format!("0x{:064x}", amount_wei),
            removed: false,
        }
    }

    fn base_input(plan: &str, amount_wei: u128) -> ReceiptVerifyInput {
        ReceiptVerifyInput {
            plan: plan.to_owned(),
            tx_hash: SAMPLE_TX.to_owned(),
            owner_wallet: OWNER.to_owned(),
            status_hex: "0x1".to_owned(),
            tx_block_hex: "0x100".to_owned(),
            latest_block_hex: "0x102".to_owned(),
            logs: vec![valid_log(amount_wei)],
            now_ms: 1_798_514_000_000,
            current_tier: None,
            current_expires_ms: None,
            min_confirmations: None,
        }
    }

    #[test]
    fn exact_prices_match_edge_function() {
        assert_eq!(PlanKey::Pemula.price_cents(), 164);
        assert_eq!(PlanKey::Pro.price_cents(), 1630);
        assert_eq!(PlanKey::Eksklusif.price_cents(), 2988);
        assert_eq!(PlanKey::Pro.price_wei(), 16_300_000_000_000_000_000);
        assert_eq!(format_wei_to_usdt(PlanKey::Eksklusif.price_wei()), "29.88");
        assert_eq!(format_wei_to_usdt(PlanKey::Pemula.price_wei() - 1), "1.639999999999999999");
    }

    #[test]
    fn precheck_catches_invalid_inputs_immediately() {
        assert!(!precheck_checkout("vip", SAMPLE_TX).ok);
        assert!(!precheck_checkout("pro", "0x1234").ok);
        let ok = precheck_checkout("PRO", &SAMPLE_TX.to_ascii_uppercase());
        assert!(ok.ok);
        assert_eq!(ok.normalized_tx_hash.as_deref(), Some(SAMPLE_TX));
        assert_eq!(ok.expected_wei.as_deref(), Some("16300000000000000000"));
    }

    #[test]
    fn confirms_pro_and_unlocks_snr_snd() {
        let out = verify_bep20_receipt(&base_input("pro", PlanKey::Pro.price_wei()));
        assert!(out.ok);
        assert_eq!(out.confirmations, 3);
        assert!(out.entitlement.is_some());
        if let Some(ent) = out.entitlement {
            assert_eq!(ent.tier, "pro");
            assert!(ent.scanner_enabled);
            assert_eq!(ent.scanner_mode, "standard");
            assert_eq!(ent.allowed_patterns, vec!["SNR", "SND"]);
        }
    }

    #[test]
    fn rejects_short_by_one_wei_wrong_contract_and_reorg_log() {
        let short = verify_bep20_receipt(&base_input("pro", PlanKey::Pro.price_wei() - 1));
        assert!(!short.ok);
        assert_eq!(short.code, "AMOUNT_INSUFFICIENT");
        assert_eq!(short.shortfall_wei, "1");

        let mut wrong_contract = base_input("pro", PlanKey::Pro.price_wei());
        wrong_contract.logs[0].address = "0x000000000000000000000000000000000000dead".to_owned();
        assert_eq!(verify_bep20_receipt(&wrong_contract).code, "NO_MATCHING_TRANSFER");

        let mut removed = base_input("pro", PlanKey::Pro.price_wei());
        removed.logs[0].removed = true;
        assert_eq!(verify_bep20_receipt(&removed).code, "NO_MATCHING_TRANSFER");
    }

    #[test]
    fn rejects_low_confirmations_and_active_downgrade() {
        let mut low = base_input("pemula", PlanKey::Pemula.price_wei());
        low.latest_block_hex = "0x101".to_owned();
        assert_eq!(verify_bep20_receipt(&low).code, "WAIT_CONFIRMATIONS");

        let mut downgrade = base_input("pemula", PlanKey::Pemula.price_wei());
        downgrade.current_tier = Some("eksklusif".to_owned());
        downgrade.current_expires_ms = Some(downgrade.now_ms + 10_000);
        assert_eq!(verify_bep20_receipt(&downgrade).code, "DOWNGRADE_BLOCKED");
    }

    #[test]
    fn extends_same_tier_and_rejects_bad_topic_padding() {
        let mut renew = base_input("eksklusif", PlanKey::Eksklusif.price_wei());
        let future_exp = renew.now_ms + 500_000;
        renew.current_tier = Some("eksklusif".to_owned());
        renew.current_expires_ms = Some(future_exp);
        let out = verify_bep20_receipt(&renew);
        assert!(out.ok);
        assert!(out.entitlement.is_some());
        if let Some(ent) = out.entitlement {
            assert!(ent.is_renewal);
            assert_eq!(ent.expires_at_ms, future_exp + THIRTY_DAYS_MS);
            assert_eq!(ent.allowed_patterns.len(), 9);
        }

        let bad_pad = "0x00000000000000000000000a1111111111111111111111111111111111111111";
        assert!(!topic_matches_wallet(bad_pad, OWNER));
    }

    #[test]
    fn sums_split_transfers_in_same_tx() {
        let mut split = base_input("pro", 10_000_000_000_000_000_000);
        split.logs.push(valid_log(6_300_000_000_000_000_000));
        let out = verify_bep20_receipt(&split);
        assert!(out.ok);
        assert_eq!(out.matching_logs, 2);
        assert_eq!(out.received_usdt, "16.30");
    }
}
