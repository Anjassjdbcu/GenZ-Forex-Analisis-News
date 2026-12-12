const TABS = ['beranda', 'chart', 'news', "calendar", 'paket', 'cs', 'profil'];
const THEME_KEY = 'genz_forex_theme';
let lenisInstance = null;
let currentIndex = 0;
let audioCtx = null;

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



const pillState = { centerX: 44, scaleX: 1, scaleY: 1 };

window.setTheme = function(themeName, silent = false) { if (themeName === 'light' || themeName === 'aurora') themeName = 'sunset';
  const valid = ['dark', 'sunset', 'cyberpunk'];
  const chosen = valid.includes(themeName) ? themeName : 'aurora';
  document.documentElement.setAttribute('data-theme', chosen);
  try { localStorage.setItem(THEME_KEY, chosen); } catch (e) {}

  document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
    const match = btn.getAttribute('data-theme-btn') === chosen;
    btn.classList.toggle('is-selected', match);
    if (match && window.Motion && typeof window.Motion.animate === 'function') {
      window.Motion.animate(btn, { scale: [0.93, 1.05, 1] }, { duration: 0.11 });
    }
  });
  if (!silent) playWaterDroplet(chosen === 'aurora' ? 150 : chosen === 'light' ? 85 : 30);
};






    function slotCenterFallback(idx, count, dock) {
      const w = Math.max(((dock && (dock.getBoundingClientRect().width || dock.clientWidth)) || 320) - 8, 54);
      const slotW = w / Math.max(count || 1, 1);
      return idx * slotW + slotW / 2;
    }

/* === IOS LIQUID GLASS FLUID SPRING ENGINE === */
const iosLiquid = {
  currentX: 0,
  targetX: 0,
  velocityX: 0,
  scaleX: 1,
  scaleY: 1,
  skewX: 0,
  pressScale: 1,
  sheenPct: 50,
  rafId: null,
  initialized: false
};

function getLiquidSlotGeometry(idx) {
  const dock = document.getElementById('liquidDock');
  const count = (typeof TABS !== 'undefined' && Array.isArray(TABS)) ? TABS.length : 7;
  const rectW = (dock && (dock.getBoundingClientRect().width || dock.clientWidth)) || 320;
  const innerW = Math.max(220, rectW - 10);
  const slotW = innerW / Math.max(count, 1);
  const clampedIdx = Math.max(0, Math.min(count - 1, idx));
  return {
    dock,
    rectW,
    slotW,
    centerX: 5 + clampedIdx * slotW + slotW / 2
  };
}

function paintIosLiquidPill() {
  const pill = document.getElementById('liquidPill');
  const dock = document.getElementById('liquidDock');
  if (!pill || !dock) return;
  const count = (typeof TABS !== 'undefined' && Array.isArray(TABS)) ? TABS.length : 7;
  const rectW = dock.getBoundingClientRect().width || dock.clientWidth || 320;
  const innerW = Math.max(220, rectW - 10);
  const slotW = innerW / Math.max(count, 1);
  const pillW = Math.max(40, slotW - 2);
  const leftPx = iosLiquid.currentX - pillW / 2;

  pill.style.width = pillW.toFixed(2) + 'px';
  pill.style.left = '0px';
  pill.style.transform =
    'translate3d(' + leftPx.toFixed(2) + 'px, 0, 0) ' +
    'scale(' + (iosLiquid.scaleX * iosLiquid.pressScale).toFixed(4) + ', ' + (iosLiquid.scaleY * iosLiquid.pressScale).toFixed(4) + ') ' +
    'skewX(' + iosLiquid.skewX.toFixed(2) + 'deg)';
  pill.style.setProperty('--pill-sheen-x', iosLiquid.sheenPct.toFixed(1) + '%');

  // Efek lensa pembesar real-time pada ikon di bawah tetesan kaca
  const tabs = dock.querySelectorAll('.liquid-tab');
  tabs.forEach((btn, i) => {
    const tabCenter = 5 + i * slotW + slotW / 2;
    const dist = Math.abs(iosLiquid.currentX - tabCenter);
    const proximity = Math.max(0, 1 - dist / (slotW * 0.92));
    const icon = btn.querySelector('svg, i');
    const label = btn.querySelector('span');
    if (icon) {
      const s = 0.96 + proximity * 0.15;
      const y = -proximity * 1.8;
      icon.style.transform = 'translate3d(0, ' + y.toFixed(2) + 'px, 0) scale(' + s.toFixed(3) + ')';
    }
    if (label) {
      const ls = 0.98 + proximity * 0.04;
      label.style.transform = 'scale(' + ls.toFixed(3) + ')';
    }
  });
}

