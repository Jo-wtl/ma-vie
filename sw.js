// Ma Vie : garde l'app disponible hors ligne. Changer VERSION à chaque mise à jour.
const VERSION = 'ma-vie-305-consentement-1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'recettes.json', 'app.css', 'ui.js', 'cloud.js', 'today.js', 'cook.js', 'meals.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ma-vie-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Réseau d'abord (pour recevoir les mises à jour), cache si hors ligne.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  // Ne jamais conserver les liens de récupération dans Cache Storage.
  const params=new URL(e.request.url).searchParams;
  if(params.has('code')||params.has('error'))return;
  e.respondWith(
    fetch(e.request).then(r => {
      const copy = r.clone();
      if (r.ok) e.waitUntil(caches.open(VERSION).then(c => c.put(e.request, copy)).catch(()=>{}));
      return r;
    }).catch(() => caches.match(e.request).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});
