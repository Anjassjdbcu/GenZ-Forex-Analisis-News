(function initAppSplash() {
  if (document.getElementById('appSplash')) return;

  const splash = document.createElement('div');
  splash.id = 'appSplash';
  splash.className = 'app-splash';
  splash.setAttribute('role', 'presentation');

  const img = document.createElement('img');
  img.src = 'assets/splash-logo.jpg?v=1798031895466';
  img.alt = 'GenZ Forex Analisis News';
  img.className = 'splash-banner-img';
  img.loading = 'eager';
  img.decoding = 'sync';
  if ('fetchPriority' in img) img.fetchPriority = 'high';

  let closed = false;
  const hideSplash = () => {
    if (closed) return;
    closed = true;
    splash.classList.add('is-hidden');
    setTimeout(() => splash.remove(), 400);
  };

  img.addEventListener('error', hideSplash, { once: true });
  splash.addEventListener('click', hideSplash, { once: true });

  splash.appendChild(img);

  const mount = () => {
    if (closed) return;
    if (!document.getElementById('appSplash')) {
      document.body.appendChild(splash);
    }
    setTimeout(hideSplash, 2600);
  };

  if (document.body) {
    mount();
  } else {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  }
})();
