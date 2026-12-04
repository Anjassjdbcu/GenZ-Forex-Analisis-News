(function () {
  let timer = null;

  function injectBaseStyle() {
    if (document.getElementById('lucide-habit-style')) return;
    const style = document.createElement('style');
    style.id = 'lucide-habit-style';
    style.textContent = `
      .lucide {
        display: inline-block;
        vertical-align: middle;
        flex-shrink: 0;
        color: currentColor;
      }
    `;
    document.head.appendChild(style);
  }

  function renderLucide() {
    if (!window.lucide || typeof window.lucide.createIcons !== 'function') return;
    window.lucide.createIcons({
      attrs: {
        'stroke-width': 2
      }
    });
  }

  function scheduleRender() {
    clearTimeout(timer);
    timer = setTimeout(renderLucide, 16);
  }

  window.GenzLucide = {
    refresh: renderLucide
  };

  window.addEventListener('DOMContentLoaded', () => {
    injectBaseStyle();
    renderLucide();

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.addedNodes && m.addedNodes.length) {
          scheduleRender();
          break;
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
})();
