/* === MODUL MANDIRI CS.JS (TERISOLASI VIA GENZHUB) === */
(() => {
  "use strict";
  const STORAGE_KEY = "gfxc_cs_tickets_v1";

  function ensureCsSection(host) {
    let sec = document.getElementById("view-cs");
    if (!sec) {
      const main = host || document.querySelector("main") || document.getElementById("view-beranda")?.parentElement || document.body;
      const raw = "<section id=\"view-cs\" class=\"hidden space-y-3\">\n      <div class=\"wireframe-box anim-card\">\n        <h2 class=\"text-sm font-bold\">Customer Service</h2>\n        <p class=\"text-xs theme-muted mt-1\">Slot pusat bantuan &amp; tiket laporan.</p>\n      </div>\n      <div class=\"wireframe-box anim-card\">\n        <div class=\"wireframe-slot h-36 flex items-center justify-center\">[ Slot Formulir &amp; Riwayat Tiket CS ]</div>\n      </div>\n    </section>";
      if (raw) main.insertAdjacentHTML("beforeend", raw);
      else main.insertAdjacentHTML("beforeend", '<section id="view-cs" class="hidden space-y-3"></section>');
      sec = document.getElementById("view-cs");
    }
    renderCsWorkspace(sec);
    return sec;
  }

  function loadTickets() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    } catch (_) {
      return [];
    }
  }

  function saveTickets(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 20)));
    } catch (_) {}
  }

  function renderCsWorkspace(sec) {
    if (!sec || sec.dataset.csRendered === "1") return;
    sec.dataset.csRendered = "1";
    sec.innerHTML = `
      <div class="wireframe-box anim-card space-y-2.5">
        <div class="text-xs font-bold uppercase tracking-wider text-sky-400">Customer Service & Bantuan Trader</div>
        <form id="gfxc-cs-form" class="space-y-2">
          <select id="gfxc-cs-topic" class="w-full px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-700 text-xs text-slate-100">
            <option value="Aktivasi Paket">Aktivasi Paket & Pembayaran</option>
            <option value="Kendala Akun">Kendala Akun & Login</option>
            <option value="Laporan Bug">Laporan Bug / Feed Harga</option>
          </select>
          <textarea id="gfxc-cs-msg" rows="3" placeholder="Tulis pertanyaan atau kendala Anda..." class="w-full px-3 py-2 rounded-xl bg-slate-900/80 border border-slate-700 text-xs text-slate-100"></textarea>
          <button type="submit" class="w-full py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-bold text-emerald-200">Kirim Tiket Bantuan</button>
        </form>
      </div>
      <div class="wireframe-box anim-card space-y-2">
        <div class="text-xs font-bold text-slate-200">Riwayat Tiket Anda</div>
        <div id="gfxc-cs-history" class="space-y-2 text-[11px] text-slate-400">Belum ada tiket bantuan.</div>
      </div>
    `;

    const paintHistory = () => {
      const box = sec.querySelector("#gfxc-cs-history");
      if (!box) return;
      const tickets = loadTickets();
      if (!tickets.length) {
        box.innerHTML = '<div class="text-[11px] text-slate-400">Belum ada tiket bantuan.</div>';
        return;
      }
      box.innerHTML = tickets
        .map((t) => `<div class="p-2.5 rounded-xl bg-slate-900/70 border border-slate-700/50 space-y-1">
          <div class="flex justify-between text-[10px]">
            <span class="font-bold text-sky-300">${String(t.topic).replace(/</g, "&lt;")}</span>
            <span class="text-emerald-400">${t.status} • ${t.time}</span>
          </div>
          <div class="text-[11px] text-slate-200">${String(t.message).replace(/</g, "&lt;")}</div>
        </div>`)
        .join("");
    };

    sec.querySelector("#gfxc-cs-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const topic = sec.querySelector("#gfxc-cs-topic")?.value || "Umum";
      const msgEl = sec.querySelector("#gfxc-cs-msg");
      const message = (msgEl?.value || "").trim();
      if (!message) return;
      const list = loadTickets();
      list.unshift({
        topic,
        message,
        status: "TERKIRIM",
        time: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB"
      });
      saveTickets(list);
      if (msgEl) msgEl.value = "";
      paintHistory();
    });

    paintHistory();
  }

  const boot = () => {
    ensureCsSection();
    if (window.GenZHub) {
      window.GenZHub.register("cs", { ensureView: ensureCsSection });
    }
  };

  window.GenZCsModule = { ready: true, module: "Cs.js" };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
