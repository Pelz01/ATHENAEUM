import { useEffect, useState } from 'react'
import { applyBackup, exportBackup, exportMarkdown, previewBackup, type Preview } from '../lib/backup'
import { lessonTitle } from '../lib/curriculum'
import { now, type Settings as S } from '../lib/db'
import { useApp } from '../lib/hooks'
import { download } from '../ui/bits'

const NAMES: Record<string, string> = { settings: 'Settings', attempts: 'Answers', drafts: 'Unfinished answers', progress: 'Lesson progress', checks: 'Self-assessments', cards: 'Recall questions', recallLog: 'Recall history', notes: 'Commonplace entries', debates: 'Debates', judgments: 'Judgments', reviews: 'Reviews', quizzes: 'Calibration results', talks: 'Talks', books: 'Books', media: 'Recordings and photos' }

export function Settings() {
  const { settings: s, update } = useApp()
  const [tz, setTz] = useState(s.tz), [gaps, setGaps] = useState(s.intervals.join(', '))
  const zones = Intl.supportedValuesOf?.('timeZone') ?? ['Africa/Lagos', 'UTC']
  const list = gaps.split(',').map((x) => +x.trim())
  const gapsOk = list.length > 1 && list.every((n, i) => Number.isInteger(n) && n > 0 && (i === 0 || n > list[i - 1]))
  const pick = <K extends keyof S>(k: K, v: S[K]) => void update({ [k]: v })
  return (
    <div className="narrow stack-lg">
      <h1>Settings</h1>
      <section className="stack"><h2>Reading</h2>
        <fieldset><legend>Colours</legend><div className="scale">{([['light', 'White page, black text'], ['dark', 'Dark page, light text']] as const).map(([k, t]) => <label key={k}><input type="radio" name="theme" checked={s.theme === k} onChange={() => pick('theme', k)} /><span>{t}</span></label>)}</div></fieldset>
        <fieldset><legend>Text size</legend><div className="scale">{([[0.9, 'Smaller'], [1, 'Normal'], [1.15, 'Larger'], [1.3, 'Largest']] as const).map(([k, t]) => <label key={k}><input type="radio" name="size" checked={s.textSize === k} onChange={() => pick('textSize', k)} /><span>{t}</span></label>)}</div></fieldset>
        <fieldset><legend>Space between lines</legend><div className="scale">{([[1.45, 'Tighter'], [1.6, 'Normal'], [1.85, 'Wider']] as const).map(([k, t]) => <label key={k}><input type="radio" name="lead" checked={s.leading === k} onChange={() => pick('leading', k)} /><span>{t}</span></label>)}</div></fieldset>
      </section>
      <section className="stack"><h2>Study</h2>
        <fieldset><legend>Usual session</legend><div className="scale">{([[60, 'An hour'], [30, '30 minutes'], [10, '10 minutes']] as const).map(([k, t]) => <label key={k}><input type="radio" name="mins" checked={s.minutes === k} onChange={() => pick('minutes', k)} /><span>{t}</span></label>)}</div></fieldset>
        <div className="field"><label htmlFor="start">Start date</label><input id="start" type="date" value={s.startDate} onChange={(e) => e.target.value && pick('startDate', e.target.value)} /><span className="small soft">Changing this never erases or resets work.</span></div>
        <div className="field"><label htmlFor="cap">Most recall questions in one day</label><input id="cap" type="number" min={1} max={50} value={s.recallCap} onChange={(e) => pick('recallCap', Math.max(1, Math.min(50, +e.target.value || 1)))} /></div>
        <div className="field"><label htmlFor="gaps">Days between recalls</label><input id="gaps" value={gaps} onChange={(e) => setGaps(e.target.value)} onBlur={() => gapsOk && pick('intervals', list)} aria-invalid={!gapsOk} />{!gapsOk && <span role="alert">Use whole numbers that get larger, such as 1, 3, 7, 21, 60.</span>}</div>
        <div className="field"><label htmlFor="tz">Time zone</label><input id="tz" list="zones" value={tz} onChange={(e) => { setTz(e.target.value); if (zones.includes(e.target.value)) pick('tz', e.target.value) }} /><datalist id="zones">{zones.map((z) => <option key={z} value={z} />)}</datalist></div>
      </section>
      <Backup />
    </div>
  )
}

function Backup() {
  const { update, say, today, settings } = useApp()
  const [use, setUse] = useState<{ used: number; safe: boolean }>()
  const [p, setP] = useState<Preview>(), [problem, setProblem] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => { void (async () => { const e = await navigator.storage?.estimate?.(); setUse({ used: e?.usage ?? 0, safe: (await navigator.storage?.persisted?.()) ?? false }) })() }, [])
  return (
    <section className="stack" id="backup"><h2>Backup</h2>
      <p>Your answers, recordings and photos are stored only in this browser, on this device. Your phone and your laptop each have their own library. To move work between them, download a backup on one and restore it on the other.</p>
      {settings.lastBackup && <p className="soft">Last backup: {settings.lastBackup.slice(0, 10)}</p>}
      <div className="row"><button type="button" className="main" disabled={busy} onClick={async () => { setBusy(true); try { download(`athenaeum-backup-${today}.json`, await exportBackup(), 'application/json'); await update({ lastBackup: now() }); say('Backup downloaded') } finally { setBusy(false) } }}>Download a backup</button>
        <button type="button" onClick={async () => download(`athenaeum-${today}.md`, await exportMarkdown(lessonTitle), 'text/markdown')}>Download as readable text</button></div>
      <div className="field"><label htmlFor="restore">Restore a backup</label><input id="restore" type="file" accept=".json,application/json" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setProblem(''); setP(undefined); try { setP(await previewBackup(await f.text())) } catch (x) { setProblem((x as Error).message) } }} /><span className="small soft">You’ll see what’s in it before anything changes.</span></div>
      {problem && <p className="alert" role="alert">{problem} Your existing work hasn’t been touched.</p>}
      {p && <div className="alert stack"><h3>This backup is from {p.createdAt.slice(0, 10)}</h3>
        <div className="scroll"><table><thead><tr><th scope="col">What</th><th scope="col">New here</th><th scope="col">Already here</th><th scope="col">Different</th></tr></thead><tbody>{p.counts.filter((c) => c.incoming).map((c) => <tr key={c.store}><th scope="row">{NAMES[c.store]}</th><td>{c.fresh}</td><td>{c.same}</td><td>{c.conflicts}</td></tr>)}</tbody></table></div>
        {p.conflicts > 0 && <p>{p.conflicts} {p.conflicts === 1 ? 'item is' : 'items are'} different on this device. Choose which to keep.</p>}
        <div className="row"><button type="button" className="main" onClick={() => void applyBackup(p, 'keep-mine').then(() => { setP(undefined); say('Backup restored') })}>{p.conflicts ? 'Restore, keeping what’s on this device' : 'Restore'}</button>
          {p.conflicts > 0 && <button type="button" onClick={() => void applyBackup(p, 'use-backup').then(() => { setP(undefined); say('Backup restored') })}>Restore, replacing with the backup</button>}<button type="button" onClick={() => setP(undefined)}>Cancel</button></div></div>}
      {use && <p className="soft">Using about {(use.used / 1048576).toFixed(1)} MB. {use.safe ? 'This browser has promised to keep your work.' : <>This browser may clear old data if space runs out. <button type="button" className="link" onClick={async () => { const ok = await navigator.storage?.persist?.(); setUse({ ...use, safe: !!ok }); say(ok ? 'The browser will keep your work' : 'The browser declined. Keep downloading backups.') }}>Ask it to keep my work</button></>}</p>}
    </section>
  )
}
