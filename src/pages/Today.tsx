import { useState } from 'react'
import { courseOf, EDITIONS, LESSONS, lessonTitle } from '../lib/curriculum'
import type { EditionT } from '../lib/content'
import { daysBetween, longDay } from '../lib/dates'
import { newId, now, once, save } from '../lib/db'
import { useAll, useApp } from '../lib/hooks'
import { answer, dueToday, type Card } from '../lib/recall'
import { inline, Prose } from '../ui/Prose'
import { Words } from '../ui/bits'
import { StartAgain } from '../ui/StartAgain'

export const editionFor = (day: string) => EDITIONS[daysBetween('2026-01-01', day) % EDITIONS.length] ?? EDITIONS[0]

export function Today() {
  const { today } = useApp()
  const progress = useAll('progress'), cards = useAll('cards')
  if (!progress || !cards) return null
  const done = new Set(progress.filter((p) => p.completedAt).map((p) => p.id))
  const l = LESSONS.find((x) => !done.has(x.id))
  const started = l && (progress.find((p) => p.id === l.id)?.step ?? 0) > 0
  const due = dueToday(cards, today), ed = editionFor(today)
  return (
    <div className="today">
      <section className="lead">
        <p>{longDay(today)}</p>
        {l ? <>
          <h1 className="question">{l.question}</h1>
          <p className="prompt">{l.why}</p>
          <div className="row"><a className="button main" href={`#/lesson/${l.id}`}>{started ? 'Carry on reading' : 'Read today’s lesson'}</a><span className="soft">{courseOf(l.id).title}. Week {l.week}, day {l.day}. About {l.minutes} minutes.</span></div>
          {!done.size && !started && <p className="soft">There’s one lesson for each day. Everything is here to read, and there’s nothing to fill in.</p>}
        </> : <>
          <h1 className="question">You’ve read every lesson</h1>
          <p className="prompt">The next subject hasn’t been written yet. Until then, open an old lesson, look only at its question, and see what comes back to you before you read.</p>
          <div className="row"><a className="button main" href="#/courses">See all the courses</a></div>
        </>}
        <StartAgain progress={progress} />
      </section>
      <div className={due.length ? 'cols' : undefined}>
        {due.length > 0 && <Remember key={due[0].id} c={due[0]} left={due.length} />}
        <section className="stack">
          <h2>{ed.title}</h2>
          <p className="soft">A short piece on {ed.subject.toLowerCase()}, about three minutes.</p>
          <p className="prompt">{inline(ed.body.trim().split('\n\n')[0].replace(/\s+/g, ' '))}</p>
          <p><a className="button" href={`#/library/edition/${ed.id}`}>Read the piece</a></p>
        </section>
      </div>
    </div>
  )
}

/** One question from a finished lesson. The reader thinks, looks, and says which it was. */
function Remember({ c, left }: { c: Card; left: number }) {
  const { settings, today } = useApp()
  const [open, setOpen] = useState(false)
  const finish = (verdict: 'explained' | 'missed') => void once(async () => {
    await save('recallLog', { id: newId(), cardId: c.id, lessonId: c.lessonId, verdict, text: '', day: today, createdAt: now() }, true)
    await save('cards', answer(c, verdict, today, settings.intervals))
  })
  return (
    <section className="stack">
      <h2>Do you remember?</h2>
      <p className="soft">{lessonTitle(c.lessonId)}{left > 1 && `. ${left} questions today`}</p>
      <p className="prompt">{c.prompt}</p>
      {!open ? <p><button type="button" onClick={() => setOpen(true)}>Show the answer</button></p>
        : <><p className="prompt" role="status">{c.answer}</p><div className="row"><button type="button" onClick={() => finish('explained')}>I remembered</button><button type="button" onClick={() => finish('missed')}>I’d forgotten</button></div></>}
    </section>
  )
}

export const Edition = ({ e }: { e: EditionT }) => (
  <article className="notes">
    <header><p className="soft">{e.subject}. About three minutes to read.</p><h1>{e.title}</h1></header>
    <Prose text={e.body} />
    <section><h2>Something to think about</h2><Prose text={`${e.challenge}\n\n**Carry this through the day:** ${e.carry}`} /></section>
    <section><h2>A word to keep</h2><Words list={[e.word]} /></section>
    <footer>{e.source && <a href={e.source} target="_blank" rel="noreferrer">Read more about this on Wikipedia</a>}<a href="#/library/pieces">All the short pieces</a></footer>
  </article>
)
