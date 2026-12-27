import type { ReactNode } from 'react'
import { lessonTitle } from '../lib/curriculum'
import { calibrate } from '../lib/calibration'
import { stamp } from '../lib/dates'
import { byDate, useAll, useApp } from '../lib/hooks'
import { MediaView, Mine } from '../ui/bits'

/** How many things an earlier version of the site let the reader write or record. */
export function useSaved() {
  const a = useAll('attempts'), d = useAll('drafts'), n = useAll('notes'), e = useAll('debates'), j = useAll('judgments'), r = useAll('reviews'), t = useAll('talks'), q = useAll('quizzes'), b = useAll('books')
  return a && d && n && e && j && r && t && q && b ? { attempts: byDate(a), drafts: d.filter((x) => (x.text && !x.id.startsWith('quiz/')) || x.mediaIds?.length), notes: byDate(n), debates: byDate(e), judgments: byDate(j), reviews: byDate(r), talks: byDate(t), quizzes: byDate(q), books: byDate(b) } : undefined
}

/** Read only. The site no longer asks for writing, but nothing that was saved is lost. */
export function Saved() {
  const { settings } = useApp(), s = useSaved()
  if (!s) return null
  const when = (iso: string) => <p className="soft small">{stamp(iso, settings.tz)}</p>
  const group = (title: string, list: ReactNode[]) => list.length > 0 && <section className="stack"><h2>{title}</h2><ul className="list">{list.map((x, i) => <li key={i} className="stack">{x}</li>)}</ul></section>
  const media = (ids: string[] = []) => ids.map((id) => <MediaView key={id} id={id} />)
  return (
    <div className="page stack-lg">
      <header className="stack"><h1>Things you saved before</h1><p className="prompt">{Object.values(s).some((x) => x.length) ? 'An earlier version of this site asked you to write and record. It doesn’t any more, but everything you saved is still here.' : 'There’s nothing here. This page keeps anything you wrote or recorded in an earlier version of the site.'}</p></header>
      {group('Answers', s.attempts.map((a) => <><p className="soft small">{lessonTitle(a.lessonId)}</p><p>{a.prompt}</p>{a.text && <Mine>{a.text}</Mine>}{media(a.mediaIds)}{when(a.createdAt)}</>))}
      {group('Unfinished answers', s.drafts.map((d) => <><p className="soft small">{lessonTitle(d.id.split('/')[0])}</p>{d.text && <Mine>{d.text}</Mine>}{media(d.mediaIds)}</>))}
      {group('Notes', s.notes.map((n) => <><Mine>{n.words}</Mine>{n.source && <p className="small">From {n.source}{n.place && `, ${n.place}`}</p>}{n.comment && <Mine>{n.comment}</Mine>}{n.links.map((k, i) => <p key={i} className="small"><em>{k.relation}</em> “{s.notes.find((x) => x.id === k.to)?.words.slice(0, 70) ?? 'a deleted note'}” because {k.why}</p>)}{when(n.createdAt)}</>))}
      {group('Judgments', s.judgments.map((j) => <><h3>{j.claim}</h3><p>{j.confidence}% sure</p>{j.reasons && <Mine>{j.reasons}</Mine>}{j.changeMind && <><p>What would change my mind</p><Mine>{j.changeMind}</Mine></>}{s.reviews.filter((r) => r.judgmentId === j.id).map((r) => <div key={r.id} className="stack"><p>Later, {r.confidence}% sure</p><Mine>{r.outcome}{'\n\n'}{r.reasoning}</Mine></div>)}{when(j.createdAt)}</>))}
      {group('Debates', s.debates.map((d) => <><h3>{d.claim}</h3>{d.turns.map((t, i) => <div key={i} className="stack"><p>{t.ask}</p><Mine>{t.reply}</Mine></div>)}<p>Where I ended, from {d.confidence}% to {d.finalConfidence}% sure</p><Mine>{d.final}</Mine>{when(d.createdAt)}</>))}
      {group('Talks', s.talks.map((t) => <><h3>{t.topic}</h3>{t.takes.map((k, i) => <div key={i} className="stack">{k.mediaId && <MediaView id={k.mediaId} />}{k.text && <Mine>{k.text}</Mine>}</div>)}{t.reflection && <Mine>{t.reflection}</Mine>}{when(t.createdAt)}</>))}
      {group('Confidence tests', s.quizzes.map((q) => { const r = calibrate(q.answers); return <><p>You were {Math.round(r.confidence)}% sure on average, and got {r.right} of {q.answers.length} right. You’d guessed {q.guess}.</p>{when(q.createdAt)}</> }))}
      {group('Books', s.books.map((b) => <p>{b.title}{b.author && `, ${b.author}`}{b.page > 0 && `. You were on page ${b.page}`}</p>))}
    </div>
  )
}
