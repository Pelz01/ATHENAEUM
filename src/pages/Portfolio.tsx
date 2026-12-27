import { useState } from 'react'
import { LESSONS, lessonTitle, lesson as find } from '../lib/curriculum'
import { addDays, longDay, stamp } from '../lib/dates'
import { newId, now, save } from '../lib/db'
import { byDate, useAll, useApp } from '../lib/hooks'
import { AttemptView, Mine, Scale } from '../ui/bits'
import { CalibrationResult } from '../ui/Calibration'

const VIEWS = [['', 'Then and now'], ['work', 'All my work'], ['judgments', 'Judgments'], ['debates', 'Debates and talks'], ['record', 'Record']]
export function Portfolio({ view = '', id }: { view?: string; id?: string }) {
  const on = VIEWS.some(([k]) => k === view) ? view : ''
  return (
    <div className="stack" style={{ maxWidth: on === '' ? undefined : '50rem' }}>
      <h1>Portfolio</h1>
      <nav className="tabs" aria-label="Portfolio">{VIEWS.map(([k, t]) => <a key={k} href={`#/portfolio${k && `/${k}`}`} aria-current={on === k ? 'page' : undefined}>{t}</a>)}</nav>
      <div style={{ paddingTop: '1.5rem' }}>{on === '' ? <ThenNow /> : on === 'work' ? <Work id={id} /> : on === 'judgments' ? <Judgments /> : on === 'debates' ? <Spoken /> : <Record />}</div>
    </div>
  )
}

function ThenNow() {
  const attempts = useAll('attempts'), quizzes = useAll('quizzes')
  if (!attempts || !quizzes) return null
  const list = byDate(attempts)
  const pairs = LESSONS.flatMap((l) => l.steps.flatMap((s) => (s.type === 'compare' ? [{ l, s }] : [])))
    .map(({ l, s }) => ({ title: find(s.lesson)!.question, then: list.find((a) => a.lessonId === s.lesson && a.stepId === s.step), now: list.filter((a) => a.lessonId === l.id && a.stepId === s.now).at(-1) }))
    .filter((p) => p.then && p.now)
  const q = byDate(quizzes), one = q.filter((x) => x.set === 'one')[0], two = q.filter((x) => x.set === 'two').at(-1)
  if (!pairs.length && !one) return <p className="prompt">On the last day of each week you answer your first question again. The two answers will appear here, side by side.</p>
  return (
    <div className="stack-lg">
      {pairs.map((p) => <section key={p.title} className="stack"><h2>{p.title}</h2><p className="prompt">{p.then!.prompt}</p><div className="then-now"><AttemptView a={p.then!} heading="Then" /><AttemptView a={p.now!} heading="Now" /></div></section>)}
      {one && <section className="stack" style={{ maxWidth: '50rem' }}><h2>How well my confidence matches</h2><CalibrationResult quiz={two ?? one} against={two && one} /></section>}
    </div>
  )
}

function Work({ id }: { id?: string }) {
  const attempts = useAll('attempts'), checks = useAll('checks')
  if (!attempts || !checks) return null
  const groups = [{ id: 'baseline' }, ...LESSONS].map((l) => ({ l, a: byDate(attempts).filter((a) => a.lessonId === l.id) })).filter((g) => g.a.length)
  if (!groups.length) return <p className="prompt">Your saved answers will collect here, lesson by lesson.</p>
  return <div>{groups.map(({ l, a }) => (
    <details key={l.id} open={l.id === id || undefined}><summary>{l.id === 'baseline' ? 'Before the course' : lessonTitle(l.id)} ({a.length})</summary><div className="stack-lg">
      {a.map((x) => { const c = checks.find((k) => k.attemptId === x.id); return <div key={x.id} className="stack"><p className="prompt">{x.prompt}</p><AttemptView a={x} />{c && Object.keys(c.ratings).length > 0 && <div className="comment"><h3>My own assessment</h3><ul>{Object.entries(c.ratings).map(([k, v]) => <li key={k}>{k}: <strong>{v}</strong></li>)}</ul></div>}</div> })}
    </div></details>
  ))}</div>
}

