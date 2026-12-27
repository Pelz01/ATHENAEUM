import { useState } from 'react'
import { BOOK, EDITIONS, LESSONS, SOURCES, lessonTitle } from '../lib/curriculum'
import { newId, now, once, remove, save, type Note } from '../lib/db'
import { byDate, useAll, useApp } from '../lib/hooks'
import { stamp } from '../lib/dates'
import { Mine, SourceLine } from '../ui/bits'
import { Edition } from './Today'

const Tabs = ({ on }: { on: string }) => <nav className="tabs" aria-label="Library">{[['notes', 'Commonplace book'], ['books', 'My books'], ['sources', 'Sources'], ['editions', 'Short pieces'], ['search', 'Search']].map(([k, t]) => <a key={k} href={`#/library/${k}`} aria-current={on === k ? 'page' : undefined}>{t}</a>)}</nav>

export function Library({ view = 'notes', id }: { view?: string; id?: string }) {
  if (view === 'edition') { const e = EDITIONS.find((x) => x.id === id); if (e) return <Edition e={e} /> }
  const on = ['books', 'sources', 'editions', 'search'].includes(view) ? view : 'notes'
  return (
    <div className="stack" style={{ maxWidth: '50rem' }}>
      <h1>Library</h1><Tabs on={on} />
      <div style={{ paddingTop: '1.5rem' }}>{on === 'notes' ? <Notes /> : on === 'books' ? <Books /> : on === 'sources' ? <div className="stack"><p>Everything the course relies on. Links open the original.</p><ul className="list">{SOURCES.map((s) => <li key={s.id}><SourceLine id={s.id} /></li>)}</ul></div> : on === 'editions' ? <Editions /> : <Search />}</div>
    </div>
  )
}

const Editions = () => <div className="stack"><p>One appears on your Today page each day. They’re original lessons, not news.</p><ul className="list">{EDITIONS.map((e) => <li key={e.id}><a href={`#/library/edition/${e.id}`}><strong>{e.title}</strong></a><p className="soft">{e.subject}</p></li>)}</ul></div>

const KINDS = { thought: 'A thought of mine', quotation: 'A quotation', question: 'A question', observation: 'An observation' }
const RELATIONS = ['supports', 'contradicts', 'illustrates', 'depends on', 'reminds me of']

function Notes() {
  const { say } = useApp()
  const notes = useAll('notes')
  const empty = { kind: 'thought' as Note['kind'], words: '', comment: '', source: '', place: '' }
  const [f, set] = useState(empty)
  if (!notes) return null
  const list = byDate(notes).reverse()
  return (
    <div className="stack-lg">
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!f.words.trim()) return; void once(() => save('notes', { id: newId(), ...f, words: f.words.trim(), links: [], createdAt: now(), updatedAt: now() }).then(() => { set((c) => (c === f ? empty : c)); say('Saved') })) }}>
        <div className="field"><label htmlFor="kind">What is it?</label><select id="kind" value={f.kind} onChange={(e) => set({ ...f, kind: e.target.value as Note['kind'] })}>{Object.entries(KINDS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
        <div className="field"><label htmlFor="words">{f.kind === 'quotation' ? 'The exact words' : 'Write it down'}</label><textarea id="words" className="short" value={f.words} onChange={(e) => set({ ...f, words: e.target.value })} /></div>
        <details open={f.kind === 'quotation' || undefined}><summary>Add a source or a comment</summary><div className="stack">
          <div className="field"><label htmlFor="src">Source</label><input id="src" value={f.source} onChange={(e) => set({ ...f, source: e.target.value })} /></div>
          <div className="field"><label htmlFor="place">Page or place in it</label><input id="place" value={f.place} onChange={(e) => set({ ...f, place: e.target.value })} /></div>
          <div className="field"><label htmlFor="comment">What I make of it</label><textarea id="comment" className="short" value={f.comment} onChange={(e) => set({ ...f, comment: e.target.value })} /></div>
        </div></details>
        <button className="main" disabled={!f.words.trim()}>Save</button>
      </form>
      {list.length > 0 && <ul className="list">{list.map((n) => <li key={n.id}><NoteView n={n} all={list} /></li>)}</ul>}
    </div>
  )
}

