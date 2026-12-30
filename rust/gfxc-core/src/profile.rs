use serde::{Deserialize, Serialize};

pub const NEUTRAL_DISPLAY_NAME: &str = "Trader";
pub const NEUTRAL_HANDLE: &str = "@trader";
pub const NEUTRAL_ACCOUNT_ID: &str = "-";
pub const NEUTRAL_JOINED: &str = "-";
pub const NEUTRAL_HERO_BADGE: &str = "FREE ACCESS";
pub const PROFILE_STORAGE_KEY_PREFIX: &str = "gfxc_profil_v1__";

pub const PROFILE_CACHE_KEYS: &[&str] = &[
    "genz_profile_cache",
    "gfxc_profil_v1",
    "gfxc_user_profile_v1",
    "gf_user_email",
    "gf_active_plan",
    "gf_welcome_username",
    "gf_username",
    "trader_username",
    "username",
];

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct ProfileResolveInput {
    pub user_id: String,
    pub email: String,
    pub username: String,
    pub full_name: String,
    pub role: String,
    pub plan: String,
    pub is_vip: bool,
    pub is_pro: bool,
    pub cache_user_id: String,
    pub cache_email: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ProfileView {
    pub is_dev: bool,
    pub cache_matches_user: bool,
    pub display_name: String,
    pub handle: String,
    pub account_id: String,
    pub hero_title: String,
    pub hero_badge: String,
    pub subtitle: String,
    pub joined: String,
    pub phone: String,
    pub role_tier: String,
}

pub fn profile_storage_keys() -> &'static [&'static str] {
    PROFILE_CACHE_KEYS
}

pub fn profile_storage_key_for(user_id: &str, email: &str) -> String {
    let raw = if !user_id.trim().is_empty() {
        user_id.trim().to_ascii_lowercase()
    } else {
        email.trim().to_ascii_lowercase()
    };
    let mut sanitized = String::with_capacity(raw.len());
    let mut prev_us = false;
    for ch in raw.chars() {
        if ch.is_ascii_alphanumeric() || matches!(ch, '.' | '_' | '@' | '-') {
            sanitized.push(ch);
            prev_us = false;
        } else if !prev_us {
            sanitized.push('_');
            prev_us = true;
        }
    }
    if sanitized.trim_matches('_').is_empty() {
        String::new()
    } else {
        format!("{PROFILE_STORAGE_KEY_PREFIX}{sanitized}")
    }
}

pub fn is_synthetic_passkey_id(id: &str) -> bool {
    id.trim().eq_ignore_ascii_case("pk-default")
}

pub fn is_developer_role(role: &str) -> bool {
    matches!(role.trim().to_ascii_lowercase().as_str(), "developer" | "dev")
}

pub fn format_account_id(user_id: &str) -> String {
    let cleaned: String = user_id
        .chars()
        .filter(|c| c.is_ascii_alphanumeric())
        .take(5)
        .collect();
    if cleaned.is_empty() {
        NEUTRAL_ACCOUNT_ID.to_string()
    } else {
        format!("GZ-{}", cleaned.to_ascii_uppercase())
    }
}

pub fn cache_matches_session(
    session_id: &str,
    session_email: &str,
    cache_id: &str,
    cache_email: &str,
) -> bool {
    let sid = session_id.trim();
    let cid = cache_id.trim();
    if !sid.is_empty() && !cid.is_empty() {
        return sid.eq_ignore_ascii_case(cid);
    }
    let semail = session_email.trim();
    let cemail = cache_email.trim();
    if !semail.is_empty() && !cemail.is_empty() {
        return semail.eq_ignore_ascii_case(cemail);
    }
    false
}

fn is_stale_dev_label(val: &str) -> bool {
    let v = val.trim().trim_start_matches('@').to_ascii_lowercase();
    v == "developer" || v == "developer gfx"
}

fn email_local_part(email: &str) -> String {
    email
        .trim()
        .split('@')
        .next()
        .unwrap_or("")
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'))
        .collect()
}

