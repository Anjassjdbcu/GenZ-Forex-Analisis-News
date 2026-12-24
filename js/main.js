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
  const chosen = valid.includes(themeName) ? themeName : 'sunset';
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

/* === IOS LIQUID GLASS FLUID SPRING ENGINE (TUNED VISCOSITY & EXACT ALIGNMENT) === */
const iosLiquid = {
  currentX: 0,
  targetX: 0,
  currentW: 54,
  targetW: 54,
  velocityX: 0,
  scaleX: 1,
  scaleY: 1,
  skewX: 0,
  pressScale: 1,
  sheenPct: 50,
  isDragging: false,
  rafId: null,
  initialized: false
};

function getExactTabSlot(idx) {
  const dock = document.getElementById('liquidDock');
  if (!dock) return { dock: null, centerX: 36, pillW: 54, slotW: 54 };
  const tabs = dock.querySelectorAll('.liquid-tab');
  const count = tabs.length || 7;
  const clampedIdx = Math.max(0, Math.min(count - 1, idx));
  const btn = tabs[clampedIdx];
  if (btn && btn.offsetWidth > 0) {
    const pillW = Math.max(38, btn.offsetWidth - 2);
    const centerX = btn.offsetLeft + btn.offsetWidth / 2;
    return { dock, centerX, pillW, slotW: btn.offsetWidth };
  }
  const rectW = dock.getBoundingClientRect().width || dock.clientWidth || 320;
  const innerW = Math.max(220, rectW - 10);
  const slotW = innerW / count;
  return {
    dock,
    centerX: 5 + clampedIdx * slotW + slotW / 2,
    pillW: Math.max(38, slotW - 2),
    slotW
  };
}

function paintIosLiquidPill() {
  const pill = document.getElementById('liquidPill');
  const dock = document.getElementById('liquidDock');
  if (!pill || !dock) return;

  const pillW = Math.max(38, iosLiquid.currentW);
  const leftPx = iosLiquid.currentX - pillW / 2;

  pill.style.width = pillW.toFixed(2) + 'px';
  pill.style.left = '0px';
  pill.style.transform =
    'translate3d(' + leftPx.toFixed(2) + 'px, 0, 0) ' +
    'scale(' + (iosLiquid.scaleX * iosLiquid.pressScale).toFixed(4) + ', ' + (iosLiquid.scaleY * iosLiquid.pressScale).toFixed(4) + ') ' +
    'skewX(' + iosLiquid.skewX.toFixed(2) + 'deg)';
  pill.style.setProperty('--pill-sheen-x', iosLiquid.sheenPct.toFixed(1) + '%');

  // Pembiasan lensa halus dan presisi pada ikon di tengah tetesan kaca
  const tabs = dock.querySelectorAll('.liquid-tab');
  tabs.forEach((btn) => {
    const tabCenter = btn.offsetWidth > 0 ? (btn.offsetLeft + btn.offsetWidth / 2) : iosLiquid.currentX;
    const halfSpan = Math.max(24, (btn.offsetWidth || 48) * 0.85);
    const dist = Math.abs(iosLiquid.currentX - tabCenter);
    const proximity = Math.max(0, 1 - dist / halfSpan);
    const icon = btn.querySelector('svg, i');
    const label = btn.querySelector('span');
    if (icon) {
      const s = 0.98 + proximity * 0.11;
      const y = -proximity * 1.2;
      icon.style.transform = 'translate3d(0, ' + y.toFixed(2) + 'px, 0) scale(' + s.toFixed(3) + ')';
    }
    if (label) {
      const ls = 0.99 + proximity * 0.03;
      label.style.transform = 'scale(' + ls.toFixed(3) + ')';
    }
  });
}

