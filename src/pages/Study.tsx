import { BOOK, COURSE, PROGRAMME, WEEKS } from '../lib/curriculum'
import { longDay } from '../lib/dates'
import { useAll, useApp } from '../lib/hooks'
import { SourceLine } from '../ui/bits'

export function Study() {
  const progress = useAll('progress')
  if (!progress) return null
  const by = new Map(progress.map((p) => [p.id, p]))
  return (
    <div className="stack-lg">
      <header className="stack"><h1>{COURSE.title}</h1><p className="prompt">{COURSE.about}</p></header>
      {WEEKS.map((w) => (
        <section key={w.week} className="stack">
          <h2>Week {w.week}. {w.question}</h2>
          <p className="soft">{w.faculty}, connected to {w.connects}</p>
          <ol className="list">{w.lessons.map((l) => {
            const p = by.get(l.id)
            return <li key={l.id} className="day"><span className="soft">Day {l.day}</span><a href={`#/lesson/${l.id}`}><strong>{l.title}</strong></a><span className="soft">{p?.completedAt ? 'Finished' : p?.done.length ? 'Started' : ''}</span></li>
          })}</ol>
        </section>
      ))}
      <section className="stack">
        <h2>The book for this course</h2>
        <SourceLine id={BOOK.id} />
        <ul>{COURSE.book.plan.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>
      <p><a className="button" href="#/study/programme">See all 20 subjects</a></p>
    </div>
  )
}

export function Programme() {
  const { settings } = useApp()
  return (
    <div className="stack-lg">
      <header className="stack"><p className="small"><a href="#/study">Back to Metacognition</a></p><h1>All 20 subjects</h1>
        <p className="prompt">Four terms, three weeks for each subject, and a review week after each term. That’s 64 weeks of study, or about 18 months with breaks. Go faster or slower as you like; nothing expires.</p>
        <p className="soft">Your start date is {longDay(settings.startDate)}. Only Metacognition has lessons so far. The others are outlines.</p></header>
      {PROGRAMME.terms.map((t, i) => (
        <section key={t.id} className="stack">
          <h2>Term {i + 1}. {t.title}</h2>
          <p className="prompt">{t.question}</p>
          <p>Alongside: {t.alongside.charAt(0).toLowerCase() + t.alongside.slice(1)}.</p>
          <ul className="list">{t.subjects.map((s) => (
            <li key={s.id}><div className="row between"><h3>{s.id === COURSE.id ? <a href="#/study">{s.title}</a> : s.title}</h3><span className="soft">{s.id === COURSE.id ? 'Ready to study' : 'Outline only'}</span></div>
              <p style={{ marginTop: '.25rem' }}>{s.question}</p>
              <p className="soft small" style={{ marginTop: '.25rem' }}>You’ll produce: {s.work.charAt(0).toLowerCase() + s.work.slice(1)}. Book: {s.book}.</p></li>
          ))}</ul>
        </section>
      ))}
      <section className="stack"><h2>After that</h2><p className="prompt">{PROGRAMME.after}</p></section>
    </div>
  )
}
