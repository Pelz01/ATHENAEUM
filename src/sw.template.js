const CACHE = 'athenaeum-__VERSION__'
const FILES = __FILES__
const isPage = (r) => (r.headers.get('content-type') ?? '').includes('text/html')
let healing = false

/** Keeps a full, matching set of files or nothing. Hosts can answer with a web page in place of a missing file while a new version is being published. */
async function collect() {
  const c = await caches.open(CACHE)
  try {
    await Promise.all(FILES.map(async (f) => {
      // The names in assets change whenever their contents do, so what an earlier version saved can be kept. An update then only fetches what is new.
      const had = f.startsWith('assets/') && (await caches.match(f, { ignoreVary: true }))
      if (had && !isPage(had)) return c.put(f, had)
      const r = await fetch(f, { cache: 'reload' })
      if (!r.ok || isPage(r) !== (f === './')) throw new Error(`Unexpected answer for ${f}`)
      if (f === './') { const html = await r.clone().text(); if (!FILES.some((x) => x.endsWith('.js') && html.includes(x))) throw new Error('The page belongs to another version') }
      await c.put(f, r)
    }))
  } catch (e) { await caches.delete(CACHE); throw e }
}
/** True if an earlier version stored a web page where a program file should be, which leaves a blank screen. */
async function damaged() {
  for (const k of await caches.keys()) {
    if (!k.startsWith('athenaeum-') || k === CACHE) continue
    const c = await caches.open(k)
    for (const q of await c.keys()) if (/\.(js|css)$/.test(new URL(q.url).pathname) && isPage(await c.match(q, { ignoreVary: true }))) return true
  }
  return false
}
self.addEventListener('install', (e) => e.waitUntil(collect().then(damaged).then((bad) => { if (bad) { healing = true; return self.skipWaiting() } })))
self.addEventListener('activate', (e) =>
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('athenaeum-') && k !== CACHE) await caches.delete(k)
    await self.clients.claim()
    if (healing) for (const w of await self.clients.matchAll({ type: 'window' })) void w.navigate(w.url).catch(() => {})
  })()),
)
self.addEventListener('message', (e) => e.data === 'update' && self.skipWaiting())
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  e.respondWith(
    caches.open(CACHE).then(async (c) => {
      const hit = await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true, ignoreVary: true })
      return hit || fetch(e.request)
    }),
  )
})
