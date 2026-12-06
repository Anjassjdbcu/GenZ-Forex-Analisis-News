(function initAppSplash() {
  const splash = document.createElement('div');
  splash.id = 'appSplash';
  splash.className = 'app-splash';
  const lettersHtml = 'GenZ Forex'.split('').map((ch) =>
    ch === ' ' ? '<span class="splash-char" style="width:7px;">&nbsp;</span>' : `<span class="splash-char">${ch}</span>`
  ).join('');

  splash.innerHTML = `
    <div class="splash-ambient-aurora"></div>
    <div id="splashMedallion" class="splash-medallion-wrap">
      <div class="splash-aurora-ring"></div>
      <div class="splash-aurora-border"></div>
      <div class="splash-glass-circle">
        <svg viewBox="0 0 120 120" width="118" height="118" fill="none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="boltGrad" gradientUnits="userSpaceOnUse" x1="18" y1="83" x2="98" y2="25">
              <stop offset="0%" stop-color="#EF4444"/>
              <stop offset="42%" stop-color="#F87171"/>
              <stop offset="62%" stop-color="#10B981"/>
              <stop offset="100%" stop-color="#34D399"/>
            </linearGradient>
          </defs>
          <g class="splash-candle">
            <line x1="30" y1="44" x2="30" y2="86" stroke="#EF4444" stroke-width="2.4" stroke-linecap="round"/>
            <rect x="25.5" y="51" width="9" height="27" rx="2.2" fill="#EF4444"/>
          </g>
          <g class="splash-candle">
            <line x1="49" y1="37" x2="49" y2="81" stroke="#10B981" stroke-width="2.4" stroke-linecap="round"/>
            <rect x="44.5" y="44" width="9" height="29" rx="2.2" fill="#10B981"/>
          </g>
          <g class="splash-candle">
            <line x1="68" y1="45" x2="68" y2="83" stroke="#EF4444" stroke-width="2.4" stroke-linecap="round"/>
            <rect x="63.5" y="52" width="9" height="23" rx="2.2" fill="#EF4444"/>
          </g>
          <g class="splash-candle">
            <line x1="87" y1="26" x2="87" y2="76" stroke="#10B981" stroke-width="2.4" stroke-linecap="round"/>
            <rect x="82.5" y="34" width="9" height="33" rx="2.2" fill="#10B981"/>
          </g>
          <g style="filter: drop-shadow(0 0 7px rgba(16,185,129,0.75));">
            <path id="splashBolt" d="M 18 83 L 47 59 L 61 66 L 96 27"
              stroke="url(#boltGrad)" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"
              pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
            <path id="splashBoltPulse" d="M 18 83 L 47 59 L 61 66 L 96 27"
              stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"
              pathLength="100" stroke-dasharray="22 100" stroke-dashoffset="100" opacity="0.95"/>
            <path id="splashArrowHead" d="M 78.8 29.2 L 98 25 L 95.8 44.6"
              stroke="#34D399" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
        </svg>
      </div>
    </div>
    <div class="splash-title">${lettersHtml}</div>
    <div id="splashSub" class="splash-sub">ANALISIS &amp; NEWS</div>
  `;
  document.body.appendChild(splash);

  const run = () => {
    const med = document.getElementById('splashMedallion');
    const candles = splash.querySelectorAll('.splash-candle');
    const bolt = document.getElementById('splashBolt');
    const pulse = document.getElementById('splashBoltPulse');
    const head = document.getElementById('splashArrowHead');
    const chars = splash.querySelectorAll('.splash-char');
    const sub = document.getElementById('splashSub');

    if (typeof window.gsap !== 'undefined') {
      const tl = window.gsap.timeline();
      tl.fromTo(med, { opacity: 0, scale: 0.78 }, { opacity: 1, scale: 1, duration: 0.65, ease: 'back.out(1.5)' }, 0.05);
      tl.fromTo(candles,
        { opacity: 0, scaleY: 0.12, transformOrigin: '50% 85%' },
        { opacity: 1, scaleY: 1, duration: 0.42, stagger: 0.12, ease: 'back.out(1.7)' }, 0.25);
      tl.to(bolt, { attr: { 'stroke-dashoffset': 0 }, duration: 0.75, ease: 'power2.inOut' }, 0.38);
      tl.fromTo(head,
        { opacity: 0, scale: 0.3, transformOrigin: '98px 25px' },
        { opacity: 1, scale: 1, duration: 0.11, ease: 'back.out(2)' }, 1.02);
      tl.to(chars, { opacity: 1, y: 0, duration: 0.32, stagger: 0.036, ease: 'power2.out' }, 1.05);
      tl.to(sub, { opacity: 1, y: 0, duration: 0.36, ease: 'power2.out' }, 1.4);

      window.gsap.fromTo(pulse,
        { attr: { 'stroke-dashoffset': 100 } },
        { attr: { 'stroke-dashoffset': -24 }, duration: 1.05, delay: 0.85, repeat: -1, repeatDelay: 0.25, ease: 'power2.inOut' }
      );
    }
    setTimeout(() => {
      splash.classList.add('is-hidden');
      setTimeout(() => splash.remove(), 620);
    }, 3100);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
