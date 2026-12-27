import { useEffect, useRef, useState, type ReactNode } from 'react'
import { get, newId, now, remove, save, type Attempt, type Media } from '../lib/db'
import { source } from '../lib/curriculum'
import { shortDay, stamp } from '../lib/dates'
import { useApp } from '../lib/hooks'

export function Scale({ legend, hint, from = 0, value, onChange, name }: { legend: string; hint?: string; from?: 0 | 50; value?: number; onChange: (n: number) => void; name: string }) {
  const steps = from ? [50, 60, 70, 80, 90, 100] : [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]
  return (
    <fieldset>
      <legend>{legend}</legend>
      <p className="soft small">{hint ?? (from ? '50 is a pure guess. 100 is certain.' : '0 is surely wrong. 100 is certain.')}</p>
      <div className="scale">
        {steps.map((n) => (
          <label key={n}><input type="radio" name={name} checked={value === n} onChange={() => onChange(n)} aria-label={`${n} percent`} /><span aria-hidden>{n}</span></label>
        ))}
      </div>
    </fieldset>
  )
}

export const Mine = ({ children }: { children: ReactNode }) => <div className="mine">{children}</div>

export function Sources({ ids }: { ids: string[] }) {
  if (!ids.length) return null
  return (
    <details>
      <summary>{ids.length === 1 ? 'Where this comes from' : `Where this comes from (${ids.length} sources)`}</summary>
      <ul className="list">{ids.map((id) => <li key={id}><SourceLine id={id} /></li>)}</ul>
    </details>
  )
}
export function SourceLine({ id }: { id: string }) {
  const s = source(id)
  if (!s) return null
  return (
    <div className="stack" style={{ ['--g' as string]: 0 }}>
      <p><strong>{s.title}</strong>, {s.author} ({s.year})</p>
      <p className="small" style={{ marginTop: '.25rem' }}>{s.note}</p>
      <p className="small soft" style={{ marginTop: '.25rem' }}>
        {s.url && <><a href={s.url} target="_blank" rel="noreferrer">Open the {s.kind === 'book' ? 'publisher’s page' : 'original'}</a>. </>}{s.access}.{s.checked && ` Link checked ${shortDay(s.checked)}.`}
      </p>
    </div>
  )
}

export function MediaView({ id }: { id: string }) {
  const [m, set] = useState<{ media: Media; url: string } | null>()
  useEffect(() => {
    let url = '', live = true
    void get('media', id).then((media) => { if (!live) return; if (!media) return set(null); url = URL.createObjectURL(media.blob); set({ media, url }) })
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [id])
  if (m === null) return <p className="soft">This recording or photo isn’t in this library. It may be in a backup.</p>
  if (!m) return null
  return m.media.type.startsWith('image/') ? <img className="shot" src={m.url} alt={m.media.name} />
    : <audio controls src={m.url} aria-label={`${m.media.name}${m.media.seconds ? `, ${Math.round(m.media.seconds)} seconds` : ''}`} />
}

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** Records to local storage only. If the microphone can't be used, the written answer is always there. */
export function Recorder({ target, onSaved, label = 'Record my answer' }: { target?: number; onSaved: (id: string, seconds: number) => void; label?: string }) {
  const [state, set] = useState<'idle' | 'asking' | 'on' | 'saving'>('idle')
  const [secs, setSecs] = useState(0)
  const [problem, setProblem] = useState('')
  const rec = useRef<MediaRecorder | null>(null)
  const begun = useRef(0)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false; if (rec.current?.state === 'recording') rec.current.stop() } }, [])
  useEffect(() => { if (state !== 'on') return; const t = setInterval(() => setSecs((performance.now() - begun.current) / 1000), 250); return () => clearInterval(t) }, [state])

  const start = async () => {
    setProblem(''); set('asking')
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { set('idle'); return setProblem('This browser can’t record here. Write your answer instead; it counts the same.') }
    let stream: MediaStream
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }) }
    catch (e) {
      set('idle')
      return setProblem((e as DOMException).name === 'NotFoundError' ? 'No microphone was found. Write your answer instead; it counts the same.' : 'The microphone is blocked for this site. Write your answer instead, or allow the microphone in your browser’s site settings and try again.')
    }
    if (!alive.current) return stream.getTracks().forEach((t) => t.stop())
    const r = new MediaRecorder(stream), parts: Blob[] = []
    rec.current = r
    r.ondataavailable = (e) => e.data.size && parts.push(e.data)
    r.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop())
      const seconds = (performance.now() - begun.current) / 1000
      if (!parts.length) { set('idle'); return setProblem('Nothing was recorded. Try again, or write your answer.') }
      if (alive.current) set('saving')
      const id = newId()
      try {
        await save('media', { id, type: r.mimeType || 'audio/webm', seconds, name: 'Recording', blob: new Blob(parts, { type: r.mimeType }), createdAt: now() }, true)
        onSaved(id, seconds)
      } catch { if (alive.current) setProblem('There isn’t enough space to keep this recording. Download a backup, free some space, and try again.') }
      if (alive.current) set('idle')
    }
    begun.current = performance.now(); setSecs(0)
    r.start(1000); set('on')
  }
  return (
    <div className="stack">
      {state === 'on' ? (
        <div className="row"><p className="clock" role="timer" aria-label="Time recorded">{clock(secs)}</p>{target && <p className="soft">{secs > target ? `Past ${clock(target)}. Finish your sentence.` : `Aim for about ${clock(target)}`}</p>}<button type="button" className="main" onClick={() => rec.current?.stop()}>Stop recording</button></div>
      ) : <button type="button" disabled={state !== 'idle'} onClick={() => void start()}>{state === 'asking' ? 'Waiting for the microphone' : state === 'saving' ? 'Saving' : label}</button>}
      {problem && <p className="comment" role="alert">{problem}</p>}
    </div>
  )
}

export function MediaList({ ids, onRemove }: { ids: string[]; onRemove?: (id: string) => void }) {
  if (!ids.length) return null
  return <div className="stack">{ids.map((id) => <div key={id}><MediaView id={id} />{onRemove && <button type="button" className="link" onClick={() => { void remove('media', id); onRemove(id) }}>Remove this</button>}</div>)}</div>
}

export function AttemptView({ a, heading }: { a: Attempt; heading?: string }) {
  const { settings } = useApp()
  return (
    <div className="stack">
      {heading && <h3>{heading}</h3>}
      <p className="soft small">{stamp(a.createdAt, settings.tz)}{a.confidence != null && `, ${a.confidence}% confident`}{a.hintsSeen > 0 && `, after ${a.hintsSeen} hint${a.hintsSeen > 1 ? 's' : ''}`}{a.sawModel && ', after seeing the answer'}{a.revises && ', a revision'}</p>
      {a.text && <Mine>{a.text}</Mine>}
      <MediaList ids={a.mediaIds} />
    </div>
  )
}
export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000)
}