function stepIosLiquidSpring() {
  const dock = document.getElementById('liquidDock');
  const rectW = (dock && (dock.getBoundingClientRect().width || dock.clientWidth)) || 320;
  const dx = iosLiquid.targetX - iosLiquid.currentX;

  // Viskositas kristal cair seimbang: meluncur mulus, kenyal terkontrol, langsung mengunci presisi
  const stiffness = iosLiquid.isDragging ? 0.42 : 0.31;
  const damping = iosLiquid.isDragging ? 0.76 : 0.81;

  iosLiquid.velocityX = (iosLiquid.velocityX + dx * stiffness) * damping;
  iosLiquid.currentX += iosLiquid.velocityX;
  iosLiquid.currentW += (iosLiquid.targetW - iosLiquid.currentW) * 0.35;

  // Deformasi lentur ringan (tidak terlalu encer/berayun)
  const speed = Math.abs(iosLiquid.velocityX);
  const stretch = Math.min(0.13, speed * 0.0065);
  const targetScaleX = 1 + stretch;
  const targetScaleY = 1 / Math.sqrt(targetScaleX);
  const targetSkew = Math.max(-2.8, Math.min(2.8, -iosLiquid.velocityX * 0.08));

  iosLiquid.scaleX += (targetScaleX - iosLiquid.scaleX) * 0.45;
  iosLiquid.scaleY += (targetScaleY - iosLiquid.scaleY) * 0.45;
  iosLiquid.skewX += (targetSkew - iosLiquid.skewX) * 0.42;

  const baseSheen = Math.max(15, Math.min(85, (iosLiquid.currentX / Math.max(1, rectW)) * 100));
  const velShift = Math.max(-14, Math.min(14, iosLiquid.velocityX * 0.6));
  iosLiquid.sheenPct = Math.max(10, Math.min(90, baseSheen + velShift));

  paintIosLiquidPill();

  const settled =
    !iosLiquid.isDragging &&
    Math.abs(dx) < 0.08 &&
    speed < 0.05 &&
    Math.abs(iosLiquid.scaleX - 1) < 0.002 &&
    Math.abs(iosLiquid.pressScale - 1) < 0.002;

  if (settled) {
    iosLiquid.currentX = iosLiquid.targetX;
    iosLiquid.currentW = iosLiquid.targetW;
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
  const geo = getExactTabSlot(idx);
  iosLiquid.targetX = geo.centerX;
  iosLiquid.targetW = geo.pillW;
  if (!animate || !iosLiquid.initialized) {
    iosLiquid.currentX = geo.centerX;
    iosLiquid.currentW = geo.pillW;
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
  sectionEl.style.opacity = '0.94';
  sectionEl.style.transform = 'translate3d(0, 4px, 0)';
  requestAnimationFrame(() => {
    sectionEl.style.transition = 'transform 170ms cubic-bezier(0.22, 1, 0.36, 1), opacity 150ms cubic-bezier(0.22, 1, 0.36, 1)';
    sectionEl.style.opacity = '1';
    sectionEl.style.transform = 'translate3d(0, 0, 0)';
    setTimeout(() => {
      sectionEl.style.willChange = 'auto';
      sectionEl.style.transition = '';
      sectionEl.style.transform = '';
    }, 190);
  });
}

function initLiquidDock() {
  const dock = document.getElementById('liquidDock');
  if (!dock) return;
  let dragging = false;
  let activeIdx = currentIndex;
  let lastX = 0;

  const findNearestTabIndex = (clientX) => {
    const tabs = dock.querySelectorAll('.liquid-tab');
    if (!tabs.length) return 0;
    const dockRect = dock.getBoundingClientRect();
    const relX = clientX - dockRect.left;
    let bestIdx = 0;
    let bestDist = Infinity;
    tabs.forEach((btn, i) => {
      const center = btn.offsetLeft + btn.offsetWidth / 2;
      const d = Math.abs(relX - center);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    });
    return bestIdx;
  };

  const updateFromPointer = (clientX, velocity = 0, isInitial = false) => {
    const hoverIdx = findNearestTabIndex(clientX);
    const geo = getExactTabSlot(hoverIdx);
    const dockRect = dock.getBoundingClientRect();
    const rawRelX = Math.max(geo.slotW * 0.5 + 4, Math.min(dockRect.width - geo.slotW * 0.5 - 4, clientX - dockRect.left));
    // Tarik lembut menuju titik tengah tombol terdekat agar terasa magnetis & tidak meleset
    const magneticX = rawRelX * 0.45 + geo.centerX * 0.55;

    iosLiquid.isDragging = true;
    iosLiquid.targetX = isInitial ? geo.centerX : magneticX;
    iosLiquid.targetW = geo.pillW;
    iosLiquid.pressScale = 0.968;
    if (velocity) {
      iosLiquid.velocityX += velocity * 0.14;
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

  const realignNow = () => animatePillToIndex(currentIndex, false);
  window.addEventListener('resize', realignNow);
  window.addEventListener('load', realignNow);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(realignNow).catch(() => {});
  }
  setTimeout(realignNow, 120);
}
// [GZ-TOPNAV]
(function __purgeStaleUiCache() {
  try {
    if ('caches' in window) {
      caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((r) => {
          const sw = r.active || r.waiting || r.installing;
          const url = (sw && sw.scriptURL) || '';
          if (!url.includes('sw-notif.js')) r.unregister();
        });
      }).catch(() => {});
    }
  } catch (_) {}
})();

function __getGzTopBar() {
  const marked = document.querySelector('[data-gz-full-topbar="1"]');
  if (marked && !marked.querySelector('#liquidDock, section[id^="view-"], main')) return marked;

  const candidates = document.querySelectorAll('body > header, body > nav, body > div, #app > header, #app > nav, #app > div, .app-shell > header, .app-shell > nav, .app-shell > div');
  for (const el of candidates) {
    if (el.id === 'liquidDock' || el.id === 'splash' || el.closest('#liquidDock')) continue;
    if (el.querySelector('#liquidDock, section[id^="view-"], main')) continue;
    const txt = (el.textContent || '').trim();
    if (txt.includes('GenZ Forex') && el.querySelector('button')) {
      el.setAttribute('data-gz-full-topbar', '1');
      return el;
    }
  }
  return null;
}

function __findBloombergContainer() {
  const all = document.querySelectorAll('div, section, header, nav, aside, span');
  for (const el of all) {
    if (el.id === 'liquidDock' || el.closest('#liquidDock')) continue;
    const txt = (el.textContent || '').toUpperCase();
    if (!txt.includes('BLOOMBERG') && !txt.includes('69-FEED')) continue;

    let best = el;
    let cur = el.parentElement;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (cur.id === 'liquidDock' || /^view-/i.test(cur.id || '') || cur.tagName === 'MAIN') break;
      if (cur.querySelector('#view-news, #view-chart, #view-calendar')) break;
      const cTxt = (cur.textContent || '').toUpperCase();
      if (cTxt.includes('NVIDIA NEMOTRON') || cTxt.includes('RINGKASAN NVIDIA')) break;
      best = cur;
      cur = cur.parentElement;
    }
    return best;
  }
  return null;
}