pub fn resolve_profile_view(input: &ProfileResolveInput) -> ProfileView {
    let is_dev = is_developer_role(&input.role);
    let has_cache_meta = !input.cache_user_id.trim().is_empty()
        || !input.cache_email.trim().is_empty();
    let cache_matches_user = cache_matches_session(
        &input.user_id,
        &input.email,
        &input.cache_user_id,
        &input.cache_email,
    );
    let trust_plan = !has_cache_meta || cache_matches_user;

    let raw_name = if !input.username.trim().is_empty() {
        input.username.trim()
    } else {
        input.full_name.trim()
    };
    let clean_name = if !is_dev && is_stale_dev_label(raw_name) {
        ""
    } else {
        raw_name
    };
    let local = email_local_part(&input.email);

    let display_name = if !clean_name.is_empty() {
        clean_name.to_string()
    } else if is_dev {
        "Developer".to_string()
    } else if !local.is_empty() {
        local.clone()
    } else {
        NEUTRAL_DISPLAY_NAME.to_string()
    };

    let raw_handle = input.username.trim();
    let clean_handle = if !is_dev && is_stale_dev_label(raw_handle) {
        ""
    } else {
        raw_handle
    };
    let handle = if !clean_handle.is_empty() {
        if clean_handle.starts_with('@') {
            clean_handle.to_string()
        } else {
            format!("@{clean_handle}")
        }
    } else if is_dev {
        "@Developer".to_string()
    } else if !local.is_empty() {
        format!("@{local}")
    } else {
        NEUTRAL_HANDLE.to_string()
    };

    let plan_lc = if trust_plan {
        input.plan.trim().to_ascii_lowercase()
    } else {
        String::new()
    };
    let vip_flag = trust_plan && input.is_vip;
    let pro_flag = trust_plan && input.is_pro;

    let (hero_badge, role_tier) = if is_dev {
        ("DEVELOPER VIP".to_string(), "developer".to_string())
    } else if vip_flag
        || plan_lc.contains("vip")
        || plan_lc.contains("ultimate")
        || plan_lc.contains("elite")
    {
        ("VIP ACCESS".to_string(), "vip".to_string())
    } else if pro_flag || plan_lc.contains("pro") || plan_lc.contains("premium") {
        ("PRO ACCESS".to_string(), "pro".to_string())
    } else if plan_lc.contains("basic") || plan_lc.contains("starter") {
        ("BASIC ACCESS".to_string(), "basic".to_string())
    } else {
        (NEUTRAL_HERO_BADGE.to_string(), "free".to_string())
    };

    ProfileView {
        is_dev,
        cache_matches_user,
        hero_title: format!("{} • ELITE PRO TERMINAL", display_name.to_uppercase()),
        display_name,
        handle,
        account_id: format_account_id(&input.user_id),
        hero_badge,
        subtitle: if is_dev {
            "Developer GFX".to_string()
        } else {
            String::new()
        },
        joined: NEUTRAL_JOINED.to_string(),
        phone: String::new(),
        role_tier,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn non_dev_empty_never_falls_back_to_developer() {
        let v = resolve_profile_view(&ProfileResolveInput::default());
        assert!(!v.is_dev);
        assert_eq!(v.display_name, "Trader");
        assert_eq!(v.handle, "@trader");
        assert_eq!(v.account_id, "-");
        assert_eq!(v.hero_badge, "FREE ACCESS");
        assert!(!v.hero_title.contains("DEVELOPER"));
        assert!(v.subtitle.is_empty());
        assert!(v.phone.is_empty());
    }

    #[test]
    fn non_dev_strips_stale_developer_labels() {
        let v = resolve_profile_view(&ProfileResolveInput {
            user_id: "04619abc-1234-5678".to_string(),
            email: "anjas017@example.com".to_string(),
            username: "@Developer".to_string(),
            full_name: "Developer".to_string(),
            role: "user".to_string(),
            ..ProfileResolveInput::default()
        });
        assert!(!v.is_dev);
        assert_eq!(v.account_id, "GZ-04619");
        assert_eq!(v.display_name, "anjas017");
        assert_eq!(v.handle, "@anjas017");
        assert_eq!(v.hero_badge, "FREE ACCESS");
    }

    #[test]
    fn legit_developer_keeps_developer_identity() {
        let v = resolve_profile_view(&ProfileResolveInput {
            user_id: "48cd6fff".to_string(),
            role: "developer".to_string(),
            ..ProfileResolveInput::default()
        });
        assert!(v.is_dev);
        assert_eq!(v.display_name, "Developer");
        assert_eq!(v.handle, "@Developer");
        assert_eq!(v.hero_badge, "DEVELOPER VIP");
        assert_eq!(v.subtitle, "Developer GFX");
        assert_eq!(v.role_tier, "developer");
    }

    #[test]
    fn mismatched_cache_drops_stale_plan_flags() {
        let v = resolve_profile_view(&ProfileResolveInput {
            user_id: "user-b".to_string(),
            email: "b@example.com".to_string(),
            role: "user".to_string(),
            plan: "vip".to_string(),
            is_vip: true,
            is_pro: true,
            cache_user_id: "user-a".to_string(),
            cache_email: "a@example.com".to_string(),
            ..ProfileResolveInput::default()
        });
        assert!(!v.cache_matches_user);
        assert_eq!(v.hero_badge, "FREE ACCESS");
        assert_eq!(v.role_tier, "free");
    }

    #[test]
    fn scoped_storage_key_isolates_accounts() {
        let a = profile_storage_key_for("uid-alpha", "a@example.com");
        let b = profile_storage_key_for("uid-beta", "b@example.com");
        assert_eq!(a, "gfxc_profil_v1__uid-alpha");
        assert_eq!(b, "gfxc_profil_v1__uid-beta");
        assert_ne!(a, b);
        assert!(profile_storage_key_for("", "").is_empty());
        assert!(is_synthetic_passkey_id("pk-default"));
        assert!(!is_synthetic_passkey_id("pk-1735550000000"));
    }
}
