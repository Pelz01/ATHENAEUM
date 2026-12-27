import { useEffect, useRef, useState } from 'react'
import { COURSE, LESSONS, lesson as find } from '../lib/curriculum'
import type { LessonT, StepOf, StepT } from '../lib/content'
import { addDays } from '../lib/dates'
import { get, newId, now, once, save, type Attempt, type Progress } from '../lib/db'
import { byDate, useAll, useApp, wordCount } from '../lib/hooks'
import { DEFAULT_INTERVALS } from '../lib/recall'
import { inline, Prose } from '../ui/Prose'
import { AttemptView, MediaList, Recorder, Scale, Sources } from '../ui/bits'
import { useDraft } from '../ui/useDraft'
import { Calibration, Simulation } from '../ui/Calibration'
import { Debate } from '../ui/Debate'

const RATINGS = ['Needs work', 'Developing', 'Demonstrated', 'Insufficient evidence']
const blank = (id: string): Progress => ({ id, step: 0, done: [], revealed: [], readingMode: false, updatedAt: now() })

export function Lesson({ id }: { id: string }) {
  const l = find(id)
  const progress = useAll('progress'), attempts = useAll('attempts')
  if (!l) return <div className="narrow stack"><h1>That lesson isn’t here</h1><p><a href="#/study">See the lessons that are ready</a></p></div>
  if (!progress || !attempts) return null
  return <Player key={l.id} l={l} p={progress.find((p) => p.id === l.id) ?? blank(l.id)} attempts={byDate(attempts)} />
}

function Player({ l, p, attempts }: { l: LessonT; p: Progress; attempts: Attempt[] }) {
  const { settings, update, today, say } = useApp()
  const steps = l.steps.filter((s) => s.depth <= settings.minutes)
  const firstOpen = steps.findIndex((s) => !p.done.includes(s.id))
  const [at, setAt] = useState(() => (firstOpen < 0 ? steps.length : firstOpen))
  const head = useRef<HTMLHeadingElement>(null)
  const moved = useRef(false)
  useEffect(() => { if (moved.current) { window.scrollTo(0, 0); head.current?.focus() } moved.current = true }, [at])
  useEffect(() => { if (at > steps.length) setAt(steps.length) }, [steps.length, at])

  const write = (x: Partial<Progress>) => save('progress', { ...p, ...x, updatedAt: now() })
  const s = steps[at] as StepT | undefined
  const i = LESSONS.indexOf(l), next = LESSONS[i + 1]

  const forward = async () => {
    if (!s) return
    say('')
    const done = [...new Set([...p.done, s.id])]
    const finished = steps.every((x) => done.includes(x.id))
    await write({ done, step: at + 1, ...(finished && !p.completedAt ? { completedAt: now() } : {}) })
    if (finished && !p.completedAt) {
      for (const [n, r] of l.recall.entries()) {
        const cid = `${l.id}/${n}`
        if (!(await get('cards', cid))) await save('cards', { id: cid, lessonId: l.id, prompt: r.prompt, answer: r.answer, kind: r.kind, stage: Math.max(-1, DEFAULT_INTERVALS.indexOf(r.after) - 1), due: addDays(today, r.after === 1 ? settings.intervals[0] : r.after), createdAt: now(), updatedAt: now() })
      }
      say('Lesson finished. Its questions will come back for recall.')
    }
    setAt(at + 1)
  }
  const mine = s ? attempts.filter((a) => a.lessonId === l.id && a.stepId === s.id) : []
  const answered = !s || s.type !== 'attempt' || mine.length > 0

  return (
    <article className="narrow">
      <div className="lesson-top small">
        <span>Week {l.week}, day {l.day}: {l.title}</span>
        <span className="soft">{s ? `Step ${at + 1} of ${steps.length}` : 'Finished'}</span>
      </div>
      <div className="progress" aria-hidden><i style={{ width: `${(at / steps.length) * 100}%` }} /></div>

      {s ? (
        <div className="stack" style={{ paddingTop: '2.25rem' }}>
          {at === 0 && (
            <header className="stack" style={{ paddingBottom: '1rem' }}>
              <h1 ref={head} tabIndex={-1}>{l.question}</h1>
              <p className="prompt">{l.why}</p>
              <fieldset><legend>Today I have</legend><div className="scale">
                {([[60, 'A full hour'], [30, 'About 30 minutes'], [10, '10 minutes, the bare minimum']] as const).map(([m, t]) => <label key={m}><input type="radio" name="length" checked={settings.minutes === m} onChange={() => void update({ minutes: m })} /><span>{t}</span></label>)}
              </div></fieldset>
            </header>
          )}
          <h2 ref={at === 0 ? undefined : head} tabIndex={-1}>{s.title}</h2>
          <StepBody key={s.id} s={s} l={l} p={p} write={write} attempts={attempts} mine={mine} />
          <nav className="row between" aria-label="Lesson steps" style={{ marginTop: '2.5rem', paddingTop: '1.25rem', borderTop: '1px solid var(--line)' }}>
            <button type="button" disabled={at === 0} onClick={() => setAt(at - 1)}>Back</button>
            <button type="button" className={answered ? 'main' : ''} onClick={() => void forward()}>{answered ? (at === steps.length - 1 ? 'Finish the lesson' : 'Continue') : 'Skip this for now'}</button>
          </nav>
          {l.terms.length > 0 && <details><summary>Words used in this lesson</summary><dl>{l.terms.map((t) => <div key={t.term}><dt>{t.term}</dt><dd>{t.meaning}</dd></div>)}</dl></details>}
          {steps.some((x) => x.type === 'attempt' && (x.model || x.hints.length)) && !(s.type === 'attempt' && s.exam) && (
            <p className="small"><button type="button" className="link soft" onClick={() => void write({ readingMode: !p.readingMode })}>{p.readingMode ? 'Hide answers until I’ve tried' : 'Just let me read: show answers without trying first'}</button></p>
          )}
        </div>
      ) : (
        <div className="stack" style={{ paddingTop: '2.25rem' }}>
          <h1 ref={head} tabIndex={-1}>What to take away</h1>
          <ul className="prose">{l.plain.map((x) => <li key={x}>{inline(x)}</li>)}</ul>
          {steps.some((x) => x.type === 'attempt' && !attempts.some((a) => a.lessonId === l.id && a.stepId === x.id)) && <p className="comment">You skipped some questions. They’re still open: use Back to return to them.</p>}
          {settings.minutes < 60 && l.steps.some((x) => x.depth > settings.minutes) && <p>There’s more here when you have time. <button type="button" className="link" onClick={() => { void update({ minutes: 60 }); setAt(l.steps.findIndex((x) => !p.done.includes(x.id))) }}>Open the full-hour version</button></p>}
          <div className="row">
            {next && <a className="button main" href={`#/lesson/${next.id}`}>Next: {next.title}</a>}
            {!next && <a className="button main" href="#/portfolio">Open your portfolio</a>}
            <button type="button" onClick={() => setAt(steps.length - 1)}>Back</button>
          </div>
        </div>
      )}
    </article>
  )
}

