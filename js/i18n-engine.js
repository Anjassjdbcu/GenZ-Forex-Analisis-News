/* === GFXC_HYBRID_LANG_ENGINE_V2 ===
 * Single-Authority Hybrid i18n Engine (64 bahasa, 0 token AI)
 * - Clean reload + tirai transisi halus saat ganti bahasa
 * - Layer 1: kamus lokal instan (leaf-only, tidak meracuni container induk)
 * - Layer 2: terjemahan web otomatis sisi klien untuk semua 63 bahasa + konten dinamis
 * - Inline Token Protector: kunci pair, harga, LOT, user name, ID, Rust/Python/token, 2FA
 * - RTL safe isolation (ar, he, fa, ur) tanpa membalik chart/nav bawah/angka
 */
(function () {
  if (typeof window === "undefined" || window.__gfxcLangV2Ready) return;
  window.__gfxcLangV2Ready = true;

  const STORE_KEY = "gfxc_app_lang";
  const VEIL_FLAG = "gfxc_lang_veil";
  const IS_ID_DEVICE = /^id\b/i.test(String(navigator.language || ""));

  // 64 bahasa sesuai urutan daftar referensi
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
    { code: "lt", native: "Lietuvių", idLabel: "Lituavi", short: "Lietuvių", rtl: 0 },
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

  // Alias kode untuk widget terjemahan web
  const GT_CANDIDATES = {
    "zh-HK": ["zh-HK", "zh-TW"],
    "zh-TW": ["zh-TW"],
    "zh-CN": ["zh-CN"],
    "pt-BR": ["pt-BR", "pt"],
    "pt-PT": ["pt-PT", "pt"],
    "fil": ["tl", "fil"],
    "he": ["he", "iw"],
    "nb": ["no", "nb"]
  };

  // Layer 1: kamus lokal akurat untuk istilah inti UI & trading (leaf-only)
  const DICT = {
    en: {
      "Beranda": "Home", "Chart": "Chart", "News": "News", "Calendar": "Calendar",
      "Paket": "Plans", "CS": "Support", "Profil": "Profile",
      "PENGATURAN & KEAMANAN": "SETTINGS & SECURITY", "Akun & Keamanan": "Account & Security",
      "Passkey, sandi, 2FA & keamanan": "Passkey, password, 2FA & security",
      "Bahasa Aplikasi": "App Language", "Indonesia & 63 bahasa lain": "English & 63 other languages",
      "Keluar dari Akun": "Log Out", "Pengembang": "Developer", "Edit Profil": "Edit Profile",
      "2FA Aktif": "2FA Active", "2FA Nonaktif": "2FA Off", "Aktif": "Active", "Nonaktif": "Off",
      "Bergabung:": "Joined:",
      "PERGERAKAN MARKET": "MARKET MOVERS", "Pergerakan Market": "Market Movers",
      "SINYAL CEPAT": "QUICK SIGNALS", "SETUP AI CHART": "AI CHART SETUP",
      "KALKULATOR LOT & RISIKO": "LOT & RISK CALCULATOR", "Lot Optimal": "Optimal Lot",
      "LOT OPTIMAL": "OPTIMAL LOT", "Saldo": "Balance", "Risiko": "Risk", "Stop Loss": "Stop Loss",
      "Selesai 15m • Auto OFF": "15m Done • Auto OFF",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "15-minute session ended — auto OFF. Tap ON for new signals.",
      "Chart & AI Scanner Terkunci": "Chart & AI Scanner Locked",
      "BELUM BERLANGGANAN • TERKUNCI": "NOT SUBSCRIBED • LOCKED",
      "PENJELASAN & RINGKASAN": "EXPLANATION & SUMMARY", "Ringkasan AI": "AI Summary",
      "Catatan:": "Note:", "Cari bahasa...": "Search language...", "Tutup": "Close",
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
      "Bergabung:": "Menyertai:",
      "PERGERAKAN MARKET": "PERGERAKAN PASARAN", "Pergerakan Market": "Pergerakan Pasaran",
      "SINYAL CEPAT": "ISYARAT PANTAS", "SETUP AI CHART": "SETUP CARTA AI",
      "KALKULATOR LOT & RISIKO": "KALKULATOR LOT & RISIKO", "Lot Optimal": "Lot Optimum",
      "LOT OPTIMAL": "LOT OPTIMUM", "Saldo": "Baki", "Risiko": "Risiko",
      "Selesai 15m • Auto OFF": "15m Selesai • Auto OFF",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "Sesi 15 minit tamat — automatik OFF. Tekan ON untuk isyarat baharu.",
      "Chart & AI Scanner Terkunci": "Carta & Pengimbas AI Dikunci",
      "BELUM BERLANGGANAN • TERKUNCI": "BELUM MELANGGAN • DIKUNCI",
      "PENJELASAN & RINGKASAN": "PENJELASAN & RINGKASAN", "Ringkasan AI": "Ringkasan AI",
      "Catatan:": "Nota:", "Cari bahasa...": "Cari bahasa...", "Tutup": "Tutup",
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
      "Bergabung:": "加入时间：",
      "PERGERAKAN MARKET": "市场动向", "Pergerakan Market": "市场动向",
      "SINYAL CEPAT": "快速信号", "SETUP AI CHART": "AI 图表策略",
      "KALKULATOR LOT & RISIKO": "手数与风险计算器", "Lot Optimal": "最佳手数",
      "LOT OPTIMAL": "最佳手数", "Saldo": "余额", "Risiko": "风险", "Stop Loss": "止损",
      "Selesai 15m • Auto OFF": "15m 已结束 • 自动关闭",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "15 分钟会话已结束，已自动关闭。点击 ON 获取新信号。",
      "Chart & AI Scanner Terkunci": "图表与 AI 扫描器已锁定",
      "BELUM BERLANGGANAN • TERKUNCI": "未订阅 • 已锁定",
      "PENJELASAN & RINGKASAN": "解析与摘要", "Ringkasan AI": "AI 摘要",
      "Catatan:": "备注：", "Cari bahasa...": "搜索语言...", "Tutup": "关闭",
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
      "Bergabung:": "加入時間：",
      "PERGERAKAN MARKET": "市場動向", "Pergerakan Market": "市場動向",
      "SINYAL CEPAT": "快速訊號", "SETUP AI CHART": "AI 圖表策略",
      "KALKULATOR LOT & RISIKO": "手數與風險計算器", "Lot Optimal": "最佳手數",
      "LOT OPTIMAL": "最佳手數", "Saldo": "餘額", "Risiko": "風險", "Stop Loss": "停損",
      "Selesai 15m • Auto OFF": "15m 已結束 • 自動關閉",
      "Chart & AI Scanner Terkunci": "圖表與 AI 掃描器已鎖定",
      "BELUM BERLANGGANAN • TERKUNCI": "尚未訂閱 • 已鎖定",
      "PENJELASAN & RINGKASAN": "說明與摘要", "Ringkasan AI": "AI 摘要",
      "Catatan:": "備註：", "Cari bahasa...": "搜尋語言...", "Tutup": "關閉",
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
      "Bergabung:": "登録日:",
      "PERGERAKAN MARKET": "マーケット動向", "Pergerakan Market": "マーケット動向",
      "SINYAL CEPAT": "クイックシグナル", "SETUP AI CHART": "AI チャート設定",
      "KALKULATOR LOT & RISIKO": "ロット・リスク計算", "Lot Optimal": "最適ロット",
      "LOT OPTIMAL": "最適ロット", "Saldo": "残高", "Risiko": "リスク", "Stop Loss": "損切り",
      "Selesai 15m • Auto OFF": "15m 終了 • 自動OFF",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "15分セッションが終了し自動でOFFになりました。ONで新規シグナルを取得します。",
      "Chart & AI Scanner Terkunci": "チャートと AI スキャナーはロック中",
      "BELUM BERLANGGANAN • TERKUNCI": "未購読 • ロック中",
      "PENJELASAN & RINGKASAN": "解説と要約", "Ringkasan AI": "AI 要約",
      "Catatan:": "注意:", "Cari bahasa...": "言語を検索...", "Tutup": "閉じる",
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
      "Bergabung:": "가입일:",
      "PERGERAKAN MARKET": "시장 동향", "Pergerakan Market": "시장 동향",
      "SINYAL CEPAT": "빠른 시그널", "SETUP AI CHART": "AI 차트 셋업",
      "KALKULATOR LOT & RISIKO": "랏 및 리스크 계산기", "Lot Optimal": "최적 랏",
      "LOT OPTIMAL": "최적 랏", "Saldo": "잔액", "Risiko": "리스크", "Stop Loss": "손절가",
      "Selesai 15m • Auto OFF": "15m 완료 • 자동 OFF",
      "Chart & AI Scanner Terkunci": "차트 및 AI 스캐너 잠김",
      "BELUM BERLANGGANAN • TERKUNCI": "미구독 • 잠김",
      "PENJELASAN & RINGKASAN": "설명 및 요약", "Ringkasan AI": "AI 요약",
      "Catatan:": "참고:", "Cari bahasa...": "언어 검색...", "Tutup": "닫기",
      "Tidak ada bahasa yang cocok": "일치하는 언어 없음", "Menerapkan bahasa...": "언어 적용 중..."
    },
    ar: {
      "Beranda": "الرئيسية", "Chart": "الشارت", "News": "الأخبار", "Calendar": "التقويم",
      "Paket": "الباقات", "CS": "الدعم", "Profil": "الملف الشخصي",
      "PENGATURAN & KEAMANAN": "الإعدادات والأمان", "Akun & Keamanan": "الحساب والأمان",
      "Passkey, sandi, 2FA & keamanan": "مفتاح المرور، كلمة المرور، 2FA والأمان",
      "Bahasa Aplikasi": "لغة التطبيق", "Indonesia & 63 bahasa lain": "العربية و63 لغة أخرى",
      "Keluar dari Akun": "تسجيل الخروج", "Pengembang": "مطوّر",
      "2FA Aktif": "2FA مفعّل", "2FA Nonaktif": "2FA متوقف", "Aktif": "مفعّل", "Nonaktif": "متوقف",
      "Bergabung:": "تاريخ الانضمام:",
      "PERGERAKAN MARKET": "حركة السوق", "Pergerakan Market": "حركة السوق",
      "SINYAL CEPAT": "إشارات سريعة", "SETUP AI CHART": "إعداد شارت AI",
      "KALKULATOR LOT & RISIKO": "حاسبة اللوت والمخاطر", "Lot Optimal": "اللوت الأمثل",
      "LOT OPTIMAL": "اللوت الأمثل", "Saldo": "الرصيد", "Risiko": "المخاطر", "Stop Loss": "وقف الخسارة",
      "Selesai 15m • Auto OFF": "انتهت 15m • إيقاف تلقائي",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "انتهت جلسة 15 دقيقة — تم الإيقاف تلقائيًا. اضغط ON لإشارات جديدة.",
      "Chart & AI Scanner Terkunci": "الشارت وماسح AI مقفل",
      "BELUM BERLANGGANAN • TERKUNCI": "غير مشترك • مقفل",
      "PENJELASAN & RINGKASAN": "الشرح والملخص", "Ringkasan AI": "ملخص AI",
      "Catatan:": "ملاحظة:", "Cari bahasa...": "ابحث عن لغة...", "Tutup": "إغلاق",
      "Tidak ada bahasa yang cocok": "لا توجد لغة مطابقة", "Menerapkan bahasa...": "جارٍ تطبيق اللغة..."
    },
    es: {
      "Beranda": "Inicio", "Chart": "Gráfico", "News": "Noticias", "Calendar": "Calendario",
      "Paket": "Planes", "CS": "Soporte", "Profil": "Perfil",
      "PENGATURAN & KEAMANAN": "AJUSTES Y SEGURIDAD", "Akun & Keamanan": "Cuenta y Seguridad",
      "Passkey, sandi, 2FA & keamanan": "Passkey, contraseña, 2FA y seguridad",
      "Bahasa Aplikasi": "Idioma de la app", "Indonesia & 63 bahasa lain": "Español y otros 63 idiomas",
      "Keluar dari Akun": "Cerrar sesión", "Pengembang": "Desarrollador",
      "2FA Aktif": "2FA Activo", "2FA Nonaktif": "2FA Inactivo", "Aktif": "Activo", "Nonaktif": "Inactivo",
      "Bergabung:": "Se unió:",
      "PERGERAKAN MARKET": "MOVIMIENTO DEL MERCADO", "Pergerakan Market": "Movimiento del mercado",
      "SINYAL CEPAT": "SEÑALES RÁPIDAS", "SETUP AI CHART": "SETUP AI GRÁFICO",
      "KALKULATOR LOT & RISIKO": "CALCULADORA DE LOTE Y RIESGO", "Lot Optimal": "Lote óptimo",
      "LOT OPTIMAL": "LOTE ÓPTIMO", "Saldo": "Saldo", "Risiko": "Riesgo",
      "Chart & AI Scanner Terkunci": "Gráfico y escáner AI bloqueados",
      "BELUM BERLANGGANAN • TERKUNCI": "SIN SUSCRIPCIÓN • BLOQUEADO",
      "PENJELASAN & RINGKASAN": "EXPLICACIÓN Y RESUMEN", "Ringkasan AI": "Resumen AI",
      "Catatan:": "Nota:", "Cari bahasa...": "Buscar idioma...", "Tutup": "Cerrar",
      "Tidak ada bahasa yang cocok": "Sin idiomas coincidentes", "Menerapkan bahasa...": "Aplicando idioma..."
    },
    fr: {
      "Beranda": "Accueil", "Chart": "Graphique", "News": "Actualités", "Calendar": "Calendrier",
      "Paket": "Forfaits", "CS": "Support", "Profil": "Profil",
      "PENGATURAN & KEAMANAN": "PARAMÈTRES ET SÉCURITÉ", "Akun & Keamanan": "Compte et sécurité",
      "Bahasa Aplikasi": "Langue de l’app", "Indonesia & 63 bahasa lain": "Français et 63 autres langues",
      "Keluar dari Akun": "Se déconnecter", "Pengembang": "Développeur",
      "2FA Aktif": "2FA Actif", "2FA Nonaktif": "2FA Inactif", "Bergabung:": "Inscrit :",
      "PERGERAKAN MARKET": "MOUVEMENTS DU MARCHÉ", "SINYAL CEPAT": "SIGNAUX RAPIDES",
      "KALKULATOR LOT & RISIKO": "CALCULATEUR LOT ET RISQUE", "Lot Optimal": "Lot optimal",
      "Chart & AI Scanner Terkunci": "Graphique et scanner AI verrouillés",
      "PENJELASAN & RINGKASAN": "EXPLICATION ET RÉSUMÉ", "Ringkasan AI": "Résumé AI",
      "Cari bahasa...": "Rechercher une langue...", "Tutup": "Fermer",
      "Tidak ada bahasa yang cocok": "Aucune langue correspondante", "Menerapkan bahasa...": "Application de la langue..."
    },
    de: {
      "Beranda": "Start", "Chart": "Chart", "News": "News", "Calendar": "Kalender",
      "Paket": "Pläne", "CS": "Support", "Profil": "Profil",
      "PENGATURAN & KEAMANAN": "EINSTELLUNGEN & SICHERHEIT", "Akun & Keamanan": "Konto & Sicherheit",
      "Bahasa Aplikasi": "App-Sprache", "Indonesia & 63 bahasa lain": "Deutsch & 63 weitere Sprachen",
      "Keluar dari Akun": "Abmelden", "Pengembang": "Entwickler",
      "2FA Aktif": "2FA Aktiv", "2FA Nonaktif": "2FA Aus", "Bergabung:": "Beigetreten:",
      "PERGERAKAN MARKET": "MARKTBEWEGUNGEN", "SINYAL CEPAT": "SCHNELLSIGNALE",
      "KALKULATOR LOT & RISIKO": "LOT- & RISIKORECHNER", "Lot Optimal": "Optimales Lot",
      "Chart & AI Scanner Terkunci": "Chart & AI-Scanner gesperrt",
      "PENJELASAN & RINGKASAN": "ERKLÄRUNG & ZUSAMMENFASSUNG", "Ringkasan AI": "AI-Zusammenfassung",
      "Cari bahasa...": "Sprache suchen...", "Tutup": "Schließen",
      "Tidak ada bahasa yang cocok": "Keine passende Sprache", "Menerapkan bahasa...": "Sprache wird angewendet..."
    },
    ru: {
      "Beranda": "Главная", "Chart": "График", "News": "Новости", "Calendar": "Календарь",
      "Paket": "Тарифы", "CS": "Поддержка", "Profil": "Профиль",
      "PENGATURAN & KEAMANAN": "НАСТРОЙКИ И БЕЗОПАСНОСТЬ", "Akun & Keamanan": "Аккаунт и безопасность",
      "Bahasa Aplikasi": "Язык приложения", "Indonesia & 63 bahasa lain": "Русский и ещё 63 языка",
      "Keluar dari Akun": "Выйти", "Pengembang": "Разработчик",
      "2FA Aktif": "2FA Вкл", "2FA Nonaktif": "2FA Выкл", "Bergabung:": "В сервисе с:",
      "PERGERAKAN MARKET": "ДВИЖЕНИЕ РЫНКА", "SINYAL CEPAT": "БЫСТРЫЕ СИГНАЛЫ",
      "KALKULATOR LOT & RISIKO": "КАЛЬКУЛЯТОР ЛОТА И РИСКА", "Lot Optimal": "Оптимальный лот",
      "Chart & AI Scanner Terkunci": "График и AI-сканер заблокированы",
      "PENJELASAN & RINGKASAN": "ПОЯСНЕНИЕ И СВОДКА", "Ringkasan AI": "Сводка AI",
      "Cari bahasa...": "Поиск языка...", "Tutup": "Закрыть",
      "Tidak ada bahasa yang cocok": "Язык не найден", "Menerapkan bahasa...": "Применение языка..."
    },
    tr: {
      "Beranda": "Ana Sayfa", "Chart": "Grafik", "News": "Haberler", "Calendar": "Takvim",
      "Paket": "Paketler", "CS": "Destek", "Profil": "Profil",
      "PENGATURAN & KEAMANAN": "AYARLAR VE GÜVENLİK", "Akun & Keamanan": "Hesap ve Güvenlik",
      "Bahasa Aplikasi": "Uygulama Dili", "Indonesia & 63 bahasa lain": "Türkçe ve 63 diğer dil",
      "Keluar dari Akun": "Çıkış Yap", "Pengembang": "Geliştirici",
      "2FA Aktif": "2FA Aktif", "2FA Nonaktif": "2FA Kapalı", "Bergabung:": "Katılım:",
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
      "2FA Aktif": "2FA Bật", "2FA Nonaktif": "2FA Tắt", "Bergabung:": "Tham gia:",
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
      "2FA Aktif": "2FA เปิด", "2FA Nonaktif": "2FA ปิด", "Bergabung:": "เข้าร่วม:",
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
      "2FA Aktif": "2FA सक्रिय", "2FA Nonaktif": "2FA बंद", "Bergabung:": "शामिल:",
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
      "2FA Aktif": "2FA Ativo", "2FA Nonaktif": "2FA Inativo", "Bergabung:": "Membro desde:",
      "PERGERAKAN MARKET": "MOVIMENTO DO MERCADO", "SINYAL CEPAT": "SINAIS RÁPIDOS",
      "KALKULATOR LOT & RISIKO": "CALCULADORA DE LOTE E RISCO", "Lot Optimal": "Lote Ideal",
      "Cari bahasa...": "Buscar idioma...", "Tutup": "Fechar",
      "Tidak ada bahasa yang cocok": "Nenhum idioma encontrado", "Menerapkan bahasa...": "Aplicando idioma..."
    }
  };
  DICT["zh-HK"] = DICT["zh-TW"];
  DICT["pt-PT"] = DICT["pt-BR"];

  const SKIP_TAGS = {
    SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, INPUT: 1,
    SELECT: 1, OPTION: 1, CODE: 1, PRE: 1, SVG: 1, CANVAS: 1, FONT: 1
  };
  const PROTECT_SEL = [
    "canvas", "svg", ".gfxc-x8-name", ".gfxc-ms-sym", ".gfxc-ms-price",
    ".gfxc-ms-chg", ".gfxc-ms-num", ".gfxc-hd-lot-val", ".gfxc-x8-pill-accent",
    "#gfxc-lang-active-pill", ".gfxc-lang-modal", "#gfxc-lang-veil",
    "#gfxc-gt-host", "[data-gfxc-notranslate]"
  ].join(",");

  // Pola token teknis/angka/brand yang HARUS dilindungi inline agar tidak dirusak GT
  const TOKEN_BASE_SRC = [
    "\\b(?:XAU|XAG|BTC|ETH|SOL|BNB|XRP|DOGE|EUR|GBP|USD|JPY|AUD|NZD|CAD|CHF)\\/(?:USD|JPY|EUR|GBP|AUD|CAD|CHF|USDT)\\b",
    "\\b(?:GenZ\\s+FOREX|GenZ\\s+Forex|ZainStore|officialzainstore\\.my\\.id|zainstore\\.my\\.id|Rust\\s+Engine|Python\\s+Worker|NVIDIA\\s+Nemotron(?:\\s+Bolt|\\s+Nano)?|Nemotron|Pepperstone|TradingView|Supabase|Firebase|cTrader|LuxAlgo|MQL5|MT5|WASM|USDT\\s+BEP20|BEP20|TRC20|ERC20|QRIS|DANA|2FA|TOTP|Passkey)\\b",
    "\\b(?:Rust|Python|SMC|BOS|CHoCH|FVG|SNR|SND|RBS|SBR|NFP|CPI|PPI|FOMC|ECB|DXY|EMA\\d+|RSI|MACD|ATR|WIB|UTC|LOT|BUY|SELL)\\b",
    "\\b(?:M1|M5|M15|M30|H1|H4|D1|W1|MN)\\b",
    "\\b\\d+(?:[.,]\\d+)?\\s*(?:lot|Lot|LOT|pips|Pips|pip|token|tokens|Token)\\b",
    "\\b(?:E|SL|TP)\\s+[\\d.,]+\\b",
    "@[A-Za-z0-9_.-]+",
    "\\bGZ-[A-Z0-9-]+\\b",
    "[+-]?\\$[\\d.,]+",
    "\\bRp\\s*[\\d.,]+\\b",
    "[+-]?\\d+(?:[.,]\\d+)?%",
    "\\b\\d{1,2}:\\d{2}\\b"
  ].join("|");

  // Deteksi sisa teks Bahasa Indonesia agar Google Translate dibangunkan di tab dinamis
  const ID_HINT_RE = /\b(?:yang|dan|dari|untuk|dengan|tidak|bisa|belum|selesai|terkunci|ringkasan|penjelasan|catatan|berlangganan|tekan|otomatis|berita|pasar|harga|analisis|sinyal|keamanan|akun|keluar|bergabung|pengaturan|dampak|saat|pada|akan|adalah|dalam|karena|namun|atau|jika|menit|hari|bulan)\b/i;

  const processedTokNodes = new WeakSet();
  const wokenNodes = new WeakSet();
  let gtLoading = false;
  let gtLoaded = false;
  let veilHidden = false;
  let veilEl = null;
  let veilTimer = null;
  let modalEl = null;
  let obsTimer = null;
  let isApplying = false;
  let prevDocOverflow = "";
  let cachedUserRe = null;
  let cachedUserStr = "";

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

  function getCookieDomains() {
    const h = String(location.hostname || "").trim();
    const out = [""];
    if (!h || h === "localhost" || /^\d+\.\d+\.\d+\.\d+$/.test(h)) return out;
    const parts = h.split(".");
    for (let i = 0; i < parts.length - 1; i++) {
      const d = parts.slice(i).join(".");
      out.push(d, "." + d);
    }
    return Array.from(new Set(out));
  }

  function clearGoogTransCookies() {
    const doms = getCookieDomains();
    const paths = ["/", location.pathname || "/"];
    for (let i = 0; i < doms.length; i++) {
      const d = doms[i] ? "; domain=" + doms[i] : "";
      for (let j = 0; j < paths.length; j++) {
        document.cookie = "googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=" + paths[j] + d;
      }
    }
  }

  function setSingleGoogTransCookie(gtCode) {
    clearGoogTransCookies();
    if (!gtCode) return;
    // Satu cookie host-only bersih agar tidak pernah duplikat lintas subdomain
    document.cookie = "googtrans=/id/" + gtCode + "; path=/; SameSite=Lax";
  }

  function pickGtCode(code) {
    const cands = GT_CANDIDATES[code] || [code];
    return cands[0];
  }

  function injectStyles() {
    if (document.getElementById("gfxc-lang-style")) return;
    const st = document.createElement("style");
    st.id = "gfxc-lang-style";
    st.textContent = [
      "/* === Baris Bahasa Aplikasi di Profil === */",
      ".gfxc-wa-hub-row.gfxc-lang-hub-row{display:flex !important;align-items:center !important;gap:12px !important;width:100% !important;text-align:left !important;border-top:1px solid rgba(255,255,255,0.06) !important;cursor:pointer;}",
      ".gfxc-lang-hub-ico{flex:0 0 22px;display:inline-flex;align-items:center;justify-content:center;color:rgba(203,213,225,0.85);}",
      ".gfxc-lang-hub-body{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px;}",
      ".gfxc-lang-hub-title{font-size:15px;font-weight:700;line-height:1.25;color:#f8fafc;}",
      ".gfxc-lang-hub-sub{font-size:12px;line-height:1.25;color:rgba(148,163,184,0.9);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
      ".gfxc-lang-pill{flex:0 0 auto;max-width:106px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;animation:none !important;}",
      ".gfxc-lang-hub-chev{flex:0 0 auto;font-size:18px;line-height:1;color:rgba(148,163,184,0.75);margin-left:2px;}",
      "/* === Tirai Transisi Bahasa (anti-kedip saat reload) === */",
      "#gfxc-lang-veil{position:fixed;inset:0;z-index:2147483640;background:#0b1015;color:#f8fafc;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;font-family:system-ui,-apple-system,sans-serif;transition:opacity .22s ease;opacity:1;}",
      "#gfxc-lang-veil.is-hide{opacity:0;pointer-events:none;}",
      ".gfxc-lang-spin{width:30px;height:30px;border-radius:999px;border:3px solid rgba(52,211,153,0.22);border-top-color:#34d399;animation:gfxcLangSpin .7s linear infinite;}",
      ".gfxc-lang-veil-txt{font-size:13.5px;font-weight:600;color:#cbd5e1;letter-spacing:0.01em;}",
      "@keyframes gfxcLangSpin{to{transform:rotate(360deg);}}",
      "/* === Modal 64 Bahasa === */",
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
      "/* === Isolasi Bidi & RTL aman (chart, sparkline, nav bawah, angka tetap LTR) === */",
      "[data-gfxc-tok='1'],.gfxc-ms-sym,.gfxc-ms-price,.gfxc-ms-chg,.gfxc-ms-num,.gfxc-hd-lot-val,.gfxc-x8-pill-accent,#gfxc-lang-active-pill{unicode-bidi:isolate;direction:ltr;}",
      "html.gfxc-lang-rtl .gfxc-x8-meta,html.gfxc-lang-rtl .gfxc-x8-sub,html.gfxc-lang-rtl .gfxc-wa-sec-sub,html.gfxc-lang-rtl .gfxc-lang-hub-body,html.gfxc-lang-rtl .gfxc-ai-note,html.gfxc-lang-rtl .gfxc-news-card p,html.gfxc-lang-rtl .gfxc-news-card h3,html.gfxc-lang-rtl .gfxc-news-card h4{direction:rtl;text-align:right;unicode-bidi:plaintext;}",
      "html.gfxc-lang-rtl .gfxc-lang-hub-chev{transform:scaleX(-1);}",
      "html.gfxc-lang-rtl nav,html.gfxc-lang-rtl canvas,html.gfxc-lang-rtl .gfxc-ms-wrap,html.gfxc-lang-rtl .gfxc-ms-grid,html.gfxc-lang-rtl .gfxc-hd-lot-col,html.gfxc-lang-rtl #liquiddock{direction:ltr;}",
      "/* === Sembunyikan UI bawaan terjemahan web agar navbar HP tidak geser === */",
      ".goog-te-banner-frame,iframe.goog-te-banner-frame,iframe.skiptranslate,.VIpgJd-ZVi9od-ORHb-OEVmcd,.VIpgJd-ZVi9od-aZ2wEe-wOHMyf,#goog-gt-tt,.goog-tooltip,.goog-te-balloon-frame{display:none !important;visibility:hidden !important;}",
      "body{top:0px !important;}",
      ".goog-text-highlight{background:transparent !important;box-shadow:none !important;}",
      "#gfxc-gt-host{position:fixed !important;left:-9999px !important;top:-9999px !important;width:0 !important;height:0 !important;overflow:hidden !important;pointer-events:none !important;}"
    ].join("\n");
    document.head.appendChild(st);
  }

  function showVeil(label) {
    veilHidden = false;
    injectStyles();
    if (!veilEl) {
      veilEl = document.createElement("div");
      veilEl.id = "gfxc-lang-veil";
      veilEl.className = "notranslate";
      veilEl.setAttribute("translate", "no");
      veilEl.innerHTML = '<div class="gfxc-lang-spin"></div><div class="gfxc-lang-veil-txt"></div>';
    }
    const txt = veilEl.querySelector(".gfxc-lang-veil-txt");
    if (txt) txt.textContent = label || "Menerapkan bahasa...";
    veilEl.classList.remove("is-hide");
    (document.body || document.documentElement).appendChild(veilEl);
    if (veilTimer) clearTimeout(veilTimer);
    // Jaminan keras: tidak pernah nyangkut lebih dari 2.2 detik
    veilTimer = setTimeout(hideVeil, 2200);
  }

  function hideVeil() {
    if (veilHidden) return;
    veilHidden = true;
    if (veilTimer) { clearTimeout(veilTimer); veilTimer = null; }
    try { sessionStorage.removeItem(VEIL_FLAG); } catch (_) {}
    if (!veilEl) return;
    veilEl.classList.add("is-hide");
    const ref = veilEl;
    veilEl = null;
    setTimeout(function () { if (ref && ref.parentNode) ref.parentNode.removeChild(ref); }, 250);
  }

  function syncPill(code) {
    const info = LANG_MAP[code] || LANG_MAP.id;
    const pill = document.getElementById("gfxc-lang-active-pill");
    if (pill && pill.textContent !== info.short) pill.textContent = info.short;
    const rowSub = document.querySelector('[data-action="open-language"] .gfxc-lang-hub-sub');
    if (rowSub) {
      const nextSub = code === "id"
        ? "Indonesia & 63 bahasa lain"
        : ((DICT[code] && DICT[code]["Indonesia & 63 bahasa lain"]) || (info.short + " • 64 bahasa"));
      if (rowSub.textContent !== nextSub) rowSub.textContent = nextSub;
    }
  }

  function escRe(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function getTokenRegex() {
    let userName = "";
    try {
      const lp = window.__GF_LAST_PROFILE__;
      if (lp && lp.name) userName = String(lp.name).trim();
    } catch (_) {}
    if (!userName) {
      const nm = document.querySelector(".gfxc-x8-name");
      if (nm) userName = String(nm.textContent || "").trim();
    }
    const low = userName.toLowerCase();
    const validName = userName.length >= 2 && !/^(user|admin|guest|pengguna|trader|developer|pengembang)$/.test(low);
    if (!validName) userName = "";

    if (cachedUserRe && cachedUserStr === userName) return cachedUserRe;
    cachedUserStr = userName;
    const parts = validName
      ? ("\\b" + escRe(userName) + "\\b|" + TOKEN_BASE_SRC)
      : TOKEN_BASE_SRC;
    cachedUserRe = new RegExp(parts, "g");
    return cachedUserRe;
  }

  function isSkippedEl(el) {
    if (!el) return true;
    if (SKIP_TAGS[el.tagName]) return true;
    if (el.closest && (el.closest(".gfxc-lang-modal") || el.closest("#gfxc-gt-host") || el.closest("#gfxc-lang-veil") || el.closest("[data-gfxc-lang-skip]"))) return true;
    return false;
  }

  function protectElements(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll(PROTECT_SEL).forEach(function (el) {
      if (el.getAttribute("translate") !== "no") el.setAttribute("translate", "no");
      if (!el.classList.contains("notranslate")) el.classList.add("notranslate");
    });
  }

  // Layer 1: terjemahkan HANYA node daun murni (tidak meracuni container induk!)
  function applyLayer1(root, code) {
    if (!root || code === "id") return;
    const dict = DICT[code];
    if (!dict) return;
    const isRtl = Boolean((LANG_MAP[code] || {}).rtl);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent || isSkippedEl(parent)) continue;
      if (parent.childElementCount > 0) continue; // HANYA daun murni
      if (parent.getAttribute("data-gfxc-l1") === "1") continue;
      if (parent.closest && parent.closest(".notranslate")) continue;
      const raw = String(node.nodeValue || "");
      const trim = raw.trim();
      if (!trim) continue;
      if (!Object.prototype.hasOwnProperty.call(dict, trim)) continue;

      const tr = dict[trim];
      const lead = raw.match(/^\s*/)[0];
      const trail = raw.match(/\s*$/)[0];
      const nextVal = lead + tr + trail;
      if (isRtl && /\b(?:2FA|ON|OFF|AI|LOT|\d+m)\b/.test(tr)) {
        const esc = nextVal.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        parent.innerHTML = esc.replace(/\b(2FA|ON|OFF|AI|LOT|\d+m)\b/g, '<bdi dir="ltr" class="notranslate" translate="no">$1</bdi>');
      } else {
        node.nodeValue = nextVal;
      }
      parent.setAttribute("data-gfxc-l1", "1");
      parent.setAttribute("translate", "no");
      parent.classList.add("notranslate");
    }
  }

  // Inline token protector: bungkus HANYA token teknis/angka/brand di dalam kalimat
  function protectInlineTokens(root, code) {
    if (!root || code === "id") return;
    const re = getTokenRegex();
    const toWrap = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      if (processedTokNodes.has(node)) continue;
      const parent = node.parentElement;
      if (!parent || isSkippedEl(parent)) continue;
      if (parent.closest && parent.closest(".notranslate, [data-gfxc-tok], [data-gfxc-l1], [data-hd-lot], .gfxc-ms-grid")) continue;
      const txt = String(node.nodeValue || "");
      if (!txt || txt.trim().length < 2) { processedTokNodes.add(node); continue; }
      re.lastIndex = 0;
      if (!re.test(txt)) { processedTokNodes.add(node); continue; }
      toWrap.push(node);
    }

    for (let i = 0; i < toWrap.length; i++) {
      const tNode = toWrap[i];
      if (!tNode.parentNode) continue;
      const txt = String(tNode.nodeValue || "");
      re.lastIndex = 0;
      let match;
      let lastIdx = 0;
      let count = 0;
      const frag = document.createDocumentFragment();
      while ((match = re.exec(txt)) !== null) {
        if (match[0].length === 0) { re.lastIndex++; continue; }
        if (match.index > lastIdx) {
          frag.appendChild(document.createTextNode(txt.slice(lastIdx, match.index)));
        }
        const sp = document.createElement("span");
        sp.className = "notranslate";
        sp.setAttribute("translate", "no");
        sp.setAttribute("data-gfxc-tok", "1");
        sp.textContent = match[0];
        frag.appendChild(sp);
        lastIdx = match.index + match[0].length;
        count++;
      }
      if (count > 0) {
        if (lastIdx < txt.length) {
          frag.appendChild(document.createTextNode(txt.slice(lastIdx)));
        }
        processedTokNodes.add(tNode);
        tNode.parentNode.replaceChild(frag, tNode);
      }
    }
  }

  // Bangunkan Google Translate untuk node dinamis/tab yang baru dibuka (1x per node)
  function wakeGoogleTranslate(root, code) {
    if (!root || !gtLoaded || code === "id") return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    const list = [];
    let node;
    while ((node = walker.nextNode())) {
      if (wokenNodes.has(node)) continue;
      const parent = node.parentElement;
      if (!parent || isSkippedEl(parent)) continue;
      if (parent.closest && parent.closest(".notranslate, [data-gfxc-l1], [data-gfxc-tok]")) continue;
      const rect = parent.getBoundingClientRect ? parent.getBoundingClientRect() : null;
      if (rect && rect.width === 0 && rect.height === 0) continue;
      const t = String(node.nodeValue || "").trim();
      if (t.length < 4) continue;
      if (!ID_HINT_RE.test(t)) continue;
      list.push(node);
      if (list.length >= 160) break;
    }
    for (let i = 0; i < list.length; i++) {
      const oldN = list[i];
      if (!oldN.parentNode) continue;
      const fresh = document.createTextNode(oldN.nodeValue);
      wokenNodes.add(fresh);
      wokenNodes.add(oldN);
      oldN.parentNode.replaceChild(fresh, oldN);
    }
  }

  function processSubtree(root, code, doWake) {
    if (!root || code === "id" || isApplying) return;
    isApplying = true;
    try {
      protectElements(root);
      applyLayer1(root, code);
      protectInlineTokens(root, code);
      syncPill(code);
      if (doWake) wakeGoogleTranslate(root, code);
    } finally {
      isApplying = false;
    }
  }

  function ensureGtHost() {
    let host = document.getElementById("gfxc-gt-host");
    if (!host && document.body) {
      host = document.createElement("div");
      host.id = "gfxc-gt-host";
      host.setAttribute("aria-hidden", "true");
      document.body.appendChild(host);
    }
    return host;
  }

  function triggerGtSelect(code) {
    const cands = GT_CANDIDATES[code] || [code];
    let tries = 0;
    const t = setInterval(function () {
      tries++;
      const sel = document.querySelector("#gfxc-gt-host select.goog-te-combo") || document.querySelector("select.goog-te-combo");
      if (sel && sel.options && sel.options.length > 1) {
        clearInterval(t);
        let pick = "";
        for (let i = 0; i < cands.length; i++) {
          for (let j = 0; j < sel.options.length; j++) {
            if (sel.options[j].value === cands[i]) { pick = cands[i]; break; }
          }
          if (pick) break;
        }
        if (pick) {
          setSingleGoogTransCookie(pick);
          if (sel.value !== pick) {
            sel.value = pick;
            try { sel.dispatchEvent(new Event("change")); } catch (_) {}
          }
        }
        // Tunggu terjemahan pertama lalu lepas tirai dengan mulus
        let waits = 0;
        const w = setInterval(function () {
          waits++;
          const root = document.documentElement;
          const done = root.classList.contains("translated-ltr") || root.classList.contains("translated-rtl");
          if (done || waits >= 8) {
            clearInterval(w);
            hideVeil();
          }
        }, 160);
        return;
      }
      if (tries >= 20) {
        clearInterval(t);
        hideVeil();
      }
    }, 120);
  }

  function loadGoogleTranslate(code) {
    if (gtLoaded || gtLoading) return;
    ensureGtHost();
    gtLoading = true;
    window.__gfxcGtInit = function () {
      gtLoaded = true;
      gtLoading = false;
      try {
        if (window.google && window.google.translate && window.google.translate.TranslateElement) {
          new window.google.translate.TranslateElement({
            pageLanguage: "id",
            autoDisplay: false
          }, "gfxc-gt-host");
        }
      } catch (_) {}
      const active = getSavedLang();
      if (active && active !== "id") triggerGtSelect(active);
      else hideVeil();
    };
    const sc = document.createElement("script");
    sc.id = "gfxc-gt-script";
    sc.src = "https://translate.googleapis.com/translate_a/element.js?cb=__gfxcGtInit";
    sc.async = true;
    sc.onerror = function () {
      gtLoading = false;
      hideVeil();
    };
    document.head.appendChild(sc);
  }

  // Ganti bahasa via 1 clean reload -> 0 sisa <font>, 0 bentrokan antar bahasa
  function switchLang(code) {
    const info = LANG_MAP[code] || LANG_MAP.id;
    const target = info.code;
    saveLang(target);
    try { sessionStorage.setItem(VEIL_FLAG, target); } catch (_) {}
    if (target === "id") {
      clearGoogTransCookies();
      showVeil("Bahasa Indonesia");
    } else {
      setSingleGoogTransCookie(pickGtCode(target));
      const msg = (DICT[target] && DICT[target]["Menerapkan bahasa..."]) || info.short;
      showVeil(msg);
    }
    setTimeout(function () {
      location.reload();
    }, 55);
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
    if (searchInput) {
      searchInput.addEventListener("input", function () { renderModalList(searchInput.value); });
    }
    m.addEventListener("click", function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest("[data-lang-close]")) {
        closeModal();
        return;
      }
      const item = ev.target && ev.target.closest && ev.target.closest("[data-lang-code]");
      if (item) {
        const picked = item.getAttribute("data-lang-code");
        if (!picked || !LANG_MAP[picked]) return;
        if (picked === getSavedLang()) { closeModal(); return; }
        closeModal();
        switchLang(picked);
      }
    });
    requestAnimationFrame(function () { if (modalEl) modalEl.classList.add("is-open"); });
  }

  function scheduleSync(doWake) {
    if (obsTimer || isApplying) return;
    obsTimer = setTimeout(function () {
      obsTimer = null;
      const cur = getSavedLang();
      syncPill(cur);
      if (cur !== "id" && document.body) {
        processSubtree(document.body, cur, doWake);
      }
    }, 180);
  }

  document.addEventListener("click", function (ev) {
    const btn = ev.target && ev.target.closest && ev.target.closest('[data-action="open-language"]');
    if (btn) {
      ev.preventDefault();
      openModal();
      return;
    }
    // Saat berpindah tab bottom nav, bangunkan GT untuk tab yang baru muncul
    const tab = ev.target && ev.target.closest && ev.target.closest("[data-tab], .liquid-tab");
    if (tab && getSavedLang() !== "id") {
      setTimeout(function () { scheduleSync(true); }, 240);
      setTimeout(function () { scheduleSync(true); }, 900);
    }
  });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && modalEl) closeModal();
  });

  // === EARLY BOOT (jalan langsung di <head>, sebelum render UI) ===
  const initialLang = getSavedLang();
  const initialInfo = LANG_MAP[initialLang] || LANG_MAP.id;
  document.documentElement.lang = initialInfo.code;
  document.documentElement.setAttribute("data-gfxc-lang", initialInfo.code);
  document.documentElement.classList.toggle("gfxc-lang-rtl", Boolean(initialInfo.rtl));
  injectStyles();

  let hadVeilFlag = "";
  try { hadVeilFlag = sessionStorage.getItem(VEIL_FLAG) || ""; } catch (_) {}

  if (initialInfo.code === "id") {
    clearGoogTransCookies();
    try { sessionStorage.removeItem(VEIL_FLAG); } catch (_) {}
  } else {
    setSingleGoogTransCookie(pickGtCode(initialInfo.code));
    if (hadVeilFlag) {
      const lbl = (DICT[initialInfo.code] && DICT[initialInfo.code]["Menerapkan bahasa..."]) || initialInfo.short;
      showVeil(lbl);
    }
  }

  function onReady() {
    syncPill(initialInfo.code);
    if (initialInfo.code !== "id") {
      processSubtree(document.body, initialInfo.code, false);
      loadGoogleTranslate(initialInfo.code);
    }
    if (document.body && typeof MutationObserver === "function") {
      const mo = new MutationObserver(function (muts) {
        if (isApplying) return;
        let sawHiddenChange = false;
        let sawChildChange = false;
        for (let i = 0; i < muts.length; i++) {
          const m = muts[i];
          const t = m.target;
          if (t && t.closest && (t.closest(".gfxc-lang-modal") || t.closest("#gfxc-gt-host") || t.closest("#gfxc-lang-veil"))) continue;
          if (m.type === "attributes" && m.attributeName === "hidden" && t && !t.hidden) {
            sawHiddenChange = true;
          } else if (m.type === "childList" && m.addedNodes && m.addedNodes.length) {
            sawChildChange = true;
          }
        }
        if (sawHiddenChange || sawChildChange) {
          scheduleSync(sawHiddenChange);
        }
      });
      mo.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["hidden"]
      });
    }
  }

  window.GFXCAppLang = {
    version: "2.0.0",
    get: getSavedLang,
    set: function (code) { if (LANG_MAP[code]) switchLang(code); },
    open: openModal,
    close: closeModal,
    list: function () { return LANGS.slice(); }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", onReady, { once: true });
  } else {
    onReady();
  }
})();
