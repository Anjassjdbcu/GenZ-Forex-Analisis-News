/* === GENZ FOREX: KARTU SINYAL CEPAT & KALKULATOR LOT (SHADCN/RADIX + ANTI-SLOP) === */
(() => {
  "use strict";

  const SIGNALS = {
    "XAU/USD": {
      side: "BUY",
      tf: "H1 • London/NY",
      entry: "2648.50",
      sl: "2636.00",
      tp1: "2668.00",
      tp2: "2682.00",
      rr: "1 : 2.1",
      note: "Harga bertahan di atas zona demand H1 dan FVG intraday; fokus buy on pullback selama DXY tertahan di bawah resistensi harian."
    },
    "EUR/USD": {
      side: "SELL",
      tf: "H1 • Sesi Eropa",
      entry: "1.0845",
      sl: "1.0875",
      tp1: "1.0790",
      tp2: "1.0765",
      rr: "1 : 2.2",
      note: "Penolakan pada supply H1 sejalan dengan sikap hawkish menahan suku bunga The Fed; validasi breakdown struktur M15 sebelum entri."
    },
    "GBP/USD": {
      side: "BUY",
      tf: "H4 • Intraday",
      entry: "1.2710",
      sl: "1.2670",
      tp1: "1.2785",
      tp2: "1.2820",
      rr: "1 : 2.3",
      note: "Higher low terjaga di atas support 4H dengan momentum buyer stabil menjelang rilis data makro AS."
    },
    "USD/JPY": {
      side: "SELL",
      tf: "H1 • Sesi Asia/NY",
      entry: "153.80",
      sl: "154.30",
      tp1: "152.90",
      tp2: "152.40",
      rr: "1 : 2.3",
      note: "Divergensi momentum di area psikologis 154.00 membuka peluang koreksi menuju likuiditas bawah sesi sebelumnya."
    }
  };

  const INSTRUMENTS = {
    "XAU/USD": { pipVal: 10, slLabel: "Stop Loss (Pips • 10 pips = $1)", defaultSl: 35 },
    "EUR/USD": { pipVal: 10, slLabel: "Stop Loss (Pips)", defaultSl: 25 },
    "GBP/USD": { pipVal: 10, slLabel: "Stop Loss (Pips)", defaultSl: 30 },
    "USD/JPY": { pipVal: 6.7, slLabel: "Stop Loss (Pips)", defaultSl: 30 },
    "BTC/USD": { pipVal: 1, slLabel: "Stop Loss (Poin USD)", defaultSl: 450 }
  };

  function cleanCopy(text) {
    if (window.GenZAntiSlop && typeof window.GenZAntiSlop.clean === "function") {
      return window.GenZAntiSlop.clean(text);
    }
    return text;
  }

  function renderSignalWidget(container) {
    if (!container || container.dataset.mounted === "1") return;
    container.dataset.mounted = "1";

    const pairs = Object.keys(SIGNALS);
    let activePair = pairs[0];

    function paint() {
      const s = SIGNALS[activePair];
      const badgeClass = s.side === "BUY" ? "ui-badge ui-badge-buy" : "ui-badge ui-badge-sell";
      const noteClean = cleanCopy(s.note);

      container.innerHTML = `
        <div class="ui-card-header" style="flex-direction:row;align-items:center;justify-content:space-between;gap:8px;">
          <div>
            <div class="ui-card-title">SINYAL CEPAT DESK</div>
            <div class="ui-card-description">${s.tf}</div>
          </div>
          <span class="${badgeClass}">${s.side} • R:R ${s.rr}</span>
        </div>

        <div class="ui-tabs" data-ui-tabs>
          <div class="ui-tabs-list" role="tablist">
            ${pairs.map((p) => `
              <button type="button" class="ui-tabs-trigger" data-sig-pair="${p}" data-state="${p === activePair ? "active" : "inactive"}" aria-selected="${p === activePair}">
                ${p}
              </button>
            `).join("")}
          </div>
        </div>

        <div class="gf-tool-grid" style="margin-top:10px;">
          <div class="gf-stat-box">
            <div class="gf-stat-label">Area Entry</div>
            <div class="gf-stat-val">${s.entry}</div>
          </div>
          <div class="gf-stat-box">
            <div class="gf-stat-label">Stop Loss (SL)</div>
            <div class="gf-stat-val" style="color:#fb7185;">${s.sl}</div>
          </div>
          <div class="gf-stat-box">
            <div class="gf-stat-label">Take Profit 1</div>
            <div class="gf-stat-val" style="color:#34d399;">${s.tp1}</div>
          </div>
          <div class="gf-stat-box">
            <div class="gf-stat-label">Take Profit 2</div>
            <div class="gf-stat-val" style="color:#34d399;">${s.tp2}</div>
          </div>
        </div>

        <p style="margin-top:10px;font-size:0.82rem;color:var(--muted-foreground);">${noteClean}</p>
      `;

      container.querySelectorAll("[data-sig-pair]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activePair = btn.getAttribute("data-sig-pair");
          paint();
        });
      });
    }

    paint();
  }

  function renderLotCalculator(container) {
    if (!container || container.dataset.mounted === "1") return;
    container.dataset.mounted = "1";

    const pairs = Object.keys(INSTRUMENTS);
    let activeInst = "XAU/USD";
    let balance = 1000;
    let riskPct = 1;
    let slPips = INSTRUMENTS[activeInst].defaultSl;
    let rrMult = 2;

    container.innerHTML = `
      <div class="ui-card-header" style="flex-direction:row;align-items:center;justify-content:space-between;gap:8px;">
        <div>
          <div class="ui-card-title">KALKULATOR LOT & RISIKO</div>
          <div class="ui-card-description">Manajemen modal presisi</div>
        </div>
        <span class="ui-badge ui-badge-secondary" id="gf-lot-rr-badge">1 : 2 R:R</span>
      </div>

      <div class="ui-tabs-list" id="gf-lot-inst-tabs" style="margin-bottom:10px;">
        ${pairs.map((p) => `
          <button type="button" class="ui-tabs-trigger" data-lot-inst="${p}" data-state="${p === activeInst ? "active" : "inactive"}" aria-selected="${p === activeInst}">
            ${p}
          </button>
        `).join("")}
      </div>

      <div class="gf-tool-grid">
        <div>
          <label class="gf-stat-label" for="gf-lot-bal" style="display:block;">Modal Akun (USD)</label>
          <input id="gf-lot-bal" class="ui-input" type="number" inputmode="decimal" min="10" step="10" value="${balance}" />
        </div>
        <div>
          <label class="gf-stat-label" for="gf-lot-risk" style="display:block;">Risiko (%)</label>
          <input id="gf-lot-risk" class="ui-input" type="number" inputmode="decimal" min="0.1" max="100" step="0.1" value="${riskPct}" />
        </div>
      </div>

      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;">
        ${[0.5, 1, 2, 3].map((r) => `
          <button type="button" class="ui-btn ui-btn-secondary ui-btn-sm" data-risk-preset="${r}">${r}%</button>
        `).join("")}
        <button type="button" class="ui-btn ui-btn-outline ui-btn-sm" id="gf-rr-toggle" style="margin-left:auto;">Target 1:2</button>
      </div>

      <div style="margin-top:10px;">
        <label class="gf-stat-label" id="gf-lot-sl-label" for="gf-lot-sl" style="display:block;">${INSTRUMENTS[activeInst].slLabel}</label>
        <input id="gf-lot-sl" class="ui-input" type="number" inputmode="decimal" min="1" step="1" value="${slPips}" />
      </div>

      <div class="gf-tool-grid" style="margin-top:12px;">
        <div class="gf-stat-box" style="grid-column:1 / -1;border-color:var(--primary);">
          <div class="gf-stat-label">Ukuran Lot Disarankan</div>
          <div class="gf-stat-val" id="gf-lot-result" style="font-size:1.22rem;color:var(--primary);">0.03 Lot</div>
        </div>
        <div class="gf-stat-box">
          <div class="gf-stat-label">Maksimal Risiko</div>
          <div class="gf-stat-val" id="gf-risk-usd" style="color:#fb7185;">-$10.00</div>
        </div>
        <div class="gf-stat-box">
          <div class="gf-stat-label">Target Profit</div>
          <div class="gf-stat-val" id="gf-reward-usd" style="color:#34d399;">+$20.00</div>
        </div>
      </div>
    `;

    const balEl = container.querySelector("#gf-lot-bal");
    const riskEl = container.querySelector("#gf-lot-risk");
    const slEl = container.querySelector("#gf-lot-sl");
    const slLabelEl = container.querySelector("#gf-lot-sl-label");
    const lotOut = container.querySelector("#gf-lot-result");
    const riskOut = container.querySelector("#gf-risk-usd");
    const rewardOut = container.querySelector("#gf-reward-usd");
    const rrBadge = container.querySelector("#gf-lot-rr-badge");
    const rrToggle = container.querySelector("#gf-rr-toggle");

    function recalc() {
      const b = Math.max(0, parseFloat(balEl.value) || 0);
      const r = Math.max(0, parseFloat(riskEl.value) || 0);
      const sl = Math.max(0.1, parseFloat(slEl.value) || 1);
      const spec = INSTRUMENTS[activeInst];

      const riskUsd = b * (r / 100);
      const rawLot = riskUsd / (sl * spec.pipVal);
      const rewardUsd = riskUsd * rrMult;

      if (rawLot < 0.01) {
        lotOut.textContent = "0.01 Lot (Min Broker • Risiko > Target)";
      } else {
        lotOut.textContent = `${(Math.floor(rawLot * 100) / 100).toFixed(2)} Lot`;
      }
      riskOut.textContent = `-$${riskUsd.toFixed(2)}`;
      rewardOut.textContent = `+$${rewardUsd.toFixed(2)}`;
    }

    container.querySelectorAll("[data-lot-inst]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeInst = btn.getAttribute("data-lot-inst");
        container.querySelectorAll("[data-lot-inst]").forEach((b) => {
          const on = b === btn;
          b.setAttribute("data-state", on ? "active" : "inactive");
          b.setAttribute("aria-selected", on ? "true" : "false");
        });
        slLabelEl.textContent = INSTRUMENTS[activeInst].slLabel;
        slEl.value = INSTRUMENTS[activeInst].defaultSl;
        recalc();
      });
    });

    container.querySelectorAll("[data-risk-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        riskEl.value = btn.getAttribute("data-risk-preset");
        recalc();
      });
    });

    rrToggle.addEventListener("click", () => {
      rrMult = rrMult === 2 ? 3 : 2;
      rrBadge.textContent = `1 : ${rrMult} R:R`;
      rrToggle.textContent = `Target 1:${rrMult}`;
      recalc();
    });

    [balEl, riskEl, slEl].forEach((inp) => inp.addEventListener("input", recalc));
    recalc();
  }

  function mountTradingTools() {
    let signalHost = null;
    let calcHost = null;

    document.querySelectorAll("div, section, article").forEach((el) => {
      if (el.id === "liquidDock" || el.closest("#liquidDock")) return;
      const txt = (el.textContent || "").trim();
      if (!signalHost && txt.length < 180 && /SINYAL CEPAT|Menunggu konfirmasi setup/i.test(txt)) {
        signalHost = el.closest(".gfxc-card, .ui-card") || el;
      }
      if (!calcHost && txt.length < 180 && /KALKULATOR LOT|Hitung ukuran lot/i.test(txt)) {
        calcHost = el.closest(".gfxc-card, .ui-card") || el;
      }
    });

    if (signalHost) {
      signalHost.classList.add("ui-card");
      renderSignalWidget(signalHost);
    }
    if (calcHost) {
      calcHost.classList.add("ui-card");
      renderLotCalculator(calcHost);
    }

    if (!signalHost && !calcHost && !document.getElementById("genz-pro-tools-dock")) {
      const root = document.querySelector('section[id^="view-"]') || document.querySelector("main");
      if (root) {
        const dock = document.createElement("div");
        dock.id = "genz-pro-tools-dock";
        dock.style.marginTop = "14px";
        dock.innerHTML = `
          <div id="genz-signal-card" class="ui-card"></div>
          <div id="genz-lot-card" class="ui-card"></div>
        `;
        root.appendChild(dock);
        renderSignalWidget(dock.querySelector("#genz-signal-card"));
        renderLotCalculator(dock.querySelector("#genz-lot-card"));
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountTradingTools);
  } else {
    mountTradingTools();
  }
})();
