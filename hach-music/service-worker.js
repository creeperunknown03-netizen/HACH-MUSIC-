const CACHE_NAME = 'hach-music-shell-v6';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/css/style.css?v=9',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/hach-music-192.png',
  './assets/icons/hach-music-512.png',
  './assets/icons/hach-music.svg',
  './assets/js/config.js',
  './assets/js/pwa.js',
  './assets/js/api.js',
  './assets/js/audio.js',
  './assets/js/ui.js?v=10',
  './assets/js/app.js?v=10',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('hach-music-shell-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const requestUrl = new URL(request.url);
  if (
    request.method !== 'GET'
    || requestUrl.origin !== self.location.origin
    || requestUrl.pathname.startsWith('/api/')
  ) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      const cached = await caches.match(request);
      if (cached) return cached;
      if (request.mode === 'navigate') {
        const shell = await caches.match(new URL('./index.html', self.location).href);
        if (shell) return shell;
      }
      console.warn('HACH MUSIC offline request unavailable:', error);
      return Response.error();
    }
  })());
});
