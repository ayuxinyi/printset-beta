/* Only the static files of this exact installation belong to this cache. */
const ROOT = self.registration.scope;
const PREFIX = 'printset-shell:' + ROOT + ':';
const CACHE = PREFIX + '1.0.0-f545d0c33fcd';
const SHELL = ['', 'manifest.webmanifest', 'privacy.html', 'icon.svg', 'icon-192.png', 'icon-512.png'];
const absolute = file => new URL(file, ROOT).href;
const files = new Set(SHELL.map(absolute));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([...files].map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

function assetFor(req) {
  if (req.method !== 'GET' || req.headers.has('range')) return null;
  const url = new URL(req.url);
  url.search = '';
  url.hash = '';
  const key = url.href === absolute('index.html') ? ROOT : url.href;
  return files.has(key) ? key : null;
}

// Never cache an image the customer picked, an arbitrary URL, or an error page.
self.addEventListener('fetch', event => {
  const key = assetFor(event.request);
  if (!key) return;
  event.respondWith((async () => {
    const cached = await (await caches.open(CACHE)).match(key);
    return cached || fetch(event.request);
  })());
});
