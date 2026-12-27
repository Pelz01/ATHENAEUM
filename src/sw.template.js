const CACHE = 'athenaeum-__VERSION__'
const FILES = __FILES__
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))))
self.addEventListener('activate', (e) =>
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('athenaeum-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())),
)
self.addEventListener('message', (e) => e.data === 'update' && self.skipWaiting())
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })
      return hit || fetch(e.request)
    }),
  )
})
