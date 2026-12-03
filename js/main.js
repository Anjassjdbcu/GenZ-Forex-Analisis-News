const TABS = ['beranda', 'chart', 'news', 'paket', 'cs', 'menu'];
const THEME_KEY = 'genz_forex_theme';
let lenisInstance = null;
let currentIndex = 0;

function initLenis() {
  if (typeof window.Lenis === 'function') {
    lenisInstance = new window.Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true
    });
    const raf = (time) => {
      lenisInstance.raf(time);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
  }
}

function animateSectionCards(sectionEl) {
  if (!sectionEl) return;
  const cards = sectionEl.querySelectorAll('.anim-card');
  if (typeof window.gsap !== 'undefined' && cards.length > 0) {
    window.gsap.killTweensOf(cards);
    window.gsap.fromTo(
      cards,
      { opacity: 0, y: 18, scale: 0.97 },
      { opacity: 1, y: 0, scale: 1, duration: 0.45, stagger: 0.06, ease: 'power3.out', clearProps: 'transform' }
    );
  }
}

window.setTheme = function(themeName) {
  const valid = ['dark', 'light', 'aurora'];
  const chosen = valid.includes(themeName) ? themeName : 'aurora';
  document.documentElement.setAttribute('data-theme', chosen);
  try { localStorage.setItem(THEME_KEY, chosen); } catch (e) {}

  document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
    const match = btn.getAttribute('data-theme-btn') === chosen;
    btn.classList.toggle('ring-2', match);
    btn.classList.toggle('ring-sky-400', match);
    btn.classList.toggle('font-extrabold', match);
    btn.classList.toggle('opacity-70', !match);
    if (match && window.Motion && typeof window.Motion.animate === 'function') {
      window.Motion.animate(btn, { scale: [0.9, 1.08, 1] }, { duration: 0.35 });
    }
  });
};

function moveLiquidBubble(index, stretch = true) {
  const dock = document.getElementById('liquidDock');
  const bubble = document.getElementById('liquidBubble');
  if (!dock || !bubble) return;

  const innerW = dock.clientWidth - 10;
  const slotW = innerW / TABS.length;
  const targetX = index * slotW;

  if (typeof window.gsap !== 'undefined') {
    window.gsap.killTweensOf(bubble);
    if (stretch) {
      window.gsap.fromTo(
        bubble,
        { scaleX: 1.26, scaleY: 1.16 },
        { x: targetX, scaleX: 1, scaleY: 1, duration: 0.58, ease: 'elastic.out(1, 0.6)' }
      );
    } else {
      window.gsap.to(bubble, { x: targetX, scaleX: 1, scaleY: 1, duration: 0.3, ease: 'power3.out' });
    }
  } else {
    bubble.style.transform = `translateX(${targetX}px)`;
  }
}

window.switchTab = function(selectedTab, animateCards = true) {
  const idx = TABS.indexOf(selectedTab);
  if (idx === -1) return;
  currentIndex = idx;

  let activeSection = null;
  TABS.forEach((tab, i) => {
    const view = document.getElementById(`view-${tab}`);
    const btn = document.getElementById(`nav-${tab}`);
    if (view) {
      const isTarget = tab === selectedTab;
      view.classList.toggle('hidden', !isTarget);
      if (isTarget) activeSection = view;
    }
    if (btn) btn.classList.toggle('is-active', i === idx);
  });

  moveLiquidBubble(idx, true);

  if (animateCards) {
    if (lenisInstance) lenisInstance.scrollTo(0, { immediate: true });
    else window.scrollTo(0, 0);
    animateSectionCards(activeSection);
  }
};

function initLiquidDock() {
  const dock = document.getElementById('liquidDock');
  const bubble = document.getElementById('liquidBubble');
  if (!dock || !bubble) return;

  dock.style.touchAction = 'none';
  let dragging = false;
  let activeIdx = currentIndex;

  const calcIndexFromX = (clientX) => {
    const rect = dock.getBoundingClientRect();
    const innerW = rect.width - 10;
    const slotW = innerW / TABS.length;
    const relX = Math.max(0, Math.min(innerW - slotW, clientX - rect.left - 5 - slotW / 2));
    const hoverIdx = Math.max(0, Math.min(TABS.length - 1, Math.round(relX / slotW)));

    if (typeof window.gsap !== 'undefined') {
      window.gsap.set(bubble, { x: relX, scaleX: 1.24, scaleY: 1.18 });
    } else {
      bubble.style.transform = `translateX(${relX}px) scale(1.18)`;
    }

    TABS.forEach((tab, i) => {
      const btn = document.getElementById(`nav-${tab}`);
      if (btn) btn.classList.toggle('is-active', i === hoverIdx);
    });
    return hoverIdx;
  };

  dock.addEventListener('pointerdown', (e) => {
    dragging = true;
    dock.setPointerCapture(e.pointerId);
    activeIdx = calcIndexFromX(e.clientX);
  });

  dock.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    activeIdx = calcIndexFromX(e.clientX);
  });

  const finishDrag = () => {
    if (!dragging) return;
    dragging = false;
    window.switchTab(TABS[activeIdx], true);
  };

  dock.addEventListener('pointerup', finishDrag);
  dock.addEventListener('pointercancel', finishDrag);
  window.addEventListener('resize', () => moveLiquidBubble(currentIndex, false));
}

window.addEventListener('DOMContentLoaded', () => {
  initLenis();
  window.setTheme(localStorage.getItem(THEME_KEY) || 'aurora');
  initLiquidDock();
  window.switchTab('beranda', true);
});
