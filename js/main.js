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

function animateSectionCards(sectionEl) {
  if (!sectionEl) return;
  const cards = sectionEl.querySelectorAll('.anim-card');
  if (typeof window.gsap !== 'undefined' && cards.length > 0) {
    window.gsap.killTweensOf(cards);
    window.gsap.fromTo(
      cards,
      { opacity: 0, y: 18, scale: 0.97 },
      { opacity: 1, y: 0, scale: 1, duration: 0.11, stagger: 0.055, ease: 'power3.out', clearProps: 'transform' }
    );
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

function renderFloatingPill() {
      /* PURGE_PILL_TEXT_AND_ICON */
      const __pill = document.getElementById('liquidPill');
      if (__pill) {
        __pill.querySelectorAll('svg, i, img, span, small, label, button, a, p, div').forEach((__el) => {
          if (!__el.classList.contains('pill-specular') && !__el.classList.contains('pill-highlight') && !__el.classList.contains('liquid-specular')) {
            __el.remove();
          }
        });
        Array.from(__pill.childNodes).forEach((__n) => {
          if (__n.nodeType === 3) __n.remove();
        });
      }
      const dock = document.getElementById('liquidDock');
      const pill = document.getElementById('liquidPill');
      if (!dock || !pill) return;
      if (pill.childNodes.length > 0) {
        Array.from(pill.childNodes).forEach((n) => {
          if (n.nodeType === 3 || (n.nodeType === 1 && !n.classList.contains('pill-specular') && !n.classList.contains('pill-highlight'))) {
            n.remove();
          }
        });
      }
      const items = Array.from(dock.querySelectorAll('button, a, [data-tab]')).filter((el) => {
        const style = window.getComputedStyle(el);
        return style.display !== 'none' && el.offsetParent !== null;
      });
      const count = Math.max(items.length, 1);
      const dockRect = dock.getBoundingClientRect();
      const innerW = Math.max((dockRect.width || dock.clientWidth || 320) - 8, 54);
      const slotW = innerW / count;
      const pillW = Math.max(46, Math.min(slotW - 4, 72));
      const tx = 4 + (pillState.centerX || 0) - pillW / 2;
      pill.style.width = pillW.toFixed(1) + 'px';
      pill.style.transform = 'translate3d(' + tx.toFixed(1) + 'px, 0, 0) scale(' + (pillState.scaleX || 1).toFixed(3) + ', ' + (pillState.scaleY || 1).toFixed(3) + ')';
    }

function highlightFloatingTab(activeIdx, lifting = false) {
  TABS.forEach((tab, i) => {
    const btn = document.getElementById(`nav-${tab}`);
    if (!btn) return;
    const active = i === activeIdx;
    btn.classList.toggle('is-active', active);
    if (typeof window.gsap !== 'undefined') {
      window.gsap.to(btn, {
        y: active ? (lifting ? -4 : -2.5) : 0,
        scale: active ? (lifting ? 1.11 : 1.06) : 1,
        duration: 0.28,
        ease: 'power2.out',
        overwrite: 'auto'
      });
    }
  });
}

function animatePillToIndex(index, elastic = true) {
      const dock = document.getElementById('liquidDock');
      const pill = document.getElementById('liquidPill');
      if (!dock) return;
      const items = Array.from(dock.querySelectorAll('button, a, [data-tab]')).filter((el) => {
        const style = window.getComputedStyle(el);
        return style.display !== 'none' && el.offsetParent !== null;
      });
      const safeIdx = Math.max(0, Math.min(Number(index) || 0, Math.max(items.length - 1, 0)));
      const targetBtn = items[safeIdx];
      let targetX = slotCenterFallback(safeIdx, items.length, dock);
      if (targetBtn) {
        const dockRect = dock.getBoundingClientRect();
        const btnRect = targetBtn.getBoundingClientRect();
        if (btnRect.width > 0 && dockRect.width > 0) {
          targetX = (btnRect.left - dockRect.left - 4) + btnRect.width / 2;
        }
      }
      if (typeof window.gsap !== 'undefined' && elastic && pill) {
        window.gsap.killTweensOf(pillState);
        window.gsap.to(pillState, {
          centerX: targetX,
          duration: 0.42,
          ease: 'power3.out',
          onUpdate: renderFloatingPill
        });
        window.gsap.fromTo(
          pillState,
          { scaleX: 1.08, scaleY: 0.96 },
          { scaleX: 1, scaleY: 1, duration: 0.36, ease: 'power2.out', onUpdate: renderFloatingPill }
        );
      } else {
        pillState.centerX = targetX;
        pillState.scaleX = 1;
        pillState.scaleY = 1;
        renderFloatingPill();
      }
    }
    function slotCenterFallback(idx, count, dock) {
      const w = Math.max(((dock && (dock.getBoundingClientRect().width || dock.clientWidth)) || 320) - 8, 54);
      const slotW = w / Math.max(count || 1, 1);
      return idx * slotW + slotW / 2;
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
    const slotW = (rect.width - 10) / TABS.length;
    const clampedCenter = Math.max(5 + slotW * 0.5, Math.min(rect.width - 5 - slotW * 0.5, clientX - rect.left));
    const hoverIdx = Math.max(0, Math.min(TABS.length - 1, Math.floor((clampedCenter - 5) / slotW)));

    if (isInitial || hoverIdx !== activeIdx) {
      playWaterRipple(hoverIdx);
      activeIdx = hoverIdx;
      highlightFloatingTab(hoverIdx, true);
    }

    const stretch = Math.min(0.24, Math.abs(velocity) * 0.01);
    if (typeof window.gsap !== 'undefined') window.gsap.killTweensOf(pillState);
    pillState.centerX = clampedCenter;
    pillState.scaleX = 1.1 + stretch;
    pillState.scaleY = 0.96;
    renderFloatingPill();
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
