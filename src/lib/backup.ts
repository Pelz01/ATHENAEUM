import { z } from 'zod'
import { db, STORES, changed, now, type Records, type StoreName, type Media } from './db'

export const FORMAT = 1
// Every shape is loose: checking a backup must never drop a field it doesn't know about.
const row = z.looseObject({ id: z.string().min(1) })
const shapes: Partial<Record<StoreName, z.ZodType>> = {
  attempts: row.extend({ lessonId: z.string(), stepId: z.string(), text: z.string(), createdAt: z.string(), mediaIds: z.array(z.string()) }),
  cards: row.extend({ prompt: z.string(), answer: z.string(), stage: z.number(), due: z.string().regex(/^\d{4}-\d\d-\d\d$/) }),
  notes: row.extend({ words: z.string(), links: z.array(z.looseObject({ to: z.string(), relation: z.string(), why: z.string() })) }),
  progress: row.extend({ step: z.number(), done: z.array(z.string()), revealed: z.array(z.string()) }),
  debates: row.extend({ claim: z.string(), turns: z.array(z.looseObject({ ask: z.string(), reply: z.string() })) }),
  quizzes: row.extend({ set: z.string(), answers: z.array(z.looseObject({ qid: z.string(), confidence: z.number(), correct: z.boolean() })) }),
  talks: row.extend({ takes: z.array(z.looseObject({ text: z.string(), seconds: z.number() })) }),
  settings: row.extend({ tz: z.string(), minutes: z.union([z.literal(10), z.literal(30), z.literal(60)]), intervals: z.array(z.number().positive()).min(1), recallCap: z.number().positive() }),
  media: row.extend({ type: z.string(), data: z.string() }),
}
const File_ = z.object({ app: z.literal('athenaeum'), format: z.number().int().max(FORMAT), createdAt: z.string(), checksum: z.string(), stores: z.record(z.string(), z.array(z.unknown())) })

const toB64 = async (b: Blob) => {
  const bytes = new Uint8Array(await b.arrayBuffer())
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
const fromB64 = (s: string, type: string) => new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], { type })
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('')

export async function exportBackup(): Promise<string> {
  const d = await db()
  const stores: Record<string, unknown[]> = {}
  for (const s of STORES) {
    const rows = await d.getAll(s)
    stores[s] = s === 'media' ? await Promise.all((rows as Media[]).map(async ({ blob, ...m }) => ({ ...m, data: await toB64(blob) }))) : rows
  }
  return JSON.stringify({ app: 'athenaeum', format: FORMAT, createdAt: now(), checksum: await sha(JSON.stringify(stores)), stores })
}

export interface Preview { createdAt: string; counts: { store: StoreName; incoming: number; fresh: number; same: number; conflicts: number }[]; conflicts: number; rows: Record<string, { id: string }[]> }

const canon = (v: unknown): string => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x))

/** Reads and checks a backup without writing anything. Throws a readable message if it cannot be trusted. */
export async function previewBackup(text: string): Promise<Preview> {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw new Error('This file is not a complete Athenaeum backup. It may have been cut short while downloading.') }
  const f = File_.safeParse(raw)
  if (!f.success) throw new Error('This file is not an Athenaeum backup, or it came from a newer version of the site.')
  if ((await sha(JSON.stringify(f.data.stores))) !== f.data.checksum) throw new Error('This backup has been changed or damaged since it was made, so nothing was restored.')
  const d = await db()
  const out: Preview = { createdAt: f.data.createdAt, counts: [], conflicts: 0, rows: {} }
  for (const s of STORES) {
    const rows = z.array(shapes[s] ?? row).safeParse(f.data.stores[s] ?? [])
    if (!rows.success) throw new Error(`The “${s}” part of this backup is damaged, so nothing was restored.`)
    let incoming = rows.data as { id: string }[]
    if (s === 'media') {
      try { incoming = (incoming as unknown as (Media & { data: string })[]).map(({ data, ...m }) => ({ ...m, blob: fromB64(data, m.type) })) }
      catch { throw new Error('A recording or photo in this backup is damaged, so nothing was restored.') }
    }
    const c = { store: s, incoming: incoming.length, fresh: 0, same: 0, conflicts: 0 }
    for (const r of incoming) {
      const mine = await d.get(s, r.id)
      if (!mine) c.fresh++
      else if (s === 'media' || canon(mine) === canon(r)) c.same++
      else c.conflicts++
    }
    out.counts.push(c); out.conflicts += c.conflicts; out.rows[s] = incoming
  }
  return out
}

