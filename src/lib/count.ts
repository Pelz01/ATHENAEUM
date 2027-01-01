/** Counts a visit with Vercel Web Analytics, which uses no cookies. Runs only at the real address, so tests and copies of the site are never counted. */
export function countVisit() {
  if (location.hostname !== 'athenaeum.pelz.fyi' || !navigator.onLine) return
  const w = window as unknown as { va?: (...a: unknown[]) => void; vaq?: unknown[][] }
  w.va ??= (...a) => { (w.vaq ??= []).push(a) }
  // The part after # says which lesson is open. It isn't sent.
  w.va('beforeSend', (e: { url: string }) => ({ ...e, url: e.url.split('#')[0] }))
  const s = document.createElement('script')
  s.src = '/_vercel/insights/script.js'; s.defer = true
  document.head.append(s)
}
