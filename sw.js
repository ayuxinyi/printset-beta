/* Only the static files of this exact installation belong to this cache. */
const ROOT = self.registration.scope;
const PREFIX = 'printset-shell:' + ROOT + ':';
const CACHE = PREFIX + '1.1.0-2a6486a4f209';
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

// Try the current HTML on navigation. Only the install step can write to
// the offline shell, so a redirect, error page or stale response never replaces it.
async function respond(request, key) {
  const cache = await caches.open(CACHE);
  if (request.mode === 'navigate') {
    try {
      const response = await fetch(request, {cache:'no-cache'});
      if (response.ok) return response;
      return await cache.match(key) || response;
    } catch (error) {
      const saved = await cache.match(key);
      if (saved) return saved;
      throw error;
    }
  }
  return await cache.match(key) || fetch(request);
}

self.addEventListener('fetch', event => {
  const key = assetFor(event.request);
  if (!key) return;
  event.respondWith(respond(event.request, key));
});
