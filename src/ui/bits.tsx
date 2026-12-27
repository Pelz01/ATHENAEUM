import { useEffect, useState, type ReactNode } from 'react'
import { get, type Media } from '../lib/db'
import { source } from '../lib/curriculum'
import { shortDay } from '../lib/dates'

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

export const Words = ({ list }: { list: { term: string; meaning: string }[] }) => <dl className="words">{list.map((t) => <div key={t.term}><dt>{t.term}</dt><dd>{t.meaning}</dd></div>)}</dl>

export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000)
}