function __syncNonBerandaTop(showTopBar) {
  const newsView = document.getElementById('view-news');

  if (showTopBar) {
    document.querySelectorAll('[data-gz-fixed-top="1"]').forEach((b) => {
      b.style.removeProperty('top');
      b.style.removeProperty('margin-top');
      b.style.removeProperty('transform');
      b.removeAttribute('data-gz-fixed-top');
    });
    document.querySelectorAll('[data-gz-inner-wrap="1"]').forEach((w) => {
      w.style.removeProperty('padding-top');
      w.style.removeProperty('margin-top');
      w.removeAttribute('data-gz-inner-wrap');
    });
    document.querySelectorAll('[data-gz-spacer-hidden="1"]').forEach((s) => {
      s.removeAttribute('data-gz-spacer-hidden');
    });
    if (newsView) {
      newsView.style.removeProperty('padding-top');
      newsView.style.removeProperty('margin-top');
    }
    return;
  }

  // Sembunyikan elemen spacer kosong bekas header atas
  const topBar = __getGzTopBar();
  if (topBar && topBar.nextElementSibling) {
    const sib = topBar.nextElementSibling;
    if (!sib.id && sib.children.length === 0 && (sib.textContent || '').trim() === '') {
      sib.setAttribute('data-gz-spacer-hidden', '1');
    }
  }

  if (newsView) {
    newsView.style.setProperty('padding-top', '0px', 'important');
    newsView.style.setProperty('margin-top', '0px', 'important');
  }

  const bBar = __findBloombergContainer();
  if (!bBar) return;

  bBar.setAttribute('data-gz-bloomberg-bar', '1');

  // Nolkan seluruh jarak atas pada pembungkus ticker Bloomberg
  let cur = bBar;
  while (cur && cur !== document.documentElement) {
    if (cur.id === 'liquidDock') break;
    const st = window.getComputedStyle(cur);
    if (st.position === 'fixed' || st.position === 'sticky') {
      cur.setAttribute('data-gz-fixed-top', '1');
      cur.style.setProperty('top', '0px', 'important');
      cur.style.setProperty('margin-top', '0px', 'important');
    } else {
      cur.setAttribute('data-gz-inner-wrap', '1');
      cur.style.setProperty('padding-top', '0px', 'important');
      cur.style.setProperty('margin-top', '0px', 'important');
    }
    cur = cur.parentElement;
  }

  // Jika bar Bloomberg masih memiliki jarak top aktual > 0, tarik rapat ke 0px
  const rect = bBar.getBoundingClientRect();
  if (rect.height > 0 && rect.top > 1 && rect.top < 140) {
    bBar.style.setProperty('margin-top', (-Math.round(rect.top)) + 'px', 'important');
  }

  // Jaga kartu NVIDIA Nemotron 3 tepat di bawah bar Bloomberg jika posisi bar fixed/absolute
  const finalRect = bBar.getBoundingClientRect();
  const pos = window.getComputedStyle(bBar).position;
  if (newsView && finalRect.height > 0 && (pos === 'fixed' || pos === 'absolute')) {
    newsView.style.setProperty('padding-top', (Math.ceil(finalRect.bottom) + 6) + 'px', 'important');
  }
}

