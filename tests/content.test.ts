import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { crossCheck, lessonText } from '../src/lib/content'
import { courseOf, COURSES, EDITIONS, LESSONS as HEADS, PROGRAMME, readLesson, SOURCES } from '../src/lib/curriculum'
import { Prose } from '../src/ui/Prose'

const LESSONS = await Promise.all(HEADS.map((l) => readLesson(l.id)))
const count = (s: string) => s.split(/\s+/).filter(Boolean).length

describe('curriculum', () => {
  it('has no broken references', () => { for (const c of COURSES) expect(crossCheck(LESSONS.filter((l) => courseOf(l.id) === c), SOURCES)).toEqual([]) })
  it('teaches 21 days in every written course, and lists 20 subjects', () => {
    for (const c of COURSES) { expect(c.lessons, c.id).toHaveLength(21); expect(c.weeks.map((w) => w.week)).toEqual([1, 2, 3]); expect(c.book, c.id).toBeTruthy() }
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length)
    expect(PROGRAMME.terms.flatMap((t) => t.subjects)).toHaveLength(20)
    expect(COURSES[0].id).toBe(PROGRAMME.terms[0].subjects[0].id)
  })
  it.each(LESSONS.map((l) => [l.id, l] as const))('%s is long enough, and says honestly how long it takes', (id, l) => {
    const words = count(lessonText(l))
    // Day 1 is short on purpose. Every other lesson has to be worth about 25 minutes.
    if (id !== 'm1-baseline') expect(words).toBeGreaterThan(4600)
    expect(Math.abs(l.minutes - words / 200), `${words} words, ${l.minutes} minutes`).toBeLessThanOrEqual(1)
  })
  it.each(LESSONS.map((l) => [l.id, l] as const))('%s is notes only, and every mark in it is displayed properly', (_, l) => {
    const text = lessonText(l)
    expect(renderToStaticMarkup(createElement(Prose, { text })).replace(/<[^>]*>/g, '')).not.toMatch(/\*|"|\b'|^#/m)
    for (const p of l.parts) expect(p.title).not.toMatch(/[*_]/)
    expect(text).not.toMatch(/\b(record yourself|write your answer|type your|(write|type|answer|put it) (it |this |that )?in the box( below)?|voice note below|minutes to speak)\b/i)
  })
  it('has unique ids elsewhere, and no source that nothing uses', () => {
    for (const list of [SOURCES, EDITIONS]) expect(new Set(list.map((x) => x.id)).size).toBe(list.length)
    const used = new Set([...COURSES.map((c) => c.book.id), ...LESSONS.flatMap((l) => l.sources)])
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
    // The bag, the dress and the phone; the shop's loan; the calculator that lied
    expect([8000 / 0.8, 150000 / 0.75, 0.2 * 1e6, 0.27 * 1e6]).toEqual([10000, 200000, 200000, 270000]); near(1600 / 9600, 0.167, 3); near(252 * 1.2, 302.4)
    // Tailors in a city, loaves in a town, and eight cups of tea
    expect((3e6 * 2) / (2 * 300)).toBe(10000); expect((200000 / 2) / 5).toBe(20000)
    const pick = (n: number, k: number): number => (k ? (pick(n - 1, k - 1) * n) / k : 1); expect(pick(8, 4)).toBe(70); expect(pick(4, 3) * pick(4, 1) + 1).toBe(17)
    // Shared birthdays among 23 people, and 45 in Yoruba
    near(1 - Array.from({ length: 23 }, (_, i) => (365 - i) / 365).reduce((a, b) => a * b), 0.507, 3); expect(3 * 20 - 10 - 5).toBe(45)
    // Bisi's lunches, and Chuka's land
    expect(40 - 9 - 8).toBe(23); expect(2 + 5 + 4).toBe(11)
    // Bridge Market: the two cloth stalls, the short cut that slows everybody down, and who rings about the light
    const earn = (price: number, sold: number) => (price - 4200) * sold; expect([earn(6000, 10), earn(5500, 18), earn(6000, 2), earn(5500, 11), earn(5900, 20)]).toEqual([18000, 23400, 3600, 14300, 34000])
    expect([20 + 45, 40 + 40, 40 + 45]).toEqual([65, 80, 85]); for (const [n, dark] of [[2, 0.04], [5, 0.13], [40, 0.19]]) near((2 / 10) ** (n / (n - 1)), dark)
    // Hawks and doves, a vote of 21, 21 and 21 that goes round in a circle, and the envelope
    near((50 - 100) / 2, -25); near(50 / 100, 0.5); near(50 / 500, 0.1)
    const votes = ['BAC', 'CBA', 'ACB'], beats = (x: string, y: string) => votes.filter((v) => v.indexOf(x) < v.indexOf(y)).length; expect([beats('B', 'A'), beats('A', 'C'), beats('C', 'B')]).toEqual([2, 2, 2])
    expect(63 * 60000).toBe(3780000); expect(7140000 / 50).toBe(142800); near(7140000 / 3780000, 1.89)
    // Five friends and the friends they see, the list at the gate, two years of fans, and six doors
    const friends = [4, 2, 2, 1, 1], sum = (x: number[]) => x.reduce((a, b) => a + b); near(sum(friends) / 5, 2); near(sum(friends.map((f) => f * f)) / sum(friends), 2.6)
    expect([77 + 9 + 8 + 9, 103 - 9, 94 - 12]).toEqual([103, 94, 82]); expect([(6000 - 800), 6 * 104, 5200 * 6 * 104, 3 * 5000]).toEqual([5200, 624, 3244800, 15000]); expect(64 / 2 ** 6).toBe(1)
  })
})
