/* === GFXC_HYBRID_LANG_ENGINE_V4_3 ===
 * Universal Direct Translation Engine V4.3 (64 bahasa, 0 token AI)
 * - 1 string per request (0 cross-line reordering di Arab/CJK/Indic)
 * - Tab-scoped lazy scan + section[id^='view-'] observer (subtree:false, 0 lag HP)
 * - Split SKIP_TEXT_TAGS vs SKIP_ATTR_TAGS (placeholder INPUT/TEXTAREA jalan di 63 bahasa)
 * - Auto syncPill pada boot, switchLang, klik tab, view observer & inject Profil.js (.gfxc-lang-hub-sub protected)
 * - Akurat detectBucket (ID vs EN berita & label finansial ID di dalam #view-news)
 * - Pure-Indonesian pre-API normalization (khusus bucket sl=id; / bln inline; Buy norm)
 * - Native Intl.DateTimeFormat(-u-nu-latn) untuk tanggal semua 64 bahasa (RTL Arab alami + isolasi ID: GZ-*)
 * - Auto-localize 4 label modal untuk 45 bahasa target di luar DICT dengan escHtml() aman
 * - Zero-nesting locker (PASS_B -> uRe -> PASS_A via replaceUnmasked): URL umum, email, @handle bersih, pair slash & 6-huruf (XAUUSD/BTCUSDT), TP1-TP5/SL1-SL5, Rp (+rb/jt/M), $1.2M/$50K, 1:1/1:10.5, 1M-D1/15m-1h, 15m/1.2M, 3-5%, Nemotron, username filter
 * - Dual-cap queue (globalInFlight<=6, activeGen<=4/2) + AbortController per generasi saat switchLang()
 * - Auto purge stale cache v3_, v31_, v4_, v41_, v42_ -> v43_
 */
