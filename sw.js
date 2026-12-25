/**
 * Service Worker — офлайн-кеш оболочки.
 * Стратегия: shell — cache-first, данные не кэшируются (всё в localStorage).
 */
const CACHE = 'ignis-v4.2.0';
const SHELL = [
  './',
  './index.html',
  './css/tokens.css',
  './css/app.css',
  './js/config.js',
  './js/utils.js',
  './js/storage.js',
  './js/motion.js',
  './js/app.js',
  './manifest.json',
  './img/icon.svg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(
      (hit) => hit || fetch(e.request).then((res) => {
        // Кэшируем только свои же статические ресурсы
        if (res.ok && new URL(e.request.url).origin === location.origin) {
          const clone = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, clone));
        }
        return res;
      })
    ).catch(() => caches.match('./index.html'))
  );
});
