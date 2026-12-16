// The previous GeoSick site saved its pages in the browser and always showed that copy first.
// This replaces that worker: it deletes the old copy, removes itself and reloads open tabs on the current site.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil((async () => {
  await caches.delete('geosick-offline-v1');
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()));
