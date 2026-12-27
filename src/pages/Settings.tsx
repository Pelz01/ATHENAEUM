import { useEffect, useState } from 'react'
import { applyBackup, exportBackup, exportMarkdown, previewBackup, type Preview } from '../lib/backup'
import { lessonTitle } from '../lib/curriculum'
import { now, type Settings as S } from '../lib/db'
import { useApp } from '../lib/hooks'
import { download } from '../ui/bits'
import { useSaved } from './Saved'

const NAMES: Record<string, string> = { settings: 'Settings', attempts: 'Answers', drafts: 'Unfinished answers', progress: 'Lesson progress', checks: 'Self-assessments', cards: 'Recall questions', recallLog: 'Recall history', notes: 'Commonplace entries', debates: 'Debates', judgments: 'Judgments', reviews: 'Reviews', quizzes: 'Calibration results', talks: 'Talks', books: 'Books', media: 'Recordings and photos' }

export function Settings() {
  const { settings: s, update } = useApp()
  const saved = useSaved()
  const pick = <K extends keyof S>(k: K, v: S[K]) => void update({ [k]: v })
  return (
    <div className="narrow stack-lg">
      <h1>Settings</h1>
      <section className="stack"><h2>Reading</h2>
        <fieldset><legend>Colours</legend><div className="scale">{([['light', 'White page, black text'], ['dark', 'Dark page, light text']] as const).map(([k, t]) => <label key={k}><input type="radio" name="theme" checked={s.theme === k} onChange={() => pick('theme', k)} /><span>{t}</span></label>)}</div></fieldset>
        <fieldset><legend>Text size</legend><div className="scale">{([[0.9, 'Smaller'], [1, 'Normal'], [1.15, 'Larger'], [1.3, 'Largest']] as const).map(([k, t]) => <label key={k}><input type="radio" name="size" checked={s.textSize === k} onChange={() => pick('textSize', k)} /><span>{t}</span></label>)}</div></fieldset>
        <fieldset><legend>Space between lines</legend><div className="scale">{([[1.45, 'Tighter'], [1.6, 'Normal'], [1.85, 'Wider']] as const).map(([k, t]) => <label key={k}><input type="radio" name="lead" checked={s.leading === k} onChange={() => pick('leading', k)} /><span>{t}</span></label>)}</div></fieldset>
      </section>
      <Backup />
      {saved && Object.values(saved).some((x) => x.length) && <section className="stack"><h2>Things you saved before</h2><p>Your answers, notes and recordings from an earlier version of this site are still here.</p><p><a className="button" href="#/saved">Open them</a></p></section>}
    </div>
  )
}

function Backup() {
  const { update, say, today, settings } = useApp(), saved = useSaved()
  const [use, setUse] = useState<{ used: number; safe: boolean }>()
  const [p, setP] = useState<Preview>(), [problem, setProblem] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => { void (async () => { const e = await navigator.storage?.estimate?.(); setUse({ used: e?.usage ?? 0, safe: (await navigator.storage?.persisted?.()) ?? false }) })() }, [])
  return (
    <section className="stack" id="backup"><h2>Backup</h2>
      <p>Which lessons you’ve finished is remembered only in this browser, on this device. Your phone and your laptop don’t know about each other. To move your place from one to the other, download a backup here and restore it there.</p>
      {settings.lastBackup && <p className="soft">Last backup: {settings.lastBackup.slice(0, 10)}</p>}
      <div className="row"><button type="button" className="main" disabled={busy} onClick={async () => { setBusy(true); try { download(`athenaeum-backup-${today}.json`, await exportBackup(), 'application/json'); await update({ lastBackup: now() }); say('Backup downloaded') } finally { setBusy(false) } }}>Download a backup</button>
        {saved && Object.values(saved).some((x) => x.length) && <button type="button" onClick={async () => download(`athenaeum-${today}.md`, await exportMarkdown(lessonTitle), 'text/markdown')}>Download what I wrote as text</button>}</div>
      <div className="field"><label htmlFor="restore">Restore a backup</label><input id="restore" type="file" accept=".json,application/json" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setProblem(''); setP(undefined); try { setP(await previewBackup(await f.text())) } catch (x) { setProblem((x as Error).message) } }} /><span className="small soft">You’ll see what’s in it before anything changes.</span></div>
      {problem && <p className="alert" role="alert">{problem} Nothing here has been changed.</p>}
      {p && <div className="alert stack"><h3>This backup is from {p.createdAt.slice(0, 10)}</h3>
        <div className="scroll"><table><thead><tr><th scope="col">What</th><th scope="col">New here</th><th scope="col">Already here</th><th scope="col">Different</th></tr></thead><tbody>{p.counts.filter((c) => c.incoming).map((c) => <tr key={c.store}><th scope="row">{NAMES[c.store]}</th><td>{c.fresh}</td><td>{c.same}</td><td>{c.conflicts}</td></tr>)}</tbody></table></div>
        {p.conflicts > 0 && <p>{p.conflicts} {p.conflicts === 1 ? 'item is' : 'items are'} different on this device. Choose which to keep.</p>}
        <div className="row"><button type="button" className="main" onClick={() => void applyBackup(p, 'keep-mine').then(() => { setP(undefined); say('Backup restored') })}>{p.conflicts ? 'Restore, keeping what’s on this device' : 'Restore'}</button>
          {p.conflicts > 0 && <button type="button" onClick={() => void applyBackup(p, 'use-backup').then(() => { setP(undefined); say('Backup restored') })}>Restore, replacing with the backup</button>}<button type="button" onClick={() => setP(undefined)}>Cancel</button></div></div>}
      {use && <p className="soft">Using about {(use.used / 1048576).toFixed(1)} MB. {use.safe ? 'This browser has promised to keep it.' : <>This browser may clear old data if space runs out. <button type="button" className="link" onClick={async () => { const ok = await navigator.storage?.persist?.(); setUse({ ...use, safe: !!ok }); say(ok ? 'The browser will keep everything' : 'The browser declined. Keep downloading backups.') }}>Ask it to keep everything</button></>}</p>}
    </section>
  )
}
