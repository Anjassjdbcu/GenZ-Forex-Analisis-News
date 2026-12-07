(() => {
  "use strict";

  const STYLE_ID = "gfxc-chart-v12-style";
  const SPACE_ID = "gfxc-chart-bottom-space";
  const nativeInnerHTML = Object.getOwnPropertyDescriptor(Element.prototype, "innerHTML");

  const SYMBOL_MAP = {
    // 1. Crypto
    "BTC/USD": "PEPPERSTONE:BTCUSD",
    "ETH/USD": "PEPPERSTONE:ETHUSD",
    "SOL/USD": "PEPPERSTONE:SOLUSD",
    "XRP/USD": "PEPPERSTONE:XRPUSD",
    "DOGE/USD": "PEPPERSTONE:DOGEUSD",
    "ADA/USD": "PEPPERSTONE:ADAUSD",
    "AVAX/USD": "PEPPERSTONE:AVAXUSD",
    // 2. Forex
    "EUR/USD": "PEPPERSTONE:EURUSD",
    "GBP/USD": "PEPPERSTONE:GBPUSD",
    "USD/JPY": "PEPPERSTONE:USDJPY",
    "USD/CHF": "PEPPERSTONE:USDCHF",
    "GBP/JPY": "PEPPERSTONE:GBPJPY",
    "EUR/JPY": "PEPPERSTONE:EURJPY",
    "AUD/USD": "PEPPERSTONE:AUDUSD",
    "USD/CAD": "PEPPERSTONE:USDCAD",
    "NZD/USD": "PEPPERSTONE:NZDUSD",
    // 3. Stock
    "NVDA.US": "NASDAQ:NVDA",
    "AAPL.US": "NASDAQ:AAPL",
    "TSLA.US": "NASDAQ:TSLA",
    "MSFT.US": "NASDAQ:MSFT",
    "AMZN.US": "NASDAQ:AMZN",
    "META.US": "NASDAQ:META",
    "GOOGL.US": "NASDAQ:GOOGL",
    "NVDA": "NASDAQ:NVDA",
    "AAPL": "NASDAQ:AAPL",
    "TSLA": "NASDAQ:TSLA",
    "MSFT": "NASDAQ:MSFT",
    // 4. Comoditi
    "XAU/USD": "PEPPERSTONE:XAUUSD",
    "XAG/USD": "PEPPERSTONE:XAGUSD",
    "XPT/USD": "PEPPERSTONE:XPTUSD",
    "XPD/USD": "PEPPERSTONE:XPDUSD",
    "COPPER": "PEPPERSTONE:COPPER",
    "XCU/USD": "PEPPERSTONE:COPPER",
    // 5. Energi
    "XTI/USD": "PEPPERSTONE:XTIUSD",
    "XBR/USD": "PEPPERSTONE:XBRUSD",
    "XNG/USD": "PEPPERSTONE:XNGUSD",
    "USOIL": "PEPPERSTONE:XTIUSD",
    "UKOIL": "PEPPERSTONE:XBRUSD",
    "NATGAS": "PEPPERSTONE:XNGUSD",
    // 6. Soft Comoditi
    "COCOA": "PEPPERSTONE:COCOA",
    "COFFEE": "PEPPERSTONE:COFFEE",
    "SUGAR": "PEPPERSTONE:SUGAR",
    "COTTON": "PEPPERSTONE:COTTON",
    "WHEAT": "PEPPERSTONE:WHEAT",
    "CORN": "PEPPERSTONE:CORN"
  };

  const TF_MAP = {
    "M1": { tv: "1", mins: 1 },
    "M5": { tv: "5", mins: 5 },
    "M15": { tv: "15", mins: 15 },
    "M30": { tv: "30", mins: 30 },
    "H1": { tv: "60", mins: 60 },
    "H4": { tv: "240", mins: 240 },
    "D1": { tv: "D", mins: 1440 },
    "W1": { tv: "W", mins: 10080 }
  };

  let tvLoaderPromise = null;
  let ctraderMode = "LIVE";
  let countdownInterval = null;

  function setSlotHTML(slot, html) {
    if (nativeInnerHTML && nativeInnerHTML.set) {
      nativeInnerHTML.set.call(slot, html);
    } else {
      slot.innerHTML = html;
    }
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .gfxc-chart-view-scroller:not(.hidden) {
        display: block !important;
        height: 100dvh !important;
        max-height: 100dvh !important;
        overflow-y: auto !important;
        overflow-x: hidden !important;
        -webkit-overflow-scrolling: touch !important;
        touch-action: pan-x pan-y !important;
        overscroll-behavior-y: contain;
      }
      .gfxc-chart-view-scroller:not(.hidden) > * {
        flex-shrink: 0 !important;
      }
      .gfxc-chart-carousel-row {
        touch-action: pan-x pan-y !important;
      }
      #${SPACE_ID} {
        display: block !important;
        width: 100% !important;
        height: 220px !important;
        min-height: 220px !important;
        flex: 0 0 220px !important;
        pointer-events: none !important;
      }
      [id^="gfxc-chart-slot-"] {
        position: relative !important;
        background: #090d14 !important;
        overflow: hidden !important;
      }
      .gfxc-tv-frame {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        background: #090d14;
        z-index: 2;
      }
      .gfxc-tv-frame iframe {
        width: 100% !important;
        height: 100% !important;
        display: block !important;
        background: #090d14 !important;
        color-scheme: dark;
      }
      .gfxc-tv-loading {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 11.5px;
        font-weight: 600;
        color: #94a3b8;
        background: #090d14;
        z-index: 1;
        pointer-events: none;
      }
      .gfxc-price-cd-badge {
        position: absolute;
        top: 8px;
        right: 6px;
        z-index: 25;
        padding: 2px 7px;
        border-radius: 5px;
        background: rgba(15, 23, 42, 0.86);
        border: 1px solid rgba(52, 211, 153, 0.42);
        color: #6ee7b7;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.3px;
        line-height: 1.25;
        pointer-events: none;
        user-select: none;
      }
      .gfxc-tv-logo-shield {
        position: absolute;
        left: 6px;
        bottom: 26px;
        width: 46px;
        height: 46px;
        border-radius: 50%;
        z-index: 30;
        background: transparent;
        pointer-events: auto;
      }
    `;
    document.head.appendChild(style);
  }

  function findChartViewContainer(firstSlot) {
    let el = firstSlot.parentElement;
    let best = null;
    while (el && el !== document.body && el !== document.documentElement) {
      const parent = el.parentElement;
      if (parent && (parent.tagName === "MAIN" || parent.id === "app" || parent === document.body)) {
        return el;
      }
      if (el.getBoundingClientRect().width >= window.innerWidth * 0.85) {
        best = el;
      }
      el = parent;
    }
    return best;
  }

  function ensureChartScrollable() {
    const firstSlot = document.querySelector('[id^="gfxc-chart-slot-"]');
    if (!firstSlot) return;

    let el = firstSlot.parentElement;
    while (el && el !== document.body && el !== document.documentElement) {
      const slotCount = el.querySelectorAll('[id^="gfxc-chart-slot-"]').length;
      const cs = window.getComputedStyle(el);
      if (slotCount > 1 && (cs.display === "flex" || cs.display === "grid") && el.scrollWidth > el.clientWidth + 30) {
        el.classList.add("gfxc-chart-carousel-row");
      }
      el = el.parentElement;
    }

    const viewRoot = findChartViewContainer(firstSlot);
    if (!viewRoot || viewRoot === document.body) return;

    viewRoot.classList.add("gfxc-chart-view-scroller");
    if (!document.getElementById(SPACE_ID)) {
      const spacer = document.createElement("div");
      spacer.id = SPACE_ID;
      viewRoot.appendChild(spacer);
    }
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function formatCountdown(tfCode) {
    const meta = TF_MAP[String(tfCode || "M1").toUpperCase()] || { tv: "1", mins: 1 };
    const wibNowMs = Date.now() + 7 * 3600 * 1000;
    const wibDate = new Date(wibNowMs);

    if (meta.mins >= 10080) {
      const dayOfWeek = (wibDate.getUTCDay() + 6) % 7;
      const startOfDay = Date.UTC(wibDate.getUTCFullYear(), wibDate.getUTCMonth(), wibDate.getUTCDate());
      const closeMs = startOfDay - dayOfWeek * 86400000 + 7 * 86400000;
      const remSec = Math.max(0, Math.floor((closeMs - wibNowMs) / 1000));
      const h = Math.floor(remSec / 3600);
      const m = Math.floor((remSec % 3600) / 60);
      const s = remSec % 60;
      return `${h}j ${pad2(m)}:${pad2(s)}`;
    }

    const periodMs = meta.mins * 60 * 1000;
    const closeMs = (Math.floor(wibNowMs / periodMs) + 1) * periodMs;
    const remSec = Math.max(0, Math.floor((closeMs - wibNowMs) / 1000));
    const h = Math.floor(remSec / 3600);
    const m = Math.floor((remSec % 3600) / 60);
    const s = remSec % 60;
    return h > 0 ? `${pad2(h)}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
  }

  function updateCountdowns() {
    document.querySelectorAll(".gfxc-price-cd-badge[data-tf]").forEach((badge) => {
      badge.textContent = formatCountdown(badge.dataset.tf || "M1");
    });
  }

  function startCountdownLoop() {
    if (countdownInterval) return;
    countdownInterval = setInterval(updateCountdowns, 1000);
  }

  function loadTvScript() {
    if (window.TradingView) return Promise.resolve();
    if (tvLoaderPromise) return tvLoaderPromise;

    tvLoaderPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-gfxc-tv="1"]');
      if (existing) {
        existing.addEventListener("load", resolve, { once: true });
        existing.addEventListener("error", reject, { once: true });
        return;
      }
      const s = document.createElement("script");
      s.src = "https://s3.tradingview.com/tv.js";
      s.async = true;
      s.setAttribute("data-gfxc-tv", "1");
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
    return tvLoaderPromise;
  }

  function resolveSymbol(rawPair) {
    const clean = String(rawPair || "BTC/USD").trim().toUpperCase();
    if (SYMBOL_MAP[clean]) return SYMBOL_MAP[clean];
    const noDotUs = clean.replace(/\.US$/, "");
    if (SYMBOL_MAP[noDotUs]) return SYMBOL_MAP[noDotUs];
    const compact = noDotUs.replace(/[^A-Z0-9]/g, "");
    return compact ? `PEPPERSTONE:${compact}` : "PEPPERSTONE:XAUUSD";
  }

  function resolveTfMeta(rawTf) {
    const clean = String(rawTf || "M1").trim().toUpperCase();
    return TF_MAP[clean] || { tv: "1", mins: 1 };
  }

  function getSlideCardForSlot(slot) {
    let el = slot.parentElement;
    let best = slot.parentElement || document.body;
    let depth = 0;
    while (el && el !== document.body && depth < 6) {
      if (el.querySelectorAll('[id^="gfxc-chart-slot-"]').length > 1) {
        break;
      }
      best = el;
      if (el.querySelectorAll("button").length >= 6) {
        return el;
      }
      el = el.parentElement;
      depth++;
    }
    return best;
  }

  function isTfLabel(txt) {
    return /^(M1|M5|M15|M30|H1|H4|D1|W1)$/i.test(txt);
  }

  function isPairLabel(txt) {
    return (
      !isTfLabel(txt) &&
      /^[A-Z0-9]{2,8}([./][A-Z]{2,5})?$/i.test(txt) &&
      !/^(AI|CS|ID|EN|GELAP|PUTIH|AURORA|CHART|NEWS|PAKET|MENU|BERANDA)$/i.test(txt)
    );
  }

  function isButtonActive(btn) {
    if (!btn) return false;
    if (btn.classList.contains("active") || btn.classList.contains("selected") || btn.getAttribute("aria-pressed") === "true") {
      return true;
    }
    const cls = String(btn.className || "");
    if (/(emerald|green|teal|cyan|sky|blue)-(300|400|500|600)/.test(cls)) return true;
    const inline = `${btn.style.borderColor || ""} ${btn.style.background || ""} ${btn.style.backgroundColor || ""}`.toLowerCase();
    if (/#10b981|#059669|#34d399|#3b82f6|#2563eb|#0ea5e9|#38bdf8|16,\s*185,\s*129|59,\s*130,\s*246|14,\s*165,\s*233/.test(inline)) {
      return true;
    }
    try {
      const cs = window.getComputedStyle(btn);
      const combo = `${cs.borderColor || ""} ${cs.backgroundColor || ""}`;
      if (/16,\s*185,\s*129|52,\s*211,\s*153|5,\s*150,\s*105|59,\s*130,\s*246|37,\s*99,\s*235|14,\s*165,\s*233|56,\s*189,\s*248/.test(combo)) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function detectSelection(slot) {
    const card = getSlideCardForSlot(slot);
    const buttons = Array.from(card.querySelectorAll("button"));
    const tfBtns = buttons.filter((b) => isTfLabel((b.textContent || "").trim()));
    const pairBtns = buttons.filter((b) => isPairLabel((b.textContent || "").trim()));

    const pair =
      card.dataset.gfxcPair ||
      (pairBtns.find(isButtonActive)?.textContent.trim().toUpperCase()) ||
      (pairBtns[0]?.textContent.trim().toUpperCase()) ||
      "BTC/USD";

    const tf =
      card.dataset.gfxcTf ||
      (tfBtns.find(isButtonActive)?.textContent.trim().toUpperCase()) ||
      (tfBtns[0]?.textContent.trim().toUpperCase()) ||
      "M1";

    card.dataset.gfxcPair = pair;
    card.dataset.gfxcTf = tf;
    return { pair, tf };
  }

  function protectSlotFromWipe(slot) {
    if (slot.dataset.gfxcGuarded === "1") return;
    slot.dataset.gfxcGuarded = "1";

    const origText = slot.textContent || "";
    const initHint = origText.match(/PEPPERSTONE\s*[•·-]\s*([A-Z0-9./_-]+)\s*[•·-]\s*(M1|M5|M15|M30|H1|H4|D1|W1)/i);
    if (initHint) {
      const card = getSlideCardForSlot(slot);
      if (!card.dataset.gfxcPair) card.dataset.gfxcPair = initHint[1].toUpperCase();
      if (!card.dataset.gfxcTf) card.dataset.gfxcTf = initHint[2].toUpperCase();
    }

    try {
      Object.defineProperty(slot, "innerHTML", {
        configurable: true,
        get() {
          return nativeInnerHTML && nativeInnerHTML.get ? nativeInnerHTML.get.call(this) : "";
        },
        set(val) {
          const str = String(val || "");
          const hint = str.match(/PEPPERSTONE\s*[•·-]\s*([A-Z0-9./_-]+)\s*[•·-]\s*(M1|M5|M15|M30|H1|H4|D1|W1)/i);
          if (hint) {
            const card = getSlideCardForSlot(this);
            card.dataset.gfxcPair = hint[1].toUpperCase();
            card.dataset.gfxcTf = hint[2].toUpperCase();
            renderSlot(this, false);
            return;
          }
          if (this.querySelector(".gfxc-tv-logo-shield")) {
            return;
          }
          if (nativeInnerHTML && nativeInnerHTML.set) {
            nativeInnerHTML.set.call(this, str);
          }
        }
      });
    } catch (_) {}
  }

  function isSlotNearViewport(slot) {
    const rect = slot.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    const vw = window.innerWidth || 400;
    return rect.right > -vw * 1.1 && rect.left < vw * 2.1;
  }

  async function renderSlot(slot, force = false) {
    if (!slot || !slot.id) return;

    protectSlotFromWipe(slot);

    slot.style.height = "435px";
    slot.style.minHeight = "435px";
    slot.style.padding = "0";
    slot.style.borderStyle = "solid";
    slot.style.borderColor = "rgba(52, 211, 153, 0.35)";
    slot.style.background = "#090d14";

    if (!slot.querySelector(".gfxc-tv-logo-shield")) {
      setSlotHTML(
        slot,
        `<div class="gfxc-tv-loading"></div><div class="gfxc-price-cd-badge" data-tf="M1">--:--</div><div class="gfxc-tv-logo-shield" aria-hidden="true"></div>`
      );
    }

    const { pair, tf } = detectSelection(slot);
    const tvSymbol = resolveSymbol(pair);
    const key = `${pair}|${tf}`;
    const frames = Array.from(slot.querySelectorAll(".gfxc-tv-frame"));
    const cached = frames.find((f) => f.dataset.key === key);

    const cdBadge = slot.querySelector(".gfxc-price-cd-badge");
    if (cdBadge) {
      cdBadge.dataset.tf = tf;
      cdBadge.textContent = formatCountdown(tf);
    }

    const loader = slot.querySelector(".gfxc-tv-loading");
    if (loader) {
      loader.textContent = `Memuat ${tvSymbol} (${tf})...`;
    }

    if (!force && cached) {
      frames.forEach((f) => {
        f.style.display = f === cached ? "block" : "none";
      });
      slot.dataset.activeKey = key;
      return;
    }

    if (!force && !isSlotNearViewport(slot) && frames.length === 0) {
      return;
    }

    if (frames.length >= 6) {
      const oldest = frames.find((f) => f.dataset.key !== key);
      if (oldest) oldest.remove();
    }

    frames.forEach((f) => {
      f.style.display = "none";
    });

    const frameId = `${slot.id}-${pair.replace(/[^A-Z0-9]/g, "")}-${tf}-${Date.now().toString(36)}`;
    const frameDiv = document.createElement("div");
    frameDiv.id = frameId;
    frameDiv.className = "gfxc-tv-frame";
    frameDiv.dataset.key = key;
    frameDiv.style.display = "block";
    slot.insertBefore(frameDiv, slot.querySelector(".gfxc-price-cd-badge"));
    slot.dataset.activeKey = key;

    try {
      await loadTvScript();
    } catch (_) {
      frameDiv.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;padding:16px;text-align:center;font-size:12px;color:#cbd5e1;">Gagal memuat grafik ${pair}. Periksa jaringan lalu ketuk ulang pair.</div>`;
      return;
    }

    if (!window.TradingView || !document.getElementById(frameId)) return;

    const isLight =
      document.body.classList.contains("theme-light") ||
      document.body.classList.contains("light") ||
      document.documentElement.classList.contains("light");

    new window.TradingView.widget({
      autosize: true,
      symbol: tvSymbol,
      interval: resolveTfMeta(tf).tv,
      timezone: "Asia/Jakarta",
      theme: isLight ? "light" : "dark",
      style: "1",
      locale: "id",
      enable_publishing: false,
      hide_top_toolbar: true,
      hide_side_toolbar: true,
      allow_symbol_change: false,
      save_image: false,
      container_id: frameId
    });
  }

  function scanAndMountAll(force = false) {
    ensureChartScrollable();
    const slots = Array.from(document.querySelectorAll('[id^="gfxc-chart-slot-"]'));
    slots.forEach((slot) => renderSlot(slot, force));

    const badges = Array.from(document.querySelectorAll("span, div")).filter(
      (el) => !el.children.length && /^PEPPERSTONE\s*[•·-]\s*STANDBY$/i.test((el.textContent || "").trim())
    );
    badges.forEach((pill) => {
      pill.textContent = `PEPPERSTONE • ${ctraderMode}`;
      pill.style.background = "rgba(16, 185, 129, 0.22)";
      pill.style.color = "#6ee7b7";
      pill.style.borderColor = "rgba(52, 211, 153, 0.45)";
    });
  }

  async function checkCtraderStatus() {
    try {
      const res = await fetch(`./data/ctrader_status.json?t=${Math.floor(Date.now() / 60000)}`, { cache: "no-store" });
      if (res.ok) {
        const st = await res.json();
        if (st && st.status === "CONNECTED_CTRADER") {
          ctraderMode = "cTRADER LIVE";
        }
      }
    } catch (_) {}
    scanAndMountAll(false);
  }

  function handleSelectionTap(target) {
    const btn = target.closest("button");
    if (!btn) return;
    const txt = (btn.textContent || "").trim().toUpperCase();
    if (!isPairLabel(txt) && !isTfLabel(txt)) return;

    let holder = btn.parentElement;
    while (holder && holder !== document.body && !holder.querySelector('[id^="gfxc-chart-slot-"]')) {
      holder = holder.parentElement;
    }
    if (holder && holder.querySelectorAll('[id^="gfxc-chart-slot-"]').length === 1) {
      if (isPairLabel(txt)) holder.dataset.gfxcPair = txt;
      if (isTfLabel(txt)) holder.dataset.gfxcTf = txt;
      const slot = holder.querySelector('[id^="gfxc-chart-slot-"]');
      if (slot) renderSlot(slot, false);
    }
  }

  function boot() {
    injectStyles();
    loadTvScript().catch(() => {});
    startCountdownLoop();
    checkCtraderStatus();
    scanAndMountAll(false);
    setTimeout(() => scanAndMountAll(false), 120);

    document.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".gfxc-tv-logo-shield")) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      handleSelectionTap(e.target);
    }, true);

    document.addEventListener("click", (e) => {
      if (e.target.closest(".gfxc-tv-logo-shield")) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      handleSelectionTap(e.target);
      if (e.target.closest("button, [data-tab], [data-slide]")) {
        setTimeout(() => scanAndMountAll(false), 20);
      }
    }, true);

    document.addEventListener("touchend", () => {
      setTimeout(() => scanAndMountAll(false), 70);
    }, { passive: true });

    let timer = null;
    new MutationObserver((mutations) => {
      const ignore = mutations.every(
        (m) => m.target && m.target.closest && (m.target.closest(".gfxc-tv-frame") || m.target.id === SPACE_ID)
      );
      if (ignore) return;

      clearTimeout(timer);
      timer = setTimeout(() => scanAndMountAll(false), 30);
    }).observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
