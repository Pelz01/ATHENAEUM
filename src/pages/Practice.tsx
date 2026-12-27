import { useEffect, useState } from 'react'
import { PRACTICE } from '../lib/curriculum'
import { newId, now, save, type Talk } from '../lib/db'
import { useAll, useApp } from '../lib/hooks'
import { answer, dueToday, type Verdict } from '../lib/recall'
import { Debate } from '../ui/Debate'
import { MediaView, Mine, Recorder, clock } from '../ui/bits'
import { daysBetween } from '../lib/dates'

export function Practice({ view, id }: { view?: string; id?: string }) {
  const { today } = useApp()
  const cards = useAll('cards')
  if (view === 'recall') return <Recall />
  if (view === 'speak') return <Speak id={id} />
  if (view === 'debate') { const d = PRACTICE.debates.find((x) => x.id === id); if (d) return <div className="narrow stack"><p className="small"><a href="#/practice">Back to Practice</a></p><h1>Debate</h1><Debate id={d.id} claim={d.claim} challenges={d.challenges} onDone={() => { location.hash = '/portfolio/debates' }} /></div> }
  if (!cards) return null
  const due = dueToday(cards, today).length
  return (
    <div className="stack-lg" style={{ maxWidth: '50rem' }}>
      <h1>Practice</h1>
      <section className="stack"><h2>Recall</h2><p>{due ? `${due} ${due === 1 ? 'question is' : 'questions are'} due today. Bring the answer back from memory before you look.` : cards.length ? `Nothing is due today. You have ${cards.length} questions coming back over the next weeks.` : 'Finish a lesson and its questions will come back here.'}</p>{due > 0 && <p><a className="button main" href="#/practice/recall">Start recall</a></p>}</section>
      <section className="stack"><h2>Speaking</h2><p>Prepare for two minutes, speak for three, listen back, then do it again.</p><p><a className="button" href="#/practice/speak">Choose a topic</a></p></section>
      <section className="stack"><h2>Debates</h2><p>Take a side. You’ll be challenged one point at a time.</p><ul className="list">{PRACTICE.debates.map((d) => <li key={d.id}><a href={`#/practice/debate/${d.id}`}>{d.claim}</a></li>)}</ul></section>
    </div>
  )
}

function Recall() {
  const { settings, today } = useApp()
  const cards = useAll('cards')
  const [text, setText] = useState('')
  const [shown, setShown] = useState(false)
  if (!cards) return null
  const due = dueToday(cards, today), c = due[0]
  const finish = async (v: Verdict) => {
    await save('recallLog', { id: newId(), cardId: c.id, lessonId: c.lessonId, verdict: v, text, day: today, createdAt: now() }, true)
    await save('cards', answer(c, v, today, settings.intervals))
    setText(''); setShown(false); window.scrollTo(0, 0)
  }
  const wait = c && daysBetween(today, answer(c, 'explained', today, settings.intervals).due)
  return (
    <div className="narrow stack">
      <p className="small"><a href="#/practice">Back to Practice</a></p>
      <h1>Recall</h1>
      {!c ? <><p className="prompt">That’s everything for today.</p><p><a className="button main" href="#/today">Back to Today</a></p></> : <div key={c.id} className="stack">
        <p className="soft">{due.length} left today{c.kind === 'challenge' && '. This one is a longer challenge'}</p>
        <p className="prompt"><strong>{c.prompt}</strong></p>
        <div className="field"><label htmlFor="recall">What you remember</label><textarea id="recall" className="short" readOnly={shown} value={text} onChange={(e) => setText(e.target.value)} /></div>
        {!shown ? <div className="row"><button type="button" className="main" disabled={!text.trim()} onClick={() => setShown(true)}>Check my answer</button><button type="button" onClick={() => setShown(true)}>I can’t remember</button><button type="button" onClick={() => void finish('deferred')}>Ask me tomorrow</button></div>
          : <><div className="comment"><h3>Compare with this</h3><p className="prompt">{c.answer}</p></div><p>Did you get the idea, in your own words?</p><div className="row"><button type="button" className="main" onClick={() => void finish('explained')}>Yes, ask in {wait} days</button><button type="button" onClick={() => void finish('missed')}>Not yet, ask tomorrow</button></div></>}
      </div>}
    </div>
  )
}

