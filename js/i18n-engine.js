/* === GFXC_HYBRID_LANG_ENGINE_V3_1 ===
 * Universal Direct Translation Engine V3.1 (64 bahasa, 0 token AI)
 * - 1 string per request (0 cross-line reordering di Arab/CJK/Indic)
 * - Bounded concurrency pool (max 3), global 429 cooldown, per-key backoff
 * - Subscriber Map (0 full-DOM TreeWalker setelah response)
 * - Lightweight MutationObserver (tanpa class/style/touchend sweep)
 * - Unified case-sensitive TOKEN_PASS_A (ticker/pair/Rust/Python/0 token)
 * - Masked cache key (sl::masked) + #gfHeroTitle splitter (0 PII leak)
 * - Default sl=id untuk UI, sl=auto khusus News / kalimat Inggris
 * - Anti-thrash guard untuk node yang di-poll ulang (mis. Chart.js:2776)
 */
(function () {
  if (typeof window === "undefined" || window.__gfxcLangV31Ready) return;
  window.__gfxcLangV31Ready = true;

  const STORE_KEY = "gfxc_app_lang";
  const CACHE_PREFIX = "gfxc_tr_v31_";
  const OLD_CACHE_PREFIX = "gfxc_tr_v3_";
  const MAX_CACHE = 1200;
  const IS_ID_DEVICE = /^id\b/i.test(String((typeof navigator !== "undefined" && navigator.language) || ""));

  // 64 bahasa (id + 63 target)
  const LANGS = [
    { code: "id", native: "Bahasa Indonesia", idLabel: IS_ID_DEVICE ? "(bahasa perangkat)" : "Bahasa Indonesia", short: "Indonesia", rtl: 0 },
    { code: "af", native: "Afrikaans", idLabel: "Afrikaans", short: "Afrikaans", rtl: 0 },
    { code: "sq", native: "Shqip", idLabel: "Albania", short: "Shqip", rtl: 0 },
    { code: "am", native: "አማርኛ", idLabel: "Amharik", short: "አማርኛ", rtl: 0 },
    { code: "ar", native: "العربية", idLabel: "Arab", short: "العربية", rtl: 1 },
    { code: "az", native: "Azərbaycan dili", idLabel: "Azerbaijani", short: "Azərbaycan", rtl: 0 },
    { code: "bn", native: "বাংলা", idLabel: "Bengali", short: "বাংলা", rtl: 0 },
    { code: "bg", native: "Български", idLabel: "Bulgaria", short: "Български", rtl: 0 },
    { code: "ca", native: "Català", idLabel: "Katalan", short: "Català", rtl: 0 },
    { code: "zh-CN", native: "简体中文", idLabel: "Mandarin Sederhana", short: "简体中文", rtl: 0 },
    { code: "zh-HK", native: "繁體中文 (香港)", idLabel: "Mandarin Tradisional (Hong Kong)", short: "繁體 (HK)", rtl: 0 },
    { code: "zh-TW", native: "繁體中文 (台灣)", idLabel: "Mandarin Tradisional (Taiwan)", short: "繁體 (TW)", rtl: 0 },
    { code: "hr", native: "Hrvatski", idLabel: "Kroasia", short: "Hrvatski", rtl: 0 },
    { code: "cs", native: "Čeština", idLabel: "Cheska", short: "Čeština", rtl: 0 },
    { code: "da", native: "Dansk", idLabel: "Dansk", short: "Dansk", rtl: 0 },
    { code: "nl", native: "Nederlands", idLabel: "Belanda", short: "Nederlands", rtl: 0 },
    { code: "en", native: "English", idLabel: "Inggris", short: "English", rtl: 0 },
    { code: "et", native: "Eesti", idLabel: "Esti", short: "Eesti", rtl: 0 },
    { code: "fil", native: "Filipino", idLabel: "Filipino", short: "Filipino", rtl: 0 },
    { code: "fi", native: "Suomi", idLabel: "Suomi", short: "Suomi", rtl: 0 },
    { code: "fr", native: "Français", idLabel: "Prancis", short: "Français", rtl: 0 },
    { code: "de", native: "Deutsch", idLabel: "Jerman", short: "Deutsch", rtl: 0 },
    { code: "el", native: "Ελληνικά", idLabel: "Yunani", short: "Ελληνικά", rtl: 0 },
    { code: "gu", native: "ગુજરાતી", idLabel: "Gujarat", short: "ગુજરાતી", rtl: 0 },
    { code: "ha", native: "Hausa", idLabel: "Hausa", short: "Hausa", rtl: 0 },
    { code: "he", native: "עברית", idLabel: "Ibrani", short: "עברית", rtl: 1 },
    { code: "hi", native: "हिन्दी", idLabel: "Hindi", short: "हिन्दी", rtl: 0 },
    { code: "hu", native: "Magyar", idLabel: "Hungaria", short: "Magyar", rtl: 0 },
    { code: "ga", native: "Gaeilge", idLabel: "Irlandia", short: "Gaeilge", rtl: 0 },
    { code: "it", native: "Italiano", idLabel: "Italia", short: "Italiano", rtl: 0 },
    { code: "ja", native: "日本語", idLabel: "Jepang", short: "日本語", rtl: 0 },
    { code: "kn", native: "ಕನ್ನಡ", idLabel: "Kannada", short: "ಕನ್ನಡ", rtl: 0 },
    { code: "kk", native: "Қазақ тілі", idLabel: "Kazakh", short: "Қазақ", rtl: 0 },
    { code: "ko", native: "한국어", idLabel: "Korea", short: "한국어", rtl: 0 },
    { code: "lo", native: "ລາວ", idLabel: "Lao", short: "ລາວ", rtl: 0 },
    { code: "lv", native: "Latviešu", idLabel: "Latvi", short: "Latviešu", rtl: 0 },
    { code: "lt", native: "Lietuvių", idLabel: "Lituavi", short: "Lituavi", rtl: 0 },
    { code: "mk", native: "Македонски", idLabel: "Makedonia", short: "Македонски", rtl: 0 },
    { code: "ms", native: "Melayu", idLabel: "Melayu", short: "Melayu", rtl: 0 },
    { code: "ml", native: "മലയാളം", idLabel: "Malayalam", short: "മലയാളം", rtl: 0 },
    { code: "mr", native: "मराठी", idLabel: "Marathi", short: "मराठी", rtl: 0 },
    { code: "nb", native: "Norsk bokmål", idLabel: "Bokmål Norwegia", short: "Norsk", rtl: 0 },
    { code: "om", native: "Oromoo", idLabel: "Oromo", short: "Oromoo", rtl: 0 },
    { code: "fa", native: "فارسی", idLabel: "Persia", short: "فارسی", rtl: 1 },
    { code: "pl", native: "Polski", idLabel: "Polski", short: "Polski", rtl: 0 },
    { code: "pt-BR", native: "Português (Brasil)", idLabel: "Portugis (Brasil)", short: "Português (BR)", rtl: 0 },
    { code: "pt-PT", native: "Português (Portugal)", idLabel: "Portugis (Portugal)", short: "Português (PT)", rtl: 0 },
    { code: "pa", native: "ਪੰਜਾਬੀ", idLabel: "Punjabi", short: "ਪੰਜਾਬੀ", rtl: 0 },
    { code: "ro", native: "Română", idLabel: "Rumania", short: "Română", rtl: 0 },
    { code: "ru", native: "Русский", idLabel: "Rusia", short: "Русский", rtl: 0 },
    { code: "sr", native: "Српски", idLabel: "Serbia", short: "Српски", rtl: 0 },
    { code: "sk", native: "Slovenčina", idLabel: "Slovak", short: "Slovenčina", rtl: 0 },
    { code: "sl", native: "Slovenščina", idLabel: "Sloven", short: "Slovenščina", rtl: 0 },
    { code: "es", native: "Español", idLabel: "Spanyol", short: "Español", rtl: 0 },
    { code: "sw", native: "Kiswahili", idLabel: "Swahili", short: "Kiswahili", rtl: 0 },
    { code: "sv", native: "Svenska", idLabel: "Swedia", short: "Svenska", rtl: 0 },
    { code: "ta", native: "தமிழ்", idLabel: "Tamil", short: "தமிழ்", rtl: 0 },
    { code: "te", native: "తెలుగు", idLabel: "Telugu", short: "తెలుగు", rtl: 0 },
    { code: "th", native: "ไทย", idLabel: "Thai", short: "ไทย", rtl: 0 },
    { code: "tr", native: "Türkçe", idLabel: "Turki", short: "Türkçe", rtl: 0 },
    { code: "uk", native: "Українська", idLabel: "Ukraina", short: "Українська", rtl: 0 },
    { code: "ur", native: "اردو", idLabel: "Urdu", short: "اردو", rtl: 1 },
    { code: "uz", native: "O'zbek", idLabel: "Uzbek", short: "O'zbek", rtl: 0 },
    { code: "vi", native: "Tiếng Việt", idLabel: "Vietnam", short: "Tiếng Việt", rtl: 0 }
  ];

  const LANG_MAP = Object.create(null);
  for (let i = 0; i < LANGS.length; i++) LANG_MAP[LANGS[i].code] = LANGS[i];

  const API_CODE = {
    "zh-HK": "zh-TW",
    "pt-BR": "pt",
    "pt-PT": "pt",
    "fil": "tl",
    "he": "iw",
    "nb": "no"
  };

  // Layer 1: kamus lokal instan (0ms, istilah trading presisi)
  const DICT = {
    en: {
      "Beranda": "Home", "Chart": "Chart", "News": "News", "Calendar": "Calendar",
      "Paket": "Plans", "CS": "Support", "Profil": "Profile",
      "PENGATURAN & KEAMANAN": "SETTINGS & SECURITY", "Akun & Keamanan": "Account & Security",
      "Passkey, sandi, 2FA & keamanan": "Passkey, password, 2FA & security",
      "Bahasa Aplikasi": "App Language", "Indonesia & 63 bahasa lain": "English & 63 other languages",
      "Keluar dari Akun": "Log Out", "Pengembang": "Developer", "Edit Profil": "Edit Profile",
      "2FA Aktif": "2FA Active", "2FA Nonaktif": "2FA Off", "Aktif": "Active", "Nonaktif": "Off",
      "Standby": "Standby", "SIAGA": "STANDBY", "SIAGA (Event)": "STANDBY (Event)", "SIAGA (Aktif)": "STANDBY (Active)",
      "ELITE PRO TERMINAL": "ELITE PRO TERMINAL",
      "PERGERAKAN MARKET": "MARKET MOVERS", "Pergerakan Market": "Market Movers",
      "SINYAL CEPAT": "QUICK SIGNALS", "SETUP AI CHART": "AI CHART SETUP",
      "LIVE SIGNAL": "LIVE SIGNAL", "AI SENTIMENT": "AI SENTIMENT",
      "KALKULATOR LOT & RISIKO": "LOT & RISK CALCULATOR", "Lot Optimal": "Optimal Lot",
      "LOT OPTIMAL": "OPTIMAL LOT", "Saldo": "Balance", "Risiko": "Risk", "Stop Loss": "Stop Loss",
      "Nilai/poin": "Value/point", "Selesai 15m • Auto OFF": "15m Done • Auto OFF",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "15-minute session ended — auto OFF. Tap ON for new signals.",
      "Chart & AI Scanner Terkunci": "Chart & AI Scanner Locked",
      "BELUM BERLANGGANAN • TERKUNCI": "NOT SUBSCRIBED • LOCKED",
      "PENJELASAN & RINGKASAN": "EXPLANATION & SUMMARY", "PENJELASAN & RINGKASAN:": "EXPLANATION & SUMMARY:",
      "Ringkasan AI": "AI Summary", "Catatan:": "Note:", "Baca sumber": "Read source",
      "Memuat chart real-time Pepperstone...": "Loading real-time Pepperstone chart...",
      "Cari bahasa...": "Search language...", "Tutup": "Close",
      "Tidak ada bahasa yang cocok": "No matching language", "Menerapkan bahasa...": "Applying language..."
    },
    ms: {
      "Beranda": "Utama", "Chart": "Carta", "News": "Berita", "Calendar": "Kalendar",
      "Paket": "Pakej", "CS": "Sokongan", "Profil": "Profil",
      "PENGATURAN & KEAMANAN": "TETAPAN & KESELAMATAN", "Akun & Keamanan": "Akaun & Keselamatan",
      "Passkey, sandi, 2FA & keamanan": "Passkey, kata laluan, 2FA & keselamatan",
      "Bahasa Aplikasi": "Bahasa Aplikasi", "Indonesia & 63 bahasa lain": "Melayu & 63 bahasa lain",
      "Keluar dari Akun": "Log Keluar", "Pengembang": "Pembangun",
      "2FA Aktif": "2FA Aktif", "2FA Nonaktif": "2FA Tidak Aktif", "Aktif": "Aktif", "Nonaktif": "Tidak Aktif",
      "Standby": "Tunggu sedia", "SIAGA": "SIAGA", "SIAGA (Event)": "SIAGA (Event)",
      "PERGERAKAN MARKET": "PERGERAKAN PASARAN", "SINYAL CEPAT": "ISYARAT PANTAS", "SETUP AI CHART": "SETUP CARTA AI",
      "KALKULATOR LOT & RISIKO": "KALKULATOR LOT & RISIKO", "Lot Optimal": "Lot Optimum",
      "LOT OPTIMAL": "LOT OPTIMUM", "Saldo": "Baki", "Risiko": "Risiko",
      "Selesai 15m • Auto OFF": "15m Selesai • Auto OFF",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "Sesi 15 minit tamat — automatik OFF. Tekan ON untuk isyarat baharu.",
      "Chart & AI Scanner Terkunci": "Carta & Pengimbas AI Dikunci",
      "BELUM BERLANGGANAN • TERKUNCI": "BELUM MELANGGAN • DIKUNCI",
      "PENJELASAN & RINGKASAN:": "PENJELASAN & RINGKASAN:", "Ringkasan AI": "Ringkasan AI",
      "Catatan:": "Nota:", "Baca sumber": "Baca sumber",
      "Cari bahasa...": "Cari bahasa...", "Tutup": "Tutup",
      "Tidak ada bahasa yang cocok": "Tiada bahasa sepadan", "Menerapkan bahasa...": "Menetapkan bahasa..."
    },
    "zh-CN": {
      "Beranda": "首页", "Chart": "图表", "News": "新闻", "Calendar": "日历",
      "Paket": "套餐", "CS": "客服", "Profil": "个人资料",
      "PENGATURAN & KEAMANAN": "设置与安全", "Akun & Keamanan": "账户与安全",
      "Passkey, sandi, 2FA & keamanan": "通行密钥、密码、2FA 与安全",
      "Bahasa Aplikasi": "应用语言", "Indonesia & 63 bahasa lain": "简体中文及其他 63 种语言",
      "Keluar dari Akun": "退出登录", "Pengembang": "开发者",
      "2FA Aktif": "2FA 已启用", "2FA Nonaktif": "2FA 未启用", "Aktif": "已启用", "Nonaktif": "未启用",
      "Standby": "待机", "SIAGA": "待命", "SIAGA (Event)": "待命 (Event)", "SIAGA (Aktif)": "待命（已启用）",
      "ELITE PRO TERMINAL": "精英专业终端",
      "PERGERAKAN MARKET": "市场动向", "Pergerakan Market": "市场动向",
      "SINYAL CEPAT": "快速信号", "SETUP AI CHART": "AI 图表策略",
      "LIVE SIGNAL": "实时信号", "AI SENTIMENT": "AI 市场情绪",
      "KALKULATOR LOT & RISIKO": "手数与风险计算器", "Lot Optimal": "最佳手数",
      "LOT OPTIMAL": "最佳手数", "Saldo": "余额", "Risiko": "风险", "Stop Loss": "止损",
      "Nilai/poin": "每点价值", "Selesai 15m • Auto OFF": "15m 已结束 • 自动 OFF",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "15 分钟会话已结束，已自动 OFF。点击 ON 获取新信号。",
      "Chart & AI Scanner Terkunci": "图表与 AI 扫描器已锁定",
      "BELUM BERLANGGANAN • TERKUNCI": "未订阅 • 已锁定",
      "PENJELASAN & RINGKASAN": "解析与摘要", "PENJELASAN & RINGKASAN:": "解析与摘要：",
      "Ringkasan AI": "AI 摘要", "Catatan:": "备注：", "Baca sumber": "阅读原文",
      "Memuat chart real-time Pepperstone...": "正在加载 Pepperstone 实时图表...",
      "Cari bahasa...": "搜索语言...", "Tutup": "关闭",
      "Tidak ada bahasa yang cocok": "未找到匹配的语言", "Menerapkan bahasa...": "正在应用语言..."
    },
    "zh-TW": {
      "Beranda": "首頁", "Chart": "圖表", "News": "新聞", "Calendar": "日曆",
      "Paket": "方案", "CS": "客服", "Profil": "個人資料",
      "PENGATURAN & KEAMANAN": "設定與安全", "Akun & Keamanan": "帳戶與安全",
      "Passkey, sandi, 2FA & keamanan": "通行金鑰、密碼、2FA 與安全",
      "Bahasa Aplikasi": "應用程式語言", "Indonesia & 63 bahasa lain": "繁體中文及其他 63 種語言",
      "Keluar dari Akun": "登出", "Pengembang": "開發者",
      "2FA Aktif": "2FA 已啟用", "2FA Nonaktif": "2FA 未啟用", "Aktif": "已啟用", "Nonaktif": "未啟用",
      "Standby": "待機", "SIAGA": "待命", "SIAGA (Event)": "待命 (Event)", "SIAGA (Aktif)": "待命（已啟用）",
      "ELITE PRO TERMINAL": "精英專業終端",
      "PERGERAKAN MARKET": "市場動向", "SINYAL CEPAT": "快速訊號", "SETUP AI CHART": "AI 圖表策略",
      "LIVE SIGNAL": "即時訊號", "AI SENTIMENT": "AI 市場情緒",
      "KALKULATOR LOT & RISIKO": "手數與風險計算器", "Lot Optimal": "最佳手數",
      "LOT OPTIMAL": "最佳手數", "Saldo": "餘額", "Risiko": "風險", "Stop Loss": "停損",
      "Selesai 15m • Auto OFF": "15m 已結束 • 自動 OFF",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "15 分鐘工作階段已結束，已自動 OFF。點擊 ON 取得新訊號。",
      "Chart & AI Scanner Terkunci": "圖表與 AI 掃描器已鎖定",
      "BELUM BERLANGGANAN • TERKUNCI": "尚未訂閱 • 已鎖定",
      "PENJELASAN & RINGKASAN:": "說明與摘要：", "Ringkasan AI": "AI 摘要",
      "Catatan:": "備註：", "Baca sumber": "閱讀原文",
      "Memuat chart real-time Pepperstone...": "正在載入 Pepperstone 即時圖表...",
      "Cari bahasa...": "搜尋語言...", "Tutup": "關閉",
      "Tidak ada bahasa yang cocok": "找不到符合的語言", "Menerapkan bahasa...": "正在套用語言..."
    },
    ja: {
      "Beranda": "ホーム", "Chart": "チャート", "News": "ニュース", "Calendar": "カレンダー",
      "Paket": "プラン", "CS": "サポート", "Profil": "プロフィール",
      "PENGATURAN & KEAMANAN": "設定とセキュリティ", "Akun & Keamanan": "アカウントとセキュリティ",
      "Passkey, sandi, 2FA & keamanan": "パスキー・パスワード・2FA・セキュリティ",
      "Bahasa Aplikasi": "アプリ言語", "Indonesia & 63 bahasa lain": "日本語・他63言語",
      "Keluar dari Akun": "ログアウト", "Pengembang": "開発者",
      "2FA Aktif": "2FA 有効", "2FA Nonaktif": "2FA 無効", "Aktif": "有効", "Nonaktif": "無効",
      "Standby": "待機", "SIAGA": "待機中", "SIAGA (Event)": "待機中 (Event)",
      "ELITE PRO TERMINAL": "エリートプロターミナル",
      "PERGERAKAN MARKET": "マーケット動向", "SINYAL CEPAT": "クイックシグナル", "SETUP AI CHART": "AI チャート設定",
      "LIVE SIGNAL": "ライブシグナル", "AI SENTIMENT": "AI センチメント",
      "KALKULATOR LOT & RISIKO": "ロット・リスク計算", "Lot Optimal": "最適ロット",
      "LOT OPTIMAL": "最適ロット", "Saldo": "残高", "Risiko": "リスク", "Stop Loss": "損切り",
      "Selesai 15m • Auto OFF": "15m 終了 • 自動 OFF",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "15分セッション終了・自動 OFF。ON で新規シグナルを取得します。",
      "Chart & AI Scanner Terkunci": "チャートと AI スキャナーはロック中",
      "BELUM BERLANGGANAN • TERKUNCI": "未購読 • ロック中",
      "PENJELASAN & RINGKASAN:": "解説と要約：", "Ringkasan AI": "AI 要約",
      "Catatan:": "注意：", "Baca sumber": "元記事を読む",
      "Memuat chart real-time Pepperstone...": "Pepperstone リアルタイムチャートを読み込み中...",
      "Cari bahasa...": "言語を検索...", "Tutup": "閉じる",
      "Tidak ada bahasa yang cocok": "該当する言語がありません", "Menerapkan bahasa...": "言語を適用中..."
    },
    ko: {
      "Beranda": "홈", "Chart": "차트", "News": "뉴스", "Calendar": "캘린더",
      "Paket": "요금제", "CS": "고객센터", "Profil": "프로필",
      "PENGATURAN & KEAMANAN": "설정 및 보안", "Akun & Keamanan": "계정 및 보안",
      "Passkey, sandi, 2FA & keamanan": "패스키, 비밀번호, 2FA 및 보안",
      "Bahasa Aplikasi": "앱 언어", "Indonesia & 63 bahasa lain": "한국어 및 기타 63개 언어",
      "Keluar dari Akun": "로그아웃", "Pengembang": "개발자",
      "2FA Aktif": "2FA 활성", "2FA Nonaktif": "2FA 비활성", "Aktif": "활성", "Nonaktif": "비활성",
      "Standby": "대기", "SIAGA": "대기 중", "SIAGA (Event)": "대기 중 (Event)",
      "ELITE PRO TERMINAL": "엘리트 프로 터미널",
      "PERGERAKAN MARKET": "시장 동향", "SINYAL CEPAT": "빠른 시그널", "SETUP AI CHART": "AI 차트 셋업",
      "LIVE SIGNAL": "실시간 시그널", "AI SENTIMENT": "AI 심리",
      "KALKULATOR LOT & RISIKO": "랏 및 리스크 계산기", "Lot Optimal": "최적 랏",
      "LOT OPTIMAL": "최적 랏", "Saldo": "잔액", "Risiko": "리스크", "Stop Loss": "손절가",
      "Selesai 15m • Auto OFF": "15m 완료 • 자동 OFF",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "15분 세션 종료 — 자동 OFF. 새 시그널을 받으려면 ON을 누르세요.",
      "Chart & AI Scanner Terkunci": "차트 및 AI 스캐너 잠김",
      "BELUM BERLANGGANAN • TERKUNCI": "미구독 • 잠김",
      "PENJELASAN & RINGKASAN:": "설명 및 요약:", "Ringkasan AI": "AI 요약",
      "Catatan:": "참고:", "Baca sumber": "원문 보기",
      "Memuat chart real-time Pepperstone...": "Pepperstone 실시간 차트 불러오는 중...",
      "Cari bahasa...": "언어 검색...", "Tutup": "닫기",
      "Tidak ada bahasa yang cocok": "일치하는 언어 없음", "Menerapkan bahasa...": "언어 적용 중..."
    },
    ar: {
      "Beranda": "الرئيسية", "Chart": "الشارت", "News": "الأخبار", "Calendar": "التقويم",
      "Paket": "الباقات", "CS": "الدعم", "Profil": "الملف الشخصي",
      "PENGATURAN & KEAMANAN": "الإعدادات والأمان", "Akun & Keamanan": "الحساب والأمان",
      "Passkey, sandi, 2FA & keamanan": "مفتاح المرور، كلمة المرور، \u20662FA\u2069 والأمان",
      "Bahasa Aplikasi": "لغة التطبيق", "Indonesia & 63 bahasa lain": "العربية و63 لغة أخرى",
      "Keluar dari Akun": "تسجيل الخروج", "Pengembang": "مطوّر",
      "2FA Aktif": "\u20662FA\u2069 مفعّل", "2FA Nonaktif": "\u20662FA\u2069 متوقف", "Aktif": "مفعّل", "Nonaktif": "متوقف",
      "Standby": "في الانتظار", "SIAGA": "جاهز", "SIAGA (Event)": "جاهز \u2066(Event)\u2069",
      "ELITE PRO TERMINAL": "محطة إيليت برو",
      "PERGERAKAN MARKET": "حركة السوق", "SINYAL CEPAT": "إشارات سريعة", "SETUP AI CHART": "إعداد شارت \u2066AI\u2069",
      "LIVE SIGNAL": "إشارة مباشرة", "AI SENTIMENT": "مزاج السوق \u2066AI\u2069",
      "KALKULATOR LOT & RISIKO": "حاسبة اللوت والمخاطر", "Lot Optimal": "اللوت الأمثل",
      "LOT OPTIMAL": "اللوت الأمثل", "Saldo": "الرصيد", "Risiko": "المخاطر", "Stop Loss": "وقف الخسارة",
      "Selesai 15m • Auto OFF": "انتهت \u206615m\u2069 • إيقاف تلقائي",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "انتهت جلسة 15 دقيقة — تم الإيقاف تلقائيًا. اضغط \u2066ON\u2069 لإشارات جديدة.",
      "Chart & AI Scanner Terkunci": "الشارت وماسح \u2066AI\u2069 مقفل",
      "BELUM BERLANGGANAN • TERKUNCI": "غير مشترك • مقفل",
      "PENJELASAN & RINGKASAN:": "الشرح والملخص:", "Ringkasan AI": "ملخص \u2066AI\u2069",
      "Catatan:": "ملاحظة:", "Baca sumber": "اقرأ المصدر",
      "Memuat chart real-time Pepperstone...": "جارٍ تحميل شارت \u2066Pepperstone\u2069 المباشر...",
      "Cari bahasa...": "ابحث عن لغة...", "Tutup": "إغلاق",
      "Tidak ada bahasa yang cocok": "لا توجد لغة مطابقة", "Menerapkan bahasa...": "جارٍ تطبيق اللغة..."
    },
    es: {
      "Beranda": "Inicio", "Chart": "Gráfico", "News": "Noticias", "Calendar": "Calendario",
      "Paket": "Planes", "CS": "Soporte", "Profil": "Perfil",
      "PENGATURAN & KEAMANAN": "AJUSTES Y SEGURIDAD", "Akun & Keamanan": "Cuenta y Seguridad",
      "Bahasa Aplikasi": "Idioma de la app", "Indonesia & 63 bahasa lain": "Español y otros 63 idiomas",
      "Keluar dari Akun": "Cerrar sesión", "Pengembang": "Desarrollador",
      "2FA Aktif": "2FA Activo", "2FA Nonaktif": "2FA Inactivo", "Aktif": "Activo", "Nonaktif": "Inactivo",
      "Standby": "En espera", "SIAGA": "LISTO", "SIAGA (Event)": "LISTO (Event)",
      "PERGERAKAN MARKET": "MOVIMIENTO DEL MERCADO", "SINYAL CEPAT": "SEÑALES RÁPIDAS",
      "KALKULATOR LOT & RISIKO": "CALCULADORA DE LOTE Y RIESGO", "Lot Optimal": "Lote óptimo",
      "Chart & AI Scanner Terkunci": "Gráfico y escáner AI bloqueados",
      "PENJELASAN & RINGKASAN:": "EXPLICACIÓN Y RESUMEN:", "Ringkasan AI": "Resumen AI",
      "Catatan:": "Nota:", "Baca sumber": "Leer fuente",
      "Cari bahasa...": "Buscar idioma...", "Tutup": "Cerrar",
      "Tidak ada bahasa yang cocok": "Sin idiomas coincidentes", "Menerapkan bahasa...": "Aplicando idioma..."
    },
    fr: {
      "Beranda": "Accueil", "Chart": "Graphique", "News": "Actualités", "Calendar": "Calendrier",
      "Paket": "Forfaits", "CS": "Support", "Profil": "Profil",
      "PENGATURAN & KEAMANAN": "PARAMÈTRES ET SÉCURITÉ", "Akun & Keamanan": "Compte et sécurité",
      "Bahasa Aplikasi": "Langue de l’app", "Indonesia & 63 bahasa lain": "Français et 63 autres langues",
      "Keluar dari Akun": "Se déconnecter", "Pengembang": "Développeur",
      "2FA Aktif": "2FA Actif", "2FA Nonaktif": "2FA Inactif", "Standby": "En attente", "SIAGA": "PRÊT", "SIAGA (Event)": "PRÊT (Event)",
      "PERGERAKAN MARKET": "MOUVEMENTS DU MARCHÉ", "SINYAL CEPAT": "SIGNAUX RAPIDES",
      "KALKULATOR LOT & RISIKO": "CALCULATEUR LOT ET RISQUE", "Lot Optimal": "Lot optimal",
      "Chart & AI Scanner Terkunci": "Graphique et scanner AI verrouillés",
      "PENJELASAN & RINGKASAN:": "EXPLICATION ET RÉSUMÉ :", "Ringkasan AI": "Résumé AI",
      "Catatan:": "Note :", "Baca sumber": "Lire la source",
      "Cari bahasa...": "Rechercher une langue...", "Tutup": "Fermer",
      "Tidak ada bahasa yang cocok": "Aucune langue correspondante", "Menerapkan bahasa...": "Application de la langue..."
    },
    de: {
      "Beranda": "Start", "Chart": "Chart", "News": "News", "Calendar": "Kalender",
      "Paket": "Pläne", "CS": "Support", "Profil": "Profil",
      "PENGATURAN & KEAMANAN": "EINSTELLUNGEN & SICHERHEIT", "Akun & Keamanan": "Konto & Sicherheit",
      "Bahasa Aplikasi": "App-Sprache", "Indonesia & 63 bahasa lain": "Deutsch & 63 weitere Sprachen",
      "Keluar dari Akun": "Abmelden", "Pengembang": "Entwickler",
      "2FA Aktif": "2FA Aktiv", "2FA Nonaktif": "2FA Aus", "Standby": "Bereitschaft", "SIAGA": "BEREIT", "SIAGA (Event)": "BEREIT (Event)",
      "PERGERAKAN MARKET": "MARKTBEWEGUNGEN", "SINYAL CEPAT": "SCHNELLSIGNALE",
      "KALKULATOR LOT & RISIKO": "LOT- & RISIKORECHNER", "Lot Optimal": "Optimales Lot",
      "Chart & AI Scanner Terkunci": "Chart & AI-Scanner gesperrt",
      "PENJELASAN & RINGKASAN:": "ERKLÄRUNG & ZUSAMMENFASSUNG:", "Ringkasan AI": "AI-Zusammenfassung",
      "Catatan:": "Hinweis:", "Baca sumber": "Quelle lesen",
      "Cari bahasa...": "Sprache suchen...", "Tutup": "Schließen",
      "Tidak ada bahasa yang cocok": "Keine passende Sprache", "Menerapkan bahasa...": "Sprache wird angewendet..."
    },
    ru: {
      "Beranda": "Главная", "Chart": "График", "News": "Новости", "Calendar": "Календарь",
      "Paket": "Тарифы", "CS": "Поддержка", "Profil": "Профиль",
      "PENGATURAN & KEAMANAN": "НАСТРОЙКИ И БЕЗОПАСНОСТЬ", "Akun & Keamanan": "Аккаунт и безопасность",
      "Bahasa Aplikasi": "Язык приложения", "Indonesia & 63 bahasa lain": "Русский и ещё 63 языка",
      "Keluar dari Akun": "Выйти", "Pengembang": "Разработчик",
      "2FA Aktif": "2FA Вкл", "2FA Nonaktif": "2FA Выкл", "Standby": "Ожидание", "SIAGA": "ГОТОВ", "SIAGA (Event)": "ГОТОВ (Event)",
      "PERGERAKAN MARKET": "ДВИЖЕНИЕ РЫНКА", "SINYAL CEPAT": "БЫСТРЫЕ СИГНАЛЫ",
      "KALKULATOR LOT & RISIKO": "КАЛЬКУЛЯТОР ЛОТА И РИСКА", "Lot Optimal": "Оптимальный лот",
      "Chart & AI Scanner Terkunci": "График и AI-сканер заблокированы",
      "PENJELASAN & RINGKASAN:": "ПОЯСНЕНИЕ И СВОДКА:", "Ringkasan AI": "Сводка AI",
      "Catatan:": "Примечание:", "Baca sumber": "Источник",
      "Cari bahasa...": "Поиск языка...", "Tutup": "Закрыть",
      "Tidak ada bahasa yang cocok": "Язык не найден", "Menerapkan bahasa...": "Применение языка..."
    },
    tr: {
      "Beranda": "Ana Sayfa", "Chart": "Grafik", "News": "Haberler", "Calendar": "Takvim",
      "Paket": "Paketler", "CS": "Destek", "Profil": "Profil",
      "PENGATURAN & KEAMANAN": "AYARLAR VE GÜVENLİK", "Akun & Keamanan": "Hesap ve Güvenlik",
      "Bahasa Aplikasi": "Uygulama Dili", "Indonesia & 63 bahasa lain": "Türkçe ve 63 diğer dil",
      "Keluar dari Akun": "Çıkış Yap", "Pengembang": "Geliştirici",
      "2FA Aktif": "2FA Aktif", "2FA Nonaktif": "2FA Kapalı", "Standby": "Beklemede", "SIAGA": "HAZIR", "SIAGA (Event)": "HAZIR (Event)",
      "PERGERAKAN MARKET": "PİYASA HAREKETLERİ", "SINYAL CEPAT": "HIZLI SİNYALLER",
      "KALKULATOR LOT & RISIKO": "LOT VE RİSK HESAPLAYICI", "Lot Optimal": "Optimal Lot",
      "Cari bahasa...": "Dil ara...", "Tutup": "Kapat",
      "Tidak ada bahasa yang cocok": "Eşleşen dil yok", "Menerapkan bahasa...": "Dil uygulanıyor..."
    },
    vi: {
      "Beranda": "Trang chủ", "Chart": "Biểu đồ", "News": "Tin tức", "Calendar": "Lịch",
      "Paket": "Gói", "CS": "Hỗ trợ", "Profil": "Hồ sơ",
      "PENGATURAN & KEAMANAN": "CÀI ĐẶT & BẢO MẬT", "Akun & Keamanan": "Tài khoản & Bảo mật",
      "Bahasa Aplikasi": "Ngôn ngữ ứng dụng", "Indonesia & 63 bahasa lain": "Tiếng Việt & 63 ngôn ngữ khác",
      "Keluar dari Akun": "Đăng xuất", "Pengembang": "Nhà phát triển",
      "2FA Aktif": "2FA Bật", "2FA Nonaktif": "2FA Tắt", "Standby": "Chờ", "SIAGA": "SẴN SÀNG", "SIAGA (Event)": "SẴN SÀNG (Event)",
      "PERGERAKAN MARKET": "BIẾN ĐỘNG THỊ TRƯỜNG", "SINYAL CEPAT": "TÍN HIỆU NHANH",
      "KALKULATOR LOT & RISIKO": "TÍNH LOT & RỦI RO", "Lot Optimal": "Lot tối ưu",
      "Cari bahasa...": "Tìm ngôn ngữ...", "Tutup": "Đóng",
      "Tidak ada bahasa yang cocok": "Không tìm thấy ngôn ngữ", "Menerapkan bahasa...": "Đang áp dụng ngôn ngữ..."
    },
    th: {
      "Beranda": "หน้าหลัก", "Chart": "กราฟ", "News": "ข่าว", "Calendar": "ปฏิทิน",
      "Paket": "แพ็กเกจ", "CS": "ฝ่ายสนับสนุน", "Profil": "โปรไฟล์",
      "PENGATURAN & KEAMANAN": "การตั้งค่าและความปลอดภัย", "Akun & Keamanan": "บัญชีและความปลอดภัย",
      "Bahasa Aplikasi": "ภาษาแอป", "Indonesia & 63 bahasa lain": "ไทยและอีก 63 ภาษา",
      "Keluar dari Akun": "ออกจากระบบ", "Pengembang": "นักพัฒนา",
      "2FA Aktif": "2FA เปิด", "2FA Nonaktif": "2FA ปิด", "Standby": "สแตนด์บาย", "SIAGA": "พร้อม", "SIAGA (Event)": "พร้อม (Event)",
      "PERGERAKAN MARKET": "ความเคลื่อนไหวตลาด", "SINYAL CEPAT": "สัญญาณด่วน",
      "KALKULATOR LOT & RISIKO": "คำนวณล็อตและความเสี่ยง", "Lot Optimal": "ล็อตที่เหมาะสม",
      "Cari bahasa...": "ค้นหาภาษา...", "Tutup": "ปิด",
      "Tidak ada bahasa yang cocok": "ไม่พบภาษาที่ตรงกัน", "Menerapkan bahasa...": "กำลังใช้ภาษา..."
    },
    hi: {
      "Beranda": "होम", "Chart": "चार्ट", "News": "समाचार", "Calendar": "कैलेंडर",
      "Paket": "प्लान", "CS": "सपोर्ट", "Profil": "प्रोफ़ाइल",
      "PENGATURAN & KEAMANAN": "सेटिंग्स और सुरक्षा", "Akun & Keamanan": "खाता और सुरक्षा",
      "Bahasa Aplikasi": "ऐप भाषा", "Indonesia & 63 bahasa lain": "हिन्दी व 63 अन्य भाषाएँ",
      "Keluar dari Akun": "लॉग आउट", "Pengembang": "डेवलपर",
      "2FA Aktif": "2FA सक्रिय", "2FA Nonaktif": "2FA बंद", "Standby": "स्टैंडबाय", "SIAGA": "तैयार", "SIAGA (Event)": "तैयार (Event)",
      "PERGERAKAN MARKET": "बाज़ार की चाल", "SINYAL CEPAT": "त्वरित सिग्नल",
      "KALKULATOR LOT & RISIKO": "लॉट और जोखिम कैलकुलेटर", "Lot Optimal": "सर्वोत्तम लॉट",
      "Cari bahasa...": "भाषा खोजें...", "Tutup": "बंद करें",
      "Tidak ada bahasa yang cocok": "कोई मेल खाती भाषा नहीं", "Menerapkan bahasa...": "भाषा लागू हो रही है..."
    },
    "pt-BR": {
      "Beranda": "Início", "Chart": "Gráfico", "News": "Notícias", "Calendar": "Calendário",
      "Paket": "Planos", "CS": "Suporte", "Profil": "Perfil",
      "PENGATURAN & KEAMANAN": "CONFIGURAÇÕES E SEGURANÇA", "Akun & Keamanan": "Conta e Segurança",
      "Bahasa Aplikasi": "Idioma do App", "Indonesia & 63 bahasa lain": "Português e outros 63 idiomas",
      "Keluar dari Akun": "Sair", "Pengembang": "Desenvolvedor",
      "2FA Aktif": "2FA Ativo", "2FA Nonaktif": "2FA Inativo", "Standby": "Em espera", "SIAGA": "PRONTO", "SIAGA (Event)": "PRONTO (Event)",
      "PERGERAKAN MARKET": "MOVIMENTO DO MERCADO", "SINYAL CEPAT": "SINAIS RÁPIDOS",
      "KALKULATOR LOT & RISIKO": "CALCULADORA DE LOTE E RISCO", "Lot Optimal": "Lote Ideal",
      "Cari bahasa...": "Buscar idioma...", "Tutup": "Fechar",
      "Tidak ada bahasa yang cocok": "Nenhum idioma encontrado", "Menerapkan bahasa...": "Aplicando idioma..."
    }
  };
  DICT["zh-HK"] = DICT["zh-TW"];
  DICT["pt-PT"] = DICT["pt-BR"];

  // Pola dinamis instan (0ms untuk bahasa inti)
  const TPL = {
    "zh-CN": [
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "正在加载图表 $1 ($2)..."],
      [/^Menghubungkan\s+(.+)$/i, "正在连接 $1"],
      [/^Bergabung:\s*(.+?)(\s*•\s*ID:)?$/i, "加入时间：$1$2"],
      [/^(\d+)\s+Aktif$/i, "$1 个活跃"],
      [/^(\d+)\s+Slide\s+Siap$/i, "$1 张幻灯片已就绪"]
    ],
    "zh-TW": [
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "正在載入圖表 $1 ($2)..."],
      [/^Menghubungkan\s+(.+)$/i, "正在連線 $1"],
      [/^Bergabung:\s*(.+?)(\s*•\s*ID:)?$/i, "加入時間：$1$2"],
      [/^(\d+)\s+Aktif$/i, "$1 個啟用"],
      [/^(\d+)\s+Slide\s+Siap$/i, "$1 張簡報已就緒"]
    ],
    en: [
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "Loading $1 ($2) chart..."],
      [/^Menghubungkan\s+(.+)$/i, "Connecting $1"],
      [/^Bergabung:\s*(.+?)(\s*•\s*ID:)?$/i, "Joined: $1$2"],
      [/^(\d+)\s+Aktif$/i, "$1 Active"],
      [/^(\d+)\s+Slide\s+Siap$/i, "$1 Slides Ready"]
    ],
    ar: [
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "جارٍ تحميل شارت \u2066$1 ($2)\u2069..."],
      [/^Menghubungkan\s+(.+)$/i, "جارٍ الاتصال بـ \u2066$1\u2069"],
      [/^Bergabung:\s*(.+?)(\s*•\s*ID:)?$/i, "تاريخ الانضمام: \u2066$1\u2069$2"],
      [/^(\d+)\s+Aktif$/i, "$1 نشط"],
      [/^(\d+)\s+Slide\s+Siap$/i, "$1 شريحة جاهزة"]
    ],
    ja: [
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "$1 ($2) チャートを読み込み中..."],
      [/^Menghubungkan\s+(.+)$/i, "$1 に接続中"],
      [/^Bergabung:\s*(.+?)(\s*•\s*ID:)?$/i, "登録日: $1$2"],
      [/^(\d+)\s+Aktif$/i, "$1 件アクティブ"],
      [/^(\d+)\s+Slide\s+Siap$/i, "$1 枚準備完了"]
    ],
    ko: [
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "$1 ($2) 차트 불러오는 중..."],
      [/^Menghubungkan\s+(.+)$/i, "$1 연결 중"],
      [/^Bergabung:\s*(.+?)(\s*•\s*ID:)?$/i, "가입일: $1$2"],
      [/^(\d+)\s+Aktif$/i, "$1개 활성"],
      [/^(\d+)\s+Slide\s+Siap$/i, "$1개 슬라이드 준비됨"]
    ],
    es: [
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "Cargando gráfico $1 ($2)..."],
      [/^Bergabung:\s*(.+?)(\s*•\s*ID:)?$/i, "Se unió: $1$2"],
      [/^(\d+)\s+Aktif$/i, "$1 Activo"]
    ],
    fr: [
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "Chargement du graphique $1 ($2)..."],
      [/^Bergabung:\s*(.+?)(\s*•\s*ID:)?$/i, "Inscrit : $1$2"],
      [/^(\d+)\s+Aktif$/i, "$1 Actif"]
    ],
    de: [
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "Chart $1 ($2) wird geladen..."],
      [/^Bergabung:\s*(.+?)(\s*•\s*ID:)?$/i, "Beigetreten: $1$2"],
      [/^(\d+)\s+Aktif$/i, "$1 Aktiv"]
    ],
    ru: [
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "Загрузка графика $1 ($2)..."],
      [/^Bergabung:\s*(.+?)(\s*•\s*ID:)?$/i, "В сервисе с: $1$2"],
      [/^(\d+)\s+Aktif$/i, "$1 Активно"]
    ]
  };
  TPL["zh-HK"] = TPL["zh-TW"];

  // Skip tags: SELECT/OPTION dilewati agar dropdown XAU/USD, BTC/USD tidak pernah berubah
  const SKIP_TAGS = {
    SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, INPUT: 1,
    SELECT: 1, OPTION: 1, CODE: 1, PRE: 1, SVG: 1, CANVAS: 1
  };

  // CATATAN: .gfxc-x8-pill-accent SENGAJA tidak di sini agar "2FA Aktif" ikut diterjemahkan!
  const PROTECT_SEL = [
    "canvas", "svg", ".gfxc-x8-name", ".gfxc-ms-sym", ".gfxc-ms-price",
    ".gfxc-ms-chg", ".gfxc-ms-num", ".gfxc-hd-lot-val",
    "#gfxc-lang-active-pill", ".gfxc-lang-modal", "#gfxc-lang-status",
    "[data-gfxc-notranslate]", "[data-gfxc-lang-skip]", ".notranslate"
  ].join(",");

  const MUTATION_SKIP_SEL = PROTECT_SEL + ", .gfxc-ms-grid";

  // Daftar ticker/simbol/brand terpadu -> dipakai di TOKEN_PASS_A (case-sensitive, DI DALAM KALIMAT juga terkunci!)
  const TICKERS = (
    "SPY,QQQ,DIA,IWM,VTI,TLT,GLD,SLV,SOL,ETH,BTC,BNB,XRP,ADA,DOT,AVAX,LINK,UNI,ARB,OP,SUI,APT,NEAR,PEPE,SHIB,WIF,BONK,INJ,TON,TRX,LTC,BCH,DOGE,MATIC,POL,ATOM,XLM,ICP,FIL,AAVE,MKR,RUNE,FTM,EGLD,HBAR,ALGO,VET,THETA,EOS,XTZ,AXS,SAND,MANA,GALA,CRV,SNX,LDO,SEI,JUP,TIA,PYTH,FET,RNDR,TAO,WLD,STRK,BLUR,DYDX,GMX,PENDLE,ONDO,ENA," +
    "AAPL,MSFT,GOOG,GOOGL,AMZN,META,NVDA,TSLA,NFLX,AMD,INTC,IBM,ORCL,QCOM,CRM,BABA,UBER,COIN,PLTR,ASML," +
    "BRENT,WTI,COCOA,COFFEE,SUGAR,COTTON,CORN,WHEAT,NGAS,USDX,DXY,SPX,NDX,DJI,VIX," +
    "OB,FVG,BOS,CHoCH,RBS,SBR,DBR,RBD,DBD,SMC,SNR,SND,NFP,CPI,PPI,FOMC,ECB,ETF,ETFs,CFD,RSI,MACD,ATR,WIB,UTC,VIP,MT5,MQL5,TOTP,WASM,QRIS,DANA,BEP20,TRC20,ERC20,LIVE,BUY,SELL,HOLD,ON,OFF,SL,TP,RR,CS,LOT," +
    "USD,EUR,GBP,JPY,AUD,NZD,CAD,CHF,IDR,SGD,MXN,ZAR,TRY,CNH,CNY,HKD,NOK,SEK,PLN,CZK,HUF,THB,MYR,KRW,TWD,INR,BRL,RUB,XAU,XAG," +
    "M1,M5,M15,M30,H1,H4,D1,W1,MN,2FA"
  ).split(",");
  const TICKER_SET = new Set(TICKERS);

  const TECH_WORDS_CS = ["Rust", "Python", "JavaScript", "TradingView", "Pepperstone", "Supabase", "Firebase", "cTrader", "LuxAlgo", "Passkey"];
  const TECH_SET = new Set(TECH_WORDS_CS);

  // Urutan dari paling panjang/spesifik ke paling pendek
  const TOKEN_PASS_A = new RegExp(
    "\\b(?:" +
      "GZ-[A-Z0-9-]+" +
      "|[A-Z]{2,6}\\s*\\/\\s*[A-Z]{2,6}" +
      "|[A-Z0-9]{2,6}\\.[A-Z]{1,3}" +
      "|US(?:500|100|30)|NAS100|GER40|UK100|JPN225|HK50|SPX500" +
      "|EMA\\d+|SMA\\d+" +
      "|(?:E|SL|TP)\\s+[\\d.,]+" +
      "|USDT\\s+BEP20" +
      "|Rust\\s+(?:Engine|Router|Worker|Core|Backend)" +
      "|Python\\s+(?:Worker|Engine|Script|Core|Backend)" +
      "|Rp\\s*[\\d.,]+" +
      "|\\d+(?:[.,]\\d+)?\\s*(?:[Ll][Oo][Tt]|[Pp][Ii][Pp][Ss]?|[Tt][Oo][Kk][Ee][Nn][Ss]?)" +
      "|" + TECH_WORDS_CS.join("|") +
      "|" + TICKERS.join("|") +
    ")\\b",
    "g"
  );

  const TOKEN_PASS_B_BASE = [
    "(?:https?:\\/\\/)?(?:www\\.)?(?:officialzainstore|zainstore)\\.my\\.id\\b",
    "@[A-Za-z0-9_.-]+",
    "\\bGenZ\\s+FOREX\\b",
    "\\bGenZ\\s+Forex\\b",
    "\\bGenZ\\b",
    "\\bZainStore\\b",
    "\\b(?:NVIDIA\\s+)?Nemotron(?:[\\d.]+)?(?:\\s+(?:Ultra|Pro|Bolt|Nano|Turbo|Mini|Lite|\\d+B))?(?:\\s+(?:Ultra|Pro|Bolt|Nano|Turbo|Mini|Lite|\\d+B))?(?:\\s*&\\s*Nano)?\\b",
    "\\b\\d+(?:[.,]\\d+)?\\s*(?:lot|pips?|tokens?)\\b",
    "\\b\\d+m\\b",
    "[+-]?\\$[\\d.,]+",
    "[+-]?\\d+(?:[.,]\\d+)?%",
    "\\b\\d{1,2}:\\d{2}\\b",
    "\\b\\d+:\\d+(?:\\.\\d+)?\\b"
  ].join("|");

  // Deteksi News/English untuk sl=auto (default seluruh UI = sl=id!)
  const EN_HINT_RE = /\b(?:the|and|for|with|from|that|this|have|has|will|are|was|were|into|after|over|amid|settle|lower|higher|surges?|falls?|rises?|stocks?|crude|oil|war|fears?|rates?|inflation|economy|market|rally|drops?|gains?|slumps?|beats?|misses?|outlook|forecast|update)\b/gi;
  const ID_HINT_RE = /\b(?:yang|dan|dari|untuk|dengan|tidak|bisa|belum|selesai|terkunci|ringkasan|penjelasan|catatan|berlangganan|tekan|otomatis|berita|pasar|harga|analisis|sinyal|keamanan|akun|keluar|bergabung|pengaturan|dampak|saat|pada|akan|adalah|dalam|karena|namun|atau|jika|menit|hari|bulan|tahun|memuat|menghubungkan|sesi|baru|aktif|nonaktif|siaga|saldo|risiko|nilai|poin|pergerakan|cepat|paket|beranda|profil|ubah|ganti|kirim|tutup|cari|hanya|selalu|sistem|status|mode|tidur|peringatan|segera|simpan|hapus|buka|lihat|semua|lain)\b/i;

  let LETTER_RE;
  let NON_LETTER_RE;
  try {
    LETTER_RE = new RegExp("\\p{L}", "u");
    NON_LETTER_RE = new RegExp("[^\\p{L}]", "gu");
  } catch (_) {
    LETTER_RE = /[A-Za-z\u00C0-\u024F\u0400-\u04FF\u0600-\u06FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF\u0E00-\u0E7F\u0900-\u097F]/;
    NON_LETTER_RE = /[^A-Za-z\u00C0-\u024F\u0400-\u04FF\u0600-\u06FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF\u0E00-\u0E7F\u0900-\u097F]/g;
  }

  const NORM_REPLACE = [
    [/\bSoft Comoditi\b/gi, "Soft Commodities"],
    [/\bComoditi\b/gi, "Commodity"],
    [/\bEnergi\b/gi, "Energy"],
    [/\bStock Intl\b/gi, "International Stocks"]
  ];

  const origNodeMap = new WeakMap();
  const appliedNodeMap = new WeakMap();
  const origAttrMap = new WeakMap();
  const appliedAttrMap = new WeakMap();
  const thrashMap = new WeakMap();
  let thrashSkipNodes = new WeakSet();

  const memCaches = Object.create(null);
  const skipSameMap = new Map(); // qKey -> expireTs (jangan spam-retry teks yg kembali identik)
  const failMap = new Map();     // qKey -> { count, nextAt }
  const waiters = new Map();     // qKey -> Array<{ type:'text'|'attr', node, attr, lead, trail, rawPrefix?, rtl?, isHero? }>
  const inFlightKeys = new Set();
  const queuedKeys = new Set();
  const queueP1 = [];
  const queueP2 = [];

  let activeCode = "id";
  let runGen = 0;
  let inFlightCount = 0;
  let globalCooldownUntil = 0;
  let cooldownTimer = null;
  let heroUserName = "";
  let modalEl = null;
  let statusEl = null;
  let statusTimer = null;
  let obsTimer = null;
  let isWriting = false;
  let prevDocOverflow = "";
  let cachedPassB = null;
  let cachedPassBName = "";
  const saveTimers = Object.create(null);

  function normWs(s) {
    return String(s || "").replace(/\s+/g, " ").trim();
  }

  function hasLetters(s) {
    return LETTER_RE.test(s);
  }

  function getSavedLang() {
    try {
      const v = localStorage.getItem(STORE_KEY);
      if (v && LANG_MAP[v]) return v;
    } catch (_) {}
    return "id";
  }

  function saveLang(code) {
    try { localStorage.setItem(STORE_KEY, code); } catch (_) {}
  }

  function clearLegacyState() {
    try { sessionStorage.removeItem("gfxc_lang_veil"); } catch (_) {}
    try { sessionStorage.removeItem("gfxc_lang_reloading"); } catch (_) {}
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (k.indexOf(OLD_CACHE_PREFIX) === 0) localStorage.removeItem(k);
      });
    } catch (_) {}
    if (typeof document !== "undefined") {
      const h = String((typeof location !== "undefined" && location.hostname) || "").trim();
      const doms = [""];
      if (h && h !== "localhost" && !/^\d+\.\d+\.\d+\.\d+$/.test(h)) {
        const parts = h.split(".");
        for (let i = 0; i < parts.length - 1; i++) {
          const d = parts.slice(i).join(".");
          doms.push(d, "." + d);
        }
      }
      for (let i = 0; i < doms.length; i++) {
        const ds = doms[i] ? "; domain=" + doms[i] : "";
        try { document.cookie = "googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" + ds; } catch (_) {}
      }
      if (document.documentElement) {
        document.documentElement.classList.remove("translated-ltr", "translated-rtl");
      }
    }
  }

  function getCache(code) {
    if (memCaches[code]) return memCaches[code];
    const obj = Object.create(null);
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + code);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          Object.keys(parsed).forEach(function (k) { obj[k] = parsed[k]; });
        }
      }
    } catch (_) {}
    memCaches[code] = obj;
    return obj;
  }

  function scheduleSaveCache(code) {
    if (saveTimers[code]) return;
    saveTimers[code] = setTimeout(function () {
      saveTimers[code] = null;
      const obj = memCaches[code];
      if (!obj) return;
      const keys = Object.keys(obj);
      if (keys.length > MAX_CACHE) {
        const drop = keys.length - MAX_CACHE;
        for (let i = 0; i < drop; i++) delete obj[keys[i]];
      }
      try {
        localStorage.setItem(CACHE_PREFIX + code, JSON.stringify(obj));
      } catch (_) {
        try {
          const half = Math.floor(keys.length / 2);
          for (let i = 0; i < half; i++) delete obj[keys[i]];
          localStorage.setItem(CACHE_PREFIX + code, JSON.stringify(obj));
        } catch (__) {}
      }
    }, 650);
  }

  function escRe(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function detectUserName() {
    let n = "";
    try {
      const lp = window.__GF_LAST_PROFILE__;
      if (lp) n = String(lp.name || lp.displayName || lp.username || "").trim();
    } catch (_) {}
    if (!n && heroUserName) n = heroUserName;
    if (!n && typeof document !== "undefined" && document.querySelector) {
      const el = document.querySelector(".gfxc-x8-name");
      if (el) n = String(el.textContent || "").trim();
    }
    const low = n.toLowerCase();
    if (n.length < 3 || /^(user|admin|guest|pengguna|trader|developer|pengembang|akun)$/.test(low)) {
      return "";
    }
    return n;
  }

  function getPassBRegex() {
    const userName = detectUserName();
    if (cachedPassB && cachedPassBName === userName) return cachedPassB;
    cachedPassBName = userName;
    const src = userName ? ("\\b" + escRe(userName) + "\\b|" + TOKEN_PASS_B_BASE) : TOKEN_PASS_B_BASE;
    cachedPassB = new RegExp(src, "gi");
    return cachedPassB;
  }

  function isProtectedText(trimmed) {
    if (!trimmed || trimmed.length < 2) return true;
    if (!hasLetters(trimmed)) return true;
    if (/^[A-Z]{2,6}\s*\/\s*[A-Z]{2,6}$/.test(trimmed)) return true;
    if (/^[A-Z0-9._/-]{1,12}\s+(?:M1|M5|M15|M30|H1|H4|D1|W1|MN)$/.test(trimmed)) return true;
    if (/^(?=.*[0-9./-])[A-Z0-9._/-]{2,14}$/.test(trimmed)) return true;
    if (/^@[\w.-]+$/.test(trimmed)) return true;
    if (/^\d+(?:[.,]\d+)?\s*(?:lot|pips?|tokens?|m|h|d)$/i.test(trimmed)) return true;
    if (TICKER_SET.has(trimmed) || TECH_SET.has(trimmed)) return true;
    const u = detectUserName();
    if (u && trimmed.toLowerCase() === u.toLowerCase()) return true;
    return false;
  }

  function lookupLocal(code, trimmed) {
    const d = DICT[code];
    if (d && Object.prototype.hasOwnProperty.call(d, trimmed)) return d[trimmed];
    const tpls = TPL[code];
    if (tpls) {
      for (let i = 0; i < tpls.length; i++) {
        const re = tpls[i][0];
        if (re.test(trimmed)) return trimmed.replace(re, tpls[i][1]);
      }
    }
    return null;
  }

  const EN_SHORT_RE = /\b(?:high impact|medium impact|low impact|risk reward|strong buy|strong sell|market movers?|live signal|quick signals?|ai sentiment|stop loss|take profit|break even|price action|order block|fair value|buy limit|sell limit|buy stop|sell stop|time frame|economic calendar|coming soon|no data|try again|view all|read more|load more|sign in|sign up|log out)\b/i;

  function detectBucket(trimmed, el) {
    if (el && el.closest && el.closest('[id*="news"], .gfxc-news-card, .gfxc-news-slide, [class*="news-"]')) {
      if (ID_HINT_RE.test(trimmed)) return "id";
      return "auto";
    }
    if (ID_HINT_RE.test(trimmed)) return "id";
    if (EN_SHORT_RE.test(trimmed)) return "auto";
    const enHits = (trimmed.match(EN_HINT_RE) || []).length;
    if (enHits >= 2) return "auto";
    return "id";
  }

  function normalizeForApi(s) {
    let out = s;
    for (let i = 0; i < NORM_REPLACE.length; i++) {
      out = out.replace(NORM_REPLACE[i][0], NORM_REPLACE[i][1]);
    }
    return out;
  }

  function maskTokens(text) {
    const tokens = [];
    function hold(m) {
      const idx = tokens.length;
      tokens.push(m);
      return "QXZ" + idx + "ZXQ";
    }
    TOKEN_PASS_A.lastIndex = 0;
    let masked = text.replace(TOKEN_PASS_A, hold);
    const passB = getPassBRegex();
    passB.lastIndex = 0;
    masked = masked.replace(passB, hold);
    return { masked: masked, tokens: tokens };
  }

  function hasTranslatableLeft(masked) {
    const stripped = masked.replace(/QXZ\d+ZXQ/g, "").replace(NON_LETTER_RE, "");
    return stripped.length >= 2;
  }

  function restoreTokens(translated, tokens, isRtl) {
    if (typeof translated !== "string") return null;
    let out = translated;
    for (let i = 0; i < tokens.length; i++) {
      const re = new RegExp("Q\\s*X\\s*Z\\s*" + i + "\\s*Z\\s*X\\s*Q", "gi");
      const matches = out.match(re);
      if (!matches || matches.length !== 1) return null; // harus tepat 1x per placeholder
      re.lastIndex = 0;
      const val = isRtl ? ("\u2066" + tokens[i] + "\u2069") : tokens[i];
      out = out.replace(re, function () { return val; });
    }
    if (/Q\s*X\s*Z\s*\d+\s*Z\s*X\s*Q/i.test(out)) return null;
    return out;
  }

  function splitHeroTitle(raw) {
    const m = String(raw || "").match(/^(\s*)([^•]+?)(\s*•\s*)(.+?)(\s*)$/);
    if (!m) return null;
    const left = normWs(m[2]);
    if (!left || left.toUpperCase() === "TRADER") return null;
    return { lead: m[1], name: left, sep: m[3], rest: normWs(m[4]), trail: m[5] };
  }

  function isSkippedEl(el) {
    if (!el) return true;
    if (SKIP_TAGS[el.tagName]) return true;
    if (el.closest && el.closest(PROTECT_SEL)) return true;
    return false;
  }

  function isHiddenEl(el) {
    if (!el || !el.closest) return false;
    return Boolean(el.closest("[hidden], [aria-hidden='true']"));
  }

  function injectStyles() {
    if (typeof document === "undefined" || !document.head || document.getElementById("gfxc-lang-style")) return;
    const st = document.createElement("style");
    st.id = "gfxc-lang-style";
    st.textContent = [
      ".gfxc-wa-hub-row.gfxc-lang-hub-row{display:flex !important;align-items:center !important;gap:12px !important;width:100% !important;text-align:left !important;border-top:1px solid rgba(255,255,255,0.06) !important;cursor:pointer;}",
      ".gfxc-lang-hub-ico{flex:0 0 22px;display:inline-flex;align-items:center;justify-content:center;color:rgba(203,213,225,0.85);}",
      ".gfxc-lang-hub-body{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px;}",
      ".gfxc-lang-hub-title{font-size:15px;font-weight:700;line-height:1.25;color:#f8fafc;}",
      ".gfxc-lang-hub-sub{font-size:12px;line-height:1.25;color:rgba(148,163,184,0.9);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
      ".gfxc-lang-pill{flex:0 0 auto;max-width:106px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;animation:none !important;}",
      ".gfxc-lang-hub-chev{flex:0 0 auto;font-size:18px;line-height:1;color:rgba(148,163,184,0.75);margin-left:2px;}",
      "#gfxc-lang-status{position:fixed;top:calc(env(safe-area-inset-top) + 10px);left:50%;transform:translateX(-50%);z-index:2147483640;display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;background:rgba(11,16,21,0.94);border:1px solid rgba(52,211,153,0.45);color:#f1f5f9;font-size:12px;font-weight:600;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.45);pointer-events:none;transition:opacity .2s ease;}",
      "#gfxc-lang-status.is-hide{opacity:0;}",
      ".gfxc-lang-dot{width:8px;height:8px;border-radius:999px;background:#34d399;animation:gfxcLangPulse .9s ease-in-out infinite;}",
      "@keyframes gfxcLangPulse{0%,100%{opacity:.35;transform:scale(.85);}50%{opacity:1;transform:scale(1.1);}}",
      ".gfxc-lang-modal{position:fixed;inset:0;z-index:99990;background:#0b1015;color:#f1f5f9;display:flex;flex-direction:column;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);opacity:0;transform:translateY(14px);transition:opacity .18s ease,transform .18s ease;}",
      ".gfxc-lang-modal.is-open{opacity:1;transform:translateY(0);}",
      ".gfxc-lang-top{display:flex;align-items:center;gap:12px;height:56px;padding:0 12px;border-bottom:1px solid rgba(255,255,255,0.08);background:#0f161e;flex:0 0 auto;}",
      ".gfxc-lang-close{width:40px;height:40px;border:0;border-radius:999px;background:transparent;color:#e2e8f0;font-size:26px;line-height:1;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;}",
      ".gfxc-lang-close:active{background:rgba(255,255,255,0.08);}",
      ".gfxc-lang-heading{margin:0;font-size:18px;font-weight:700;letter-spacing:-0.01em;color:#f8fafc;}",
      ".gfxc-lang-search-wrap{padding:10px 14px;background:#0b1015;border-bottom:1px solid rgba(255,255,255,0.06);flex:0 0 auto;}",
      ".gfxc-lang-search{width:100%;box-sizing:border-box;height:40px;border-radius:12px;border:1px solid rgba(148,163,184,0.22);background:rgba(255,255,255,0.05);color:#f8fafc;padding:0 12px;font-size:14px;outline:none;}",
      ".gfxc-lang-search:focus{border-color:#10b981;background:rgba(16,185,129,0.06);}",
      ".gfxc-lang-list{flex:1 1 auto;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:6px 0 28px;}",
      ".gfxc-lang-item{width:100%;display:flex;align-items:center;gap:14px;min-height:58px;padding:10px 18px;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer;box-sizing:border-box;}",
      ".gfxc-lang-item:active{background:rgba(255,255,255,0.06);}",
      ".gfxc-lang-radio{flex:0 0 20px;width:20px;height:20px;border-radius:999px;border:2px solid rgba(148,163,184,0.55);display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;}",
      ".gfxc-lang-item.is-active .gfxc-lang-radio{border-color:#10b981;}",
      ".gfxc-lang-item.is-active .gfxc-lang-radio::after{content:'';width:10px;height:10px;border-radius:999px;background:#10b981;}",
      ".gfxc-lang-item-meta{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px;}",
      ".gfxc-lang-native{font-size:15px;font-weight:500;line-height:1.25;color:#f8fafc;}",
      ".gfxc-lang-sub{font-size:12.5px;line-height:1.25;color:#94a3b8;}",
      ".gfxc-lang-empty{padding:28px 18px;text-align:center;color:#94a3b8;font-size:14px;}",
      ".gfxc-ms-sym,.gfxc-ms-price,.gfxc-ms-chg,.gfxc-ms-num,.gfxc-hd-lot-val,#gfxc-lang-active-pill{unicode-bidi:isolate;direction:ltr;}",
      "html.gfxc-lang-rtl .gfxc-x8-meta,html.gfxc-lang-rtl .gfxc-x8-sub,html.gfxc-lang-rtl .gfxc-wa-sec-sub,html.gfxc-lang-rtl .gfxc-lang-hub-body,html.gfxc-lang-rtl .gfxc-ai-note,html.gfxc-lang-rtl .gfxc-news-card p,html.gfxc-lang-rtl .gfxc-news-card h3,html.gfxc-lang-rtl .gfxc-news-card h4{direction:rtl;text-align:right;unicode-bidi:plaintext;}",
      "html.gfxc-lang-rtl .gfxc-lang-hub-chev{transform:scaleX(-1);}",
      "html.gfxc-lang-rtl nav,html.gfxc-lang-rtl canvas,html.gfxc-lang-rtl .gfxc-ms-wrap,html.gfxc-lang-rtl .gfxc-ms-grid,html.gfxc-lang-rtl .gfxc-hd-lot-col,html.gfxc-lang-rtl #liquiddock{direction:ltr;}"
    ].join("\n");
    document.head.appendChild(st);
  }

  function showStatus(msg) {
    if (typeof document === "undefined" || !document.body) return;
    if (!statusEl) {
      statusEl = document.createElement("div");
      statusEl.id = "gfxc-lang-status";
      statusEl.className = "notranslate";
      statusEl.setAttribute("translate", "no");
      statusEl.innerHTML = '<span class="gfxc-lang-dot"></span><span class="gfxc-lang-stxt"></span>';
      document.body.appendChild(statusEl);
    }
    const t = statusEl.querySelector(".gfxc-lang-stxt");
    if (t) t.textContent = msg;
    statusEl.classList.remove("is-hide");
    if (statusTimer) { clearTimeout(statusTimer); statusTimer = null; }
  }

  function hideStatusSoon(delay) {
    if (!statusEl) return;
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(function () {
      if (statusEl) statusEl.classList.add("is-hide");
    }, delay || 300);
  }

  function syncPill(code) {
    if (typeof document === "undefined") return;
    const info = LANG_MAP[code] || LANG_MAP.id;
    const pill = document.getElementById("gfxc-lang-active-pill");
    if (pill && pill.textContent !== info.short) pill.textContent = info.short;
    const rowSub = document.querySelector && document.querySelector('[data-action="open-language"] .gfxc-lang-hub-sub');
    if (rowSub) {
      const nextSub = code === "id"
        ? "Indonesia & 63 bahasa lain"
        : ((DICT[code] && DICT[code]["Indonesia & 63 bahasa lain"]) || (info.short + " • 64 bahasa"));
      if (rowSub.textContent !== nextSub) rowSub.textContent = nextSub;
    }
  }

  function writeTextNode(node, val) {
    if (!node || !node.parentElement || thrashSkipNodes.has(node)) return;
    if (node.nodeValue === val) return;
    isWriting = true;
    try {
      appliedNodeMap.set(node, val);
      node.nodeValue = val;
      node.parentElement.setAttribute("data-gfxc-tn", "1");
    } finally {
      isWriting = false;
    }
  }

  function writeAttr(el, attr, val) {
    if (!el || isSkippedEl(el) || el.getAttribute(attr) === val) return;
    let map = appliedAttrMap.get(el);
    if (!map) { map = Object.create(null); appliedAttrMap.set(el, map); }
    map[attr] = val;
    el.setAttribute(attr, val);
    el.setAttribute("data-gfxc-attr-tn", "1");
  }

  function addWaiter(qKey, w) {
    let arr = waiters.get(qKey);
    if (!arr) { arr = []; waiters.set(qKey, arr); }
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].node === w.node && arr[i].type === w.type && arr[i].attr === w.attr) {
        arr[i] = w;
        return;
      }
    }
    arr.push(w);
  }

  function flushWaiters(qKey, translatedMasked, tokens, isRtl) {
    const arr = waiters.get(qKey);
    if (!arr || !arr.length) return;
    waiters.delete(qKey);
    const val = restoreTokens(translatedMasked, tokens, isRtl);
    if (val === null) return;
    for (let i = 0; i < arr.length; i++) {
      const w = arr[i];
      if (!w.node || !w.node.isConnected) continue;
      if (w.type === "attr") {
        writeAttr(w.node, w.attr, val);
      } else if (w.hero) {
        const prefix = isRtl ? ("\u2066" + w.hero.name + "\u2069") : w.hero.name;
        writeTextNode(w.node, w.hero.lead + prefix + w.hero.sep + val + w.hero.trail);
      } else {
        writeTextNode(w.node, w.lead + val + w.trail);
      }
    }
  }

  function fetchWithTimeout(url, ms) {
    if (typeof AbortController !== "function") return fetch(url);
    const ac = new AbortController();
    const tm = setTimeout(function () { ac.abort(); }, ms || 6500);
    return fetch(url, { signal: ac.signal }).finally(function () { clearTimeout(tm); });
  }

  function parseGtx(data) {
    if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
    let out = "";
    for (let i = 0; i < data[0].length; i++) {
      const seg = data[0][i];
      if (seg && typeof seg[0] === "string") out += seg[0];
    }
    return out;
  }

  function fetchSingle(sl, tl, maskedText) {
    const u1 = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=" + encodeURIComponent(sl) + "&tl=" + encodeURIComponent(tl) + "&dt=t&q=" + encodeURIComponent(maskedText);
    return fetchWithTimeout(u1, 6500).then(function (r) {
      if (r.status === 429 || r.status === 503) {
        const err = new Error("LIMIT " + r.status);
        err.isRateLimit = true;
        throw err;
      }
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (data) {
      const s = parseGtx(data);
      if (s === null) throw new Error("Bad gtx");
      return s;
    }).catch(function (err1) {
      if (err1 && err1.isRateLimit) throw err1;
      const u2 = "https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=" + encodeURIComponent(sl) + "&tl=" + encodeURIComponent(tl) + "&q=" + encodeURIComponent(maskedText);
      return fetchWithTimeout(u2, 6500).then(function (r) {
        if (r.status === 429 || r.status === 503) {
          const err = new Error("LIMIT " + r.status);
          err.isRateLimit = true;
          throw err;
        }
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      }).then(function (data) {
        if (Array.isArray(data) && typeof data[0] === "string") return data[0];
        if (Array.isArray(data) && Array.isArray(data[0]) && typeof data[0][0] === "string") return data[0][0];
        throw new Error("Bad c5");
      });
    });
  }

  function scheduleCooldownPump() {
    if (cooldownTimer) return;
    const waitMs = Math.max(200, globalCooldownUntil - Date.now());
    cooldownTimer = setTimeout(function () {
      cooldownTimer = null;
      pumpQueue();
    }, waitMs);
  }

  function pumpQueue() {
    if (activeCode === "id") return;
    const now = Date.now();
    if (now < globalCooldownUntil) {
      scheduleCooldownPump();
      return;
    }
    if (queueP1.length > 0 && inFlightCount === 0) {
      const info = LANG_MAP[activeCode] || LANG_MAP.id;
      const msg = (DICT[activeCode] && DICT[activeCode]["Menerapkan bahasa..."]) || info.short;
      showStatus(msg);
    }
    const maxConc = queueP1.length > 0 ? 3 : 2;
    while (inFlightCount < maxConc) {
      const item = queueP1.length ? queueP1.shift() : (queueP2.length ? queueP2.shift() : null);
      if (!item) break;
      queuedKeys.delete(item.qKey);

      const f = failMap.get(item.qKey);
      if (f && (f.count >= 3 || now < f.nextAt)) continue;
      const skipExp = skipSameMap.get(item.qKey);
      if (skipExp && now < skipExp) continue;

      const myGen = runGen;
      inFlightCount++;
      inFlightKeys.add(item.qKey);
      fetchSingle(item.sl, item.tl, item.masked).then(function (rawOut) {
        if (myGen !== runGen || item.code !== activeCode) return;
        const cleanOut = String(rawOut || "").trim();
        if (!cleanOut) return;
        const restoredCheck = restoreTokens(cleanOut, item.tokens, item.isRtl);
        if (restoredCheck === null) {
          failMap.set(item.qKey, { count: 3, nextAt: Infinity });
          return;
        }
        const wordCount = item.trimmed.split(/\s+/).length;
        if (wordCount >= 2 && cleanOut.toLowerCase() === item.masked.toLowerCase() && item.code !== "en" && item.code !== "ms") {
          skipSameMap.set(item.qKey, Date.now() + 60000);
          return;
        }
        const cache = getCache(item.code);
        cache[item.cKey] = cleanOut;
        scheduleSaveCache(item.code);
        failMap.delete(item.qKey);
        flushWaiters(item.qKey, cleanOut, item.tokens, item.isRtl);
      }).catch(function (err) {
        if (myGen !== runGen) return;
        if (err && err.isRateLimit) {
          const rlCount = (item._rlCount || 0) + 1;
          globalCooldownUntil = Date.now() + (rlCount === 1 ? 8000 : rlCount === 2 ? 16000 : 30000);
          if (rlCount <= 3 && !queuedKeys.has(item.qKey)) {
            item._rlCount = rlCount;
            queuedKeys.add(item.qKey);
            queueP2.unshift(item);
          } else {
            failMap.set(item.qKey, { count: 3, nextAt: Date.now() + 120000 });
          }
          return;
        }
        const prev = failMap.get(item.qKey) || { count: 0, nextAt: 0 };
        const nextCount = prev.count + 1;
        failMap.set(item.qKey, { count: nextCount, nextAt: Date.now() + (nextCount === 1 ? 15000 : 60000) });
      }).finally(function () {
        if (myGen === runGen) inFlightKeys.delete(item.qKey);
        inFlightCount = Math.max(0, inFlightCount - 1);
        if (myGen !== runGen) return;
        if (queueP1.length === 0 && queueP2.length === 0 && inFlightCount === 0) {
          hideStatusSoon(260);
        } else {
          setTimeout(pumpQueue, queueP1.length > 0 ? 25 : 80);
        }
      });
    }
    if (queueP1.length === 0 && queueP2.length === 0 && inFlightCount === 0) {
      hideStatusSoon(220);
    }
  }

  function applyOrQueue(raw, el, waiterBase, code, priority) {
    const trimmed = normWs(raw);
    if (!trimmed || code === "id") return;
    const info = LANG_MAP[code] || LANG_MAP.id;
    const isRtl = Boolean(info.rtl);

    // 1. Layer 1: kamus/template lokal instan (0ms)
    const loc = lookupLocal(code, trimmed);
    if (loc !== null) {
      if (waiterBase.type === "attr") {
        writeAttr(waiterBase.node, waiterBase.attr, loc);
      } else if (waiterBase.hero) {
        const prefix = isRtl ? ("\u2066" + waiterBase.hero.name + "\u2069") : waiterBase.hero.name;
        writeTextNode(waiterBase.node, waiterBase.hero.lead + prefix + waiterBase.hero.sep + loc + waiterBase.hero.trail);
      } else {
        writeTextNode(waiterBase.node, waiterBase.lead + loc + waiterBase.trail);
      }
      return;
    }

    // 2. Skip pair, ticker, brand, angka murni
    if (isProtectedText(trimmed)) return;

    // 3. Mask dulu -> cache key memakai teks bermasker (0 PII leak + share antar pair)
    const bucket = detectBucket(trimmed, el);
    const maskedObj = maskTokens(normalizeForApi(trimmed));
    if (!hasTranslatableLeft(maskedObj.masked)) return;

    const cKey = bucket + "::" + maskedObj.masked;
    const cache = getCache(code);
    if (Object.prototype.hasOwnProperty.call(cache, cKey)) {
      const restored = restoreTokens(cache[cKey], maskedObj.tokens, isRtl);
      if (restored !== null) {
        if (waiterBase.type === "attr") {
          writeAttr(waiterBase.node, waiterBase.attr, restored);
        } else if (waiterBase.hero) {
          const prefix = isRtl ? ("\u2066" + waiterBase.hero.name + "\u2069") : waiterBase.hero.name;
          writeTextNode(waiterBase.node, waiterBase.hero.lead + prefix + waiterBase.hero.sep + restored + waiterBase.hero.trail);
        } else {
          writeTextNode(waiterBase.node, waiterBase.lead + restored + waiterBase.trail);
        }
        return;
      }
    }

    const qKey = code + "|" + cKey;
    const f = failMap.get(qKey);
    const now = Date.now();
    if (f && (f.count >= 3 || now < f.nextAt)) return;
    const skipExp = skipSameMap.get(qKey);
    if (skipExp && now < skipExp) return;

    addWaiter(qKey, waiterBase);
    if (!queuedKeys.has(qKey) && !inFlightKeys.has(qKey)) {
      queuedKeys.add(qKey);
      const item = {
        code: code,
        sl: bucket,
        tl: API_CODE[code] || code,
        cKey: cKey,
        qKey: qKey,
        trimmed: trimmed,
        masked: maskedObj.masked,
        tokens: maskedObj.tokens,
        isRtl: isRtl
      };
      if (priority === 1) queueP1.push(item);
      else queueP2.push(item);
      pumpQueue();
    }
  }

  function handleTextNode(node, code, forceP1) {
    if (!node || thrashSkipNodes.has(node)) return;
    const parent = node.parentElement;
    if (!parent || isSkippedEl(parent)) return;

    const raw = String(node.nodeValue || "");
    const prevApplied = appliedNodeMap.get(node);
    if (prevApplied !== undefined && raw === prevApplied) return;

    if (prevApplied !== undefined && raw !== prevApplied) {
      // Anti-thrash guard (mis. Chart.js:2776 menulis ulang string yang sama terus menerus)
      const now = Date.now();
      const th = thrashMap.get(node);
      if (th && th.lastRaw === raw && now - th.firstTs < 3000) {
        th.count++;
        if (th.count >= 2) {
          thrashSkipNodes.add(node);
          return;
        }
      } else {
        thrashMap.set(node, { lastRaw: raw, count: 1, firstTs: now });
      }
      origNodeMap.set(node, raw);
    } else if (!origNodeMap.has(node)) {
      origNodeMap.set(node, raw);
    }

    const orig = origNodeMap.get(node);
    const prio = forceP1 || !isHiddenEl(parent) ? 1 : 2;

    // Penanganan khusus #gfHeroTitle (index.html:118): lindungi nama user sebelum "•"
    if (parent.id === "gfHeroTitle" || (parent.closest && parent.closest("#gfHeroTitle"))) {
      const hs = splitHeroTitle(orig);
      if (hs) {
        if (!/^(user|admin|guest|pengguna|trader|developer|pengembang|akun)$/i.test(hs.name)) {
          heroUserName = hs.name;
          cachedPassB = null;
        }
        applyOrQueue(hs.rest, parent, { type: "text", node: node, hero: hs, lead: "", trail: "" }, code, prio);
        return;
      }
    }

    const lead = orig.match(/^\s*/)[0];
    const trail = orig.match(/\s*$/)[0];
    applyOrQueue(orig, parent, { type: "text", node: node, lead: lead, trail: trail }, code, prio);
  }

  function scanRoot(root, code, forceP1) {
    if (!root || code === "id") return;
    if (root.nodeType === 3) {
      handleTextNode(root, code, forceP1);
      return;
    }
    if (!root.querySelectorAll) return;
    if (isSkippedEl(root)) return;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      handleTextNode(node, code, forceP1);
    }

    root.querySelectorAll("input[placeholder], textarea[placeholder], [title]").forEach(function (el) {
      if (isSkippedEl(el)) return;
      ["placeholder", "title"].forEach(function (attr) {
        const cur = el.getAttribute(attr);
        if (!cur) return;
        const am = appliedAttrMap.get(el);
        if (am && am[attr] === cur) return;
        let om = origAttrMap.get(el);
        if (!om) { om = Object.create(null); origAttrMap.set(el, om); }
        if (am && am[attr] !== cur) om[attr] = cur;
        else if (om[attr] === undefined) om[attr] = cur;
        const prio = forceP1 || !isHiddenEl(el) ? 1 : 2;
        applyOrQueue(om[attr], el, { type: "attr", node: el, attr: attr }, code, prio);
      });
    });
  }

  function restoreAllToOriginal() {
    if (typeof document === "undefined" || !document.body) return;
    isWriting = true;
    try {
      document.querySelectorAll('[data-gfxc-tn="1"]').forEach(function (el) {
        el.childNodes.forEach(function (ch) {
          if (ch.nodeType === 3 && origNodeMap.has(ch)) {
            const orig = origNodeMap.get(ch);
            if (ch.nodeValue !== orig) ch.nodeValue = orig;
            appliedNodeMap.delete(ch);
          }
        });
        el.removeAttribute("data-gfxc-tn");
      });
      document.querySelectorAll('[data-gfxc-attr-tn="1"]').forEach(function (el) {
        const om = origAttrMap.get(el);
        if (om) {
          Object.keys(om).forEach(function (attr) { el.setAttribute(attr, om[attr]); });
        }
        appliedAttrMap.delete(el);
        el.removeAttribute("data-gfxc-attr-tn");
      });
    } finally {
      isWriting = false;
    }
  }

  function switchLang(code) {
    const info = LANG_MAP[code] || LANG_MAP.id;
    const target = info.code;
    runGen++;
    queueP1.length = 0;
    queueP2.length = 0;
    queuedKeys.clear();
    inFlightKeys.clear();
    waiters.clear();
    thrashSkipNodes = new WeakSet();
    activeCode = target;
    saveLang(target);
    clearLegacyState();

    if (typeof document !== "undefined" && document.documentElement) {
      document.documentElement.lang = target;
      document.documentElement.setAttribute("data-gfxc-lang", target);
      document.documentElement.classList.toggle("gfxc-lang-rtl", Boolean(info.rtl));
    }

    restoreAllToOriginal();
    syncPill(target);

    if (target === "id") {
      showStatus("Bahasa Indonesia");
      hideStatusSoon(850);
      return;
    }
    const msg = (DICT[target] && DICT[target]["Menerapkan bahasa..."]) || info.short;
    showStatus(msg);
    if (typeof document !== "undefined" && document.body) {
      scanRoot(document.body, target, false);
      if (queueP1.length === 0 && queueP2.length === 0 && inFlightCount === 0) hideStatusSoon(350);
    }
  }

  function renderModalList(filter) {
    if (!modalEl) return;
    const listEl = modalEl.querySelector(".gfxc-lang-list");
    if (!listEl) return;
    const cur = getSavedLang();
    const q = String(filter || "").trim().toLowerCase();
    const d = DICT[cur] || null;
    const rows = [];
    for (let i = 0; i < LANGS.length; i++) {
      const l = LANGS[i];
      if (q && l.native.toLowerCase().indexOf(q) === -1 && l.idLabel.toLowerCase().indexOf(q) === -1 && l.code.toLowerCase().indexOf(q) === -1) continue;
      const act = l.code === cur;
      rows.push(
        '<button type="button" class="gfxc-lang-item' + (act ? " is-active" : "") + '" role="radio" aria-checked="' + (act ? "true" : "false") + '" data-lang-code="' + l.code + '">' +
          '<span class="gfxc-lang-radio" aria-hidden="true"></span>' +
          '<span class="gfxc-lang-item-meta">' +
            '<span class="gfxc-lang-native">' + l.native + '</span>' +
            '<span class="gfxc-lang-sub">' + l.idLabel + '</span>' +
          '</span>' +
        '</button>'
      );
    }
    listEl.innerHTML = rows.length
      ? rows.join("")
      : '<div class="gfxc-lang-empty">' + ((d && d["Tidak ada bahasa yang cocok"]) || "Tidak ada bahasa yang cocok") + '</div>';
  }

  function closeModal() {
    if (!modalEl) return;
    modalEl.classList.remove("is-open");
    document.documentElement.style.overflow = prevDocOverflow || "";
    const ref = modalEl;
    modalEl = null;
    setTimeout(function () { if (ref && ref.parentNode) ref.parentNode.removeChild(ref); }, 190);
  }

  function openModal() {
    injectStyles();
    if (modalEl) return;
    const cur = getSavedLang();
    const d = DICT[cur] || null;
    prevDocOverflow = document.documentElement.style.overflow || "";
    document.documentElement.style.overflow = "hidden";

    const m = document.createElement("div");
    m.id = "gfxc-lang-modal";
    m.className = "gfxc-lang-modal notranslate";
    m.setAttribute("translate", "no");
    m.setAttribute("role", "dialog");
    m.setAttribute("aria-modal", "true");
    m.setAttribute("aria-label", (d && d["Bahasa Aplikasi"]) || "Bahasa Aplikasi");
    m.innerHTML =
      '<div class="gfxc-lang-top">' +
        '<button type="button" class="gfxc-lang-close" data-lang-close="1" aria-label="' + ((d && d["Tutup"]) || "Tutup") + '">&times;</button>' +
        '<h2 class="gfxc-lang-heading">' + ((d && d["Bahasa Aplikasi"]) || "Bahasa Aplikasi") + '</h2>' +
      '</div>' +
      '<div class="gfxc-lang-search-wrap">' +
        '<input type="search" class="gfxc-lang-search" placeholder="' + ((d && d["Cari bahasa..."]) || "Cari bahasa...") + '" autocomplete="off" spellcheck="false">' +
      '</div>' +
      '<div class="gfxc-lang-list" role="radiogroup" aria-label="Daftar 64 bahasa"></div>';
    document.body.appendChild(m);
    modalEl = m;
    renderModalList("");

    const searchInput = m.querySelector(".gfxc-lang-search");
    if (searchInput) searchInput.addEventListener("input", function () { renderModalList(searchInput.value); });
    m.addEventListener("click", function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest("[data-lang-close]")) { closeModal(); return; }
      const item = ev.target && ev.target.closest && ev.target.closest("[data-lang-code]");
      if (item) {
        const picked = item.getAttribute("data-lang-code");
        if (!picked || !LANG_MAP[picked]) return;
        closeModal();
        if (picked !== activeCode) switchLang(picked);
      }
    });
    requestAnimationFrame(function () { if (modalEl) modalEl.classList.add("is-open"); });
  }

  function scheduleTargetedSweep(el) {
    if (activeCode === "id" || obsTimer) return;
    obsTimer = setTimeout(function () {
      obsTimer = null;
      if (activeCode === "id" || typeof document === "undefined" || !document.body) return;
      syncPill(activeCode);
      scanRoot(el || document.body, activeCode, true);
    }, 140);
  }

  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("click", function (ev) {
      const btn = ev.target && ev.target.closest && ev.target.closest('[data-action="open-language"]');
      if (btn) { ev.preventDefault(); openModal(); return; }
      if (activeCode !== "id") {
        const nav = ev.target && ev.target.closest && ev.target.closest("[data-tab], .liquid-tab");
        if (nav) {
          setTimeout(function () {
            const visible = document.querySelectorAll("section[id^='view-']:not([hidden])");
            if (visible && visible.length) {
              visible.forEach(function (sec) { scanRoot(sec, activeCode, true); });
            } else {
              scheduleTargetedSweep(document.body);
            }
          }, 180);
        }
      }
    });

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && modalEl) closeModal();
    });
  }

  // === EARLY BOOT ===
  clearLegacyState();
  injectStyles();
  activeCode = getSavedLang();
  const initInfo = LANG_MAP[activeCode] || LANG_MAP.id;
  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.lang = initInfo.code;
    document.documentElement.setAttribute("data-gfxc-lang", initInfo.code);
    document.documentElement.classList.toggle("gfxc-lang-rtl", Boolean(initInfo.rtl));
  }

  function onReady() {
    syncPill(activeCode);
    if (activeCode !== "id" && document.body) {
      scanRoot(document.body, activeCode, false);
    }
    if (document.body && typeof MutationObserver === "function") {
      const mo = new MutationObserver(function (muts) {
        if (isWriting || activeCode === "id") return;
        for (let i = 0; i < muts.length; i++) {
          const m = muts[i];
          const t = m.target;
          if (!t) continue;
          const el = t.nodeType === 1 ? t : t.parentElement;
          if (el && el.closest && el.closest(MUTATION_SKIP_SEL)) continue;
          if (m.type === "characterData") {
            const prev = appliedNodeMap.get(t);
            if (prev === t.nodeValue) continue;
            handleTextNode(t, activeCode, !isHiddenEl(el));
          } else if (m.type === "attributes") {
            if (m.attributeName === "hidden" && t.nodeType === 1 && !t.hidden) {
              scanRoot(t, activeCode, true);
            } else if (m.attributeName === "aria-hidden" && t.nodeType === 1 && t.getAttribute("aria-hidden") !== "true") {
              scanRoot(t, activeCode, true);
            }
          } else if (m.type === "childList" && m.addedNodes && m.addedNodes.length) {
            for (let j = 0; j < m.addedNodes.length; j++) {
              const an = m.addedNodes[j];
              if (an.nodeType === 1 && an.closest && an.closest(MUTATION_SKIP_SEL)) continue;
              scanRoot(an, activeCode, !isHiddenEl(an.nodeType === 1 ? an : an.parentElement));
            }
          }
        }
      });
      // TANPA class / style agar animasi GSAP/Lenis & tick flash 0 overhead di HP!
      mo.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["hidden", "aria-hidden"]
      });
    }
  }

  window.GFXCAppLang = {
    version: "3.1.1",
    get: function () { return activeCode; },
    set: function (code) { if (LANG_MAP[code]) switchLang(code); },
    open: openModal,
    close: closeModal,
    list: function () { return LANGS.slice(); },
    clearCache: function () {
      try {
        Object.keys(localStorage).forEach(function (k) {
          if (k.indexOf(CACHE_PREFIX) === 0 || k.indexOf(OLD_CACHE_PREFIX) === 0) localStorage.removeItem(k);
        });
      } catch (_) {}
      Object.keys(memCaches).forEach(function (k) { delete memCaches[k]; });
      failMap.clear();
      skipSameMap.clear();
    },
    stats: function () {
      return {
        lang: activeCode,
        p1: queueP1.length,
        p2: queueP2.length,
        inFlight: inFlightCount,
        waiters: waiters.size,
        cached: Object.keys(getCache(activeCode)).length
      };
    },
    _diag: {
      maskTokens: maskTokens,
      restoreTokens: restoreTokens,
      detectBucket: detectBucket,
      splitHeroTitle: splitHeroTitle,
      hasTranslatableLeft: hasTranslatableLeft
    }
  };

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", onReady, { once: true });
    } else {
      onReady();
    }
  }
})();
