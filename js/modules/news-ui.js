/* GFXC News Styles, Layout Sync, Cards & Carousel Renderer — diekstrak dari news-carousel.js */
(function (global) {
  "use strict";

  function createUiController(deps) {
    const {
      state,
      CAROUSEL_ID,
      TICKER_ID,
      ensureBloombergFixedBar,
      getActiveNewsTier,
      isSourceAllowedForTier,
      getActiveUserAccessToken,
      getDirClass,
      updateTickerTrackOnly,
      getScheduleShortLabel,
      getActiveUpdateIntervalMs,
      hasPendingSummaries,
      runScheduledAllNvidiaUpdate,
    } = deps || {};
    if (!state) throw new Error("GFXCNewsUi: deps.state wajib disediakan.");

    const STYLE_ID = "gfxc-news-carousel-style";

    const TICKER_HEIGHT = 54;

    const CARD_TOP_GAP = 8;

    let layoutRafScheduled = false;

    const ALL_12_FEED_LABELS = [
        "Investing.com",
        "Bloomberg Technoz",
        "Bloomberg Feed",
        "CME Group",
        "The Feed",
        "CNBC",
        "FXStreet",
        "Crypto Global",
        "Forex Global",
        "MarketWatch",
        "Economy Global",
        "FedWatch",
      ];

    let isMounting = false;

    function injectStyles() {
      if (document.querySelector('link[href*="css/news-carousel.css"]')) return;
      if (document.getElementById(STYLE_ID)) return;
      const link = document.createElement("link");
      link.id = STYLE_ID;
      link.rel = "stylesheet";
      link.href = "css/news-carousel.css?v=1798211156";
      document.head.appendChild(link);
    }

    function formatRichText(str) {
      return escapeHtml(str)
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>");
    }

    function getTopHeaderBottom() {
      return globalThis.GenzUtils.getTopHeaderBottom({ excludeId: TICKER_ID, respectNoTopHeader: true });
    }

    function scheduleSyncFlushLayout() {
      if (layoutRafScheduled) return;
      layoutRafScheduled = true;
      requestAnimationFrame(() => {
        layoutRafScheduled = false;
        syncFlushLayout();
      });
    }

    function syncFlushLayout() {
      const bar = ensureBloombergFixedBar();
      const newsPanel = document.querySelector('[data-gfxc-news-host="1"]');
      const root = document.getElementById(CAROUSEL_ID);

      const isNewsActive = Boolean(newsPanel && newsPanel.offsetParent !== null && root);
      if (!isNewsActive) {
        if (bar.style.display !== "none") bar.style.display = "none";
        return;
      }

      const _topHdr = document.querySelector('.app-header, [data-gz-full-topbar="1"]');
      const _isTopHdrHidden = document.body.classList.contains('gz-no-top-header') || !_topHdr || _topHdr.offsetParent === null || getComputedStyle(_topHdr).display === 'none';
      const headerBottom = _isTopHdrHidden ? 0 : getTopHeaderBottom();
      if (bar.style.display !== "flex") bar.style.display = "flex";
      const desiredTop = `${headerBottom}px`;
      if (bar.style.top !== desiredTop) bar.style.top = desiredTop;

      let p = root.parentElement;
      while (p && p !== document.body) {
        const pRect = p.getBoundingClientRect();
        if (pRect.top > headerBottom + 4) {
          const cs = getComputedStyle(p);
          if (parseFloat(cs.paddingTop) > 2) p.style.paddingTop = "0px";
          if (parseFloat(cs.marginTop) > 2) p.style.marginTop = "0px";
        }
        p = p.parentElement;
      }

      const targetCardTop = headerBottom + TICKER_HEIGHT + CARD_TOP_GAP;
      const currentMarginTop = parseFloat(root.style.marginTop || "0") || 0;
      const currentRectTop = root.getBoundingClientRect().top;
      const delta = Math.round(targetCardTop - currentRectTop);

      if (Math.abs(delta) > 1) {
        root.style.marginTop = `${currentMarginTop + delta}px`;
      }

      const exactBottomHeight = `${Math.max(420, Math.floor(window.innerHeight - targetCardTop))}px`;
      if (root.style.height !== exactBottomHeight) {
        root.style.height = exactBottomHeight;
      }
    }

    function getPillClass(txt) {
      if (/\bGOOD\b/i.test(txt || "")) return "gfxc-pill-good";
      if (/\bBAD\b/i.test(txt || "")) return "gfxc-pill-bad";
      return "";
    }

    function badgeColor(tag) {
      const t = String(tag || "").toUpperCase();
      if (t.includes("GOOD")) return "background:rgba(8,153,129,0.22);color:#34d399;border:1px solid rgba(52,211,153,0.45);";
      if (t.includes("BAD")) return "background:rgba(242,54,69,0.22);color:#fb7185;border:1px solid rgba(251,113,133,0.45);";
      return "background:rgba(148,163,184,0.18);color:#cbd5e1;border:1px solid rgba(148,163,184,0.35);";
    }

    function renderCarouselContent() {
      const root = document.getElementById(CAROUSEL_ID);
      if (!root) return;
    if (!getActiveUserAccessToken()) {
      updateTickerTrackOnly();
      const _swRoot = document.getElementById("gfxc-news-swiper-root") || document.getElementById("view-news");
      if (_swRoot) {
        _swRoot.querySelectorAll("[data-gfxc-realtime-list='1'], [data-gfxc-realtime-consensus='1']").forEach((el) => el.remove());
      }
      root.innerHTML = `
        <section class="gfxc-news-slide" style="padding:20px 14px;text-align:center;border:1px solid rgba(148,163,184,0.28);background:rgba(15,23,42,0.92);">
          <div style="font-size:26px;line-height:1;margin-bottom:8px;">🔒</div>
          <div style="font-size:14px;font-weight:800;color:#f8fafc;margin-bottom:6px;">Login Diperlukan</div>
          <div style="font-size:12px;line-height:1.5;color:#cbd5e1;">Masuk ke akun Anda untuk mengakses berita pasar dan analisis AI.</div>
        </section>
      `;
      return;
    }
    const _gatePkg = getActiveNewsTier();
    if (_gatePkg.locked) {
      updateTickerTrackOnly();
      const lockedChipsHtml = ALL_12_FEED_LABELS.map((s) =>
        `<span class="gfxc-source-chip" style="opacity:0.42;">🔒 ${escapeHtml(s)}</span>`
      ).join("");
      const reasonText = _gatePkg.tier === "pemula"
        ? "Akun Anda aktif di <b>Paket Pemula</b>. Sesuai ketentuan paket, seluruh fitur <b>News, Kalender, Kalkulator, AI Scanner &amp; SNR/SND terkunci</b>."
        : "Akun Anda <b>belum berlangganan</b> paket aktif. Silakan aktifkan <b>Paket Pro</b> atau <b>Paket Eksklusif</b> untuk membuka akses News &amp; Keluarga NVIDIA Nemotron.";
      root.innerHTML = `
        <section class="gfxc-news-slide" style="padding:16px 14px;border:1px solid rgba(244,63,94,0.42);background:linear-gradient(180deg,rgba(15,23,42,0.97),rgba(9,13,22,0.99));">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 11px;margin-bottom:12px;border-radius:10px;background:rgba(244,63,94,0.15);border:1px solid rgba(244,63,94,0.45);color:#fda4af;font-size:11px;font-weight:800;">
            <span>🔒 ${escapeHtml(_gatePkg.label)}</span>
            <span>0 / 12 SUMBER</span>
          </div>
          <div style="text-align:center;padding:12px 6px 14px;">
            <div style="font-size:30px;line-height:1;margin-bottom:8px;">🔒</div>
            <div style="font-size:15px;font-weight:800;color:#f8fafc;margin-bottom:6px;">Akses News &amp; NVIDIA Nemotron Terkunci</div>
            <div style="font-size:12px;line-height:1.55;color:#cbd5e1;margin-bottom:14px;">${reasonText}</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">
              <button type="button" onclick="window.openPaketCheckout ? window.openPaketCheckout('pro') : document.querySelector('[data-tab=paket]')?.click()" style="padding:10px 10px;border-radius:10px;border:none;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-weight:800;font-size:11.5px;cursor:pointer;">Buka Paket Pro<br><span style="font-size:10px;font-weight:600;opacity:0.92;">6 Sumber • Nemotron Stabil</span></button>
              <button type="button" onclick="window.openPaketCheckout ? window.openPaketCheckout('eksklusif') : document.querySelector('[data-tab=paket]')?.click()" style="padding:10px 10px;border-radius:10px;border:none;background:linear-gradient(135deg,#f59e0b,#d97706);color:#0f172a;font-weight:800;font-size:11.5px;cursor:pointer;">Ambil Eksklusif<br><span style="font-size:10px;font-weight:700;opacity:0.92;">12 Sumber • Ultra 550B</span></button>
            </div>
          </div>
          <div style="font-size:10.5px;font-weight:700;color:#94a3b8;margin-bottom:6px;text-transform:uppercase;letter-spacing:0.4px;">12 Sumber Berita Terkunci:</div>
          <div class="gfxc-source-strip">${lockedChipsHtml}</div>
        </section>
      `;
      return;
    }

      updateTickerTrackOnly();

      const schedLabel = getScheduleShortLabel();
      const jamStr = state.lastUpdatedTs
        ? new Date(state.lastUpdatedTs).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB"
        : schedLabel;

      const activePkg = getActiveNewsTier();
    const activeSet = new Set(state.feedSourcesActive.map((x) => x.toLowerCase()));
    const badgeColor = activePkg.tier === "developer"
      ? "rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.42);color:#6ee7b7"
      : activePkg.tier === "eksklusif"
      ? "rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.42);color:#fcd34d"
      : activePkg.tier === "pro"
      ? "rgba(56,189,248,0.14);border:1px solid rgba(56,189,248,0.42);color:#7dd3fc"
      : "rgba(244,63,94,0.14);border:1px solid rgba(244,63,94,0.42);color:#fda4af";

    const tierBannerHtml = `<div style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 11px;margin-bottom:8px;border-radius:10px;background:${badgeColor};font-size:11px;font-weight:800;">
      <span>${escapeHtml(activePkg.label)}</span>
      ${activePkg.tier === "pemula"
        ? `<button type="button" onclick="window.openPaketCheckout ? window.openPaketCheckout('pro') : document.querySelector('[data-tab=paket]')?.click()" style="padding:4px 10px;border-radius:7px;border:none;background:#10b981;color:#052e16;font-weight:800;font-size:10.5px;cursor:pointer;">Buka Pro / Eksklusif</button>`
        : `<span>${activePkg.unlimited ? "UNLIMITED • 12 SUMBER" : activePkg.maxSources + " SUMBER AKTIF"}</span>`}
    </div>`;

    const sourcesHtml = tierBannerHtml + ALL_12_FEED_LABELS.map((s) => {
      const allowed = isSourceAllowedForTier(s, activePkg);
      const isLive = allowed && activeSet.has(s.toLowerCase());
      return `<span class="gfxc-source-chip ${isLive ? "gfxc-source-chip-live" : ""}" style="${allowed ? "" : "opacity:0.45;"}">${allowed ? "" : "🔒 "}${escapeHtml(s)}</span>`;
    }).join("");

      const _gfxcNormTxt = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      const renderNewsCards = (list, slideOpts = {}) => {
      const isDigest = Boolean(slideOpts && slideOpts.isDigest);
      const pkgLimit = getActiveNewsTier();
      const filteredBySource = isDigest
        ? (list || [])
        : (list || []).filter((it) => isSourceAllowedForTier(it.source, pkgLimit));
      if (!isDigest && pkgLimit.tier === "pro" && !filteredBySource.length && (list || []).length > 0) {
        return `<div style="padding:12px;border-radius:12px;background:rgba(15,23,42,0.75);border:1px dashed rgba(56,189,248,0.35);font-size:11px;color:#cbd5e1;text-align:center;">Sumber pada slide ini khusus <b>Paket Eksklusif</b> (12 sumber penuh).</div>`;
      }
      const sourcePool = filteredBySource.length ? filteredBySource : (list || []);
      const cardLimit = isDigest ? (pkgLimit.tier === "pemula" ? 1 : 4) : pkgLimit.maxArticles;
      const cardsHtml = sourcePool.slice(0, cardLimit)
        .map((item) => {
          const cleanTitle = String(item.title || "").trim();
          const cleanSum = String(item.summary || "")
            .replace(/\s*Dampak terukur Rust:[^.]*\./gi, "")
            .replace(/\s*Ringkasan AI belum tersedia untuk artikel ini\.?/gi, "")
            .replace(/\s*\(Sumber judul:\s*["“]?[\s\S]*?["”]?\)\s*$/i, "")
            .trim();
          const rawEx = String(item.raw_excerpt || item.excerpt || "").trim();
          const showEx = !isDigest && rawEx.length >= 45 && _gfxcNormTxt(rawEx) !== _gfxcNormTxt(cleanTitle);
          const sumIsDup = !isDigest && cleanSum && _gfxcNormTxt(cleanSum) === _gfxcNormTxt(cleanTitle);
          const showSum = Boolean(cleanSum) && !sumIsDup;
          const descLabel = isDigest ? "" : '<b style="color:#fcd34d;font-size:10px;letter-spacing:0.2px;">PENJELASAN &amp; RINGKASAN:</b><br>';
          const isHeadlineOnly = !isDigest && !showEx && item.excerpt_status === "headline_only";
          return `
            <div class="gfxc-news-item-card">
              <div class="gfxc-news-meta">
                <span class="gfxc-impact-badge">${escapeHtml(item.impact || (isDigest ? "POIN PENTING" : "BERITA PASAR"))}</span>
                <span class="gfxc-curr-tag">${escapeHtml(String(item.source || (isDigest ? "Rangkuman Slide 1–3" : "Sumber")).replace(/^(?:FreshRSS|IndoScraping|GNews|WorldMonitor)\s*[-•|:]\s*/i, ""))}${item.published_wib ? " • " + escapeHtml(item.published_wib) : ""}</span>
              </div>
              <div class="gfxc-news-item-title">${escapeHtml(cleanTitle)}</div>
              ${showEx ? `<div class="gfxc-news-excerpt"><b style="color:#7dd3fc;">Isi berita:</b> ${escapeHtml(rawEx.slice(0, 320))}${rawEx.length > 320 ? "…" : ""}</div>` : ""}
              ${showSum ? `<div class="gfxc-news-item-desc">${descLabel}${formatRichText(cleanSum)}</div>` : ""}
              ${isHeadlineOnly ? `<div style="margin-top:4px;font-size:9.5px;opacity:0.68;">Catatan: feed sumber hanya menyediakan judul; penjelasan fokus pada konteks makro tanpa angka tambahan.</div>` : ""}
              ${!isDigest && /^https?:\/\//i.test(String(item.url || "")) ? '<a href="' + escapeHtml(item.url) + '" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:6px;font-size:10.5px;font-weight:700;color:#38bdf8;text-decoration:none;">Baca sumber ↗</a>' : ""}
            </div>
          `;
        })
        .join("");
      if (pkgLimit.tier === "pemula") {
        return cardsHtml + `<div style="margin-top:10px;padding:12px;border-radius:12px;background:rgba(15,23,42,0.9);border:1px dashed rgba(56,189,248,0.45);text-align:center;">
          <div style="font-size:12px;font-weight:800;color:#f8fafc;margin-bottom:4px;">🔒 10 Sumber Berita & Keluarga NVIDIA Nemotron Terkunci</div>
          <div style="font-size:11px;color:#94a3b8;margin-bottom:8px;">Akun Anda saat ini memakai <b>Paket Pemula</b>. Aktifkan <b>Paket Pro</b> (6 Sumber + Nemotron Stabil) atau <b>Eksklusif</b> (12 Sumber Real-Time + Ultra 550B).</div>
          <button type="button" onclick="window.openPaketCheckout ? window.openPaketCheckout('pro') : document.querySelector('[data-tab=paket]')?.click()" style="padding:7px 14px;border-radius:9px;border:none;background:linear-gradient(135deg,#10b981,#059669);color:#fff;font-weight:800;font-size:11.5px;cursor:pointer;">Upgrade Paket Sekarang</button>
        </div>`;
      }
      return cardsHtml;
    };

      const fourAiSlidesHtml = state.aiSlides
        .map((slide, idx) => {
          const isSlide4 = slide.id === "filter" || idx === 3;
          const fallbackList = idx === 0 ? state.rawMacroNews.slice(0, 6) : idx === 1 ? state.rawGlobalNews.slice(0, 5) : [];
          const cardsList = slide.items && slide.items.length ? slide.items : fallbackList;
          const subLine = isSlide4
            ? "Kumpulan Ringkasan Slide 1–3 • Poin Penting • Geser →"
            : `${schedLabel} (${jamStr}) • Isi Berita & Ringkasan • Geser →`;
          const aboutLbl = isSlide4
            ? "Ringkasan Gabungan Slide 1–3:"
            : `Ringkasan ${slide.aiName} — Poin Gabungan Slide ${idx + 1}:`;
          const stripHtml = isSlide4
            ? `<div class="gfxc-digest-strip">Disintesis dari ringkasan &amp; poin penting Slide 1, Slide 2, dan Slide 3 (All-NVIDIA Nemotron)</div>`
            : `<div class="gfxc-source-strip">${sourcesHtml}</div>`;

          return `
            <section class="gfxc-news-slide">
              <div class="gfxc-slide-head">
                <div>
                  <div class="gfxc-slide-title">${escapeHtml(isSlide4 ? "Rangkuman Slide 1–3 (All-NVIDIA)" : slide.aiName)}</div>
                  <div class="gfxc-slide-sub">${escapeHtml(subLine)}</div>
                </div>
                <span class="gfxc-ai-filter-pill">${escapeHtml(slide.roleBadge)}</span>
              </div>

              ${stripHtml}

              <div class="gfxc-ai-about-box">
                <div class="gfxc-ai-about-label">
                  <span>${escapeHtml(aboutLbl)}</span>
                  ${slide.engineUsed ? `<span style="opacity:0.88;">${escapeHtml(slide.engineUsed)}</span>` : ""}
                </div>
                <div class="gfxc-ai-about-text">${formatRichText(slide.aboutNews)}</div>
                ${slide.keyStatus ? `<div class="gfxc-key-note">${escapeHtml(slide.keyStatus)}</div>` : ""}
              </div>

              <div class="gfxc-news-list">
                ${renderNewsCards(cardsList, { isDigest: isSlide4 })}
              </div>
            </section>
          `;
        })
        .join("");

      const majorEventsHtml = state.masterSlide.majorEvents
        .map(
          (ev) => `
          <div class="gfxc-major-row">
            <div class="gfxc-major-top">
              <span>${escapeHtml(ev.event)}</span>
              <div class="gfxc-tag-row">
                <span class="gfxc-mini-pill ${getPillClass(ev.usdImpact)}">${escapeHtml(ev.usdImpact)}</span>
                <span class="gfxc-mini-pill ${getPillClass(ev.goldImpact)}">${escapeHtml(ev.goldImpact)}</span>
              </div>
            </div>
            <div class="gfxc-major-note">${formatRichText(ev.note)}</div>
          </div>
        `
        )
        .join("");

      const masterBadgeLabel = state.loading ? "MERANGKUM..." : schedLabel.toUpperCase();

      const masterSlideHtml = `
        <section class="gfxc-news-slide">
          <div class="gfxc-slide-head">
            <div>
              <div class="gfxc-slide-title">Ringkasan Akhir &amp; Dampak Market (Slide 5)</div>
              <div class="gfxc-slide-sub">${escapeHtml(state.masterSlide.status)}</div>
            </div>
            <span class="gfxc-ai-filter-pill">${escapeHtml(masterBadgeLabel)}</span>
          </div>

          <div class="gfxc-direction-grid">
            <div class="gfxc-dir-card ${getDirClass(state.masterSlide.usdDirection, state.masterSlide.usdVerdict)}">
              <div class="gfxc-dir-asset">ARAH DOLAR AS (USD / DXY)</div>
              <div class="gfxc-dir-verdict">${escapeHtml(state.masterSlide.usdVerdict)}</div>
              <div class="gfxc-dir-reason">${formatRichText(state.masterSlide.usdReason)}</div>
            </div>
            <div class="gfxc-dir-card ${getDirClass(state.masterSlide.goldDirection, state.masterSlide.goldVerdict)}">
              <div class="gfxc-dir-asset">ARAH EMAS (XAU/USD)</div>
              <div class="gfxc-dir-verdict">${escapeHtml(state.masterSlide.goldVerdict)}</div>
              <div class="gfxc-dir-reason">${formatRichText(state.masterSlide.goldReason)}</div>
            </div>
          </div>

          <div class="gfxc-major-events-box">
            <div style="font-size:10px;font-weight:800;letter-spacing:0.3px;color:#fcd34d;">
              POIN PENTING LINTAS SLIDE (1–4) &amp; DAMPAKNYA KE MARKET
            </div>
            ${majorEventsHtml}
          </div>

          <div id="gfxc-nvidia-final-summary" class="gfxc-nvidia-master-slot">
            <div class="gfxc-nvidia-header">
              <span class="gfxc-nvidia-badge">ALL-NVIDIA NEMOTRON • SINTESIS DARI SLIDE 1–4</span>
              <span style="font-size:9.5px;opacity:0.86;">${escapeHtml(state.masterSlide.activeSynthesizerModel || "nvidia/nemotron-3.5-lightning-30b-a3b")} • Slide 1–3 → 4 → 5</span>
            </div>

            <div class="gfxc-sub-section-title">Hubungan Lintas Market (USD, XAU/USD, Yield, FX &amp; Komoditas)</div>
            <div class="gfxc-nvidia-final-text">${formatRichText(state.masterSlide.correlationMap)}</div>

            <div class="gfxc-sub-section-title">Ringkasan Akhir dari Slide 4 (USD, XAU &amp; Market Lain)</div>
            <div class="gfxc-nvidia-final-text">${formatRichText(state.masterSlide.unifiedSummary)}</div>

            <div class="gfxc-why-49b-box">
              <div class="gfxc-why-49b-title">Alur Ringkasan Keluarga NVIDIA Nemotron (Slide 1–3 → Slide 4 → Slide 5)</div>
              <div class="gfxc-why-49b-text">${escapeHtml(state.masterSlide.whyNemotron49B)}</div>
            </div>
          </div>
        </section>
      `;

      root.innerHTML = `
        <div class="gfxc-news-track" aria-label="Slide Berita All-NVIDIA">
          ${fourAiSlidesHtml}
          ${masterSlideHtml}
        </div>
      `;

      scheduleSyncFlushLayout();
    }

    function findNewsContainer() {
      const existingHost = document.querySelector('[data-gfxc-news-host="1"]');
      if (existingHost) return existingHost;

      const allNodes = Array.from(document.querySelectorAll("div, section, article, h1, h2, h3, p"));
      const marker = allNodes.find(
        (el) =>
          el.children.length <= 2 &&
          (/kalender ekonomi\s*&\s*news/i.test((el.textContent || "").trim()) ||
            /slot berita high impact/i.test((el.textContent || "").trim()))
      );
      if (!marker) return null;

      let candidate = marker;
      while (candidate.parentElement && candidate.parentElement !== document.body) {
        const parent = candidate.parentElement;
        const txt = parent.textContent || "";

        const touchesHeaderOrNav =
          (/gelap/i.test(txt) && /aurora/i.test(txt)) ||
          (/beranda/i.test(txt) && /paket/i.test(txt) && /menu/i.test(txt)) ||
          parent.querySelector("nav") !== null;

        const touchesOtherTabs =
          /akun:\s*anjas|ringkasan market|kartu sinyal cepat/i.test(txt) ||
          /ai chart pattern scanner/i.test(txt);

        if (touchesHeaderOrNav || touchesOtherTabs) break;
        candidate = parent;
      }

      return candidate;
    }

    function mountNewsCarouselSafely() {
      if (isMounting) return;
      isMounting = true;

      try {
        ensureBloombergFixedBar();
        const newsPanel = findNewsContainer();
        if (!newsPanel) {
          scheduleSyncFlushLayout();
          return;
        }

        newsPanel.setAttribute("data-gfxc-news-host", "1");

        Array.from(newsPanel.children).forEach((child) => {
          if (child.id !== CAROUSEL_ID && child.style.display !== "none") {
            child.style.display = "none";
          }
        });

        if (!newsPanel.querySelector(`#${CAROUSEL_ID}`)) {
          newsPanel.style.paddingTop = "0px";
          newsPanel.style.paddingBottom = "calc(112px + env(safe-area-inset-bottom, 0px))";
          newsPanel.style.marginBottom = "0px";
          newsPanel.style.boxSizing = "border-box";

          const container = document.createElement("div");
          container.id = CAROUSEL_ID;
          newsPanel.appendChild(container);
          renderCarouselContent();
        }

        scheduleSyncFlushLayout();

        if (newsPanel.offsetParent !== null) {
          const activeIntervalMs = getActiveUpdateIntervalMs();
          if (
            hasPendingSummaries() ||
            !state.lastUpdatedTs ||
            Date.now() - state.lastUpdatedTs >= activeIntervalMs
          ) {
            runScheduledAllNvidiaUpdate(false);
          }
        }
      } finally {
        isMounting = false;
      }
    }

    return {
      injectStyles,
      formatRichText,
      getTopHeaderBottom,
      scheduleSyncFlushLayout,
      syncFlushLayout,
      getPillClass,
      badgeColor,
      renderCarouselContent,
      findNewsContainer,
      mountNewsCarouselSafely,
    };
  }

  global.GFXCNewsUi = { createUiController };
})(typeof window !== "undefined" ? window : globalThis);
