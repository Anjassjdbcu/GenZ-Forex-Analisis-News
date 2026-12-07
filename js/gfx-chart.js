(() => {
  "use strict";

  const SYMBOL_MAP = {
    "BTC/USD": "PEPPERSTONE:BTCUSD",
    "ETH/USD": "PEPPERSTONE:ETHUSD",
    "SOL/USD": "PEPPERSTONE:SOLUSD",
    "XRP/USD": "PEPPERSTONE:XRPUSD",
    "DOGE/USD": "PEPPERSTONE:DOGEUSD",
    "ADA/USD": "PEPPERSTONE:ADAUSD",
    "AVAX/USD": "PEPPERSTONE:AVAXUSD",
    "XAU/USD": "PEPPERSTONE:XAUUSD",
    "XAG/USD": "PEPPERSTONE:XAGUSD",
    "EUR/USD": "PEPPERSTONE:EURUSD",
    "GBP/USD": "PEPPERSTONE:GBPUSD",
    "USD/JPY": "PEPPERSTONE:USDJPY",
    "GBP/JPY": "PEPPERSTONE:GBPJPY",
    "EUR/JPY": "PEPPERSTONE:EURJPY",
    "AUD/USD": "PEPPERSTONE:AUDUSD",
    "USD/CAD": "PEPPERSTONE:USDCAD",
    "USD/CHF": "PEPPERSTONE:USDCHF",
    "NZD/USD": "PEPPERSTONE:NZDUSD",
    "US100": "PEPPERSTONE:NAS100",
    "NAS100": "PEPPERSTONE:NAS100",
    "US30": "PEPPERSTONE:US30",
    "US500": "PEPPERSTONE:US500",
    "GER40": "PEPPERSTONE:GER40",
    "UK100": "PEPPERSTONE:UK100",
    "AAPL": "NASDAQ:AAPL",
    "TSLA": "NASDAQ:TSLA",
    "NVDA": "NASDAQ:NVDA",
    "MSFT": "NASDAQ:MSFT",
    "AMZN": "NASDAQ:AMZN",
    "META": "NASDAQ:META",
    "GOOGL": "NASDAQ:GOOGL",
    "USOIL": "PEPPERSTONE:XTIUSD",
    "WTI": "PEPPERSTONE:XTIUSD",
    "UKOIL": "PEPPERSTONE:XBRUSD",
    "BRENT": "PEPPERSTONE:XBRUSD",
    "XTI/USD": "PEPPERSTONE:XTIUSD",
    "XBR/USD": "PEPPERSTONE:XBRUSD",
    "XNG/USD": "PEPPERSTONE:XNGUSD",
    "NATGAS": "PEPPERSTONE:XNGUSD",
    "COPPER": "PEPPERSTONE:COPPER",
    "XCU/USD": "PEPPERSTONE:COPPER",
    "COFFEE": "PEPPERSTONE:COFFEE",
    "COCOA": "PEPPERSTONE:COCOA",
    "SUGAR": "PEPPERSTONE:SUGAR",
    "WHEAT": "PEPPERSTONE:WHEAT",
    "CORN": "PEPPERSTONE:CORN"
  };

  const TF_MAP = {
    "M1": "1",
    "M5": "5",
    "M15": "15",
    "M30": "30",
    "H1": "60",
    "H4": "240",
    "D1": "D",
    "W1": "W"
  };

  let tvLoaderPromise = null;
  let ctraderMode = "LIVE";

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
    const compact = clean.replace(/[^A-Z0-9]/g, "");
    if (!compact) return "PEPPERSTONE:XAUUSD";
    return `PEPPERSTONE:${compact}`;
  }

  function resolveInterval(rawTf) {
    const clean = String(rawTf || "M1").trim().toUpperCase();
    return TF_MAP[clean] || (/^(1|5|15|30|60|240|D|W)$/.test(clean) ? clean : "60");
  }

  function isHighlighted(btn) {
    if (!btn) return false;
    if (btn.classList.contains("active") || btn.classList.contains("selected") || btn.getAttribute("aria-pressed") === "true") {
      return true;
    }
    const cls = String(btn.className || "");
    if (/(emerald|green|teal|cyan|sky|blue)-(400|500|600)/.test(cls)) return true;
    const inlineStyle = `${btn.style.borderColor || ""} ${btn.style.background || ""} ${btn.style.backgroundColor || ""}`.toLowerCase();
    if (/#10b981|#059669|#34d399|#06b6d4|#38bdf8|#0ea5e9|16,\s*185,\s*129|6,\s*182,\s*212|56,\s*189,\s*248/.test(inlineStyle)) {
      return true;
    }
    try {
      const cs = window.getComputedStyle(btn);
      const border = cs.borderColor || "";
      const bg = cs.backgroundColor || "";
      if (/16,\s*185,\s*129|52,\s*211,\s*153|6,\s*182,\s*212|56,\s*189,\s*248|14,\s*165,\s*233/.test(`${border} ${bg}`)) {
        return true;
      }
    } catch (_) {}
    return false;
  }

  function detectSelection(slot) {
    // 1. Jika modul UI bawaan baru saja menulis "PEPPERSTONE • PAIR • TF" ke dalam slot, baca langsung
    const currentText = slot.textContent || "";
    const liveHint = currentText.match(/PEPPERSTONE\s*[•·-]\s*([A-Z0-9/_-]+)\s*[•·-]\s*(M1|M5|M15|M30|H1|H4|D1|W1)/i);
    if (liveHint) {
      return {
        pair: liveHint[1].toUpperCase(),
        tf: liveHint[2].toUpperCase()
      };
    }

    // 2. Baca dari tombol Pair & TF yang sedang menyala di kartu induk slot
    const card = slot.parentElement || document.body;
    const buttons = Array.from(card.querySelectorAll("button"));
    const tfBtns = buttons.filter((b) => /^(M1|M5|M15|M30|H1|H4|D1|W1)$/i.test((b.textContent || "").trim()));
    const pairBtns = buttons.filter(
      (b) =>
        !tfBtns.includes(b) &&
        /^[A-Z0-9]{2,8}(\/[A-Z]{2,5})?$/i.test((b.textContent || "").trim()) &&
        !/^(AI|CS|ID|EN)$/i.test((b.textContent || "").trim())
    );

    const activePairBtn = pairBtns.find(isHighlighted) || pairBtns[0];
    const activeTfBtn = tfBtns.find(isHighlighted) || tfBtns[0];

    const pair = activePairBtn
      ? (activePairBtn.textContent || "").trim().toUpperCase()
      : slot.id.includes("forex")
      ? "XAU/USD"
      : "BTC/USD";
    const tf = activeTfBtn ? (activeTfBtn.textContent || "").trim().toUpperCase() : "H1";

    return { pair, tf };
  }

  async function renderSlot(slot, force = false) {
    if (!slot || !slot.id) return;

    const { pair, tf } = detectSelection(slot);
    const key = `${pair}|${tf}`;
    const hasMount = Boolean(slot.querySelector(".gfxc-tv-mount"));

    if (!force && hasMount && slot.dataset.renderedKey === key) {
      return;
    }

    slot.dataset.renderedKey = key;
    slot.style.height = "380px";
    slot.style.minHeight = "380px";
    slot.style.padding = "0";
    slot.style.overflow = "hidden";
    slot.style.borderStyle = "solid";
    slot.style.borderColor = "rgba(52, 211, 153, 0.35)";
    slot.style.background = "#090d14";

    const frameId = `${slot.id}-tv-frame`;
    slot.innerHTML = `<div id="${frameId}" class="gfxc-tv-mount" style="width:100%;height:380px;"></div>`;

    try {
      await loadTvScript();
    } catch (_) {
      slot.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:380px;padding:16px;text-align:center;font-size:12px;color:#cbd5e1;">Gagal memuat grafik Pepperstone (${pair}). Periksa jaringan lalu ketuk ulang pair.</div>`;
      delete slot.dataset.renderedKey;
      return;
    }

    if (!window.TradingView || !document.getElementById(frameId)) return;

    const isLight =
      document.body.classList.contains("theme-light") ||
      document.body.classList.contains("light") ||
      document.documentElement.classList.contains("light");

    new window.TradingView.widget({
      autosize: true,
      symbol: resolveSymbol(pair),
      interval: resolveInterval(tf),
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

  function boot() {
    checkCtraderStatus();
    scanAndMountAll(false);
    setTimeout(() => scanAndMountAll(false), 300);

    document.addEventListener("click", (e) => {
      if (e.target.closest("button, [data-tab], [data-slide]")) {
        setTimeout(() => scanAndMountAll(false), 60);
      }
    }, true);

    let timer = null;
    new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => scanAndMountAll(false), 70);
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
