/* === GFXC_HYBRID_LANG_ENGINE_V4_8 ===
 * Universal Direct Translation Engine V4.8 (64 bahasa, 0 token AI)
 * - Fixes descendant placeholder/title scanning in scanRoot()
 * - Epoch-based origNodeMap/origAttrMap invalidation (no stale unmarked nodes)
 * - Single-rAF MutationObserver batch: updateHubUI() always runs BEFORE scanRoot()
 * - Zero-lookbehind TOKEN_PASS_B (Safari < 16.4 & older Android WebView safe)
 *   + supports 1.234,5%, 100%-50%, 3-5%, -2.5%, 10-$5, $100K-$50K, 1:1,5 & 1:10.5
 * - Smart splitHeroTitle() (translates common UI prefixes before bullet)
 * - HTTP 429/503 circuit breaker + deadlock-free pumpQueue() across 3x+ switchLang()
 * - Auto-retry timer for non-HUB_TITLE (:pending) + bounded failMap + waiter dedup
 * - Watertight closingBackPending popstate state machine (preserves history.state)
 * - Safe-area toast + 16px search input (no iOS zoom) + adaptive Light/Dark UI
 * - Cache purge v3_/.../v47_ -> v48_
 */
(function () {
  if (typeof window === "undefined" || window.__gfxcLangV48Ready) return;
  window.__gfxcLangV48Ready = true;

  const STORE_KEY = "gfxc_app_lang";
  const CACHE_PREFIX = "gfxc_tr_v48_";
  const OLD_CACHE_PREFIXES = [
    "gfxc_tr_v3_", "gfxc_tr_v31_", "gfxc_tr_v4_", "gfxc_tr_v41_",
    "gfxc_tr_v42_", "gfxc_tr_v43_", "gfxc_tr_v44_", "gfxc_tr_v45_",
    "gfxc_tr_v46_", "gfxc_tr_v47_"
  ];
  const MAX_CACHE = 1500;
  const MAX_FAILS = 300;
  const HUB_SEL = '.gfxc-lang-hub-row, [data-action="open-language"], #gfxc-lang-hub-row';
  const ATTR_LIST = ["placeholder", "title"];
  const ATTR_SEL = "[placeholder], [title]";
  const IS_ID_DEVICE = /^id\b/i.test(
    String((typeof navigator !== "undefined" && navigator && navigator.language) || "")
  );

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

  const HUB_TITLE = {
    id: "Bahasa", ms: "Bahasa", en: "Language", ar: "اللغة", fa: "زبان", ur: "زبان", he: "שפה",
    "zh-CN": "语言", "zh-HK": "語言", "zh-TW": "語言", ja: "言語", ko: "언어",
    es: "Idioma", "pt-BR": "Idioma", "pt-PT": "Idioma", fr: "Langue", de: "Sprache",
    it: "Lingua", nl: "Taal", pl: "Język", ru: "Язык", uk: "Мова", tr: "Dil",
    vi: "Ngôn ngữ", th: "ภาษา", hi: "भाषा", bn: "ভাষা", ta: "மொழி", fil: "Wika",
    sv: "Språk", nb: "Språk", da: "Sprog", fi: "Kieli", cs: "Jazyk", sk: "Jazyk",
    ro: "Limbă", hu: "Nyelv", el: "Γλώσσα", sw: "Lugha"
  };

  const UI_STR = {
    id: { title: "Pilih Bahasa", search: "Cari bahasa...", close: "Tutup", empty: "Tidak ada bahasa yang cocok" },
    ms: { title: "Pilih Bahasa", search: "Cari bahasa...", close: "Tutup", empty: "Tiada bahasa yang sepadan" },
    en: { title: "Select Language", search: "Search language...", close: "Close", empty: "No matching language" },
    "zh-CN": { title: "选择语言", search: "搜索语言...", close: "关闭", empty: "未找到匹配的语言" },
    "zh-HK": { title: "選擇語言", search: "搜尋語言...", close: "關閉", empty: "找不到相符的語言" },
    "zh-TW": { title: "選擇語言", search: "搜尋語言...", close: "關閉", empty: "找不到相符的語言" },
    ja: { title: "言語を選択", search: "言語を検索...", close: "閉じる", empty: "一致する言語がありません" },
    ko: { title: "언어 선택", search: "언어 검색...", close: "닫기", empty: "일치하는 언어가 없습니다" },
    ar: { title: "اختر اللغة", search: "ابحث عن لغة...", close: "إغلاق", empty: "لا توجد لغة مطابقة" },
    es: { title: "Seleccionar idioma", search: "Buscar idioma...", close: "Cerrar", empty: "No hay idiomas coincidentes" },
    "pt-BR": { title: "Selecionar idioma", search: "Pesquisar idioma...", close: "Fechar", empty: "Nenhum idioma encontrado" },
    "pt-PT": { title: "Selecionar idioma", search: "Pesquisar idioma...", close: "Fechar", empty: "Nenhum idioma encontrado" },
    fr: { title: "Choisir la langue", search: "Rechercher une langue...", close: "Fermer", empty: "Aucune langue correspondante" },
    de: { title: "Sprache wählen", search: "Sprache suchen...", close: "Schließen", empty: "Keine passende Sprache" },
    it: { title: "Seleziona lingua", search: "Cerca lingua...", close: "Chiudi", empty: "Nessuna lingua corrispondente" },
    nl: { title: "Taal kiezen", search: "Taal zoeken...", close: "Sluiten", empty: "Geen overeenkomende taal" },
    ru: { title: "Выберите язык", search: "Поиск языка...", close: "Закрыть", empty: "Язык не найден" },
    tr: { title: "Dil Seç", search: "Dil ara...", close: "Kapat", empty: "Eşleşen dil yok" },
    vi: { title: "Chọn ngôn ngữ", search: "Tìm ngôn ngữ...", close: "Đóng", empty: "Không tìm thấy ngôn ngữ" },
    th: { title: "เลือกภาษา", search: "ค้นหาภาษา...", close: "ปิด", empty: "ไม่พบภาษาที่ตรงกัน" },
    hi: { title: "भाषा चुनें", search: "भाषा खोजें...", close: "बंद करें", empty: "कोई भाषा नहीं मिली" }
  };

  const DICT = {
    en: {
      "Beranda": "Home", "Chart": "Chart", "News": "News", "Calendar": "Calendar",
      "Paket": "Plans", "CS": "Support", "Profil": "Profile",
      "PENGATURAN & KEAMANAN": "SETTINGS & SECURITY", "Akun & Keamanan": "Account & Security",
      "Passkey, sandi, 2FA & keamanan": "Passkey, password, 2FA & security",
      "Bahasa": "Language", "Bahasa Aplikasi": "Language", "Atur": "Set",
      "Keluar dari Akun": "Log Out", "Pengembang": "Developer", "Edit Profil": "Edit Profile",
      "2FA Aktif": "2FA Active", "2FA Nonaktif": "2FA Off", "Aktif": "Active", "Nonaktif": "Off",
      "Standby": "Standby", "SIAGA": "STANDBY", "SIAGA (Event)": "STANDBY (Event)",
      "ELITE PRO TERMINAL": "ELITE PRO TERMINAL", "Pergerakan Market": "Market Movers",
      "Sinyal Cepat": "Quick Signals", "Kalkulator Lot & Risiko": "Lot & Risk Calculator",
      "Lot Optimal": "Optimal Lot", "Saldo": "Balance", "Risiko": "Risk", "Stop Loss": "Stop Loss",
      "Catatan:": "Note:", "Baca sumber": "Read source", "Stocks": "Stocks", "Natural Gas": "Natural Gas",
      "Detail Kendala": "Issue Details", "Kirim Laporan & Bangun AI": "Send Report & Wake AI",
      "Kirim Laporan & Bangunkan AI": "Send Report & Wake AI", "/ bln": "/ mo"
    },
    "zh-CN": {
      "Beranda": "首页", "Chart": "图表", "News": "新闻", "Calendar": "日历",
      "Paket": "套餐", "CS": "客服", "Profil": "个人资料",
      "PENGATURAN & KEAMANAN": "设置与安全", "Akun & Keamanan": "账户与安全",
      "Passkey, sandi, 2FA & keamanan": "通行密钥、密码、2FA 与安全",
      "Bahasa": "语言", "Bahasa Aplikasi": "语言", "Atur": "设置",
      "Keluar dari Akun": "退出登录", "Pengembang": "开发者", "Edit Profil": "编辑资料",
      "2FA Aktif": "2FA 已启用", "2FA Nonaktif": "2FA 未启用", "Aktif": "已启用", "Nonaktif": "未启用",
      "Standby": "待命", "SIAGA": "待命", "Pergerakan Market": "市场动向",
      "Kalkulator Lot & Risiko": "手数与风险计算器", "Lot Optimal": "最佳手数",
      "Baca sumber": "阅读原文", "Stocks": "股票", "Natural Gas": "天然气",
      "Detail Kendala": "问题详情", "Kirim Laporan & Bangun AI": "提交报告并唤醒 AI",
      "Kirim Laporan & Bangunkan AI": "提交报告并唤醒 AI", "/ bln": "/ 月"
    },
    ar: {
      "Beranda": "الرئيسية", "Chart": "الشارت", "News": "الأخبار", "Calendar": "التقويم",
      "Paket": "الباقات", "CS": "الدعم", "Profil": "الملف الشخصي",
      "PENGATURAN & KEAMANAN": "الإعدادات والأمان", "Akun & Keamanan": "الحساب والأمان",
      "Passkey, sandi, 2FA & keamanan": "مفتاح المرور، كلمة المرور، \u20662FA\u2069 والأمان",
      "Bahasa": "اللغة", "Bahasa Aplikasi": "اللغة", "Atur": "ضبط",
      "Keluar dari Akun": "تسجيل الخروج", "Pengembang": "مطوّر",
      "2FA Aktif": "\u20662FA\u2069 مفعّل", "2FA Nonaktif": "\u20662FA\u2069 متوقف",
      "Standby": "في الانتظار", "SIAGA": "جاهز", "Baca sumber": "اقرأ المصدر",
      "Stocks": "الأسهم", "Natural Gas": "الغاز الطبيعي",
      "Detail Kendala": "تفاصيل المشكلة", "Kirim Laporan & Bangun AI": "إرسال البلاغ وإيقاظ \u2066AI\u2069",
      "Kirim Laporan & Bangunkan AI": "إرسال البلاغ وإيقاظ \u2066AI\u2069", "/ bln": "/ شهر"
    },
    ms: {
      "Beranda": "Utama", "Chart": "Carta", "News": "Berita", "Calendar": "Kalendar",
      "Paket": "Pelan", "CS": "Sokongan", "Profil": "Profil",
      "PENGATURAN & KEAMANAN": "TETAPAN & KESELAMATAN", "Akun & Keamanan": "Akaun & Keselamatan",
      "Bahasa": "Bahasa", "Keluar dari Akun": "Log Keluar", "Atur": "Tetapkan",
      "Baca sumber": "Baca sumber", "/ bln": "/ bln"
    },
    ja: {
      "Beranda": "ホーム", "Chart": "チャート", "News": "ニュース", "Calendar": "カレンダー",
      "Paket": "プラン", "CS": "サポート", "Profil": "プロフィール",
      "PENGATURAN & KEAMANAN": "設定とセキュリティ", "Akun & Keamanan": "アカウントとセキュリティ",
      "Bahasa": "言語", "Keluar dari Akun": "ログアウト", "Atur": "設定", "/ bln": "/ 月"
    },
    ko: {
      "Beranda": "홈", "Chart": "차트", "News": "뉴스", "Calendar": "캘린더",
      "Paket": "요금제", "CS": "지원", "Profil": "프로필",
      "PENGATURAN & KEAMANAN": "설정 및 보안", "Akun & Keamanan": "계정 및 보안",
      "Bahasa": "언어", "Keluar dari Akun": "로그아웃", "Atur": "설정", "/ bln": "/ 월"
    },
    es: {
      "Beranda": "Inicio", "Chart": "Gráfico", "News": "Noticias", "Calendar": "Calendario",
      "Paket": "Planes", "CS": "Soporte", "Profil": "Perfil",
      "PENGATURAN & KEAMANAN": "AJUSTES Y SEGURIDAD", "Akun & Keamanan": "Cuenta y Seguridad",
      "Bahasa": "Idioma", "Keluar dari Akun": "Cerrar sesión", "Atur": "Configurar", "/ bln": "/ mes"
    }
  };

  const DICT_CI = Object.create(null);
  Object.keys(DICT).forEach(function (lc) {
    const ci = Object.create(null);
    Object.keys(DICT[lc]).forEach(function (k) {
      ci[k.toLowerCase().replace(/\s+/g, " ").trim()] = DICT[lc][k];
    });
    DICT_CI[lc] = ci;
  });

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
    "#gfxc-lang-active-pill", ".gfxc-lang-hub-sub", "#gfxc-lang-modal", "#gfxc-lang-status",
    "[data-gfxc-notranslate]", "[data-gfxc-lang-skip]", ".notranslate"
  ].join(",");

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
  const TECH_LOWER_SET = new Set(["rust", "python", "javascript", "tradingview", "pepperstone", "supabase", "firebase", "ctrader", "luxalgo", "passkey", "nvidia", "mfa"]);
  const USER_STOP_RE = /^(?:user|admin|guest|pengguna|trader|developer|pengembang|akun|member|owner|staff|support|sistem|system|bot|pro|vip|max|min|one|two|dev|app|web|buy|sell|new|old|hot|top|all|pay|api|log|key|gas|oil|fee|win|now|day|end|set|tab|faq|ini|itu|dan|apa|ada|mau|cek|jam|tim|via|per|non|sub|demo|test|free|live|auto|gold|nama|name)$/i;
  const COMMON_HERO_PREFIX_RE = /^(?:trader|status|berita|news|market|sinyal|signal|info|alert|peringatan|sesi|session|update|harga|price|risiko|risk|akun|account|paket|plan|error|sukses|gagal|catatan|note|jadwal|schedule|kalender|calendar|filter|mode|level|target|wallet|saldo|balance|total|server|ai|cs|live|vip|pro|basic|klasik|super\s+vip|pengaturan|keamanan|notif|notifikasi)$/i;

  const TOKEN_PASS_B = new RegExp([
    "https?:\\/\\/[^\\s<>\"')\\]]*[^\\s<>\"')\\].,;:]",
    "[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}",
    "(?:www\\.)?(?:officialzainstore|zainstore)\\.my\\.id\\b",
    "@[A-Za-z0-9_.-]*[A-Za-z0-9_]",
    "\\b(?:NVIDIA\\s+)?Nemotron(?:\\s*[\\d.]+)?(?:\\s+(?:Super|Ultra|Pro|Bolt|Nano|Flash|Turbo|Mini|Lite|\\d+B|\\d+M))*(?:\\s*&\\s*(?:Super|Ultra|Pro|Bolt|Nano|Flash|Turbo|Mini|Lite|\\d+B))?\\b",
    "\\bRust\\s+(?:Engine|Router|Worker|Core|Backend)\\b",
    "\\bPython\\s+(?:Worker|Engine|Script|Core|Backend)\\b",
    "\\b(?:GenZ\\s+FOREX|GenZ|ZainStore|Pepperstone|TradingView|Supabase|Firebase|cTrader|LuxAlgo|Passkey|JavaScript|Python|Rust|NVIDIA)\\b",
    "[+-]?\\$\\d+(?:[.,]\\d+)*(?:\\s*[KkMmBb](?![A-Za-z]))?",
    "[+-]?\\d+(?:[.,]\\d+)*%"
  ].join("|"), "gi");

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
      "|\\d+:\\d+(?:[.,]\\d+)?" +
      "|[Rr][Pp]\\.?\\s*\\d+(?:[.,]\\d+)*(?:\\s*(?:[KkMmBb]|[Rr][Bb]|[Jj][Tt])(?![A-Za-z]))?" +
      "|\\d+(?:[.,]\\d+)*\\s*(?:[Ll][Oo][Tt]|[Pp][Ii][Pp][Ss]?|[Tt][Oo][Kk][Ee][Nn][Ss]?)" +
      "|\\d+(?:[.,]\\d+)*[mM]" +
      "|" + TICKERS_RE +
    ")\\b",
    "g"
  );

  let LETTER_RE, NON_LETTER_RE;
  try {
    LETTER_RE = new RegExp("\\p{L}", "u");
    NON_LETTER_RE = new RegExp("[^\\p{L}]", "gu");
  } catch (_) {
    LETTER_RE = /[A-Za-z\u00C0-\u024F\u0400-\u04FF\u0600-\u06FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/;
    NON_LETTER_RE = /[^A-Za-z\u00C0-\u024F\u0400-\u04FF\u0600-\u06FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/g;
  }

  const origNodeMap = new WeakMap();
  const appliedNodeMap = new WeakMap();
  const origAttrMap = new WeakMap();
  const appliedAttrMap = new WeakMap();
  const memCaches = Object.create(null);
  const dirtyCaches = new Set();
  const waiters = new Map();
  const inFlightKeys = new Map();
  const queuedKeys = new Set();
  const failMap = new Map();
  const genControllers = new Map();
  const queueP1 = [];
  const queueP2 = [];
  const pendingRoots = new Set();

  let activeCode = "id";
  let langEpoch = 0;
  let runGen = 0;
  let globalInFlight = 0;
  let activeInFlight = 0;
  let circuitUntil = 0;
  let circuitTrips = 0;
  let rafPending = false;
  let hubCheckPending = false;
  let hubRetryTimer = null;
  let pumpTimer = null;
  let cacheTimer = null;
  let toastTimer = null;
  let pushedHistory = false;
  let closingBackPending = false;
  let closingBackTimer = null;
  let lastFocusedEl = null;
  let modalEl = null;
  let listEl = null;
  let searchEl = null;
  let modalTitleEl = null;
  let modalCloseEl = null;
  let emptyEl = null;

  function normWs(s) { return String(s || "").replace(/\s+/g, " ").trim(); }
  function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  function getUiStr(code) { return UI_STR[code] || (code === "id" ? UI_STR.id : UI_STR.en); }

  function getSavedLang() {
    try {
      const v = localStorage.getItem(STORE_KEY);
      if (v && LANG_MAP[v]) return v;
    } catch (_) {}
    return "id";
  }

  function clearLegacyState() {
    try {
      Object.keys(localStorage).forEach(function (k) {
        for (let i = 0; i < OLD_CACHE_PREFIXES.length; i++) {
          if (k.indexOf(OLD_CACHE_PREFIXES[i]) === 0) { localStorage.removeItem(k); break; }
        }
      });
    } catch (_) {}
  }

  function flushDirtyCaches() {
    if (cacheTimer) { clearTimeout(cacheTimer); cacheTimer = null; }
    if (dirtyCaches.size === 0) return;
    dirtyCaches.forEach(function (code) { saveCacheNow(code); });
    dirtyCaches.clear();
  }

  function clearCache() {
    failMap.clear();
    circuitUntil = 0;
    circuitTrips = 0;
    dirtyCaches.clear();
    if (cacheTimer) { clearTimeout(cacheTimer); cacheTimer = null; }
    Object.keys(memCaches).forEach(function (k) { delete memCaches[k]; });
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (k.indexOf(CACHE_PREFIX) === 0) localStorage.removeItem(k);
      });
    } catch (_) {}
  }

  function getCache(code) {
    if (memCaches[code]) return memCaches[code];
    const obj = Object.create(null);
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + code);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          Object.keys(parsed).forEach(function (k) {
            if (typeof parsed[k] === "string") obj[k] = parsed[k];
          });
        }
      }
    } catch (_) {}
    memCaches[code] = obj;
    return obj;
  }

  function saveCacheNow(code) {
    const obj = memCaches[code];
    if (!obj) return;
    const keys = Object.keys(obj);
    if (keys.length > MAX_CACHE) {
      for (let i = 0; i < keys.length - MAX_CACHE; i++) delete obj[keys[i]];
    }
    try { localStorage.setItem(CACHE_PREFIX + code, JSON.stringify(obj)); } catch (_) {}
  }

  function scheduleSaveCache(code) {
    dirtyCaches.add(code);
    if (cacheTimer) return;
    cacheTimer = setTimeout(function () {
      cacheTimer = null;
      flushDirtyCaches();
    }, 800);
  }

  function pruneFailMap(now) {
    if (failMap.size <= MAX_FAILS) return;
    failMap.forEach(function (val, key) {
      if (now >= val.until) failMap.delete(key);
    });
    while (failMap.size > MAX_FAILS) {
      const oldest = failMap.keys().next().value;
      if (oldest === undefined) break;
      failMap.delete(oldest);
    }
  }

  function markFail(qKey) {
    const now = Date.now();
    const prev = failMap.get(qKey);
    const count = prev ? prev.count + 1 : 1;
    const delay = count === 1 ? 15000 : (count === 2 ? 45000 : 180000);
    failMap.set(qKey, { count: count, until: now + delay });
    pruneFailMap(now);
    return delay;
  }

  function isInBackoff(qKey) {
    const entry = failMap.get(qKey);
    return Boolean(entry && Date.now() < entry.until);
  }

  function detectUserName() {
    try {
      const lp = window.__GF_LAST_PROFILE__;
      const n = lp ? String(lp.name || lp.displayName || lp.username || "").trim() : "";
      if (n.length >= 3 && !USER_STOP_RE.test(n)) return n;
    } catch (_) {}
    return "";
  }

  function replaceUnmasked(str, re, hold) {
    const parts = str.split(/(QXZ\d+ZXQ)/g);
    for (let i = 0; i < parts.length; i += 2) {
      const seg = parts[i];
      if (!seg) continue;
      re.lastIndex = 0;
      parts[i] = seg.replace(re, function (m, offset) {
        return hold(m, offset, seg);
      });
    }
    return parts.join("");
  }

  function maskTokens(text) {
    const tokens = [];
    function holdB(m, offset, full) {
      if (m && (m[0] === "+" || m[0] === "-") && offset > 0 && /[\d%A-Za-z]/.test(full[offset - 1])) {
        const rest = m.slice(1);
        const idx = tokens.length;
        tokens.push(rest);
        return m[0] + "QXZ" + idx + "ZXQ";
      }
      const idx = tokens.length;
      tokens.push(m);
      return "QXZ" + idx + "ZXQ";
    }
    function holdPlain(m) {
      const idx = tokens.length;
      tokens.push(m);
      return "QXZ" + idx + "ZXQ";
    }
    let masked = replaceUnmasked(text, TOKEN_PASS_B, holdB);
    const u = detectUserName();
    if (u) {
      const uRe = new RegExp("\\b" + escRe(u) + "\\b", u.length >= 4 ? "gi" : "g");
      masked = replaceUnmasked(masked, uRe, holdPlain);
    }
    masked = replaceUnmasked(masked, TOKEN_PASS_A, holdPlain);
    return { masked: masked, tokens: tokens };
  }

  function hasTranslatableLeft(masked) {
    return masked.replace(/QXZ\d+ZXQ/g, "").replace(NON_LETTER_RE, "").length >= 2;
  }

  function restoreTokens(translated, tokens, isRtl) {
    if (typeof translated !== "string") return null;
    let out = translated;
    for (let i = 0; i < tokens.length; i++) {
      const re = new RegExp("Q\\s*X\\s*Z\\s*" + i + "\\s*Z\\s*X\\s*Q", "gi");
      const m = out.match(re);
      if (!m || m.length !== 1) return null;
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
    if (!left || COMMON_HERO_PREFIX_RE.test(left)) return null;
    return { lead: m[1], name: left, sep: m[3], rest: normWs(m[4]), trail: m[5] };
  }

  function lookupLocal(code, trimmed) {
    const ci = DICT_CI[code];
    if (!ci) return null;
    const k = trimmed.toLowerCase().replace(/\s+/g, " ").trim();
    return Object.prototype.hasOwnProperty.call(ci, k) ? ci[k] : null;
  }

  function isProtectedText(trimmed) {
    if (!trimmed || trimmed.length < 2 || !LETTER_RE.test(trimmed)) return true;
    if (/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(trimmed)) return true;
    if (/^https?:\/\/\S+$/i.test(trimmed)) return true;
    if (FX_CONCAT_FULL_RE.test(trimmed)) return true;
    if (/^(?:TP[1-5]|SL[1-5])$/.test(trimmed)) return true;
    if (/^@[\w.-]+$/.test(trimmed)) return true;
    if (/^rp\.?\s*\d+(?:[.,]\d+)*(?:\s*(?:[kmb]|rb|jt))?$/i.test(trimmed)) return true;
    if (TICKER_SET.has(trimmed) || TECH_LOWER_SET.has(trimmed.toLowerCase())) return true;
    return false;
  }

  function isSkippedEl(el) {
    if (!el) return true;
    if (SKIP_TEXT_TAGS[el.tagName]) return true;
    return Boolean(el.closest && el.closest(PROTECT_SEL));
  }

  function isAttrSkippedEl(el) {
    if (!el) return true;
    if (SKIP_ATTR_TAGS[el.tagName]) return true;
    return Boolean(el.closest && el.closest(PROTECT_SEL));
  }

  function writeTextNode(node, val, ariaEl, titleCode) {
    if (!node || !node.parentElement) return;
    if (node.nodeValue !== val) {
      appliedNodeMap.set(node, val);
      node.nodeValue = val;
      node.parentElement.setAttribute("data-gfxc-tn", "1");
    }
    if (ariaEl && ariaEl.setAttribute) ariaEl.setAttribute("aria-label", val);
    if (titleCode) node.parentElement.setAttribute("data-gfxc-lang-title-code", titleCode);
  }

  function writeAttr(el, attr, val) {
    if (!el || isAttrSkippedEl(el) || el.getAttribute(attr) === val) return;
    let map = appliedAttrMap.get(el);
    if (!map) { map = Object.create(null); appliedAttrMap.set(el, map); }
    map[attr] = val;
    el.setAttribute(attr, val);
    el.setAttribute("data-gfxc-attr-tn", "1");
  }

  function restoreAllOriginals() {
    langEpoch++;
    if (typeof document === "undefined" || !document.body) return;
    const tEls = document.querySelectorAll('[data-gfxc-tn="1"]');
    for (let i = 0; i < tEls.length; i++) {
      const el = tEls[i];
      const children = el.childNodes;
      for (let j = 0; j < children.length; j++) {
        const n = children[j];
        if (n.nodeType === 3) {
          const rec = origNodeMap.get(n);
          if (rec && appliedNodeMap.has(n)) {
            if (n.nodeValue === appliedNodeMap.get(n) && n.nodeValue !== rec.text) {
              n.nodeValue = rec.text;
            }
          }
          appliedNodeMap.delete(n);
          origNodeMap.delete(n);
        }
      }
      el.removeAttribute("data-gfxc-tn");
    }
    const aEls = document.querySelectorAll('[data-gfxc-attr-tn="1"]');
    for (let i = 0; i < aEls.length; i++) {
      const el = aEls[i];
      const om = origAttrMap.get(el);
      const am = appliedAttrMap.get(el);
      if (om && am) {
        Object.keys(am).forEach(function (attr) {
          if (el.getAttribute(attr) === am[attr] && om[attr] !== undefined) {
            el.setAttribute(attr, om[attr].val);
          }
        });
      }
      appliedAttrMap.delete(el);
      origAttrMap.delete(el);
      el.removeAttribute("data-gfxc-attr-tn");
    }
  }

  function scheduleHubRetry(code, delayMs) {
    if (hubRetryTimer || activeCode !== code || code === "id") return;
    if (Object.prototype.hasOwnProperty.call(HUB_TITLE, code)) return;
    const now = Date.now();
    const wait = Math.max(delayMs || 15250, circuitUntil > now ? (circuitUntil - now + 300) : 0);
    hubRetryTimer = setTimeout(function () {
      hubRetryTimer = null;
      if (activeCode === code) updateHubUI();
    }, wait);
  }

  function hasHubWaiter(qKey, code) {
    const arr = waiters.get(qKey);
    if (!arr) return false;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].titleCode === code) return true;
    }
    return false;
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
      if (w.type === "attr") writeAttr(w.node, w.attr, val);
      else if (w.hero) writeTextNode(w.node, w.hero.lead + w.hero.name + w.hero.sep + val + w.hero.trail, w.ariaEl, w.titleCode);
      else writeTextNode(w.node, w.lead + val + w.trail, w.ariaEl, w.titleCode);
    }
  }

  function fetchSingle(sl, tl, maskedText, gen) {
    const ac = typeof AbortController === "function" ? new AbortController() : null;
    let set = genControllers.get(gen);
    if (!set && ac) { set = new Set(); genControllers.set(gen, set); }
    if (ac && set) set.add(ac);
    const tm = ac ? setTimeout(function () { ac.abort(); }, 6500) : null;
    const url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=" +
      encodeURIComponent(sl) + "&tl=" + encodeURIComponent(tl) + "&dt=t&q=" + encodeURIComponent(maskedText);
    return fetch(url, ac ? { signal: ac.signal } : undefined)
      .then(function (r) {
        if (!r.ok) {
          const err = new Error("HTTP " + r.status);
          err.status = r.status;
          throw err;
        }
        return r.json();
      })
      .then(function (data) {
        if (!Array.isArray(data) || !Array.isArray(data[0])) throw new Error("Bad gtx");
        return data[0].map(function (seg) { return seg && typeof seg[0] === "string" ? seg[0] : ""; }).join("");
      })
      .finally(function () {
        if (tm) clearTimeout(tm);
        if (ac && set) {
          set.delete(ac);
          if (set.size === 0) genControllers.delete(gen);
        }
      });
  }

  function schedulePump(delay) {
    if (pumpTimer || activeCode === "id") return;
    if (queueP1.length === 0 && queueP2.length === 0) return;
    pumpTimer = setTimeout(pumpQueue, Math.max(30, delay || 30));
  }

  function pumpQueue() {
    if (pumpTimer) { clearTimeout(pumpTimer); pumpTimer = null; }
    if (activeCode === "id") return;
    const now = Date.now();
    if (now < circuitUntil) {
      schedulePump(circuitUntil - now + 150);
      return;
    }
    const maxConc = queueP1.length > 0 ? 4 : 2;
    while (activeInFlight < maxConc && globalInFlight < 6) {
      if (Date.now() < circuitUntil) {
        schedulePump(circuitUntil - Date.now() + 150);
        break;
      }
      const item = queueP1.length ? queueP1.shift() : (queueP2.length ? queueP2.shift() : null);
      if (!item) break;
      queuedKeys.delete(item.qKey);
      if (isInBackoff(item.qKey)) { waiters.delete(item.qKey); continue; }
      const myGen = runGen;
      globalInFlight++;
      activeInFlight++;
      inFlightKeys.set(item.qKey, myGen);
      fetchSingle(item.sl, item.tl, item.masked, myGen)
        .then(function (rawOut) {
          if (myGen !== runGen || item.code !== activeCode) return;
          circuitTrips = 0;
          circuitUntil = 0;
          const cleanOut = String(rawOut || "").trim();
          if (!cleanOut || restoreTokens(cleanOut, item.tokens, item.isRtl) === null) {
            const needHubRetry = hasHubWaiter(item.qKey, item.code);
            const delay = markFail(item.qKey);
            waiters.delete(item.qKey);
            if (needHubRetry) scheduleHubRetry(item.code, delay + 250);
            return;
          }
          failMap.delete(item.qKey);
          const cache = getCache(item.code);
          cache[item.cKey] = cleanOut;
          scheduleSaveCache(item.code);
          flushWaiters(item.qKey, cleanOut, item.tokens, item.isRtl);
        })
        .catch(function (err) {
          if (myGen === runGen) {
            const needHubRetry = hasHubWaiter(item.qKey, item.code);
            waiters.delete(item.qKey);
            if (!err || err.name !== "AbortError") {
              if (err && (err.status === 429 || err.status === 503)) {
                circuitTrips++;
                const cd = Math.min(120000, 45000 * circuitTrips);
                circuitUntil = Date.now() + cd;
                markFail(item.qKey);
                if (needHubRetry) scheduleHubRetry(item.code, cd + 300);
                schedulePump(cd + 150);
              } else {
                const delay = markFail(item.qKey);
                if (needHubRetry) scheduleHubRetry(item.code, delay + 250);
              }
            }
          }
        })
        .finally(function () {
          globalInFlight = Math.max(0, globalInFlight - 1);
          if (inFlightKeys.get(item.qKey) === myGen) inFlightKeys.delete(item.qKey);
          if (myGen === runGen) activeInFlight = Math.max(0, activeInFlight - 1);
          schedulePump(30);
        });
    }
  }

  function applyOrQueue(raw, el, waiterBase, code, priority) {
    const trimmed = normWs(raw);
    if (!trimmed || code === "id") return;
    const info = LANG_MAP[code] || LANG_MAP.id;
    const loc = lookupLocal(code, trimmed);
    if (loc !== null) {
      if (waiterBase.type === "attr") writeAttr(waiterBase.node, waiterBase.attr, loc);
      else if (waiterBase.hero) writeTextNode(waiterBase.node, waiterBase.hero.lead + waiterBase.hero.name + waiterBase.hero.sep + loc + waiterBase.hero.trail, waiterBase.ariaEl, waiterBase.titleCode);
      else writeTextNode(waiterBase.node, waiterBase.lead + loc + waiterBase.trail, waiterBase.ariaEl, waiterBase.titleCode);
      return;
    }
    if (isProtectedText(trimmed)) return;
    const maskedObj = maskTokens(trimmed);
    if (!hasTranslatableLeft(maskedObj.masked)) return;
    const cKey = "auto::" + maskedObj.masked;
    const qKey = code + "|" + cKey;
    if (isInBackoff(qKey)) {
      if (waiterBase.titleCode === code) {
        const entry = failMap.get(qKey);
        scheduleHubRetry(code, entry ? Math.max(250, entry.until - Date.now() + 250) : 15250);
      }
      return;
    }
    const cache = getCache(code);
    if (Object.prototype.hasOwnProperty.call(cache, cKey)) {
      const restored = restoreTokens(cache[cKey], maskedObj.tokens, Boolean(info.rtl));
      if (restored !== null) {
        if (waiterBase.type === "attr") writeAttr(waiterBase.node, waiterBase.attr, restored);
        else if (waiterBase.hero) writeTextNode(waiterBase.node, waiterBase.hero.lead + waiterBase.hero.name + waiterBase.hero.sep + restored + waiterBase.hero.trail, waiterBase.ariaEl, waiterBase.titleCode);
        else writeTextNode(waiterBase.node, waiterBase.lead + restored + waiterBase.trail, waiterBase.ariaEl, waiterBase.titleCode);
        return;
      }
    }
    let arr = waiters.get(qKey);
    if (!arr) { arr = []; waiters.set(qKey, arr); }
    let exists = false;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].node === waiterBase.node && arr[i].type === waiterBase.type && arr[i].attr === waiterBase.attr) {
        arr[i] = waiterBase;
        exists = true;
        break;
      }
    }
    if (!exists) arr.push(waiterBase);
    if (!queuedKeys.has(qKey) && inFlightKeys.get(qKey) !== runGen) {
      queuedKeys.add(qKey);
      const item = {
        code: code, sl: "auto", tl: API_CODE[code] || code, cKey: cKey, qKey: qKey,
        masked: maskedObj.masked, tokens: maskedObj.tokens, isRtl: Boolean(info.rtl)
      };
      if (priority === 1) queueP1.push(item); else queueP2.push(item);
      pumpQueue();
    }
  }

  function scanElAttrs(el, code, forceP1) {
    if (!el || el.nodeType !== 1 || isAttrSkippedEl(el)) return;
    for (let i = 0; i < ATTR_LIST.length; i++) {
      const attr = ATTR_LIST[i];
      const cur = el.getAttribute(attr);
      if (!cur) continue;
      const am = appliedAttrMap.get(el);
      if (am && am[attr] === cur) continue;
      let om = origAttrMap.get(el);
      if (!om) { om = Object.create(null); origAttrMap.set(el, om); }
      const rec = om[attr];
      if (!rec || rec.epoch !== langEpoch || (am && am[attr] !== undefined && cur !== am[attr])) {
        om[attr] = { val: cur, epoch: langEpoch };
      }
      applyOrQueue(om[attr].val, el, { type: "attr", node: el, attr: attr }, code, forceP1 ? 1 : 2);
    }
  }

  function handleTextNode(node, code, forceP1) {
    if (!node || !node.parentElement || isSkippedEl(node.parentElement)) return;
    const raw = String(node.nodeValue || "");
    const prevApplied = appliedNodeMap.get(node);
    if (prevApplied !== undefined && raw === prevApplied) return;
    let rec = origNodeMap.get(node);
    if (!rec || rec.epoch !== langEpoch || (prevApplied !== undefined && raw !== prevApplied)) {
      rec = { text: raw, epoch: langEpoch };
      origNodeMap.set(node, rec);
    }
    const orig = rec.text;
    const prio = forceP1 ? 1 : 2;
    const hs = splitHeroTitle(orig);
    if (hs) {
      applyOrQueue(hs.rest, node.parentElement, { type: "text", node: node, hero: hs, lead: "", trail: "" }, code, prio);
      return;
    }
    const lead = (orig.match(/^\s*/) || [""])[0];
    const trail = (orig.match(/\s*$/) || [""])[0];
    applyOrQueue(orig, node.parentElement, { type: "text", node: node, lead: lead, trail: trail }, code, prio);
  }

  function scanRoot(root, code, forceP1) {
    if (!root || code === "id") return;
    if (root.nodeType === 3) { handleTextNode(root, code, forceP1); return; }
    if (root.nodeType !== 1 || !root.querySelectorAll) return;
    scanElAttrs(root, code, forceP1);
    const attrEls = root.querySelectorAll(ATTR_SEL);
    for (let i = 0; i < attrEls.length; i++) scanElAttrs(attrEls[i], code, forceP1);
    if (isSkippedEl(root)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) handleTextNode(node, code, forceP1);
  }

  /* === UI: CSS RINGAN & ADAPTIF + HUB ROW SYNC + BOTTOM SHEET 64 BAHASA === */
  function isLightTheme() {
    try {
      const de = document.documentElement;
      const b = document.body;
      const dt = String((de && de.getAttribute("data-theme")) || (b && b.getAttribute("data-theme")) || "").toLowerCase();
      if (dt === "light" || dt === "day" || dt === "white") return true;
      if (dt === "dark" || dt === "night" || dt === "aurora" || dt === "cyber") return false;
      if ((de && (de.classList.contains("light") || de.classList.contains("theme-light"))) ||
          (b && (b.classList.contains("light") || b.classList.contains("theme-light")))) return true;
      if (b && typeof window.getComputedStyle === "function") {
        const bg = String(window.getComputedStyle(b).backgroundColor || "");
        const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/);
        if (m && (m[4] === undefined || parseFloat(m[4]) > 0.2)) {
          return (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) / 255 > 0.62;
        }
      }
    } catch (_) {}
    return false;
  }

  function ensureStyle() {
    if (typeof document === "undefined" || !document.head) return;
    if (document.getElementById("gfxc-lang-v48-style")) return;
    const st = document.createElement("style");
    st.id = "gfxc-lang-v48-style";
    st.textContent = [
      ".gfxc-lang-hub-row{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;}",
      ".gfxc-lang-hub-row .gfxc-lang-hub-title{display:block;}",
      "body.gfxc-lang-modal-open{overflow:hidden !important;}",
      "#gfxc-lang-modal{--lm-bg:#12151c;--lm-surface:rgba(255,255,255,0.03);--lm-border:rgba(255,255,255,0.09);--lm-fg:#f3f4f6;--lm-muted:#9ca3af;--lm-input:#0b0d12;--lm-accent:#d4af37;--lm-accent-bg:rgba(212,175,55,0.13);--lm-accent-bd:rgba(212,175,55,0.55);--lm-check-fg:#111318;--lm-scrim:rgba(5,6,10,0.74);position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;background:var(--lm-scrim);opacity:0;pointer-events:none;transition:opacity 0.18s ease;}",
      "#gfxc-lang-modal.is-light{--lm-bg:#ffffff;--lm-surface:rgba(15,23,42,0.03);--lm-border:rgba(15,23,42,0.1);--lm-fg:#0f172a;--lm-muted:#475569;--lm-input:#f1f5f9;--lm-accent:#b08a18;--lm-accent-bg:rgba(212,175,55,0.14);--lm-accent-bd:rgba(176,138,24,0.55);--lm-check-fg:#ffffff;--lm-scrim:rgba(15,23,42,0.44);}",
      "#gfxc-lang-modal.is-open{opacity:1;pointer-events:auto;}",
      "#gfxc-lang-modal .gfxc-lm-sheet{width:100%;max-width:520px;max-height:82vh;max-height:82dvh;display:flex;flex-direction:column;background:var(--lm-bg);color:var(--lm-fg);border:1px solid var(--lm-border);border-bottom:none;border-radius:20px 20px 0 0;box-shadow:0 -14px 40px rgba(0,0,0,0.42);transform:translateY(24px);transition:transform 0.22s cubic-bezier(0.22,1,0.36,1);overflow:hidden;padding-bottom:env(safe-area-inset-bottom,12px);}",
      "#gfxc-lang-modal.is-open .gfxc-lm-sheet{transform:translateY(0);}",
      "#gfxc-lang-modal .gfxc-lm-grip{width:38px;height:4px;border-radius:99px;background:var(--lm-border);margin:10px auto 4px;flex-shrink:0;}",
      "#gfxc-lang-modal .gfxc-lm-head{display:flex;align-items:center;justify-content:space-between;padding:8px 18px 12px;border-bottom:1px solid var(--lm-border);flex-shrink:0;}",
      "#gfxc-lang-modal .gfxc-lm-title{font-size:16px;font-weight:700;letter-spacing:-0.01em;color:var(--lm-fg);outline:none;}",
      "#gfxc-lang-modal .gfxc-lm-close{appearance:none;border:1px solid var(--lm-border);background:var(--lm-surface);color:var(--lm-fg);font-size:13px;font-weight:600;border-radius:10px;padding:6px 12px;cursor:pointer;min-height:34px;touch-action:manipulation;}",
      "#gfxc-lang-modal .gfxc-lm-close:active{opacity:0.75;}",
      "#gfxc-lang-modal .gfxc-lm-search-wrap{padding:12px 16px 8px;flex-shrink:0;}",
      "#gfxc-lang-modal .gfxc-lm-search{width:100%;box-sizing:border-box;background:var(--lm-input);color:var(--lm-fg);border:1px solid var(--lm-border);border-radius:12px;padding:11px 14px;font-size:16px;outline:none;transition:border-color 0.15s ease;}",
      "#gfxc-lang-modal .gfxc-lm-search:focus{border-color:var(--lm-accent);}",
      "#gfxc-lang-modal .gfxc-lm-search::placeholder{color:var(--lm-muted);}",
      "#gfxc-lang-modal .gfxc-lm-list{flex:1 1 auto;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:6px 12px 14px;display:flex;flex-direction:column;gap:6px;}",
      "#gfxc-lang-modal .gfxc-lm-item{width:100%;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:50px;padding:10px 14px;border-radius:12px;border:1px solid var(--lm-border);background:var(--lm-surface);color:var(--lm-fg);text-align:left;cursor:pointer;touch-action:manipulation;transition:background 0.12s ease,border-color 0.12s ease;}",
      "#gfxc-lang-modal .gfxc-lm-item:active{opacity:0.82;}",
      "#gfxc-lang-modal .gfxc-lm-item:focus-visible{outline:2px solid var(--lm-accent);outline-offset:-2px;}",
      "#gfxc-lang-modal .gfxc-lm-item.is-active{background:var(--lm-accent-bg);border-color:var(--lm-accent-bd);}",
      "#gfxc-lang-modal .gfxc-lm-item-txt{display:flex;flex-direction:column;min-width:0;gap:2px;}",
      "#gfxc-lang-modal .gfxc-lm-native{font-size:14.5px;font-weight:600;color:var(--lm-fg);line-height:1.25;}",
      "#gfxc-lang-modal .gfxc-lm-sub{font-size:12px;color:var(--lm-muted);line-height:1.2;}",
      "#gfxc-lang-modal .gfxc-lm-check{width:22px;height:22px;border-radius:99px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;flex-shrink:0;color:var(--lm-check-fg);background:var(--lm-accent);opacity:0;}",
      "#gfxc-lang-modal .gfxc-lm-item.is-active .gfxc-lm-check{opacity:1;}",
      "#gfxc-lang-modal .gfxc-lm-empty{padding:28px 16px;text-align:center;color:var(--lm-muted);font-size:13.5px;display:none;}",
      "#gfxc-lang-modal.is-rtl .gfxc-lm-sheet{direction:rtl;text-align:right;}",
      "#gfxc-lang-modal.is-rtl .gfxc-lm-item{text-align:right;}",
      "#gfxc-lang-status{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom,0px));max-width:calc(100vw - 32px);overflow:hidden;text-overflow:ellipsis;transform:translateX(-50%) translateY(10px);z-index:2147483001;background:#161a23;color:#f3f4f6;border:1px solid rgba(212,175,55,0.48);border-radius:999px;padding:8px 16px;font-size:12.5px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,0.42);opacity:0;pointer-events:none;transition:opacity 0.18s ease,transform 0.18s ease;white-space:nowrap;}",
      "#gfxc-lang-status.is-light{background:#ffffff;color:#0f172a;border-color:rgba(176,138,24,0.55);box-shadow:0 8px 24px rgba(15,23,42,0.16);}",
      "#gfxc-lang-status.is-show{opacity:1;transform:translateX(-50%) translateY(0);}"
    ].join("");
    document.head.appendChild(st);
  }

  function updateHubUI() {
    if (typeof document === "undefined" || !document.body) return;
    ensureStyle();
    const row = document.querySelector(HUB_SEL);
    if (!row) return;
    const info = LANG_MAP[activeCode] || LANG_MAP.id;
    const pill = (row.querySelector && row.querySelector("#gfxc-lang-active-pill")) || document.getElementById("gfxc-lang-active-pill");
    if (pill && pill.textContent !== info.short) pill.textContent = info.short;
    if (pill) pill.setAttribute("data-gfxc-lang-skip", "1");

    if (row.tagName !== "BUTTON" && row.tagName !== "A") {
      if (row.getAttribute("role") !== "button") row.setAttribute("role", "button");
      if (row.getAttribute("tabindex") !== "0") row.setAttribute("tabindex", "0");
    }
    if (row.getAttribute("aria-haspopup") !== "dialog") row.setAttribute("aria-haspopup", "dialog");

    const titleEl = row.querySelector ? row.querySelector('.gfxc-lang-hub-title, [data-gfxc-lang-title="1"]') : null;
    if (!titleEl) return;
    titleEl.setAttribute("data-gfxc-lang-skip", "1");
    if (Object.prototype.hasOwnProperty.call(HUB_TITLE, activeCode)) {
      const label = HUB_TITLE[activeCode];
      if (titleEl.textContent !== label) titleEl.textContent = label;
      titleEl.setAttribute("data-gfxc-lang-title-code", activeCode);
      if (row.getAttribute("aria-label") !== label) row.setAttribute("aria-label", label);
    } else {
      const curState = titleEl.getAttribute("data-gfxc-lang-title-code");
      if (curState !== activeCode) {
        if (curState !== activeCode + ":pending") {
          titleEl.setAttribute("data-gfxc-lang-title-code", activeCode + ":pending");
          titleEl.textContent = "Bahasa";
          if (row.getAttribute("aria-label") !== "Bahasa") row.setAttribute("aria-label", "Bahasa");
        }
        const tn = titleEl.firstChild;
        if (tn && tn.nodeType === 3) {
          applyOrQueue("Bahasa", titleEl, { type: "text", node: tn, lead: "", trail: "", ariaEl: row, titleCode: activeCode }, activeCode, 1);
        }
      }
    }
  }

  function scheduleMutationWork(root, isHub) {
    if (isHub) hubCheckPending = true;
    if (root && activeCode !== "id") pendingRoots.add(root);
    if (!hubCheckPending && pendingRoots.size === 0) return;
    if (rafPending) return;
    rafPending = true;
    const run = function () {
      rafPending = false;
      if (hubCheckPending) {
        hubCheckPending = false;
        updateHubUI();
      }
      if (activeCode !== "id" && pendingRoots.size > 0) {
        const roots = Array.from(pendingRoots);
        pendingRoots.clear();
        for (let i = 0; i < roots.length; i++) scanRoot(roots[i], activeCode, true);
      } else {
        pendingRoots.clear();
      }
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
    else setTimeout(run, 16);
  }

  function showToast(text) {
    if (typeof document === "undefined" || !document.body) return;
    ensureStyle();
    let el = document.getElementById("gfxc-lang-status");
    if (!el) {
      el = document.createElement("div");
      el.id = "gfxc-lang-status";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.classList.toggle("is-light", isLightTheme());
    el.textContent = text;
    el.classList.add("is-show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("is-show"); }, 1650);
  }

  function renderLangList(query) {
    if (!listEl) return;
    const q = normWs(query).toLowerCase();
    const frag = document.createDocumentFragment();
    let shown = 0;
    for (let i = 0; i < LANGS.length; i++) {
      const l = LANGS[i];
      if (q) {
        const hay = (l.native + " " + l.idLabel + " " + l.short + " " + l.code).toLowerCase();
        if (hay.indexOf(q) === -1) continue;
      }
      shown++;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gfxc-lm-item" + (l.code === activeCode ? " is-active" : "");
      btn.setAttribute("data-code", l.code);
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", l.code === activeCode ? "true" : "false");

      const txt = document.createElement("span");
      txt.className = "gfxc-lm-item-txt";
      const nat = document.createElement("span");
      nat.className = "gfxc-lm-native";
      nat.textContent = l.native;
      txt.appendChild(nat);
      if (l.idLabel && l.idLabel !== l.native) {
        const sub = document.createElement("span");
        sub.className = "gfxc-lm-sub";
        sub.textContent = l.idLabel;
        txt.appendChild(sub);
      }

      const chk = document.createElement("span");
      chk.className = "gfxc-lm-check";
      chk.textContent = "✓";

      btn.appendChild(txt);
      btn.appendChild(chk);
      frag.appendChild(btn);
    }
    listEl.innerHTML = "";
    listEl.appendChild(frag);
    if (emptyEl) emptyEl.style.display = shown === 0 ? "block" : "none";
  }

  function ensureModal() {
    if (modalEl && modalEl.isConnected) return modalEl;
    if (typeof document === "undefined" || !document.body) return null;
    ensureStyle();
    const wrap = document.createElement("div");
    wrap.id = "gfxc-lang-modal";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-hidden", "true");

    const sheet = document.createElement("div");
    sheet.className = "gfxc-lm-sheet";

    const grip = document.createElement("div");
    grip.className = "gfxc-lm-grip";

    const head = document.createElement("div");
    head.className = "gfxc-lm-head";
    modalTitleEl = document.createElement("div");
    modalTitleEl.className = "gfxc-lm-title";
    modalTitleEl.setAttribute("tabindex", "-1");
    modalCloseEl = document.createElement("button");
    modalCloseEl.type = "button";
    modalCloseEl.className = "gfxc-lm-close";
    modalCloseEl.addEventListener("click", function (e) { e.preventDefault(); closeModal(false); });
    head.appendChild(modalTitleEl);
    head.appendChild(modalCloseEl);

    const sw = document.createElement("div");
    sw.className = "gfxc-lm-search-wrap";
    searchEl = document.createElement("input");
    searchEl.type = "search";
    searchEl.className = "gfxc-lm-search";
    searchEl.autocomplete = "off";
    searchEl.spellcheck = false;
    searchEl.addEventListener("input", function () { renderLangList(searchEl.value); });
    sw.appendChild(searchEl);

    listEl = document.createElement("div");
    listEl.className = "gfxc-lm-list";
    listEl.setAttribute("role", "listbox");
    listEl.addEventListener("click", function (e) {
      const target = e.target && e.target.nodeType === 1 ? e.target : (e.target && e.target.parentElement ? e.target.parentElement : null);
      const item = target && target.closest ? target.closest(".gfxc-lm-item") : null;
      if (!item) return;
      const code = item.getAttribute("data-code");
      if (code && LANG_MAP[code]) {
        switchLang(code);
        closeModal(false);
        showToast(LANG_MAP[code].native);
      }
    });

    emptyEl = document.createElement("div");
    emptyEl.className = "gfxc-lm-empty";

    sheet.appendChild(grip);
    sheet.appendChild(head);
    sheet.appendChild(sw);
    sheet.appendChild(listEl);
    sheet.appendChild(emptyEl);
    wrap.appendChild(sheet);

    wrap.addEventListener("click", function (e) {
      if (e.target === wrap) closeModal(false);
    });

    document.body.appendChild(wrap);
    modalEl = wrap;
    return modalEl;
  }

  function pushModalHistory() {
    if (typeof history === "undefined" || typeof history.pushState !== "function") return;
    try {
      const nextState = Object.assign(
        {},
        history.state && typeof history.state === "object" ? history.state : null,
        { gfxcLangModal: 1 }
      );
      history.pushState(nextState, "");
      pushedHistory = true;
    } catch (_) {}
  }

  function openModal() {
    const m = ensureModal();
    if (!m) return;
    const wasOpen = m.classList.contains("is-open");
    if (!wasOpen) lastFocusedEl = document.activeElement || null;
    const ui = getUiStr(activeCode);
    const info = LANG_MAP[activeCode] || LANG_MAP.id;
    m.classList.toggle("is-rtl", Boolean(info.rtl));
    m.classList.toggle("is-light", isLightTheme());
    if (modalTitleEl) modalTitleEl.textContent = ui.title;
    if (modalCloseEl) modalCloseEl.textContent = ui.close;
    if (searchEl) {
      searchEl.placeholder = ui.search;
      searchEl.value = "";
    }
    if (emptyEl) emptyEl.textContent = ui.empty;
    renderLangList("");
    m.classList.add("is-open");
    m.setAttribute("aria-hidden", "false");
    document.body.classList.add("gfxc-lang-modal-open");
    if (!wasOpen && !closingBackPending) {
      pushModalHistory();
    }
    if (modalTitleEl && typeof modalTitleEl.focus === "function") {
      try { modalTitleEl.focus(); } catch (_) {}
    }
  }

  function closeModal(fromPopstate) {
    if (!modalEl) return;
    const wasOpen = modalEl.classList.contains("is-open");
    modalEl.classList.remove("is-open");
    modalEl.setAttribute("aria-hidden", "true");
    if (typeof document !== "undefined" && document.body) {
      document.body.classList.remove("gfxc-lang-modal-open");
    }
    if (fromPopstate) {
      pushedHistory = false;
    } else if (wasOpen && pushedHistory && typeof history !== "undefined" && history.state && history.state.gfxcLangModal === 1) {
      pushedHistory = false;
      closingBackPending = true;
      if (closingBackTimer) clearTimeout(closingBackTimer);
      closingBackTimer = setTimeout(function () {
        closingBackPending = false;
        closingBackTimer = null;
        if (modalEl && modalEl.classList.contains("is-open") && !pushedHistory) {
          pushModalHistory();
        }
      }, 350);
      try { history.back(); } catch (_) {
        closingBackPending = false;
        if (closingBackTimer) { clearTimeout(closingBackTimer); closingBackTimer = null; }
      }
    }
    if (wasOpen && lastFocusedEl && lastFocusedEl.isConnected && typeof lastFocusedEl.focus === "function") {
      try { lastFocusedEl.focus(); } catch (_) {}
    }
    lastFocusedEl = null;
  }

  function toggleModal() {
    if (modalEl && modalEl.classList.contains("is-open")) closeModal(false);
    else openModal();
  }

  function switchLang(code) {
    const info = LANG_MAP[code] || LANG_MAP.id;
    const set = genControllers.get(runGen);
    if (set) { set.forEach(function (ac) { try { ac.abort(); } catch (_) {} }); genControllers.delete(runGen); }
    runGen++;
    activeInFlight = 0;
    if (pumpTimer) { clearTimeout(pumpTimer); pumpTimer = null; }
    if (hubRetryTimer) { clearTimeout(hubRetryTimer); hubRetryTimer = null; }
    queueP1.length = 0; queueP2.length = 0; queuedKeys.clear(); waiters.clear();
    activeCode = info.code;
    try { localStorage.setItem(STORE_KEY, activeCode); } catch (_) {}
    if (typeof document !== "undefined" && document.documentElement) {
      document.documentElement.lang = activeCode;
      document.documentElement.classList.toggle("gfxc-lang-rtl", Boolean(info.rtl));
    }
    restoreAllOriginals();
    updateHubUI();
    if (activeCode !== "id" && typeof document !== "undefined" && document.body) {
      scanRoot(document.body, activeCode, false);
    }
  }

  function nodeHasHubRow(node) {
    if (!node || node.nodeType !== 1) return false;
    if (node.matches && node.matches(HUB_SEL)) return true;
    return Boolean(node.querySelector && node.querySelector(HUB_SEL));
  }

  clearLegacyState();
  activeCode = getSavedLang();

  if (typeof document !== "undefined") {
    const initUI = function () {
      ensureStyle();
      updateHubUI();
      if (activeCode !== "id" && document.body) {
        if (document.documentElement) {
          document.documentElement.lang = activeCode;
          document.documentElement.classList.toggle("gfxc-lang-rtl", Boolean((LANG_MAP[activeCode] || LANG_MAP.id).rtl));
        }
        scanRoot(document.body, activeCode, false);
      }
      if (document.body && typeof MutationObserver === "function") {
        const mo = new MutationObserver(function (muts) {
          let sawHub = false;
          for (let i = 0; i < muts.length; i++) {
            const m = muts[i];
            if (m.type === "childList" && m.addedNodes) {
              for (let j = 0; j < m.addedNodes.length; j++) {
                const an = m.addedNodes[j];
                if (!sawHub && nodeHasHubRow(an)) sawHub = true;
                if (activeCode !== "id") pendingRoots.add(an);
              }
            } else if (m.type === "characterData" && activeCode !== "id") {
              pendingRoots.add(m.target);
            }
          }
          scheduleMutationWork(null, sawHub);
        });
        mo.observe(document.body, { childList: true, subtree: true, characterData: true });
      }
    };

    document.addEventListener("click", function (e) {
      const el = e.target && e.target.nodeType === 1 ? e.target : (e.target && e.target.parentElement ? e.target.parentElement : null);
      if (!el || (el.closest && el.closest("#gfxc-lang-modal"))) return;
      const row = el.closest ? el.closest(HUB_SEL) : null;
      if (row) {
        e.preventDefault();
        openModal();
      }
    }, true);

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && modalEl && modalEl.classList.contains("is-open")) {
        e.preventDefault();
        closeModal(false);
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        const el = e.target && e.target.nodeType === 1 ? e.target : null;
        if (el && el.tagName !== "BUTTON" && el.tagName !== "A" && el.closest && el.closest(HUB_SEL)) {
          e.preventDefault();
          openModal();
        }
      }
    }, true);

    if (typeof window.addEventListener === "function") {
      window.addEventListener("popstate", function (e) {
        if (closingBackPending) {
          closingBackPending = false;
          if (closingBackTimer) { clearTimeout(closingBackTimer); closingBackTimer = null; }
          if (e && e.stopImmediatePropagation) e.stopImmediatePropagation();
          if (modalEl && modalEl.classList.contains("is-open")) {
            pushModalHistory();
          }
          return;
        }
        if (modalEl && modalEl.classList.contains("is-open")) {
          if (e && e.stopImmediatePropagation) e.stopImmediatePropagation();
          closeModal(true);
        }
      }, true);
      window.addEventListener("pagehide", flushDirtyCaches);
      document.addEventListener("visibilitychange", function () {
        if (document.visibilityState === "hidden") flushDirtyCaches();
      });
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initUI, { once: true });
    } else {
      initUI();
    }
  }

  window.GFXCAppLang = {
    version: "4.8.0",
    get: function () { return activeCode; },
    set: function (code) { if (LANG_MAP[code]) switchLang(code); },
    list: function () { return LANGS.slice(); },
    open: openModal,
    close: function () { closeModal(false); },
    toggle: toggleModal,
    clearCache: clearCache,
    flushCache: flushDirtyCaches,
    refreshUI: updateHubUI,
    stats: function () {
      return {
        lang: activeCode,
        p1: queueP1.length,
        p2: queueP2.length,
        inFlight: activeInFlight,
        globalInFlight: globalInFlight,
        fails: failMap.size,
        circuitOpen: Date.now() < circuitUntil,
        epoch: langEpoch
      };
    },
    _diag: {
      maskTokens: maskTokens,
      restoreTokens: restoreTokens,
      splitHeroTitle: splitHeroTitle,
      hasTranslatableLeft: hasTranslatableLeft,
      isProtectedText: isProtectedText,
      isLightTheme: isLightTheme
    }
  };
})();
