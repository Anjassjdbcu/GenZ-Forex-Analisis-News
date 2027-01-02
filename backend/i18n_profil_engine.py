#!/usr/bin/env python3
"""
GenZ Forex — Build-time i18n & Profil Dictionary Compiler + Validator (Python stdlib only).
Menghasilkan js/i18n-pack.generated.js untuk terjemahan sinkron 0ms tanpa API/token.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_JS = ROOT / "js" / "i18n-pack.generated.js"

HUB_TITLE: dict[str, str] = {
    "id": "Bahasa", "ms": "Bahasa", "jv": "Basa", "su": "Basa",
    "en": "Language", "bg": "Език", "mk": "Јазик", "sr": "Језик",
    "hr": "Jezik", "bs": "Jezik", "sl": "Jezik", "sq": "Gjuha",
    "ar": "اللغة", "fa": "زبان", "ur": "زبان", "he": "שפה",
    "zh-CN": "语言", "zh-HK": "語言", "zh-TW": "語言", "ja": "言語", "ko": "언어",
    "es": "Idioma", "pt-BR": "Idioma", "pt-PT": "Idioma", "ca": "Idioma", "gl": "Lingua",
    "fr": "Langue", "de": "Sprache", "it": "Lingua", "nl": "Taal", "af": "Taal",
    "pl": "Język", "ru": "Язык", "uk": "Мова", "be": "Мова", "tr": "Dil", "az": "Dil",
    "vi": "Ngôn ngữ", "th": "ภาษา", "lo": "ພາສາ", "km": "ភាសា", "my": "ဘာသာစကား",
    "hi": "भाषा", "mr": "भाषा", "ne": "भाषा", "bn": "ভাষা", "pa": "ਭਾਸ਼ਾ",
    "gu": "ભાષા", "ta": "மொழி", "te": "భాష", "kn": "ಭಾಷೆ", "ml": "ഭാഷ", "si": "භාෂාව",
    "fil": "Wika", "sv": "Språk", "nb": "Språk", "da": "Sprog", "fi": "Kieli",
    "is": "Tungumál", "cs": "Jazyk", "sk": "Jazyk", "ro": "Limbă", "hu": "Nyelv",
    "et": "Keel", "lv": "Valoda", "lt": "Kalba", "el": "Γλώσσα", "sw": "Lugha",
    "zu": "Ulimi", "am": "ቋንቋ", "ka": "ენა", "hy": "Լեզու", "kk": "Тіл",
    "ky": "Тил", "uz": "Til", "mn": "Хэл", "eu": "Hizkuntza", "cy": "Iaith",
    "ga": "Teanga", "mt": "Lingwa",
}

UI_STR: dict[str, dict[str, str]] = {
    "id": {"title": "Pilih Bahasa", "search": "Cari bahasa...", "close": "Tutup", "empty": "Tidak ada bahasa yang cocok"},
    "ms": {"title": "Pilih Bahasa", "search": "Cari bahasa...", "close": "Tutup", "empty": "Tiada bahasa yang sepadan"},
    "en": {"title": "Select Language", "search": "Search language...", "close": "Close", "empty": "No matching language"},
    "bg": {"title": "Изберете език", "search": "Търсене на език...", "close": "Затвори", "empty": "Няма съвпадащ език"},
    "uk": {"title": "Виберіть мову", "search": "Пошук мови...", "close": "Закрити", "empty": "Мову не знайдено"},
    "be": {"title": "Выберыце мову", "search": "Пошук мовы...", "close": "Закрыць", "empty": "Мова не знойдзена"},
    "ru": {"title": "Выберите язык", "search": "Поиск языка...", "close": "Закрыть", "empty": "Язык не найден"},
    "pl": {"title": "Wybierz język", "search": "Szukaj języka...", "close": "Zamknij", "empty": "Brak pasujących języków"},
    "cs": {"title": "Vyberte jazyk", "search": "Hledat jazyk...", "close": "Zavřít", "empty": "Žádný odpovídající jazyk"},
    "sk": {"title": "Vyberte jazyk", "search": "Hľadať jazyk...", "close": "Zavrieť", "empty": "Žiadny zodpovedajúci jazyk"},
    "ro": {"title": "Selectați limba", "search": "Căutați o limbă...", "close": "Închideți", "empty": "Nicio limbă potrivită"},
    "hu": {"title": "Nyelv kiválasztása", "search": "Nyelv keresése...", "close": "Bezárás", "empty": "Nincs találat"},
    "lv": {"title": "Izvēlēties valodu", "search": "Meklēt valodu...", "close": "Aizvērt", "empty": "Nav atbilstošas valodas"},
    "lt": {"title": "Pasirinkite kalbą", "search": "Ieškoti kalbos...", "close": "Uždaryti", "empty": "Atitinkančios kalbos nerasta"},
    "et": {"title": "Vali keel", "search": "Otsi keelt...", "close": "Sulge", "empty": "Sobivat keelt ei leitud"},
    "el": {"title": "Επιλογή γλώσσας", "search": "Αναζήτηση γλώσσας...", "close": "Κλείσιμο", "empty": "Δεν βρέθηκε γλώσσα"},
    "sr": {"title": "Изаберите језик", "search": "Претражи језик...", "close": "Затвори", "empty": "Нема одговарајућег језика"},
    "hr": {"title": "Odaberite jezik", "search": "Pretraži jezik...", "close": "Zatvori", "empty": "Nema odgovarajućeg jezika"},
    "sl": {"title": "Izberite jezik", "search": "Iskanje jezika...", "close": "Zapri", "empty": "Ni ujemajočega se jezika"},
    "sq": {"title": "Zgjidhni gjuhën", "search": "Kërko gjuhë...", "close": "Mbyll", "empty": "Nuk u gjet asnjë gjuhë"},
    "sv": {"title": "Välj språk", "search": "Sök språk...", "close": "Stäng", "empty": "Inget matchande språk"},
    "nb": {"title": "Velg språk", "search": "Søk etter språk...", "close": "Lukk", "empty": "Ingen treff"},
    "da": {"title": "Vælg sprog", "search": "Søg efter sprog...", "close": "Luk", "empty": "Intet matchende sprog"},
    "fi": {"title": "Valitse kieli", "search": "Etsi kieltä...", "close": "Sulje", "empty": "Ei vastaavia kieliä"},
    "fr": {"title": "Choisir la langue", "search": "Rechercher une langue...", "close": "Fermer", "empty": "Aucune langue correspondante"},
    "de": {"title": "Sprache wählen", "search": "Sprache suchen...", "close": "Schließen", "empty": "Keine passende Sprache"},
    "it": {"title": "Seleziona lingua", "search": "Cerca lingua...", "close": "Chiudi", "empty": "Nessuna lingua corrispondente"},
    "nl": {"title": "Taal kiezen", "search": "Taal zoeken...", "close": "Sluiten", "empty": "Geen overeenkomende taal"},
    "es": {"title": "Seleccionar idioma", "search": "Buscar idioma...", "close": "Cerrar", "empty": "No hay idiomas coincidentes"},
    "ca": {"title": "Selecciona l'idioma", "search": "Cerca un idioma...", "close": "Tanca", "empty": "Cap idioma coincident"},
    "pt-BR": {"title": "Selecionar idioma", "search": "Pesquisar idioma...", "close": "Fechar", "empty": "Nenhum idioma encontrado"},
    "pt-PT": {"title": "Selecionar idioma", "search": "Pesquisar idioma...", "close": "Fechar", "empty": "Nenhum idioma encontrado"},
    "tr": {"title": "Dil Seç", "search": "Dil ara...", "close": "Kapat", "empty": "Eşleşen dil yok"},
    "az": {"title": "Dil seçin", "search": "Dil axtar...", "close": "Bağla", "empty": "Uyğun dil tapılmadı"},
    "af": {"title": "Kies taal", "search": "Soek taal...", "close": "Sluit", "empty": "Geen bypassende taal nie"},
    "ar": {"title": "اختر اللغة", "search": "ابحث عن لغة...", "close": "إغلاق", "empty": "لا توجد لغة مطابقة"},
    "fa": {"title": "انتخاب زبان", "search": "جستجوی زبان...", "close": "بستن", "empty": "زبانی یافت نشد"},
    "ur": {"title": "زبان منتخب کریں", "search": "زبان تلاش کریں...", "close": "بند کریں", "empty": "کوئی زبان نہیں ملی"},
    "he": {"title": "בחר שפה", "search": "חפש שפה...", "close": "סגור", "empty": "לא נמצאה שפה תואמת"},
    "zh-CN": {"title": "选择语言", "search": "搜索语言...", "close": "关闭", "empty": "未找到匹配的语言"},
    "zh-HK": {"title": "選擇語言", "search": "搜尋語言...", "close": "關閉", "empty": "找不到相符的語言"},
    "zh-TW": {"title": "選擇語言", "search": "搜尋語言...", "close": "關閉", "empty": "找不到相符的語言"},
    "ja": {"title": "言語を選択", "search": "言語を検索...", "close": "閉じる", "empty": "一致する言語がありません"},
    "ko": {"title": "언어 선택", "search": "언어 검색...", "close": "닫기", "empty": "일치하는 언어가 없습니다"},
    "vi": {"title": "Chọn ngôn ngữ", "search": "Tìm ngôn ngữ...", "close": "Đóng", "empty": "Không tìm thấy ngôn ngữ"},
    "th": {"title": "เลือกภาษา", "search": "ค้นหาภาษา...", "close": "ปิด", "empty": "ไม่พบภาษาที่ตรงกัน"},
    "hi": {"title": "भाषा चुनें", "search": "भाषा खोजें...", "close": "बंद करें", "empty": "कोई भाषा नहीं मिली"},
    "bn": {"title": "ভাষা নির্বাচন করুন", "search": "ভাষা খুঁজুন...", "close": "বন্ধ করুন", "empty": "কোনো ভাষা পাওয়া যায়নি"},
    "ta": {"title": "மொழியைத் தேர்ந்தெடுக்கவும்", "search": "மொழியைத் தேடுக...", "close": "மூடு", "empty": "பொருந்தும் மொழி இல்லை"},
    "gu": {"title": "ભાષા પસંદ કરો", "search": "ભાષા શોધો...", "close": "બંધ કરો", "empty": "કોઈ ભાષા મળી નથી"},
    "fil": {"title": "Pumili ng Wika", "search": "Maghanap ng wika...", "close": "Isara", "empty": "Walang tumutugmang wika"},
    "sw": {"title": "Chagua Lugha", "search": "Tafuta lugha...", "close": "Funga", "empty": "Hakuna lugha inayolingana"},
    "kk": {"title": "Тілді таңдаңыз", "search": "Тіл іздеу...", "close": "Жабу", "empty": "Сәйкес тіл табылмады"},
    "uz": {"title": "Tilni tanlang", "search": "Til qidirish...", "close": "Yopish", "empty": "Mos til topilmadi"},
}

DEVICE_LABEL: dict[str, str] = {
    "id": "(bahasa perangkat)", "ms": "(bahasa peranti)", "en": "(device language)",
    "bg": "(език на устройството)", "ru": "(язык устройства)", "uk": "(мова пристрою)",
    "zh-CN": "(设备语言)", "zh-HK": "(裝置語言)", "zh-TW": "(裝置語言)",
    "ja": "(端末の言語)", "ko": "(기기 언어)", "ar": "(لغة الجهاز)",
    "es": "(idioma del dispositivo)", "pt-BR": "(idioma do dispositivo)",
    "pt-PT": "(idioma do dispositivo)", "fr": "(langue de l'appareil)",
    "de": "(Gerätesprache)", "it": "(lingua del dispositivo)",
    "nl": "(apparaattaal)", "tr": "(cihaz dili)", "vi": "(ngôn ngữ thiết bị)",
    "th": "(ภาษาของอุปกรณ์)", "hi": "(डिवाइस की भाषा)", "el": "(γλώσσα συσκευής)",
    "pl": "(język urządzenia)", "cs": "(jazyk zařízení)",
    "ro": "(limba dispozitivului)", "sv": "(enhetsspråk)", "hu": "(készülék nyelve)",
}

EN_SUBLABELS: dict[str, str] = {
    "id": "Indonesian", "af": "Afrikaans", "sq": "Albanian", "am": "Amharic",
    "ar": "Arabic", "az": "Azerbaijani", "bn": "Bengali", "bg": "Bulgarian",
    "ca": "Catalan", "zh-CN": "Chinese (Simplified)", "zh-HK": "Chinese (Hong Kong)",
    "zh-TW": "Chinese (Traditional)", "hr": "Croatian", "cs": "Czech",
    "da": "Danish", "nl": "Dutch", "en": "English", "et": "Estonian",
    "fil": "Filipino", "fi": "Finnish", "fr": "French", "de": "German",
    "el": "Greek", "gu": "Gujarati", "he": "Hebrew", "hi": "Hindi",
    "hu": "Hungarian", "is": "Icelandic", "it": "Italian", "ja": "Japanese",
    "jv": "Javanese", "kn": "Kannada", "kk": "Kazakh", "km": "Khmer",
    "ko": "Korean", "ky": "Kyrgyz", "lo": "Lao", "lv": "Latvian",
    "lt": "Lithuanian", "mk": "Macedonian", "ms": "Malay", "ml": "Malayalam",
    "mr": "Marathi", "mn": "Mongolian", "my": "Burmese", "ne": "Nepali",
    "nb": "Norwegian", "fa": "Persian", "pl": "Polish", "pt-BR": "Portuguese (Brazil)",
    "pt-PT": "Portuguese (Portugal)", "pa": "Punjabi", "ro": "Romanian", "ru": "Russian",
    "sr": "Serbian", "si": "Sinhala", "sk": "Slovak", "sl": "Slovenian",
    "es": "Spanish", "su": "Sundanese", "sw": "Swahili", "sv": "Swedish",
    "ta": "Tamil", "te": "Telugu", "th": "Thai", "tr": "Turkish",
    "uk": "Ukrainian", "ur": "Urdu", "uz": "Uzbek", "vi": "Vietnamese",
    "eu": "Basque", "gl": "Galician", "ka": "Georgian", "hy": "Armenian",
    "be": "Belarusian", "bs": "Bosnian", "cy": "Welsh", "ga": "Irish",
    "mt": "Maltese", "zu": "Zulu",
}

DICT: dict[str, dict[str, str]] = {
    "bg": {
        "Beranda": "Начало", "Chart": "Графики", "News": "Новини",
        "Calendar": "Календар", "Paket": "Пакет", "CS": "CS", "Profil": "Профил",
        "Bahasa": "Език",
        "PENGATURAN & KEAMANAN": "НАСТРОЙКИ И СИГУРНОСТ",
        "Pengaturan & Keamanan": "Настройки и сигурност",
        "Akun & Keamanan": "Акаунт и сигурност",
        "Passkey, sandi, 2FA & keamanan": "Passkey, парола, 2FA и сигурност",
        "2FA Aktif": "2FA Активен", "Atur": "Настрой",
        "Keluar dari Akun": "Изход от акаунта",
        "Bergabung": "Присъединил се", "Bergabung:": "Присъединил се:",
        "Pengembang": "Разработчик",
        "Buka detail profil": "Отвори детайли на профила",
        "Edit Detail Profil": "Редактиране на профила",
        "Lihat atau ubah latar belakang profil": "Преглед или смяна на фона на профила",
        "Login dan keamanan": "Вход и сигурност", "Kata sandi": "Парола",
        "Belum diatur": "Не е зададена", "Aktif": "Активен", "Nonaktif": "Неактивен",
        "Alamat email": "Имейл адрес", "Terverifikasi": "Потвърден",
        "Verifikasi dua langkah (2FA)": "Двуфакторна автентификация (2FA)",
        "Notifikasi keamanan": "Известия за сигурност", "Akun Anda": "Вашият акаунт",
        "Ganti nomor telepon": "Смяна на телефонен номер",
        "Minta info akun": "Заявка за информация за акаунта",
        "Hapus permanen akun": "Окончателно изтриване на акаунта",
        "Opsi lainnya": "Още опции", "Logout": "Изход",
        "Kelola passkey Anda": "Управлявайте вашите passkey ключове",
        "Tambah passkey": "Добави passkey", "Hapus": "Изтрий",
        "Akurasi": "Точност", "AKURASI": "ТОЧНОСТ",
        "Pips Position": "Позиция в пипсове", "PIPS POSITION": "ПОЗИЦИЯ В ПИПСОВЕ",
        "Terminal": "Терминал", "TERMINAL": "ТЕРМИНАЛ",
        "Developer Unlimited": "Developer Unlimited",
        "DEVELOPER UNLIMITED": "Developer Unlimited",
        "Admin Unlimited": "Admin Unlimited", "ADMIN UNLIMITED": "Admin Unlimited",
        "Active: Unlimited Access": "Активен: Неограничен достъп",
        "Unlimited Access": "Неограничен достъп",
        "Free Access": "Свободен достъп", "VIP Access": "VIP достъп",
        "Pro Access": "Pro достъп", "Basic Access": "Basic достъп", "Expired": "Изтекъл",
        "LIVE SINYAL": "СИГНАЛ НА ЖИВО", "AI SENTIMEN": "AI СЕНТИМЕНТ",
        "BTC Aktif": "BTC Активен",
        "Setup AI Chart": "Настройка на AI графика",
        "SETUP AI CHART": "НАСТРОЙКА НА AI ГРАФИКА",
        "PERGERAKAN MARKET": "ДВИЖЕНИЕ НА ПАЗАРА",
        "Pergerakan Market": "Движение на пазара",
        "Support 1": "Поддръжка 1", "Support 2": "Поддръжка 2",
        "Resistance 1": "Съпротива 1", "Resistance 2": "Съпротива 2",
        "Radar Orbita Pasar": "Радар на пазара",
        "RADAR ORBITA PASAR": "РАДАР НА ПАЗАРА",
        "Selamat datang Trader di app": "Добре дошли, търговецо, в приложението",
        "Selamat datang Trader": "Добре дошли, търговецо",
    },
    "en": {
        "Bahasa": "Language",
        "PENGATURAN & KEAMANAN": "SETTINGS & SECURITY",
        "Pengaturan & Keamanan": "Settings & Security",
        "Akun & Keamanan": "Account & Security",
        "Passkey, sandi, 2FA & keamanan": "Passkey, password, 2FA & security",
        "2FA Aktif": "2FA Active", "Atur": "Set up",
        "Keluar dari Akun": "Log out",
        "Bergabung": "Joined", "Bergabung:": "Joined:",
        "Pengembang": "Developer",
        "Pips Position": "Pips Position", "PIPS POSITION": "Pips Position",
        "Akurasi": "Accuracy", "AKURASI": "Accuracy",
    },
}

PREFIX_RULES: dict[str, list[list[str]]] = {
    "bg": [["Bergabung: ", "Присъединил се: "], ["Des ", "дек. "]],
    "en": [["Bergabung: ", "Joined: "], ["Des ", "Dec "]],
}

FORBIDDEN_BG_SUBSTRINGS = ("семки",)


def validate() -> list[str]:
    errors: list[str] = []
    for code, label in HUB_TITLE.items():
        if not label or not label.strip():
            errors.append(f"HUB_TITLE[{code}] kosong")
            continue
        first = label.strip()[0]
        if code != "ka" and first.isalpha() and first.islower():
            errors.append(f"HUB_TITLE[{code}] harus diawali huruf besar: {label!r}")
    for code, obj in UI_STR.items():
        for k in ("title", "search", "close", "empty"):
            if not obj.get(k, "").strip():
                errors.append(f"UI_STR[{code}].{k} kosong")
    if HUB_TITLE.get("bg") != "Език":
        errors.append("HUB_TITLE['bg'] wajib 'Език'")
    for k, v in DICT.get("bg", {}).items():
        for bad in FORBIDDEN_BG_SUBSTRINGS:
            if bad in v.lower():
                errors.append(f"DICT['bg'][{k!r}] memuat kata terlarang {bad!r}: {v!r}")
    return errors


def build_payload() -> dict:
    core = {
        "hubTitle": HUB_TITLE,
        "uiStr": UI_STR,
        "deviceLabel": DEVICE_LABEL,
        "enSublabels": EN_SUBLABELS,
        "dict": DICT,
        "prefixRules": PREFIX_RULES,
    }
    digest = hashlib.sha256(
        json.dumps(core, ensure_ascii=False, sort_keys=True).encode("utf-8")
    ).hexdigest()[:12]
    return {"version": f"py-i18n-{digest}", **core}


def write_pack() -> str:
    payload = build_payload()
    OUT_JS.parent.mkdir(parents=True, exist_ok=True)
    OUT_JS.write_text(
        "/* AUTO-GENERATED by backend/i18n_profil_engine.py — jangan edit manual */\n"
        f"window.__GFXC_I18N_PACK__ = {json.dumps(payload, ensure_ascii=False, separators=(',', ':'))};\n",
        encoding="utf-8",
    )
    return payload["version"]


def audit_repo() -> list[str]:
    issues: list[str] = []
    idx = (ROOT / "index.html").read_text(encoding="utf-8", errors="ignore")
    if "js/i18n-pack.generated.js" not in idx:
        issues.append("index.html belum memuat js/i18n-pack.generated.js")
    elif idx.find("js/i18n-pack.generated.js") > idx.find("js/i18n-engine.js"):
        issues.append("index.html: i18n-pack.generated.js wajib sebelum i18n-engine.js")
    for tab in ("beranda", "chart", "news", "calendar", "paket", "cs", "profil"):
        if f'id="nav-{tab}"' in idx and f'data-tab="{tab}"' not in idx:
            issues.append(f'index.html: #nav-{tab} belum punya data-tab="{tab}"')
    if "[V50-STRICT-ALL-VIEWS]" not in idx:
        issues.append("index.html: blok [V50-STRICT-ALL-VIEWS] belum ada")
    main_js = (ROOT / "js" / "main.js").read_text(encoding="utf-8", errors="ignore")
    if "GenZProfil.show()" not in main_js:
        issues.append("js/main.js belum memanggil GenZProfil.show()")
    prof_js = (ROOT / "Profil.js").read_text(encoding="utf-8", errors="ignore")
    if "gfxc-lang-modal" not in prof_js:
        issues.append("Profil.js belum melindungi #gfxc-lang-modal")
    if 'label.includes("profil")' in prof_js:
        issues.append('Profil.js masih memakai label.includes("profil")')
    if "gfxc_profil_snap_v1" not in prof_js:
        issues.append("Profil.js belum memakai snapshot cache instan")
    css = (ROOT / "css" / "ui-ux-pro-max.css").read_text(encoding="utf-8", errors="ignore")
    if 'body:not([data-active-tab="profil"]):not(.gfxc-profil-active) #view-profil' not in css:
        issues.append("css/ui-ux-pro-max.css belum diperbarui untuk data-active-tab")
    if "#gfxc-lang-status" not in css:
        issues.append("css/ui-ux-pro-max.css belum memindahkan #gfxc-lang-status ke atas")
    return issues


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--build", action="store_true")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--audit-repo", action="store_true")
    args = ap.parse_args()
    errs = validate()
    if errs:
        for e in errs:
            print(f"[I18N-ERROR] {e}", file=sys.stderr)
        return 1
    if args.build or (not args.check and not args.audit_repo):
        ver = write_pack()
        print(f"[I18N-OK] Built js/i18n-pack.generated.js ({ver}, {len(HUB_TITLE)} hub, {len(UI_STR)} modals, {len(DICT)} dicts)")
    if args.audit_repo:
        issues = audit_repo()
        if issues:
            for it in issues:
                print(f"[AUDIT-FAIL] {it}", file=sys.stderr)
            return 2
        print("[AUDIT-OK] Semua invariant Profil + Bahasa + CS + Isolasi View lulus.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