function Speak({ id }: { id?: string }) {
  const { say } = useApp()
  const [talk, setTalk] = useState<Talk>()
  const talks = useAll('talks')
  const [topic, setTopic] = useState('')
  const [prep, setPrep] = useState(120), [length, setLength] = useState(180)
  const [left, setLeft] = useState<number>()
  const [text, setText] = useState('')
  useEffect(() => { if (id && talks && !talk) setTalk(talks.find((t) => t.id === id)) }, [id, talks, talk])
  useEffect(() => { if (left == null || left <= 0) return; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t) }, [left])
  const begin = () => { const t = topic.trim(); if (t) { setTalk({ id: newId(), topic: t, takes: [], reflection: '', createdAt: now(), updatedAt: now() }); setLeft(prep) } }
  const put = async (t: Talk) => { const u = { ...t, updatedAt: now() }; setTalk(u); await save('talks', u) }
  const addTake = (k: Talk['takes'][number]) => setTalk((t) => { if (!t) return t; const u = { ...t, takes: [...t.takes, k], updatedAt: now() }; void save('talks', u).then(() => say(`Take ${u.takes.length} saved`)); return u })
  if (!talk) return (
    <div className="narrow stack">
      <p className="small"><a href="#/practice">Back to Practice</a></p><h1>Speaking</h1>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); begin() }}>
        <div className="field"><label htmlFor="topic">Your topic</label><textarea id="topic" className="short" value={topic} onChange={(e) => setTopic(e.target.value)} /></div>
        <div className="row"><div className="field"><label htmlFor="prep">Time to prepare</label><select id="prep" value={prep} onChange={(e) => setPrep(+e.target.value)}>{[30, 60, 120, 300].map((s) => <option key={s} value={s}>{clock(s)}</option>)}</select></div>
          <div className="field"><label htmlFor="len">Time to speak</label><select id="len" value={length} onChange={(e) => setLength(+e.target.value)}>{[60, 120, 180, 300, 600].map((s) => <option key={s} value={s}>{clock(s)}</option>)}</select></div></div>
        <button className="main" disabled={!topic.trim()}>Start preparing</button>
      </form>
      <h2 style={{ marginTop: '2.5rem' }}>Or pick one</h2>
      <ul className="list">{PRACTICE.topics.map((t) => <li key={t.id}><p className="soft small">{t.kind}</p><button type="button" className="link" onClick={() => { setTopic(t.prompt); window.scrollTo(0, 0) }}>{t.prompt}</button></li>)}</ul>
    </div>
  )
  return (
    <div className="narrow stack">
      <p className="small"><a href="#/practice">Back to Practice</a></p>
      <h1>{talk.topic}</h1>
      {left != null && left > 0 && !talk.takes.length ? <div className="stack"><p>Prepare. Notes of twelve words or fewer.</p><p className="clock" role="timer">{clock(left)}</p><button type="button" className="main" onClick={() => setLeft(0)}>I’m ready</button></div> : <>
        {talk.takes.length > 0 && <div className="then-now">{talk.takes.map((k, i) => <div key={i} className="stack"><h2>Take {i + 1}</h2>{k.seconds > 0 && <p className="soft">{clock(k.seconds)}</p>}{k.mediaId && <MediaView id={k.mediaId} />}{k.text && <Mine>{k.text}</Mine>}</div>)}</div>}
        {talk.takes.length < 2 && <div className="stack">
          <h2>{talk.takes.length ? 'Now a second take' : 'Your first take'}</h2>
          {talk.takes.length > 0 && <p>Listen or read back first. Find the one sentence where a listener would get lost, and fix that.</p>}
          <Recorder target={length} label="Start recording" onSaved={(mediaId, seconds) => addTake({ mediaId, text: '', seconds })} />
          <div className="field"><label htmlFor="typed">Or write what you’d say</label><textarea id="typed" value={text} onChange={(e) => setText(e.target.value)} /></div>
          <button type="button" disabled={!text.trim()} onClick={() => { addTake({ text: text.trim(), seconds: 0 }); setText('') }}>Save the written take</button>
        </div>}
        {talk.takes.length === 2 && <div className="field"><label htmlFor="refl">What got better, and what got lost?</label><textarea id="refl" className="short" value={talk.reflection} onChange={(e) => void put({ ...talk, reflection: e.target.value })} /><span className="small soft">Saved as you write. It’s in your portfolio.</span></div>}
      </>}
    </div>
  )
}
