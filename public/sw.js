// GeoSick offline support. Online, every request goes to the network first, so a new version shows straight away;
// a copy of each same-site file is kept and used when the network can't be reached. Files under /assets/ have the
// build hash in their names and never change, so they come from the copy first.
// Only same-site GET requests are kept: live weather, maps and WHO news are never cached here.
// (An older GeoSick worker always showed its saved copy first; its cache, geosick-offline-v1, is deleted below.)
const CACHE = 'geosick-v2';
const SHELL = '/'; // every screen is the same page; the app picks the screen from the address

self.addEventListener('install', event => event.waitUntil((async () => {
  await (await caches.open(CACHE)).add(SHELL).catch(() => {});
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || req.headers.has('range')) return;
  const keep = res => {
    if (res.ok && res.type === 'basic' && !res.redirected) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  };
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.match(req).then(hit => hit || fetch(req).then(keep)));
    return;
  }
  event.respondWith(fetch(req).then(keep).catch(async () =>
    (await caches.match(req)) || (req.mode === 'navigate' && (await caches.match(SHELL))) || Response.error()));
});
