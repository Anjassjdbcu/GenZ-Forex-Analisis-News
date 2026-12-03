const TABS = ['beranda', 'chart', 'news', 'paket', 'cs', 'menu'];
const THEME_KEY = 'genz_forex_theme';
let lenisInstance = null;
let currentIndex = 0;
let audioCtx = null;
const lensState = { centerX: 48, scaleX: 1, scaleY: 1 };

// Mesin Suara Air Tertanam Otomatis (Web Audio Acoustic Water)
function getAudioCtx() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playWaterDroplet(pitchOffset = 0) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1750, now);
  filter.connect(ctx.destination);

  const osc1 = ctx.createOscillator();
  const gain1 = ctx.createGain();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(290 + pitchOffset, now);
  osc1.frequency.exponentialRampToValueAtTime(880 + pitchOffset * 1.25, now + 0.12);
  gain1.gain.setValueAtTime(0.001, now);
  gain1.gain.linearRampToValueAtTime(0.24, now + 0.014);
  gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
  osc1.connect(gain1);
  gain1.connect(filter);
  osc1.start(now);
  osc1.stop(now + 0.14);

  const osc2 = ctx.createOscillator();
  const gain2 = ctx.createGain();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(540 + pitchOffset, now + 0.028);
  osc2.frequency.exponentialRampToValueAtTime(1240 + pitchOffset * 1.35, now + 0.12);
  gain2.gain.setValueAtTime(0.001, now + 0.028);
  gain2.gain.linearRampToValueAtTime(0.09, now + 0.04);
  gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
  osc2.connect(gain2);
  gain2.connect(filter);
  osc2.start(now + 0.028);
  osc2.stop(now + 0.14);
}

function playWaterRipple(stepIdx = 0) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  const baseFreq = 440 + stepIdx * 52;
  osc.frequency.setValueAtTime(baseFreq, now);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.8, now + 0.06);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.13, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.072);
}

function initLenis() {
  if (typeof window.Lenis === 'function') {
    lenisInstance = new window.Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true
    });
    const raf = (time) => { lenisInstance.raf(time); requestAnimationFrame(raf); };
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
      { opacity: 1, y: 0, scale: 1, duration: 0.45, stagger: 0.055, ease: 'power3.out', clearProps: 'transform' }
    );
  }
}

window.setTheme = function(themeName, silent = false) {
  const valid = ['dark', 'light', 'aurora'];
  const chosen = valid.includes(themeName) ? themeName : 'aurora';
  document.documentElement.setAttribute('data-theme', chosen);
  try { localStorage.setItem(THEME_KEY, chosen); } catch (e) {}

  document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
    const match = btn.getAttribute('data-theme-btn') === chosen;
    btn.classList.toggle('is-selected', match);
    if (match && window.Motion && typeof window.Motion.animate === 'function') {
      window.Motion.animate(btn, { scale: [0.92, 1.06, 1] }, { duration: 0.32 });
    }
  });
  if (!silent) playWaterDroplet(chosen === 'aurora' ? 150 : chosen === 'light' ? 85 : 30);
};

function renderOpticalLens() {
  const dock = document.getElementById('liquidDock');
  const bubble = document.getElementById('liquidBubble');
  const lensLayer = document.getElementById('dockLensLayer');
  const lensInner = document.getElementById('dockLensInner');
  if (!dock || !bubble || !lensLayer || !lensInner) return;

  const innerW = dock.clientWidth - 12;
  const slotW = innerW / TABS.length;
  const bubbleW = Math.max(66, slotW + 14);
  const rx = (bubbleW / 2) * lensState.scaleX;
  const ry = ((dock.clientHeight - 6) / 2) * lensState.scaleY;
  const cy = dock.clientHeight / 2;

  const clipVal = `ellipse(${rx.toFixed(1)}px ${ry.toFixed(1)}px at ${lensState.centerX.toFixed(1)}px ${cy.toFixed(1)}px)`;
  lensLayer.style.clipPath = clipVal;
  lensLayer.style.webkitClipPath = clipVal;
  lensInner.style.transformOrigin = `${lensState.centerX.toFixed(1)}px ${cy.toFixed(1)}px`;
  lensInner.style.transform = `scale(${(1.32 * lensState.scaleY).toFixed(3)})`;

  bubble.style.width = `${bubbleW.toFixed(1)}px`;
  bubble.style.transform = `translate3d(${(lensState.centerX - bubbleW / 2).toFixed(1)}px, 0, 0) scale(${lensState.scaleX.toFixed(3)}, ${lensState.scaleY.toFixed(3)})`;
}

function getSlotCenterX(index) {
  const dock = document.getElementById('liquidDock');
  if (!dock) return 48;
  const slotW = (dock.clientWidth - 12) / TABS.length;
  return 6 + (index + 0.5) * slotW;
}