function NoteView({ n, all }: { n: Note; all: Note[] }) {
  const { settings } = useApp()
  const [linking, setLinking] = useState(false)
  const [sure, setSure] = useState(false)
  const [l, setL] = useState({ to: '', relation: RELATIONS[0], why: '' })
  const short = (id: string) => { const x = all.find((y) => y.id === id); return x ? x.words.slice(0, 70) + (x.words.length > 70 ? '…' : '') : 'a deleted entry' }
  return (
    <div className="stack">
      <p className="soft small">{KINDS[n.kind]}, {stamp(n.createdAt, settings.tz)}</p>
      {n.kind === 'quotation' ? <p className="prompt">“{n.words}”</p> : <Mine>{n.words}</Mine>}
      {n.source && <p className="small">From {n.source}{n.place && `, ${n.place}`}</p>}
      {n.comment && <Mine>{n.comment}</Mine>}
      {n.links.map((k, i) => <p key={i} className="small"><em>{k.relation}</em> “{short(k.to)}” because {k.why}</p>)}
      {linking ? (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); void save('notes', { ...n, links: [...n.links, l], updatedAt: now() }).then(() => setLinking(false)) }}>
          <div className="field"><label htmlFor={`r${n.id}`}>This entry</label><select id={`r${n.id}`} value={l.relation} onChange={(e) => setL({ ...l, relation: e.target.value })}>{RELATIONS.map((r) => <option key={r}>{r}</option>)}</select></div>
          <div className="field"><label htmlFor={`t${n.id}`}>which entry?</label><select id={`t${n.id}`} value={l.to} onChange={(e) => setL({ ...l, to: e.target.value })}><option value="" disabled>Choose</option>{all.filter((x) => x.id !== n.id).map((x) => <option key={x.id} value={x.id}>{short(x.id)}</option>)}</select></div>
          <div className="field"><label htmlFor={`w${n.id}`}>Because</label><input id={`w${n.id}`} value={l.why} onChange={(e) => setL({ ...l, why: e.target.value })} /></div>
          <div className="row"><button className="main" disabled={!l.to || !l.why.trim()}>Save the connection</button><button type="button" onClick={() => setLinking(false)}>Cancel</button></div>
        </form>
      ) : <div className="row small">{all.length > 1 && <button type="button" className="link" onClick={() => setLinking(true)}>Connect to another entry</button>}
        {sure ? <><span>Delete this for good?</span><button type="button" className="link" onClick={() => void remove('notes', n.id)}>Delete</button><button type="button" className="link" onClick={() => setSure(false)}>Keep it</button></> : <button type="button" className="link soft" onClick={() => setSure(true)}>Delete</button>}</div>}
    </div>
  )
}

