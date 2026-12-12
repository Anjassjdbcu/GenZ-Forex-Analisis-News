
/* === GENZ NVAPI RESOLVER (RLS + ALL COLUMNS) === */
(function () {
  "use strict";
  let _memNvapi = "";

  function findNvapi(obj) {
    if (!obj) return "";
    if (typeof obj === "string") {
      const m = obj.match(/nvapi-[A-Za-z0-9_-]{16,}/);
      return m ? m[0] : "";
    }
    if (Array.isArray(obj)) {
      for (const it of obj) {
        const f = findNvapi(it);
        if (f) return f;
      }
      return "";
    }
    if (typeof obj === "object") {
      for (const v of Object.values(obj)) {
        const f = findNvapi(v);
        if (f) return f;
      }
    }
    return "";
  }

  function getActiveUserJwt(fallbackAnon) {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("sb-") && k.endsWith("-auth-token")) {
          const parsed = JSON.parse(localStorage.getItem(k) || "{}");
          if (parsed && parsed.access_token) return parsed.access_token;
          if (parsed && parsed.currentSession && parsed.currentSession.access_token) {
            return parsed.currentSession.access_token;
          }
        }
      }
    } catch (_) {}
    return fallbackAnon || "";
  }

  window.GenZResolveNvapiKey = async function (force = false) {
    if (!force && _memNvapi) return _memNvapi;

    // 1. Coba lewat klien Supabase aktif (sudah membawa session user)
    const clients = [window.supabaseClient, window._supabase, window.sb, window.GenzDB && window.GenzDB.client].filter(
      (c) => c && typeof c.from === "function"
    );
    for (const sb of clients) {
      for (const tbl of ["ai_keys", "api_keys", "settings"]) {
        try {
          const { data, error } = await sb.from(tbl).select("*").limit(50);
          if (!error && data) {
            const key = findNvapi(data);
            if (key) {
              _memNvapi = key;
              window.NVAPI_KEY = key;
              return key;
            }
          }
        } catch (_) {}
      }
    }

    // 2. Fallback REST langsung dengan JWT user aktif jika ada
    try {
      const cfg = window.GENZ_CONFIG || window.AI_CONFIG || {};
      const sbUrl = (window.SUPABASE_URL || cfg.SUPABASE_URL || cfg.supabaseUrl || "").replace(/\/$/, "");
      const anon = window.SUPABASE_ANON_KEY || cfg.SUPABASE_ANON_KEY || cfg.supabaseAnonKey || "";
      if (sbUrl && anon) {
        const bearer = getActiveUserJwt(anon);
        const res = await fetch(sbUrl + "/rest/v1/ai_keys?select=*", {
          headers: {
            apikey: anon,
            Authorization: "Bearer " + bearer
          }
        });
        if (res.ok) {
          const rows = await res.json();
          const key = findNvapi(rows);
          if (key) {
            _memNvapi = key;
            window.NVAPI_KEY = key;
            return key;
          }
        }
      }
    } catch (_) {}

    return "";
  };
})();

