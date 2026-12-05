(() => {
  "use strict";

  const loadedViews = new Set();

  async function loadModuleView(targetSelector, viewPath, onLoaded) {
    const container = document.querySelector(targetSelector);
    if (!container) return;

    if (loadedViews.has(viewPath)) {
      if (typeof onLoaded === "function") onLoaded(container);
      return;
    }

    try {
      const res = await fetch(`${viewPath}?v=${Date.now()}`);
      if (!res.ok) throw new Error(`Gagal memuat ${viewPath}`);
      container.innerHTML = await res.text();
      loadedViews.add(viewPath);
      if (typeof onLoaded === "function") onLoaded(container);
    } catch (err) {
      console.error("[ViewLoader]", err);
    }
  }

  window.GFXViewLoader = { load: loadModuleView };
})();