let __gzNavObserver = null;
function __applyGzTopBarState(tabName) {
  const key = String(tabName || '').replace(/^nav-|^view-/, '').toLowerCase();
  const show = (key === 'beranda' || key === 'home');
  const bar = __getGzTopBar();
  if (bar && bar !== document.body && !bar.querySelector('#liquidDock, section[id^="view-"], main')) {
    bar.classList.toggle('gz-topbar-hidden', !show);
    bar.style.display = show ? '' : 'none';
  }
  document.body.classList.toggle('gz-no-top-header', !show);
  __syncNonBerandaTop(show);
  requestAnimationFrame(() => __syncNonBerandaTop(show));
  setTimeout(() => __syncNonBerandaTop(show), 60);
  setTimeout(() => __syncNonBerandaTop(show), 250);

  if (!__gzNavObserver && document.body) {
    __gzNavObserver = new MutationObserver(() => {
      if (document.body.classList.contains('gz-no-top-header')) {
        __syncNonBerandaTop(false);
      }
    });
    __gzNavObserver.observe(document.body, { childList: true, subtree: true });
  }
}
// [/GZ-TOPNAV]
window.switchTab = function(selectedTab, animateCards = true, playSound = true) {
  const __gzCleanTab = String(selectedTab || "beranda").replace(/^nav-|^view-/, "").toLowerCase();
  const __gzIsHome = (__gzCleanTab === "beranda" || __gzCleanTab === "home");
  const __gzTargetId = "view-" + (__gzIsHome ? "beranda" : __gzCleanTab);

  if (window.GenZHub && window.GenZHub.modules && typeof window.GenZHub.modules.get === "function") {
    const __gzMod = window.GenZHub.modules.get(__gzCleanTab);
    if (__gzMod && typeof __gzMod.ensureView === "function") {
      try { __gzMod.ensureView(window.GenZHub.ensureMainHost()); } catch (_) {}
    }
  }

  if (document.body) {
    document.body.setAttribute("data-active-tab", __gzIsHome ? "beranda" : __gzCleanTab);
    if (__gzIsHome || __gzCleanTab !== "profil") {
      document.body.classList.remove("gfxc-profil-active", "gfxc-profil-fullbleed");
    }
  }
  if (document.documentElement && (__gzIsHome || __gzCleanTab !== "profil")) {
    document.documentElement.classList.remove("gfxc-profil-active", "gfxc-wa-fullscreen");
  }

  __applyGzTopBarState(__gzCleanTab);

  let activeSection = null;
  document.querySelectorAll('section[id^="view-"]').forEach((sec) => {
    const isTarget = sec.id === __gzTargetId;
    sec.hidden = !isTarget;
    sec.classList.toggle("hidden", !isTarget);
    if (isTarget) {
      sec.style.removeProperty("display");
      sec.style.removeProperty("visibility");
      sec.style.removeProperty("pointer-events");
      sec.style.opacity = "1";
      activeSection = sec;
    } else {
      sec.style.setProperty("display", "none", "important");
    }
  });

  if (__gzCleanTab === "profil" && window.GenZProfil && typeof window.GenZProfil.refresh === "function") {
    window.GenZProfil.refresh();
  }

  const idx = Array.isArray(TABS)
    ? (TABS.indexOf(__gzCleanTab) !== -1 ? TABS.indexOf(__gzCleanTab) : TABS.indexOf(selectedTab))
    : -1;
  if (idx !== -1) {
    currentIndex = idx;
    if (typeof highlightFloatingTab === "function") highlightFloatingTab(idx, false);
    if (typeof animatePillToIndex === "function") animatePillToIndex(idx, animateCards);
    if (playSound && typeof playWaterDroplet === "function") playWaterDroplet(idx * 45);
  }

  if (window.GenZHub && typeof window.GenZHub.emit === "function") {
    window.GenZHub.emit("tab:changed", { tab: __gzIsHome ? "beranda" : __gzCleanTab, viewId: __gzTargetId });
  }

  if (__gzCleanTab === "chart") {
    setTimeout(() => window.dispatchEvent(new Event("resize")), 40);
  }

  if (animateCards) {
    if (typeof lenisInstance !== "undefined" && lenisInstance) {
      lenisInstance.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo(0, 0);
    }
    if (typeof animateSectionCards === "function") animateSectionCards(activeSection);
  }
};



