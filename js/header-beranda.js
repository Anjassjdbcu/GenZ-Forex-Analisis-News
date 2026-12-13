/* === TOP-HEADER-BERANDA-ONLY START === */
(function () {
  function findTopHeader() {
    const direct = document.querySelector('header, .top-header, .app-header, .navbar-top, [data-top-header="true"]');
    if (direct) return direct;
    const minW = window.innerWidth * 0.75;
    const nodes = document.querySelectorAll('div, nav, section');
    for (const el of nodes) {
      if (el.id === 'liquidDock' || el.closest('#liquidDock')) continue;
      const txt = (el.textContent || '').trim();
      const rect = el.getBoundingClientRect();
      if (
        txt.includes('GenZ Forex') &&
        rect.top >= 0 &&
        rect.top < 80 &&
        rect.height >= 36 &&
        rect.height <= 96 &&
        rect.width >= minW
      ) {
        el.setAttribute('data-top-header', 'true');
        return el;
      }
    }
    return null;
  }

  function isBerandaActive() {
    const dock = document.getElementById('liquidDock');
    if (dock) {
      const activeBtn = dock.querySelector('.active, [aria-current="page"], [aria-selected="true"]');
      if (activeBtn) {
        const key = (
          (activeBtn.dataset && (activeBtn.dataset.view || activeBtn.dataset.tab || activeBtn.dataset.page)) ||
          activeBtn.id ||
          activeBtn.textContent ||
          ''
        ).toLowerCase();
        return key.includes('beranda') || key.includes('home');
      }
    }
    const views = document.querySelectorAll('section[id^="view-"], [data-view-section]');
    for (const v of views) {
      const style = window.getComputedStyle(v);
      const visible = style.display !== 'none' && style.visibility !== 'hidden' && !v.classList.contains('hidden');
      if (visible) {
        const id = (v.id || v.getAttribute('data-view-section') || '').toLowerCase();
        return id.includes('beranda') || id.includes('home');
      }
    }
    return true;
  }

  function syncTopHeaderVisibility() {
    const header = findTopHeader();
    const show = isBerandaActive();
    document.body.classList.toggle('gz-hide-top-header', !show);
    if (header) {
      header.style.display = show ? '' : 'none';
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncTopHeaderVisibility);
  } else {
    syncTopHeaderVisibility();
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest('#liquidDock, [data-view], [data-tab]')) {
      requestAnimationFrame(syncTopHeaderVisibility);
      setTimeout(syncTopHeaderVisibility, 50);
    }
  }, true);

  const observer = new MutationObserver(function () {
    syncTopHeaderVisibility();
  });
  observer.observe(document.documentElement, {
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style', 'hidden', 'aria-selected']
  });
})();
/* === TOP-HEADER-BERANDA-ONLY END === */