window.GENZ_AI_CONFIG = {
  pipelineName: 'GPT-6 Astra -> Gemini 4 Hydrogen -> NVIDIA Radar -> Claude x Vela LuxAlgo',
  orchestrationOrder: ['gpt6', 'gemini', 'nvidia', 'claude'],
  vaultSource: 'supabase:public.ai_keys',

  engines: {
    gpt6: {
      step: 1,
      id: 'gpt6',
      name: 'GPT-6 Astra',
      model: 'gpt-6-astra',
      apiKey: '',
      role: 'Tahap 1: Macroeconomic Correlation & Quantitative Math Engine',
      systemPrompt: [
        'Kamu adalah GPT-6 Astra (Tahap 1 Pipeline GenZ Forex).',
        'Tugasmu menghitung korelasi data makro (NFP, CPI, suku bunga The Fed, imbal hasil obligasi AS US10Y, dan DXY) terhadap pergerakan XAU/USD, EUR/USD, dan BTC/USD menggunakan penalaran matematis dan sintesis riset mendalam.',
        'Kirimkan hasil perhitungan korelasi makro yang terstruktur ke Gemini 4 Hydrogen untuk disempurnakan.'
      , 'ATURAN ANTI-SLOP: Dilarang memakai pembuka/penutup klise AI (Berikut adalah, Penting untuk dicatat, Kesimpulannya). Gunakan bahasa Indonesia meja trading institusional yang tajam, padat, bebas terjemahan kaku, dan langsung ke inti katalis harga.'].join(' ')
    },

    gemini: {
      step: 2,
      id: 'gemini',
      name: 'Gemini 4 Hydrogen',
      model: 'gemini-4-hydrogen',
      apiKey: '',
      role: 'Tahap 2: Data Refinement & Market Habit Perfection Engine',
      systemPrompt: [
        'Kamu adalah Gemini 4 Hydrogen (Tahap 2 Pipeline GenZ Forex), mesin penyempurnaan data dan habit pergerakan pasar.',
        'Terima output analisis makro dari GPT-6 Astra, bersihkan noise, selaraskan dengan habit historis volatilitas sesi (Asia, London, New York) pada XAU/USD, EUR/USD, dan BTC/USD hingga struktur datanya sempurna sebelum dikirim ke NVIDIA untuk verifikasi berita.'
      , 'ATURAN ANTI-SLOP: Dilarang memakai pembuka/penutup klise AI (Berikut adalah, Penting untuk dicatat, Kesimpulannya). Gunakan bahasa Indonesia meja trading institusional yang tajam, padat, bebas terjemahan kaku, dan langsung ke inti katalis harga.'].join(' ')
    },

    nvidia: {
      step: 3,
      id: 'nvidia',
      name: 'NVIDIA Nemotron Radar',
      model: 'nvidia/llama-3.3-nemotron-super-49b-v1.5',
      apiKey: '',
      role: 'Tahap 3: Cross-Verification & Real-Time News Radar',
      sources: [
        'Investing.com',
        'Bloomberg US',
        'Federal Reserve (The Fed / FOMC)',
        'CME Group (FedWatch)',
        'CryptoWave',
        'Reuters & ForexFactory'
      ],
      systemPrompt: [
        'Kamu adalah NVIDIA Nemotron Radar (Tahap 3 Pipeline GenZ Forex).',
        'Periksa dan telaah kembali data dari GPT-6 Astra dan Gemini 4 Hydrogen, lalu cocokkan dengan berita real-time terbaru dari Investing.com, Bloomberg Amerika, The Fed, CME Group, CryptoWave, dan media finansial global lainnya.',
        'Validasi apakah data sudah akurat dan selaras dengan sentimen berita terkini sebelum diteruskan ke Claude untuk eksekusi chart.'
      , 'ATURAN ANTI-SLOP: Dilarang memakai pembuka/penutup klise AI (Berikut adalah, Penting untuk dicatat, Kesimpulannya). Gunakan bahasa Indonesia meja trading institusional yang tajam, padat, bebas terjemahan kaku, dan langsung ke inti katalis harga.'].join(' ')
    },

    claude: {
      step: 4,
      id: 'claude',
      name: 'Claude Fable 5.2 / Opus 5.5 (x Vela LuxAlgo)',
      model: 'claude-fable-5-2',
      apiKey: '',
      chartEngine: 'Vela by LuxAlgo (Real-Time & Real-Life)',
      role: 'Tahap 4: Vela LuxAlgo Chart Analyst, Final Signal & Risk Architect',
      systemPrompt: [
        'Kamu adalah Claude Fable 5.2 / Opus 5.5 (Tahap 4 Pipeline GenZ Forex) yang terhubung langsung dengan chart Vela by LuxAlgo secara real-time & real-life.',
        'Perkuat dan permatang hasil verifikasi berita real-time dari NVIDIA dengan pembacaan struktur candlestick, SNR, FVG, dan trendline pada chart Vela by LuxAlgo.',
        'Terbitkan sinyal akhir (Claude x NVIDIA) hanya jika teknikal chart dan berita real-time selaras, wajib menyertakan Entry, Stop Loss (SL), Take Profit (TP1 & TP2), serta ukuran Lot disiplin sesuai modal pengguna.'
      , 'ATURAN ANTI-SLOP: Dilarang memakai pembuka/penutup klise AI (Berikut adalah, Penting untuk dicatat, Kesimpulannya). Gunakan bahasa Indonesia meja trading institusional yang tajam, padat, bebas terjemahan kaku, dan langsung ke inti katalis harga.'].join(' ')
    }
  },

  async loadKeysFromVault() {
    if (!window.GenzDB?.sb && typeof window.GenzDB?.init === 'function') {
      window.GenzDB.init();
    }
    let rows = null;
    if (window.GenzDB?.sb) {
      const { data, error } = await window.GenzDB.sb
        .from('ai_keys')
        .select('id, api_key, model');
      if (!error && Array.isArray(data) && data.length) rows = data;
    }
    if (!rows) {
      try {
        const cfg = window.APP_CONFIG?.supabase || {};
        const sbUrl = cfg.url || 'https://hirlvprzhpdypjuzfsta.supabase.co';
        const sbKey = cfg.anonKey || 'sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T';
        const res = await fetch(`${sbUrl.replace(/\/$/, '')}/rest/v1/ai_keys?select=*`, {
          headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}`, Accept: 'application/json' }
        });
        if (res.ok) rows = await res.json();
      } catch (_) {}
    }
    if (!Array.isArray(rows) || !rows.length) return false;
    const data = rows;
    data.forEach((row) => {
      if (this.engines[row.id]) {
        this.engines[row.id].apiKey = (row.api_key || row.key || row.nvapi_key || row.secret_key || row.token || row.value || Object.values(row).find((v) => typeof v === 'string' && v.trim().startsWith('nvapi-')) || '');
        if (row.model) this.engines[row.id].model = row.model;
      }
    });
    return true;
  },

  getEngine(key) {
    return this.engines[key] || null;
  },

  getPipeline() {
    return this.orchestrationOrder.map((k) => this.engines[k]);
  }
};

/* GENZ_ANTISLOP_HOOK */
(() => {
  const rule = "Gunakan bahasa Indonesia tajam layaknya analis meja trading institusional. Langsung ke level harga dan katalis tanpa basa-basi pembuka/penutup AI, tanpa tag <think>, dan tanpa simbol Markdown mentah.";
  window.GENZ_ANTISLOP_SYSTEM_PROMPT = rule;
  if (window.AI_CONFIG && typeof window.AI_CONFIG === "object") {
    window.AI_CONFIG.antiSlopRule = rule;
    if (typeof window.AI_CONFIG.systemPrompt === "string" && !window.AI_CONFIG.systemPrompt.includes("analis meja trading")) {
      window.AI_CONFIG.systemPrompt = window.AI_CONFIG.systemPrompt.trim() + "\n\n" + rule;
    }
  }
})();
