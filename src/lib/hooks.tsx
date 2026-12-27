import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { all, defaults, get, onChange, save, type Records, type Settings, type StoreName } from './db'
import { dayIn } from './dates'

export function useAll<K extends StoreName>(store: K): Records[K][] | undefined {
  const [rows, set] = useState<Records[K][]>()
  useEffect(() => {
    let live = true
    const load = () => void all(store).then((r) => live && set(r))
    load()
    const off = onChange(load)
    return () => { live = false; off() }
  }, [store])
  return rows
}

export function useRoute() {
  const read = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')) || 'today'
  const [r, set] = useState(read)
  useEffect(() => { const f = () => { set(read()); window.scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return r.split('/')
}
export const go = (path: string) => { location.hash = `/${path}` }

type Ctx = { settings: Settings; update: (p: Partial<Settings>) => Promise<void>; today: string; say: (m: string) => void }
export const App = createContext<Ctx>(null as unknown as Ctx)
export const useApp = () => useContext(App)

export function useSettings() {
  const [settings, set] = useState<Settings>()
  useEffect(() => {
    const load = async () => { const s = defaults(dayIn('Africa/Lagos')); set({ ...s, ...(await get('settings', 'settings')) }) }
    void load()
    return onChange(load)
  }, [])
  const update = useCallback(async (p: Partial<Settings>) => {
    set((s) => s && { ...s, ...p }) // show the change at once, then store it
    const base = (await get('settings', 'settings')) ?? defaults(dayIn('Africa/Lagos'))
    await save('settings', { ...base, ...p, updatedAt: new Date().toISOString() })
  }, [])
  return { settings, update }
}

/** Keeps the current local day, so the app moves to a new day while left open. */
export function useToday(tz: string) {
  const [d, set] = useState(() => dayIn(tz))
  useEffect(() => { const f = () => set(dayIn(tz)); f(); const t = setInterval(f, 30000); return () => clearInterval(t) }, [tz])
  return d
}
export const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length
export const byDate = <T extends { createdAt: string }>(a: T[]) => [...a].sort((x, y) => x.createdAt.localeCompare(y.createdAt))
