/* === GENZ FOREX: PLACEHOLDER COMING SOON (SINYAL CEPAT & KALKULATOR LOT) === */
(() => {
  "use strict";

  function renderComingSoonSlot(container, title, badgeText, subtitle) {
    if (!container || container.dataset.comingSoonMounted === "1") return;
    container.dataset.comingSoonMounted = "1";

    container.innerHTML = `
      <div class="ui-card-header" style="flex-direction:row;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;">
        <div class="ui-card-title">${title}</div>
        <span class="ui-badge ui-badge-secondary">${badgeText}</span>
      </div>
      <div style="border:1.5px dashed var(--border-color);border-radius:14px;padding:24px 16px;text-align:center;background:var(--bg-slot);">
        <div style="font-size:0.92rem;font-weight:700;color:var(--text-main);margin-bottom:6px;">
          [ Coming Soon • Segera Dibangun ]
        </div>
        <div style="font-size:0.8rem;color:var(--text-muted);line-height:1.55;">
          ${subtitle}
        </div>
      </div>
    `;
  }

  function mountPlaceholders() {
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
      renderComingSoonSlot(
        signalHost,
        "SINYAL CEPAT",
        "COMING SOON",
        "Wadah sinyal BUY / SELL real-time — segera dibangun setelah mesin chart Pepperstone aktif."
      );
    }

    if (calcHost) {
      calcHost.classList.add("ui-card");
      renderComingSoonSlot(
        calcHost,
        "KALKULATOR LOT & RISIKO",
        "COMING SOON",
        "Wadah perhitungan ukuran lot & manajemen risiko — segera dibangun pada tahap berikutnya."
      );
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountPlaceholders);
  } else {
    mountPlaceholders();
  }
})();
