// Ma Vie : garde l'app disponible hors ligne. Changer VERSION à chaque mise à jour.
const VERSION = 'ma-vie-v31-notifications-beta';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'recettes.json', 'cloud.js', 'notifications.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Réseau d'abord (pour recevoir les mises à jour), cache si hors ligne.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then(r => {
      const copy = r.clone();
      if (r.ok) e.waitUntil(caches.open(VERSION).then(c => c.put(e.request, copy)).catch(()=>{}));
      return r;
    }).catch(() => caches.match(e.request).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())))
  );
});

/* Notification payloads are deliberately generic; never include private records. */
self.addEventListener('push', e => {
  let payload={};try{payload=e.data?.json()||{}}catch{}
  const recipes=payload.kind==='recipes';
  const morning=payload.kind==='morning';
  const route=recipes?'table':'aujourdhui';
  e.waitUntil(self.registration.showNotification(recipes?'À table !':morning?'Ta routine du matin':'Ma Vie',{
    body:recipes?'Tes nouvelles recettes sont disponibles.':morning?'Pense à renseigner ta routine si ce n’est pas encore fait.':'Tu as une nouvelle notification.',
    icon:'icon-192.png',tag:recipes?'mavie-recipes':morning?'mavie-morning':'mavie-push',data:{route}
  }));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const route=e.notification.data?.route==='table'?'table':'aujourdhui';
  const target=new URL('./#'+route,self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async clients=>{
    const existing=clients.find(c=>c.url.startsWith(self.registration.scope));
    if(existing){await existing.navigate(target);return existing.focus()}
    return self.clients.openWindow(target)
  }));
});
