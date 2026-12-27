import { describe, expect, it } from 'vitest'
import { crossCheck } from '../src/lib/content'
import { COURSE, EDITIONS, LESSONS, PRACTICE, PROGRAMME, QUIZ, SOURCES, WEEKS } from '../src/lib/curriculum'
import companion from '../content/courses/metacognition/companion.yaml'

describe('curriculum', () => {
  it('has no broken references', () => expect(crossCheck(WEEKS, SOURCES, QUIZ)).toEqual([]))
  it('teaches 21 days and lists 20 subjects', () => {
    expect(LESSONS).toHaveLength(21)
    expect(PROGRAMME.terms.flatMap((t) => t.subjects)).toHaveLength(20)
    expect(COURSE.id).toBe(PROGRAMME.terms[0].subjects[0].id)
  })
  it('gives every lesson a worked example, definitions, a summary and a recall card', () => {
    expect(Object.keys(companion as object).sort()).toEqual(LESSONS.map((l) => l.id).sort())
    for (const l of LESSONS) {
      expect(l.steps.some((s) => s.id === 'worked-example'), l.id).toBe(true)
      expect(l.terms.length * l.plain.length * l.recall.length, l.id).toBeGreaterThan(0)
    }
  })
  it('makes the student try before any model answer, except in exams, which have no hints', () => {
    for (const l of LESSONS) {
      expect(l.steps.some((s) => ['attempt', 'debate', 'calibration'].includes(s.type)), l.id).toBe(true)
      for (const s of l.steps) if (s.type === 'attempt' && s.exam) expect(s.hints, `${l.id}/${s.id}`).toEqual([])
    }
  })
  it('has two sets of 20 distinct questions with balanced answers', () => {
    const ids = Object.values(QUIZ).flat().map((q) => q.id)
    expect(new Set(ids).size).toBe(40)
    for (const set of Object.values(QUIZ)) { const a = set.filter((q) => q.answer === 'a').length; expect(a).toBeGreaterThanOrEqual(8); expect(a).toBeLessThanOrEqual(12) }
  })
  it('has unique ids elsewhere', () => {
    for (const list of [SOURCES, EDITIONS, PRACTICE.debates, PRACTICE.topics]) expect(new Set(list.map((x) => x.id)).size).toBe(list.length)
  })
  it('gets its own arithmetic right', () => {
    expect(200000 - 195000).toBe(5000)
    expect(Math.floor(1000000 / 65000)).toBe(15)
    expect(15 * 65000 + 65000 - 1000000).toBe(40000)
    expect(15 * (100000 - 65000)).toBe(525000)
    expect(0.3 * 1500000 - 50000).toBe(400000)
    expect(0.2 * 1500000 - 50000).toBe(250000)
    expect(350000 / 1500000).toBeCloseTo(0.2333, 3)
    expect(60 * 2000 - 60 * 1200 - 40000).toBe(8000)
    expect(100 * 1500 - 100 * 1200 - 40000).toBe(-10000)
    expect(Math.ceil(40000 / 300)).toBe(134)
    expect((10 * 200000 + 50000000) / 11).toBeGreaterThan(4700000)
    expect(200000).toBeLessThan((10 * 200000 + 50000000) / 11 / 20)
    expect(1 - (5 / 6) ** 4).toBeCloseTo(0.518, 3)
    let none = 1; for (let i = 0; i < 23; i++) none *= (365 - i) / 365
    expect(1 - none).toBeCloseTo(0.507, 3)
  })
})