function Books() {
  const books = useAll('books')
  const [f, set] = useState({ title: '', author: '', pages: '' })
  if (!books) return null
  const add = (title: string, author: string, pages: number) => save('books', { id: newId(), title, author, pages, page: 0, createdAt: now(), updatedAt: now() })
  return (
    <div className="stack-lg">
      {!books.some((b) => b.title === BOOK.title) && <p>This course goes with <em>{BOOK.title}</em> by {BOOK.author}. <button type="button" className="link" onClick={() => void once(() => add(BOOK.title, BOOK.author, 304))}>Add it to my books</button></p>}
      {books.length > 0 && <ul className="list">{byDate(books).map((b) => (
        <li key={b.id} className="stack"><div><h3>{b.title}</h3><p className="soft">{b.author}</p></div>
          <div className="row"><label htmlFor={b.id}>I’m on page</label><input id={b.id} type="number" min={0} max={b.pages || undefined} style={{ width: '6.5rem' }} value={b.page} onChange={(e) => void save('books', { ...b, page: Math.max(0, Math.min(+e.target.value || 0, b.pages || 1e5)), updatedAt: now() })} />{b.pages > 0 && <span className="soft">of {b.pages}</span>}<button type="button" className="link soft" onClick={() => void remove('books', b.id)}>Remove</button></div></li>
      ))}</ul>}
      <form className="stack" onSubmit={(e) => { e.preventDefault(); if (f.title.trim()) void once(() => add(f.title.trim(), f.author.trim(), Math.max(0, +f.pages || 0)).then(() => set((c) => (c === f ? { title: '', author: '', pages: '' } : c)))) }}>
        <h2>Add a book</h2>
        <div className="field"><label htmlFor="bt">Title</label><input id="bt" value={f.title} onChange={(e) => set({ ...f, title: e.target.value })} /></div>
        <div className="field"><label htmlFor="ba">Author</label><input id="ba" value={f.author} onChange={(e) => set({ ...f, author: e.target.value })} /></div>
        <div className="field"><label htmlFor="bp">Number of pages</label><input id="bp" inputMode="numeric" value={f.pages} onChange={(e) => set({ ...f, pages: e.target.value })} /></div>
        <button className="main" disabled={!f.title.trim()}>Add this book</button>
      </form>
      <p className="soft">Keep quotations and page notes in your <a href="#/library/notes">commonplace book</a>.</p>
    </div>
  )
}

/** Ignores accents and tone marks, so “imo” finds “ìmọ̀”. */
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
function Search() {
  const [q, set] = useState('')
  const notes = useAll('notes') ?? [], attempts = useAll('attempts') ?? [], progress = useAll('progress') ?? []
  const n = plain(q.trim())
  const hit = (...s: string[]) => n.length > 1 && s.some((x) => plain(x).includes(n))
  // An unfinished day 7 hides your earlier answer, and search shouldn't give it away.
  const sealed = (lessonId: string) => { const l = LESSONS.find((x) => x.id === lessonId); if (!l) return false; const last = LESSONS.find((x) => x.week === l.week && x.day === 7)!; const p = progress.find((x) => x.id === last.id); return !!p && !p.completedAt }
  const res = n.length < 2 ? [] : [
    ...LESSONS.filter((l) => hit(l.title, l.question, l.why, ...l.steps.map((s) => s.title + ('body' in s ? s.body : '')), ...l.terms.map((t) => t.term))).map((l) => ({ k: 'Lesson', t: l.title, d: l.question, h: `#/lesson/${l.id}` })),
    ...EDITIONS.filter((e) => hit(e.title, e.body, e.subject, e.word.term)).map((e) => ({ k: 'Short piece', t: e.title, d: e.subject, h: `#/library/edition/${e.id}` })),
    ...SOURCES.filter((s) => hit(s.title, s.author, s.note)).map((s) => ({ k: 'Source', t: s.title, d: s.author, h: '#/library/sources' })),
    ...notes.filter((x) => hit(x.words, x.comment, x.source)).map((x) => ({ k: 'Your note', t: x.words.slice(0, 90), d: x.source, h: '#/library/notes' })),
    ...attempts.filter((a) => !sealed(a.lessonId) && hit(a.text)).map((a) => ({ k: 'Your answer', t: a.text.slice(0, 90), d: lessonTitle(a.lessonId), h: `#/portfolio/work/${a.lessonId}` })),
  ]
  return (
    <div className="stack">
      <div className="field"><label htmlFor="q">Search lessons, pieces, sources and your own work</label><input id="q" type="search" value={q} onChange={(e) => set(e.target.value)} /></div>
      {n.length > 1 && <p role="status" className="soft">{res.length ? `${res.length} found` : 'Nothing found. Try a shorter word.'}</p>}
      <ul className="list">{res.map((r, i) => <li key={i}><p className="soft small">{r.k}</p><a href={r.h}><strong>{r.t}</strong></a><p>{r.d}</p></li>)}</ul>
    </div>
  )
}
