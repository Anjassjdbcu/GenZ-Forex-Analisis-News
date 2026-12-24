(function initAppSplash() {
  if (document.getElementById('appSplash')) return;

  const LOGO_URL = 'assets/splash-logo.png?v=1798073414429';
  const EXIT_AT_MS = 4850;
  const REDUCED_EXIT_MS = 1700;
  const prefersReduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const splash = document.createElement('div');
  splash.id = 'appSplash';
  splash.className = 'app-splash';
  splash.setAttribute('role', 'presentation');
  splash.setAttribute('data-phase', 'emblem');
  splash.style.setProperty('--splash-logo-url', `url("${LOGO_URL}")`);

  const traceSvg = `
    <svg class="splash-trace-svg" viewBox="0 0 1200 435" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path class="trace-glow trace-cyan trace-b1" pathLength="100" vector-effect="non-scaling-stroke" d="M 16 362 L 16 277 L 36 254 L 72 254 L 72 362 Z"/>
      <path class="trace-glow trace-magenta trace-b2" pathLength="100" vector-effect="non-scaling-stroke" d="M 86 362 L 86 238 L 106 215 L 140 215 L 140 362 Z"/>
      <path class="trace-glow trace-cyan trace-b3" pathLength="100" vector-effect="non-scaling-stroke" d="M 154 362 L 154 198 L 174 177 L 206 177 L 206 362 Z"/>
      <path class="trace-glow trace-magenta trace-b4" pathLength="100" vector-effect="non-scaling-stroke" d="M 222 362 L 222 159 L 242 136 L 289 136 L 289 349 L 270 362 Z"/>
      <path class="trace-glow trace-cyan trace-shaft" pathLength="100" vector-effect="non-scaling-stroke" d="M 10 224 L 76 174 L 128 191 L 262 74"/>
      <path class="trace-glow trace-magenta trace-head" pathLength="100" vector-effect="non-scaling-stroke" d="M 230 68 L 289 55 L 273 118"/>

      <path class="trace-core trace-b1" pathLength="100" vector-effect="non-scaling-stroke" d="M 16 362 L 16 277 L 36 254 L 72 254 L 72 362 Z"/>
      <path class="trace-core trace-b2" pathLength="100" vector-effect="non-scaling-stroke" d="M 86 362 L 86 238 L 106 215 L 140 215 L 140 362 Z"/>
      <path class="trace-core trace-b3" pathLength="100" vector-effect="non-scaling-stroke" d="M 154 362 L 154 198 L 174 177 L 206 177 L 206 362 Z"/>
      <path class="trace-core trace-b4" pathLength="100" vector-effect="non-scaling-stroke" d="M 222 362 L 222 159 L 242 136 L 289 136 L 289 349 L 270 362 Z"/>
      <path class="trace-core trace-shaft" pathLength="100" vector-effect="non-scaling-stroke" d="M 10 224 L 76 174 L 128 191 L 262 74"/>
      <path class="trace-core trace-head" pathLength="100" vector-effect="non-scaling-stroke" d="M 230 68 L 289 55 L 273 118"/>
    </svg>
  `;

  splash.innerHTML = `
    <div class="splash-stage">
      <div class="splash-aura" aria-hidden="true"></div>

      <div class="splash-wordmark">
        <img class="splash-layer-img splash-wordmark-img" src="${LOGO_URL}" alt="GenZ Forex Analisis News" loading="eager" decoding="sync" fetchpriority="high" />
      </div>

      <div class="splash-divider" aria-hidden="true">
        <img class="splash-layer-img splash-divider-img" src="${LOGO_URL}" alt="" loading="eager" decoding="sync" />
        <div class="splash-divider-beam"></div>
      </div>

      <div class="splash-emblem-group">
        <img class="splash-layer-img splash-emblem-img" src="${LOGO_URL}" alt="" loading="eager" decoding="sync" fetchpriority="high" />
        <div class="splash-emblem-rgb cyan" aria-hidden="true"></div>
        <div class="splash-emblem-rgb magenta" aria-hidden="true"></div>
        ${traceSvg}
      </div>

      <div class="splash-text-glitch" aria-hidden="true">
        <div class="splash-t-rgb splash-t-cyan"></div>
        <div class="splash-t-rgb splash-t-magenta"></div>
        <div class="splash-t-slice s1"></div>
        <div class="splash-t-slice s2"></div>
        <div class="splash-t-slice s3"></div>
      </div>

      <div class="splash-sheen-glow" aria-hidden="true">
        <div class="splash-sheen-beam"></div>
      </div>
      <div class="splash-sheen" aria-hidden="true">
        <div class="splash-sheen-beam"></div>
      </div>
    </div>
  `;

  const timers = [];
  let closed = false;

  const later = (fn, ms) => {
    const id = setTimeout(() => {
      if (!closed) fn();
    }, ms);
    timers.push(id);
    return id;
  };

  const clearTimers = () => {
    while (timers.length) clearTimeout(timers.pop());
  };

  const rand = (min, max) => (min + Math.random() * (max - min)).toFixed(1);

  const pulseEmblemPop = (durationMs) => {
    if (closed || prefersReduced) return;
    splash.classList.add('is-emblem-pop');
    later(() => splash.classList.remove('is-emblem-pop'), durationMs);
  };

  const applyTextGlitchVars = (power) => {
    const p = power || 1;
    splash.style.setProperty('--tg-cx', `${rand(-9 * p, -3 * p)}px`);
    splash.style.setProperty('--tg-mx', `${rand(3 * p, 9 * p)}px`);
    splash.style.setProperty('--tg-s1', `${rand(6 * p, 14 * p)}px`);
    splash.style.setProperty('--tg-s2', `${rand(-14 * p, -6 * p)}px`);
    splash.style.setProperty('--tg-s3', `${rand(5 * p, 12 * p)}px`);
    splash.style.setProperty('--tg-jx', `${rand(-2.5 * p, 2.5 * p)}px`);
    splash.style.setProperty('--tg-jy', `${rand(-1.2, 1.2)}px`);
    splash.style.setProperty('--tg-skew', `${rand(-5 * p, 5 * p)}deg`);
    splash.style.setProperty('--tg-ct', `${rand(8, 22)}%`);
    splash.style.setProperty('--tg-cb', `${rand(20, 48)}%`);
    splash.style.setProperty('--tg-mt', `${rand(34, 52)}%`);
    splash.style.setProperty('--tg-mb', `${rand(6, 30)}%`);
  };

  const pulseTextGlitch = (durationMs, power) => {
    if (closed || prefersReduced) return;
    applyTextGlitchVars(power);
    splash.classList.add('is-text-glitch');

    if (durationMs >= 120) {
      later(() => {
        applyTextGlitchVars(power);
        splash.style.setProperty('--tg-s1', `${rand(-13 * power, -5 * power)}px`);
        splash.style.setProperty('--tg-s2', `${rand(5 * power, 13 * power)}px`);
      }, Math.round(durationMs * 0.46));
    }

    later(() => {
      splash.classList.remove('is-text-glitch');
      splash.style.setProperty('--tg-jx', '0px');
      splash.style.setProperty('--tg-jy', '0px');
      splash.style.setProperty('--tg-skew', '0deg');
    }, durationMs);
  };

  const hideSplash = () => {
    if (closed) return;
    closed = true;
    clearTimers();
    splash.classList.remove('is-emblem-pop', 'is-text-glitch');
    splash.classList.add('is-exiting');
    setTimeout(() => splash.remove(), 340);
  };

  const primaryImg = splash.querySelector('.splash-emblem-img');
  if (primaryImg) {
    primaryImg.addEventListener('error', hideSplash, { once: true });
  }
  splash.addEventListener('click', hideSplash, { once: true });

  const mount = () => {
    if (closed) return;
    if (!document.getElementById('appSplash')) {
      document.body.appendChild(splash);
    }

    if (prefersReduced) {
      later(hideSplash, REDUCED_EXIT_MS);
      return;
    }

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (closed) return;
        splash.classList.add('is-playing');

        // Percikan RGB tipis saat emblem terisi di tengah (tanpa garis melintang)
        later(() => pulseEmblemPop(125), 1190);

        // Mulai kilauan cahaya silver-emas (kiri -> kanan) + glitch teks ala beranda
        later(() => splash.setAttribute('data-phase', 'full'), 2560);
        later(() => pulseTextGlitch(145, 0.95), 2680);
        later(() => pulseTextGlitch(175, 1.15), 3420);
        later(() => pulseTextGlitch(135, 0.90), 4180);

        // Selesai & masuk aplikasi
        later(hideSplash, EXIT_AT_MS);
      });
    });
  };

  if (document.body) {
    mount();
  } else {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  }
})();
