import { useState } from 'react'
import { EDITIONS, LESSONS } from '../lib/curriculum'
import type { EditionT } from '../lib/content'
import { addDays, daysBetween, longDay } from '../lib/dates'
import { newId, now, save } from '../lib/db'
import { byDate, useAll, useApp } from '../lib/hooks'
import { dueToday } from '../lib/recall'
import { Prose } from '../ui/Prose'
import { Mine } from '../ui/bits'

export const editionFor = (start: string, day: string) => { const n = EDITIONS.length; return EDITIONS[((daysBetween(start, day) % n) + n) % n] }

export function Today() {
  const { settings, today } = useApp()
  const progress = useAll('progress'), attempts = useAll('attempts'), cards = useAll('cards')
  if (!progress || !attempts || !cards) return null
  const done = new Set(progress.filter((p) => p.completedAt).map((p) => p.id))
  const l = LESSONS.find((x) => !done.has(x.id))
  const open = l && progress.find((p) => p.id === l.id)
  const due = dueToday(cards, today)
  const said = l && byDate(attempts).filter((a) => a.lessonId !== l.id && a.text && LESSONS.find((x) => x.id === a.lessonId)?.week === l.week).at(0)
  // On the last day of a week the earlier answer has to stay hidden until the new one is saved.
  const quote = l && l.day < 7 && said ? said.text.split(/(?<=[.!?])\s/)[0].slice(0, 220) : ''
  const ed = editionFor(settings.startDate, today)
  const stale = attempts.length > 0 && (!settings.lastBackup || Date.now() - Date.parse(settings.lastBackup) > 14 * 864e5)
  return (
    <div className="today">
      <section className="lead">
        <p>{longDay(today)}</p>
        {l ? <>
          <h1 className="question">{l.question}</h1>
          <p className="prompt">{l.why}</p>
          <div className="row"><a className="button main" href={`#/lesson/${l.id}`}>{open?.done.length ? 'Continue where you stopped' : 'Begin'}</a><span className="soft">Week {l.week}, day {l.day}: {l.title}</span></div>
        </> : <>
          <h1 className="question">What would you now correct?</h1>
          <p className="prompt">You’ve finished Metacognition. Read your first answer beside your last one, and keep up your recall. The next course hasn’t been written yet.</p>
          <div className="row"><a className="button main" href="#/portfolio">Open your portfolio</a></div>
        </>}
      </section>
      <div className="cols">
        <section className="stack">
          <h2>Recall</h2>
          {due.length ? <><p className="prompt">{due[0].prompt}</p><p><a className="button" href="#/practice/recall">{due.length === 1 ? 'Answer it' : `Answer ${due.length} questions`}</a></p></>
            : <p>{cards.length ? 'Nothing is due today.' : 'Questions from finished lessons come back here, first after a day and then at longer gaps.'}</p>}
          {quote && said && <><h2 style={{ marginTop: '2.5rem' }}>Earlier this week you wrote</h2><Mine>{quote}</Mine><p className="small"><a href={`#/portfolio/work/${said.lessonId}`}>Read all of it</a></p></>}
        </section>
        <section className="stack">
          <h2>{ed.title}</h2>
          <p className="soft">A three-minute piece on {ed.subject.toLowerCase()}, from outside your current course.</p>
          <p className="prompt">{ed.body.trim().split('\n\n')[0].replace(/\*/g, '')}</p>
          <p><a className="button" href={`#/library/edition/${ed.id}`}>Read the piece</a></p>
        </section>
      </div>
      {stale && <p className="soft">Your work lives only in this browser. <a href="#/settings/backup">Download a backup</a> so that you can’t lose it.</p>}
    </div>
  )
}

export function Edition({ e }: { e: EditionT }) {
  const { today, say } = useApp()
  const [reply, setReply] = useState('')
  const keep = async (words: string, comment: string, kind: 'thought' | 'question') => save('notes', { id: newId(), kind, words, comment, source: `Athenaeum: ${e.title}`, place: '', links: [], createdAt: now(), updatedAt: now() })
  return (
    <article className="narrow stack">
      <p className="small"><a href="#/library/editions">All short pieces</a></p>
      <h1>{e.title}</h1>
      <p className="soft">{e.subject}. An original lesson from the library, not news.</p>
      <Prose text={e.body} />
      <dl><dt>{e.word.term}</dt><dd>{e.word.meaning}</dd></dl>
      <p className="prompt"><strong>Carry this through the day:</strong> {e.carry}</p>
      <section className="stack" style={{ marginTop: '2.5rem' }}>
        <h2>Challenge it</h2>
        <p className="prompt">{e.challenge}</p>
        <div className="field"><label htmlFor="reply">Your reply</label><textarea id="reply" value={reply} onChange={(x) => setReply(x.target.value)} /></div>
        <div className="row">
          <button type="button" className="main" disabled={!reply.trim()} onClick={() => void keep(reply.trim(), `In reply to: ${e.challenge}`, 'thought').then(() => { setReply(''); say('Saved to your commonplace book') })}>Save my reply</button>
          <button type="button" onClick={() => void save('cards', { id: `edition/${e.id}`, lessonId: `edition/${e.id}`, prompt: `From “${e.title}”: ${e.challenge}`, answer: `The idea to rebuild: ${e.word.term}. ${e.word.meaning}`, kind: 'recall', stage: 1, due: addDays(today, 7), createdAt: now(), updatedAt: now() }).then(() => say('This will come back in seven days'))}>Ask me again in a week</button>
        </div>
      </section>
      {e.source && <p className="small"><a href={e.source} target="_blank" rel="noreferrer">Read more about this subject on Wikipedia</a></p>}
    </article>
  )
}
