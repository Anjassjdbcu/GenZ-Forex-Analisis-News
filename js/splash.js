(function initAppSplash() {
  if (document.getElementById('appSplash')) return;

  const LOGO_URL = 'assets/splash-logo.png?v=1798072535087';
  const EXIT_AT_MS = 4350;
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
      <!-- Outer neon cyberpunk glow -->
      <path class="trace-glow trace-cyan trace-b1" pathLength="100" vector-effect="non-scaling-stroke" d="M 16 362 L 16 277 L 36 254 L 72 254 L 72 362 Z"/>
      <path class="trace-glow trace-magenta trace-b2" pathLength="100" vector-effect="non-scaling-stroke" d="M 86 362 L 86 238 L 106 215 L 140 215 L 140 362 Z"/>
      <path class="trace-glow trace-cyan trace-b3" pathLength="100" vector-effect="non-scaling-stroke" d="M 154 362 L 154 198 L 174 177 L 206 177 L 206 362 Z"/>
      <path class="trace-glow trace-magenta trace-b4" pathLength="100" vector-effect="non-scaling-stroke" d="M 222 362 L 222 159 L 242 136 L 289 136 L 289 349 L 270 362 Z"/>
      <path class="trace-glow trace-cyan trace-shaft" pathLength="100" vector-effect="non-scaling-stroke" d="M 10 224 L 76 174 L 128 191 L 262 74"/>
      <path class="trace-glow trace-magenta trace-head" pathLength="100" vector-effect="non-scaling-stroke" d="M 230 68 L 289 55 L 273 118"/>

      <!-- Crisp metallic silver laser core -->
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
        <img class="splash-layer-img" src="${LOGO_URL}" alt="GenZ Forex Analisis News" loading="eager" decoding="sync" fetchpriority="high" />
      </div>

      <div class="splash-divider" aria-hidden="true">
        <img class="splash-layer-img splash-divider-img" src="${LOGO_URL}" alt="" loading="eager" decoding="sync" />
        <div class="splash-divider-beam"></div>
      </div>

      <div class="splash-emblem-group">
        <img class="splash-layer-img splash-emblem-img" src="${LOGO_URL}" alt="" loading="eager" decoding="sync" fetchpriority="high" />
        ${traceSvg}
      </div>

      <div class="splash-sheen" aria-hidden="true"></div>

      <div class="splash-glitch-host" aria-hidden="true">
        <div class="splash-rgb splash-rgb-cyan"></div>
        <div class="splash-rgb splash-rgb-magenta"></div>
        <div class="splash-slice splash-slice-1"></div>
        <div class="splash-slice splash-slice-2"></div>
        <div class="splash-slice splash-slice-3"></div>
      </div>

      <div class="splash-glitch-bar b1" aria-hidden="true"></div>
      <div class="splash-glitch-bar b2" aria-hidden="true"></div>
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

  const pulseGlitch = (durationMs, power) => {
    if (closed || prefersReduced) return;
    const p = power || 1;
    splash.style.setProperty('--g-cx', `${rand(-11 * p, -4 * p)}px`);
    splash.style.setProperty('--g-cy', `${rand(-2, 2)}px`);
    splash.style.setProperty('--g-mx', `${rand(4 * p, 11 * p)}px`);
    splash.style.setProperty('--g-my', `${rand(-2, 2)}px`);
    splash.style.setProperty('--g-s1', `${rand(8 * p, 22 * p)}px`);
    splash.style.setProperty('--g-s2', `${rand(-22 * p, -8 * p)}px`);
    splash.style.setProperty('--g-s3', `${rand(6 * p, 16 * p)}px`);
    splash.style.setProperty('--g-jx', `${rand(-3 * p, 3 * p)}px`);
    splash.style.setProperty('--g-jy', `${rand(-1.5, 1.5)}px`);
    splash.style.setProperty('--g-bar1', `${rand(-24, 24)}px`);
    splash.style.setProperty('--g-bar2', `${rand(-24, 24)}px`);

    splash.classList.add('is-glitching');

    // Double-jitter mikro di tengah burst agar terasa digital nyata
    if (durationMs >= 110) {
      later(() => {
        splash.style.setProperty('--g-cx', `${rand(-14 * p, -5 * p)}px`);
        splash.style.setProperty('--g-mx', `${rand(5 * p, 14 * p)}px`);
        splash.style.setProperty('--g-s1', `${rand(-18 * p, -6 * p)}px`);
        splash.style.setProperty('--g-s2', `${rand(8 * p, 20 * p)}px`);
        splash.style.setProperty('--g-jx', `${rand(-2 * p, 2 * p)}px`);
      }, Math.round(durationMs * 0.48));
    }

    later(() => {
      splash.classList.remove('is-glitching');
    }, durationMs);
  };

  const hideSplash = () => {
    if (closed) return;
    closed = true;
    clearTimers();
    splash.classList.remove('is-glitching');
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

        // Glitch ignition saat emblem terisi solid di tengah
        later(() => pulseGlitch(145, 1.05), 1190);
        // Glitch kecil tepat di transisi mulai keluar
        later(() => pulseGlitch(90, 0.72), 1460);

        // Aktifkan mask full-logo sesudah teks GenZ FOREX terbuka penuh
        later(() => splash.setAttribute('data-phase', 'full'), 2640);

        // Burst glitch cyberpunk selama fase hold (pengganti bintang video)
        later(() => pulseGlitch(130, 0.95), 2680);
        later(() => pulseGlitch(165, 1.15), 3340);
        later(() => pulseGlitch(115, 0.85), 3900);

        // Glitch-out masuk ke aplikasi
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
