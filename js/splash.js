(function initAppSplash() {
  const splash = document.createElement('div');
  splash.id = 'appSplash';
  splash.className = 'app-splash';
  const lettersHtml = 'GenZ Forex'.split('').map((ch) =>
    ch === ' ' ? '<span class="splash-char" style="width:7px;">&nbsp;</span>' : `<span class="splash-char">${ch}</span>`
  ).join('');

  splash.innerHTML = `
    <div class="splash-logo-box">
      <svg viewBox="0 0 120 110" width="120" height="110" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g class="splash-candle">
          <line x1="28" y1="42" x2="28" y2="86" stroke="#EF4444" stroke-width="2.4" stroke-linecap="round"/>
          <rect x="23.5" y="49" width="9" height="28" rx="2.2" fill="#EF4444"/>
        </g>
        <g class="splash-candle">
          <line x1="48" y1="36" x2="48" y2="82" stroke="#10B981" stroke-width="2.4" stroke-linecap="round"/>
          <rect x="43.5" y="44" width="9" height="29" rx="2.2" fill="#10B981"/>
        </g>
        <g class="splash-candle">
          <line x1="68" y1="44" x2="68" y2="84" stroke="#EF4444" stroke-width="2.4" stroke-linecap="round"/>
          <rect x="63.5" y="51" width="9" height="24" rx="2.2" fill="#EF4444"/>
        </g>
        <g class="splash-candle">
          <line x1="88" y1="24" x2="88" y2="76" stroke="#10B981" stroke-width="2.4" stroke-linecap="round"/>
          <rect x="83.5" y="32" width="9" height="34" rx="2.2" fill="#10B981"/>
        </g>
        <g style="filter: drop-shadow(0 0 6px rgba(16,185,129,0.65));">
          <path id="splashBolt" d="M 15 84 L 46 60 L 60 67 L 99 23"
            stroke="#F8FAFC" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"
            pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
          <path id="splashArrowHead" d="M 86.8 25.7 L 101 21 L 98.0 35.7"
            stroke="#F8FAFC" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
      </svg>
    </div>
    <div class="splash-title">${lettersHtml}</div>
    <div id="splashSub" class="splash-sub">ANALISIS &amp; NEWS</div>
  `;
  document.body.appendChild(splash);

  const run = () => {
    const candles = splash.querySelectorAll('.splash-candle');
    const bolt = document.getElementById('splashBolt');
    const head = document.getElementById('splashArrowHead');
    const chars = splash.querySelectorAll('.splash-char');
    const sub = document.getElementById('splashSub');

    if (typeof window.gsap !== 'undefined') {
      const tl = window.gsap.timeline();
      tl.fromTo(candles,
        { opacity: 0, scaleY: 0.12, transformOrigin: '50% 85%' },
        { opacity: 1, scaleY: 1, duration: 0.42, stagger: 0.13, ease: 'back.out(1.7)' }, 0.15);
      tl.to(bolt, { attr: { 'stroke-dashoffset': 0 }, duration: 0.72, ease: 'power2.inOut' }, 0.28);
      tl.fromTo(head,
        { opacity: 0, scale: 0.3, transformOrigin: '101px 21px' },
        { opacity: 1, scale: 1, duration: 0.28, ease: 'back.out(2)' }, 0.92);
      tl.to(chars, { opacity: 1, y: 0, duration: 0.32, stagger: 0.038, ease: 'power2.out' }, 0.95);
      tl.to(sub, { opacity: 1, y: 0, duration: 0.36, ease: 'power2.out' }, 1.32);
    }
    setTimeout(() => {
      splash.classList.add('is-hidden');
      setTimeout(() => splash.remove(), 600);
    }, 2650);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
