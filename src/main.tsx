import '@fontsource/gentium-book-plus/400.css'
import '@fontsource/gentium-book-plus/400-italic.css'
import '@fontsource/gentium-book-plus/700.css'
import '@fontsource/alegreya-sans/400.css'
import '@fontsource/alegreya-sans/400-italic.css'
import '@fontsource/alegreya-sans/700.css'
import './styles.css'
import { Component, StrictMode, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { App, useRoute, useSettings, useToday } from './lib/hooks'
import { all, save } from './lib/db'
import { spread } from './lib/recall'
import { exportBackup } from './lib/backup'
import { download } from './ui/bits'
import { Today } from './pages/Today'
import { Study, Programme } from './pages/Study'
import { Lesson } from './pages/Lesson'
import { Library } from './pages/Library'
import { Practice } from './pages/Practice'
import { Portfolio } from './pages/Portfolio'
import { Settings } from './pages/Settings'
import { Welcome } from './pages/Welcome'

const NAV = [['today', 'Today'], ['study', 'Study'], ['library', 'Library'], ['practice', 'Practice'], ['portfolio', 'Portfolio']]

function Site() {
  const { settings, update } = useSettings()
  const today = useToday(settings?.tz ?? 'Africa/Lagos')
  const [page, a, b, ...rest] = useRoute()
  const [msg, setMsg] = useState('')
  const [fresh, setFresh] = useState<ServiceWorker>()
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const say = useCallback((m: string) => { setMsg(m); clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(''), m ? 2500 : 0) }, [])

  useEffect(() => {
    if (!settings) return
    const r = document.documentElement
    r.dataset.theme = settings.theme === 'dark' ? 'dark' : 'light'
    r.style.setProperty('--size', String(settings.textSize)); r.style.setProperty('--leading', String(settings.leading))
  }, [settings])
  // Overdue questions beyond the daily limit are moved to later days.
  useEffect(() => {
    if (!settings) return
    void (async () => {
      const cards = await all('cards'), done = (await all('recallLog')).filter((l) => l.day === today && l.verdict !== 'deferred').length
      const next = spread(cards, today, settings.recallCap, done)
      for (const [i, c] of next.entries()) if (c.due !== cards[i].due) await save('cards', c)
    })()
  }, [today, settings?.recallCap])
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    void navigator.serviceWorker.register('./sw.js').then((reg) => {
      const look = (w: ServiceWorker | null) => w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) setFresh(w) })
      if (reg.waiting && navigator.serviceWorker.controller) setFresh(reg.waiting)
      reg.addEventListener('updatefound', () => look(reg.installing))
    }).catch(() => {})
  }, [])
  const here = page === 'lesson' ? 'study' : page
  useEffect(() => { document.title = `${NAV.find(([k]) => k === here)?.[1] ?? (page === 'settings' ? 'Settings' : 'Welcome')} | Athenaeum` }, [here, page])

  if (!settings) return null
  const id = [b, ...rest].filter(Boolean).join('/')
  const body = !settings.onboarded && page === 'today' ? <Welcome />
    : page === 'lesson' ? <Lesson id={a} /> : page === 'study' ? (a === 'programme' ? <Programme /> : <Study />)
    : page === 'library' ? <Library view={a} id={id} /> : page === 'practice' ? <Practice key={`${a}${id}`} view={a} id={id} />
    : page === 'portfolio' ? <Portfolio view={a} id={id} /> : page === 'settings' ? <Settings /> : page === 'today' ? <Today />
    : <div className="narrow stack"><h1>There’s nothing at this address</h1><p><a href="#/today">Go to Today</a></p></div>
  return (
    <App.Provider value={{ settings, update, today, say }}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to the page</a>
      <header className="top">
        <a className="masthead" href="#/today">Athenaeum</a>
        {page !== 'lesson' && <nav className="nav" aria-label="Main">{NAV.map(([k, t]) => <a key={k} href={`#/${k}`} aria-current={here === k ? 'page' : undefined}>{t}</a>)}</nav>}
        <div className="tools small">{page === 'lesson' ? <a href="#/study">Leave the lesson</a> : <><a href="#/library/search">Search</a><a href="#/settings">Settings</a></>}</div>
      </header>
      {fresh && <p className="top small">A new version is ready. <button type="button" className="link" onClick={() => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); fresh.postMessage('update') }}>Load it now</button></p>}
      <main id="main" tabIndex={-1}><Guard key={location.hash}>{body}</Guard></main>
      <div aria-live="polite">{msg && <p className="toast">{msg}</p>}</div>
    </App.Provider>
  )
}

class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  render() {
    return this.state.broken ? <div className="narrow stack"><h1>This page stopped working</h1><p>Your saved work is safe. Download a backup, then reload.</p><div className="row"><button className="main" onClick={async () => download('athenaeum-backup.json', await exportBackup(), 'application/json')}>Download a backup</button><button onClick={() => location.reload()}>Reload</button></div></div> : this.props.children
  }
}
createRoot(document.getElementById('root')!).render(<StrictMode><Site /></StrictMode>)
