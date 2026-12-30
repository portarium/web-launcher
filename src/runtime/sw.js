// One cache per site and revision. Let active tabs finish before upgrading.
const PREFIX = 'portarium:' + self.registration.scope + ':'
// Shared Pages preparation appends the HTML hash to this declaration.
const CACHE = PREFIX + __CACHE_KEY__
const assets = __ASSETS__.map(
  (path) => new URL(path, self.registration.scope).href,
)
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll(
          assets.map((url) => new Request(url, { cache: 'reload' })),
        ),
      ),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key)
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  url.search = ''
  url.hash = ''
  if (url.href === self.registration.scope) url.pathname += 'index.html'
  if (!assets.includes(url.href)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      const response = (await cache.match(url.href)) || (await fetch(request))
      const headers = new Headers(response.headers)
      headers.set('Cross-Origin-Opener-Policy', 'same-origin')
      headers.set('Cross-Origin-Embedder-Policy', 'require-corp')
      return new Response(response.body, {
        headers,
        status: response.status,
        statusText: response.statusText,
      })
    })(),
  )
})
