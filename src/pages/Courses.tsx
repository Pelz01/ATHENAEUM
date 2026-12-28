import { COURSES, LESSONS, PROGRAMME, type CourseT } from '../lib/curriculum'
import type { Progress } from '../lib/db'
import { useAll } from '../lib/hooks'
import { SourceLine } from '../ui/bits'
import { StartAgain } from '../ui/StartAgain'

const count = PROGRAMME.terms.flatMap((t) => t.subjects).length

/** Every subject in one place: group, then subject, then week, then lesson. */
export function Courses() {
  const progress = useAll('progress')
  if (!progress) return null
  const done = new Set(progress.filter((p) => p.completedAt).map((p) => p.id))
  const now = LESSONS.find((l) => !done.has(l.id)) // the subject being read stands open
  return (
    <div className="page stack-lg">
      <header className="stack">
        <h1>Courses</h1>
        <p className="prompt">There are {count} subjects in {PROGRAMME.terms.length} groups, with three weeks for each subject. Open a subject to see its weeks, and a week to see its lessons.</p>
        <StartAgain progress={progress} />
      </header>
      {PROGRAMME.terms.map((t) => (
        <section key={t.id}>
          <h2>{t.title}</h2>
          <p className="soft">{t.question}</p>
          <div className="tree">{t.subjects.map((s) => { const c = COURSES.find((x) => x.id === s.id); return c ? <Written key={s.id} c={c} open={!!now && c.lessons.includes(now)} progress={progress} /> : (
            <details key={s.id}>
              <summary><h3>{s.title}</h3><span className="soft">Coming later</span></summary>
              <div className="stack inside"><p className="prompt">{s.question}</p><p className="soft">The lessons aren’t written yet. If you’d like to begin now, read {s.book}.</p></div>
            </details>
          ) })}</div>
        </section>
      ))}
      <section className="stack"><h2>After that</h2><p className="prompt">{PROGRAMME.after}</p></section>
    </div>
  )
}

/** A subject that can be read now. It opens at the week the reader has reached. */
function Written({ c, open, progress }: { c: CourseT; open: boolean; progress: Progress[] }) {
  const by = new Map(progress.map((p) => [p.id, p])), read = (l: { id: string }) => !!by.get(l.id)?.completedAt
  const next = c.lessons.find((l) => !read(l)) ?? c.lessons[0], done = c.lessons.filter(read).length
  const hours = Math.round(c.lessons.reduce((n, l) => n + l.minutes, 0) / 60)
  return (
    <details open={open}>
      <summary><h3>{c.title}</h3><span className="soft">{done ? `${done} of ${c.lessons.length} read` : 'Ready to read'}</span></summary>
      <div className="stack inside">
        <p className="prompt">{c.about}</p>
        <p className="soft">{c.weeks.length} weeks, {c.lessons.length} lessons, about {hours} hours of reading.</p>
        <div className="tree">{c.weeks.map((w) => {
          const lessons = c.lessons.filter((l) => l.week === w.week)
          return (
            <details key={w.week} open={w.week === next.week}>
              <summary><h4>Week {w.week}. {w.title}</h4><span className="soft">{lessons.filter(read).length} of {lessons.length}</span></summary>
              <div className="inside">
                <p className="soft">{w.question}</p>
                <ol className="list">{lessons.map((l) => (
                  <li key={l.id} className="lesson"><a href={`#/lesson/${l.id}`}>{l.day}. {l.title}</a><span className="soft">{read(l) ? 'Read' : by.get(l.id)?.step ? 'Started' : `${l.minutes} min`}</span></li>
                ))}</ol>
              </div>
            </details>
          )
        })}</div>
        <h4>If you want a book beside it</h4>
        <SourceLine id={c.book.id} />
        <p className="soft">The lessons are complete without it. If you do read it, take a third each week.</p>
      </div>
    </details>
  )
}
