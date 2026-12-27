import { useState } from 'react'
import { calibrate, simulateQuartiles } from '../lib/calibration'
import { QUIZ } from '../lib/curriculum'
import { newId, now, save, type Quiz } from '../lib/db'
import { byDate, useAll, useApp } from '../lib/hooks'
import { useDraft } from './useDraft'
import { Scale } from './bits'

const verdict = (gap: number) => Math.abs(gap) < 5 ? 'Your confidence and your results are close.' : gap > 0 ? `You were ${Math.round(gap)} points more confident than your results justify.` : `You were ${Math.round(-gap)} points less confident than your results justify.`

export function CalibrationResult({ quiz, against }: { quiz: Quiz; against?: Quiz }) {
  const r = calibrate(quiz.answers), old = against && calibrate(against.answers)
  const line = (x: typeof r) => [['Average confidence', x.confidence], ['Actually right', x.accuracy]] as const
  return (
    <div className="stack">
      <h3>{verdict(r.gap)}</h3>
      <div className="scroll"><table>
        <caption>{against ? 'This time and last time' : 'Your result'}</caption>
        <thead><tr><th scope="col">Measure</th><th scope="col">This time</th>{old && <th scope="col">Last time</th>}</tr></thead>
        <tbody>
          {line(r).map(([k, v], i) => <tr key={k}><th scope="row">{k}</th><td>{Math.round(v)}%</td>{old && <td>{Math.round(line(old)[i][1])}%</td>}</tr>)}
          <tr><th scope="row">Your own guess at your score</th><td>{quiz.guess} of {r.n}</td>{against && <td>{against.guess} of {against.answers.length}</td>}</tr>
          <tr><th scope="row">Brier score (lower is better; 0.25 is saying 50% to everything)</th><td>{r.brier.toFixed(2)}</td>{old && <td>{old.brier.toFixed(2)}</td>}</tr>
        </tbody>
      </table></div>
      <div className="scroll"><table>
        <caption>When you said this, how often were you right?</caption>
        <thead><tr><th scope="col">You said</th><th scope="col">Right</th><th scope="col">Share right</th></tr></thead>
        <tbody>{r.bands.filter((b) => b.count).map((b) => <tr key={b.level}><th scope="row">{b.level}%</th><td>{b.right} of {b.count}</td><td>{Math.round((b.right / b.count) * 100)}%</td></tr>)}</tbody>
      </table></div>
      <details><summary>See every answer</summary><ul className="list">
        {quiz.answers.map((a) => { const q = QUIZ[quiz.set]?.find((x) => x.id === a.qid); return q && <li key={a.qid}><p><strong>{a.correct ? 'Right' : 'Wrong'}, at {a.confidence}%.</strong> {q.q} {q[q.answer]}.</p><p className="soft small">{q.why}</p></li> })}
      </ul></details>
    </div>
  )
}

function Guess({ n, onSave }: { n: number; onSave: (g: number) => Promise<void> }) {
  const [g, set] = useState('')
  const ok = /^\d+$/.test(g) && +g <= n
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); if (ok) void onSave(+g) }}>
      <div className="field"><label htmlFor="guess">Before you see the result: how many of the {n} do you think you got right?</label><input id="guess" inputMode="numeric" style={{ maxWidth: '8rem' }} value={g} onChange={(e) => set(e.target.value)} /></div>
      <button className="main" disabled={!ok}>See my result</button>
    </form>
  )
}