function animateLensToIndex(index, elastic = true) {
  const targetX = getSlotCenterX(index);
  if (typeof window.gsap !== 'undefined') {
    window.gsap.killTweensOf(lensState);
    if (elastic) {
      window.gsap.to(lensState, { centerX: targetX, duration: 0.56, ease: 'elastic.out(1, 0.58)', onUpdate: renderOpticalLens });
      window.gsap.fromTo(lensState, { scaleX: 1.24, scaleY: 1.14 }, { scaleX: 1, scaleY: 1, duration: 0.52, ease: 'elastic.out(1, 0.52)', onUpdate: renderOpticalLens });
    } else {
      lensState.centerX = targetX; lensState.scaleX = 1; lensState.scaleY = 1; renderOpticalLens();
    }
  } else {
    lensState.centerX = targetX; lensState.scaleX = 1; lensState.scaleY = 1; renderOpticalLens();
  }
}

window.switchTab = function(selectedTab, animateCards = true, playSound = true) {
  const idx = TABS.indexOf(selectedTab);
  if (idx === -1) return;
  currentIndex = idx;

  let activeSection = null;
  TABS.forEach((tab) => {
    const view = document.getElementById(`view-${tab}`);
    if (view) {
      const isTarget = tab === selectedTab;
      view.classList.toggle('hidden', !isTarget);
      if (isTarget) activeSection = view;
    }
  });

  animateLensToIndex(idx, animateCards);
  if (playSound) playWaterDroplet(idx * 45);

  if (animateCards) {
    if (lenisInstance) lenisInstance.scrollTo(0, { immediate: true });
    else window.scrollTo(0, 0);
    animateSectionCards(activeSection);
  }
};

function initLiquidDock() {
  const dock = document.getElementById('liquidDock');
  if (!dock) return;

  let dragging = false;
  let activeIdx = currentIndex;
  let lastX = 0;

  const updateFromPointer = (clientX, velocity = 0, isInitialTouch = false) => {
    const rect = dock.getBoundingClientRect();
    const slotW = (rect.width - 12) / TABS.length;
    const clampedCenter = Math.max(6 + slotW * 0.5, Math.min(rect.width - 6 - slotW * 0.5, clientX - rect.left));
    const hoverIdx = Math.max(0, Math.min(TABS.length - 1, Math.floor((clampedCenter - 6) / slotW)));

    if (isInitialTouch || hoverIdx !== activeIdx) {
      playWaterRipple(hoverIdx);
      activeIdx = hoverIdx;
    }

    const stretch = Math.min(0.32, Math.abs(velocity) * 0.012);
    if (typeof window.gsap !== 'undefined') window.gsap.killTweensOf(lensState);
    lensState.centerX = clampedCenter;
    lensState.scaleX = 1.16 + stretch;
    lensState.scaleY = 1.14 - stretch * 0.25;
    renderOpticalLens();
  };

  dock.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    dock.setPointerCapture(e.pointerId);
    updateFromPointer(e.clientX, 0, true);
  });

  dock.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const vel = e.clientX - lastX;
    lastX = e.clientX;
    updateFromPointer(e.clientX, vel, false);
  });

  const finishDrag = () => {
    if (!dragging) return;
    dragging = false;
    window.switchTab(TABS[activeIdx], true, true);
  };

  dock.addEventListener('pointerup', finishDrag);
  dock.addEventListener('pointercancel', finishDrag);
  window.addEventListener('resize', () => animateLensToIndex(currentIndex, false));
}

window.addEventListener('DOMContentLoaded', () => {
  initLenis();
  window.setTheme(localStorage.getItem(THEME_KEY) || 'aurora', true);
  initLiquidDock();
  window.switchTab('beranda', true, false);
});

window.setTheme = function(themeName, silent = false) {
  const valid = ['dark', 'light', 'aurora'];
  const chosen = valid.includes(themeName) ? themeName : 'aurora';
  document.documentElement.setAttribute('data-theme', chosen);
  try { localStorage.setItem(THEME_KEY, chosen); } catch (e) {}

  document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
    const match = btn.getAttribute('data-theme-btn') === chosen;
    btn.classList.toggle('is-selected', match);
    if (match && window.Motion && typeof window.Motion.animate === 'function') {
      window.Motion.animate(btn, { scale: [0.92, 1.06, 1] }, { duration: 0.32 });
    }
  });
  if (!silent) playWaterDroplet(chosen === 'aurora' ? 150 : chosen === 'light' ? 85 : 30);
};

