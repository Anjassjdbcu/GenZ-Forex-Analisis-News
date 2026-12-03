// ==========================================
// GENZ FOREX - 3 TEMA, LIQUID GLASS DOCK, GSAP, MOTION & LENIS
// ==========================================

const TABS = ['beranda', 'chart', 'news', 'paket', 'cs', 'menu'];
const THEME_KEY = 'genz_forex_theme';
let lenisInstance = null;
let currentIndex = 0;

function initLenis() {
  if (typeof window.Lenis === 'function') {
    lenisInstance = new window.Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.5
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

function setTheme(themeName) {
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
  });
}

// Gerakkan Gelembung Cairan Kaca dengan Fisika Elastis (GSAP + Motion)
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
        { scaleX: 1.24, scaleY: 1.15 },
        { x: targetX, scaleX: 1, scaleY: 1, duration: 0.58, ease: 'elastic.out(1, 0.62)' }
      );
    } else {
      window.gsap.to(bubble, { x: targetX, scaleX: 1, scaleY: 1, duration: 0.35, ease: 'power3.out' });
    }
  } else {
    bubble.style.transform = `translateX(${targetX}px)`;
  }
}

function switchTab(selectedTab, animateCards = true) {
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
    if (btn) {
      btn.classList.toggle('is-active', i === idx);
    }
  });

  moveLiquidBubble(idx, true);

  if (animateCards) {
    if (lenisInstance) lenisInstance.scrollTo(0, { immediate: true });
    else window.scrollTo(0, 0);
    animateSectionCards(activeSection);
  }
}

// Fitur Sentuh & Geser Jari Langsung di Atas Navigasi Cairan Kaca
function initLiquidGesture() {
  const dock = document.getElementById('liquidDock');
  const bubble = document.getElementById('liquidBubble');
  if (!dock || !bubble) return;

  let dragging = false;

  const updateFromPointer = (clientX) => {
    const rect = dock.getBoundingClientRect();
    const innerW = rect.width - 10;
    const slotW = innerW / TABS.length;
    const relX = Math.max(0, Math.min(innerW - slotW, clientX - rect.left - 5 - slotW / 2));
    const hoverIdx = Math.max(0, Math.min(TABS.length - 1, Math.round(relX / slotW)));

    if (typeof window.gsap !== 'undefined') {
      window.gsap.set(bubble, { x: relX, scaleX: 1.25, scaleY: 1.18 });
    } else {
      bubble.style.transform = `translateX(${relX}px) scale(1.2)`;
    }

    TABS.forEach((tab, i) => {
      const btn = document.getElementById(`nav-${tab}`);
      if (btn) btn.classList.toggle('is-active', i === hoverIdx);
    });

    return hoverIdx;
  };

  dock.addEventListener('pointerdown', (e) => {
    dragging = true;
    bubble.classList.add('is-dragging');
    updateFromPointer(e.clientX);
  });

  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    updateFromPointer(e.clientX);
  });

  window.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    bubble.classList.remove('is-dragging');
    const finalIdx = updateFromPointer(e.clientX);
    switchTab(TABS[finalIdx], true);
  });

  window.addEventListener('resize', () => moveLiquidBubble(currentIndex, false));
}

window.addEventListener('DOMContentLoaded', () => {
  initLenis();
  setTheme(localStorage.getItem(THEME_KEY) || 'aurora');
  initLiquidGesture();
  switchTab('beranda', true);
});
