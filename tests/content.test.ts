import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { crossCheck, lessonText } from '../src/lib/content'
import { COURSE, EDITIONS, LESSONS, PROGRAMME, SOURCES } from '../src/lib/curriculum'
import { Prose } from '../src/ui/Prose'

const count = (s: string) => s.split(/\s+/).filter(Boolean).length

describe('curriculum', () => {
  it('has no broken references', () => expect(crossCheck(LESSONS, SOURCES)).toEqual([]))
  it('teaches 21 days and lists 20 subjects', () => {
    expect(LESSONS).toHaveLength(21)
    expect(COURSE.weeks.map((w) => w.week)).toEqual([1, 2, 3])
    expect(PROGRAMME.terms.flatMap((t) => t.subjects)).toHaveLength(20)
    expect(COURSE.id).toBe(PROGRAMME.terms[0].subjects[0].id)
  })
  it.each(LESSONS.map((l) => [l.id, l] as const))('%s is long enough, and says honestly how long it takes', (id, l) => {
    const words = count(lessonText(l))
    // Day 1 is short on purpose. Every other lesson has to be worth about 20 minutes.
    if (id !== 'm1-baseline') expect(words).toBeGreaterThan(3900)
    expect(Math.abs(l.minutes - words / 200), `${words} words, ${l.minutes} minutes`).toBeLessThanOrEqual(1)
  })
  it.each(LESSONS.map((l) => [l.id, l] as const))('%s is notes only, and every mark in it is displayed properly', (_, l) => {
    const text = lessonText(l)
    expect(renderToStaticMarkup(createElement(Prose, { text })).replace(/<[^>]*>/g, '')).not.toMatch(/\*|"|\b'|^#/m)
    for (const p of l.parts) expect(p.title).not.toMatch(/[*_]/)
    expect(text).not.toMatch(/\b(record yourself|write your answer|type your|in the box|voice note below|minutes to speak)\b/i)
  })
  it('has unique ids elsewhere, and no source that nothing uses', () => {
    for (const list of [SOURCES, EDITIONS]) expect(new Set(list.map((x) => x.id)).size).toBe(list.length)
    const used = new Set([COURSE.book.source, ...LESSONS.flatMap((l) => l.sources)])
    expect(SOURCES.filter((s) => !used.has(s.id)).map((s) => s.id)).toEqual([])
  })
  it('gets its own arithmetic right', () => {
    const near = (a: number, b: number, places = 2) => expect(a).toBeCloseTo(b, places)
    // Selling rice: one stair of fixed cost
    expect([60 * 400 - 16000, 100 * 400 - 50000, 145 * 400 - 50000]).toEqual([8000, -10000, 8000])
    // Being 90% sure ten times
    near(0.9 ** 10, 0.35); near(0.85 ** 5, 0.44)
    // Kemi's pitch
    near(0.3 * 1500000 - 50000, 400000); near(0.2 * 1500000 - 50000, 250000); near(350000 / 1500000, 0.233, 3); near(1 - 0.7 ** 10, 0.97)
    expect(18 * 25000).toBe(450000)
    // Compounding at 10%
    for (const [y, kept, taken] of [[1, 110000, 110000], [10, 259000, 200000], [20, 673000, 300000], [30, 1745000, 400000], [40, 4526000, 500000]]) {
      expect(Math.abs(100000 * 1.1 ** y - kept)).toBeLessThan(500); expect(100000 + 10000 * y).toBe(taken)
    }
    expect(100 * 1.1 ** 8).toBeGreaterThan(200); expect(100 * 0.9 ** 7).toBeLessThan(50)
    // Bisi's lunches, and Chuka's land
    expect(40 - 9 - 8).toBe(23); expect(2 + 5 + 4).toBe(11)
  })
})
