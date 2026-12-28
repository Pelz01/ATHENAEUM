import { useEffect, useRef } from 'react'
import { LESSONS } from '../lib/curriculum'
import type { LessonT } from '../lib/content'
import { addDays } from '../lib/dates'
import { get, now, once, save, type Progress } from '../lib/db'
import { go, useAll, useApp } from '../lib/hooks'
import { FIGURES } from '../ui/Figures'
import { inline, Prose } from '../ui/Prose'
import { Sources, Words } from '../ui/bits'

const blank = (id: string): Progress => ({ id, step: 0, done: [], revealed: [], readingMode: false, startedAt: now(), updatedAt: now() })

export function Lesson({ id }: { id: string }) {
  const l = LESSONS.find((x) => x.id === id), progress = useAll('progress')
  if (!l) return <div className="narrow stack"><h1>That lesson isn’t here</h1><p><a href="#/lessons">See all the lessons</a></p></div>
  if (!progress) return null
  return <Notes key={l.id} l={l} p={progress.find((x) => x.id === l.id) ?? blank(l.id)} />
}

/** A lesson as notes to read from top to bottom. It never asks for anything to be typed. */
function Notes({ l, p }: { l: LessonT; p: Progress }) {
  const { settings, today } = useApp()
  const head = useRef<HTMLHeadingElement>(null), page = useRef<HTMLElement>(null)
  const left = useRef(p.completedAt ? 0 : Math.min(p.step, l.parts.length - 1)).current // where the reader stopped last time
  useEffect(() => { window.scrollTo(0, 0); head.current?.focus({ preventScroll: true }) }, [])
  // Remembers the section being read, so a long lesson can be picked up again.
  useEffect(() => {
    if (p.completedAt) return
    let at = left, timer: ReturnType<typeof setTimeout>
    const look = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        const n = [...(page.current?.querySelectorAll('.part') ?? [])].filter((x) => x.getBoundingClientRect().top < innerHeight / 2).length - 1
        if (n < 1 || n === at) return
        at = n
        void get('progress', l.id).then(async (q) => { if (!q?.completedAt) await save('progress', { ...(q ?? p), step: n, updatedAt: now() }, true) })
      }, 400)
    }
    addEventListener('scroll', look, { passive: true })
    return () => { clearTimeout(timer); removeEventListener('scroll', look) }
  }, [l.id, !!p.completedAt])
  const jump = (i: number) => { const h = page.current?.querySelectorAll<HTMLElement>('.part h2')[i]; h?.scrollIntoView(); h?.focus({ preventScroll: true }) }

  const next = LESSONS[LESSONS.indexOf(l) + 1]
  const finish = () => once(async () => {
    if (!p.completedAt) {
      for (const [i, r] of l.recall.entries()) {
        const id = `${l.id}/${i}`
        if (!(await get('cards', id))) await save('cards', { id, lessonId: l.id, ...r, kind: 'recall', stage: -1, due: addDays(today, settings.intervals[0]), createdAt: now(), updatedAt: now() }, true)
      }
      await save('progress', { ...((await get('progress', l.id)) ?? p), completedAt: now(), updatedAt: now() })
    }
    go(next ? `lesson/${next.id}` : 'today')
  })
  return (
    <article className="notes" ref={page}>
      <header>
        <p className="soft">Week {l.week}, day {l.day}. About {l.minutes} minutes to read.</p>
        <h1 ref={head} tabIndex={-1}>{l.question}</h1>
        <Prose text={l.why} />
        {left > 0 && <p className="resume"><button type="button" onClick={() => jump(left)}>Go back to where you stopped</button> <span className="soft">{l.parts[left].title}</span></p>}
      </header>
      {l.parts.map((x) => (
        <section key={x.title} className="part">
          <h2 tabIndex={-1}>{x.title}</h2>
          <Prose text={x.body} />
          {x.table && <Table t={x.table} />}
          {x.figure && FIGURES[x.figure]}
          {x.after && <Prose text={x.after} />}
        </section>
      ))}
      <section><h2>In short</h2><ul className="prose">{l.plain.map((x) => <li key={x}>{inline(x)}</li>)}</ul></section>
      <section><h2>{l.terms.length > 1 ? 'Words from this lesson' : 'A word from this lesson'}</h2><Words list={l.terms} /></section>
      <section>
        <h2>Check yourself</h2>
        <div className="prose"><p>Think of your answer first, then open each one. You can skip these.</p></div>
        <div className="asks">{l.questions.map((x) => <details key={x.q}><summary>{x.q}</summary><Prose text={x.a} /></details>)}</div>
      </section>
      <footer>
        <button type="button" className="main" onClick={() => void finish()}>{next ? 'Next lesson' : 'Finish the course'}</button>
        <Sources ids={l.sources} />
      </footer>
    </article>
  )
}

/** On a phone, a table with a lot to read turns each row into a small block. Small tables keep their columns. */
const wordy = (t: { columns: string[]; rows: string[][] }) => t.columns.length > 3 || (t.columns.length === 3 && t.rows.flat().some((c) => c.length > 45))
const Table = ({ t }: { t: NonNullable<LessonT['parts'][number]['table']> }) => (
  <figure><table className={wordy(t) ? 'fold' : undefined}>
    <thead><tr>{t.columns.map((c, i) => (c ? <th key={i} scope="col">{inline(c)}</th> : <td key={i} />))}</tr></thead>
    <tbody>{t.rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j ? <td key={j}>{wordy(t) && <span className="label" aria-hidden>{t.columns[j]}</span>}{inline(c)}</td> : <th key={j} scope="row">{inline(c)}</th>))}</tr>)}</tbody>
  </table></figure>
)
