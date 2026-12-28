import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { addDays, dayIn, daysBetween, plainDay, startDay } from '../src/lib/dates'
import { answer, spread, type Card } from '../src/lib/recall'
import { calibrate } from '../src/lib/calibration'
import { all, db, get, save, startAgain, STORES, type Attempt } from '../src/lib/db'
import { applyBackup, exportBackup, exportMarkdown, previewBackup } from '../src/lib/backup'

const card = (id: string, due: string, stage = -1): Card => ({ id, due, stage, lessonId: 'l', prompt: 'p', answer: 'a', kind: 'recall', createdAt: `2027-01-01T00:00:0${id.length}Z`, updatedAt: '' })

describe('dates', () => {
  it('uses the local day in Lagos, not UTC', () => {
    expect(dayIn('Africa/Lagos', new Date('2027-01-31T23:30:00Z'))).toBe('2027-02-01')
    expect(dayIn('America/New_York', new Date('2027-02-01T03:00:00Z'))).toBe('2027-01-31')
  })
  it('crosses months and leap years', () => {
    expect(addDays('2028-02-28', 2)).toBe('2028-03-01')
    expect(daysBetween('2027-12-31', '2028-01-01')).toBe(1)
  })
})

describe('starting', () => {
  it('counts from each reader’s own first reading, on their own calendar', () => {
    expect(startDay([], 'Africa/Lagos')).toBeUndefined()
    const read = [{ startedAt: '2027-03-04T09:00:00Z', updatedAt: '2027-03-05T09:00:00Z' }, { startedAt: '2027-03-01T23:30:00Z', updatedAt: '2027-03-09T09:00:00Z' }]
    expect(startDay(read, 'Africa/Lagos')).toBe('2027-03-02')
    expect(startDay([...read, { updatedAt: '2027-02-10T09:00:00Z' }], 'Africa/Lagos')).toBe('2027-02-10')
    expect(plainDay('2027-03-02')).toBe('2 March 2027')
  })
  it('clears the reading and its questions, and nothing else', async () => {
    const d = await db(); for (const s of STORES) { await d.clear(s); await d.put(s, { id: s }) }
    await startAgain()
    const left = await Promise.all(STORES.map(async (s) => [s, await d.count(s)] as const))
    expect(left.filter(([, n]) => !n).map(([s]) => s)).toEqual(['progress', 'cards'])
  })
})

describe('recall', () => {
  it('moves through 1, 3, 7, 21 and 60 days and then stays at 60', () => {
    let c = card('a', '2027-01-02'), day = '2027-01-02'
    const waits: number[] = []
    for (let i = 0; i < 6; i++) { c = answer(c, 'explained', day); waits.push(daysBetween(day, c.due)); day = c.due }
    expect(waits).toEqual([3, 7, 21, 60, 60, 60])
  })
  it('shortens after a miss and never punishes a deferral', () => {
    const c = card('a', '2027-01-10', 2)
    const missed = answer(c, 'missed', '2027-01-10')
    expect([missed.due, missed.stage]).toEqual(['2027-01-11', 0])
    expect(daysBetween('2027-01-11', answer(missed, 'explained', '2027-01-11').due)).toBe(7)
    const put = answer(c, 'deferred', '2027-01-10')
    expect([put.due, put.stage]).toEqual(['2027-01-11', 2])
  })
  it('spreads a month away over later days without exceeding the cap', () => {
    const cards = Array.from({ length: 20 }, (_, i) => card(`c${i}`, addDays('2027-01-01', i % 5)))
    const out = spread(cards, '2027-02-10', 6)
    const load = new Map<string, number>()
    for (const c of out) { const d = c.due <= '2027-02-10' ? '2027-02-10' : c.due; load.set(d, (load.get(d) ?? 0) + 1) }
    expect([...load.values()]).toEqual([6, 6, 6, 2])
    expect(spread(out, '2027-02-10', 6)).toEqual(out)
  })
  it('counts work already done today', () => {
    expect(spread([card('a', '2027-01-01')], '2027-01-05', 3, 3)[0].due).toBe('2027-01-06')
  })
})

describe('saved confidence tests', () => {
  it('works out average confidence and the number right', () => {
    expect(calibrate([{ confidence: 90, correct: true }, { confidence: 60, correct: false }])).toEqual({ confidence: 75, right: 1 })
    expect(calibrate([])).toEqual({ confidence: 0, right: 0 })
  })
})

const attempt = (id: string, text: string): Attempt => ({ id, text, courseId: 'metacognition', contentVersion: 1, lessonId: 'm1-baseline', stepId: 'first-answer', prompt: 'Why?', confidence: 70, mediaIds: ['m1'], hintsSeen: 0, sawModel: false, createdAt: '2027-01-04T08:00:00.000Z' })

