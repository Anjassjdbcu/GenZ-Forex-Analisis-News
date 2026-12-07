(() => {
  "use strict";
  const PAIRS = [
    { id: "XAUUSD", label: "XAU/USD", tv: "PEPPERSTONE:XAUUSD" },
    { id: "BTCUSD", label: "BTC/USD", tv: "PEPPERSTONE:BTCUSD" },
    { id: "SOLUSD", label: "SOL/USD", tv: "PEPPERSTONE:SOLUSD" },
    { id: "ETHUSD", label: "ETH/USD", tv: "PEPPERSTONE:ETHUSD" },
    { id: "XRPUSD", label: "XRP/USD", tv: "PEPPERSTONE:XRPUSD" },
    { id: "HYPEUSD", label: "HYPE/USD", tv: "PEPPERSTONE:HYPEUSD" }
  ];
  const TFS = [
    { tf: "5", label: "5M" },
    { tf: "15", label: "15M" },
    { tf: "60", label: "1H" },
    { tf: "240", label: "4H" },
    { tf: "D", label: "1D" }
  ];
  let pairId = "XAUUSD", tfId = "15", mounted = false;

  const loadTv = () => new Promise((res, rej) => {
    if (window.TradingView) return res();
    const existing = document.querySelector('script[data-gfxc-tv="1"]');
    if (existing) {
      existing.addEventListener("load", res, { once: true });
      existing.addEventListener("error", rej, { once: true });
      return;
    }
    const s = document.createElement("script");
    s.src = "https://s3.tradingview.com/tv.js";
    s.async = true;
    s.setAttribute("data-gfxc-tv", "1");
    s.onload = res;
    s.onerror = rej;
    document.head.appendChild(s);
  });

  async function syncCtraderBadge() {
    const badge = document.getElementById("gfxc-ctrader-badge");
    if (!badge) return;
    try {
      const res = await fetch(`./data/ctrader_status.json?t=${Math.floor(Date.now() / 60000)}`, { cache: "no-store" });
      if (!res.ok) return;
      const st = await res.json();
      if (st && st.status === "CONNECTED_CTRADER") {
        badge.textContent = "• PEPPERSTONE cTRADER LIVE";
        badge.style.background = "rgba(16,185,129,0.22)";
        badge.style.color = "#34d399";
      } else {
        badge.textContent = "• PEPPERSTONE LIVE (API STANDBY)";
      }
    } catch (_) {}
  }

  async function render() {
    const box = document.getElementById("gfx-tv-box");
    if (!box) return;
    try {
      await loadTv();
    } catch (_) {
      box.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:0.78rem;opacity:0.75;padding:16px;text-align:center;">Gagal memuat mesin grafik Pepperstone. Periksa koneksi internet lalu ketuk ulang pair.</div>`;
      return;
    }
    if (!window.TradingView) return;
    box.innerHTML = `<div id="gfx-tv-frame" style="width:100%;height:100%;"></div>`;
    const p = PAIRS.find(x => x.id === pairId) || PAIRS[0];
    new window.TradingView.widget({
      autosize: true,
      symbol: p.tv,
      interval: tfId,
      timezone: "Asia/Jakarta",
      theme: "dark",
      style: "1",
      locale: "id",
      enable_publishing: false,
      hide_top_toolbar: true,
      hide_side_toolbar: true,
      allow_symbol_change: false,
      save_image: false,
      container_id: "gfx-tv-frame"
    });
  }

  function mount() {
    const vc = document.getElementById("view-chart");
    if (!vc || vc.classList.contains("hidden") || mounted) return;
    const slot = Array.from(vc.querySelectorAll(".wireframe-slot, div")).find(el =>
      !el.children.length && /wadah chart kosong|slot canvas/i.test(el.textContent || "")
    ) || vc.querySelector(".wireframe-slot");
    if (!slot) return;

    slot.classList.remove("h-48", "h-56", "h-64", "flex", "items-center", "justify-center");
    slot.style.height = "auto";
    slot.style.padding = "10px";
    slot.innerHTML = `
      <div style="width:100%;font-family:'Inter',sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:6px;">
          <span style="font-size:0.74rem;font-weight:800;">GFXC Engine <span style="opacity:0.65;">• Pepperstone</span></span>
          <span id="gfxc-ctrader-badge" style="font-size:0.68rem;font-weight:800;padding:3px 8px;border-radius:7px;background:rgba(16,185,129,0.18);color:#34d399;white-space:nowrap;">• PEPPERSTONE LIVE</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:6px;">
          ${PAIRS.map(p => `<button type="button" class="gfx-p" data-id="${p.id}" style="padding:7px 4px;border-radius:10px;font-size:0.74rem;font-weight:700;border:1px solid ${p.id === pairId ? "#10b981" : "rgba(255,255,255,0.12)"};background:${p.id === pairId ? "#10b981" : "rgba(255,255,255,0.06)"};color:${p.id === pairId ? "#fff" : "inherit"};cursor:pointer;">${p.label}</button>`).join("")}
        </div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin-bottom:8px;">
          ${TFS.map(t => `<button type="button" class="gfx-t" data-tf="${t.tf}" style="padding:6px 4px;border-radius:9px;font-size:0.72rem;font-weight:700;border:1px solid ${t.tf === tfId ? "#10b981" : "rgba(255,255,255,0.12)"};background:${t.tf === tfId ? "#10b981" : "rgba(255,255,255,0.06)"};color:${t.tf === tfId ? "#fff" : "inherit"};cursor:pointer;">${t.label}</button>`).join("")}
        </div>
        <div id="gfx-tv-box" style="width:100%;height:420px;border-radius:16px;overflow:hidden;background:#090d14;border:1px solid rgba(255,255,255,0.1);"></div>
      </div>`;

    slot.querySelectorAll(".gfx-p").forEach(b => b.onclick = () => {
      pairId = b.dataset.id;
      slot.querySelectorAll(".gfx-p").forEach(x => {
        const on = x.dataset.id === pairId;
        x.style.background = on ? "#10b981" : "rgba(255,255,255,0.06)";
        x.style.borderColor = on ? "#10b981" : "rgba(255,255,255,0.12)";
        x.style.color = on ? "#fff" : "inherit";
      });
      render();
    });

    slot.querySelectorAll(".gfx-t").forEach(b => b.onclick = () => {
      tfId = b.dataset.tf;
      slot.querySelectorAll(".gfx-t").forEach(x => {
        const on = x.dataset.tf === tfId;
        x.style.background = on ? "#10b981" : "rgba(255,255,255,0.06)";
        x.style.borderColor = on ? "#10b981" : "rgba(255,255,255,0.12)";
        x.style.color = on ? "#fff" : "inherit";
      });
      render();
    });

    mounted = true;
    syncCtraderBadge();
    render();
  }

  const boot = () => {
    document.getElementById("nav-chart")?.addEventListener("click", () => setTimeout(mount, 60));
    const vc = document.getElementById("view-chart");
    if (vc) {
      new MutationObserver(() => !vc.classList.contains("hidden") && mount()).observe(vc, { attributes: true, attributeFilter: ["class"] });
      if (!vc.classList.contains("hidden")) mount();
    }
  };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", boot) : boot();
})();
