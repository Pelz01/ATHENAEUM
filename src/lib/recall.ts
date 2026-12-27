import { addDays, type Day } from './dates'

export interface Card {
  id: string
  lessonId: string
  prompt: string
  answer: string
  kind: 'recall' | 'challenge'
  /** Position in the interval list; -1 means it has never been answered. */
  stage: number
  due: Day
  createdAt: string
  updatedAt: string
}
export type Verdict = 'missed' | 'explained' | 'deferred'

export const DEFAULT_INTERVALS = [1, 3, 7, 21, 60]

/** A miss drops two stages and returns tomorrow. An explanation moves on. Deferring keeps the stage. */
export function answer(card: Card, verdict: Verdict, today: Day, intervals = DEFAULT_INTERVALS): Card {
  const updatedAt = new Date().toISOString()
  if (verdict === 'deferred') return { ...card, due: addDays(today, 1), updatedAt }
  if (verdict === 'missed') return { ...card, stage: Math.max(-1, card.stage - 2), due: addDays(today, intervals[0]), updatedAt }
  const stage = Math.min(card.stage + 1, intervals.length - 1)
  // The first interval was already spent waiting for this first answer.
  const wait = intervals[Math.min(stage + 1, intervals.length - 1)]
  return { ...card, stage, due: addDays(today, wait), updatedAt }
}

/**
 * Keeps today's queue under the cap. Overdue cards beyond it move to the next days with room,
 * oldest first, so a long absence never returns as one enormous pile.
 */
export function spread(cards: Card[], today: Day, cap: number, doneToday = 0): Card[] {
  const limit = Math.max(1, cap)
  const load = new Map<Day, number>([[today, doneToday]])
  for (const c of cards) if (c.due > today) load.set(c.due, (load.get(c.due) ?? 0) + 1)
  const placed = new Map<string, Day>()
  const waiting = cards.filter((c) => c.due <= today).sort((a, b) => a.due.localeCompare(b.due) || a.createdAt.localeCompare(b.createdAt))
  let day = today
  for (const c of waiting) {
    while ((load.get(day) ?? 0) >= limit) day = addDays(day, 1)
    load.set(day, (load.get(day) ?? 0) + 1)
    placed.set(c.id, day)
  }
  // A card placed today keeps its original due date, so it stays first in line if today is skipped.
  return cards.map((c) => {
    const d = placed.get(c.id)
    return d && d !== today ? { ...c, due: d } : c
  })
}

export const dueToday = (cards: Card[], today: Day) => cards.filter((c) => c.due <= today).sort((a, b) => a.due.localeCompare(b.due))
