/* === MODUL MANDIRI PAKET.JS (TERISOLASI VIA GENZHUB) === */
(() => {
  "use strict";

  const PACKAGES = [
    { id: "klasik", name: "Klasik", price: "Gratis", badge: "Starter", desc: "Ticker 69 pair Pepperstone real-time, Kalender Ekonomi harian, dan Berita AI." },
    { id: "pro", name: "Pro", price: "Rp 99.000 / bln", badge: "Populer", desc: "Sinyal Entry/SL/TP multi-timeframe, analisis korelasi DXY & XAU/USD." },
    { id: "vip", name: "VIP", price: "Rp 249.000 / bln", badge: "Pro Trader", desc: "Akses penuh AI Pattern Scanner, prioritas alert berita High Impact." },
    { id: "supper-vip", name: "Supper VIP", price: "Rp 499.000 / bln", badge: "Institusional", desc: "Semua fitur VIP + riset makro mendalam & konsultasi setup langsung." }
  ];

  function ensurePaketSection(host) {
    let sec = document.getElementById("view-paket");
    if (!sec) {
      const main = host || document.querySelector("main") || document.getElementById("view-beranda")?.parentElement || document.body;
      const raw = "<section id=\"view-paket\" class=\"hidden space-y-3\">\n      <div class=\"wireframe-box anim-card\">\n        <h2 class=\"text-sm font-bold\">Daftar Paket Berlangganan</h2>\n        <p class=\"text-xs theme-muted mt-1\">Slot pilihan paket &amp; metode pembayaran.</p>\n      </div>\n      <div class=\"wireframe-box anim-card space-y-2.5\">\n        <div class=\"wireframe-slot h-24 flex items-center justify-center\">[ Slot Kartu Paket (Klasik - Supper VIP) ]</div>\n        <div class=\"wireframe-slot h-20 flex items-center justify-center\">[ Slot Info Pembayaran ]</div>\n      </div>\n    </section>";
      if (raw) {
        main.insertAdjacentHTML("beforeend", raw);
      } else {
        main.insertAdjacentHTML("beforeend", '<section id="view-paket" class="hidden space-y-3"></section>');
      }
      sec = document.getElementById("view-paket");
    }
    renderPaketCards(sec);
    return sec;
  }

  function renderPaketCards(sec) {
    if (!sec || sec.dataset.paketRendered === "1") return;
    sec.dataset.paketRendered = "1";
    sec.innerHTML = `
      <div class="wireframe-box anim-card space-y-2.5">
        <div class="flex items-center justify-between">
          <div>
            <div class="text-xs font-bold uppercase tracking-wider text-sky-400">Paket Membership GenZ Forex</div>
            <div class="text-[11px] text-slate-400">Pilih tingkat akses sinyal & analisis AI sesuai kebutuhan trading</div>
          </div>
          <span id="gfxc-active-tier-badge" class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">TRIAL</span>
        </div>
        <div class="grid grid-cols-1 gap-2.5">
          ${PACKAGES.map((p) => `
            <div class="p-3 rounded-xl bg-slate-900/75 border border-slate-700/60 flex items-center justify-between gap-3">
              <div class="space-y-0.5">
                <div class="flex items-center gap-2">
                  <span class="text-xs font-bold text-white">${p.name}</span>
                  <span class="px-2 py-0.5 rounded text-[9px] font-semibold bg-sky-500/15 text-sky-300">${p.badge}</span>
                </div>
                <p class="text-[11px] text-slate-300 leading-snug">${p.desc}</p>
              </div>
              <div class="text-right shrink-0">
                <div class="text-xs font-bold text-amber-400">${p.price}</div>
                <button type="button" data-select-paket="${p.id}" class="mt-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/30">Pilih</button>
              </div>
            </div>
          `).join("")}
        </div>
      </div>
      <div class="wireframe-box anim-card space-y-1.5">
        <div class="text-xs font-bold text-slate-200">Metode Pembayaran Otomatis</div>
        <p class="text-[11px] text-slate-400">Mendukung QRIS All Payment, Transfer Bank (BNI / BCA / BRI / Mandiri), dan E-Wallet. Aktivasi otomatis setelah konfirmasi.</p>
        <div id="gfxc-paket-feedback" class="text-[11px] text-emerald-400 hidden"></div>
      </div>
    `;

    sec.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-select-paket]");
      if (!btn) return;
      const pkg = PACKAGES.find((x) => x.id === btn.getAttribute("data-select-paket"));
      const fb = sec.querySelector("#gfxc-paket-feedback");
      if (pkg && fb) {
        fb.textContent = `Paket ${pkg.name} (${pkg.price}) dipilih. Hubungi tab CS untuk aktivasi cepat.`;
        fb.classList.remove("hidden");
      }
    });
  }

  const boot = () => {
    ensurePaketSection();
    if (window.GenZHub) {
      window.GenZHub.register("paket", { ensureView: ensurePaketSection });
      window.GenZHub.on("user:updated", (u) => {
        const badge = document.getElementById("gfxc-active-tier-badge");
        if (badge && u?.role) badge.textContent = String(u.role).toUpperCase();
      });
    }
  };

  window.GenZPaketModule = { ready: true, module: "Paket.js", packages: PACKAGES };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
