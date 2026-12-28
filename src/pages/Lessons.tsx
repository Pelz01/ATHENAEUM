import { BOOK, COURSE, LESSONS, PROGRAMME } from '../lib/curriculum'
import { useAll } from '../lib/hooks'
import { SourceLine } from '../ui/bits'
import { StartAgain } from '../ui/StartAgain'

export function Lessons() {
  const progress = useAll('progress')
  if (!progress) return null
  const by = new Map(progress.map((p) => [p.id, p]))
  return (
    <div className="page stack-lg">
      <header className="stack"><h1>{COURSE.title}</h1><p className="prompt">{COURSE.about}</p><StartAgain progress={progress} /></header>
      {COURSE.weeks.map((w) => (
        <section key={w.week} className="stack">
          <h2>Week {w.week}. {w.question}</h2>
          <ol className="list">{LESSONS.filter((l) => l.week === w.week).map((l) => {
            const p = by.get(l.id)
            return <li key={l.id} className="day"><span className="soft">Day {l.day}</span><a href={`#/lesson/${l.id}`}><strong>{l.title}</strong></a><span className="soft">{p?.completedAt ? 'Finished' : p?.step ? 'Started' : `${l.minutes} min`}</span></li>
          })}</ol>
        </section>
      ))}
      <section className="stack">
        <h2>If you want a book beside it</h2>
        <SourceLine id={BOOK.id} />
        <p>The lessons are complete without it. If you do read it, take a third each week.</p>
      </section>
      <p><a className="button" href="#/subjects">See all 20 subjects</a></p>
    </div>
  )
}

export function Subjects() {
  return (
    <div className="page stack-lg">
      <header className="stack"><h1>All 20 subjects</h1>
        <p className="prompt">There are four terms, with three weeks for each subject. That’s about 18 months with breaks. Go faster or slower as you like.</p>
        <p className="soft">Only Metacognition has lessons so far. The others are outlines.</p></header>
      {PROGRAMME.terms.map((t, i) => (
        <section key={t.id} className="stack">
          <h2>Term {i + 1}. {t.title}</h2>
          <p className="prompt">{t.question}</p>
          <ul className="list">{t.subjects.map((s) => (
            <li key={s.id}><h3>{s.id === COURSE.id ? <a href="#/lessons">{s.title}</a> : s.title}</h3>
              <p style={{ marginTop: '.25rem' }}>{s.question}</p>
              <p className="soft small" style={{ marginTop: '.25rem' }}>Book: {s.book}</p></li>
          ))}</ul>
          <p className="soft">Alongside: {t.alongside.charAt(0).toLowerCase() + t.alongside.slice(1)}.</p>
        </section>
      ))}
      <section className="stack"><h2>After that</h2><p className="prompt">{PROGRAMME.after}</p></section>
    </div>
  )
}
