/* === GFXC_HYBRID_LANG_ENGINE_V4_4 ===
 * Universal Direct Translation Engine V4.4 (64 bahasa, 0 token AI)
 * - Zero-nesting locker (PASS_B -> uRe -> PASS_A via replaceUnmasked)
 * - Generational AbortController + safe queue drain (tanpa race condition)
 * - Batched MutationObserver via requestAnimationFrame (lebih ringan di HP)
 * - Cache guard + purge v3_/v31_/v4_/v41_/v42_/v43_ -> v44_
 */
(function () {
  if (typeof window === "undefined" || window.__gfxcLangV45Ready) return;
  window.__gfxcLangV45Ready = true;

  const STORE_KEY = "gfxc_app_lang";
  const CACHE_PREFIX = "gfxc_tr_v45_";
  const OLD_CACHE_PREFIXES = [
    "gfxc_tr_v3_", "gfxc_tr_v31_", "gfxc_tr_v4_",
    "gfxc_tr_v41_", "gfxc_tr_v42_", "gfxc_tr_v43_", "gfxc_tr_v44_"
  ];
  const MAX_CACHE = 1500;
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

  const DICT = {
    en: {
      "Beranda": "Home", "Chart": "Chart", "News": "News", "Calendar": "Calendar",
      "Paket": "Plans", "CS": "Support", "Profil": "Profile",
      "PENGATURAN & KEAMANAN": "SETTINGS & SECURITY", "Akun & Keamanan": "Account & Security",
      "Bahasa": "Language", "Indonesia & 63 bahasa lain": "English & 63 other languages",
      "Keluar dari Akun": "Log Out", "Pengembang": "Developer", "Edit Profil": "Edit Profile",
      "2FA Aktif": "2FA Active", "2FA Nonaktif": "2FA Off", "Aktif": "Active", "Nonaktif": "Off",
      "Standby": "Standby", "SIAGA": "STANDBY", "SIAGA (Event)": "STANDBY (Event)",
      "ELITE PRO TERMINAL": "ELITE PRO TERMINAL", "Pergerakan Market": "Market Movers",
      "Sinyal Cepat": "Quick Signals", "Kalkulator Lot & Risiko": "Lot & Risk Calculator",
      "Lot Optimal": "Optimal Lot", "Saldo": "Balance", "Risiko": "Risk", "Stop Loss": "Stop Loss",
      "Catatan:": "Note:", "Baca sumber": "Read source", "Stocks": "Stocks", "Natural Gas": "Natural Gas",
      "Detail Kendala": "Issue Details", "Kirim Laporan & Bangun AI": "Send Report & Wake AI",
      "Kirim Laporan & Bangunkan AI": "Send Report & Wake AI", "/ bln": "/ mo",
      "Cari bahasa...": "Search language...", "Tutup": "Close",
      "Tidak ada bahasa yang cocok": "No matching language", "Menerapkan bahasa...": "Applying language..."
    },
    "zh-CN": {
      "Beranda": "首页", "Chart": "图表", "News": "新闻", "Calendar": "日历",
      "Paket": "套餐", "CS": "客服", "Profil": "个人资料",
      "PENGATURAN & KEAMANAN": "设置与安全", "Akun & Keamanan": "账户与安全",
      "Bahasa": "语言", "Indonesia & 63 bahasa lain": "简体中文及其他 63 种语言",
      "Keluar dari Akun": "退出登录", "Pengembang": "开发者", "Edit Profil": "编辑资料",
      "2FA Aktif": "2FA 已启用", "2FA Nonaktif": "2FA 未启用", "Aktif": "已启用", "Nonaktif": "未启用",
      "Standby": "待命", "SIAGA": "待命", "Pergerakan Market": "市场动向",
      "Kalkulator Lot & Risiko": "手数与风险计算器", "Lot Optimal": "最佳手数",
      "Baca sumber": "阅读原文", "Stocks": "股票", "Natural Gas": "天然气",
      "Detail Kendala": "问题详情", "Kirim Laporan & Bangun AI": "提交报告并唤醒 AI",
      "Kirim Laporan & Bangunkan AI": "提交报告并唤醒 AI", "/ bln": "/ 月",
      "Cari bahasa...": "搜索语言...", "Tutup": "关闭",
      "Tidak ada bahasa yang cocok": "未找到匹配的语言", "Menerapkan bahasa...": "正在应用语言..."
    },
    ar: {
      "Beranda": "الرئيسية", "Chart": "الشارت", "News": "الأخبار", "Calendar": "التقويم",
      "Paket": "الباقات", "CS": "الدعم", "Profil": "الملف الشخصي",
      "PENGATURAN & KEAMANAN": "الإعدادات والأمان", "Akun & Keamanan": "الحساب والأمان",
      "Bahasa": "اللغة", "Indonesia & 63 bahasa lain": "العربية و63 لغة أخرى",
      "Keluar dari Akun": "تسجيل الخروج", "Pengembang": "مطوّر",
      "2FA Aktif": "\u20662FA\u2069 مفعّل", "2FA Nonaktif": "\u20662FA\u2069 متوقف",
      "Standby": "في الانتظار", "SIAGA": "جاهز", "Baca sumber": "اقرأ المصدر",
      "Stocks": "الأسهم", "Natural Gas": "الغاز الطبيعي",
      "Detail Kendala": "تفاصيل المشكلة", "Kirim Laporan & Bangun AI": "إرسال البلاغ وإيقاظ \u2066AI\u2069",
      "Kirim Laporan & Bangunkan AI": "إرسال البلاغ وإيقاظ \u2066AI\u2069", "/ bln": "/ شهر",
      "Cari bahasa...": "ابحث عن لغة...", "Tutup": "إغلاق",
      "Tidak ada bahasa yang cocok": "لا توجد لغة مطابقة", "Menerapkan bahasa...": "جارٍ تطبيق اللغة..."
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
    "#gfxc-lang-active-pill", ".gfxc-lang-hub-sub", ".gfxc-lang-modal", "#gfxc-lang-status",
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
    "(?<!\\d)[+-]?\\d+(?:[.,]\\d+)?%"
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
      "|\\d+:\\d+(?:\\.\\d+)?" +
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
  let isWriting = false;
  let rafPending = false;
  const pendingRoots = new Set();
  let pumpTimer = null;

  function normWs(s) { return String(s || "").replace(/\s+/g, " ").trim(); }
  function escRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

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

  function saveCache(code) {
    const obj = memCaches[code];
    if (!obj) return;
    const keys = Object.keys(obj);
    if (keys.length > MAX_CACHE) {
      for (let i = 0; i < keys.length - MAX_CACHE; i++) delete obj[keys[i]];
    }
    try { localStorage.setItem(CACHE_PREFIX + code, JSON.stringify(obj)); } catch (_) {}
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
      if (!parts[i]) continue;
      re.lastIndex = 0;
      parts[i] = parts[i].replace(re, hold);
    }
    return parts.join("");
  }

  function maskTokens(text) {
    const tokens = [];
    function hold(m) {
      const idx = tokens.length;
      tokens.push(m);
      return "QXZ" + idx + "ZXQ";
    }
    let masked = replaceUnmasked(text, TOKEN_PASS_B, hold);
    const u = detectUserName();
    if (u) {
      const uRe = new RegExp("\\b" + escRe(u) + "\\b", u.length >= 4 ? "gi" : "g");
      masked = replaceUnmasked(masked, uRe, hold);
    }
    masked = replaceUnmasked(masked, TOKEN_PASS_A, hold);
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
    if (!left || left.toUpperCase() === "TRADER") return null;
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

  function writeTextNode(node, val) {
    if (!node || !node.parentElement || node.nodeValue === val) return;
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
      else if (w.hero) writeTextNode(w.node, w.hero.lead + w.hero.name + w.hero.sep + val + w.hero.trail);
      else writeTextNode(w.node, w.lead + val + w.trail);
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
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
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

  function pumpQueue() {
    if (pumpTimer) { clearTimeout(pumpTimer); pumpTimer = null; }
    if (activeCode === "id") return;
    const maxConc = queueP1.length > 0 ? 4 : 2;
    while (activeInFlight < maxConc && globalInFlight < 6) {
      const item = queueP1.length ? queueP1.shift() : (queueP2.length ? queueP2.shift() : null);
      if (!item) break;
      queuedKeys.delete(item.qKey);
      const myGen = runGen;
      globalInFlight++;
      activeInFlight++;
      inFlightKeys.add(item.qKey);
      fetchSingle(item.sl, item.tl, item.masked, myGen)
        .then(function (rawOut) {
          if (myGen !== runGen || item.code !== activeCode) return;
          const cleanOut = String(rawOut || "").trim();
          if (!cleanOut || restoreTokens(cleanOut, item.tokens, item.isRtl) === null) return;
          const cache = getCache(item.code);
          cache[item.cKey] = cleanOut;
          saveCache(item.code);
          flushWaiters(item.qKey, cleanOut, item.tokens, item.isRtl);
        })
        .catch(function () {})
        .finally(function () {
          globalInFlight = Math.max(0, globalInFlight - 1);
          activeInFlight = Math.max(0, activeInFlight - 1);
          inFlightKeys.delete(item.qKey);
          if (myGen === runGen && (queueP1.length > 0 || queueP2.length > 0)) {
            pumpTimer = setTimeout(pumpQueue, 30);
          }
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
      else if (waiterBase.hero) writeTextNode(waiterBase.node, waiterBase.hero.lead + waiterBase.hero.name + waiterBase.hero.sep + loc + waiterBase.hero.trail);
      else writeTextNode(waiterBase.node, waiterBase.lead + loc + waiterBase.trail);
      return;
    }
    if (isProtectedText(trimmed)) return;
    const maskedObj = maskTokens(trimmed);
    if (!hasTranslatableLeft(maskedObj.masked)) return;
    const cKey = "auto::" + maskedObj.masked;
    const cache = getCache(code);
    if (Object.prototype.hasOwnProperty.call(cache, cKey)) {
      const restored = restoreTokens(cache[cKey], maskedObj.tokens, Boolean(info.rtl));
      if (restored !== null) {
        if (waiterBase.type === "attr") writeAttr(waiterBase.node, waiterBase.attr, restored);
        else if (waiterBase.hero) writeTextNode(waiterBase.node, waiterBase.hero.lead + waiterBase.hero.name + waiterBase.hero.sep + restored + waiterBase.hero.trail);
        else writeTextNode(waiterBase.node, waiterBase.lead + restored + waiterBase.trail);
        return;
      }
    }
    const qKey = code + "|" + cKey;
    let arr = waiters.get(qKey);
    if (!arr) { arr = []; waiters.set(qKey, arr); }
    arr.push(waiterBase);
    if (!queuedKeys.has(qKey) && !inFlightKeys.has(qKey)) {
      queuedKeys.add(qKey);
      const item = {
        code: code, sl: "auto", tl: API_CODE[code] || code, cKey: cKey, qKey: qKey,
        masked: maskedObj.masked, tokens: maskedObj.tokens, isRtl: Boolean(info.rtl)
      };
      if (priority === 1) queueP1.push(item); else queueP2.push(item);
      pumpQueue();
    }
  }

  function handleTextNode(node, code, forceP1) {
    if (!node || !node.parentElement || isSkippedEl(node.parentElement)) return;
    const raw = String(node.nodeValue || "");
    const prevApplied = appliedNodeMap.get(node);
    if (prevApplied !== undefined && raw === prevApplied) return;
    if (!origNodeMap.has(node) || (prevApplied !== undefined && raw !== prevApplied)) {
      origNodeMap.set(node, raw);
    }
    const orig = origNodeMap.get(node);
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
    if (!isAttrSkippedEl(root)) {
      ["placeholder", "title"].forEach(function (attr) {
        const cur = root.getAttribute(attr);
        if (!cur) return;
        const am = appliedAttrMap.get(root);
        if (am && am[attr] === cur) return;
        let om = origAttrMap.get(root);
        if (!om) { om = Object.create(null); origAttrMap.set(root, om); }
        if (om[attr] === undefined) om[attr] = cur;
        applyOrQueue(om[attr], root, { type: "attr", node: root, attr: attr }, code, forceP1 ? 1 : 2);
      });
    }
    if (isSkippedEl(root)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) handleTextNode(node, code, forceP1);
  }

  function scheduleBatchScan(root) {
    if (!root || activeCode === "id") return;
    pendingRoots.add(root);
    if (rafPending) return;
    rafPending = true;
    const run = function () {
      rafPending = false;
      const roots = Array.from(pendingRoots);
      pendingRoots.clear();
      for (let i = 0; i < roots.length; i++) scanRoot(roots[i], activeCode, true);
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
    else setTimeout(run, 16);
  }

  function switchLang(code) {
    const info = LANG_MAP[code] || LANG_MAP.id;
    const set = genControllers.get(runGen);
    if (set) { set.forEach(function (ac) { try { ac.abort(); } catch (_) {} }); genControllers.delete(runGen); }
    runGen++;
    if (pumpTimer) { clearTimeout(pumpTimer); pumpTimer = null; }
    queueP1.length = 0; queueP2.length = 0; queuedKeys.clear(); waiters.clear();
    activeCode = info.code;
    try { localStorage.setItem(STORE_KEY, activeCode); } catch (_) {}
    if (typeof document !== "undefined" && document.documentElement) {
      document.documentElement.lang = activeCode;
      document.documentElement.classList.toggle("gfxc-lang-rtl", Boolean(info.rtl));
    }
    if (activeCode !== "id" && typeof document !== "undefined" && document.body) {
      scanRoot(document.body, activeCode, false);
    }
  }

  clearLegacyState();
  activeCode = getSavedLang();

  if (typeof document !== "undefined" && document.body && typeof MutationObserver === "function") {
    const mo = new MutationObserver(function (muts) {
      if (isWriting || activeCode === "id") return;
      for (let i = 0; i < muts.length; i++) {
        const m = muts[i];
        if (m.type === "childList" && m.addedNodes) {
          for (let j = 0; j < m.addedNodes.length; j++) scheduleBatchScan(m.addedNodes[j]);
        } else if (m.type === "characterData") {
          scheduleBatchScan(m.target);
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    if (activeCode !== "id") scanRoot(document.body, activeCode, false);
  }

  
  function injectLangUiStyles() {
    if (typeof document === "undefined" || !document.head || document.getElementById("gfxc-lang-style")) return;
    const st = document.createElement("style");
    st.id = "gfxc-lang-style";
    st.textContent = [
      '[data-action="open-language"]{position:relative;z-index:2;pointer-events:auto !important;cursor:pointer;}',
      '[data-action="open-language"] *{pointer-events:none;}',
      '.gfxc-lang-modal{position:fixed;inset:0;z-index:2147483645;background:#0b1015;color:#f1f5f9;display:flex;flex-direction:column;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);}',
      '.gfxc-lang-top{display:flex;align-items:center;gap:12px;height:56px;padding:0 12px;border-bottom:1px solid rgba(255,255,255,.08);background:#0f161e;}',
      '.gfxc-lang-close{width:40px;height:40px;border:0;border-radius:999px;background:transparent;color:#e2e8f0;font-size:26px;cursor:pointer;}',
      '.gfxc-lang-heading{margin:0;font-size:18px;font-weight:700;color:#f8fafc;}',
      '.gfxc-lang-search-wrap{padding:10px 14px;border-bottom:1px solid rgba(255,255,255,.06);}',
      '.gfxc-lang-search{width:100%;box-sizing:border-box;height:40px;border-radius:12px;border:1px solid rgba(148,163,184,.25);background:rgba(255,255,255,.05);color:#f8fafc;padding:0 12px;font-size:14px;}',
      '.gfxc-lang-list{flex:1 1 auto;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:6px 0 28px;}',
      '.gfxc-lang-item{width:100%;display:flex;align-items:center;gap:12px;min-height:54px;padding:10px 18px;border:0;background:transparent;color:#f8fafc;text-align:left;cursor:pointer;}',
      '.gfxc-lang-item.is-active{background:rgba(16,185,129,.12);}',
      '.gfxc-lang-native{font-size:15px;font-weight:600;display:block;}',
      '.gfxc_lang-sub{font-size:12px;color:#94a3b8;display:block;}'
    ].join("\n");
    document.head.appendChild(st);
  }

  let langModalEl = null;
  function syncLangRow() {
    if (typeof document === "undefined" || !document.querySelectorAll) return;
    const info = LANG_MAP[activeCode] || LANG_MAP.id;
    document.querySelectorAll('[data-action="open-language"]').forEach(function (row) {
      if (row.tagName === "BUTTON" && !row.getAttribute("type")) row.setAttribute("type", "button");
      const titleEl = row.querySelector(".gfxc-lang-hub-title");
      if (titleEl) {
        const nextTitle = activeCode === "id" ? "Bahasa" : ((DICT_CI[activeCode] && DICT_CI[activeCode]["bahasa"]) || "Bahasa");
        if (titleEl.textContent !== nextTitle) titleEl.textContent = nextTitle;
      }
      const subEl = row.querySelector(".gfxc-lang-hub-sub");
      if (subEl) {
        const nextSub = activeCode === "id" ? "Indonesia & 63 bahasa lain" : (info.short + " • 64");
        if (subEl.textContent !== nextSub) subEl.textContent = nextSub;
      }
      const pill = row.querySelector("#gfxc-lang-active-pill");
      if (pill && pill.textContent !== info.short) pill.textContent = info.short;
    });
  }

  function closeLangModal() {
    if (!langModalEl) return;
    const ref = langModalEl;
    langModalEl = null;
    if (ref.parentNode) ref.parentNode.removeChild(ref);
  }

  function renderLangItems(listEl, query) {
    const q = String(query || "").trim().toLowerCase();
    const rows = LANGS.filter(function (l) {
      if (!q) return true;
      return l.native.toLowerCase().indexOf(q) !== -1 ||
        l.idLabel.toLowerCase().indexOf(q) !== -1 ||
        l.code.toLowerCase().indexOf(q) !== -1;
    }).map(function (l) {
      const act = l.code === activeCode ? " is-active" : "";
      return '<button type="button" class="gfxc-lang-item' + act + '" data-lang-code="' + l.code + '">' +
        '<span><span class="gfxc-lang-native">' + l.native + '</span>' +
        '<span class="gfxc-lang-sub">' + l.idLabel + '</span></span></button>';
    });
    listEl.innerHTML = rows.join("") || '<div style="padding:24px;text-align:center;color:#94a3b8;">-</div>';
  }

  function openLangModal() {
    if (typeof document === "undefined" || !document.body || langModalEl) return;
    injectLangUiStyles();
    const m = document.createElement("div");
    m.className = "gfxc-lang-modal notranslate";
    m.setAttribute("translate", "no");
    m.innerHTML =
      '<div class="gfxc-lang-top">' +
        '<button type="button" class="gfxc-lang-close" data-lang-close="1">&times;</button>' +
        '<h2 class="gfxc-lang-heading">Bahasa</h2>' +
      '</div>' +
      '<div class="gfxc-lang-search-wrap">' +
        '<input type="search" class="gfxc-lang-search" placeholder="Cari bahasa..." autocomplete="off">' +
      '</div>' +
      '<div class="gfxc-lang-list"></div>';
    document.body.appendChild(m);
    langModalEl = m;
    const listEl = m.querySelector(".gfxc-lang-list");
    const inp = m.querySelector(".gfxc-lang-search");
    renderLangItems(listEl, "");
    if (inp) inp.addEventListener("input", function () { renderLangItems(listEl, inp.value); });
    m.addEventListener("click", function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest("[data-lang-close]")) { closeLangModal(); return; }
      const item = ev.target && ev.target.closest && ev.target.closest("[data-lang-code]");
      if (item) {
        const picked = item.getAttribute("data-lang-code");
        closeLangModal();
        if (picked && LANG_MAP[picked] && picked !== activeCode) {
          switchLang(picked);
          syncLangRow();
        }
      }
    });
  }

  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("click", function (ev) {
      const btn = ev.target && ev.target.closest && ev.target.closest('[data-action="open-language"]');
      if (!btn) return;
      ev.preventDefault();
      ev.stopPropagation();
      openLangModal();
    }, true);
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && langModalEl) closeLangModal();
    });
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function () { injectLangUiStyles(); syncLangRow(); }, { once: true });
    } else {
      injectLangUiStyles();
      syncLangRow();
    }
  }

  window.GFXCAppLang = {
    version: "4.5.0",
    get: function () { return activeCode; },
    set: function (code) { if (LANG_MAP[code]) switchLang(code); },
    list: function () { return LANGS.slice(); },
    stats: function () {
      return { lang: activeCode, p1: queueP1.length, p2: queueP2.length, inFlight: activeInFlight, globalInFlight: globalInFlight };
    },
    _diag: { maskTokens: maskTokens, restoreTokens: restoreTokens, splitHeroTitle: splitHeroTitle, hasTranslatableLeft: hasTranslatableLeft, isProtectedText: isProtectedText }
  };
})();