function Judgments() {
  const { settings, today, say } = useApp()
  const js = useAll('judgments'), rs = useAll('reviews')
  const blank = { claim: '', reasons: '', changeMind: '', confidence: undefined as number | undefined, revisit: addDays(today, 30) }
  const [f, set] = useState(blank), [open, setOpen] = useState(false)
  if (!js || !rs) return null
  const ready = f.claim.trim() && f.changeMind.trim() && f.confidence != null && f.revisit > today
  return (
    <div className="stack-lg">
      <div className="stack"><p>Beliefs, predictions and decisions, kept as you first wrote them. When the date comes, judge the reasoning as well as the result.</p>
        {!open ? <button type="button" className="main" onClick={() => setOpen(true)}>Record a judgment</button> : (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); if (ready) void save('judgments', { id: newId(), claim: f.claim.trim(), reasons: f.reasons.trim(), changeMind: f.changeMind.trim(), confidence: f.confidence!, revisit: f.revisit, createdAt: now() }).then(() => { set(blank); setOpen(false); say('Judgment recorded') }) }}>
            <div className="field"><label htmlFor="jc">What I believe or predict</label><textarea id="jc" className="short" value={f.claim} onChange={(e) => set({ ...f, claim: e.target.value })} /></div>
            <div className="field"><label htmlFor="jr">My reasons</label><textarea id="jr" className="short" value={f.reasons} onChange={(e) => set({ ...f, reasons: e.target.value })} /></div>
            <div className="field"><label htmlFor="jm">What would change my mind</label><textarea id="jm" className="short" value={f.changeMind} onChange={(e) => set({ ...f, changeMind: e.target.value })} /></div>
            <Scale name="jconf" legend="How sure am I?" value={f.confidence} onChange={(confidence) => set({ ...f, confidence })} />
            <div className="field"><label htmlFor="jd">Look at this again on</label><input id="jd" type="date" min={addDays(today, 1)} value={f.revisit} onChange={(e) => set({ ...f, revisit: e.target.value })} /></div>
            <div className="row"><button className="main" disabled={!ready}>Record it</button><button type="button" onClick={() => setOpen(false)}>Cancel</button></div>
          </form>)}
      </div>
      {byDate(js).reverse().map((j) => (
        <section key={j.id} className="stack"><h2>{j.claim}</h2>
          <p className="soft small">{stamp(j.createdAt, settings.tz)}, {j.confidence}% sure. {j.revisit <= today ? 'Ready to look at again.' : `Look again on ${longDay(j.revisit)}.`}</p>
          {j.reasons && <><h3>My reasons</h3><Mine>{j.reasons}</Mine></>}{j.changeMind && <><h3>What would change my mind</h3><Mine>{j.changeMind}</Mine></>}
          {byDate(rs.filter((r) => r.judgmentId === j.id)).map((r) => <div key={r.id} className="comment"><h3>Reviewed {stamp(r.createdAt, settings.tz)}, now {r.confidence}% sure</h3><p>{r.outcome}</p><p>{r.reasoning}</p></div>)}
          <ReviewForm id={j.id} />
        </section>
      ))}
    </div>
  )
}
function ReviewForm({ id }: { id: string }) {
  const { say } = useApp()
  const [f, set] = useState({ outcome: '', reasoning: '', confidence: undefined as number | undefined })
  const ok = f.outcome.trim() && f.reasoning.trim() && f.confidence != null
  return <details><summary>Add a review</summary><form className="stack" onSubmit={(e) => { e.preventDefault(); if (ok) void save('reviews', { id: newId(), judgmentId: id, outcome: f.outcome.trim(), reasoning: f.reasoning.trim(), confidence: f.confidence!, createdAt: now() }).then(() => { set({ outcome: '', reasoning: '', confidence: undefined }); say('Review added') }) }}>
    <div className="field"><label htmlFor={`o${id}`}>What has happened</label><textarea id={`o${id}`} className="short" value={f.outcome} onChange={(e) => set({ ...f, outcome: e.target.value })} /></div>
    <div className="field"><label htmlFor={`g${id}`}>Was my reasoning good, whatever the result?</label><textarea id={`g${id}`} className="short" value={f.reasoning} onChange={(e) => set({ ...f, reasoning: e.target.value })} /></div>
    <Scale name={`c${id}`} legend="How sure am I now?" value={f.confidence} onChange={(confidence) => set({ ...f, confidence })} />
    <button className="main" disabled={!ok}>Add this review</button></form></details>
}

