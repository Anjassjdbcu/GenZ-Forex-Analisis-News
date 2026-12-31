/* GenZ Forex — Overlay Bridge untuk js/modules/ai-chart-layers.js
 * Menggambar FVG, OB, BOS/CHoCH, SND (DBR/RBR/RBD/DBD), SNR (S1-S2 / R1-R2), dan RBS
 * langsung di atas <canvas class="gfxc-mt5-canvas"> tanpa menunggu AI aktif.
 * SBR sengaja ditunda (deferred).
 */
(function (global) {
  "use strict";

  const STATE = {
    enabled: true,
    lastResult: null,
    lastKey: "",
    layers: { smc: true, fvg: true, snr: true, snd: true, rbs: true, sbr: false },
  };

  function getActiveChartInfo() {
    try {
      const cc = global.GFXCChartContainers;
      const st = cc && typeof cc.getState === "function" ? cc.getState() : null;
      const activeCat = cc && cc.categories && st ? cc.categories[st.activeSlideIndex || 0] : null;
      const sym = (activeCat && st && st.selectedSymbols && st.selectedSymbols[activeCat.id])
        || (global.localStorage && global.localStorage.getItem("genz_active_pair"))
        || "XAU/USD";
      const tf = (st && st.activeTimeframe)
        || global.__GFXC_ACTIVE_TF__
        || (global.localStorage && global.localStorage.getItem("gfxc_active_tf"))
        || "H1";
      return { sym: String(sym).trim(), tf: String(tf).trim().toUpperCase() };
    } catch (_) {
      return { sym: "XAU/USD", tf: "H1" };
    }
  }

  function pushSnrToBeranda(res, sym) {
    if (!res || !res.ok || !res.snr) return;
    try {
      const s = res.snr;
      const fmt = (v) => (v != null && Number.isFinite(Number(v)) ? Number(v) : null);
      const s1El = document.getElementById("gfValS1");
      const s2El = document.getElementById("gfValS2");
      const r1El = document.getElementById("gfValR1");
      const r2El = document.getElementById("gfValR2");
      const statusEl = document.getElementById("gfSnrStatus");
      const pairEl = document.getElementById("gfSnrPairLabel");
      const dec = /JPY/i.test(sym) ? 3 : /XAU|BTC|ETH|US30|NAS/i.test(sym) ? 2 : 5;
      const txt = (v) => (v === null ? "--" : v.toFixed(dec));
      const s1 = fmt(s.support1), s2 = fmt(s.support2);
      const r1 = fmt(s.resistance1), r2 = fmt(s.resistance2);
      if (s1El) s1El.textContent = txt(s1);
      if (s2El) s2El.textContent = txt(s2);
      if (r1El) r1El.textContent = txt(r1);
      if (r2El) r2El.textContent = txt(r2);
      if (pairEl) pairEl.textContent = "SETUP AI CHART \u2022 " + sym;
      if (statusEl && (s1 !== null || r1 !== null)) {
        statusEl.textContent = "Auto SNR (S1-S2 / R1-R2)";
      }
      global.__GFXC_AUTO_SNR__ = { sym, support1: s1, support2: s2, resistance1: r1, resistance2: r2, updatedAt: Date.now() };
    } catch (_) {}
  }

  function getOrCreateOverlayCanvas(baseCanvas) {
    const parent = baseCanvas.parentElement;
    if (!parent) return null;
    if (getComputedStyle(parent).position === "static") {
      parent.style.position = "relative";
    }
    let ov = parent.querySelector("canvas.gfxc-ai-layers-overlay");
    if (!ov) {
      ov = document.createElement("canvas");
      ov.className = "gfxc-ai-layers-overlay";
      ov.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;";
      parent.appendChild(ov);
    }
    return ov;
  }

  function drawZone(ctx, padLeft, plotW, yTop, yBot, fill, stroke, label, alignRight) {
    const y1 = Math.min(yTop, yBot);
    const h = Math.max(Math.abs(yBot - yTop), 3);
    ctx.fillStyle = fill;
    ctx.fillRect(padLeft, y1, plotW, h);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.strokeRect(padLeft, y1, plotW, h);
    if (label) {
      ctx.font = "bold 9px ui-monospace, Menlo, monospace";
      ctx.fillStyle = stroke;
      ctx.textAlign = alignRight ? "right" : "left";
      ctx.textBaseline = "top";
      ctx.fillText(label, alignRight ? padLeft + plotW - 4 : padLeft + 4, y1 + 2);
    }
  }

  function drawLine(ctx, padLeft, plotW, y, color, label, dashed) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    if (dashed) ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(padLeft, y);
    ctx.lineTo(padLeft + plotW, y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (label) {
      ctx.font = "bold 9px ui-monospace, Menlo, monospace";
      ctx.fillStyle = color;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText(label, padLeft + plotW - 4, y - 2);
    }
    ctx.restore();
  }

  function renderOverlay() {
    if (!STATE.enabled) return;
    if (!global.GFXCChartLayers || !global.GFXC_PEPPERSTONE_CHART) return;
    const baseCanvas = document.querySelector("#view-chart .gfxc-mt5-canvas");
    if (!baseCanvas) return;

    const { sym, tf } = getActiveChartInfo();
    const rawObj = global.GFXC_PEPPERSTONE_CHART.getLatestCandles(sym, tf);
    const raw = Array.isArray(rawObj) ? rawObj
      : (rawObj && Array.isArray(rawObj.candles)) ? rawObj.candles
      : (rawObj && Array.isArray(rawObj.data)) ? rawObj.data
      : (rawObj && Array.isArray(rawObj.bars)) ? rawObj.bars
      : (rawObj && rawObj.data && Array.isArray(rawObj.data.candles)) ? rawObj.data.candles
      : [];
    if (raw.length < 15) return;

    const res = global.GFXCChartLayers.analyze(raw, { layers: STATE.layers });
    STATE.lastResult = res;
    pushSnrToBeranda(res, sym);

    const ov = getOrCreateOverlayCanvas(baseCanvas);
    if (!ov) return;
    const rect = baseCanvas.getBoundingClientRect();
    const dpr = global.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (ov.width !== Math.round(w * dpr) || ov.height !== Math.round(h * dpr)) {
      ov.width = Math.round(w * dpr);
      ov.height = Math.round(h * dpr);
    }
    const ctx = ov.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (!res.ok) return;

    // Perkiraan rentang harga sama dengan Chart.js
    const slice = raw.slice(-60);
    let minP = Infinity, maxP = -Infinity;
    for (const b of slice) {
      const lo = Number(b.low ?? b.l ?? b.c);
      const hi = Number(b.high ?? b.h ?? b.c);
      if (isFinite(lo) && lo < minP) minP = lo;
      if (isFinite(hi) && hi > maxP) maxP = hi;
    }
    if (!isFinite(minP) || !isFinite(maxP) || maxP <= minP) return;
    const pad = (maxP - minP) * 0.08;
    minP -= pad; maxP += pad;
    const totalRange = maxP - minP;
    const padLeft = 0, padTop = 18, padBottom = 26, rightAxis = 62;
    const plotW = Math.max(40, w - padLeft - rightAxis);
    const plotH = Math.max(40, h - padTop - padBottom);
    const priceToY = (p) => padTop + ((maxP - p) / totalRange) * plotH;
    const inView = (p) => p >= minP && p <= maxP;

    // 1. FVG
    for (const z of (res.fvg || []).slice(-3)) {
      if (!inView(z.top) && !inView(z.bottom)) continue;
      const bull = z.dir === "bull";
      drawZone(
        ctx, padLeft, plotW, priceToY(z.top), priceToY(z.bottom),
        bull ? "rgba(34,197,94,0.12)" : "rgba(239,68,68,0.12)",
        bull ? "rgba(34,197,94,0.55)" : "rgba(239,68,68,0.55)",
        bull ? "FVG+" : "FVG-", false
      );
    }

    // 2. SND (Supply & Demand)
    if (res.snd) {
      for (const z of (res.snd.demand || []).slice(0, 2)) {
        if (!inView(z.top) && !inView(z.bottom)) continue;
        drawZone(
          ctx, padLeft, plotW, priceToY(z.top), priceToY(z.bottom),
          "rgba(14,165,233,0.13)", "rgba(56,189,248,0.75)",
          "DEMAND " + z.pattern, false
        );
      }
      for (const z of (res.snd.supply || []).slice(0, 2)) {
        if (!inView(z.top) && !inView(z.bottom)) continue;
        drawZone(
          ctx, padLeft, plotW, priceToY(z.top), priceToY(z.bottom),
          "rgba(249,115,22,0.13)", "rgba(251,146,60,0.75)",
          "SUPPLY " + z.pattern, false
        );
      }
    }

    // 3. Order Block (OB)
    for (const ob of (res.orderBlocks || []).slice(-2)) {
      if (!inView(ob.top) && !inView(ob.bottom)) continue;
      const bull = ob.dir === "bull";
      drawZone(
        ctx, padLeft, plotW, priceToY(ob.top), priceToY(ob.bottom),
        bull ? "rgba(16,185,129,0.16)" : "rgba(244,63,94,0.16)",
        bull ? "#10b981" : "#f43f5e",
        bull ? "OB BULL" : "OB BEAR", true
      );
    }

    // 4. SNR (S1-S2 merah, R1-R2 hijau)
    if (res.snr) {
      if (res.snr.support1 != null && inView(res.snr.support1)) drawLine(ctx, padLeft, plotW, priceToY(res.snr.support1), "#ef4444", "S1", true);
      if (res.snr.support2 != null && inView(res.snr.support2)) drawLine(ctx, padLeft, plotW, priceToY(res.snr.support2), "#dc2626", "S2", true);
      if (res.snr.resistance1 != null && inView(res.snr.resistance1)) drawLine(ctx, padLeft, plotW, priceToY(res.snr.resistance1), "#22c55e", "R1", true);
      if (res.snr.resistance2 != null && inView(res.snr.resistance2)) drawLine(ctx, padLeft, plotW, priceToY(res.snr.resistance2), "#16a34a", "R2", true);
    }

    // 5. RBS (Resistance Become Support)
    for (const r of (res.rbs || []).slice(0, 2)) {
      if (inView(r.price)) {
        drawLine(ctx, padLeft, plotW, priceToY(r.price), "#eab308", "RBS (" + r.status + ")", false);
      }
    }
  }

  global.GFXCChartOverlay = {
    STATE,
    refresh: renderOverlay,
    setLayer(name, on) {
      if (name in STATE.layers) STATE.layers[name] = Boolean(on);
      renderOverlay();
    },
    toggle(on) {
      STATE.enabled = typeof on === "boolean" ? on : !STATE.enabled;
      const ov = document.querySelector("canvas.gfxc-ai-layers-overlay");
      if (ov && !STATE.enabled) {
        const c = ov.getContext("2d");
        if (c) c.clearRect(0, 0, ov.width, ov.height);
      } else {
        renderOverlay();
      }
    },
  };

  setInterval(renderOverlay, 2000);
  global.addEventListener("resize", () => setTimeout(renderOverlay, 120));
  global.addEventListener("gfxc:timeframe-select", () => setTimeout(renderOverlay, 250));
})(typeof window !== "undefined" ? window : globalThis);
