/*
 * Service worker de « Nous deux »
 *
 * Stratégie pensée pour que les mises à jour arrivent tout de suite :
 *  - Code et contenus (HTML, JS, CSS, JSON) : RÉSEAU D'ABORD.
 *    Chaque ouverture récupère la dernière version en ligne ; le cache
 *    ne sert qu'en secours quand il n'y a pas de connexion.
 *  - Images et polices : CACHE D'ABORD, puis rafraîchies en arrière-plan.
 *
 * Après une modification, il suffit de recharger la page.
 * Pour forcer aussi le renouvellement des images, augmentez VERSION.
 */
const VERSION = '2026-12-18.3'; // v19
const CODE_CACHE = `nous-deux-code-${VERSION}`;
const MEDIA_CACHE = `nous-deux-media-${VERSION}`;

const PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './css/components.css',
  './js/app.js',
  './js/firebase.js',
  './js/auth.js',
  './js/sync.js',
  './js/compte.js',
  './js/nouveautes.js',
  './js/media.js',
  './js/liens.js',
  './js/utils.js',
  './js/accueil.js',
  './js/quiz.js',
  './js/univers.js',
  './js/suggestions.js',
  './js/enveloppes.js',
  './js/gratitude.js',
  './js/souvenirs.js',
  './js/assistant-ia.js',
  './js/jardin.js',
  './js/decouvertes.js',
  './js/journal.js',
  './data/quiz.json',
  './data/preferences.json',
  './data/gestes.json',
  './data/enveloppes.json',
  './data/activites.json',
  './data/photos.json',
  './data/inspirations.json',
  './data/realisations.json',
  './data/materiel.json',
  './data/decouvertes.json',
  './data/journal-pistes.json',
  './data/jardin-idees.json',
  './assets/illustrations/menu/aujourdhui.svg',
  './assets/illustrations/menu/nos-univers.svg',
  './assets/illustrations/menu/enveloppes.svg',
  './assets/illustrations/menu/histoire.svg',
  './assets/illustrations/menu/jardin.svg',
  './assets/icons/icon-192.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CODE_CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' }))))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CODE_CACHE && k !== MEDIA_CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'GET_VERSION') event.source?.postMessage({ type: 'VERSION', version: VERSION });
});

function isMedia(url) {
  return /\.(webp|png|jpe?g|gif|svg|ico|woff2?)$/i.test(url.pathname) ||
    url.hostname === 'fonts.gstatic.com';
}

async function networkFirst(request) {
  const cache = await caches.open(CODE_CACHE);
  try {
    const fresh = await fetch(request, { cache: 'no-cache' });
    if (fresh.ok) cache.put(request, fresh.clone());
    return fresh;
  } catch (err) {
    const cached = await cache.match(request, { ignoreSearch: true }) ||
      (request.mode === 'navigate' ? await cache.match('./index.html') : null);
    if (cached) return cached;
    throw err;
  }
}

async function cacheFirst(request, event) {
  const cache = await caches.open(MEDIA_CACHE);
  const cached = await cache.match(request);
  const refresh = fetch(request)
    .then((res) => { if (res.ok || res.type === 'opaque') cache.put(request, res.clone()); return res; })
    .catch(() => null);
  if (cached) {
    event.waitUntil(refresh);
    return cached;
  }
  return (await refresh) || Response.error();
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!sameOrigin && !isFont) return; // Firebase, etc. : on ne touche à rien

  if (isMedia(url)) {
    event.respondWith(cacheFirst(request, event));
  } else {
    event.respondWith(networkFirst(request));
  }
});

/* ---------- Notifications (envoyées par la Cloud Function via Firebase Cloud Messaging) ---------- */
self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { data: { body: event.data?.text() } }; }
  const d = payload.data || {};
  const n = payload.notification || {};
  const icon = new URL('./assets/icons/icon-192.png', self.registration.scope).href;
  const options = {
    body: d.body || n.body || '',
    icon,
    badge: icon,
    data: { url: d.url || './' }
  };
  if (d.tag) { options.tag = d.tag; options.renotify = true; }
  event.waitUntil(self.registration.showNotification(d.title || n.title || 'Nous deux', options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || './', self.registration.scope).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = windows.find((c) => c.url.startsWith(self.registration.scope));
    if (open) {
      await open.focus();
      try { await open.navigate(target); } catch {}
      return;
    }
    await self.clients.openWindow(target);
  })());
});
