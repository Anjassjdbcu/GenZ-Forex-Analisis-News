/* GFXC News Feeds, Tier, Supabase Auth & Nvidia NIM Client — diekstrak dari news-carousel.js */
(function (global) {
  "use strict";

  function createFeedsController(deps) {
    const {
      state,
      DOMAIN_NVIDIA_MODELS,
      MULTI_SOURCE_FEEDS,
      deduplicateNews,
      stripThinking,
      fetchLiveBloombergTickerQuotes,
      updateTickerTrackOnly,
    } = deps || {};
    if (!state) throw new Error("GFXCNewsFeeds: deps.state wajib disediakan.");

    const AUTO_SB_URL = "https://hirlvprzhpdypjuzfsta.supabase.co";

    const AUTO_SB_ANON = "sb_publishable_xUIc0Uo8g6bKe2ol3DHTKA_SQAHXO8T";

    const DEFAULT_NIM_PROXY = "https://hirlvprzhpdypjuzfsta.supabase.co/functions/v1/ai-proxy";

    const GF_PRO_SOURCES = new Set([
      "investing.com",
      "bloomberg feed",
      "cme group",
      "cnbc",
      "fxstreet",
      "marketwatch",
    ]);

    const verifiedSlugCache = new Map();

    const deadSlugCache = new Set();

    function getActiveNewsTier() {
      if (typeof window.GenzGetUserPackage === "function") {
        return window.GenzGetUserPackage();
      }
      return {
        tier: "unsubscribed",
        label: "BELUM BERLANGGANAN • TERKUNCI",
        unlimited: false,
        locked: true,
        maxSources: 0,
        maxArticles: 0,
        nemotronLevel: "locked",
      };
    }

    function isSourceAllowedForTier(sourceLabel, pkg) {
      if (!pkg || pkg.locked) return false;
      if (pkg.unlimited || pkg.tier === "developer" || pkg.tier === "eksklusif") return true;
      if (pkg.tier !== "pro") return false;
      const raw = String(sourceLabel || "").trim().toLowerCase();
      if (!raw) return false;
      if (GF_PRO_SOURCES.has(raw)) return true;
      const segments = raw.split("•").map((s) => s.trim()).filter(Boolean);
      return segments.some((seg) =>
        GF_PRO_SOURCES.has(seg) ||
        /\b(investing(?:\.com)?|bloomberg(?!\s+technoz)|cme(?:\s+group)?|cnbc(?!\s+indonesia)|fxstreet|marketwatch)\b/.test(seg)
      );
    }

    function findGlobalSupabaseClient() {
      const direct = window.GenzDB?.sb || window.supabaseClient || window.sb;
      if (direct && typeof direct.from === "function") return direct;
      try {
        for (const k of Object.keys(window)) {
          const val = window[k];
          if (val && typeof val === "object" && typeof val.from === "function" && val.supabaseUrl) {
            return val;
          }
        }
      } catch (_) {}
      return null;
    }

    function getActiveUserAccessToken() {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i) || "";
          if (k.startsWith("sb-") && k.endsWith("-auth-token")) {
            const parsed = JSON.parse(localStorage.getItem(k) || "{}");
            const tok = parsed?.access_token || parsed?.currentSession?.access_token || parsed?.session?.access_token || "";
            if (typeof tok === "string" && tok.split(".").length === 3 && tok !== AUTO_SB_ANON) return tok;
          }
        }
      } catch (_) {}
      return "";
    }

    function resolveSupabaseCredentials() {
      const sbObj = findGlobalSupabaseClient();
      const url =
        window.SUPABASE_URL ||
        sbObj?.supabaseUrl ||
        (AUTO_SB_URL && !AUTO_SB_URL.startsWith("__INJECT_") ? AUTO_SB_URL : "");
      const anon =
        window.SUPABASE_ANON_KEY ||
        sbObj?.supabaseKey ||
        (AUTO_SB_ANON && !AUTO_SB_ANON.startsWith("__INJECT_") ? AUTO_SB_ANON : "");
      return { sbObj, url, anon };
    }

    async function loadNvidiaOnlyPools() {
      const pools = {
        nvidia: [],
        nvidiaProxies: [DEFAULT_NIM_PROXY],
        nvidiaModelsFromDb: [],
        totalRows: 0,
      };

      const pushUnique = (arr, val) => {
        if (arr && val && !arr.includes(val)) arr.push(val);
      };

      const { url, anon } = resolveSupabaseCredentials();
      const userJwt = getActiveUserAccessToken();
      const proxyUrl = url
        ? `${url.replace(/\/+$/, "")}/functions/v1/ai-proxy`
        : DEFAULT_NIM_PROXY;

      pools.nvidiaProxies = [proxyUrl];
      pools.nvidia = userJwt && anon ? ["__AI_PROXY__"] : [];
      pools.totalRows = 0;

      return pools;
    }

    function isMarketRelevant(title, desc, skipKeywordCheck = false) {
      const text = `${title} ${desc}`.toLowerCase();
      if (
        /elon musk|post on x|regrets them|asteroid|space mining|lithium extraction|rock types|celebrity|movie|football|soccer|sepak bola|liga|artis|gosip|bank holiday|aktual:\s*menunggu rilis/i.test(
          text
        )
      ) {
        return false;
      }
      if (skipKeywordCheck) return true;
      return /usd|dollar|dolar|rupiah|idr|dxy|fed|powell|fomc|fedwatch|cpi|ppi|nfp|pmi|payroll|jobs|unemployment|inflation|inflasi|suku bunga|interest rate|yield|treasury|bond|obligasi|gold|emas|xau|silver|oil|minyak|brent|wti|opec|crude|war|perang|conflict|konflik|sanction|tariff|tarif|iran|israel|russia|ukraine|ecb|boe|boj|snb|bi rate|bank indonesia|euro|yen|pound|crypto|kripto|bitcoin|btc|eth|solana|recession|resesi|central bank|bank sentral|oecd|cme/i.test(
        text
      );
    }

    async function fetchRssItemsDual(feedUrl) {
      try {
        const apiUrl = "https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(feedUrl);
        const res = await fetchWithTimeout(apiUrl, {}, 7500);
        if (res.ok) {
          const json = await res.json();
          if (json.status === "ok" && Array.isArray(json.items) && json.items.length) {
            return json.items.map((it) => ({
              title: String(it.title || "").trim(),
              description: String(it.description || it.content || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(),
              pubDate: it.pubDate || "",
            }));
          }
        }
      } catch (_) {}

      try {
        const proxyUrl = "https://api.allorigins.win/raw?url=" + encodeURIComponent(feedUrl);
        const res = await fetchWithTimeout(proxyUrl, {}, 7500);
        if (res.ok) {
          const xmlText = await res.text();
          const doc = new DOMParser().parseFromString(xmlText, "text/xml");
          const nodes = Array.from(doc.querySelectorAll("item, entry")).slice(0, 8);
          if (nodes.length) {
            return nodes.map((node) => ({
              title: (node.querySelector("title")?.textContent || "").trim(),
              description: (node.querySelector("description, summary, content")?.textContent || "")
                .replace(/<[^>]*>/g, " ")
                .replace(/\s+/g, " ")
                .trim(),
              pubDate: (node.querySelector("pubDate, updated, published")?.textContent || "").trim(),
            }));
          }
        }
      } catch (_) {}

      return [];
    }

    async function fetchRealTimeGlobalFeeds() {
      const activeSources = [];
      const macroItems = [];
      const globalItems = [];

      const multiSourceFeeds = MULTI_SOURCE_FEEDS;

      await Promise.allSettled([
        fetchLiveBloombergTickerQuotes(),

        ...multiSourceFeeds.map(async (src) => {
          for (const url of src.urls) {
            const rawList = await fetchRssItemsDual(url);
            if (!rawList.length) continue;

            const filtered = rawList
              .filter((it) => isMarketRelevant(it.title, it.description, Boolean(src.trusted)))
              .slice(0, 3);

            if (!filtered.length) continue;

            activeSources.push(src.label);
            filtered.forEach((it) => {
              const cleanTitle = it.title.replace(/\s+-\s+[^-]+$/, "").trim();
              const cleanDesc = (it.description || "")
                .replace(/\s+-\s+[^-]+$/, "")
                .trim()
                .slice(0, 240);

              const entry = {
                source: src.tag,
                impact: src.bucket === "macro" ? "BERITA MAKRO" : "BERITA PASAR",
                currency: it.pubDate
                  ? new Date(it.pubDate).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB"
                  : "LIVE NEWS",
                title: cleanTitle,
                summary:
                  cleanDesc && cleanDesc.toLowerCase() !== cleanTitle.toLowerCase()
                    ? cleanDesc
                    : `Laporan pasar terkini dari ${src.label}: ${cleanTitle}.`,
              };
              if (src.bucket === "macro") macroItems.push(entry);
              else globalItems.push(entry);
            });
            break;
          }
        }),
      ]);

      state.feedSourcesActive = Array.from(new Set(activeSources));
      const dedupMacro = deduplicateNews(macroItems);
      const dedupGlobal = deduplicateNews(globalItems);

      if (dedupMacro.length) state.rawMacroNews = dedupMacro.slice(0, 10);
      if (dedupGlobal.length) state.rawGlobalNews = dedupGlobal.slice(0, 10);

        updateTickerTrackOnly();
      return { macroItems: state.rawMacroNews, globalItems: state.rawGlobalNews };
    }

    function getDomainModelCandidates(domainKey, dbModels = []) {
      const preferred = DOMAIN_NVIDIA_MODELS[domainKey] || DOMAIN_NVIDIA_MODELS.macro;
      const cached = verifiedSlugCache.get(domainKey);
      const ordered = [
        ...(cached ? [cached] : []),
        ...preferred,
        ...dbModels,
      ];
      return Array.from(new Set(ordered.filter((m) => m && !deadSlugCache.has(m))));
    }

    async function runNvidiaDomainTask(domainKey, pools, systemPrompt, userPrompt, maxTokens = 1400) {
      const { url, anon: sbAnon } = resolveSupabaseCredentials();
      const userJwt = getActiveUserAccessToken();
      if (!userJwt || !sbAnon) {
        return { ok: false, error: "Login diperlukan untuk ringkasan AI." };
      }

      const proxyEp =
        (Array.isArray(pools?.nvidiaProxies) && pools.nvidiaProxies.find((u) => String(u).includes("/functions/v1/ai-proxy"))) ||
        (url ? `${url.replace(/\/+$/, "")}/functions/v1/ai-proxy` : DEFAULT_NIM_PROXY);

      let lastErr = "AI Proxy gagal dihubungi";
      const candidates = getDomainModelCandidates(domainKey, pools?.nvidiaModelsFromDb || []);

      for (const model of candidates) {
        try {
          const res = await fetchWithTimeout(
            proxyEp,
            {
              method: "POST",
              headers: {
                apikey: sbAnon,
                Authorization: `Bearer ${userJwt}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                module: "news",
                model,
                messages: [
                  { role: "system", content: systemPrompt },
                  { role: "user", content: userPrompt },
                ],
                temperature: 0.2,
                max_tokens: maxTokens,
              }),
            },
            21000
          );

          if (!res.ok) {
            lastErr = `HTTP ${res.status}`;
            if (res.status === 401 || res.status === 403) {
              return { ok: false, error: "Sesi login diperlukan untuk ringkasan AI." };
            }
            if (res.status === 404 || res.status === 410) {
              deadSlugCache.add(model);
            }
            continue;
          }

          const json = await res.json();
          const rawText = json.choices?.[0]?.message?.content?.trim() || "";
          const cleanText = stripThinking(rawText);
          if (cleanText) {
            verifiedSlugCache.set(domainKey, model);
            const shortSlug = model.split("/").pop();
            return {
              ok: true,
              text: cleanText,
              rawModel: shortSlug,
              engine: `NVIDIA (${shortSlug})`,
            };
          }
        } catch (err) {
          lastErr = err?.name === "AbortError" ? "Timeout 21s AI Proxy" : "AI Proxy gagal dihubungi";
        }
      }
      return { ok: false, error: lastErr };
    }

    function isValidText(val, minLen = 10) {
      const s = String(val || "").trim();
      if (s.length < minLen) return false;
      if (/menyusun ringkasan|menyusun penjelasan|menyusun peta|menyelaraskan data|python-filter|verifikasi silang python/i.test(s)) return false;
      if (minLen >= 45 && !/[.!?]$/.test(s) && s.split(/\s+/).length < 8) return false;
      return true;
    }

    return {
      getActiveNewsTier,
      isSourceAllowedForTier,
      findGlobalSupabaseClient,
      getActiveUserAccessToken,
      resolveSupabaseCredentials,
      loadNvidiaOnlyPools,
      isMarketRelevant,
      fetchRssItemsDual,
      fetchRealTimeGlobalFeeds,
      getDomainModelCandidates,
      runNvidiaDomainTask,
      isValidText,
    };
  }

  global.GFXCNewsFeeds = { createFeedsController };
})(typeof window !== "undefined" ? window : globalThis);