/** Writes everything in one transaction: either all of it lands or none of it does. */
export async function applyBackup(p: Preview, onConflict: 'keep-mine' | 'use-backup') {
  const d = await db()
  const tx = d.transaction(STORES, 'readwrite')
  for (const s of STORES) {
    const store = tx.objectStore(s)
    for (const r of p.rows[s] ?? []) if (onConflict === 'use-backup' || !(await store.get(r.id))) store.put(r)
  }
  await tx.done
  changed()
}

const q = (s: string) => s.split('\n').map((l) => `> ${l}`).join('\n')
export async function exportMarkdown(titleOf: (lessonId: string) => string): Promise<string> {
  const d = await db()
  const g = <K extends StoreName>(s: K) => d.getAll(s) as Promise<Records[K][]>
  const [attempts, notes, debates, judgments, reviews, talks] = await Promise.all([g('attempts'), g('notes'), g('debates'), g('judgments'), g('reviews'), g('talks')])
  const by = <T extends { createdAt: string }>(a: T[]) => a.sort((x, y) => x.createdAt.localeCompare(y.createdAt))
  const o = ['# Athenaeum: collected work', `Exported ${now().slice(0, 10)}. Lines marked with > are in the student's own words, except in quotations.`]
  o.push('## Attempts')
  for (const a of by(attempts)) o.push(`### ${titleOf(a.lessonId)}\n\n${a.createdAt.slice(0, 16).replace('T', ' ')} UTC${a.confidence == null ? '' : `, confidence ${a.confidence}%`}${a.sawModel ? ', written after seeing the model answer' : ''}${a.revises ? ', a revision' : ''}\n\n**Asked:** ${a.prompt}\n\n${q(a.text || '(recording or photo only)')}`)
  o.push('## Debates')
  for (const x of by(debates)) o.push(`### ${x.claim}\n\n${x.turns.map((t) => `**${t.ask}**\n\n${q(t.reply)}`).join('\n\n')}\n\n**Final position (${x.confidence}% to ${x.finalConfidence}%)**\n\n${q(x.final)}`)
  o.push('## Judgments')
  for (const j of by(judgments)) o.push(`### ${j.claim}\n\n${j.createdAt.slice(0, 10)}, confidence ${j.confidence}%, revisit ${j.revisit}\n\n**Reasons**\n\n${q(j.reasons)}\n\n**What would change my mind**\n\n${q(j.changeMind)}${by(reviews.filter((r) => r.judgmentId === j.id)).map((r) => `\n\n**Reviewed ${r.createdAt.slice(0, 10)}, confidence ${r.confidence}%**\n\n${q(r.outcome)}\n\n${q(r.reasoning)}`).join('')}`)
  o.push('## Commonplace book')
  for (const n of by(notes)) o.push(`### ${n.kind[0].toUpperCase() + n.kind.slice(1)}, ${n.createdAt.slice(0, 10)}\n\n${n.kind === 'quotation' ? `“${n.words}”` : q(n.words)}${n.source ? `\n\nSource: ${n.source}${n.place ? `, ${n.place}` : ''}` : ''}${n.comment ? `\n\n**My comment**\n\n${q(n.comment)}` : ''}`)
  o.push('## Talks')
  for (const t of by(talks)) o.push(`### ${t.topic}\n\n${t.takes.map((k, i) => `**Take ${i + 1}** (${Math.round(k.seconds)} seconds)\n\n${q(k.text || '(recording only)')}`).join('\n\n')}\n\n${q(t.reflection)}`)
  return o.join('\n\n') + '\n'
}