describe('the permanent record and backups', () => {
  beforeEach(async () => { const d = await db(); for (const s of STORES) await d.clear(s) })
  const seed = async () => {
    await save('attempts', attempt('a1', 'Ọkọ́ is a hoe'))
    await save('media', { id: 'm1', type: 'audio/webm', name: 'take', blob: new Blob([new Uint8Array([0, 255, 7, 128])], { type: 'audio/webm' }), createdAt: '' })
    await save('notes', { id: 'n1', kind: 'thought', words: 'w', comment: 'c', source: '', place: '', links: [{ to: 'a1', relation: 'supports', why: 'because' }], createdAt: 'x', updatedAt: 'y' })
    await save('cards', card('c1', '2027-03-01', 2))
  }
  it('refuses to overwrite a saved attempt', async () => {
    await save('attempts', attempt('a1', 'first'))
    await expect(save('attempts', attempt('a1', 'changed'))).rejects.toThrow()
    expect((await get('attempts', 'a1'))!.text).toBe('first')
  })
  it('restores notes, links, dates and recordings into an empty library', async () => {
    await seed()
    const file = await exportBackup()
    const d = await db(); for (const s of STORES) await d.clear(s)
    const p = await previewBackup(file)
    expect(p.conflicts).toBe(0)
    expect(await all('attempts')).toHaveLength(0) // a preview writes nothing
    await applyBackup(p, 'keep-mine')
    expect((await get('attempts', 'a1'))!.text).toBe('Ọkọ́ is a hoe')
    expect((await get('notes', 'n1'))!.links[0].to).toBe('a1')
    expect((await get('cards', 'c1'))!.due).toBe('2027-03-01')
    const m = (await get('media', 'm1'))!
    expect(m.blob.type).toBe('audio/webm')
    expect([...new Uint8Array(await m.blob.arrayBuffer())]).toEqual([0, 255, 7, 128])
  })
  it('shows conflicts and keeps existing work unless told otherwise', async () => {
    await seed()
    const file = await exportBackup()
    await save('notes', { ...(await get('notes', 'n1'))!, words: 'newer' })
    const p = await previewBackup(file)
    expect(p.conflicts).toBe(1)
    await applyBackup(p, 'keep-mine'); expect((await get('notes', 'n1'))!.words).toBe('newer')
    await applyBackup(p, 'use-backup'); expect((await get('notes', 'n1'))!.words).toBe('w')
  })
  it('rejects cut-off, altered and foreign files without touching anything', async () => {
    await seed()
    const file = await exportBackup()
    for (const bad of [file.slice(0, -40), file.replace('is a hoe', 'is a car'), '{"hello":1}', '']) await expect(previewBackup(bad)).rejects.toThrow()
    expect((await get('attempts', 'a1'))!.text).toBe('Ọkọ́ is a hoe')
  })
  it('brings back every field of every kind of record', async () => {
    const at = '2027-01-01T00:00:00.000Z'
    await seed()
    await save('talks', { id: 't', topic: 'x', takes: [{ mediaId: 'm1', text: '', seconds: 2 }], reflection: 'r', createdAt: at, updatedAt: at })
    await save('quizzes', { id: 'q', set: 'one', guess: 3, answers: [{ qid: 'a1', confidence: 70, correct: true, extra: 1 } as never], createdAt: at })
    await save('debates', { id: 'd', claim: 'c', turns: [{ ask: 'a', reply: 'b', extra: 1 } as never], confidence: 1, final: 'f', finalConfidence: 2, createdAt: at })
    await save('progress', { id: 'p', step: 1, done: ['a'], revealed: [], readingMode: false, completedAt: at, updatedAt: at })
    await save('judgments', { id: 'j', claim: 'c', confidence: 5, reasons: 'r', changeMind: 'm', revisit: '2027-02-01', createdAt: at })
    await save('reviews', { id: 'r', judgmentId: 'j', outcome: 'o', reasoning: 'r', confidence: 3, createdAt: at })
    await save('drafts', { id: 'dr', text: 't', optionId: 'o', confidence: 4, mediaIds: ['m1'], hintsSeen: 1, updatedAt: at })
    await save('checks', { id: 'c', attemptId: 'a1', ratings: { k: 'Demonstrated' }, note: '', createdAt: at, updatedAt: at })
    await save('recallLog', { id: 'l', cardId: 'c1', lessonId: 'l', verdict: 'explained', text: 't', day: '2027-01-02', createdAt: at })
    await save('books', { id: 'b', title: 't', author: 'a', pages: 9, page: 3, createdAt: at, updatedAt: at })
    await save('settings', { id: 'settings', name: '', tz: 'Africa/Lagos', startDate: '2027-01-01', minutes: 60, recallCap: 8, intervals: [1, 3], theme: 'light', textSize: 1, leading: 1.6, onboarded: true, updatedAt: at })
    const snap = async () => Object.fromEntries(await Promise.all(STORES.filter((s) => s !== 'media').map(async (s) => [s, await all(s)])))
    const before = await snap()
    for (const rows of Object.values(before)) expect((rows as unknown[]).length).toBeGreaterThan(0)
    const file = await exportBackup()
    const d = await db(); for (const s of STORES) await d.clear(s)
    await applyBackup(await previewBackup(file), 'keep-mine')
    expect(await snap()).toEqual(before)
  })
  it('writes a readable export', async () => {
    await seed()
    expect(await exportMarkdown((x) => x)).toContain('> Ọkọ́ is a hoe')
  })
})