function stepIosLiquidSpring() {
  const dock = document.getElementById('liquidDock');
  const rectW = (dock && (dock.getBoundingClientRect().width || dock.clientWidth)) || 320;
  const dx = iosLiquid.targetX - iosLiquid.currentX;

  // Konstanta viskositas encer khas iOS Liquid Glass
  const stiffness = iosLiquid.isDragging ? 0.34 : 0.21;
  const damping = iosLiquid.isDragging ? 0.68 : 0.73;

  iosLiquid.velocityX = (iosLiquid.velocityX + dx * stiffness) * damping;
  iosLiquid.currentX += iosLiquid.velocityX;

  const speed = Math.abs(iosLiquid.velocityX);
  const stretch = Math.min(0.36, speed * 0.015);
  const targetScaleX = 1 + stretch;
  const targetScaleY = 1 / Math.sqrt(targetScaleX);
  const targetSkew = Math.max(-7.5, Math.min(7.5, -iosLiquid.velocityX * 0.18));

  iosLiquid.scaleX += (targetScaleX - iosLiquid.scaleX) * 0.38;
  iosLiquid.scaleY += (targetScaleY - iosLiquid.scaleY) * 0.38;
  iosLiquid.skewX += (targetSkew - iosLiquid.skewX) * 0.35;

  const baseSheen = Math.max(12, Math.min(88, (iosLiquid.currentX / Math.max(1, rectW)) * 100));
  const velShift = Math.max(-24, Math.min(24, iosLiquid.velocityX * 1.1));
  iosLiquid.sheenPct = Math.max(8, Math.min(92, baseSheen + velShift));

  paintIosLiquidPill();

  const settled =
    !iosLiquid.isDragging &&
    Math.abs(dx) < 0.12 &&
    speed < 0.08 &&
    Math.abs(iosLiquid.scaleX - 1) < 0.004 &&
    Math.abs(iosLiquid.pressScale - 1) < 0.004;

  if (settled) {
    iosLiquid.currentX = iosLiquid.targetX;
    iosLiquid.velocityX = 0;
    iosLiquid.scaleX = 1;
    iosLiquid.scaleY = 1;
    iosLiquid.skewX = 0;
    iosLiquid.pressScale = 1;
    paintIosLiquidPill();
    iosLiquid.rafId = null;
    return;
  }
  iosLiquid.rafId = requestAnimationFrame(stepIosLiquidSpring);
}

function kickIosLiquidSpring() {
  if (!iosLiquid.rafId) {
    iosLiquid.rafId = requestAnimationFrame(stepIosLiquidSpring);
  }
}

function renderFloatingPill() {
  paintIosLiquidPill();
}

function animatePillToIndex(idx, animate = true) {
  const geo = getLiquidSlotGeometry(idx);
  iosLiquid.targetX = geo.centerX;
  if (!animate || !iosLiquid.initialized) {
    iosLiquid.currentX = geo.centerX;
    iosLiquid.velocityX = 0;
    iosLiquid.scaleX = 1;
    iosLiquid.scaleY = 1;
    iosLiquid.skewX = 0;
    iosLiquid.initialized = true;
    paintIosLiquidPill();
    return;
  }
  kickIosLiquidSpring();
}

function highlightFloatingTab(idx, isDragging = false) {
  const dock = document.getElementById('liquidDock');
  if (!dock) return;
  const tabs = dock.querySelectorAll('.liquid-tab');
  tabs.forEach((btn, i) => {
    btn.classList.toggle('is-active', i === idx);
    btn.classList.toggle('is-hover-glass', isDragging && i === idx);
  });
}

