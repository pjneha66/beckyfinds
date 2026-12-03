const appRoot = new URL(self.registration.scope);
const cachePrefix = 'cric-flocks-shell:' + appRoot.pathname + ':';
const cacheName = cachePrefix + 'v1';
const shell = appRoot.href;
const assets = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png']
  .map(name => new URL(name, appRoot).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll([shell, ...assets])
  ).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(cachePrefix) && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(async response => {
      if (!response.ok) return (await caches.match(shell)) || response;
      if (new URL(request.url).pathname === appRoot.pathname) {
        const cache = await caches.open(cacheName);
        await cache.put(shell, response.clone());
      }
      return response;
    }).catch(async () => (await caches.match(shell)) || Response.error()));
  } else if (assets.includes(request.url)) {
    event.respondWith(caches.match(request).then(response => response || fetch(request)));
  }
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = event.notification.data?.url;
  if (url && new URL(url).origin === self.location.origin) event.waitUntil(self.clients.openWindow(url));
});
