// Hashed app files, game icons and fonts never change: serve them from cache. Pages: network first.
const CACHE = 'build-compare-v1'

self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (e) => {
  const { request } = e
  const url = new URL(request.url)
  if (request.method !== 'GET') return
  const isStatic = url.hostname === 'assets-bucket.deadlock-api.com' || (url.origin === location.origin && url.pathname.includes('/assets/'))
  if (isStatic) e.respondWith(caches.match(request).then((hit) => hit ?? fetchAndStore(request)))
  else if (request.mode === 'navigate') e.respondWith(fetchAndStore(request).catch(() => caches.match(request)))
})

async function fetchAndStore(request) {
  const res = await fetch(request)
  if (res.ok) (await caches.open(CACHE)).put(request, res.clone())
  return res
}
