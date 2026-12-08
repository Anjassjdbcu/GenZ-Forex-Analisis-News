/* === MODUL MANDIRI NEWS.JS (TERISOLASI VIA GENZHUB) === */
(() => {
  "use strict";

  function ensureNewsSection(host) {
    let sec = document.getElementById("view-news");
    if (!sec) {
      const main = host || document.querySelector("main") || document.getElementById("view-beranda")?.parentElement || document.body;
      main.insertAdjacentHTML("beforeend", "<section id=\"view-news\" class=\"hidden space-y-3\">\n      <div class=\"wireframe-box anim-card\">\n        <h2 class=\"text-sm font-bold\">Kalender Ekonomi &amp; News</h2>\n        <p class=\"text-xs theme-muted mt-1\">Slot jadwal berita makro &amp; hitung mundur.</p>\n      </div>\n      <div class=\"wireframe-box anim-card space-y-2.5\">\n        <div class=\"wireframe-slot h-24 flex items-center justify-center\">[ Slot Berita High Impact #1 ]</div>\n        <div class=\"wireframe-slot h-24 flex items-center justify-center\">[ Slot Berita High Impact #2 ]</div>\n      </div>\n    </section>");
      sec = document.getElementById("view-news");
    }
    renderNewsSnapshot();
    return sec;
  }

  async function renderNewsSnapshot() {
    const sec = document.getElementById("view-news");
    if (!sec) return;
    let listBox = sec.querySelector("#gfxc-news-module-feed");
    if (!listBox) {
      listBox = document.createElement("div");
      listBox.id = "gfxc-news-module-feed";
      listBox.className = "space-y-2 mt-2";
      const targetBox = sec.querySelector(".wireframe-box:last-child") || sec;
      targetBox.appendChild(listBox);
    }

    try {
      const res = await fetch("./data/latest_news.json?t=" + Math.floor(Date.now() / 60000));
      if (!res.ok) return;
      const data = await res.json();
      const items = data?.articles || data?.news || data?.items || [];
      if (!Array.isArray(items) || !items.length) return;

      listBox.innerHTML = items
        .slice(0, 8)
        .map((it) => {
          const title = String(it.title || it.headline || "Update Pasar Global").replace(/</g, "&lt;");
          const src = String(it.source || "AI NVIDIA DIGEST").replace(/</g, "&lt;");
          const summary = String(it.summary || it.description || "").replace(/</g, "&lt;");
          return `<div class="p-3 rounded-xl bg-slate-900/70 border border-slate-700/50 space-y-1">
            <div class="text-[10px] font-semibold uppercase tracking-wider text-amber-400">${src}</div>
            <div class="text-xs font-semibold text-slate-100">${title}</div>
            ${summary ? `<p class="text-[11px] text-slate-300 leading-relaxed">${summary}</p>` : ""}
          </div>`;
        })
        .join("");
    } catch (_) {}
  }

  const boot = () => {
    ensureNewsSection();
    if (window.GenZHub) {
      window.GenZHub.register("news", {
        ensureView: ensureNewsSection,
        refresh: renderNewsSnapshot
      });
    }
  };

  window.GenZNewsModule = { ready: true, module: "News.js", refresh: renderNewsSnapshot };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
