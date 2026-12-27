import { useState } from 'react'
import { COURSE, LESSONS } from '../lib/curriculum'
import { newId, now, once, save } from '../lib/db'
import { go, useApp } from '../lib/hooks'
import { Scale } from '../ui/bits'

/** Real tasks, not a personality test. Answers are saved as a baseline. */
const TASKS = [
  { id: 'aim', q: 'What do you most want to understand, and what do you find hard to explain?' },
  { id: 'assumption', q: '“She posts every day and has 100,000 followers, so posting every day works.” What is this quietly assuming?', sure: true },
  { id: 'table', q: 'Shop A served 200 people and 20 complained. Shop B served 1,000 and 50 complained. Which would you rather visit, and why?', sure: true },
  { id: 'beginner', q: 'Explain one idea from your work to someone who has never heard of it.' },
  { id: 'change', q: 'Name something you believe strongly. What evidence would make you less sure?', sure: true },
]
export function Welcome() {
  const { update, today, say } = useApp()
  const [at, setAt] = useState(-1)
  const [a, setA] = useState<Record<string, { text: string; sure?: number }>>({})
  const start = async (path: string) => { await update({ onboarded: true, startDate: today }); go(path) }
  if (at < 0) return (
    <div className="lead narrow">
      <h1 className="question">Learn to think, one question at a time.</h1>
      <p className="prompt">Each day begins with a question. You answer it first, before you read anything. Then you study, test the idea and answer again. Your first answers are kept, so later you can see exactly how your thinking changed.</p>
      <div className="row"><button type="button" className="main" onClick={() => void start(`lesson/${LESSONS[0].id}`)}>Begin the first lesson</button><button type="button" onClick={() => setAt(0)}>Answer five questions first</button></div>
      <p className="soft">Everything you write stays on this device. There’s no account and no tracking.</p>
    </div>
  )
  const t = TASKS[at]
  if (!t) return (
    <div className="narrow stack"><h1>Your starting point is saved</h1>
      <div className="comment stack"><p><strong>On the followers.</strong> It assumes the posting caused the followers, and it forgets everyone who posts daily and has none.</p><p><strong>On the shops.</strong> 10% complained at A and 5% at B, so B looks better. But we don’t know whether both shops make complaining equally easy.</p></div>
      <p className="prompt">Nobody has graded you. The course starts with Metacognition because every other subject depends on it. If you’d rather begin somewhere else in it, every lesson is open in Study.</p>
      <div className="row"><button type="button" className="main" onClick={() => void start(`lesson/${LESSONS[0].id}`)}>Begin the first lesson</button><button type="button" onClick={() => void start('study')}>See all the lessons</button></div></div>
  )
  const mine = a[t.id] ?? { text: '' }
  const ready = mine.text.trim() && (!t.sure || mine.sure != null)
  const put = (x: Partial<typeof mine>) => setA({ ...a, [t.id]: { ...mine, ...x } })
  return (
    <div className="narrow stack" key={t.id}>
      <p className="soft">Question {at + 1} of {TASKS.length}</p>
      <h1 style={{ fontSize: '1.7rem' }}>{t.q}</h1>
      <div className="field"><label htmlFor="w">Your answer</label><textarea id="w" value={mine.text} onChange={(e) => put({ text: e.target.value })} /></div>
      {t.sure && <Scale name="wsure" legend="How sure are you?" value={mine.sure} onChange={(sure) => put({ sure })} />}
      <div className="row"><button type="button" className="main" disabled={!ready} onClick={() => void once(async () => {
        await save('attempts', { id: newId(), courseId: COURSE.id, contentVersion: COURSE.version, lessonId: 'baseline', stepId: t.id, prompt: t.q, text: mine.text.trim(), confidence: mine.sure, mediaIds: [], hintsSeen: 0, sawModel: false, createdAt: now() })
        if (at === TASKS.length - 1) say('Saved'); setAt(at + 1)
      })}>Save and continue</button><button type="button" onClick={() => setAt(at + 1)}>Skip</button></div>
    </div>
  )
}
