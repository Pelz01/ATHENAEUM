import { useEffect, useState } from 'react'
import { EDITIONS, LESSONS, place, readLesson, SOURCES } from '../lib/curriculum'
import { lessonText } from '../lib/content'
import { useAll } from '../lib/hooks'
import { SourceLine } from '../ui/bits'
import { Edition } from './Today'

const VIEWS = [['pieces', 'Short pieces'], ['words', 'Words'], ['sources', 'Sources']]
export function Library({ view = 'pieces', id }: { view?: string; id?: string }) {
  if (view === 'edition') { const e = EDITIONS.find((x) => x.id === id); if (e) return <Edition e={e} /> }
  const on = VIEWS.some(([k]) => k === view) ? view : 'pieces'
  return (
    <div className="page stack">
      <h1>Library</h1>
      <nav className="tabs" aria-label="Library">{VIEWS.map(([k, t]) => <a key={k} href={`#/library/${k}`} aria-current={on === k ? 'page' : undefined}>{t}</a>)}</nav>
      <div style={{ paddingTop: '1.5rem' }}>{on === 'pieces' ? <Pieces /> : on === 'words' ? <Glossary /> : <AllSources />}</div>
    </div>
  )
}
const Pieces = () => <div className="stack"><p>Three-minute lessons from outside your course. One appears on the first page each day.</p><ul className="list">{EDITIONS.map((e) => <li key={e.id}><a href={`#/library/edition/${e.id}`}><strong>{e.title}</strong></a><p className="soft">{e.subject}</p></li>)}</ul></div>
const AllSources = () => <div className="stack"><p>Everything the lessons rely on. The links open the originals.</p><ul className="list">{SOURCES.map((s) => <li key={s.id}><SourceLine id={s.id} /></li>)}</ul></div>

const WORDS = LESSONS.flatMap((l) => l.terms.map((t) => ({ ...t, l }))).filter((t, i, all) => all.findIndex((x) => x.term.toLowerCase() === t.term.toLowerCase()) === i).sort((a, b) => a.term.localeCompare(b.term))
const Glossary = () => <div className="stack"><p>Every new word from the lessons, in plain language.</p><ul className="list">{WORDS.map((t) => <li key={t.term}><h2 className="term">{t.term}</h2><p>{t.meaning}</p><p className="small"><a href={`#/lesson/${t.l.id}`}>{t.l.title}</a></p></li>)}</ul></div>

/** Ignores accents and tone marks, so “imo” finds “ìmọ̀”. */
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’‘]/g, "'").replace(/\*/g, '').toLowerCase()
export function Search() {
  const [q, set] = useState(''), [texts, setTexts] = useState<Map<string, string>>()
  // Searching looks inside every lesson, so they are all fetched here. One that can't be fetched is left out and mentioned.
  useEffect(() => { void Promise.allSettled(LESSONS.map(async (l) => [l.id, plain(lessonText(await readLesson(l.id)))] as const)).then((r) => setTexts(new Map(r.flatMap((x) => (x.status === 'fulfilled' ? [x.value] : []))))) }, [])
  const missing = texts && texts.size < LESSONS.length
  const notes = useAll('notes') ?? [], attempts = useAll('attempts') ?? []
  const n = plain(q.trim())
  const hit = (...s: string[]) => s.some((x) => plain(x).includes(n))
  const res = n.length < 2 || !texts ? [] : [
    ...LESSONS.filter((l) => texts.get(l.id)?.includes(n) ?? hit(l.title, l.question, l.why)).map((l) => ({ k: place(l), t: l.title, d: l.question, h: `#/lesson/${l.id}` })),
    ...EDITIONS.filter((e) => hit(e.title, e.body, e.subject, e.word.term)).map((e) => ({ k: 'Short piece', t: e.title, d: e.subject, h: `#/library/edition/${e.id}` })),
    ...SOURCES.filter((s) => hit(s.title, s.author, s.note)).map((s) => ({ k: 'Source', t: s.title, d: s.author, h: '#/library/sources' })),
    ...notes.filter((x) => hit(x.words, x.comment, x.source)).map((x) => ({ k: 'Something you wrote', t: x.words.slice(0, 90), d: x.source, h: '#/saved' })),
    ...attempts.filter((a) => a.text && hit(a.text)).map((a) => ({ k: 'Something you wrote', t: a.text.slice(0, 90), d: a.prompt.slice(0, 90), h: '#/saved' })),
  ]
  return (
    <div className="page stack">
      <h1>Search</h1>
      <div className="field"><label htmlFor="q">A word or an idea</label><input id="q" type="search" value={q} onChange={(e) => set(e.target.value)} /></div>
      {n.length > 1 && (texts ? <p role="status" className="soft">{res.length ? `${res.length} found` : 'Nothing found. Try a shorter word.'}{missing && ' Some lessons couldn’t be searched, because they haven’t been saved on this device yet.'}</p> : <p className="soft">Looking through the lessons…</p>)}
      {res.length > 0 && <ul className="list">{res.map((r, i) => <li key={i}><p className="soft small">{r.k}</p><a href={r.h}><strong>{r.t}</strong></a><p>{r.d}</p></li>)}</ul>}
    </div>
  )
}
