(function () {
  let timer = null;

  function injectBaseStyle() {
    if (document.getElementById('ionicons-habit-style')) return;
    const style = document.createElement('style');
    style.id = 'ionicons-habit-style';
    style.textContent = `
      ion-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        vertical-align: middle;
        line-height: 1;
        flex-shrink: 0;
        color: currentColor;
        pointer-events: none;
      }
    `;
    document.head.appendChild(style);
  }

  function renderIonicons() {
    const nodes = document.querySelectorAll('[data-ion]');
    nodes.forEach((el) => {
      const name = (el.getAttribute('data-ion') || '').trim();
      if (!name) return;
      const ion = document.createElement('ion-icon');
      ion.setAttribute('name', name);
      ion.setAttribute('aria-hidden', 'true');
      if (el.className) ion.className = el.className;
      el.replaceWith(ion);
    });
  }

  function scheduleRender() {
    clearTimeout(timer);
    timer = setTimeout(renderIonicons, 16);
  }

  window.GenzIon = {
    refresh: renderIonicons,
    html(name, cls = '') {
      return `<ion-icon name="${name}" class="${cls}" aria-hidden="true"></ion-icon>`;
    }
  };

  window.addEventListener('DOMContentLoaded', () => {
    injectBaseStyle();
    renderIonicons();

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