export function Calibration({ set, compareWith, onDone }: { set: string; compareWith?: string; onDone?: () => void }) {
  const { say } = useApp()
  const quizzes = useAll('quizzes')
  const { draft, edit, clear } = useDraft(`quiz/${set}`)
  const [again, setAgain] = useState(false)
  if (!draft || !quizzes) return null
  const saved = byDate(quizzes).filter((q) => q.set === set).at(-1)
  const against = byDate(quizzes).filter((q) => q.set === compareWith).at(-1)
  if (saved && !again && !draft.text) return <div className="stack"><CalibrationResult quiz={saved} against={against} /><button type="button" className="link" onClick={() => setAgain(true)}>Take it again (you’ll remember some answers, so it will mean less)</button></div>
  const qs = QUIZ[set]
  const s = (draft.text ? JSON.parse(draft.text) : { done: [], pick: '' }) as { done: { pick: string; confidence: number }[]; pick: string }
  const at = s.done.length
  if (at === qs.length) return <Guess n={qs.length} onSave={async (guess) => {
    await save('quizzes', { id: newId(), set, guess, answers: s.done.map((d, i) => ({ qid: qs[i].id, confidence: d.confidence, correct: d.pick === qs[i].answer })), createdAt: now() })
    await clear(); setAgain(false); say('Result saved'); onDone?.()
  }} />
  const q = qs[at]
  const next = () => edit({ text: JSON.stringify({ done: [...s.done, { pick: s.pick, confidence: draft.confidence! }], pick: '' }), confidence: undefined })
  return (
    <div className="stack">
      <p className="soft">Question {at + 1} of {qs.length}</p>
      <fieldset key={q.id}><legend className="prompt">{q.q}</legend>
        {(['a', 'b'] as const).map((k) => <label key={k} className="choice"><input type="radio" name={q.id} checked={s.pick === k} onChange={() => edit({ text: JSON.stringify({ ...s, pick: k }) })} /><span>{q[k]}</span></label>)}
      </fieldset>
      <Scale key={`${q.id}c`} name={`${q.id}c`} from={50} legend="How sure are you?" value={draft.confidence} onChange={(confidence) => edit({ confidence })} />
      <button type="button" className="main" disabled={!s.pick || draft.confidence == null} onClick={next}>{at === qs.length - 1 ? 'Finish the questions' : 'Next question'}</button>
    </div>
  )
}

export function Simulation({ question, after }: { question: string; after: React.ReactNode }) {
  const [insight, setInsight] = useState(0)
  const [seed, setSeed] = useState(7)
  const [open, setOpen] = useState(false)
  const rows = simulateQuartiles(2000, insight / 100, seed)
  const x = (i: number) => 60 + i * 130, y = (v: number) => 270 - v * 2.4
  const path = (k: 'actual' | 'estimated') => rows.map((r, i) => `${i ? 'L' : 'M'}${x(i)} ${y(r[k])}`).join('')
  const names = ['Lowest', 'Second', 'Third', 'Highest']
  return (
    <div className="stack">
      <p className="prompt">{question}</p>
      <div className="field"><label htmlFor="insight">How closely people’s self-estimates follow their real scores: {insight}%</label><input id="insight" type="range" min={0} max={100} step={5} value={insight} onChange={(e) => setInsight(+e.target.value)} /></div>
      <svg viewBox="0 0 540 310" role="img" aria-label={`Average real and estimated standing for each quarter. ${rows.map((r, i) => `${names[i]}: real ${Math.round(r.actual)}, estimated ${Math.round(r.estimated)}`).join('. ')}`} style={{ width: '100%', maxWidth: '40rem' }}>
        {[0, 25, 50, 75, 100].map((v) => <g key={v}><line x1="50" x2="460" y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x="40" y={y(v) + 5} textAnchor="end">{v}</text></g>)}
        <path d={path('actual')} fill="none" stroke="var(--ink)" strokeWidth="2.5" />
        <path d={path('estimated')} fill="none" stroke="var(--burgundy)" strokeWidth="2.5" strokeDasharray="7 5" />
        {rows.map((r, i) => <g key={i}><circle cx={x(i)} cy={y(r.actual)} r="4.5" fill="var(--ink)" /><rect x={x(i) - 4.5} y={y(r.estimated) - 4.5} width="9" height="9" fill="var(--burgundy)" /><text x={x(i)} y="300" textAnchor="middle">{names[i]}</text></g>)}
        <text x="464" y={y(rows[3].actual) + 5}>Real</text>
        <text x="464" y={Math.max(y(rows[3].estimated), y(rows[3].actual) + 18) + 5} style={{ fill: 'var(--burgundy)' }}>Estimate</text>
      </svg>
      <p className="soft small">2,000 simulated people, grouped into quarters by real score. Both lines show average standing from 0 to 100.</p>
      <div className="row"><button type="button" onClick={() => setSeed(seed + 1)}>Make 2,000 new people</button>{!open && <button type="button" onClick={() => setOpen(true)}>Explain what I’m seeing</button>}</div>
      {open && after}
    </div>
  )
}
