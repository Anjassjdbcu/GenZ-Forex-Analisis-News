(function () {
  let timer = null;

  function injectBaseStyle() {
    if (document.getElementById('material-habit-style')) return;
    const style = document.createElement('style');
    style.id = 'material-habit-style';
    style.textContent = `
      .material-icons-round {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        vertical-align: middle;
        line-height: 1;
        font-size: 1.15em;
        flex-shrink: 0;
        user-select: none;
        color: currentColor;
      }
    `;
    document.head.appendChild(style);
  }

  function renderMaterial() {
    const nodes = document.querySelectorAll('[data-material]');
    nodes.forEach((el) => {
      const name = (el.getAttribute('data-material') || '').trim();
      if (!name) return;
      el.classList.add('material-icons-round');
      el.setAttribute('aria-hidden', 'true');
      el.textContent = name;
      el.removeAttribute('data-material');
    });
  }

  function scheduleRender() {
    clearTimeout(timer);
    timer = setTimeout(renderMaterial, 16);
  }

  window.GenzMaterial = {
    refresh: renderMaterial,
    html(name, cls = '') {
      return `<span class="material-icons-round ${cls}" aria-hidden="true">${name}</span>`;
    }
  };

  window.addEventListener('DOMContentLoaded', () => {
    injectBaseStyle();
    renderMaterial();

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
