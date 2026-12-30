// Guarda la app (no las notas) para que abra rápido. Siempre busca primero la versión nueva.
const C = 'remi-dfb5be4312', L = ['./', 'app.js', 'nube.js', 'supabase.js', 'manifest.webmanifest', 'icono-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(L.map(u => new Request(u, { cache:'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('remi-') && x !== C).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request.url, { cache:'no-cache', credentials:'same-origin' }).then(r => { if (r.ok) { const x = r.clone(); caches.open(C).then(c => c.put(e.request, x)); } return r; }).catch(async () => await caches.match(e.request, { ignoreSearch:true }) || Response.error()));
});
// ---- avisos ----
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.t || 'Remi', { body: d.c || 'Tienes un recordatorio.', icon: 'icono-192.png', badge: 'icono-96.png', tag: d.tag, renotify: !!d.tag, data: { nota: d.nota || null } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const nota = e.notification.data?.nota, u = new URL(nota ? './?nota=' + encodeURIComponent(nota) : './', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async l => {
    const c = l.find(x => x.url.startsWith(self.registration.scope));
    if (c) { await c.focus(); if (nota) c.postMessage({ nota }); return; }
    return clients.openWindow(u);
  }));
});
