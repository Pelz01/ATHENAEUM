import { useCallback, useEffect, useRef, useState } from 'react'
import { get, now, remove, save, type Draft } from '../lib/db'

/** Saves unfinished work as you type, so leaving halfway loses nothing. */
export function useDraft(id: string) {
  const blank = (): Draft => ({ id, text: '', mediaIds: [], hintsSeen: 0, updatedAt: '' })
  const [draft, set] = useState<Draft>()
  const latest = useRef<Draft | undefined>(undefined)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const flush = useCallback(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = undefined; if (latest.current) void save('drafts', latest.current, true) }
  }, [])
  useEffect(() => {
    let live = true
    void get('drafts', id).then((d) => { if (live) { latest.current = d ?? blank(); set(latest.current) } })
    addEventListener('pagehide', flush); document.addEventListener('visibilitychange', flush)
    return () => { live = false; flush(); removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', flush) }
  }, [id, flush])
  const edit = (x: Partial<Draft> | ((d: Draft) => Partial<Draft>)) => {
    const cur = latest.current ?? blank()
    const next = { ...cur, ...(typeof x === 'function' ? x(cur) : x), updatedAt: now() }
    latest.current = next; set(next)
    clearTimeout(timer.current); timer.current = setTimeout(flush, 300)
  }
  const clear = async () => { clearTimeout(timer.current); timer.current = undefined; latest.current = blank(); set(latest.current); await remove('drafts', id) }
  return { draft, edit, clear }
}
