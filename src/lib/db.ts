import { openDB, type IDBPDatabase } from 'idb'
import type { Card } from './recall'
import type { Day } from './dates'

export interface Settings {
  id: 'settings'; name: string; tz: string; startDate: Day; minutes: 10 | 30 | 60; recallCap: number; intervals: number[]
  theme: 'light' | 'dark'; textSize: number; leading: number; onboarded: boolean; lastBackup?: string; updatedAt: string
}
/** Never edited after saving. A second go is a new attempt that names the first. */
export interface Attempt {
  id: string; courseId: string; contentVersion: number; lessonId: string; stepId: string; optionId?: string; prompt: string
  text: string; confidence?: number; mediaIds: string[]; hintsSeen: number; sawModel: boolean; revises?: string; createdAt: string
}
export interface Draft { id: string; text: string; optionId?: string; confidence?: number; mediaIds: string[]; hintsSeen: number; updatedAt: string }
export interface Progress { id: string; step: number; done: string[]; revealed: string[]; readingMode: boolean; startedAt?: string; completedAt?: string; updatedAt: string }
export interface SelfCheck { id: string; attemptId: string; ratings: Record<string, string>; note: string; createdAt: string; updatedAt: string }
export interface RecallLog { id: string; cardId: string; lessonId: string; verdict: string; text: string; day: Day; createdAt: string }
export interface Note { id: string; kind: 'thought' | 'quotation' | 'question' | 'observation'; words: string; comment: string; source: string; place: string; links: { to: string; relation: string; why: string }[]; createdAt: string; updatedAt: string }
export interface Debate { id: string; lessonId?: string; claim: string; turns: { ask: string; reply: string }[]; confidence: number; final: string; finalConfidence: number; createdAt: string }
export interface Judgment { id: string; claim: string; confidence: number; reasons: string; changeMind: string; revisit: Day; createdAt: string }
export interface Review { id: string; judgmentId: string; outcome: string; reasoning: string; confidence: number; createdAt: string }
export interface Quiz { id: string; set: string; guess: number; answers: { qid: string; confidence: number; correct: boolean }[]; createdAt: string }
export interface Talk { id: string; topic: string; takes: { mediaId?: string; text: string; seconds: number }[]; reflection: string; createdAt: string; updatedAt: string }
export interface Book { id: string; title: string; author: string; pages: number; page: number; createdAt: string; updatedAt: string }
export interface Media { id: string; type: string; seconds?: number; name: string; blob: Blob; createdAt: string }

export interface Records {
  settings: Settings; attempts: Attempt; drafts: Draft; progress: Progress; checks: SelfCheck; cards: Card; recallLog: RecallLog
  notes: Note; debates: Debate; judgments: Judgment; reviews: Review; quizzes: Quiz; talks: Talk; books: Book; media: Media
}
export type StoreName = keyof Records
export const STORES: StoreName[] = ['settings', 'attempts', 'drafts', 'progress', 'checks', 'cards', 'recallLog', 'notes', 'debates', 'judgments', 'reviews', 'quizzes', 'talks', 'books', 'media']
/** Records of what was thought at the time. These can be added, never rewritten. */
export const PERMANENT: StoreName[] = ['attempts', 'recallLog', 'debates', 'judgments', 'reviews', 'quizzes']

let conn: Promise<IDBPDatabase> | undefined
export const db = () =>
  (conn ??= openDB('athenaeum', 1, {
    upgrade(d) { for (const s of STORES) d.createObjectStore(s, { keyPath: 'id' }) },
    // Let a newer version of the site, open in another tab, upgrade the library.
    blocking(_c, _b, e) { (e.target as IDBDatabase).close(); conn = undefined },
  }))

const listeners = new Set<() => void>()
export const onChange = (f: () => void) => { listeners.add(f); return () => void listeners.delete(f) }
export const changed = () => listeners.forEach((f) => f())

export const newId = () => crypto.randomUUID()
export const now = () => new Date().toISOString()

export async function all<K extends StoreName>(s: K): Promise<Records[K][]> { return (await db()).getAll(s) }
export async function get<K extends StoreName>(s: K, id: string): Promise<Records[K] | undefined> { return (await db()).get(s, id) }
let busy = false
/** Runs one save at a time, so a double tap can't store the same permanent record twice. */
export async function once(work: () => Promise<unknown>) {
  if (busy) return
  busy = true
  try { await work() } finally { busy = false }
}

export async function save<K extends StoreName>(s: K, r: Records[K], quiet = false) {
  if (PERMANENT.includes(s)) await (await db()).add(s, r) // `add` fails if the record already exists
  else await (await db()).put(s, r)
  if (!quiet) changed()
}
export async function remove(s: Exclude<StoreName, 'attempts'>, id: string) { await (await db()).delete(s, id); changed() }

/** Back to day 1. Clears what was read and the questions that came from it, both or neither. Nothing the reader once wrote is touched. */
export async function startAgain() {
  const tx = (await db()).transaction(['progress', 'cards'], 'readwrite')
  await Promise.all([tx.objectStore('progress').clear(), tx.objectStore('cards').clear(), tx.done])
  changed()
}

export const defaults = (today: Day): Settings => ({
  id: 'settings', name: '', tz: 'Africa/Lagos', startDate: today, minutes: 60, recallCap: 8, intervals: [1, 3, 7, 21, 60],
  theme: 'light', textSize: 1, leading: 1.6, onboarded: false, updatedAt: now(),
})
