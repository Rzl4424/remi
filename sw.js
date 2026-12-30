// Guarda la app (no las notas) para que abra rápido. Siempre busca primero la versión nueva.
const C = 'remi-52a9813d83', L = ['./', 'app.js', 'nube.js', 'supabase.js', 'manifest.webmanifest', 'icono-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(L))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('remi-') && x !== C).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const x = r.clone(); caches.open(C).then(c => c.put(e.request, x)); } return r; }).catch(async () => await caches.match(e.request, { ignoreSearch:true }) || Response.error()));
});
