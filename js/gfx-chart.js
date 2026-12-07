(() => {
  "use strict";

  const SYMBOL_MAP = {
    "BTC/USD": "PEPPERSTONE:BTCUSD",
    "ETH/USD": "PEPPERSTONE:ETHUSD",
    "SOL/USD": "PEPPERSTONE:SOLUSD",
    "XRP/USD": "PEPPERSTONE:XRPUSD",
    "DOGE/USD": "PEPPERSTONE:DOGEUSD",
    "ADA/USD": "PEPPERSTONE:ADAUSD",
    "XAU/USD": "PEPPERSTONE:XAUUSD",
    "XAG/USD": "PEPPERSTONE:XAGUSD",
    "EUR/USD": "PEPPERSTONE:EURUSD",
    "GBP/USD": "PEPPERSTONE:GBPUSD",
    "USD/JPY": "PEPPERSTONE:USDJPY",
    "GBP/JPY": "PEPPERSTONE:GBPJPY",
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
    "USOIL": "PEPPERSTONE:XTIUSD",
    "WTI": "PEPPERSTONE:XTIUSD",
    "UKOIL": "PEPPERSTONE:XBRUSD",
    "BRENT": "PEPPERSTONE:XBRUSD",
    "XTI/USD": "PEPPERSTONE:XTIUSD",
    "XBR/USD": "PEPPERSTONE:XBRUSD",
    "XNG/USD": "PEPPERSTONE:XNGUSD"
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

  function resolvePepperstoneSymbol(rawPair) {
    const clean = String(rawPair || "BTC/USD").trim().toUpperCase();
    if (SYMBOL_MAP[clean]) return SYMBOL_MAP[clean];
    const compact = clean.replace(/[^A-Z0-9]/g, "");
    if (!compact) return "PEPPERSTONE:XAUUSD";
    if (compact.includes(":")) return compact;
    return `PEPPERSTONE:${compact}`;
  }

  function resolveInterval(rawTf) {
    const clean = String(rawTf || "H1").trim().toUpperCase();
    return TF_MAP[clean] || (/^(1|5|15|30|60|240|D|W)$/.test(clean) ? clean : "60");
  }

  function isButtonHighlighted(btn) {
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

  function detectSelectionForSlot(slot) {
    const originalText = slot.dataset.origText || slot.textContent || "";
    const hintMatch = originalText.match(/PEPPERSTONE\s*[•·-]\s*([A-Z0-9/_-]+)\s*[•·-]\s*(M1|M5|M15|M30|H1|H4|D1|W1)/i);

    let pair = hintMatch ? hintMatch[1].toUpperCase() : "";
    let tf = hintMatch ? hintMatch[2].toUpperCase() : "";

    const card = slot.parentElement || document.getElementById("view-chart");
    if (card) {
      const buttons = Array.from(card.querySelectorAll("button"));
      const tfBtns = buttons.filter((b) => /^(M1|M5|M15|M30|H1|H4|D1|W1)$/i.test((b.textContent || "").trim()));
      const pairBtns = buttons.filter(
        (b) =>
          !tfBtns.includes(b) &&
          /^[A-Z0-9]{2,8}(\/[A-Z]{2,5})?$/i.test((b.textContent || "").trim()) &&
          !/^(AI|CS|ID|EN)$/i.test((b.textContent || "").trim())
      );

      const activePairBtn = pairBtns.find(isButtonHighlighted) || pairBtns[0];
      const activeTfBtn = tfBtns.find(isButtonHighlighted) || tfBtns.find((b) => (b.textContent || "").trim().toUpperCase() === "H1") || tfBtns[0];

      if (activePairBtn) pair = (activePairBtn.textContent || "").trim().toUpperCase();
      if (activeTfBtn) tf = (activeTfBtn.textContent || "").trim().toUpperCase();
    }

    if (!pair) {
      pair = slot.id.includes("forex") ? "XAU/USD" : "BTC/USD";
    }
    if (!tf) {
      tf = "H1";
    }
    return { pair, tf };
  }

  async function renderSlot(slot, forceReload = false) {
    if (!slot || !slot.id) return;

    if (!slot.dataset.origText && /wadah chart|siap dibangun/i.test(slot.textContent || "")) {
      slot.dataset.origText = slot.textContent.trim();
    }

    const { pair, tf } = detectSelectionForSlot(slot);
    const key = `${pair}|${tf}`;
    const hasWidget = Boolean(slot.querySelector(".gfxc-tv-mount"));

    if (!forceReload && hasWidget && slot.dataset.renderedKey === key) {
      return;
    }

    slot.dataset.renderedKey = key;
    slot.style.height = "380px";
    slot.style.minHeight = "380px";
    slot.style.padding = "0";
    slot.style.overflow = "hidden";
    slot.style.borderStyle = "solid";
    slot.style.borderColor = "rgba(52, 211, 153, 0.28)";
    slot.style.background = "#090d14";

    const frameId = `${slot.id}-tv-frame`;
    slot.innerHTML = `<div id="${frameId}" class="gfxc-tv-mount" style="width:100%;height:380px;"></div>`;

    try {
      await loadTvScript();
    } catch (_) {
      slot.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:380px;padding:16px;text-align:center;font-size:12px;color:#cbd5e1;">Gagal memuat grafik Pepperstone (${pair}). Periksa koneksi internet lalu ketuk ulang pair.</div>`;
      delete slot.dataset.renderedKey;
      return;
    }

    if (!window.TradingView || !document.getElementById(frameId)) return;

    const isLight = document.body.classList.contains("theme-light") || document.documentElement.classList.contains("light");
    new window.TradingView.widget({
      autosize: true,
      symbol: resolvePepperstoneSymbol(pair),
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

  function renderAllSlots(forceReload = false) {
    const vc = document.getElementById("view-chart");
    if (!vc || vc.classList.contains("hidden")) return;

    const slots = Array.from(vc.querySelectorAll('[id^="gfxc-chart-slot-"]'));
    slots.forEach((slot) => renderSlot(slot, forceReload));
  }

  async function syncTopPepperstoneStatus() {
    try {
      const res = await fetch(`./data/ctrader_status.json?t=${Math.floor(Date.now() / 60000)}`, { cache: "no-store" });
      if (res.ok) {
        const st = await res.json();
        if (st && st.status === "CONNECTED_CTRADER") {
          ctraderMode = "cTRADER LIVE";
        }
      }
    } catch (_) {}

    const vc = document.getElementById("view-chart");
    if (!vc) return;
    const pill = Array.from(vc.querySelectorAll("span, div, badge")).find(
      (el) => !el.children.length && /pepperstone\s*[•·-]\s*(standby|live)/i.test((el.textContent || "").trim())
    );
    if (pill) {
      pill.textContent = `PEPPERSTONE • ${ctraderMode}`;
      pill.style.background = "rgba(16, 185, 129, 0.22)";
      pill.style.color = "#6ee7b7";
      pill.style.borderColor = "rgba(52, 211, 153, 0.45)";
    }
  }

  function boot() {
    const vc = document.getElementById("view-chart");
    if (!vc) return;

    syncTopPepperstoneStatus();
    if (!vc.classList.contains("hidden")) {
      renderAllSlots(false);
    }

    // Deteksi perpindahan tab ke Chart
    document.getElementById("nav-chart")?.addEventListener("click", () => {
      setTimeout(() => {
        syncTopPepperstoneStatus();
        renderAllSlots(false);
      }, 60);
    });

    // Deteksi klik tombol Pair (BTC/USD, XAU/USD, dll), Timeframe (M1-D1), atau kategori slide
    vc.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn) return;
      setTimeout(() => renderAllSlots(false), 50);
    });

    // Deteksi jika carousel mereset isi #gfxc-chart-slot-* saat swipe/ganti slide
    let debounceTimer = null;
    new MutationObserver(() => {
      if (vc.classList.contains("hidden")) return;
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        syncTopPepperstoneStatus();
        renderAllSlots(false);
      }, 60);
    }).observe(vc, {
      attributes: true,
      attributeFilter: ["class"],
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
