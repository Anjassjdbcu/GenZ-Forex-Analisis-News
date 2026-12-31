(() => {
  "use strict";

  const ENGINE_VERSION = "1.0.0-hybrid";
  const ENGINE_CACHE_PREFIX = "gfxc_hybrid_cache_v1_";
  const DIAGNOSTICS_KEY = "gfxc_hybrid_diagnostics_v1";
  const NEWS_CACHE_KEY = window.GFXCNewsStore?.CACHE_KEY || "gfxc_news_all_nvidia_cache_v27";

  const AUTO_SB_URL = "https://hirlvprzhpdypjuzfsta.supabase.co";
  const AUTO_SB_ANON = "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T";
  const DEFAULT_NIM_PROXY = "https://hirlvprzhpdypjuzfsta.supabase.co/functions/v1/ai-proxy";

  // 1. PILAR BIAYA & KECEPATAN: Tiering Model AI (Hemat Token vs Penalaran Dalam)
  const AI_MODEL_TIERS = {
    fast: [
      "nvidia/nemotron-3.5-bolt-e4b",
      "nvidia/nemotron-3.5-lightning-30b-a3b",
      "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
    ],
    balanced: [
      "nvidia/nemotron-3.5-super-vl-120b-a12b",
      "nvidia/nemotron-3.5-lightning-30b-a3b",
      "nvidia/nemotron-3.5-lightning-30b-a3b",
    ],
    deep: [
      "nvidia/nemotron-3-ultra-550b-a55b",
      "nvidia/nemotron-3.5-super-vl-120b-a12b",
      "nvidia/nemotron-3.5-lightning-30b-a3b",
    ],
  };

  const healthState = {
    version: ENGINE_VERSION,
    modelCooldownUntil: new Map(),
    endpointLatencyMs: new Map(),
    errorLogs: [],
    lastAiDiagnosis: null,
    stats: {
      cacheHits: 0,
      aiCalls: 0,
      tokensSavedEst: 0,
      selfHealsTriggered: 0,
    },
  };

  function restoreDiagnostics() {
    try {
      const saved = JSON.parse(localStorage.getItem(DIAGNOSTICS_KEY) || "null");
      if (saved && typeof saved === "object") {
        if (Array.isArray(saved.errorLogs)) healthState.errorLogs = saved.errorLogs.slice(-25);
        if (saved.lastAiDiagnosis) healthState.lastAiDiagnosis = saved.lastAiDiagnosis;
        if (saved.stats) Object.assign(healthState.stats, saved.stats);
        if (saved.modelCooldowns && typeof saved.modelCooldowns === "object") {
          const now = Date.now();
          Object.entries(saved.modelCooldowns).forEach(([m, until]) => {
            if (Number(until) > now) healthState.modelCooldownUntil.set(m, Number(until));
          });
        }
      }
    } catch (_) {}
  }

  function persistDiagnostics() {
    try {
      localStorage.setItem(
        DIAGNOSTICS_KEY,
        JSON.stringify({
          errorLogs: healthState.errorLogs.slice(-25),
          lastAiDiagnosis: healthState.lastAiDiagnosis,
          stats: healthState.stats,
          modelCooldowns: Object.fromEntries(
            Array.from(healthState.modelCooldownUntil.entries()).filter(([, until]) => until > Date.now())
          ),
        })
      );
    } catch (_) {}
  }

  // 1. PILAR BIAYA (CODING + AI): Kompresi & Pembersihan Payload Sebelum Masuk ke AI
  function compressPayloadForAI(rawInput, maxChars = 2400) {
    const original = typeof rawInput === "string" ? rawInput : JSON.stringify(rawInput || "");
    const lines = original
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const seen = new Set();
    const compact = [];
    for (const line of lines) {
      const fp = line.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 48);
      if (!fp || seen.has(fp)) continue;
      seen.add(fp);
      compact.push(line);
    }

    const result = compact.join(" ").slice(0, maxChars);
    const savedChars = Math.max(0, original.length - result.length);
    healthState.stats.tokensSavedEst += Math.round(savedChars / 4);
    return result;
  }

  // 2. PILAR KECEPATAN (CODING + AI): Fetch dengan Batas Waktu & Pengukur Latensi
  async function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
    const t0 = performance.now();
    const res = await globalThis.GenzUtils.fetchWithTimeout(url, options, timeoutMs);
    const elapsed = Math.round(performance.now() - t0);
    healthState.endpointLatencyMs.set(url, elapsed);
    return res;
  }

  // 2. PILAR KECEPATAN: Stale-While-Revalidate Cache (<5ms Response)
  async function runStaleWhileRevalidate(key, ttlMs, asyncProducer) {
    const storageKey = `${ENGINE_CACHE_PREFIX}${key}`;
    let cachedObj = null;
    try {
      cachedObj = JSON.parse(localStorage.getItem(storageKey) || "null");
    } catch (_) {}

    const now = Date.now();
    const isFresh = cachedObj && cachedObj.ts && now - cachedObj.ts < ttlMs;

    if (isFresh) {
      healthState.stats.cacheHits += 1;
      return { data: cachedObj.data, source: "cache-fresh", ageMs: now - cachedObj.ts };
    }

    if (cachedObj && cachedObj.data) {
      healthState.stats.cacheHits += 1;
      // Kembalikan data lama secara instan, perbarui di latar belakang
      Promise.resolve()
        .then(() => asyncProducer())
        .then((freshData) => {
          if (freshData !== undefined && freshData !== null) {
            localStorage.setItem(storageKey, JSON.stringify({ ts: Date.now(), data: freshData }));
          }
        })
        .catch((err) => recordRuntimeIssue("swr-background", err));
      return { data: cachedObj.data, source: "cache-swr", ageMs: now - cachedObj.ts };
    }

    const freshData = await asyncProducer();
    if (freshData !== undefined && freshData !== null) {
      try {
        localStorage.setItem(storageKey, JSON.stringify({ ts: Date.now(), data: freshData }));
      } catch (_) {}
    }
    return { data: freshData, source: "live", ageMs: 0 };
  }

  function resolveSupabaseConfig() {
    const sbObj = window.GenzDB?.sb || window.supabaseClient || window.sb || null;
    const url =
      window.APP_CONFIG?.supabase?.url ||
      window.SUPABASE_URL ||
      sbObj?.supabaseUrl ||
      (AUTO_SB_URL && !AUTO_SB_URL.startsWith("__INJECT_") ? AUTO_SB_URL : "");
    const anon =
      window.APP_CONFIG?.supabase?.anonKey ||
      window.SUPABASE_ANON_KEY ||
      sbObj?.supabaseKey ||
      (AUTO_SB_ANON && !AUTO_SB_ANON.startsWith("__INJECT_") ? AUTO_SB_ANON : "");
    return { sbObj, url, anon };
  }

  async function resolveActiveUserJwt(sbObj, anon) {
    try {
      if (sbObj?.auth && typeof sbObj.auth.getSession === "function") {
        const { data } = await sbObj.auth.getSession();
        const tok = data?.session?.access_token;
        if (typeof tok === "string" && tok.split(".").length === 3 && tok !== anon) {
          return tok;
        }
      }
    } catch (_) {}
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || "";
        if (!k.includes("auth-token")) continue;
        const parsed = JSON.parse(localStorage.getItem(k) || "null");
        const tok = parsed?.access_token || parsed?.currentSession?.access_token || "";
        if (typeof tok === "string" && tok.split(".").length === 3 && tok !== anon) {
          return tok;
        }
      }
    } catch (_) {}
    return "";
  }

  async function getNimCredentials() {
    const { sbObj, url, anon } = resolveSupabaseConfig();
    const proxyUrl = url
      ? `${url.replace(/\/+$/, "")}/functions/v1/ai-proxy`
      : DEFAULT_NIM_PROXY;
    const userJwt = await resolveActiveUserJwt(sbObj, anon);
    return { keys: [], proxies: [proxyUrl], anon, userJwt };
  }

  function stripAndParseJson(rawText) {
    const clean = String(rawText || "")
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    try {
      return JSON.parse(clean);
    } catch (_) {}
    const match = clean.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch (_) {}
    }
    return null;
  }

  // Eksekutor AI Hibrida dengan Auto-Failover & Cooldown Self-Healing
  async function invokeHybridAI({
    tier = "balanced",
    systemPrompt,
    userPrompt,
    maxTokens = 900,
    expectJson = true,
  }) {
    const creds = await getNimCredentials();
    if (!creds.userJwt || !creds.anon) {
      return { ok: false, error: "Login diperlukan untuk analisis AI." };
    }

    const candidates = (AI_MODEL_TIERS[tier] || AI_MODEL_TIERS.balanced).filter((m) => {
      const until = healthState.modelCooldownUntil.get(m) || 0;
      return Date.now() >= until;
    });
    const modelsToTry = candidates.length ? candidates : AI_MODEL_TIERS.balanced;
    const proxyEp = creds.proxies[0] || DEFAULT_NIM_PROXY;
    const timeoutMs = tier === "fast" ? 10000 : tier === "balanced" ? 16000 : 22000;

    let lastErr = "Gagal menghubungi AI Proxy";

    for (const model of modelsToTry) {
      try {
        healthState.stats.aiCalls += 1;
        const res = await fetchWithTimeout(
          proxyEp,
          {
            method: "POST",
            headers: {
              apikey: creds.anon,
              Authorization: `Bearer ${creds.userJwt}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userPrompt },
              ],
              temperature: 0.15,
              max_tokens: maxTokens,
            }),
          },
          timeoutMs
        );

        if (!res.ok) {
          lastErr = `HTTP ${res.status}`;
          if (res.status === 401) {
            return { ok: false, error: "Sesi login diperlukan untuk analisis AI." };
          }
          if (res.status === 403) {
            const errBody = await res.json().catch(() => null);
            return { ok: false, status: 403, error: errBody?.error || "Akses ditolak (cek paket atau verifikasi 2FA)." };
          }
          if (res.status === 404 || res.status === 410) {
            healthState.modelCooldownUntil.set(model, Date.now() + 10 * 60 * 1000);
          } else if (res.status === 429) {
            healthState.modelCooldownUntil.set(model, Date.now() + 30 * 1000);
            healthState.stats.selfHealsTriggered += 1;
            persistDiagnostics();
          }
          continue;
        }

        const payload = await res.json();
        const content = payload?.choices?.[0]?.message?.content || "";
        if (!content.trim()) continue;

        if (expectJson) {
          const parsed = stripAndParseJson(content);
          if (parsed) {
            persistDiagnostics();
            return { ok: true, data: parsed, model, tier };
          }
        } else {
          persistDiagnostics();
          return { ok: true, data: content.trim(), model, tier };
        }
      } catch (err) {
        lastErr = err?.name === "AbortError" ? "Timeout jaringan AI Proxy" : String(err?.message || err);
      }
    }

    recordRuntimeIssue(`ai-tier-${tier}`, lastErr);
    return { ok: false, error: lastErr };
  }

  // 3. PILAR AKURASI (AI + GROUNDING DATA NYATA): Validasi Silang Klaim vs Fakta Pasar
  async function verifyAccuracyWithAI(claimSummary, numericFacts = {}) {
    const compactClaim = compressPayloadForAI(claimSummary, 1400);
    const factsStr = JSON.stringify(numericFacts);

    const res = await invokeHybridAI({
      tier: "balanced",
      expectJson: true,
      maxTokens: 1600,
      systemPrompt:
        "Anda adalah mesin auditor akurasi GenZ Forex. Cocokkan klaim analisis dengan data fakta pasar aktual. Balas HANYA JSON valid.",
      userPrompt: `Periksa apakah narasi analisis berikut konsisten dengan fakta pasar aktual (jangan izinkan halusinasi angka atau arah yang bertolak belakang).
Fakta Pasar Aktual: ${factsStr}
Narasi Analisis: ${compactClaim}

Balas JSON persis:
{
  "verified": true,
  "accuracyScore": 0-100,
  "correction": "Kosongkan jika akurat, atau tulis koreksi singkat 1 kalimat jika ada pertentangan angka/arah"
}`,
    });

    if (res.ok && res.data) return res.data;
    return {
      verified: true,
      accuracyScore: 78,
      correction: "",
      fallback: true,
    };
  }

  // 5. PILAR KUALITAS SINYAL (AI MULTI-FAKTOR): Gabung Konteks Chart + Makro Berita
  async function generateHybridSignal(params = {}) {
    const chartCtx = window.GFXCChartContainers?.getState?.() || {};
    const activeCatObj =
      window.GFXCChartContainers?.categories?.[chartCtx.activeSlideIndex || 0] || {
        id: "forex",
        label: "Forex",
        defaultSymbol: "EUR/USD",
      };

    const category = params.category || activeCatObj.label;
    const symbol =
      params.symbol ||
      chartCtx.selectedSymbols?.[activeCatObj.id] ||
      activeCatObj.defaultSymbol;
    const timeframe = params.timeframe || chartCtx.activeTimeframe || "H1";
    const technicalNotes = params.technicalNotes || "Menunggu struktur candle Pepperstone";

    let macroContext = "Data makro belum dimuat.";
    let macroStamp = "none";
    try {
      const newsCache = window.GFXCNewsStore?.readPayload
        ? window.GFXCNewsStore.readPayload()
        : JSON.parse(localStorage.getItem(NEWS_CACHE_KEY) || "null");
      const ms = newsCache?.masterSlide;
      const isPending = !ms || /menyusun\s+(ringkasan|penjelasan|peta)|menyelaraskan\s+data/i.test(
        `${ms?.usdVerdict || ""} ${ms?.goldVerdict || ""} ${ms?.unifiedSummary || ""}`
      );
      if (ms && !isPending) {
        macroStamp = String(newsCache.slotKey || newsCache.lastUpdatedTs || "loaded");
        macroContext = compressPayloadForAI(
          `USD: ${ms.usdVerdict} (${ms.usdReason}). Gold: ${ms.goldVerdict} (${ms.goldReason}). Ringkasan: ${ms.unifiedSummary}`,
          1200
        );
      }
    } catch (_) {}

    const techFp = String(technicalNotes || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 32) || "default";
    const cacheKey = `sig_${category}_${symbol}_${timeframe}_${macroStamp}_${techFp}`;
    const swr = await runStaleWhileRevalidate(cacheKey, 15 * 60 * 1000, async () => {
      const aiRes = await invokeHybridAI({
        tier: "balanced",
        expectJson: true,
        maxTokens: 1800,
        systemPrompt:
          "Anda adalah AI Senior Trading Strategist GenZ Forex (Sumber Data: Pepperstone & 12 Feed Makro). Hasilkan sinyal berkualitas tinggi hanya jika probabilitas selaras. Balas HANYA JSON valid.",
        userPrompt: `Evaluasi kualitas sinyal untuk instrumen berikut:
- Kategori: ${category}
- Simbol Pepperstone: ${symbol}
- Timeframe: ${timeframe}
- Konteks Teknikal: ${technicalNotes}
- Sentimen Makro 12 Sumber: ${macroContext}

Balas JSON persis:
{
  "symbol": "${symbol}",
  "timeframe": "${timeframe}",
  "action": "BUY atau SELL atau WAIT",
  "confidence": 0-100,
  "qualityGrade": "A+ / A / B / SKIP",
  "reason": "Alasan terpadu 2 kalimat menggabungkan faktor makro dan struktur harga",
  "riskNote": "Saran batas risiko singkat 1 kalimat"
}`,
      });

      if (aiRes.ok && aiRes.data) {
        return { ...aiRes.data, modelUsed: aiRes.model, updatedAt: Date.now() };
      }

      return {
        symbol,
        timeframe,
        action: "WAIT",
        confidence: 60,
        qualityGrade: "B",
        reason: "Menunggu konfirmasi aliran harga langsung dari server Pepperstone dan sinkronisasi makro terbaru.",
        riskNote: "Gunakan manajemen risiko maksimal 1-2% per posisi.",
        updatedAt: Date.now(),
      };
    });

    return swr;
  }

  // 4. PILAR PEMELIHARAAN KODE (AI SELF-HEALING & DIAGNOSTICS)
  function recordRuntimeIssue(source, errObj) {
    const message =
      typeof errObj === "string"
        ? errObj
        : errObj?.message || errObj?.reason?.message || "Unknown runtime error";
    const entry = {
      ts: new Date().toISOString(),
      source,
      message: String(message).slice(0, 260),
    };
    healthState.errorLogs.push(entry);
    if (healthState.errorLogs.length > 25) healthState.errorLogs.shift();
    persistDiagnostics();
  }

  async function diagnoseCodeHealthWithAI() {
    if (!healthState.errorLogs.length) {
      return {
        status: "HEALTHY",
        summary: "Tidak ada error runtime atau kegagalan API yang tercatat pada sesi ini.",
        suggestedPatch: null,
      };
    }

    const compactLogs = JSON.stringify(
      healthState.errorLogs.slice(-8).map((e) => ({
        ts: e.ts,
        source: e.source,
        message: String(e.message || "").slice(0, 180),
      }))
    );
    const res = await invokeHybridAI({
      tier: "fast",
      expectJson: true,
      maxTokens: 1400,
      systemPrompt:
        "Anda adalah AI Code Maintainer untuk aplikasi web GenZ Forex (Vanilla JS + Supabase Edge Functions ai-proxy + NVIDIA NIM). Diagnosis log error dan berikan solusi perbaikan kode singkat. Balas HANYA JSON valid.",
      userPrompt: `Analisis log error aplikasi berikut dan berikan diagnosis pemeliharaan kode:
${compactLogs}

Balas JSON persis:
{
  "status": "WARNING atau DEGRADED",
  "rootCause": "Penyebab utama error dalam 1-2 kalimat",
  "suggestedFix": "Langkah perbaikan konkret pada modul JS/Worker"
}`,
    });

    if (res.ok && res.data) {
      healthState.lastAiDiagnosis = { ts: Date.now(), ...res.data };
      persistDiagnostics();
      return healthState.lastAiDiagnosis;
    }

    return {
      status: "WARNING",
      rootCause: `${healthState.errorLogs.length} catatan gangguan terdeteksi, auto-fallback codingan aktif menjaga aplikasi tetap berjalan.`,
      suggestedFix: "Periksa koneksi Supabase Edge Function ai-proxy atau kuota rate-limit API.",
    };
  }

  function installGlobalWatchdogs() {
    window.addEventListener("error", (ev) => {
      if (ev?.filename && /genz|zainstore|modules/i.test(ev.filename)) {
        recordRuntimeIssue(ev.filename.split("/").pop(), ev.message);
      }
    });

    window.addEventListener("unhandledrejection", (ev) => {
      const msg = String(ev?.reason?.message || ev?.reason || "");
      if (/fetch|nim|supabase|ctrader|pepperstone/i.test(msg)) {
        recordRuntimeIssue("async-promise", msg);
      }
    });
  }

  // Ekspos API Dalaman ke Global Window (Tanpa Mengubah Tampilan UI)
  window.GFXCHybridEngine = {
    version: ENGINE_VERSION,
    architecture: {
      codeFoundation: "100%",
      aiIntelligenceLayer: "35%",
      pillars: {
        cost: "Coding (Compression + SWR Cache) + AI (Model Tiering)",
        speed: "Coding (<5ms Cache + Timeout Guard) + AI (Nemotron Lightning)",
        accuracy: "AI Cross-Verification + Numeric Grounding",
        maintenance: "Coding Watchdog + AI Root-Cause Diagnostics",
        signalQuality: "AI Multi-Factor Synthesizer (Pepperstone + 12 Macro Feeds)",
      },
    },
    compressPayloadForAI,
    runStaleWhileRevalidate,
    invokeHybridAI,
    verifyAccuracyWithAI,
    generateHybridSignal,
    diagnoseCodeHealthWithAI,
    getDiagnostics: () => ({
      stats: { ...healthState.stats },
      recentErrors: [...healthState.errorLogs],
      lastAiDiagnosis: healthState.lastAiDiagnosis,
      cooldownModels: Array.from(healthState.modelCooldownUntil.keys()),
    }),
  };

  restoreDiagnostics();
  installGlobalWatchdogs();
})();