function animateSectionCards(sectionEl) {
  if (!sectionEl) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  sectionEl.style.willChange = 'transform, opacity';
  sectionEl.style.opacity = '0.92';
  sectionEl.style.transform = 'translate3d(0, 6px, 0) scale(0.995)';
  requestAnimationFrame(() => {
    sectionEl.style.transition = 'transform 190ms cubic-bezier(0.22, 1, 0.36, 1), opacity 170ms cubic-bezier(0.22, 1, 0.36, 1)';
    sectionEl.style.opacity = '1';
    sectionEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
    setTimeout(() => {
      sectionEl.style.willChange = 'auto';
      sectionEl.style.transition = '';
      sectionEl.style.transform = '';
    }, 210);
  });
}

window.switchTab = function(selectedTab, animateCards = true, playSound = true) {
    /* CLEAN_PROFIL_SWITCH */
    if (typeof arguments[0] === "string") {
      const __t = arguments[0];
      const __pv = document.getElementById("view-profil");
      if (__t === "profil") {
        document.querySelectorAll("section[id^='view-']").forEach((__s) => {
          if (__s.id !== "view-profil") __s.classList.add("hidden");
        });
        if (__pv) __pv.classList.remove("hidden");
        if (window.GenZProfil && typeof window.GenZProfil.refresh === "function") {
          window.GenZProfil.refresh();
        }
      } else if (__pv) {
        __pv.classList.add("hidden");
      }
    }
  const idx = TABS.indexOf(selectedTab);
  if (idx === -1) return;
  currentIndex = idx;

  let activeSection = null;
  TABS.forEach((tab) => {
        if (view) {
      const isTarget = tab === selectedTab;
      view.classList.toggle('hidden', !isTarget);
      if (isTarget) activeSection = view;
    }
  });

  highlightFloatingTab(idx, false);
  animatePillToIndex(idx, animateCards);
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

  const updateFromPointer = (clientX, velocity = 0, isInitial = false) => {
    const rect = dock.getBoundingClientRect();
    const count = TABS.length;
    const slotW = (rect.width - 10) / count;
    const clampedCenter = Math.max(5 + slotW * 0.5, Math.min(rect.width - 5 - slotW * 0.5, clientX - rect.left));
    const hoverIdx = Math.max(0, Math.min(count - 1, Math.floor((clampedCenter - 5) / slotW)));

    iosLiquid.isDragging = true;
    iosLiquid.targetX = clampedCenter;
    iosLiquid.pressScale = 0.955;
    if (velocity) {
      iosLiquid.velocityX += velocity * 0.25;
    }
    kickIosLiquidSpring();

    if (isInitial || hoverIdx !== activeIdx) {
      if (typeof playWaterRipple === 'function') playWaterRipple(hoverIdx);
      activeIdx = hoverIdx;
      highlightFloatingTab(hoverIdx, true);
    }
  };

  dock.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    if (dock.setPointerCapture) {
      try { dock.setPointerCapture(e.pointerId); } catch (_) {}
    }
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
    iosLiquid.isDragging = false;
    iosLiquid.pressScale = 1;
    window.switchTab(TABS[activeIdx], true, true);
  };

  dock.addEventListener('pointerup', finishDrag);
  dock.addEventListener('pointercancel', finishDrag);
  window.addEventListener('resize', () => animatePillToIndex(currentIndex, false));
}

window.addEventListener('DOMContentLoaded', () => {
  initLenis();
  window.setTheme(localStorage.getItem(THEME_KEY) || 'sunset', true);
  initLiquidDock();
  window.switchTab('beranda', true, false);
});

/* BERANDA_NO_BLANK_AFTER_SPLASH */
(function() {
  function revealHomeIfIdle() {
    const activeTab = (document.body && document.body.getAttribute('data-active-tab')) || 'home';
    if (activeTab !== 'home' && activeTab !== 'beranda') return;
    const homeSec = document.getElementById('view-home') || document.getElementById('view-beranda');
    if (homeSec && homeSec.classList.contains('hidden')) {
      homeSec.classList.remove('hidden');
      homeSec.style.display = 'block';
      homeSec.style.opacity = '1';
    }
  }
  [300, 900, 1800, 3000].forEach((ms) => setTimeout(revealHomeIfIdle, ms));
  if (typeof MutationObserver !== 'undefined') {
    const obs = new MutationObserver(() => revealHomeIfIdle());
    if (document.body) obs.observe(document.body, { attributes: true, attributeFilter: ['class', 'style', 'data-active-tab'] });
  }
})();
