import { useState } from 'react'
import { newId, now, once, save, type Debate as D } from '../lib/db'
import { useApp } from '../lib/hooks'
import { useDraft } from './useDraft'
import { Mine, Scale } from './bits'

/** A scripted debate: your position, one challenge at a time, the best objection, then where you stand. */
export function Debate({ id, lessonId, claim, challenges, onDone }: { id: string; lessonId?: string; claim: string; challenges: string[]; onDone?: () => void }) {
  const { say } = useApp()
  const { draft, edit, clear } = useDraft(`debate/${id}`)
  const [missing, setMissing] = useState('')
  if (!draft) return null
  const s = (draft.text ? JSON.parse(draft.text) : { at: 0, replies: [], end: undefined }) as { at: number; replies: string[]; end?: number }
  const asks = ['Do you defend this claim or oppose it? State your position and give one supporting example.', ...challenges, 'Reconstruct the best objection to your own position, as its owner would put it.', 'Where do you stand now? Say what changed, what didn’t, and what is still unresolved.']
  const last = s.at === asks.length - 1
  const put = (p: Partial<typeof s>) => edit({ text: JSON.stringify({ ...s, ...p }) })
  const next = async () => {
    if (!s.replies[s.at]?.trim()) return setMissing('Write a reply first. One honest sentence is enough to continue.')
    if (s.at === 0 && draft.confidence == null) return setMissing('Choose how sure you are of your position.')
    if (last && s.end == null) return setMissing('Choose how sure you are now.')
    setMissing('')
    if (!last) return put({ at: s.at + 1 })
    const rec: D = { id: newId(), lessonId, claim, confidence: draft.confidence!, final: s.replies[s.at], finalConfidence: s.end!, turns: asks.slice(0, -1).map((ask, i) => ({ ask, reply: s.replies[i] })), createdAt: now() }
    await save('debates', rec); await clear(); say('Debate saved to your portfolio'); onDone?.()
  }
  return (
    <div className="stack">
      <p className="prompt"><strong>“{claim}”</strong></p>
      {s.at > 0 && <details><summary>What you’ve said so far</summary><div className="stack">{s.replies.slice(0, s.at).map((r, i) => <div key={i} className="stack"><p>{asks[i]}</p><Mine>{r}</Mine></div>)}</div></details>}
      <div className={s.at > 0 && s.at <= challenges.length ? 'comment' : ''}>
        {s.at > 0 && s.at <= challenges.length && <h3>Challenge {s.at} of {challenges.length}</h3>}
        <p className="prompt">{asks[s.at]}</p>
      </div>
      <div className="field"><label htmlFor="turn">Your reply</label><textarea id="turn" key={s.at} value={s.replies[s.at] ?? ''} onChange={(e) => { const replies = [...s.replies]; replies[s.at] = e.target.value; put({ replies }) }} /></div>
      {s.at === 0 && <Scale name="start" legend="How sure are you of your position?" value={draft.confidence} onChange={(confidence) => edit({ confidence })} />}
      {last && <Scale name="end" legend={`How sure are you now? You began at ${draft.confidence}%.`} value={s.end} onChange={(end) => put({ end })} />}
      {missing && <p className="comment" role="alert">{missing}</p>}
      <div className="row"><button type="button" className="main" onClick={() => void once(next)}>{last ? 'Save the debate' : 'Continue'}</button>{s.at > 0 && <button type="button" onClick={() => put({ at: s.at - 1 })}>Back</button>}</div>
    </div>
  )
}