function StepBody({ s, l, p, write, attempts, mine }: { s: StepT; l: LessonT; p: Progress; write: (x: Partial<Progress>) => Promise<void>; attempts: Attempt[]; mine: Attempt[] }) {
  switch (s.type) {
    case 'reading': return <><Prose text={s.body} /><Sources ids={s.sources} /></>
    case 'text': return <><p className="prompt">{s.intro}</p><div className="old-text"><Prose text={s.body} /></div><p className="soft small">{s.author}</p><Sources ids={s.sources} /></>
    case 'table': return <>{s.before && <Prose text={s.before} />}<div className="scroll"><table><caption>{s.caption}</caption><thead><tr>{s.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{s.rows.map((r) => <tr key={r[0]}>{r.map((c, i) => i ? <td key={i}>{c}</td> : <th key={i} scope="row">{c}</th>)}</tr>)}</tbody></table></div>{s.after && <Prose text={s.after} />}<Sources ids={s.sources} /></>
    case 'debate': return <DebateStep s={s} l={l} />
    case 'calibration': return <><p className="prompt">{s.intro}</p><Calibration set={s.set} compareWith={s.compareWith} /></>
    case 'simulation': return <><Prose text={s.intro} /><Simulation question={s.question} after={<Prose text={s.after} />} /></>
    case 'compare': {
      const then = attempts.find((a) => a.lessonId === s.lesson && a.stepId === s.step)
      const after = attempts.filter((a) => a.lessonId === l.id && a.stepId === s.now).at(-1)
      if (!then || !after) return <p className="comment">{!then ? <>There’s nothing to compare yet, because the first answer was never saved. <a href={`#/lesson/${s.lesson}`}>Go back and answer it</a>, or continue without the comparison.</> : 'Save today’s answer first, then come back to this step. The earlier answer stays hidden until you do.'}</p>
      return <><p className="prompt">{s.intro}</p><div className="then-now"><AttemptView a={then} heading="Then" /><AttemptView a={after} heading="Now" /></div></>
    }
    case 'attempt': return <AttemptStep s={s} l={l} p={p} write={write} attempts={attempts} mine={mine} />
  }
}

function DebateStep({ s, l }: { s: StepOf<'debate'>; l: LessonT }) {
  const all = useAll('debates')
  const [again, setAgain] = useState(false)
  if (!all) return null
  const mine = byDate(all).filter((d) => d.lessonId === l.id).at(-1)
  if (mine && !again) return <div className="stack"><p>You finished this debate. You began at {mine.confidence}% and ended at {mine.finalConfidence}%.</p><h3>Where you ended</h3><div className="mine">{mine.final}</div><button type="button" className="link" onClick={() => setAgain(true)}>Debate it again</button></div>
  return <Debate id={`${l.id}/${s.id}`} lessonId={l.id} claim={s.claim} challenges={s.challenges} onDone={() => setAgain(false)} />
}

function AttemptStep({ s, l, p, write, attempts, mine }: { s: StepOf<'attempt'>; l: LessonT; p: Progress; write: (x: Partial<Progress>) => Promise<void>; attempts: Attempt[]; mine: Attempt[] }) {
  const { say, today } = useApp()
  const { draft, edit, clear } = useDraft(`${l.id}/${s.id}`)
  const [revising, setRevising] = useState(false)
  const [missing, setMissing] = useState('')
  if (!draft) return null

  // A repeated prompt uses the topic chosen the first time, without showing the first answer.
  const from = s.optionsFrom
  const origin = from && LESSONS.find((x) => x.id === from.lesson)!.steps.find((x) => x.id === from.step)
  const options = s.options ?? (origin?.type === 'attempt' ? origin.options : undefined)
  const earlier = from && attempts.find((a) => a.lessonId === from.lesson && a.stepId === from.step)
  const optionId = earlier?.optionId ?? draft.optionId ?? mine[0]?.optionId
  const option = options?.find((o) => o.id === optionId)
  const model = s.model ?? option?.model
  const seen = p.readingMode || p.revealed.includes(s.id)
  const writing = !mine.length || revising

  const submit = async () => {
    if (options && !option) return setMissing('Choose one of the prompts first.')
    if (!draft.text.trim() && !draft.mediaIds.length) return setMissing(s.voice ? 'Write or record an answer first. A rough one is fine.' : 'Write an answer first. A rough one is fine.')
    if (s.confidence && draft.confidence == null) return setMissing('Choose how sure you are before saving.')
    setMissing('')
    const a: Attempt = { id: newId(), courseId: COURSE.id, contentVersion: COURSE.version, lessonId: l.id, stepId: s.id, optionId, prompt: option ? option.prompt : s.prompt, text: draft.text.trim(), confidence: draft.confidence, mediaIds: draft.mediaIds, hintsSeen: draft.hintsSeen, sawModel: !!model && seen, revises: mine[0]?.id, createdAt: now() }
    await save('attempts', a)
    if (s.judgment && !mine.length) {
      const [claim, ...rest] = a.text.split('\n').filter((x) => x.trim())
      await save('judgments', { id: a.id, claim, reasons: '', changeMind: rest.join('\n'), confidence: a.confidence ?? 50, revisit: addDays(today, 30), createdAt: a.createdAt })
    }
    await clear(); setRevising(false); say(mine.length ? 'New version saved. The original is unchanged.' : 'Answer saved')
  }

  return (
    <div className="stack">
      <p className="prompt">{s.prompt}</p>
      {options && !mine.length && !earlier && (
        <fieldset><legend>Choose one prompt</legend><div style={{ marginTop: '.6rem' }}>
          {options.map((o) => <label key={o.id} className="choice"><input type="radio" name="option" checked={optionId === o.id} onChange={() => edit({ optionId: o.id })} /><span><strong>{o.label}</strong><br />{o.prompt}</span></label>)}
        </div></fieldset>
      )}
      {(earlier || mine.length > 0) && option && <p className="prompt"><strong>{option.label}.</strong> {option.prompt}</p>}
      {from && !earlier && !mine.length && <p className="comment">You haven’t saved an answer from day 1, so choose any prompt. There’ll be nothing to compare it with.</p>}
      {earlier && !mine.length && <p className="comment">Your first answer stays hidden until you save this one.</p>}

      {mine.map((a, i) => <AttemptView key={a.id} a={a} heading={i ? `Version ${i + 1}` : 'Your answer'} />)}

      {writing && (
        <div className="stack">
          {!s.exam && s.hints.slice(0, draft.hintsSeen).map((h, i) => <p key={h} className="comment"><strong>Hint {i + 1}.</strong> {h}</p>)}
          <div className="field">
            <label htmlFor="answer">{revising ? 'Your new version' : 'Your answer'}</label>
            <textarea id="answer" value={draft.text} onChange={(e) => edit({ text: e.target.value })} />
            <span className="small soft">{wordCount(draft.text)} words. {s.minWords > 0 && `Aim for at least ${s.minWords}.`} Unfinished work is kept on this device.</span>
          </div>
          <MediaList ids={draft.mediaIds} onRemove={(id) => edit({ mediaIds: draft.mediaIds.filter((x) => x !== id) })} />
          <div className="row">
            {s.voice && <Recorder target={s.seconds} label={draft.mediaIds.length ? 'Record another' : 'Record instead'} onSaved={(id) => edit((d) => ({ mediaIds: [...d.mediaIds, id] }))} />}
            {s.attach && <Attach onAdd={(ids) => edit((d) => ({ mediaIds: [...d.mediaIds, ...ids] }))} />}
            {!s.exam && draft.hintsSeen < s.hints.length && <button type="button" onClick={() => edit({ hintsSeen: draft.hintsSeen + 1 })}>{draft.hintsSeen ? 'Another hint' : 'Give me a hint'}</button>}
          </div>
          {s.confidence && <Scale name="confidence" legend={s.confidence} value={draft.confidence} onChange={(confidence) => edit({ confidence })} />}
          {missing && <p className="comment" role="alert">{missing}</p>}
          <div className="row"><button type="button" className="main" onClick={() => void once(submit)}>{revising ? 'Save this version' : 'Save my answer'}</button>{revising && <button type="button" onClick={() => setRevising(false)}>Cancel</button>}</div>
          {!mine.length && <p className="soft small">Once saved, this answer can’t be edited. You can always add a new version beside it.</p>}
        </div>
      )}

      {model && (seen ? <div className="comment"><h3>A model answer</h3><Prose text={model} /></div>
        : mine.length > 0 && <button type="button" onClick={() => void write({ revealed: [...p.revealed, s.id] })}>Show a model answer</button>)}
      {mine.length > 0 && s.checks.length > 0 && <SelfAssess attempt={mine.at(-1)!} checks={s.checks} />}
      {mine.length > 0 && !revising && <button type="button" className="link" onClick={() => setRevising(true)}>Write a new version</button>}
    </div>
  )
}

function Attach({ onAdd }: { onAdd: (ids: string[]) => void }) {
  const [problem, set] = useState('')
  return (
    <div className="field">
      <label htmlFor="photo">Add photos</label>
      <input id="photo" type="file" accept="image/*" multiple onChange={async (e) => {
        set('')
        const ids: string[] = []
        try {
          for (const f of e.target.files ?? []) {
            if (!f.type.startsWith('image/')) { set(`${f.name} isn’t a photo, so it wasn’t added.`); continue }
            const id = newId()
            await save('media', { id, type: f.type, name: f.name, blob: new Blob([await f.arrayBuffer()], { type: f.type }), createdAt: now() }, true); ids.push(id)
          }
        } catch { set('There isn’t enough space for that photo. Describe it in words, or free some space.') }
        if (ids.length) onAdd(ids)
        e.target.value = ''
      }} />
      {problem && <p className="comment" role="alert">{problem}</p>}
    </div>
  )
}

/** Labelled as the student's own judgment. The site never grades. */
function SelfAssess({ attempt, checks }: { attempt: Attempt; checks: string[] }) {
  const all = useAll('checks')
  if (!all) return null
  const c = all.find((x) => x.attemptId === attempt.id) ?? { id: attempt.id, attemptId: attempt.id, ratings: {}, note: '', createdAt: now(), updatedAt: now() }
  return (
    <section className="comment" aria-label="Your own assessment">
      <h3>Judge it yourself</h3>
      <p>This is your own assessment. Point to a phrase in your answer for each one.</p>
      {checks.map((k) => (
        <div key={k} className="field"><label htmlFor={`c-${k}`}>{k}</label>
          <select id={`c-${k}`} value={c.ratings[k] ?? ''} onChange={(e) => void save('checks', { ...c, ratings: { ...c.ratings, [k]: e.target.value }, updatedAt: now() })}>
            <option value="" disabled>Choose</option>{RATINGS.map((r) => <option key={r}>{r}</option>)}
          </select></div>
      ))}
    </section>
  )
}
