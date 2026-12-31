/* GFXC News AI Consensus, Cache, Python Snapshot & Scheduler — diekstrak dari news-carousel.js */
(function (global) {
  "use strict";

function _gfxCleanConsText(raw) {
  const map = {
    "BAD FOR GOLD": "tekanan turun emas",
    "BAD FOR XAU/USD": "tekanan turun emas",
    "GOOD FOR GOLD": "dukungan naik emas",
    "GOOD FOR XAU/USD": "dukungan naik emas",
    "GOOD FOR USD": "penguatan dolar AS",
    "GOOD FOR DXY": "penguatan dolar AS",
    "BAD FOR USD": "pelemahan dolar AS",
    "BAD FOR DXY": "pelemahan dolar AS",
  };
  return String(raw || "")
    .replace(/\s+[\u2013\u2014-]\s*(?:GOOD|BAD)\s+FOR\b[\s\S]*$/i, "")
    .replace(/^\s*(?:GOOD|BAD)\s+FOR\s+(?:USD|GOLD|XAU\/USD|DXY)\s*[:\u2013\u2014-]\s*/i, "")
    .replace(/\s*\((?:GOOD|BAD)\s+FOR\s+(?:USD|GOLD|XAU\/USD|DXY)\)/gi, "")
    .replace(/\b(?:GOOD|BAD)\s+FOR\s+(?:USD|GOLD|XAU\/USD|DXY)\b/gi,
      (m) => map[m.toUpperCase().replace(/\s+/g, " ")] || "")
    .replace(/\s+([.,;!?])/g, "$1")
    .replace(/\.{2,}/g, ".")
    .replace(/\s{2,}/g, " ")
    .trim();
}



  function createAiController(deps) {
    const {
      state,
      CACHE_KEY,
      gfxcDistributeBuckets,
      buildDeterministicMaster,
      buildSmartOfflineFallback,
      explainSingleNewsFallback,
      parseJsonSafely,
      fetchLiveBloombergTickerQuotes,
      updateTickerTrackOnly,
      getActiveNewsTier,
      getActiveUserAccessToken,
      fetchRealTimeGlobalFeeds,
      isValidText,
      loadNvidiaOnlyPools,
      runNvidiaDomainTask,
      badgeColor,
      renderCarouselContent,
      gfxcGetWib2hSlotKey,
      getActiveUpdateIntervalMs,
      getScheduleShortLabel,
    } = deps || {};
    if (!state) throw new Error("GFXCNewsAi: deps.state wajib disediakan.");

    const SLIDE_KEYS = [
      "nemotron_1_ultra",
      "nemotron_2_lightning",
      "nemotron_3_super",
      "nemotron_4_bolt_nano"
    ];

    function gfxcInferDirection(verdict, bias) {
      const pick = (s) => {
        const t = String(s || "").toUpperCase();
        if (/\b(BULLISH|BULL|NAIK|MENGUAT|BUY|POSITIF|POSITIVE|UPSIDE|UPTREND)\b/.test(t)) return "BULLISH";
        if (/\b(BEARISH|BEAR|TURUN|MELEMAH|SELL|NEGATIF|NEGATIVE|DOWNSIDE|DOWNTREND)\b/.test(t)) return "BEARISH";
        return "";
      };
      return pick(verdict) || pick(bias) || "NEUTRAL";
    }

    function gfxcApplyConsensusToMaster(snap) {
        const cons = snap && (snap.consensus || (snap.slides && snap.slides.nemotron_5_consensus));
        if (!state.masterSlide || !cons || !cons.gold || !cons.usd) return false;
        const label = cons.slot_label || snap.slot_label || "";
        state.masterSlide.status = label ? `Auto 2 Jam (${label})` : "Auto 2 Jam";
        state.masterSlide.usdVerdict = cons.usd.verdict || cons.usd.bias || "NETRAL";
        state.masterSlide.usdDirection = gfxcInferDirection(cons.usd.verdict, cons.usd.bias);
        const _uOne = _gfxCleanConsText(cons.usd.explanation || cons.usd.bias || ""); state.masterSlide.usdReason = _uOne ? (/[.!?]$/.test(_uOne) ? _uOne : _uOne + ".") : state.masterSlide.usdReason;
        state.masterSlide.goldVerdict = cons.gold.verdict || cons.gold.bias || "NETRAL";
        state.masterSlide.goldDirection = gfxcInferDirection(cons.gold.verdict, cons.gold.bias);
        const _gOne = _gfxCleanConsText(cons.gold.explanation || cons.gold.bias || ""); state.masterSlide.goldReason = _gOne ? (/[.!?]$/.test(_gOne) ? _gOne : _gOne + ".") : state.masterSlide.goldReason;
        return true;
      }

    function gfxcParseWibTimestamp(raw) {
      if (typeof raw === "number" && Number.isFinite(raw)) return raw;
      if (!raw || typeof raw !== "string") return 0;
      const m = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?/);
      if (!m) {
        const f = Date.parse(raw);
        return Number.isFinite(f) ? f : 0;
      }
      const ts = Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || "00"}+07:00`);
      return Number.isFinite(ts) ? ts : 0;
    }

    function hasPendingSummaries() {
      const slidePending = state.aiSlides.some((s) =>
        /menyusun ringkasan|merangkum intisari|python-filter|pending-browser-ai|menyinkronkan/i.test(
          `${s.aboutNews || ""} ${s.engineUsed || ""}`
        )
      );
      const masterPending = /menyusun ringkasan|menyusun penjelasan|menyusun peta|menyelaraskan data/i.test(
        `${state.masterSlide.usdVerdict} ${state.masterSlide.goldVerdict} ${state.masterSlide.unifiedSummary}`
      );
      return slidePending || masterPending;
    }

    function restoreCache() {
      if (window.GFXCNewsStore?.restoreState) {
        return window.GFXCNewsStore.restoreState(state, {
          getToken: getActiveUserAccessToken,
          getSlotKey: gfxcGetWib2hSlotKey,
        });
      }
      return false;
    }

    function saveCache() {
      if (window.GFXCNewsStore?.saveState) {
        return window.GFXCNewsStore.saveState(state, {
          getToken: getActiveUserAccessToken,
          getSlotKey: gfxcGetWib2hSlotKey,
        });
      }
      return false;
    }

    function purgeOldSlotCaches(currentSlot) {
      try {
        const legacyKeys = [
          "gfxc_news_all_nvidia_cache_v21",
          "gfxc_news_all_nvidia_cache_v22",
          "gfxc_news_all_nvidia_cache_v23",
          "gfxc_news_all_nvidia_cache_v24",
          "gfxc_news_all_nvidia_cache_v25"
        ];
        legacyKeys.forEach((k) => {
          try { localStorage.removeItem(k); } catch (_) {}
        });
        const rawActive = localStorage.getItem(CACHE_KEY);
        if (rawActive) {
          const parsedActive = JSON.parse(rawActive);
          if (parsedActive && parsedActive.slotKey && parsedActive.slotKey !== currentSlot) {
            localStorage.removeItem(CACHE_KEY);
          }
        }
      } catch (_) {}
    }

    async function tryLoadPythonAiSnapshot(activeIntervalMs) {
      try {
        if (!getActiveUserAccessToken()) return { gotNews: false, hasFullAi: false };
        const res = await fetchWithTimeout("./data/nemotron_family.json?t=" + Math.floor(Date.now() / 60000), {
          cache: "no-store",
        }, 4500);
        if (!res.ok) return { gotNews: false, hasFullAi: false };
        const snap = await res.json();
        const _snapTs = gfxcParseWibTimestamp(
          (snap && snap.generatedAtTs) ||
          (snap && snap.updated_at_wib) ||
          (snap && snap.consensus && snap.consensus.updated_at_wib) ||
          ""
        );
        if (!snap || !_snapTs) return { gotNews: false, hasFullAi: false };
        const snapAgeMs = Date.now() - _snapTs;
        const snapGraceMs = 35 * 60 * 1000;
        if (snapAgeMs >= activeIntervalMs + snapGraceMs) return { gotNews: false, hasFullAi: false };
        const isWithinGrace = snapAgeMs >= activeIntervalMs;
        if (!Array.isArray(snap.rawMacroNews) && Array.isArray(snap.items) && snap.items.length) {
          snap.rawMacroNews = snap.items;
        }

        if (Array.isArray(snap.feedSourcesActive)) state.feedSourcesActive = snap.feedSourcesActive;
        if (Array.isArray(snap.rawMacroNews) && snap.rawMacroNews.length) {
          state.rawMacroNews = snap.rawMacroNews.filter((x) => !/forex factory|menunggu rilis/i.test(`${x.source} ${x.summary}`));
        }
        if (Array.isArray(snap.rawGlobalNews) && snap.rawGlobalNews.length) {
          state.rawGlobalNews = snap.rawGlobalNews.filter((x) => !/forex factory|menunggu rilis/i.test(`${x.source} ${x.summary}`));
        }

        const hasFullAi = Boolean(
          snap.hasFullAi &&
          Array.isArray(snap.aiSlides) &&
          snap.aiSlides.length === 4 &&
          snap.aiSlides.every((s) => s.engineUsed && !/python-filter|pending|fallback/i.test(s.engineUsed))
        );

        const _pkgSnap = getActiveNewsTier();
      const _tierPack = snap?.tier_packages?.[_pkgSnap.tier];
      if (_tierPack && Array.isArray(_tierPack.articles) && _tierPack.articles.length) {
        state.rawMacroNews = _tierPack.articles.slice(0, _pkgSnap.maxArticles);
      }
        const hasAnySlideItems = Boolean(
          snap.slides &&
          ["nemotron_1_ultra", "nemotron_2_lightning", "nemotron_3_super", "nemotron_4_bolt_nano"].some(
            (k) => Array.isArray(snap.slides[k]?.items) && snap.slides[k].items.length > 0
          )
        );
        const hasNemotronFamily = Boolean(
          snap.slides &&
          (hasAnySlideItems || (Array.isArray(snap.items) && snap.items.length > 0)) &&
          snap.consensus &&
          snap.consensus.gold &&
          snap.consensus.usd
        );
        const isSnapshotUsable = hasFullAi || hasNemotronFamily;

        if (hasFullAi) {
          state.aiSlides = snap.aiSlides;
          if (snap.masterSlide) Object.assign(state.masterSlide, snap.masterSlide);
        } else if (hasNemotronFamily) {
          const _distBuckets = gfxcDistributeBuckets(snap);
          const _mapKeys = ["nemotron_1_ultra", "nemotron_2_lightning", "nemotron_3_super", "nemotron_4_bolt_nano"];
          const _engTag = "";
          _mapKeys.forEach((bk, bi) => {
            const b = snap.slides && snap.slides[bk];
            const bItems = _distBuckets[bi] || [];
            if (state.aiSlides[bi] && bItems.length) {
              const _cleanSrc = (v) => String(v || "").replace(/^(?:FreshRSS|IndoScraping|GNews|WorldMonitor)\s*[-•|:]\s*/i, "").trim();
          const _cleanSum = (v) => String(v || "")
            .replace(/\s*Dampak terukur Rust:[^.]*\./gi, "")
            .replace(/\s*\(Sumber judul:\s*["“]?[\s\S]*?["”]?\)\s*$/i, "")
            .trim();
          const _aiActive = Boolean(snap.engine_meta && snap.engine_meta.ai_nim_used);
          state.aiSlides[bi].items = bItems.map((it) => ({
            title: String(it.title || "").replace(/\s*(?:\||I)\s+via\s+[A-Za-z0-9][^\n.!?]{0,55}(?:Link to the full story[^\n]*)?$/i, "").replace(/Link to the full story in the comments(?:\s+section)?\.?$/i, "").trim(),
            summary: _cleanSum(it.summary || it.description || ""),
            source: _cleanSrc(it.source || "Sumber Berita"),
            url: /^https?:\/\//i.test(String(it.url || it.link || "")) ? String(it.url || it.link) : "",
            published_wib: it.published_wib || snap.slot_label || "",
            impact: it.pillar || it.impact || "BERITA PASAR",
            currency: it.currency || "",
            raw_excerpt: String(it.raw_excerpt || it.excerpt || "").trim(),
            excerpt_status: String(it.excerpt_status || "").trim(),
          }));
          state.aiSlides[bi].engineUsed = _engTag;
          const _slideAiNote = b && (b.aboutNews || b.aiSummary || b.ai_summary || "");
          state.aiSlides[bi].aboutNews = _slideAiNote
            ? String(_slideAiNote).trim()
            : (_aiActive
              ? (bItems || []).map((it) => { const _cl = (v) => String(v || "").replace(/^(?:Fokus makro ekonomi dunia|FXStreet, forex, mata uang dunia|Geopolitik penggerak pasar|Sentimen pasar & komoditas regional)[\s\S]*$/i, "").replace(/belum ada katalis arah kuat[\s\S]*$/i, "").replace(/Ringkasan AI belum tersedia[\s\S]*$/i, "").replace(/^Katalis terdeteksi:[\s\S]*$/i, "").replace(/\s*(?:\||I)\s+via\s+[A-Za-z0-9][^\n.!?]{0,55}(?:Link to the full story[^\n]*)?$/i, "").replace(/Link to the full story in the comments(?:\s+section)?\.?$/i, "").replace(/berita terverifikasi\s*:[\s\S]*$/i, "").replace(/[()]/g, "").trim(); return _cl(it && it.summary) || _cl(it && it.title); }).filter(Boolean).slice(0, 3).map((t) => "• " + t).join("\n")
              : (bItems || []).map((it) => { const _cl = (v) => String(v || "").replace(/^(?:Fokus makro ekonomi dunia|FXStreet, forex, mata uang dunia|Geopolitik penggerak pasar|Sentimen pasar & komoditas regional)[\s\S]*$/i, "").replace(/belum ada katalis arah kuat[\s\S]*$/i, "").replace(/Ringkasan AI belum tersedia[\s\S]*$/i, "").replace(/^Katalis terdeteksi:[\s\S]*$/i, "").replace(/\s*(?:\||I)\s+via\s+[A-Za-z0-9][^\n.!?]{0,55}(?:Link to the full story[^\n]*)?$/i, "").replace(/Link to the full story in the comments(?:\s+section)?\.?$/i, "").replace(/berita terverifikasi\s*:[\s\S]*$/i, "").replace(/[()]/g, "").trim(); return _cl(it && it.summary) || _cl(it && it.title); }).filter(Boolean).slice(0, 3).map((t) => "• " + t).join("\n"));
            }
          });
          if (state.masterSlide) {
            if (!gfxcApplyConsensusToMaster(snap)) {
              state.masterSlide.status = snap.slot_label ? `Auto 2 Jam (${snap.slot_label})` : "Auto 2 Jam";
            }
            if (Array.isArray(snap.majorEvents) && snap.majorEvents.length) {
              state.masterSlide.majorEvents = snap.majorEvents;
            }
            if (snap.correlationMap) {
              state.masterSlide.correlationMap = snap.correlationMap;
            } else if (snap.consensus?.gold && snap.consensus?.usd) {
              state.masterSlide.correlationMap = `Konsensus ${_engTag} menilai XAU/USD: ${snap.consensus.gold.verdict} (skor ${snap.consensus.gold.score}) dan USD/DXY: ${snap.consensus.usd.verdict} (skor ${snap.consensus.usd.score}).`;
            }
            if (snap.unifiedSummary && String(snap.unifiedSummary).trim()) {
          state.masterSlide.unifiedSummary = String(snap.unifiedSummary).trim();
        } else {
          const _ge = snap.consensus?.gold?.explanation ? String(snap.consensus.gold.explanation).trim() : "";
          const _ue = snap.consensus?.usd?.explanation ? String(snap.consensus.usd.explanation).trim() : "";
          state.masterSlide.unifiedSummary = [_ue, _ge].filter(Boolean).join(" ") || "";
        }
          }
        }

        if (isSnapshotUsable) {
          state.lastUpdatedTs = _snapTs;
          try {
            if (typeof gfxcGetWib2hSlotKey === "function") {
              const _slotNow = gfxcGetWib2hSlotKey();
              state.slotKey = _slotNow;
              localStorage.setItem("gfxc_last_auto2h_slot", _slotNow);
            }
          } catch (_) {}
        }

        return {
          gotNews: state.rawMacroNews.length > 0 || state.rawGlobalNews.length > 0 || hasNemotronFamily,
          hasFullAi: isSnapshotUsable,
          isNemotronFamily: hasNemotronFamily,
          isWithinGrace,
          generatedAtTs: _snapTs,
        };
      } catch (_) {
        return { gotNews: false, hasFullAi: false };
      }
    }

    async function syncRealtimeNemotronSlides() {
      const root = document.getElementById("gfxc-news-swiper-root") || document.getElementById("view-news");
      if (!root) return;
      const slot = typeof gfxcGetWib2hSlotKey === "function" ? gfxcGetWib2hSlotKey() : String(Math.floor((Date.now() + 7 * 3600000) / 7200000));
      purgeOldSlotCaches(slot);

      if (!getActiveUserAccessToken() || getActiveNewsTier().locked) {
        root.querySelectorAll("[data-gfxc-realtime-list='1'], [data-gfxc-realtime-consensus='1']").forEach((el) => el.remove());
        root.querySelectorAll(".gfxc-news-slide, .swiper-slide, [data-nemotron-slide]").forEach((slideEl) => {
          Array.from(slideEl.children).forEach((ch) => {
            const txt = (ch.textContent || "").toLowerCase();
            if (txt.includes("swiss national bank") || txt.includes("0.8890 francs") || txt.includes("uk inflation") || txt.includes("menarik berita pasar valas") || txt.includes("menarik berita makro as")) {
              ch.style.display = "none";
            }
          });
        });
        // Jangan hapus CACHE_KEY & gfxc_last_auto2h_slot agar auth async tidak mereset siklus
        return;
      }

      let payload = null;
      try {
        const res = await fetchWithTimeout(`./data/nemotron_family.json?slot=${encodeURIComponent(slot)}&t=${Math.floor(Date.now() / 60000)}&t=${Math.floor(Date.now() / 300000)}`, { cache: "no-store" }, 6000);
        if (res.ok) payload = await res.json();
      } catch (_) {}

      if (!payload || !payload.slides) return;
      const snapTs = gfxcParseWibTimestamp(
        payload.generatedAtTs ||
        payload.updated_at_wib ||
        (payload.consensus && payload.consensus.updated_at_wib) ||
        ""
      );
      const snapSig = `${snapTs || payload.slot_label || slot}|${(payload.consensus && payload.consensus.updated_at_wib) || ""}`;

      const slideNodes = Array.from(root.querySelectorAll(".gfxc-news-slide, .swiper-slide, [data-nemotron-slide]"));
      if (!slideNodes.length) return;

      // Isi Slide #1 - #4 masing-masing dengan berita khusus repo-nya (anti duplikasi)
      SLIDE_KEYS.forEach((key, idx) => {
        const slideEl = slideNodes[idx];
        const bucket = payload.slides[key];
        if (!slideEl || !bucket || !Array.isArray(bucket.items) || !bucket.items.length) return;
        if (slideEl.querySelector(".gfxc-news-list") && state.aiSlides[idx] && Array.isArray(state.aiSlides[idx].items) && state.aiSlides[idx].items.length) return;

        let host = slideEl.querySelector("[data-gfxc-realtime-list='1']");
        if (!host) {
          // Sembunyikan kartu fallback statis lama di dalam slide ini
          Array.from(slideEl.children).forEach((ch) => {
            const txt = (ch.textContent || "").toLowerCase();
            if (txt.includes("swiss national bank") || txt.includes("0.8890 francs") || txt.includes("uk inflation") || txt.includes("menarik berita pasar valas") || txt.includes("menarik berita makro as")) {
              ch.style.display = "none";
            }
          });
          host = document.createElement("div");
          host.setAttribute("data-gfxc-realtime-list", "1");
          host.style.cssText = "display:flex;flex-direction:column;gap:10px;margin-top:10px;";
          slideEl.appendChild(host);
        }

        if (host.getAttribute("data-gfxc-snap-sig") === snapSig && host.children.length === bucket.items.length) return;
        host.setAttribute("data-gfxc-snap-sig", snapSig);
        host.innerHTML = bucket.items.map((item) => {
          const cleanSrc = String(item.source || "Sumber Berita").replace(/^(?:FreshRSS|IndoScraping|GNews|WorldMonitor)\s*[-•|:]\s*/i, "").trim();
          const cleanSum = String(item.summary || item.description || "")
            .replace(/\s*Dampak terukur Rust:[^.]*\./gi, "")
            .replace(/\s*\(Sumber judul:\s*["“]?[\s\S]*?["”]?\)\s*$/i, "")
            .trim();
          const rawUrl = String(item.url || item.link || "").trim();
          const linkHtml = /^https?:\/\//i.test(rawUrl)
            ? `<a href="${escapeHtml(rawUrl)}" target="_blank" rel="noopener noreferrer" style="font-size:10.5px;font-weight:700;color:#38bdf8;text-decoration:none;white-space:nowrap;">Baca sumber ↗</a>`
            : "";
          const timeLabel = item.published_wib || payload.slot_label || "";
          return `
          <article style="padding:12px 14px;border-radius:14px;background:rgba(15,23,42,0.84);border:1px solid rgba(56,189,248,0.22);">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
              <span style="font-size:10px;font-weight:800;letter-spacing:0.4px;color:#38bdf8;text-transform:uppercase;">${escapeHtml(item.pillar || bucket.subtitle)}</span>
              <span style="font-size:10px;color:#94a3b8;">${escapeHtml(timeLabel)}</span>
            </div>
            <h4 style="margin:0 0 6px 0;font-size:13.5px;font-weight:700;line-height:1.38;color:#f8fafc;">${escapeHtml(item.title)}</h4>
            ${cleanSum ? `<p style="margin:0 0 8px 0;font-size:12px;line-height:1.48;color:#cbd5e1;">${escapeHtml(cleanSum)}</p>` : ""}
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <span style="font-size:10.5px;color:#94a3b8;">Sumber: ${escapeHtml(cleanSrc)}</span>
              ${linkHtml}
            </div>
          </article>`;
        }).join("");
      });

      // Isi Slide #5 (All-NVIDIA) dengan Arah Emas & Arah USD Real-Time Hari Ini
      let consensusSlide = slideNodes[4] || slideNodes[slideNodes.length - 1];
      const cons = payload.consensus || payload.slides.nemotron_5_consensus;
      if (cons && cons.gold && cons.usd && state.masterSlide) {
        const _rawSlotWib = String(cons.slot_label || payload.slot_label || "").trim().replace(/^slot\s*/i, "");
        const _slotWib = _rawSlotWib ? (/wib/i.test(_rawSlotWib) ? _rawSlotWib : `${_rawSlotWib} WIB`) : "";
        const _updWib = String(cons.updated_at_wib || payload.updated_at_wib || "").trim();
        const _rtSig = `${snapTs}|${_slotWib}|${_updWib}|${cons.usd.bias || ""}|${cons.gold.bias || ""}|${cons.usd.goodFor || ""}|${cons.gold.goodFor || ""}|${String(cons.usd.explanation || "").slice(0, 80)}|${String(cons.gold.explanation || "").slice(0, 80)}`;
        const _masterPending = /MENYUSUN/i.test(`${state.masterSlide.usdVerdict || ""} ${state.masterSlide.goldVerdict || ""} ${state.masterSlide.usdReason || ""} ${state.masterSlide.goldReason || ""}`);
        if (_masterPending || (snapTs > 0 && Number(state.lastUpdatedTs || 0) !== snapTs) || state.masterSlide._rtSig !== _rtSig) {
          gfxcApplyConsensusToMaster(payload);
          state.masterSlide.slotWib = _slotWib;
          state.masterSlide.updatedAtWib = _updWib;
          state.masterSlide.usdBias = String(cons.usd.bias || "");
          state.masterSlide.goldBias = String(cons.gold.bias || "");
          state.masterSlide.usdGoodFor = String(cons.usd.goodFor || "");
          state.masterSlide.usdBadFor = String(cons.usd.badFor || "");
          state.masterSlide.goldGoodFor = String(cons.gold.goodFor || "");
          state.masterSlide.goldBadFor = String(cons.gold.badFor || "");
          state.masterSlide._rtSig = _rtSig;
          if (snapTs > 0) state.lastUpdatedTs = snapTs;
          try { if (typeof saveCache === "function") saveCache(); } catch (_) {}
          try {
            if (typeof renderCarouselContent === "function") {
              renderCarouselContent();
              const freshSlides = Array.from(document.querySelectorAll(".gfxc-news-slide, .swiper-slide, [data-nemotron-slide]"));
              if (freshSlides.length) consensusSlide = freshSlides[freshSlides.length - 1];
            }
          } catch (_) {}
        }
      }
      if (consensusSlide) {
        consensusSlide.querySelectorAll("[data-gfxc-realtime-consensus='1']").forEach((el) => el.remove());
      }
      if (false && consensusSlide && cons && cons.gold && cons.usd) {
                    let cHost = consensusSlide.querySelector("[data-gfxc-realtime-consensus='1']");
                    const _rtAnchor = consensusSlide.querySelector("[data-gfxc-realtime-anchor='1']") || consensusSlide.querySelector(".gfxc-direction-grid");
                    if (!cHost) {
                        cHost = document.createElement("div");
                        cHost.setAttribute("data-gfxc-realtime-consensus", "1");
                        cHost.style.cssText = "display:flex;flex-direction:column;gap:10px;margin:10px 0 12px;";
                    }
                    if (_rtAnchor && cHost.previousElementSibling !== _rtAnchor) {
                        _rtAnchor.insertAdjacentElement("afterend", cHost);
                    } else if (!cHost.parentNode) {
                        consensusSlide.appendChild(cHost);
                    }
                    if (cHost.getAttribute("data-gfxc-snap-sig") !== snapSig || !cHost.children.length) {
                        cHost.setAttribute("data-gfxc-snap-sig", snapSig);
                        const _rawSlotWib = String(cons.slot_label || payload.slot_label || "").trim().replace(/^slot\s*/i, "");
                        const _slotWib = _rawSlotWib ? (/wib/i.test(_rawSlotWib) ? _rawSlotWib : `${_rawSlotWib} WIB`) : "";
                        const _updWib = String(cons.updated_at_wib || payload.updated_at_wib || "").trim();
                        const _fmtMeta = () => "";
                        cHost.innerHTML = `
                            <div style="padding:13px 14px;border-radius:14px;background:rgba(15,23,42,0.9);border:1px solid rgba(56,189,248,0.35);">
                                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                                    <strong style="font-size:12px;letter-spacing:0.5px;color:#38bdf8;">ARAH DOLAR AS • USD/DXY • REAL-TIME HARI INI</strong>
                                    <span style="font-size:10px;font-weight:800;padding:3px 9px;border-radius:999px;${badgeColor(cons.usd.verdict)}">${escapeHtml(cons.usd.verdict)}</span>
                                </div>
                                
                                <p style="margin:0;font-size:12px;line-height:1.5;color:#cbd5e1;">${escapeHtml(_gfxCleanConsText(cons.usd.explanation))}</p>${(cons.usd.goodFor || cons.usd.badFor) ? `<div style="margin-top:8px;display:flex;flex-direction:column;gap:4px;font-size:11.5px;line-height:1.45;">${cons.usd.goodFor ? `<div style="color:#86efac;"><strong style="color:#4ade80;">GOOD FOR USD:</strong> ${escapeHtml(cons.usd.goodFor)}</div>` : ""}${cons.usd.badFor ? `<div style="color:#fca5a5;"><strong style="color:#f87171;">BAD FOR USD:</strong> ${escapeHtml(cons.usd.badFor)}</div>` : ""}</div>` : ""}
                            </div>
                            <div style="padding:13px 14px;border-radius:14px;background:rgba(15,23,42,0.9);border:1px solid rgba(250,204,21,0.35);">
                                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
                                    <strong style="font-size:12px;letter-spacing:0.5px;color:#facc15;">ARAH EMAS • XAU/USD • REAL-TIME HARI INI</strong>
                                    <span style="font-size:10px;font-weight:800;padding:3px 9px;border-radius:999px;${badgeColor(cons.gold.verdict)}">${escapeHtml(cons.gold.verdict)}</span>
                                </div>
                                
                                <p style="margin:0;font-size:12px;line-height:1.5;color:#cbd5e1;">${escapeHtml(_gfxCleanConsText(cons.gold.explanation))}</p>${(cons.gold.goodFor || cons.gold.badFor) ? `<div style="margin-top:8px;display:flex;flex-direction:column;gap:4px;font-size:11.5px;line-height:1.45;">${cons.gold.goodFor ? `<div style="color:#86efac;"><strong style="color:#4ade80;">GOOD FOR XAU:</strong> ${escapeHtml(cons.gold.goodFor)}</div>` : ""}${cons.gold.badFor ? `<div style="color:#fca5a5;"><strong style="color:#f87171;">BAD FOR XAU:</strong> ${escapeHtml(cons.gold.badFor)}</div>` : ""}</div>` : ""}
                            </div>
                        `;
        }
      }

      try {
        const existingRaw = localStorage.getItem(CACHE_KEY);
        const existing = existingRaw ? JSON.parse(existingRaw) : null;
        const effectiveTs = snapTs > 0 ? snapTs : (Number(state.lastUpdatedTs || 0) || Date.now());
        if (!existing || existing.slotKey !== slot || (snapTs > 0 && Number(existing.lastUpdatedTs || 0) !== snapTs)) {
          localStorage.setItem("gfxc_last_auto2h_slot", slot);
          state.slotKey = slot;
          state.lastUpdatedTs = effectiveTs;
          if (typeof saveCache === "function") {
            saveCache();
          }
        }
      } catch (_) {}
    }

      async function runScheduledAllNvidiaUpdate(force = false) {
        const _nowTs = Date.now();
        if (state.loading) {
          if (_nowTs - (state._loadingStartedAt || 0) < 90000) return;
          state.loading = false;
        }
        const _activePkg = getActiveNewsTier();
        if (!getActiveUserAccessToken() || _activePkg.locked) {
          await fetchLiveBloombergTickerQuotes();
          state.loading = false;
          renderCarouselContent();
          return;
        }
        const activeIntervalMs = getActiveUpdateIntervalMs();
        const _lastTs = Number(state.lastUpdatedTs || 0);
        const _curSlot = typeof gfxcGetWib2hSlotKey === "function" ? gfxcGetWib2hSlotKey() : "";
        const _savedSlot = (() => { try { return localStorage.getItem("gfxc_last_auto2h_slot") || ""; } catch (_) { return ""; } })();
        const _hasFreshTs = Boolean(_lastTs && _nowTs - _lastTs < activeIntervalMs);
        const _sameSlot = Boolean(_curSlot && _savedSlot && _curSlot === _savedSlot);
        const _liveCooldownUntil = (() => { try { return Number(localStorage.getItem("gfxc_auto2h_live_retry_after") || 0); } catch (_) { return 0; } })();

        if (!force && _hasFreshTs && (_sameSlot || !hasPendingSummaries())) {
          const _chkSnap = await tryLoadPythonAiSnapshot(activeIntervalMs);
          const _chkTs = Number((_chkSnap && _chkSnap.generatedAtTs) || state.lastUpdatedTs || 0);
          if (!_chkSnap || !_chkSnap.hasFullAi || !_chkTs || _lastTs === _chkTs) {
            return;
          }
          try { await fetchLiveBloombergTickerQuotes(); updateTickerTrackOnly(); } catch (_) {}
          saveCache();
          renderCarouselContent();
          if (_chkSnap.isNemotronFamily && typeof syncRealtimeNemotronSlides === "function") {
            setTimeout(syncRealtimeNemotronSlides, 0);
          }
          state.loading = false;
          return;
        }

        const _preSnap = await tryLoadPythonAiSnapshot(activeIntervalMs);
        if (!force && _preSnap.hasFullAi) {
          if (!_preSnap.isWithinGrace || !_lastTs || _lastTs !== _preSnap.generatedAtTs) {
            await fetchLiveBloombergTickerQuotes();
            updateTickerTrackOnly();
            saveCache();
            renderCarouselContent();
            if (_preSnap.isNemotronFamily && typeof syncRealtimeNemotronSlides === "function") {
              setTimeout(syncRealtimeNemotronSlides, 0);
            }
          }
          state.loading = false;
          return;
        }

        if (!force && _liveCooldownUntil > _nowTs && (_lastTs || _preSnap.gotNews)) {
          return;
        }

        try { localStorage.setItem("gfxc_auto2h_live_retry_after", String(_nowTs + 15 * 60 * 1000)); } catch (_) {}
        state._loadingStartedAt = _nowTs;
        state.loading = true;
        renderCarouselContent();

        try {
          const snapStatus = _preSnap;
          if (!force && snapStatus.hasFullAi) {
            await fetchLiveBloombergTickerQuotes();
            updateTickerTrackOnly();
            state.loading = false;
            saveCache();
            renderCarouselContent();
            return;
          }

          const [pools, feeds] = await Promise.all([
            loadNvidiaOnlyPools(),
            snapStatus.gotNews
              ? fetchLiveBloombergTickerQuotes().then(() => ({
                  macroItems: state.rawMacroNews,
                  globalItems: state.rawGlobalNews,
                }))
              : fetchRealTimeGlobalFeeds(),
          ]);

          const macroDigest = feeds.macroItems
            .slice(0, 6)
            .map((m, i) => `${i + 1}. [${m.source}] ${m.title} — ${m.summary}`)
            .join("\n");

          const globalDigest = feeds.globalItems
            .slice(0, 6)
            .map((g, i) => `${i + 1}. [${g.source}] ${g.title} — ${g.summary}`)
            .join("\n");

          const allNewsDigest = `BERITA MAKRO & BANK SENTRAL:\n${macroDigest}\n\nBERITA VALAS, KRIPTO & GEOPOLITIK:\n${globalDigest}`;

          const tasks = [
            {
              idx: 0,
              domain: "macro",
              sys: "Anda adalah jurnalis dan analis makroekonomi GenZ Forex. Ringkas isi berita makro berikut dalam 3 kalimat Bahasa Indonesia yang jelas dan informatif untuk trader.",
              prompt: `Ringkas berita makro AS, arah suku bunga The Fed, DXY, dan Emas (XAU/USD) dari daftar berita berikut:\n\n${allNewsDigest}`,
              maxTokens: 2400,
            },
            {
              idx: 1,
              domain: "volatility",
              sys: "Anda adalah analis pasar Forex & Crypto GenZ Forex. Ringkas isi berita valas & kripto berikut dalam 3 kalimat Bahasa Indonesia yang jelas.",
              prompt: `Ringkas berita pergerakan Forex mayor (EUR/USD, GBP/USD, USD/JPY, USD/IDR) dan Crypto (BTC/ETH/SOL) dari daftar berikut:\n\n${allNewsDigest}`,
              maxTokens: 2200,
            },
            {
              idx: 2,
              domain: "geopolitics",
              sys: "Anda adalah analis geopolitik & komoditas GenZ Forex. Ringkas berita geopolitik, energi, dan safe-haven Emas dalam 3 kalimat Bahasa Indonesia.",
              prompt: `Ringkas berita geopolitik, harga minyak dunia, dan dampaknya terhadap Emas (XAU/USD) dari daftar berikut:\n\n${allNewsDigest}`,
              maxTokens: 2200,
            },
            {
              idx: 3,
              domain: "filter",
              sys: "Anda adalah editor berita utama GenZ Forex. Rangkum 3 poin/kalimat intisari berita paling penting yang terkonfirmasi di lintas media hari ini dalam Bahasa Indonesia (JANGAN menyebut kata Python atau jumlah berita).",
              prompt: `Rangkum intisari berita paling krusial lintas 12 sumber berita berikut:\n\n${allNewsDigest}`,
              maxTokens: 2200,
            },
          ];

          const slideResults = await Promise.all(
            tasks.map((t) => runNvidiaDomainTask(t.domain, pools, t.sys, t.prompt, t.maxTokens))
          );

          slideResults.forEach((res, i) => {
            const domain = tasks[i].domain;
            if (res.ok && isValidText(res.text, 55)) {
              state.aiSlides[i].aboutNews = res.text;
              state.aiSlides[i].engineUsed = res.engine;
              state.aiSlides[i].keyStatus = `Ringkasan AI Aktif • 12 Sumber Berita`;
            } else {
              state.aiSlides[i].aboutNews = buildSmartOfflineFallback(feeds, domain);
              state.aiSlides[i].engineUsed = "";
              state.aiSlides[i].keyStatus = `12 Sumber Berita Terhubung`;
            }
          });

          const translateItemsToIndo = async (itemsList) => {
            if (!itemsList.length) return itemsList;
            const rawJson = JSON.stringify(
              itemsList.slice(0, 4).map((x) => ({ title: x.title, summary: x.summary }))
            );
            const trPrompt = `Terjemahkan dan ringkas judul serta isi berita finansial berikut ke Bahasa Indonesia yang natural dan jelas (pertahankan istilah pasar seperti The Fed, FOMC, DXY, XAU/USD). Balas HANYA JSON array [{"title":"...","summary":"..."}]:\n${rawJson}`;

            const trRes = await runNvidiaDomainTask(
              "filter",
              pools,
              "Terjemahkan JSON berita finansial ke Bahasa Indonesia yang jelas. Balas HANYA JSON array valid.",
              trPrompt,
              1100
            );

            if (trRes.ok) {
              const arr = parseJsonSafely(trRes.text);
              if (Array.isArray(arr)) {
                return itemsList.slice(0, 4).map((orig, i) => ({
                  ...orig,
                  title: arr[i]?.title || orig.title,
                  summary: arr[i]?.summary || orig.summary,
                }));
              }
            }
            return itemsList.slice(0, 4);
          };

          const [indoMacro, indoGlobal] = await Promise.all([
            translateItemsToIndo(feeds.macroItems),
            translateItemsToIndo(feeds.globalItems),
          ]);

          state.aiSlides[0].items = indoMacro.slice(0, 4);
          state.aiSlides[1].items = [...indoGlobal.slice(0, 2), ...indoMacro.slice(1, 3)].slice(0, 4);
          state.aiSlides[2].items = [...indoGlobal.slice(2, 4), ...indoMacro.slice(0, 2)].slice(0, 4);
          state.aiSlides[3].items = [
            { title: "Hasil Rangkuman • Makro AS & The Fed", impact: "MAKRO & FED", source: "Nvidia Nemotron Bolt & Nano", published_wib: "", summary: state.aiSlides[0].aboutNews, is_digest: true },
            { title: "Hasil Rangkuman • Geopolitik & Emas", impact: "GEOPOLITIK & XAU", source: "Nvidia Nemotron Bolt & Nano", published_wib: "", summary: state.aiSlides[1].aboutNews, is_digest: true },
            { title: "Hasil Rangkuman • Yield, FX & Komoditas", impact: "YIELD & FX", source: "Nvidia Nemotron Bolt & Nano", published_wib: "", summary: state.aiSlides[2].aboutNews, is_digest: true },
          ];

          const fourReports = state.aiSlides
            .map((s, idx) => `Ringkasan ${idx + 1} (${s.aiName}): ${s.aboutNews}`)
            .join("\n\n");

          const masterPrompt = `Anda adalah keluarga NVIDIA Nemotron (nvidia/nemotron-3.5-lightning-30b-a3b) untuk GenZ Forex.
    Tugas Anda adalah MERINGKAS BERITA UTAMA dari 12 sumber berikut dan MENJELASKAN dampaknya terhadap Dolar AS (USD/DXY) dan Emas (XAU/USD) dalam Bahasa Indonesia yang jelas dan mendalam (JANGAN membuat jadwal kalender atau menulis kata Python/detik proses).

    Ringkasan 4 Cabang:
    ${fourReports}

    Daftar Berita Aktual:
    ${allNewsDigest}

    Balas HANYA JSON valid persis seperti struktur ini:
    {
      "usdDirection": "BULLISH atau BEARISH atau NEUTRAL",
      "usdVerdict": "GOOD FOR USD (Menguat) atau BAD FOR USD (Melemah) atau NETRAL / MIXED",
      "usdReason": "2-4 kalimat utuh Bahasa Indonesia yang bebas typo, 100% konsisten dengan usdDirection/usdVerdict, TANPA label GOOD FOR atau BAD FOR.",
      "goldDirection": "BULLISH atau BEARISH atau NEUTRAL",
      "goldVerdict": "GOOD FOR GOLD (Naik) atau BAD FOR GOLD (Turun) atau NETRAL / MIXED",
      "goldReason": "2-4 kalimat utuh Bahasa Indonesia yang bebas typo, 100% konsisten dengan goldDirection/goldVerdict, TANPA label GOOD FOR atau BAD FOR.",
      "majorEvents": [
        {
          "event": "Judul berita utama dalam Bahasa Indonesia yang jelas",
          "usdImpact": "GOOD FOR USD atau BAD FOR USD atau NETRAL",
          "goldImpact": "GOOD FOR GOLD atau BAD FOR GOLD atau NETRAL",
          "note": "Ringkasan isi berita tersebut dan penjelasan 2 kalimat kenapa berdampak terhadap USD dan Emas"
        }
      ],
      "correlationMap": "Penjelasan 2-3 kalimat hubungan antar-berita makro, geopolitik, harga minyak, DXY, dan XAU/USD.",
      "unifiedSummary": "Ringkasan berita & penjelasan lengkap dalam 4 poin (• Inti Berita Makro, • Berita Geopolitik & Komoditas, • Pengaruh ke USD, Emas & Forex, • Kesimpulan Praktis Trader)."
    }`;

          const masterRes = await runNvidiaDomainTask(
            "synthesizer",
            pools,
            "Anda adalah keluarga NVIDIA Nemotron (nvidia/nemotron-3.5-lightning-30b-a3b) untuk GenZ Forex. Balas HANYA objek JSON valid tanpa teks tambahan.",
            masterPrompt,
            2400
          );

          const guaranteedMaster = buildDeterministicMaster({ macroItems: indoMacro, globalItems: indoGlobal });
          const parsedMaster = masterRes.ok ? parseJsonSafely(masterRes.text) : null;

          if (parsedMaster && typeof parsedMaster === "object") {
            if (isValidText(parsedMaster.usdDirection)) guaranteedMaster.usdDirection = String(parsedMaster.usdDirection).toUpperCase();
            if (isValidText(parsedMaster.usdVerdict)) guaranteedMaster.usdVerdict = parsedMaster.usdVerdict;
            if (isValidText(parsedMaster.usdReason)) guaranteedMaster.usdReason = parsedMaster.usdReason;
            if (isValidText(parsedMaster.goldDirection)) guaranteedMaster.goldDirection = String(parsedMaster.goldDirection).toUpperCase();
            if (isValidText(parsedMaster.goldVerdict)) guaranteedMaster.goldVerdict = parsedMaster.goldVerdict;
            if (isValidText(parsedMaster.goldReason)) guaranteedMaster.goldReason = parsedMaster.goldReason;

            if (Array.isArray(parsedMaster.majorEvents) && parsedMaster.majorEvents.length) {
              const validEvents = parsedMaster.majorEvents
                .filter((ev) => ev && isValidText(ev.event))
                .slice(0, 4)
                .map((ev) => ({
                  event: ev.event,
                  usdImpact: isValidText(ev.usdImpact) ? ev.usdImpact : guaranteedMaster.majorEvents[0]?.usdImpact || "NETRAL",
                  goldImpact: isValidText(ev.goldImpact) ? ev.goldImpact : guaranteedMaster.majorEvents[0]?.goldImpact || "NETRAL",
                  note: isValidText(ev.note) ? ev.note : explainSingleNewsFallback({ title: ev.event, summary: "", source: "12 Feed" }),
                }));
              if (validEvents.length) guaranteedMaster.majorEvents = validEvents;
            }

            if (isValidText(parsedMaster.correlationMap)) {
              guaranteedMaster.correlationMap = parsedMaster.correlationMap;
            }
            if (isValidText(parsedMaster.unifiedSummary)) {
              guaranteedMaster.unifiedSummary = parsedMaster.unifiedSummary;
            }
          }

          const nowTs = Date.now();
          const jam = new Date(nowTs).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
          const schedTag = getScheduleShortLabel(nowTs);
          const modelTag = masterRes.rawModel || "nvidia/nemotron-3.5-lightning-30b-a3b";

          Object.assign(state.masterSlide, guaranteedMaster);
          state.masterSlide.activeSynthesizerModel = modelTag;
          state.masterSlide.status = `Update ${jam} WIB • ${schedTag} (${modelTag})`;
          state.lastUpdatedTs = nowTs;
        } finally {
          state.loading = false;
          saveCache();
          renderCarouselContent();
        }
      }

    return {
      gfxcInferDirection,
      gfxcApplyConsensusToMaster,
      gfxcParseWibTimestamp,
      hasPendingSummaries,
      restoreCache,
      saveCache,
      purgeOldSlotCaches,
      tryLoadPythonAiSnapshot,
      syncRealtimeNemotronSlides,
      runScheduledAllNvidiaUpdate,
    };
  }

  global.GFXCNewsAi = { createAiController };
})(typeof window !== "undefined" ? window : globalThis);
