const CACHE_NAME = 'nous-deux-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './css/components.css',
  './js/app.js',
  './js/firebase.js',
  './js/auth.js',
  './js/accueil.js',
  './js/quiz.js',
  './js/univers.js',
  './js/suggestions.js',
  './js/enveloppes.js',
  './js/gratitude.js',
  './js/souvenirs.js',
  './js/assistant-ia.js',
  './js/jardin.js',
  './data/quiz.json',
  './data/preferences.json',
  './data/gestes.json',
  './data/enveloppes.json',
  './data/activites.json',
  './data/photos.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
