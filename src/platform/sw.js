// Service worker. vite.config.ts fills in the three constants.
const CACHE = '__CACHE__';
/** The page and its code: enough to begin. */
const CORE = __CORE__;
/** Every picture. They come one after the other, and only once the page says that it has time. */
const REST = __REST__;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n.startsWith('clatterdeep-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

let filling = false;
/** On a slow line a dozen megabytes at once would keep the player waiting for the title. */
async function fill() {
  if (filling) return;
  filling = true;
  const cache = await caches.open(CACHE);
  try {
    for (const file of REST) if (!(await cache.match(file))) await cache.add(file);
  } finally {
    filling = false;
  }
}
self.addEventListener('message', (event) => {
  if (event.data === 'fill') event.waitUntil(fill().catch(() => {}));
});

/** Whatever has been fetched once is kept. */
async function kept(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const answer = await fetch(request);
  if (answer.ok) await cache.put(request, answer.clone());
  return answer;
}

// The page itself comes from the network when there is one, so updates arrive at once.
// Everything else has a hash in its name and never changes.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match('./', { ignoreSearch: true })));
  } else event.respondWith(kept(request).catch(() => Response.error()));
});
