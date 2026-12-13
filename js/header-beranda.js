/* === TOP-HEADER-BERANDA-ONLY START === */
(function () {
  function findAppTopBar() {
    const marked = document.querySelector('[data-gz-app-topbar="true"]');
    if (marked) return marked;

    const candidates = document.querySelectorAll('body > header, body > nav, body > div, .app-shell > header, .app-shell > nav, .app-shell > div, header, nav, div');
    for (const el of candidates) {
      if (el.id === 'liquidDock' || el.closest('#liquidDock')) continue;
      if (el.closest('section[id^="view-"], main, article')) continue;
      const txt = (el.textContent || '').trim();
      if (!txt.includes('GenZ Forex')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.height >= 36 && rect.height <= 96 && rect.width >= window.innerWidth * 0.7) {
        el.setAttribute('data-gz-app-topbar', 'true');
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
    const topBar = findAppTopBar();
    const show = isBerandaActive();
    document.body.classList.toggle('gz-hide-top-header', !show);
    if (topBar) {
      topBar.style.display = show ? '' : 'none';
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
      setTimeout(syncTopHeaderVisibility, 40);
    }
  }, true);

  const observer = new MutationObserver(syncTopHeaderVisibility);
  observer.observe(document.documentElement, {
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style', 'hidden', 'aria-selected']
  });
})();
/* === TOP-HEADER-BERANDA-ONLY END === */