window.addEventListener('DOMContentLoaded', () => {
  initLenis();
  let savedTheme = null;
  try { savedTheme = localStorage.getItem(THEME_KEY); } catch (_) {}
  window.setTheme(savedTheme || 'sunset', true);
  initLiquidDock();
  window.switchTab('beranda', true, false);
});

/* BERANDA_NO_BLANK_AFTER_SPLASH */
(function() {
  function revealHomeIfIdle() {
    if (document.documentElement.classList.contains('gfxc-profil-active') || (document.body && (document.body.classList.contains('gfxc-profil-active') || document.body.classList.contains('gz-no-top-header')))) return;
    const __gzDockActive = document.querySelector('#liquidDock .liquid-tab.is-active');
    if (__gzDockActive && __gzDockActive.id && __gzDockActive.id !== 'nav-beranda') return;
    const activeTab = (document.body && document.body.getAttribute('data-active-tab')) || 'beranda';
    if (activeTab !== 'home' && activeTab !== 'beranda') return;
    const homeSec = document.getElementById('view-home') || document.getElementById('view-beranda');
    if (homeSec && (homeSec.hidden || homeSec.classList.contains('hidden') || homeSec.style.getPropertyValue('display') === 'none' || homeSec.style.getPropertyValue('visibility') === 'hidden')) {
      homeSec.hidden = false;
      homeSec.classList.remove('hidden');
      homeSec.style.removeProperty('display');
      homeSec.style.removeProperty('visibility');
      homeSec.style.removeProperty('pointer-events');
      homeSec.style.opacity = '1';
    }
  }
  [300, 900, 1800, 3000].forEach((ms) => setTimeout(revealHomeIfIdle, ms));
  if (typeof MutationObserver !== 'undefined') {
    const obs = new MutationObserver(() => revealHomeIfIdle());
    if (document.body) obs.observe(document.body, { attributes: true, attributeFilter: ['class', 'style', 'data-active-tab'] });
  }
})();