(function () {
  if (typeof window === "undefined" || window.__gfxcLangV43Ready) return;
  window.__gfxcLangV43Ready = true;

  const STORE_KEY = "gfxc_app_lang";
  const CACHE_PREFIX = "gfxc_tr_v43_";
  const OLD_CACHE_PREFIXES = ["gfxc_tr_v3_", "gfxc_tr_v31_", "gfxc_tr_v4_", "gfxc_tr_v41_", "gfxc_tr_v42_"];
  const MAX_CACHE = 1500;
  const IS_ID_DEVICE = /^id\b/i.test(String((typeof navigator !== "undefined" && navigator && navigator.language) || ""));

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
      "Pergerakan Market": "Market Movers", "Sinyal Cepat": "Quick Signals", "Setup AI Chart": "AI Chart Setup",
      "LIVE SIGNAL": "LIVE SIGNAL", "AI SENTIMENT": "AI SENTIMENT",
      "Kalkulator Lot & Risiko": "Lot & Risk Calculator", "Kalkulator Lot dan Risiko": "Lot & Risk Calculator",
      "Lot Optimal": "Optimal Lot", "Saldo": "Balance", "Risiko": "Risk", "Stop Loss": "Stop Loss",
      "Nilai/poin": "Value/point", "Selesai 15m • Auto OFF": "15m Done • Auto OFF",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "15-minute session ended — auto OFF. Tap ON for new signals.",
      "Chart & AI Scanner Terkunci": "Chart & AI Scanner Locked",
      "BELUM BERLANGGANAN • TERKUNCI": "NOT SUBSCRIBED • LOCKED", "belum berlangganan": "not subscribed",
      "PENJELASAN & RINGKASAN": "EXPLANATION & SUMMARY", "Ringkasan dan Penjelasan": "Summary & Explanation",
      "Ringkasan & Penjelasan": "Summary & Explanation", "Ringkasan AI": "AI Summary",
      "Semua Ringkasan Nvidia": "All Nvidia Summaries", "Semua Pair": "All Pairs", "Semua Rilis": "All Releases",
      "Catatan:": "Note:", "Baca sumber": "Read source",
      "Memuat chart real-time Pepperstone...": "Loading real-time Pepperstone chart...",
      "Stocks": "Stocks", "Stock": "Stocks", "Natural Gas": "Natural Gas",
      "Detail Kendala": "Issue Details",
      "Contoh: Error saat setup kartu member / MFA": "Example: Error setting up member card / MFA",
      "Tulis detail kendala Anda di sini...": "Write your issue details here...",
      "Kirim Laporan & Bangun AI": "Send Report & Wake AI", "Kirim Laporan & Bangunkan AI": "Send Report & Wake AI",
      "/ bln": "/ mo", "/bln": "/mo", "Timeframe 1M-D1 normal": "Normal 1M-D1 timeframe",
      "Sinyal Buy saja, tanpa harga, SL & TP": "Buy signal only, without entry price, SL & TP",
      "News, Kalender, Kalkulator, AI Scanner & SNR/SND terkunci": "News, Calendar, Calculator, AI Scanner & SNR/SND locked",
      "SNR & SND otomatis di Chart": "Auto SNR & SND on Chart",
      "Indikator otomatis FVG, SNR, SND, OB, BOS CHoCH di chart": "Auto FVG, SNR, SND, OB, BOS CHoCH indicators on chart",
      "Cari bahasa...": "Search language...", "Tutup": "Close",
      "Tidak ada bahasa yang cocok": "No matching language", "Menerapkan bahasa...": "Applying language..."
    },
    ms: {
      "Beranda": "Utama", "Chart": "Carta", "News": "Berita", "Calendar": "Kalendar",
      "Paket": "Pakej", "CS": "Sokongan", "Profil": "Profil",
      "PENGATURAN & KEAMANAN": "TETAPAN & KESELAMATAN", "Akun & Keamanan": "Akaun & Keselamatan",
      "Passkey, sandi, 2FA & keamanan": "Passkey, kata laluan, 2FA & keselamatan",
      "Bahasa Aplikasi": "Bahasa Aplikasi", "Indonesia & 63 bahasa lain": "Melayu & 63 bahasa lain",
      "Keluar dari Akun": "Log Keluar", "Pengembang": "Pembangun", "Edit Profil": "Edit Profil",
      "2FA Aktif": "2FA Aktif", "2FA Nonaktif": "2FA Tidak Aktif", "Aktif": "Aktif", "Nonaktif": "Tidak Aktif",
      "Standby": "Tunggu sedia", "SIAGA": "SIAGA", "SIAGA (Event)": "SIAGA (Event)", "SIAGA (Aktif)": "SIAGA (Aktif)",
      "Pergerakan Market": "Pergerakan Pasaran", "Sinyal Cepat": "Isyarat Pantas", "Setup AI Chart": "Setup Carta AI",
      "Kalkulator Lot & Risiko": "Kalkulator Lot & Risiko", "Kalkulator Lot dan Risiko": "Kalkulator Lot & Risiko",
      "Lot Optimal": "Lot Optimum", "Saldo": "Baki", "Risiko": "Risiko",
      "Selesai 15m • Auto OFF": "15m Selesai • Auto OFF",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "Sesi 15 minit tamat — automatik OFF. Tekan ON untuk isyarat baharu.",
      "Chart & AI Scanner Terkunci": "Carta & Pengimbas AI Dikunci",
      "BELUM BERLANGGANAN • TERKUNCI": "BELUM MELANGGAN • DIKUNCI", "belum berlangganan": "belum melanggan",
      "PENJELASAN & RINGKASAN": "PENJELASAN & RINGKASAN", "Ringkasan dan Penjelasan": "Ringkasan dan Penjelasan",
      "Ringkasan AI": "Ringkasan AI", "Semua Ringkasan Nvidia": "Semua Ringkasan Nvidia",
      "Semua Pair": "Semua Pasangan", "Semua Rilis": "Semua Siaran",
      "Catatan:": "Nota:", "Baca sumber": "Baca sumber",
      "Stocks": "Saham", "Stock": "Saham", "Natural Gas": "Gas Asli",
      "Detail Kendala": "Butiran Masalah",
      "Contoh: Error saat setup kartu member / MFA": "Contoh: Ralat semasa setup kad ahli / MFA",
      "Tulis detail kendala Anda di sini...": "Tulis butiran masalah anda di sini...",
      "Kirim Laporan & Bangun AI": "Hantar Laporan & Bangunkan AI", "Kirim Laporan & Bangunkan AI": "Hantar Laporan & Bangunkan AI",
      "/ bln": "/ bln", "/bln": "/bln",
      "Cari bahasa...": "Cari bahasa...", "Tutup": "Tutup",
      "Tidak ada bahasa yang cocok": "Tiada bahasa sepadan", "Menerapkan bahasa...": "Menetapkan bahasa..."
    },
    "zh-CN": {
      "Beranda": "首页", "Chart": "图表", "News": "新闻", "Calendar": "日历",
      "Paket": "套餐", "CS": "客服", "Profil": "个人资料",
      "PENGATURAN & KEAMANAN": "设置与安全", "Akun & Keamanan": "账户与安全",
      "Passkey, sandi, 2FA & keamanan": "通行密钥、密码、2FA 与安全",
      "Bahasa Aplikasi": "应用语言", "Indonesia & 63 bahasa lain": "简体中文及其他 63 种语言",
      "Keluar dari Akun": "退出登录", "Pengembang": "开发者", "Edit Profil": "编辑资料",
      "2FA Aktif": "2FA 已启用", "2FA Nonaktif": "2FA 未启用", "Aktif": "已启用", "Nonaktif": "未启用",
      "Standby": "待命", "SIAGA": "待命", "SIAGA (Event)": "待命 (Event)", "SIAGA (Aktif)": "待命（已启用）",
      "ELITE PRO TERMINAL": "精英专业终端",
      "Pergerakan Market": "市场动向", "Sinyal Cepat": "快速信号", "Setup AI Chart": "AI 图表策略",
      "LIVE SIGNAL": "实时信号", "AI SENTIMENT": "AI 市场情绪",
      "Kalkulator Lot & Risiko": "手数与风险计算器", "Kalkulator Lot dan Risiko": "手数与风险计算器",
      "Lot Optimal": "最佳手数", "Saldo": "余额", "Risiko": "风险", "Stop Loss": "止损",
      "Nilai/poin": "每点价值", "Selesai 15m • Auto OFF": "15m 已结束 • 自动 OFF",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "15 分钟会话已结束，已自动 OFF。点击 ON 获取新信号。",
      "Chart & AI Scanner Terkunci": "图表与 AI 扫描器已锁定",
      "BELUM BERLANGGANAN • TERKUNCI": "未订阅 • 已锁定", "belum berlangganan": "尚未订阅",
      "PENJELASAN & RINGKASAN": "解析与摘要", "Ringkasan dan Penjelasan": "摘要与解析",
      "Ringkasan & Penjelasan": "摘要与解析", "Ringkasan AI": "AI 摘要",
      "Semua Ringkasan Nvidia": "全部 Nvidia 摘要", "Semua Pair": "全部品种", "Semua Rilis": "全部发布",
      "Catatan:": "备注：", "Baca sumber": "阅读原文",
      "Memuat chart real-time Pepperstone...": "正在加载 Pepperstone 实时图表...",
      "Stocks": "股票", "Stock": "股票", "Stock AS": "美股", "Intl Stock": "国际股票",
      "Natural Gas": "天然气", "Soft Commodities": "软商品", "Soft Comoditi": "软商品",
      "Commodities": "大宗商品", "Comoditi": "大宗商品", "Energy": "能源", "Energi": "能源",
      "Detail Kendala": "问题详情",
      "Contoh: Error saat setup kartu member / MFA": "示例：设置会员卡 / MFA 时出错",
      "Tulis detail kendala Anda di sini...": "请在此填写问题详情...",
      "Kirim Laporan & Bangun AI": "提交报告并唤醒 AI", "Kirim Laporan & Bangunkan AI": "提交报告并唤醒 AI",
      "/ bln": "/ 月", "/bln": "/月",
      "Timeframe 1M-D1 normal": "正常支持 1M-D1 时间周期",
      "Sinyal Buy saja, tanpa harga, SL & TP": "仅提供买入信号，不含价格、SL 和 TP",
      "News, Kalender, Kalkulator, AI Scanner & SNR/SND terkunci": "新闻、日历、计算器、AI 扫描器及 SNR/SND 已锁定",
      "SNR & SND otomatis di Chart": "图表自动标注 SNR 与 SND",
      "Indikator otomatis FVG, SNR, SND, OB, BOS CHoCH di chart": "图表自动识别 FVG、SNR、SND、OB、BOS、CHoCH 指标",
      "Cari bahasa...": "搜索语言...", "Tutup": "关闭",
      "Tidak ada bahasa yang cocok": "未找到匹配的语言", "Menerapkan bahasa...": "正在应用语言..."
    },
    "zh-TW": {
      "Beranda": "首頁", "Chart": "圖表", "News": "新聞", "Calendar": "日曆",
      "Paket": "方案", "CS": "客服", "Profil": "個人資料",
      "PENGATURAN & KEAMANAN": "設定與安全", "Akun & Keamanan": "帳戶與安全",
      "Passkey, sandi, 2FA & keamanan": "通行金鑰、密碼、2FA 與安全",
      "Bahasa Aplikasi": "應用程式語言", "Indonesia & 63 bahasa lain": "繁體中文及其他 63 種語言",
      "Keluar dari Akun": "登出", "Pengembang": "開發者", "Edit Profil": "編輯資料",
      "2FA Aktif": "2FA 已啟用", "2FA Nonaktif": "2FA 未啟用", "Aktif": "已啟用", "Nonaktif": "未啟用",
      "Standby": "待命", "SIAGA": "待命", "SIAGA (Event)": "待命 (Event)", "SIAGA (Aktif)": "待命（已啟用）",
      "ELITE PRO TERMINAL": "精英專業終端",
      "Pergerakan Market": "市場動向", "Sinyal Cepat": "快速訊號", "Setup AI Chart": "AI 圖表策略",
      "LIVE SIGNAL": "即時訊號", "AI SENTIMENT": "AI 市場情緒",
      "Kalkulator Lot & Risiko": "手數與風險計算器", "Kalkulator Lot dan Risiko": "手數與風險計算器",
      "Lot Optimal": "最佳手數", "Saldo": "餘額", "Risiko": "風險", "Stop Loss": "停損",
      "Selesai 15m • Auto OFF": "15m 已結束 • 自動 OFF",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "15 分鐘工作階段已結束，已自動 OFF。點擊 ON 取得新訊號。",
      "Chart & AI Scanner Terkunci": "圖表與 AI 掃描器已鎖定",
      "BELUM BERLANGGANAN • TERKUNCI": "尚未訂閱 • 已鎖定", "belum berlangganan": "尚未訂閱",
      "PENJELASAN & RINGKASAN": "說明與摘要", "Ringkasan dan Penjelasan": "摘要與說明",
      "Ringkasan & Penjelasan": "摘要與說明", "Ringkasan AI": "AI 摘要",
      "Semua Ringkasan Nvidia": "全部 Nvidia 摘要", "Semua Pair": "全部商品", "Semua Rilis": "全部發布",
      "Catatan:": "備註：", "Baca sumber": "閱讀原文",
      "Memuat chart real-time Pepperstone...": "正在載入 Pepperstone 即時圖表...",
      "Stocks": "股票", "Stock": "股票", "Stock AS": "美股", "Intl Stock": "國際股票",
      "Natural Gas": "天然氣", "Soft Commodities": "軟商品", "Soft Comoditi": "軟商品",
      "Commodities": "大宗商品", "Comoditi": "大宗商品", "Energy": "能源", "Energi": "能源",
      "Detail Kendala": "問題詳情",
      "Contoh: Error saat setup kartu member / MFA": "範例：設定會員卡 / MFA 時出錯",
      "Tulis detail kendala Anda di sini...": "請在此填寫問題詳情...",
      "Kirim Laporan & Bangun AI": "提交報告並喚醒 AI", "Kirim Laporan & Bangunkan AI": "提交報告並喚醒 AI",
      "/ bln": "/ 月", "/bln": "/月",
      "Timeframe 1M-D1 normal": "正常支援 1M-D1 時間週期",
      "Sinyal Buy saja, tanpa harga, SL & TP": "僅提供買入訊號，不含價格、SL 和 TP",
      "News, Kalender, Kalkulator, AI Scanner & SNR/SND terkunci": "新聞、日曆、計算器、AI 掃描器及 SNR/SND 已鎖定",
      "SNR & SND otomatis di Chart": "圖表自動標註 SNR 與 SND",
      "Indikator otomatis FVG, SNR, SND, OB, BOS CHoCH di chart": "圖表自動識別 FVG、SNR、SND、OB、BOS、CHoCH 指標",
      "Cari bahasa...": "搜尋語言...", "Tutup": "關閉",
      "Tidak ada bahasa yang cocok": "找不到符合的語言", "Menerapkan bahasa...": "正在套用語言..."
    },
    ja: {
      "Beranda": "ホーム", "Chart": "チャート", "News": "ニュース", "Calendar": "カレンダー",
      "Paket": "プラン", "CS": "サポート", "Profil": "プロフィール",
      "PENGATURAN & KEAMANAN": "設定とセキュリティ", "Akun & Keamanan": "アカウントとセキュリティ",
      "Passkey, sandi, 2FA & keamanan": "パスキー・パスワード・2FA・セキュリティ",
      "Bahasa Aplikasi": "アプリ言語", "Indonesia & 63 bahasa lain": "日本語・他63言語",
      "Keluar dari Akun": "ログアウト", "Pengembang": "開発者", "Edit Profil": "プロフィール編集",
      "2FA Aktif": "2FA 有効", "2FA Nonaktif": "2FA 無効", "Aktif": "有効", "Nonaktif": "無効",
      "Standby": "待機", "SIAGA": "待機中", "SIAGA (Event)": "待機中 (Event)",
      "ELITE PRO TERMINAL": "エリートプロターミナル",
      "Pergerakan Market": "マーケット動向", "Sinyal Cepat": "クイックシグナル", "Setup AI Chart": "AI チャート設定",
      "LIVE SIGNAL": "ライブシグナル", "AI SENTIMENT": "AI センチメント",
      "Kalkulator Lot & Risiko": "ロット・リスク計算", "Lot Optimal": "最適ロット",
      "Saldo": "残高", "Risiko": "リスク", "Stop Loss": "損切り",
      "Selesai 15m • Auto OFF": "15m 終了 • 自動 OFF",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "15分セッション終了・自動 OFF。ON で新規シグナルを取得します。",
      "Chart & AI Scanner Terkunci": "チャートと AI スキャナーはロック中",
      "BELUM BERLANGGANAN • TERKUNCI": "未購読 • ロック中", "belum berlangganan": "未購読",
      "PENJELASAN & RINGKASAN": "解説と要約", "Ringkasan dan Penjelasan": "要約と解説", "Ringkasan AI": "AI 要約",
      "Semua Ringkasan Nvidia": "Nvidia 要約すべて", "Semua Pair": "全銘柄", "Semua Rilis": "全リリース",
      "Catatan:": "注意：", "Baca sumber": "元記事を読む",
      "Stocks": "株式", "Stock": "株式", "Natural Gas": "天然ガス",
      "Detail Kendala": "問題の詳細",
      "Contoh: Error saat setup kartu member / MFA": "例：会員カード / MFA 設定時のエラー",
      "Tulis detail kendala Anda di sini...": "問題の詳細をここに入力してください...",
      "Kirim Laporan & Bangun AI": "報告を送信して AI を起動", "Kirim Laporan & Bangunkan AI": "報告を送信して AI を起動",
      "/ bln": "/ 月", "/bln": "/月",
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
      "Keluar dari Akun": "로그아웃", "Pengembang": "개발자", "Edit Profil": "프로필 편집",
      "2FA Aktif": "2FA 활성", "2FA Nonaktif": "2FA 비활성", "Aktif": "활성", "Nonaktif": "비활성",
      "Standby": "대기", "SIAGA": "대기 중", "SIAGA (Event)": "대기 중 (Event)",
      "ELITE PRO TERMINAL": "엘리트 프로 터미널",
      "Pergerakan Market": "시장 동향", "Sinyal Cepat": "빠른 시그널", "Setup AI Chart": "AI 차트 셋업",
      "LIVE SIGNAL": "실시간 시그널", "AI SENTIMENT": "AI 심리",
      "Kalkulator Lot & Risiko": "랏 및 리스크 계산기", "Lot Optimal": "최적 랏",
      "Saldo": "잔액", "Risiko": "리스크", "Stop Loss": "손절가",
      "Selesai 15m • Auto OFF": "15m 완료 • 자동 OFF",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "15분 세션 종료 — 자동 OFF. 새 시그널을 받으려면 ON을 누르세요.",
      "Chart & AI Scanner Terkunci": "차트 및 AI 스캐너 잠김",
      "BELUM BERLANGGANAN • TERKUNCI": "미구독 • 잠김", "belum berlangganan": "미구독",
      "PENJELASAN & RINGKASAN": "설명 및 요약", "Ringkasan dan Penjelasan": "요약 및 설명", "Ringkasan AI": "AI 요약",
      "Semua Ringkasan Nvidia": "모든 Nvidia 요약", "Semua Pair": "전체 종목", "Semua Rilis": "전체 발표",
      "Catatan:": "참고:", "Baca sumber": "원문 보기",
      "Stocks": "주식", "Stock": "주식", "Natural Gas": "천연가스",
      "Detail Kendala": "문제 상세",
      "Contoh: Error saat setup kartu member / MFA": "예: 멤버십 카드 / MFA 설정 오류",
      "Tulis detail kendala Anda di sini...": "문제 내용을 여기에 입력하세요...",
      "Kirim Laporan & Bangun AI": "신고 전송 및 AI 깨우기", "Kirim Laporan & Bangunkan AI": "신고 전송 및 AI 깨우기",
      "/ bln": "/ 월", "/bln": "/월",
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
      "Keluar dari Akun": "تسجيل الخروج", "Pengembang": "مطوّر", "Edit Profil": "تعديل الملف",
      "2FA Aktif": "\u20662FA\u2069 مفعّل", "2FA Nonaktif": "\u20662FA\u2069 متوقف", "Aktif": "مفعّل", "Nonaktif": "متوقف",
      "Standby": "في الانتظار", "SIAGA": "جاهز", "SIAGA (Event)": "جاهز \u2066(Event)\u2069",
      "ELITE PRO TERMINAL": "محطة إيليت برو",
      "Pergerakan Market": "حركة السوق", "Sinyal Cepat": "إشارات سريعة", "Setup AI Chart": "إعداد شارت \u2066AI\u2069",
      "LIVE SIGNAL": "إشارة مباشرة", "AI SENTIMENT": "مزاج السوق \u2066AI\u2069",
      "Kalkulator Lot & Risiko": "حاسبة اللوت والمخاطر", "Lot Optimal": "اللوت الأمثل",
      "Saldo": "الرصيد", "Risiko": "المخاطر", "Stop Loss": "وقف الخسارة",
      "Selesai 15m • Auto OFF": "انتهت \u206615m\u2069 • إيقاف تلقائي",
      "Sesi 15 menit selesai — otomatis OFF. Tekan ON untuk sinyal baru.": "انتهت جلسة 15 دقيقة — تم الإيقاف تلقائيًا. اضغط \u2066ON\u2069 لإشارات جديدة.",
      "Chart & AI Scanner Terkunci": "الشارت وماسح \u2066AI\u2069 مقفل",
      "BELUM BERLANGGANAN • TERKUNCI": "غير مشترك • مقفل", "belum berlangganan": "غير مشترك",
      "PENJELASAN & RINGKASAN": "الشرح والملخص", "Ringkasan dan Penjelasan": "الملخص والشرح", "Ringkasan AI": "ملخص \u2066AI\u2069",
      "Semua Ringkasan Nvidia": "كل ملخصات \u2066Nvidia\u2069", "Semua Pair": "كل الأزواج", "Semua Rilis": "كل الإصدارات",
      "Catatan:": "ملاحظة:", "Baca sumber": "اقرأ المصدر",
      "Stocks": "الأسهم", "Stock": "الأسهم", "Natural Gas": "الغاز الطبيعي",
      "Detail Kendala": "تفاصيل المشكلة",
      "Contoh: Error saat setup kartu member / MFA": "مثال: خطأ أثناء إعداد بطاقة العضوية / \u2066MFA\u2069",
      "Tulis detail kendala Anda di sini...": "اكتب تفاصيل المشكلة هنا...",
      "Kirim Laporan & Bangun AI": "إرسال البلاغ وإيقاظ \u2066AI\u2069", "Kirim Laporan & Bangunkan AI": "إرسال البلاغ وإيقاظ \u2066AI\u2069",
      "/ bln": "/ شهر", "/bln": "/شهر",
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
      "Pergerakan Market": "Movimiento del mercado", "Sinyal Cepat": "Señales rápidas",
      "Kalkulator Lot & Risiko": "Calculadora de lote y riesgo", "Lot Optimal": "Lote óptimo",
      "Chart & AI Scanner Terkunci": "Gráfico y escáner AI bloqueados",
      "PENJELASAN & RINGKASAN": "EXPLICACIÓN Y RESUMEN", "Ringkasan dan Penjelasan": "Resumen y explicación", "Ringkasan AI": "Resumen AI",
      "Catatan:": "Nota:", "Baca sumber": "Leer fuente", "Stocks": "Acciones", "Natural Gas": "Gas natural",
      "Detail Kendala": "Detalles del problema", "Tulis detail kendala Anda di sini...": "Escribe los detalles aquí...",
      "Kirim Laporan & Bangun AI": "Enviar informe y activar AI", "Kirim Laporan & Bangunkan AI": "Enviar informe y activar AI",
      "/ bln": "/ mes", "Cari bahasa...": "Buscar idioma...", "Tutup": "Cerrar",
      "Tidak ada bahasa yang cocok": "Sin idiomas coincidentes", "Menerapkan bahasa...": "Aplicando idioma..."
    },
    fr: {
      "Beranda": "Accueil", "Chart": "Graphique", "News": "Actualités", "Calendar": "Calendrier",
      "Paket": "Forfaits", "CS": "Support", "Profil": "Profil",
      "PENGATURAN & KEAMANAN": "PARAMÈTRES ET SÉCURITÉ", "Akun & Keamanan": "Compte et sécurité",
      "Bahasa Aplikasi": "Langue de l’app", "Indonesia & 63 bahasa lain": "Français et 63 autres langues",
      "Keluar dari Akun": "Se déconnecter", "Pengembang": "Développeur",
      "2FA Aktif": "2FA Actif", "2FA Nonaktif": "2FA Inactif", "Standby": "En attente", "SIAGA": "PRÊT", "SIAGA (Event)": "PRÊT (Event)",
      "Pergerakan Market": "Mouvements du marché", "Sinyal Cepat": "Signaux rapides",
      "Kalkulator Lot & Risiko": "Calculateur lot et risque", "Lot Optimal": "Lot optimal",
      "Chart & AI Scanner Terkunci": "Graphique et scanner AI verrouillés",
      "PENJELASAN & RINGKASAN": "EXPLICATION ET RÉSUMÉ", "Ringkasan dan Penjelasan": "Résumé et explication", "Ringkasan AI": "Résumé AI",
      "Catatan:": "Note :", "Baca sumber": "Lire la source", "Stocks": "Actions", "Natural Gas": "Gaz naturel",
      "Detail Kendala": "Détails du problème", "Tulis detail kendala Anda di sini...": "Décrivez le problème ici...",
      "Kirim Laporan & Bangun AI": "Envoyer et réveiller l’AI", "Kirim Laporan & Bangunkan AI": "Envoyer et réveiller l’AI",
      "/ bln": "/ mois", "Cari bahasa...": "Rechercher une langue...", "Tutup": "Fermer",
      "Tidak ada bahasa yang cocok": "Aucune langue correspondante", "Menerapkan bahasa...": "Application de la langue..."
    },
    de: {
      "Beranda": "Start", "Chart": "Chart", "News": "News", "Calendar": "Kalender",
      "Paket": "Pläne", "CS": "Support", "Profil": "Profil",
      "PENGATURAN & KEAMANAN": "EINSTELLUNGEN & SICHERHEIT", "Akun & Keamanan": "Konto & Sicherheit",
      "Bahasa Aplikasi": "App-Sprache", "Indonesia & 63 bahasa lain": "Deutsch & 63 weitere Sprachen",
      "Keluar dari Akun": "Abmelden", "Pengembang": "Entwickler",
      "2FA Aktif": "2FA Aktiv", "2FA Nonaktif": "2FA Aus", "Standby": "Bereitschaft", "SIAGA": "BEREIT", "SIAGA (Event)": "BEREIT (Event)",
      "Pergerakan Market": "Marktbewegungen", "Sinyal Cepat": "Schnellsignale",
      "Kalkulator Lot & Risiko": "Lot- & Risikorechner", "Lot Optimal": "Optimales Lot",
      "Chart & AI Scanner Terkunci": "Chart & AI-Scanner gesperrt",
      "PENJELASAN & RINGKASAN": "ERKLÄRUNG & ZUSAMMENFASSUNG", "Ringkasan dan Penjelasan": "Zusammenfassung & Erklärung", "Ringkasan AI": "AI-Zusammenfassung",
      "Catatan:": "Hinweis:", "Baca sumber": "Quelle lesen", "Stocks": "Aktien", "Natural Gas": "Erdgas",
      "Detail Kendala": "Problemdetails", "Tulis detail kendala Anda di sini...": "Details hier eingeben...",
      "Kirim Laporan & Bangun AI": "Meldung senden & AI wecken", "Kirim Laporan & Bangunkan AI": "Meldung senden & AI wecken",
      "/ bln": "/ Mon.", "Cari bahasa...": "Sprache suchen...", "Tutup": "Schließen",
      "Tidak ada bahasa yang cocok": "Keine passende Sprache", "Menerapkan bahasa...": "Sprache wird angewendet..."
    },
    ru: {
      "Beranda": "Главная", "Chart": "График", "News": "Новости", "Calendar": "Календарь",
      "Paket": "Тарифы", "CS": "Поддержка", "Profil": "Профиль",
      "PENGATURAN & KEAMANAN": "НАСТРОЙКИ И БЕЗОПАСНОСТЬ", "Akun & Keamanan": "Аккаунт и безопасность",
      "Bahasa Aplikasi": "Язык приложения", "Indonesia & 63 bahasa lain": "Русский и ещё 63 языка",
      "Keluar dari Akun": "Выйти", "Pengembang": "Разработчик",
      "2FA Aktif": "2FA Вкл", "2FA Nonaktif": "2FA Выкл", "Standby": "Ожидание", "SIAGA": "ГОТОВ", "SIAGA (Event)": "ГОТОВ (Event)",
      "Pergerakan Market": "Движение рынка", "Sinyal Cepat": "Быстрые сигналы",
      "Kalkulator Lot & Risiko": "Калькулятор лота и риска", "Lot Optimal": "Оптимальный лот",
      "Chart & AI Scanner Terkunci": "График и AI-сканер заблокированы",
      "PENJELASAN & RINGKASAN": "ПОЯСНЕНИЕ И СВОДКА", "Ringkasan dan Penjelasan": "Сводка и пояснение", "Ringkasan AI": "Сводка AI",
      "Catatan:": "Примечание:", "Baca sumber": "Источник", "Stocks": "Акции", "Natural Gas": "Природный газ",
      "Detail Kendala": "Детали проблемы", "Tulis detail kendala Anda di sini...": "Опишите проблему здесь...",
      "Kirim Laporan & Bangun AI": "Отправить и разбудить AI", "Kirim Laporan & Bangunkan AI": "Отправить и разбудить AI",
      "/ bln": "/ мес", "Cari bahasa...": "Поиск языка...", "Tutup": "Закрыть",
      "Tidak ada bahasa yang cocok": "Язык не найден", "Menerapkan bahasa...": "Применение языка..."
    },
    tr: {
      "Beranda": "Ana Sayfa", "Chart": "Grafik", "News": "Haberler", "Calendar": "Takvim",
      "Paket": "Paketler", "CS": "Destek", "Profil": "Profil",
      "PENGATURAN & KEAMANAN": "AYARLAR VE GÜVENLİK", "Akun & Keamanan": "Hesap ve Güvenlik",
      "Bahasa Aplikasi": "Uygulama Dili", "Indonesia & 63 bahasa lain": "Türkçe ve 63 diğer dil",
      "Keluar dari Akun": "Çıkış Yap", "Pengembang": "Geliştirici",
      "2FA Aktif": "2FA Aktif", "2FA Nonaktif": "2FA Kapalı", "Standby": "Beklemede", "SIAGA": "HAZIR", "SIAGA (Event)": "HAZIR (Event)",
      "Pergerakan Market": "Piyasa Hareketleri", "Sinyal Cepat": "Hızlı Sinyaller",
      "Kalkulator Lot & Risiko": "Lot ve Risk Hesaplayıcı", "Lot Optimal": "Optimal Lot",
      "Baca sumber": "Kaynağı oku", "Stocks": "Hisse Senetleri", "Natural Gas": "Doğal Gaz",
      "Detail Kendala": "Sorun Detayları",
      "Kirim Laporan & Bangun AI": "Rapor Gönder ve AI'yı Uyandır", "Kirim Laporan & Bangunkan AI": "Rapor Gönder ve AI'yı Uyandır",
      "/ bln": "/ ay", "Cari bahasa...": "Dil ara...", "Tutup": "Kapat",
      "Tidak ada bahasa yang cocok": "Eşleşen dil yok", "Menerapkan bahasa...": "Dil uygulanıyor..."
    },
    vi: {
      "Beranda": "Trang chủ", "Chart": "Biểu đồ", "News": "Tin tức", "Calendar": "Lịch",
      "Paket": "Gói", "CS": "Hỗ trợ", "Profil": "Hồ sơ",
      "PENGATURAN & KEAMANAN": "CÀI ĐẶT & BẢO MẬT", "Akun & Keamanan": "Tài khoản & Bảo mật",
      "Bahasa Aplikasi": "Ngôn ngữ ứng dụng", "Indonesia & 63 bahasa lain": "Tiếng Việt & 63 ngôn ngữ khác",
      "Keluar dari Akun": "Đăng xuất", "Pengembang": "Nhà phát triển",
      "2FA Aktif": "2FA Bật", "2FA Nonaktif": "2FA Tắt", "Standby": "Chờ", "SIAGA": "SẴN SÀNG", "SIAGA (Event)": "SẴN SÀNG (Event)",
      "Pergerakan Market": "Biến động thị trường", "Sinyal Cepat": "Tín hiệu nhanh",
      "Kalkulator Lot & Risiko": "Tính lot & rủi ro", "Lot Optimal": "Lot tối ưu",
      "Baca sumber": "Đọc nguồn", "Stocks": "Cổ phiếu", "Natural Gas": "Khí tự nhiên",
      "Detail Kendala": "Chi tiết sự cố",
      "Kirim Laporan & Bangun AI": "Gửi báo cáo & đánh thức AI", "Kirim Laporan & Bangunkan AI": "Gửi báo cáo & đánh thức AI",
      "/ bln": "/ tháng", "Cari bahasa...": "Tìm ngôn ngữ...", "Tutup": "Đóng",
      "Tidak ada bahasa yang cocok": "Không tìm thấy ngôn ngữ", "Menerapkan bahasa...": "Đang áp dụng ngôn ngữ..."
    },
    th: {
      "Beranda": "หน้าหลัก", "Chart": "กราฟ", "News": "ข่าว", "Calendar": "ปฏิทิน",
      "Paket": "แพ็กเกจ", "CS": "ฝ่ายสนับสนุน", "Profil": "โปรไฟล์",
      "PENGATURAN & KEAMANAN": "การตั้งค่าและความปลอดภัย", "Akun & Keamanan": "บัญชีและความปลอดภัย",
      "Bahasa Aplikasi": "ภาษาแอป", "Indonesia & 63 bahasa lain": "ไทยและอีก 63 ภาษา",
      "Keluar dari Akun": "ออกจากระบบ", "Pengembang": "นักพัฒนา",
      "2FA Aktif": "2FA เปิด", "2FA Nonaktif": "2FA ปิด", "Standby": "สแตนด์บาย", "SIAGA": "พร้อม", "SIAGA (Event)": "พร้อม (Event)",
      "Pergerakan Market": "ความเคลื่อนไหวตลาด", "Sinyal Cepat": "สัญญาณด่วน",
      "Kalkulator Lot & Risiko": "คำนวณล็อตและความเสี่ยง", "Lot Optimal": "ล็อตที่เหมาะสม",
      "Baca sumber": "อ่านต้นฉบับ", "Stocks": "หุ้น", "Natural Gas": "ก๊าซธรรมชาติ",
      "Detail Kendala": "รายละเอียดปัญหา",
      "Kirim Laporan & Bangun AI": "ส่งรายงานและปลุก AI", "Kirim Laporan & Bangunkan AI": "ส่งรายงานและปลุก AI",
      "/ bln": "/ เดือน", "Cari bahasa...": "ค้นหาภาษา...", "Tutup": "ปิด",
      "Tidak ada bahasa yang cocok": "ไม่พบภาษาที่ตรงกัน", "Menerapkan bahasa...": "กำลังใช้ภาษา..."
    },
    hi: {
      "Beranda": "होम", "Chart": "चार्ट", "News": "समाचार", "Calendar": "कैलेंडर",
      "Paket": "प्लान", "CS": "सपोर्ट", "Profil": "प्रोफ़ाइल",
      "PENGATURAN & KEAMANAN": "सेटिंग्स और सुरक्षा", "Akun & Keamanan": "खाता और सुरक्षा",
      "Bahasa Aplikasi": "ऐप भाषा", "Indonesia & 63 bahasa lain": "हिन्दी व 63 अन्य भाषाएँ",
      "Keluar dari Akun": "लॉग आउट", "Pengembang": "डेवलपर",
      "2FA Aktif": "2FA सक्रिय", "2FA Nonaktif": "2FA बंद", "Standby": "स्टैंडबाय", "SIAGA": "तैयार", "SIAGA (Event)": "तैयार (Event)",
      "Pergerakan Market": "बाज़ार की चाल", "Sinyal Cepat": "त्वरित सिग्नल",
      "Kalkulator Lot & Risiko": "लॉट और जोखिम कैलकुलेटर", "Lot Optimal": "सर्वोत्तम लॉट",
      "Baca sumber": "स्रोत पढ़ें", "Stocks": "शेयर", "Natural Gas": "प्राकृतिक गैस",
      "Detail Kendala": "समस्या का विवरण",
      "Kirim Laporan & Bangun AI": "रिपोर्ट भेजें और AI जगाएँ", "Kirim Laporan & Bangunkan AI": "रिपोर्ट भेजें और AI जगाएँ",
      "/ bln": "/ माह", "Cari bahasa...": "भाषा खोजें...", "Tutup": "बंद करें",
      "Tidak ada bahasa yang cocok": "कोई मेल खाती भाषा नहीं", "Menerapkan bahasa...": "भाषा लागू हो रही है..."
    },
    "pt-BR": {
      "Beranda": "Início", "Chart": "Gráfico", "News": "Notícias", "Calendar": "Calendário",
      "Paket": "Planos", "CS": "Suporte", "Profil": "Perfil",
      "PENGATURAN & KEAMANAN": "CONFIGURAÇÕES E SEGURANÇA", "Akun & Keamanan": "Conta e Segurança",
      "Bahasa Aplikasi": "Idioma do App", "Indonesia & 63 bahasa lain": "Português e outros 63 idiomas",
      "Keluar dari Akun": "Sair", "Pengembang": "Desenvolvedor",
      "2FA Aktif": "2FA Ativo", "2FA Nonaktif": "2FA Inativo", "Standby": "Em espera", "SIAGA": "PRONTO", "SIAGA (Event)": "PRONTO (Event)",
      "Pergerakan Market": "Movimento do Mercado", "Sinyal Cepat": "Sinais Rápidos",
      "Kalkulator Lot & Risiko": "Calculadora de Lote e Risco", "Lot Optimal": "Lote Ideal",
      "Baca sumber": "Ler fonte", "Stocks": "Ações", "Natural Gas": "Gás natural",
      "Detail Kendala": "Detalhes do problema",
      "Kirim Laporan & Bangun AI": "Enviar relatório e acordar AI", "Kirim Laporan & Bangunkan AI": "Enviar relatório e acordar AI",
      "/ bln": "/ mês", "Cari bahasa...": "Buscar idioma...", "Tutup": "Fechar",
      "Tidak ada bahasa yang cocok": "Nenhum idioma encontrado", "Menerapkan bahasa...": "Aplicando idioma..."
    }
  };
  DICT["zh-HK"] = DICT["zh-TW"];
  DICT["pt-PT"] = DICT["pt-BR"];

  const DICT_CI = Object.create(null);
  Object.keys(DICT).forEach(function (lc) {
    const src = DICT[lc];
    const ci = Object.create(null);
    Object.keys(src).forEach(function (k) {
      ci[k.toLowerCase().replace(/\s+/g, " ").trim()] = src[k];
    });
    DICT_CI[lc] = ci;
  });

  const CAT_MAP = {
    "zh-CN": { crypto: "加密货币", forex: "外汇", stock: "股票", "stock as": "美股", comoditi: "大宗商品", commodities: "大宗商品", energi: "能源", energy: "能源", soft: "软商品", "soft comoditi": "软商品", "intl stock": "国际股票" },
    "zh-TW": { crypto: "加密貨幣", forex: "外匯", stock: "股票", "stock as": "美股", comoditi: "大宗商品", commodities: "大宗商品", energi: "能源", energy: "能源", soft: "軟商品", "soft comoditi": "軟商品", "intl stock": "國際股票" },
    en: { crypto: "Crypto", forex: "Forex", stock: "Stocks", "stock as": "US Stocks", comoditi: "Commodities", commodities: "Commodities", energi: "Energy", energy: "Energy", soft: "Soft Commodities", "soft comoditi": "Soft Commodities", "intl stock": "Intl Stocks" },
    ja: { crypto: "暗号資産", forex: "FX", stock: "株式", "stock as": "米国株", comoditi: "コモディティ", energi: "エネルギー", soft: "ソフト商品", "soft comoditi": "ソフト商品", "intl stock": "国際株式" },
    ko: { crypto: "암호화폐", forex: "외환", stock: "주식", "stock as": "미국주식", comoditi: "원자재", energi: "에너지", soft: "소프트 원자재", "soft comoditi": "소프트 원자재", "intl stock": "해외주식" },
    ar: { crypto: "العملات الرقمية", forex: "فوركس", stock: "الأسهم", "stock as": "الأسهم الأمريكية", comoditi: "السلع", energi: "الطاقة", soft: "السلع اللينة", "soft comoditi": "السلع اللينة", "intl stock": "الأسهم الدولية" },
    ms: { crypto: "Kripto", forex: "Forex", stock: "Saham", "stock as": "Saham AS", comoditi: "Komoditi", energi: "Tenaga", soft: "Komoditi Lembut", "soft comoditi": "Komoditi Lembut", "intl stock": "Saham Antarabangsa" }
  };
  CAT_MAP["zh-HK"] = CAT_MAP["zh-TW"];

  const ID_MONTHS = {
    jan: 1, januari: 1, feb: 2, februari: 2, mar: 3, maret: 3,
    apr: 4, april: 4, mei: 5, jun: 6, juni: 6, jul: 7, juli: 7,
    agu: 8, agt: 8, agustus: 8, sep: 9, september: 9,
    okt: 10, oktober: 10, nov: 11, november: 11, des: 12, desember: 12
  };
  const ID_MONTH_FULL = [
    "", "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];
  const EN_MON = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const AR_MON = ["", "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

  function formatJoinedDate(rawDate, code) {
    const m = String(rawDate || "").trim().match(/^(?:(\d{1,2})\s+)?([A-Za-z]+)\s+(\d{4})$/);
    if (!m) return rawDate;
    const mn = ID_MONTHS[m[2].toLowerCase()];
    if (!mn) return rawDate;
    const day = m[1] ? Number(m[1]) : 0;
    const yr = Number(m[3]);
    if (typeof Intl === "object" && Intl.DateTimeFormat) {
      const dt = new Date(Date.UTC(yr, mn - 1, day || 15));
      const opts = day
        ? { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }
        : { month: "short", year: "numeric", timeZone: "UTC" };
      const tag = code.indexOf("-u-") === -1 ? (code + "-u-nu-latn") : code;
      try {
        return new Intl.DateTimeFormat(tag, opts).format(dt);
      } catch (_) {
        try { return new Intl.DateTimeFormat(code, opts).format(dt); } catch (__) {}
      }
    }
    if (code === "zh-CN" || code === "zh-TW" || code === "zh-HK" || code === "ja") {
      return yr + "年" + mn + "月" + (day ? day + "日" : "");
    }
    if (code === "ko") {
      return yr + "년 " + mn + "월" + (day ? " " + day + "일" : "");
    }
    if (code === "ar") {
      return (day ? day + " " : "") + AR_MON[mn] + " " + yr;
    }
    return (day ? day + " " : "") + EN_MON[mn] + " " + yr;
  }

  function mapCat(rawCat, code) {
    const k = String(rawCat || "").toLowerCase().replace(/\s+/g, " ").trim();
    const tbl = CAT_MAP[code];
    if (tbl && tbl[k]) return tbl[k];
    return null;
  }

  const TPL_FN = {
    "zh-CN": [
      [/^PEPPERSTONE\s*•\s*(.+)$/i, function (_, c) { const t = mapCat(c, "zh-CN"); return t ? "PEPPERSTONE • " + t : null; }],
      [/^Wadah Chart\s+(.+?)\s*\(Pepperstone Feed\)\s*-\s*Siap Dibangun$/i, function (_, c) { const t = mapCat(c, "zh-CN"); return t ? t + "图表区 (Pepperstone Feed) • 已就绪" : null; }],
      [/^Bergabung:\s*(.+?)(\s*•.*)?$/i, function (_, d, tail) { return "加入时间：" + formatJoinedDate(d, "zh-CN") + (tail || ""); }],
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "正在加载图表 $1 ($2)..."],
      [/^Menghubungkan\s+(.+)$/i, "正在连接 $1"],
      [/^(\d+)\s+Aktif$/i, "$1 个活跃"],
      [/^Aktif:\s*(.+)$/i, "已启用：$1"],
      [/^Standby\s*•\s*(\d+)\s*(?:pair|pasangan)$/i, "待命 • $1 个品种"],
      [/^(\d+)\s+Slide\s+Siap$/i, "已就绪 $1 条"],
      [/^(\d+)\.\s*Stocks?$/i, "$1. 股票"],
      [/^Stocks?\s*\((\d+)\s*(?:pair|pasangan)\)$/i, "股票 ($1 个品种)"],
      [/^Ringkasan AI\s+(.+)$/i, "$1 AI 摘要"],
      [/^Est\.?\s*(?:Profit|Laba)\s*:\s*(.+)$/i, "预计盈利：$1"],
      [/^\[\s*Slot Deteksi Pola AI\s*•\s*(.+?)\s*\]$/i, "[ AI 形态识别槽 • $1 ]"],
      [/^Slot Deteksi Pola AI\s*•\s*(.+)$/i, "AI 形态识别槽 • $1"],
      [/^Kalender Ekonomi\s*•\s*(.+)$/i, "经济日历 • $1"],
      [/^Pepperstone\s+Live$/i, "Pepperstone LIVE"]
    ],
    "zh-TW": [
      [/^PEPPERSTONE\s*•\s*(.+)$/i, function (_, c) { const t = mapCat(c, "zh-TW"); return t ? "PEPPERSTONE • " + t : null; }],
      [/^Wadah Chart\s+(.+?)\s*\(Pepperstone Feed\)\s*-\s*Siap Dibangun$/i, function (_, c) { const t = mapCat(c, "zh-TW"); return t ? t + "圖表區 (Pepperstone Feed) • 已就緒" : null; }],
      [/^Bergabung:\s*(.+?)(\s*•.*)?$/i, function (_, d, tail) { return "加入時間：" + formatJoinedDate(d, "zh-TW") + (tail || ""); }],
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "正在載入圖表 $1 ($2)..."],
      [/^Menghubungkan\s+(.+)$/i, "正在連線 $1"],
      [/^(\d+)\s+Aktif$/i, "$1 個啟用"],
      [/^Aktif:\s*(.+)$/i, "已啟用：$1"],
      [/^Standby\s*•\s*(\d+)\s*(?:pair|pasangan)$/i, "待命 • $1 個商品"],
      [/^(\d+)\s+Slide\s+Siap$/i, "已就緒 $1 條"],
      [/^(\d+)\.\s*Stocks?$/i, "$1. 股票"],
      [/^Stocks?\s*\((\d+)\s*(?:pair|pasangan)\)$/i, "股票 ($1 個商品)"],
      [/^Ringkasan AI\s+(.+)$/i, "$1 AI 摘要"],
      [/^Est\.?\s*(?:Profit|Laba)\s*:\s*(.+)$/i, "預計盈利：$1"],
      [/^\[\s*Slot Deteksi Pola AI\s*•\s*(.+?)\s*\]$/i, "[ AI 型態識別槽 • $1 ]"],
      [/^Pepperstone\s+Live$/i, "Pepperstone LIVE"]
    ],
    en: [
      [/^PEPPERSTONE\s*•\s*(.+)$/i, function (_, c) { const t = mapCat(c, "en"); return t ? "PEPPERSTONE • " + t.toUpperCase() : null; }],
      [/^Wadah Chart\s+(.+?)\s*\(Pepperstone Feed\)\s*-\s*Siap Dibangun$/i, function (_, c) { const t = mapCat(c, "en"); return t ? t + " Chart Panel (Pepperstone Feed) • Ready" : null; }],
      [/^Bergabung:\s*(.+?)(\s*•.*)?$/i, function (_, d, tail) { return "Joined: " + formatJoinedDate(d, "en") + (tail || ""); }],
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "Loading $1 ($2) chart..."],
      [/^Menghubungkan\s+(.+)$/i, "Connecting $1"],
      [/^(\d+)\s+Aktif$/i, "$1 Active"],
      [/^Aktif:\s*(.+)$/i, "Active: $1"],
      [/^Standby\s*•\s*(\d+)\s*(?:pair|pasangan)$/i, "Standby • $1 pairs"],
      [/^(\d+)\s+Slide\s+Siap$/i, "$1 Stories Ready"],
      [/^Ringkasan AI\s+(.+)$/i, "$1 AI Summary"],
      [/^Est\.?\s*(?:Profit|Laba)\s*:\s*(.+)$/i, "Est. Profit: $1"],
      [/^\[\s*Slot Deteksi Pola AI\s*•\s*(.+?)\s*\]$/i, "[ AI Pattern Detection Slot • $1 ]"],
      [/^Pepperstone\s+Live$/i, "Pepperstone LIVE"]
    ],
    ar: [
      [/^PEPPERSTONE\s*•\s*(.+)$/i, function (_, c) { const t = mapCat(c, "ar"); return t ? "\u2066PEPPERSTONE\u2069 • " + t : null; }],
      [/^Bergabung:\s*(.+?)(\s*•.*)?$/i, function (_, d, tail) {
        const safeTail = tail ? tail.replace(/(ID:\s*\S+)/i, "\u2066$1\u2069") : "";
        return "تاريخ الانضمام: " + formatJoinedDate(d, "ar") + safeTail;
      }],
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "جارٍ تحميل شارت \u2066$1 ($2)\u2069..."],
      [/^Menghubungkan\s+(.+)$/i, "جارٍ الاتصال بـ \u2066$1\u2069"],
      [/^(\d+)\s+Aktif$/i, "$1 نشط"],
      [/^Aktif:\s*(.+)$/i, "مفعّل: \u2066$1\u2069"],
      [/^(\d+)\s+Slide\s+Siap$/i, "$1 خبر جاهز"],
      [/^Ringkasan AI\s+(.+)$/i, "ملخص \u2066AI\u2069 لـ \u2066$1\u2069"],
      [/^Est\.?\s*(?:Profit|Laba)\s*:\s*(.+)$/i, "الربح المتوقع: \u2066$1\u2069"],
      [/^Pepperstone\s+Live$/i, "\u2066Pepperstone LIVE\u2069"]
    ],
    ja: [
      [/^PEPPERSTONE\s*•\s*(.+)$/i, function (_, c) { const t = mapCat(c, "ja"); return t ? "PEPPERSTONE • " + t : null; }],
      [/^Bergabung:\s*(.+?)(\s*•.*)?$/i, function (_, d, tail) { return "登録日: " + formatJoinedDate(d, "ja") + (tail || ""); }],
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "$1 ($2) チャートを読み込み中..."],
      [/^Menghubungkan\s+(.+)$/i, "$1 に接続中"],
      [/^(\d+)\s+Aktif$/i, "$1 件アクティブ"],
      [/^(\d+)\s+Slide\s+Siap$/i, "$1 件準備完了"],
      [/^Ringkasan AI\s+(.+)$/i, "$1 AI 要約"],
      [/^Est\.?\s*(?:Profit|Laba)\s*:\s*(.+)$/i, "予想利益: $1"],
      [/^Pepperstone\s+Live$/i, "Pepperstone LIVE"]
    ],
    ko: [
      [/^PEPPERSTONE\s*•\s*(.+)$/i, function (_, c) { const t = mapCat(c, "ko"); return t ? "PEPPERSTONE • " + t : null; }],
      [/^Bergabung:\s*(.+?)(\s*•.*)?$/i, function (_, d, tail) { return "가입일: " + formatJoinedDate(d, "ko") + (tail || ""); }],
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "$1 ($2) 차트 불러오는 중..."],
      [/^Menghubungkan\s+(.+)$/i, "$1 연결 중"],
      [/^(\d+)\s+Aktif$/i, "$1개 활성"],
      [/^(\d+)\s+Slide\s+Siap$/i, "$1건 준비됨"],
      [/^Ringkasan AI\s+(.+)$/i, "$1 AI 요약"],
      [/^Est\.?\s*(?:Profit|Laba)\s*:\s*(.+)$/i, "예상 수익: $1"],
      [/^Pepperstone\s+Live$/i, "Pepperstone LIVE"]
    ],
    ms: [
      [/^Bergabung:\s*(.+?)(\s*•.*)?$/i, function (_, d, tail) { return "Menyertai: " + formatJoinedDate(d, "ms") + (tail || ""); }]
    ],
    es: [
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "Cargando gráfico $1 ($2)..."],
      [/^Bergabung:\s*(.+?)(\s*•.*)?$/i, function (_, d, tail) { return "Se unió: " + formatJoinedDate(d, "es") + (tail || ""); }],
      [/^(\d+)\s+Aktif$/i, "$1 Activo"]
    ],
    fr: [
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "Chargement du graphique $1 ($2)..."],
      [/^Bergabung:\s*(.+?)(\s*•.*)?$/i, function (_, d, tail) { return "Inscrit : " + formatJoinedDate(d, "fr") + (tail || ""); }],
      [/^(\d+)\s+Aktif$/i, "$1 Actif"]
    ],
    de: [
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "Chart $1 ($2) wird geladen..."],
      [/^Bergabung:\s*(.+?)(\s*•.*)?$/i, function (_, d, tail) { return "Beigetreten: " + formatJoinedDate(d, "de") + (tail || ""); }],
      [/^(\d+)\s+Aktif$/i, "$1 Aktiv"]
    ],
    ru: [
      [/^Memuat chart\s+(.+?)\s*\(([^)]+)\)\.{0,3}$/i, "Загрузка графика $1 ($2)..."],
      [/^Bergabung:\s*(.+?)(\s*•.*)?$/i, function (_, d, tail) { return "В сервисе с: " + formatJoinedDate(d, "ru") + (tail || ""); }],
      [/^(\d+)\s+Aktif$/i, "$1 Активно"]
    ],
    tr: [
      [/^Bergabung:\s*(.+?)(\s*•.*)?$/i, function (_, d, tail) { return "Katıldı: " + formatJoinedDate(d, "tr") + (tail || ""); }]
    ],
    vi: [
      [/^Bergabung:\s*(.+?)(\s*•.*)?$/i, function (_, d, tail) { return "Tham gia: " + formatJoinedDate(d, "vi") + (tail || ""); }]
    ],
    th: [
      [/^Bergabung:\s*(.+?)(\s*•.*)?$/i, function (_, d, tail) { return "เข้าร่วม: " + formatJoinedDate(d, "th") + (tail || ""); }]
    ],
    hi: [
      [/^Bergabung:\s*(.+?)(\s*•.*)?$/i, function (_, d, tail) { return "शामिल: " + formatJoinedDate(d, "hi") + (tail || ""); }]
    ],
    "pt-BR": [
      [/^Bergabung:\s*(.+?)(\s*•.*)?$/i, function (_, d, tail) { return "Entrou: " + formatJoinedDate(d, "pt-BR") + (tail || ""); }]
    ]
  };
  TPL_FN["zh-HK"] = TPL_FN["zh-TW"];
  TPL_FN["pt-PT"] = TPL_FN["pt-BR"];

  const SKIP_TEXT_TAGS = {
    SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, INPUT: 1,
    SELECT: 1, OPTION: 1, CODE: 1, PRE: 1, SVG: 1, CANVAS: 1
  };
  const SKIP_ATTR_TAGS = {
    SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, SELECT: 1, OPTION: 1,
    CODE: 1, PRE: 1, SVG: 1, CANVAS: 1
  };

  const PROTECT_SEL = [
    "canvas", "svg", ".gfxc-x8-name", ".gfxc-ms-sym", ".gfxc-ms-price",
    ".gfxc-ms-chg", ".gfxc-ms-num", ".gfxc-hd-lot-val",
    "#gfxc-lang-active-pill", ".gfxc-lang-hub-sub", ".gfxc-lang-modal", "#gfxc-lang-status",
    "[data-gfxc-notranslate]", "[data-gfxc-lang-skip]", ".notranslate"
  ].join(",");

  const MUTATION_SKIP_SEL = PROTECT_SEL + ", .gfxc-ms-grid";

  const TICKERS = (
    "SPY,QQQ,DIA,IWM,VTI,TLT,GLD,SLV,SOL,ETH,BTC,BNB,XRP,ADA,DOT,AVAX,LINK,UNI,ARB,OP,SUI,APT,NEAR,PEPE,SHIB,WIF,BONK,INJ,TON,TRX,LTC,BCH,DOGE,MATIC,POL,ATOM,XLM,ICP,FIL,AAVE,MKR,RUNE,FTM,EGLD,HBAR,ALGO,VET,THETA,EOS,XTZ,AXS,SAND,MANA,GALA,CRV,SNX,LDO,SEI,JUP,TIA,PYTH,FET,RNDR,TAO,WLD,STRK,BLUR,DYDX,GMX,PENDLE,ONDO,ENA," +
    "AAPL,MSFT,GOOG,GOOGL,AMZN,META,NVDA,TSLA,NFLX,AMD,INTC,IBM,ORCL,QCOM,CRM,BABA,UBER,COIN,PLTR,ASML," +
    "BRENT,WTI,COCOA,COFFEE,SUGAR,COTTON,CORN,WHEAT,NGAS,USDX,DXY,SPX,NDX,DJI,VIX," +
    "OB,FVG,BOS,CHoCH,RBS,SBR,DBR,RBD,DBD,SMC,SNR,SND,NFP,CPI,PPI,FOMC,ECB,ETF,ETFs,CFD,RSI,MACD,ATR,WIB,UTC,VIP,MT5,MQL5,TOTP,WASM,QRIS,DANA,BEP20,TRC20,ERC20,LIVE,BUY,SELL,HOLD,ON,OFF,SL,TP,RR,CS,LOT,MFA," +
    "USD,EUR,GBP,JPY,AUD,NZD,CAD,CHF,IDR,SGD,MXN,ZAR,TRY,CNH,CNY,HKD,NOK,SEK,PLN,CZK,HUF,THB,MYR,KRW,TWD,INR,BRL,RUB,XAU,XAG," +
    "USDT,USDC,BUSD,M1,M5,M15,M30,H1,H4,D1,W1,MN,2FA"
  ).split(",");
  const TICKER_SET = new Set(TICKERS);
  const TICKERS_RE = TICKERS.slice().sort(function (a, b) { return b.length - a.length; }).join("|");

  const FX_CONCAT_RE = "(?:XAU|XAG|EUR|GBP|AUD|NZD|USD|CAD|CHF|JPY|BTC|ETH|SOL|BNB|XRP|DOGE|LINK|ADA|DOT|AVAX|LTC|BCH|TON|TRX|SUI|PEPE|MATIC|POL|UNI|ARB|OP|NEAR|APT|ATOM|XLM|ICP|FIL|AAVE|MKR|RUNE|FTM|EGLD|HBAR|ALGO|VET|THETA|EOS|XTZ|INJ|WIF|BONK|SHIB)(?:USD|USDT|USDC|BUSD|EUR|GBP|JPY|CHF|CAD|AUD|NZD|IDR|SGD|CNH|CNY|HKD|BTC|ETH)|USOIL|UKOIL";
  const FX_CONCAT_FULL_RE = new RegExp("^(?:" + FX_CONCAT_RE + ")$");

  const TECH_LOWER_SET = new Set([
    "rust", "python", "javascript", "tradingview", "pepperstone",
    "supabase", "firebase", "ctrader", "luxalgo", "passkey", "nvidia", "mfa"
  ]);

  const USER_STOP_RE = /^(?:user|admin|guest|pengguna|trader|developer|pengembang|akun|member|owner|staff|support|sistem|system|bot|pro|vip|max|min|one|two|dev|app|web|buy|sell|new|old|hot|top|all|pay|api|log|key|gas|oil|fee|win|now|day|end|set|tab|faq|ini|itu|dan|apa|ada|mau|cek|jam|tim|via|per|non|sub|demo|test|free|live|auto|gold|nama|name)$/i;

  // PASS B (dijalankan PERTAMA): URL umum, email, domain ZainStore, @handle bersih, brand/Nemotron, USD, % (anti rentang 3-5%)
  // Catatan: \d+m dan HH:MM sengaja di PASS_A agar tidak memotong 1M-D1, 15m-1h, Rp 10M, Rp 1.5M, dan 1:10.5
  const TOKEN_PASS_B = new RegExp([
    "https?:\\/\\/[^\\s<>\"')]*[^\\s<>\"').,;:]",
    "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}",
    "(?:www\\.)?(?:officialzainstore|zainstore)\\.my\\.id\\b",
    "@[A-Za-z0-9_.-]*[A-Za-z0-9_]",
    "\\b(?:NVIDIA\\s+)?Nemotron(?:\\s*[\\d.]+)?(?:\\s+(?:Super|Ultra|Pro|Bolt|Nano|Flash|Turbo|Mini|Lite|\\d+B|\\d+M))*(?:\\s*&\\s*(?:Super|Ultra|Pro|Bolt|Nano|Flash|Turbo|Mini|Lite|\\d+B))?\\b",
    "\\bRust\\s+(?:Engine|Router|Worker|Core|Backend)\\b",
    "\\bPython\\s+(?:Worker|Engine|Script|Core|Backend)\\b",
    "\\b(?:GenZ\\s+FOREX|GenZ|ZainStore|Pepperstone|TradingView|Supabase|Firebase|cTrader|LuxAlgo|Passkey|JavaScript|Python|Rust|NVIDIA)\\b",
    "[+-]?\\$\\d+(?:[.,]\\d+)*(?:\\s*[KkMmBb](?![A-Za-z]))?",
    "(?<!\\d)[+-]?\\d+(?:[.,]\\d+)?%"
  ].join("|"), "gi");

  // PASS A (dijalankan TERAKHIR via replaceUnmasked): pair slash/6-huruf, TP1-5/SL1-5, TF range, rasio/jam, Rp (+rb/jt/M), unit, \d+m, ticker
  const TOKEN_PASS_A = new RegExp(
    "\\b(?:" +
      "GZ-[A-Z0-9-]+" +
      "|(?:" + TICKERS_RE + ")\\s*\\/\\s*(?:" + TICKERS_RE + ")" +
      "|" + FX_CONCAT_RE +
      "|TP[1-5]|SL[1-5]" +
      "|[A-Z0-9]{2,6}\\.[A-Z]{1,3}" +
      "|US(?:500|100|30)|NAS100|GER40|UK100|JPN225|HK50|SPX500" +
      "|EMA\\d+|SMA\\d+" +
      "|(?:[1-9]\\d*[mhdwMHDW]|[MHDW]\\d+)\\s*[-–]\\s*(?:[1-9]\\d*[mhdwMHDW]|[MHDW]\\d+)" +
      "|(?:E|SL|TP)\\s+\\d+(?:[.,]\\d+)*" +
      "|USDT\\s+BEP20" +
      "|\\d+:\\d+(?:\\.\\d+)?" +
      "|[Rr][Pp]\\.?\\s*\\d+(?:[.,]\\d+)*(?:\\s*(?:[KkMmBb]|[Rr][Bb]|[Jj][Tt])(?![A-Za-z]))?" +
      "|\\d+(?:[.,]\\d+)*\\s*(?:[Ll][Oo][Tt]|[Pp][Ii][Pp][Ss]?|[Tt][Oo][Kk][Ee][Nn][Ss]?)" +
      "|\\d+(?:[.,]\\d+)*[mM]" +
      "|" + TICKERS_RE +
    ")\\b",
    "g"
  );

  const EN_HINT_RE = /\b(?:the|and|for|with|from|that|this|these|those|have|has|had|will|would|could|should|are|is|was|were|been|being|into|onto|upon|after|before|over|under|amid|despite|during|since|while|until|through|between|against|toward|towards|about|above|below|across|around|within|without|of|to|by|not|than|then|when|where|why|how|what|who|which|whose|their|our|your|its|more|most|less|such|both|each|every|other|another|some|any|many|much|few|very|just|also|only|even|still|already|yet|here|there|again|never|always|often|ahead|early|late|steady|past|settle[sd]?|settling|lower|higher|surges?|surged|surging|falls?|fell|falling|rises?|rose|rising|stocks?|crude|oil|war|fears?|rates?|inflation|economy|economic|rally|rallies|rallied|drops?|dropped|dropping|gains?|gained|gaining|slumps?|slumped|beats?|misses?|missed|outlook|forecasts?|shifts?|shifted|moves?|moved|turns?|turned|leads?|led|holds?|held|breaks?|broke|hits?|reaches?|reached|pushes?|pushed|pulls?|pulled|sends?|sent|keeps?|kept|climbs?|climbed|tumbles?|tumbled|plunges?|plunged|soars?|soared|jumps?|jumped|slides?|slid|eases?|eased|extends?|extended|trims?|trimmed|cuts?|raises?|raised|hikes?|hiked|pauses?|paused|signals?|signaled|warns?|warned|eyes?|sees?|seen|says?|said|expects?|expected|reports?|reported|posts?|posted|adds?|added|loses?|lost|wins?|won|faces?|faced|seeks?|sought|backs?|backed|blocks?|blocked|weakens?|weakened|strengthens?|strengthened|yields?|bonds?|treasur(?:y|ies)|dollar|pounds?|yen|franc|equities|shares?|futures?|commodities|currencies|gold|silver|copper|wheat|corn|coffee|cocoa|sugar|energy|central|banks?|fed|powell|trump|biden|china|chinese|iran|iranian|israel|ukraine|russia|russian|europe|european|japan|japanese|british|german|germany|canada|canadian|indian?|brazil|geopolitical|tariffs?|sanctions?|tensions?|conflicts?|talks?|deals?|trade|gdp|payrolls?|jobs?|unemployment|spending|sales|earnings|revenue|debt|deficit|stimulus|hawkish|dovish|bullish|bearish|recession|recovery|slowdown|growth|demand|supply|output|prices?|pricing|costs?|markets?|investors?|traders?|analysts?|economists?|policymakers?|officials?|buyers?|sellers?|risk-off|risk-on|safe-haven|volatility|volatile|momentum|selloff|buyback|quarterly|annual|monthly|weekly|daily)\b/gi;
  const EN_SHORT_RE = /\b(?:standby|high impact|medium impact|low impact|risk reward|strong buy|strong sell|market movers?|live signal|quick signals?|ai sentiment|stop loss|take profit|break even|price action|order block|fair value|buy limit|sell limit|buy stop|sell stop|time frame|economic calendar|coming soon|no data|try again|view all|read more|load more|sign in|sign up|sign out|log in|log out|elite pro terminal|risk-off|risk-on|safe-haven|trade status|market update|live market|auto off|auto on)\b/i;
  const ID_HINT_RE = /\b(?:yang|dan|dari|untuk|dengan|tidak|bisa|belum|selesai|terkunci|ringkasan|penjelasan|catatan|berlangganan|langganan|tekan|otomatis|berita|pasar|harga|analisis|sinyal|keamanan|akun|keluar|masuk|daftar|bergabung|pengaturan|dampak|saat|pada|akan|adalah|dalam|karena|namun|tetapi|tapi|atau|jika|kalau|bila|menit|hari|minggu|bulan|tahun|kemarin|besok|sekarang|memuat|menghubungkan|sesi|baru|aktif|nonaktif|siaga|siap|saldo|risiko|nilai|poin|persen|pergerakan|cepat|lambat|paket|beranda|profil|ubah|ganti|kirim|tutup|cari|hanya|saja|tanpa|selalu|sistem|tidur|peringatan|notifikasi|segera|simpan|hapus|buka|lihat|baca|semua|lain|lainnya|kendala|bangun|bangunkan|contoh|tulis|perang|dagang|ekonomi|inflasi|melemah|menguat|anjlok|melonjak|naik|turun|mulai|berhasil|gagal|menunggu|kesalahan|silakan|coba|sudah|telah|sedang|dapat|ingin|gunakan|pakai|ambil|bagikan|salin|unduh|unggah|pasang|hubungkan|verifikasi|pembayaran|tagihan|riwayat|judul|pesan|masalah|solusi|fitur|layanan|produk|gratis|berbayar|diskon|hemat|jumlah|biaya|beli|jual|tahan|tinggi|rendah|atas|bawah|aman|bahaya|penting|utama|khusus|umum|resmi|asli|penuh|kosong|tersedia|habis|nyala|mati|hidup|sebagai|seperti|antara|melalui|selama|hingga|sampai|sejak|setelah|sebelum|ketika|sebab|melainkan|sedangkan|serta|juga|pula|masih|tetap|pernah|bukan|jangan|kurang|lebih|paling|sangat|cukup|terlalu|agak|hampir|seluruh|setiap|beberapa|banyak|sedikit|sendiri|anda|kamu|saya|aku|kami|kita|mereka|pengembang|indikator|kalkulator|grafik|komoditas|saham|minyak|emas|perak|rilis|kripto|valas|dolar|rupiah|bunga|suku|panduan|aturan|kebijakan|kontak|bantuan|dukungan)\b/i;

  let LETTER_RE;
  let NON_LETTER_RE;
  try {
    LETTER_RE = new RegExp("\\p{L}", "u");
    NON_LETTER_RE = new RegExp("[^\\p{L}]", "gu");
  } catch (_) {
    LETTER_RE = /[A-Za-z\u00C0-\u024F\u0400-\u04FF\u0600-\u06FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF\u0E00-\u0E7F\u0900-\u097F]/;
    NON_LETTER_RE = /[^A-Za-z\u00C0-\u024F\u0400-\u04FF\u0600-\u06FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF\u0E00-\u0E7F\u0900-\u097F]/g;
  }

  // Normalisasi KHUSUS Bahasa Indonesia murni (hanya jalan bila bucket === "id")
  const ID_NORM_REPLACE = [
    [/\b(PEPPERSTONE\s*•\s*)INTL STOCK\b/gi, "$1Saham Internasional"],
    [/\b(PEPPERSTONE\s*•\s*)SOFT\b/gi, "$1Komoditas Lunak"],
    [/\b(PEPPERSTONE\s*•\s*)COMODITI\b/gi, "$1Komoditas"],
    [/\b(PEPPERSTONE\s*•\s*)STOCK\b/gi, "$1Saham"],
    [/\b(PEPPERSTONE\s*•\s*)CRYPTO\b/gi, "$1Kripto"],
    [/\b(PEPPERSTONE\s*•\s*)ENERGI\b/gi, "$1Energi"],
    [/\bWadah Chart\s+(.+?)\s*\(Pepperstone Feed\)\s*-\s*Siap Dibangun\b/gi, "Panel Grafik $1 (Pepperstone Feed) • Siap Digunakan"],
    [/\bSinyal\s+Buy\s+saja\b/gi, "Hanya sinyal beli"],
    [/\bSoft Comoditi\b/gi, "Komoditas Lunak"],
    [/\bComoditi\b/gi, "Komoditas"],
    [/\bStock AS\b/gi, "Saham AS"],
    [/\bIntl Stock\b/gi, "Saham Internasional"],
    [/\bStocks?\b/gi, "Saham"],
    [/\bNatural Gas\b/gi, "Gas Alam"],
    [/\bBaca\s+Sumber\b/gi, "Baca artikel asli"],
    [/\bBangun\s+AI\b/gi, "Bangunkan AI"],
    [/\b(\d+)\s+Slide\s+Siap\b/gi, "$1 Berita Siap"],
    [/\bEst\.\s*(?:Profit|Laba)\b/gi, "Estimasi Laba"],
    [/\bSIAGA\s*\(Event\)/g, "Siap siaga (Event)"],
    [/^Aktif\s*:/i, "Status aktif:"],
    [/\bSemua\s+Rilis\b/gi, "Semua Jadwal Rilis"],
    [/\b(\d+)\s+pair\b/gi, "$1 pasangan"],
    [/\/\s*bln\b/gi, "/ bulan"],
    [/\b(Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Agt|Sep|Okt|Nov|Des)\s+((?:19|20)\d{2})\b/g, function (_, mon, yr) {
      const idx = ID_MONTHS[String(mon).toLowerCase()];
      return idx ? (ID_MONTH_FULL[idx] + " " + yr) : (mon + " " + yr);
    }]
  ];

  const origNodeMap = new WeakMap();
  const appliedNodeMap = new WeakMap();
  const origAttrMap = new WeakMap();
  const appliedAttrMap = new WeakMap();
  const thrashMap = new WeakMap();
  let thrashSkipNodes = new WeakSet();

  const memCaches = Object.create(null);
  const skipSameMap = new Map();
  const failMap = new Map();
  const waiters = new Map();
  const inFlightKeys = new Set();
  const queuedKeys = new Set();
  const genControllers = new Map();
  const queueP1 = [];
  const queueP2 = [];

  let activeCode = "id";
  let runGen = 0;
  let globalInFlight = 0;
  let activeInFlight = 0;
  let globalCooldownUntil = 0;
  let cooldownTimer = null;
  let heroUserName = "";
  let modalEl = null;
  let statusEl = null;
  let statusTimer = null;
  let statusMaxTimer = null;
  let isWriting = false;
  let prevDocOverflow = "";
  let cachedUserRe = null;
  let cachedUserName = "";
  const saveTimers = Object.create(null);

  function normWs(s) {
    return String(s || "").replace(/\s+/g, " ").trim();
  }

  function hasLetters(s) {
    return LETTER_RE.test(s);
  }

  function escHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function escRe(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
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
        for (let i = 0; i < OLD_CACHE_PREFIXES.length; i++) {
          if (k.indexOf(OLD_CACHE_PREFIXES[i]) === 0) {
            localStorage.removeItem(k);
            break;
          }
        }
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

  function trackController(gen, ac) {
    let set = genControllers.get(gen);
    if (!set) { set = new Set(); genControllers.set(gen, set); }
    set.add(ac);
  }

  function untrackController(gen, ac) {
    const set = genControllers.get(gen);
    if (!set) return;
    set.delete(ac);
    if (set.size === 0) genControllers.delete(gen);
  }

  function abortGen(gen) {
    const set = genControllers.get(gen);
    if (!set) return;
    genControllers.delete(gen);
    set.forEach(function (ac) { try { ac.abort(); } catch (_) {} });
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
    if (n.length < 3 || USER_STOP_RE.test(n)) return "";
    return n;
  }

  function getUserRegex() {
    const u = detectUserName();
    if (!u) {
      cachedUserName = "";
      cachedUserRe = null;
      return null;
    }
    if (cachedUserRe && cachedUserName === u) return cachedUserRe;
    cachedUserName = u;
    cachedUserRe = new RegExp("\\b" + escRe(u) + "\\b", u.length >= 4 ? "gi" : "g");
    return cachedUserRe;
  }

  function isProtectedText(trimmed) {
    if (!trimmed || trimmed.length < 2) return true;
    if (!hasLetters(trimmed)) return true;
    if (/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(trimmed)) return true;
    if (/^https?:\/\/\S+$/i.test(trimmed)) return true;
    if (/^(?:www\.)?(?:officialzainstore|zainstore)\.my\.id$/i.test(trimmed)) return true;
    if (FX_CONCAT_FULL_RE.test(trimmed)) return true;
    if (/^(?:TP[1-5]|SL[1-5])$/.test(trimmed)) return true;
    if (/^[A-Z]{2,6}\s*\/\s*[A-Z]{2,6}$/.test(trimmed)) {
      const parts = trimmed.split("/");
      if (TICKER_SET.has(parts[0].trim()) && TICKER_SET.has(parts[1].trim())) return true;
    }
    if (/^[A-Z0-9._/-]{1,12}\s+(?:M1|M5|M15|M30|H1|H4|D1|W1|MN)$/.test(trimmed)) return true;
    if (/^(?=.*[0-9./-])[A-Z0-9._/-]{2,14}$/.test(trimmed)) return true;
    if (/^@[\w.-]+$/.test(trimmed)) return true;
    if (/^\d+(?:[.,]\d+)*\s*(?:lot|pips?|tokens?|m|h|d)$/i.test(trimmed)) return true;
    if (/^rp\.?\s*\d+(?:[.,]\d+)*(?:\s*(?:[kmb]|rb|jt))?$/i.test(trimmed)) return true;
    if (TICKER_SET.has(trimmed) || TECH_LOWER_SET.has(trimmed.toLowerCase())) return true;
    const u = detectUserName();
    if (u && (u.length >= 4 ? trimmed.toLowerCase() === u.toLowerCase() : trimmed === u)) return true;
    return false;
  }

  function lookupDictCI(code, str) {
    const ci = DICT_CI[code];
    if (!ci) return null;
    const key = str.toLowerCase().replace(/\s+/g, " ").trim();
    if (Object.prototype.hasOwnProperty.call(ci, key)) return ci[key];
    return null;
  }

  function lookupLocal(code, trimmed) {
    const direct = lookupDictCI(code, trimmed);
    if (direct !== null) return direct;

    let lead = "";
    let body = trimmed;
    const pm = body.match(/^([—–\-•·▸›]\s*)(.+)$/);
    if (pm) { lead = pm[1]; body = pm[2].trim(); }

    let suf = "";
    const sm = body.match(/^(.*?)(\s*[:：↗→›…]+|\.{3})$/);
    if (sm && sm[1].trim()) {
      const baseTry = lookupDictCI(code, sm[1].trim());
      if (baseTry !== null) {
        const isCjk = code === "zh-CN" || code === "zh-TW" || code === "zh-HK" || code === "ja";
        suf = (sm[2].trim() === ":" && isCjk) ? "：" : sm[2];
        return lead + baseTry + suf;
      }
    }
    if (lead) {
      const bodyTry = lookupDictCI(code, body);
      if (bodyTry !== null) return lead + bodyTry;
    }

    const tpls = TPL_FN[code];
    if (tpls) {
      for (let i = 0; i < tpls.length; i++) {
        const re = tpls[i][0];
        const rep = tpls[i][1];
        if (re.test(body)) {
          const out = body.replace(re, rep);
          if (out && out !== "null" && out !== body) return lead + out;
        }
      }
    }
    return null;
  }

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

  function normalizeForApi(s, bucket) {
    if (bucket !== "id") return s;
    let out = s;
    for (let i = 0; i < ID_NORM_REPLACE.length; i++) {
      out = out.replace(ID_NORM_REPLACE[i][0], ID_NORM_REPLACE[i][1]);
    }
    return out;
  }

  function replaceUnmasked(str, re, hold) {
    const parts = str.split(/(QXZ\d+ZXQ)/g);
    for (let i = 0; i < parts.length; i += 2) {
      if (!parts[i]) continue;
      re.lastIndex = 0;
      parts[i] = parts[i].replace(re, hold);
    }
    return parts.join("");
  }

  // Zero-nesting: PASS_B (URL/email/@handle/brand/$/%) -> username -> PASS_A (pair/6-huruf/TP/SL/TF range/rasio/Rp/unit/m/ticker)
  function maskTokens(text) {
    const tokens = [];
    function hold(m) {
      const idx = tokens.length;
      tokens.push(m);
      return "QXZ" + idx + "ZXQ";
    }
    let masked = replaceUnmasked(text, TOKEN_PASS_B, hold);
    const uRe = getUserRegex();
    if (uRe) masked = replaceUnmasked(masked, uRe, hold);
    masked = replaceUnmasked(masked, TOKEN_PASS_A, hold);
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
      if (!matches || matches.length !== 1) return null;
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
    if (SKIP_TEXT_TAGS[el.tagName]) return true;
    if (el.closest && el.closest(PROTECT_SEL)) return true;
    return false;
  }

  function isAttrSkippedEl(el) {
    if (!el) return true;
    if (SKIP_ATTR_TAGS[el.tagName]) return true;
    if (el.closest && el.closest(PROTECT_SEL)) return true;
    return false;
  }

  function isHiddenEl(el) {
    if (!el || !el.closest) return false;
    return Boolean(el.closest("[hidden], [aria-hidden='true'], section[id^='view-'].hidden"));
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
      ".gfxc-lang-pill{flex:0 0 auto;max-width:112px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;animation:none !important;}",
      ".gfxc-lang-hub-chev{flex:0 0 auto;font-size:18px;line-height:1;color:rgba(148,163,184,0.75);margin-left:2px;}",
      "#gfxc-lang-status{position:fixed;top:calc(env(safe-area-inset-top) + 8px);left:50%;transform:translateX(-50%);z-index:2147483640;display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:999px;background:rgba(11,16,21,0.92);border:1px solid rgba(52,211,153,0.45);color:#f1f5f9;font-size:11.5px;font-weight:600;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,0.42);pointer-events:none;transition:opacity .2s ease;}",
      "#gfxc-lang-status.is-hide{opacity:0;}",
      ".gfxc-lang-dot{width:7px;height:7px;border-radius:999px;background:#34d399;animation:gfxcLangPulse .9s ease-in-out infinite;}",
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
      "#view-calendar h2,#view-calendar h3{text-wrap:balance;}",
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
    if (statusMaxTimer) clearTimeout(statusMaxTimer);
    statusMaxTimer = setTimeout(function () {
      statusMaxTimer = null;
      if (statusEl) statusEl.classList.add("is-hide");
    }, 4500);
  }

  function hideStatusSoon(delay) {
    if (!statusEl) return;
    if (statusMaxTimer) { clearTimeout(statusMaxTimer); statusMaxTimer = null; }
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(function () {
      if (statusEl) statusEl.classList.add("is-hide");
    }, delay || 250);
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
        : ((DICT[code] && DICT[code]["Indonesia & 63 bahasa lain"]) || (info.short + " • 64"));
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
    if (!el || isAttrSkippedEl(el) || el.getAttribute(attr) === val) return;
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

  function fetchWithTimeout(url, ms, gen) {
    if (typeof AbortController !== "function") return fetch(url);
    const ac = new AbortController();
    let timedOut = false;
    if (gen !== undefined) trackController(gen, ac);
    const tm = setTimeout(function () { timedOut = true; ac.abort(); }, ms || 6500);
    return fetch(url, { signal: ac.signal }).catch(function (err) {
      if (err && err.name === "AbortError" && timedOut) {
        const te = new Error("TIMEOUT");
        te.isTimeout = true;
        throw te;
      }
      throw err;
    }).finally(function () {
      clearTimeout(tm);
      if (gen !== undefined) untrackController(gen, ac);
    });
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

  function fetchSingle(sl, tl, maskedText, gen) {
    const u1 = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=" + encodeURIComponent(sl) + "&tl=" + encodeURIComponent(tl) + "&dt=t&q=" + encodeURIComponent(maskedText);
    return fetchWithTimeout(u1, 6500, gen).then(function (r) {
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
      if (err1 && (err1.isRateLimit || err1.name === "AbortError")) throw err1;
      if (gen !== undefined && gen !== runGen) {
        const ab = new Error("ABORTED");
        ab.name = "AbortError";
        throw ab;
      }
      const u2 = "https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=" + encodeURIComponent(sl) + "&tl=" + encodeURIComponent(tl) + "&q=" + encodeURIComponent(maskedText);
      return fetchWithTimeout(u2, 6500, gen).then(function (r) {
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
    const maxConc = queueP1.length > 0 ? 4 : 2;
    while (activeInFlight < maxConc && globalInFlight < 6) {
      const item = queueP1.length ? queueP1.shift() : (queueP2.length ? queueP2.shift() : null);
      if (!item) break;
      queuedKeys.delete(item.qKey);

      const f = failMap.get(item.qKey);
      if (f && (f.count >= 3 || now < f.nextAt)) continue;
      const skipExp = skipSameMap.get(item.qKey);
      if (skipExp && now < skipExp) continue;

      const myGen = runGen;
      globalInFlight++;
      activeInFlight++;
      inFlightKeys.add(item.qKey);
      fetchSingle(item.sl, item.tl, item.masked, myGen).then(function (rawOut) {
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
        if (myGen !== runGen || (err && err.name === "AbortError")) return;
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
        globalInFlight = Math.max(0, globalInFlight - 1);
        if (myGen === runGen) {
          inFlightKeys.delete(item.qKey);
          activeInFlight = Math.max(0, activeInFlight - 1);
          if (queueP1.length === 0 && queueP2.length === 0 && activeInFlight === 0) {
            hideStatusSoon(220);
          } else {
            setTimeout(pumpQueue, queueP1.length > 0 ? 20 : 75);
          }
        } else if (queueP1.length > 0 || queueP2.length > 0) {
          setTimeout(pumpQueue, 20);
        }
      });
    }
    if (queueP1.length === 0 && queueP2.length === 0 && activeInFlight === 0) {
      hideStatusSoon(220);
    }
  }

  function applyOrQueue(raw, el, waiterBase, code, priority) {
    const trimmed = normWs(raw);
    if (!trimmed || code === "id") return;
    const info = LANG_MAP[code] || LANG_MAP.id;
    const isRtl = Boolean(info.rtl);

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

    if (isProtectedText(trimmed)) return;

    const bucket = detectBucket(trimmed, el);
    const normalized = normalizeForApi(trimmed, bucket);
    const maskedObj = maskTokens(normalized);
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
    if (!forceP1 && isHiddenEl(parent)) return;

    const raw = String(node.nodeValue || "");
    const prevApplied = appliedNodeMap.get(node);
    if (prevApplied !== undefined && raw === prevApplied) return;

    if (prevApplied !== undefined && raw !== prevApplied) {
      const now = Date.now();
      const th = thrashMap.get(node);
      if (th && th.lastRaw === raw && now - th.firstTs < 1500) {
        th.count++;
        if (th.count >= 4) {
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

    if (parent.id === "gfHeroTitle" || (parent.closest && parent.closest("#gfHeroTitle"))) {
      const hs = splitHeroTitle(orig);
      if (hs) {
        if (!USER_STOP_RE.test(hs.name)) {
          heroUserName = hs.name;
          cachedUserRe = null;
        }
        applyOrQueue(hs.rest, parent, { type: "text", node: node, hero: hs, lead: "", trail: "" }, code, prio);
        return;
      }
    }

    const lead = orig.match(/^\s*/)[0];
    const trail = orig.match(/\s*$/)[0];
    applyOrQueue(orig, parent, { type: "text", node: node, lead: lead, trail: trail }, code, prio);
  }

  function translateElAttrs(el, code, forceP1) {
    if (!el || isAttrSkippedEl(el)) return;
    if (!forceP1 && isHiddenEl(el)) return;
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
  }

  function scanRoot(root, code, forceP1) {
    if (!root || code === "id") return;
    if (root.nodeType === 3) {
      handleTextNode(root, code, forceP1);
      return;
    }
    if (root.nodeType !== 1 || !root.querySelectorAll) return;
    if (!forceP1 && isHiddenEl(root)) return;

    if (!isAttrSkippedEl(root)) translateElAttrs(root, code, forceP1);
    root.querySelectorAll("input[placeholder], textarea[placeholder], [title]").forEach(function (el) {
      if (isAttrSkippedEl(el)) return;
      translateElAttrs(el, code, forceP1);
    });

    if (isSkippedEl(root)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      handleTextNode(node, code, forceP1);
    }
  }

  function scanVisibleChromeAndTab(code) {
    if (typeof document === "undefined" || !document.body || code === "id") return;
    syncPill(code);
    scanRoot(document.body, code, false);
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
    abortGen(runGen);
    runGen++;
    activeInFlight = 0;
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
      hideStatusSoon(800);
      return;
    }
    const msg = (DICT[target] && DICT[target]["Menerapkan bahasa..."]) || info.short;
    showStatus(msg);
    scanVisibleChromeAndTab(target);
    if (queueP1.length === 0 && queueP2.length === 0 && activeInFlight === 0) hideStatusSoon(300);
  }

  function modalLabel(code, idKey) {
    if (code === "id") return idKey;
    const hit = lookupDictCI(code, idKey);
    if (hit !== null) return hit;
    const cached = getCache(code)["modal::" + idKey];
    if (cached) return cached;
    return lookupDictCI("en", idKey) || idKey;
  }

  function localizeModalAsync(m, code) {
    if (code === "id" || (DICT[code] && DICT[code]["Bahasa Aplikasi"])) return;
    const keys = [
      ["Bahasa Aplikasi", function (v) {
        const h = m.querySelector(".gfxc-lang-heading");
        if (h) h.textContent = v;
        m.setAttribute("aria-label", v);
      }],
      ["Cari bahasa...", function (v) {
        const inp = m.querySelector(".gfxc-lang-search");
        if (inp) inp.setAttribute("placeholder", v);
      }],
      ["Tutup", function (v) {
        const b = m.querySelector(".gfxc-lang-close");
        if (b) b.setAttribute("aria-label", v);
      }],
      ["Tidak ada bahasa yang cocok", function (v) {
        const e = m.querySelector(".gfxc-lang-empty");
        if (e) e.textContent = v;
      }]
    ];
    const cache = getCache(code);
    const tl = API_CODE[code] || code;
    const myGen = runGen;
    keys.forEach(function (pair) {
      const k = pair[0];
      const applyFn = pair[1];
      const ck = "modal::" + k;
      if (cache[ck]) { applyFn(cache[ck]); return; }
      fetchSingle("id", tl, k, myGen).then(function (out) {
        const v = String(out || "").trim();
        if (!v) return;
        cache[ck] = v;
        scheduleSaveCache(code);
        if (modalEl === m && getSavedLang() === code) applyFn(v);
      }).catch(function () {});
    });
  }

  function renderModalList(filter) {
    if (!modalEl) return;
    const listEl = modalEl.querySelector(".gfxc-lang-list");
    if (!listEl) return;
    const cur = getSavedLang();
    const q = String(filter || "").trim().toLowerCase();
    const rows = [];
    for (let i = 0; i < LANGS.length; i++) {
      const l = LANGS[i];
      if (q && l.native.toLowerCase().indexOf(q) === -1 && l.idLabel.toLowerCase().indexOf(q) === -1 && l.code.toLowerCase().indexOf(q) === -1) continue;
      const act = l.code === cur;
      rows.push(
        '<button type="button" class="gfxc-lang-item' + (act ? " is-active" : "") + '" role="radio" aria-checked="' + (act ? "true" : "false") + '" data-lang-code="' + escHtml(l.code) + '">' +
          '<span class="gfxc-lang-radio" aria-hidden="true"></span>' +
          '<span class="gfxc-lang-item-meta">' +
            '<span class="gfxc-lang-native">' + escHtml(l.native) + '</span>' +
            '<span class="gfxc-lang-sub">' + escHtml(l.idLabel) + '</span>' +
          '</span>' +
        '</button>'
      );
    }
    listEl.innerHTML = rows.length
      ? rows.join("")
      : '<div class="gfxc-lang-empty">' + escHtml(modalLabel(cur, "Tidak ada bahasa yang cocok")) + '</div>';
  }

  function closeModal() {
    if (!modalEl) return;
    modalEl.classList.remove("is-open");
    document.documentElement.style.overflow = prevDocOverflow || "";
    const ref = modalEl;
    modalEl = null;
    syncPill(activeCode);
    setTimeout(function () { if (ref && ref.parentNode) ref.parentNode.removeChild(ref); }, 190);
  }

  function openModal() {
    injectStyles();
    if (modalEl) return;
    const cur = getSavedLang();
    prevDocOverflow = document.documentElement.style.overflow || "";
    document.documentElement.style.overflow = "hidden";

    const m = document.createElement("div");
    m.id = "gfxc-lang-modal";
    m.className = "gfxc-lang-modal notranslate";
    m.setAttribute("translate", "no");
    m.setAttribute("role", "dialog");
    m.setAttribute("aria-modal", "true");
    m.setAttribute("aria-label", modalLabel(cur, "Bahasa Aplikasi"));
    m.innerHTML =
      '<div class="gfxc-lang-top">' +
        '<button type="button" class="gfxc-lang-close" data-lang-close="1" aria-label="' + escHtml(modalLabel(cur, "Tutup")) + '">&times;</button>' +
        '<h2 class="gfxc-lang-heading">' + escHtml(modalLabel(cur, "Bahasa Aplikasi")) + '</h2>' +
      '</div>' +
      '<div class="gfxc-lang-search-wrap">' +
        '<input type="search" class="gfxc-lang-search" placeholder="' + escHtml(modalLabel(cur, "Cari bahasa...")) + '" autocomplete="off" spellcheck="false">' +
      '</div>' +
      '<div class="gfxc-lang-list" role="radiogroup" aria-label="' + escHtml(modalLabel(cur, "Bahasa Aplikasi")) + '"></div>';
    document.body.appendChild(m);
    modalEl = m;
    renderModalList("");
    localizeModalAsync(m, cur);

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

  function sweepActiveTab() {
    if (activeCode === "id" || typeof document === "undefined") return;
    syncPill(activeCode);
    const visible = document.querySelectorAll("section[id^='view-']:not([hidden]):not(.hidden)");
    if (visible && visible.length) {
      visible.forEach(function (sec) { scanRoot(sec, activeCode, true); });
    } else if (document.body) {
      scanRoot(document.body, activeCode, false);
    }
  }

  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("click", function (ev) {
      const btn = ev.target && ev.target.closest && ev.target.closest('[data-action="open-language"]');
      if (btn) { ev.preventDefault(); openModal(); return; }
      if (activeCode !== "id") {
        const nav = ev.target && ev.target.closest && ev.target.closest("[data-tab], .liquid-tab");
        if (nav) {
          setTimeout(sweepActiveTab, 120);
          setTimeout(sweepActiveTab, 480);
        }
      }
    });

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && modalEl) closeModal();
    });

    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) syncPill(activeCode);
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
      scanVisibleChromeAndTab(activeCode);
    }
    if (document.body && typeof MutationObserver === "function") {
      const mo = new MutationObserver(function (muts) {
        if (isWriting || activeCode === "id") return;
        for (let i = 0; i < muts.length; i++) {
          const m = muts[i];
          const t = m.target;
          if (!t) continue;
          const el = t.nodeType === 1 ? t : t.parentElement;
          if (m.type === "childList" && m.addedNodes && m.addedNodes.length) {
            for (let j = 0; j < m.addedNodes.length; j++) {
              const an = m.addedNodes[j];
              if (an.nodeType === 1 && (an.id === "gfxc-lang-active-pill" || (an.querySelector && an.querySelector("#gfxc-lang-active-pill")))) {
                syncPill(activeCode);
              }
              const anEl = an.nodeType === 1 ? an : an.parentElement;
              if (anEl && anEl.closest && anEl.closest(MUTATION_SKIP_SEL)) continue;
              if (!isHiddenEl(anEl)) {
                scanRoot(an, activeCode, true);
              }
            }
            continue;
          }
          if (el && el.closest && el.closest(MUTATION_SKIP_SEL)) continue;
          if (m.type === "characterData") {
            const prev = appliedNodeMap.get(t);
            if (prev === t.nodeValue) continue;
            if (!isHiddenEl(el)) handleTextNode(t, activeCode, true);
          } else if (m.type === "attributes") {
            if ((m.attributeName === "hidden" && t.nodeType === 1 && !t.hidden) ||
                (m.attributeName === "aria-hidden" && t.nodeType === 1 && t.getAttribute("aria-hidden") !== "true")) {
              syncPill(activeCode);
              scanRoot(t, activeCode, true);
            }
          }
        }
      });
      mo.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["hidden", "aria-hidden"]
      });

      const viewObs = new MutationObserver(function (muts) {
        if (isWriting || activeCode === "id") return;
        for (let i = 0; i < muts.length; i++) {
          const sec = muts[i].target;
          if (sec && sec.nodeType === 1 && !sec.hidden && !(sec.classList && sec.classList.contains("hidden")) && sec.getAttribute("aria-hidden") !== "true") {
            syncPill(activeCode);
            scanRoot(sec, activeCode, true);
          }
        }
      });
      document.querySelectorAll("section[id^='view-']").forEach(function (sec) {
        viewObs.observe(sec, { attributes: true, attributeFilter: ["hidden", "class", "aria-hidden"] });
      });
    }
  }

  window.GFXCAppLang = {
    version: "4.3.0",
    get: function () { return activeCode; },
    set: function (code) { if (LANG_MAP[code]) switchLang(code); },
    open: openModal,
    close: closeModal,
    list: function () { return LANGS.slice(); },
    clearCache: function () {
      try {
        Object.keys(localStorage).forEach(function (k) {
          if (k.indexOf(CACHE_PREFIX) === 0) localStorage.removeItem(k);
          for (let i = 0; i < OLD_CACHE_PREFIXES.length; i++) {
            if (k.indexOf(OLD_CACHE_PREFIXES[i]) === 0) localStorage.removeItem(k);
          }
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
        inFlight: activeInFlight,
        globalInFlight: globalInFlight,
        waiters: waiters.size,
        cached: Object.keys(getCache(activeCode)).length
      };
    },
    _diag: {
      maskTokens: maskTokens,
      restoreTokens: restoreTokens,
      detectBucket: detectBucket,
      normalizeForApi: normalizeForApi,
      splitHeroTitle: splitHeroTitle,
      hasTranslatableLeft: hasTranslatableLeft,
      lookupLocal: lookupLocal,
      isSkippedEl: isSkippedEl,
      isAttrSkippedEl: isAttrSkippedEl,
      isProtectedText: isProtectedText,
      escHtml: escHtml,
      formatJoinedDate: formatJoinedDate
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