function Spoken() {
  const { settings } = useApp()
  const ds = useAll('debates'), ts = useAll('talks')
  if (!ds || !ts) return null
  if (!ds.length && !ts.length) return <p className="prompt">Debates and talks you finish will be kept here.</p>
  return (
    <div className="stack-lg">
      {ds.length > 0 && <section className="stack"><h2>Debates</h2><div>{byDate(ds).reverse().map((d) => <details key={d.id}><summary>{d.claim}</summary><div className="stack"><p className="soft small">{stamp(d.createdAt, settings.tz)}, from {d.confidence}% to {d.finalConfidence}% sure</p>{d.turns.map((t, i) => <div key={i} className="stack"><p>{t.ask}</p><Mine>{t.reply}</Mine></div>)}<h3>Where I ended</h3><Mine>{d.final}</Mine></div></details>)}</div></section>}
      {ts.length > 0 && <section className="stack"><h2>Talks</h2><ul className="list">{byDate(ts).reverse().map((t) => <li key={t.id}><a href={`#/practice/speak/${t.id}`}>{t.topic}</a><p className="soft small">{stamp(t.createdAt, settings.tz)}, {t.takes.length} {t.takes.length === 1 ? 'take' : 'takes'}</p></li>)}</ul></section>}
    </div>
  )
}

function Record() {
  const progress = useAll('progress'), attempts = useAll('attempts'), checks = useAll('checks'), log = useAll('recallLog')
  if (!progress || !attempts || !checks || !log) return null
  const rows = LESSONS.map((l) => {
    const a = attempts.filter((x) => x.lessonId === l.id), ids = new Set(a.map((x) => x.id))
    const rated = checks.filter((c) => ids.has(c.attemptId)).flatMap((c) => Object.values(c.ratings))
    const total = l.steps.filter((s) => s.type === 'attempt').length
    return { l, finished: progress.find((p) => p.id === l.id)?.completedAt, work: new Set(a.map((x) => x.stepId)).size, total, revised: a.filter((x) => x.revises).length, met: rated.filter((x) => x === 'Demonstrated').length, rated: rated.length, recalled: log.filter((x) => x.lessonId === l.id && x.verdict === 'explained').length }
  })
  return (
    <div className="stack"><p>Opening a lesson isn’t evidence. This counts work you submitted, judged by you, and what you could still recall later.</p>
      <div className="scroll"><table><caption>Metacognition</caption><thead><tr><th scope="col">Lesson</th><th scope="col">Answers</th><th scope="col">New versions</th><th scope="col">Criteria I judged met</th><th scope="col">Recalled later</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.l.id}><th scope="row"><a href={r.work ? `#/portfolio/work/${r.l.id}` : `#/lesson/${r.l.id}`}>{r.l.title}</a></th><td>{r.work} of {r.total}</td><td>{r.revised || ''}</td><td>{r.rated ? `${r.met} of ${r.rated}` : ''}</td><td>{r.recalled || ''}</td></tr>)}</tbody></table></div></div>
  )
}