function renderOpticalLens() {
  const dock = document.getElementById('liquidDock');
  const bubble = document.getElementById('liquidBubble');
  const lensLayer = document.getElementById('dockLensLayer');
  const lensInner = document.getElementById('dockLensInner');
  if (!dock || !bubble || !lensLayer || !lensInner) return;

  const slotW = (dock.clientWidth - 12) / TABS.length;
  const bubbleW = Math.max(66, slotW + 14);
  const rx = (bubbleW / 2) * lensState.scaleX;
  const ry = ((dock.clientHeight - 6) / 2) * lensState.scaleY;
  const cy = dock.clientHeight / 2;

  const clipVal = `ellipse(${rx.toFixed(1)}px ${ry.toFixed(1)}px at ${lensState.centerX.toFixed(1)}px ${cy.toFixed(1)}px)`;
  lensLayer.style.clipPath = clipVal;
  lensLayer.style.webkitClipPath = clipVal;
  lensInner.style.transformOrigin = `${lensState.centerX.toFixed(1)}px ${cy.toFixed(1)}px`;
  lensInner.style.transform = `scale(${(1.32 * lensState.scaleY).toFixed(3)})`;

  bubble.style.width = `${bubbleW.toFixed(1)}px`;
  bubble.style.transform = `translate3d(${(lensState.centerX - bubbleW / 2).toFixed(1)}px, 0, 0) scale(${lensState.scaleX.toFixed(3)}, ${lensState.scaleY.toFixed(3)})`;
}

function getSlotCenterX(index) {
  const dock = document.getElementById('liquidDock');
  if (!dock) return 48;
  const slotW = (dock.clientWidth - 12) / TABS.length;
  return 6 + (index + 0.5) * slotW;
}

function animateLensToIndex(index, elastic = true) {
  const targetX = getSlotCenterX(index);
  if (typeof window.gsap !== 'undefined') {
    window.gsap.killTweensOf(lensState);
    if (elastic) {
      window.gsap.to(lensState, { centerX: targetX, duration: 0.56, ease: 'elastic.out(1, 0.58)', onUpdate: renderOpticalLens });
      window.gsap.fromTo(lensState, { scaleX: 1.24, scaleY: 1.14 }, { scaleX: 1, scaleY: 1, duration: 0.52, ease: 'elastic.out(1, 0.52)', onUpdate: renderOpticalLens });
    } else {
      lensState.centerX = targetX; lensState.scaleX = 1; lensState.scaleY = 1; renderOpticalLens();
    }
  } else {
    lensState.centerX = targetX; lensState.scaleX = 1; lensState.scaleY = 1; renderOpticalLens();
  }
}

window.switchTab = function(selectedTab, animateCards = true, playSound = true) {
  const idx = TABS.indexOf(selectedTab);
  if (idx === -1) return;
  currentIndex = idx;

  let activeSection = null;
  TABS.forEach((tab) => {
    const view = document.getElementById(`view-${tab}`);
    if (view) {
      const isTarget = tab === selectedTab;
      view.classList.toggle('hidden', !isTarget);
      if (isTarget) activeSection = view;
    }
  });

  animateLensToIndex(idx, animateCards);
  if (playSound) playWaterDroplet(idx * 45);

  if (animateCards) {
    if (lenisInstance) lenisInstance.scrollTo(0, { immediate: true });
    else window.scrollTo(0, 0);
    animateSectionCards(activeSection);
  }
};

function initLiquidDock() {
  const dock = document.getElementById('liquidDock');
  if (!dock) return;
  let dragging = false;
  let activeIdx = currentIndex;
  let lastX = 0;

  const updateFromPointer = (clientX, velocity = 0, isInitialTouch = false) => {
    const rect = dock.getBoundingClientRect();
    const slotW = (rect.width - 12) / TABS.length;
    const clampedCenter = Math.max(6 + slotW * 0.5, Math.min(rect.width - 6 - slotW * 0.5, clientX - rect.left));
    const hoverIdx = Math.max(0, Math.min(TABS.length - 1, Math.floor((clampedCenter - 6) / slotW)));

    if (isInitialTouch || hoverIdx !== activeIdx) {
      playWaterRipple(hoverIdx);
      activeIdx = hoverIdx;
    }

    const stretch = Math.min(0.32, Math.abs(velocity) * 0.012);
    if (typeof window.gsap !== 'undefined') window.gsap.killTweensOf(lensState);
    lensState.centerX = clampedCenter;
    lensState.scaleX = 1.16 + stretch;
    lensState.scaleY = 1.14 - stretch * 0.25;
    renderOpticalLens();
  };

  dock.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    dock.setPointerCapture(e.pointerId);
    updateFromPointer(e.clientX, 0, true);
  });

  dock.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const vel = e.clientX - lastX;
    lastX = e.clientX;
    updateFromPointer(e.clientX, vel, false);
  });

  const finishDrag = () => {
    if (!dragging) return;
    dragging = false;
    window.switchTab(TABS[activeIdx], true, true);
  };

  dock.addEventListener('pointerup', finishDrag);
  dock.addEventListener('pointercancel', finishDrag);
  window.addEventListener('resize', () => animateLensToIndex(currentIndex, false));
}

window.addEventListener('DOMContentLoaded', () => {
  initLenis();
  window.setTheme(localStorage.getItem(THEME_KEY) || 'aurora', true);
  initLiquidDock();
  window.switchTab('beranda', true, false);
});
