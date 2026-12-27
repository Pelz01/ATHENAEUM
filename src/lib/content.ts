import { z } from 'zod'

const id = z.string().regex(/^[a-z0-9-]+$/)
const minutes = z.union([z.literal(10), z.literal(30), z.literal(60)])
/** `depth` is the shortest session in which a step appears: 10, 30 or 60 minutes. */
const base = { id, title: z.string().min(1), depth: minutes.default(10) }

const Option = z.object({ id, label: z.string(), prompt: z.string(), model: z.string().optional() })

const Step = z.discriminatedUnion('type', [
  z.object({ ...base, type: z.literal('reading'), body: z.string().min(80), sources: z.array(id).default([]) }),
  z.object({ ...base, type: z.literal('text'), author: z.string(), intro: z.string(), body: z.string(), sources: z.array(id).default([]) }),
  z.object({
    ...base,
    type: z.literal('attempt'),
    prompt: z.string(),
    minWords: z.number().int().default(20),
    seconds: z.number().int().optional(),
    voice: z.boolean().default(true),
    confidence: z.string().optional(),
    attach: z.boolean().default(false),
    exam: z.boolean().default(false),
    options: z.array(Option).optional(),
    optionsFrom: z.object({ lesson: id, step: id }).optional(),
    hints: z.array(z.string()).default([]),
    model: z.string().optional(),
    checks: z.array(z.string()).default([]),
    judgment: z.boolean().default(false),
  }),
  z.object({ ...base, type: z.literal('table'), before: z.string().optional(), caption: z.string(), columns: z.array(z.string()), rows: z.array(z.array(z.string())), after: z.string().optional(), sources: z.array(id).default([]) }),
  z.object({ ...base, type: z.literal('debate'), claim: z.string(), challenges: z.array(z.string()).min(2) }),
  z.object({ ...base, type: z.literal('calibration'), set: id, compareWith: id.optional(), intro: z.string() }),
  z.object({ ...base, type: z.literal('simulation'), intro: z.string(), question: z.string(), after: z.string() }),
  z.object({ ...base, type: z.literal('compare'), lesson: id, step: id, now: id, intro: z.string() }),
])

const Recall = z.object({ prompt: z.string(), answer: z.string(), kind: z.enum(['recall', 'challenge']).default('recall'), after: z.number().int().default(1) })

export const LessonSchema = z.object({
  id, week: z.number().int(), day: z.number().int().min(1).max(7), title: z.string(), question: z.string(), why: z.string(),
  steps: z.array(Step).min(1), recall: z.array(Recall).default([]),
  terms: z.array(z.object({ term: z.string(), meaning: z.string() })).default([]), plain: z.array(z.string()).default([]),
})
export const WeekSchema = z.object({ week: z.number().int(), question: z.string(), faculty: z.string(), connects: z.string(), lessons: z.array(LessonSchema).length(7) })
export const CourseSchema = z.object({
  id, version: z.number().int(), title: z.string(), question: z.string(), about: z.string(),
  book: z.object({ source: id, plan: z.array(z.string()) }),
  bookSessions: z.array(z.string()).default([]),
})
export const CompanionSchema = z.record(z.string(), z.object({
  example: z.object({ after: id.optional(), before: id.optional(), title: z.string(), body: z.string() }),
  terms: z.array(z.object({ term: z.string(), meaning: z.string() })).min(1),
  plain: z.array(z.string()).min(2),
}))
export const SourceSchema = z.object({
  id, author: z.string(), title: z.string(), year: z.string(), kind: z.enum(['paper', 'article', 'book', 'talk', 'primary text']),
  url: z.url().optional(), access: z.string(), note: z.string(), checked: z.string().optional(),
})
export const ProgrammeSchema = z.object({
  terms: z.array(z.object({
    id, title: z.string(), question: z.string(), alongside: z.string(),
    subjects: z.array(z.object({ id, title: z.string(), question: z.string(), weeks: z.number().int(), work: z.string(), book: z.string() })),
  })),
  after: z.string(),
})
export const QuizSchema = z.record(z.string(), z.array(z.object({ id, q: z.string(), a: z.string(), b: z.string(), answer: z.enum(['a', 'b']), why: z.string() })))
export const EditionSchema = z.array(z.object({ id, subject: z.string(), title: z.string(), body: z.string(), challenge: z.string(), carry: z.string(), word: z.object({ term: z.string(), meaning: z.string() }), source: z.string().optional() }))
export const PracticeSchema = z.object({
  topics: z.array(z.object({ id, kind: z.string(), prompt: z.string() })),
  debates: z.array(z.object({ id, claim: z.string(), challenges: z.array(z.string()).min(2) })),
})

export type StepT = z.infer<typeof Step>
export type StepOf<K extends StepT['type']> = Extract<StepT, { type: K }>
export type LessonT = z.infer<typeof LessonSchema>
export type WeekT = z.infer<typeof WeekSchema>
export type SourceT = z.infer<typeof SourceSchema>
export type EditionT = z.infer<typeof EditionSchema>[number]

/** Adds the companion's worked example and the daily book session to each lesson. */
export function enrich(weeks: WeekT[], companion: z.infer<typeof CompanionSchema>, course: z.infer<typeof CourseSchema>, bookTitle: string): WeekT[] {
  return weeks.map((w) => ({ ...w, lessons: w.lessons.map((l) => {
    const c = companion[l.id]
    const steps = [...l.steps]
    if (c) {
      const at = steps.findIndex((s) => s.id === (c.example.after ?? c.example.before))
      if (at < 0) throw new Error(`${l.id}: the worked example has nowhere to go`)
      steps.splice(c.example.after ? at + 1 : at, 0, Step.parse({ id: 'worked-example', type: 'reading', title: c.example.title, depth: 30, body: c.example.body }))
    }
    const session = course.bookSessions[l.day - 1]
    if (session) steps.push(Step.parse({ id: 'book-session', type: 'attempt', title: 'With your book', depth: 60, minWords: 60, prompt: `This week's book is ${bookTitle}. If you don't have it yet, use any serious non-fiction book. ${session}`, checks: ['I closed the book before writing', 'I used my own words'] }))
    return { ...l, steps, terms: c?.terms ?? [], plain: c?.plain ?? [] }
  }) }))
}

/** Checks that references between content files point at something real. Returns readable problems. */
export function crossCheck(weeks: WeekT[], sources: SourceT[], quizzes: z.infer<typeof QuizSchema>): string[] {
  const problems: string[] = []
  const lessons = weeks.flatMap((w) => w.lessons)
  const byId = new Map(lessons.map((l) => [l.id, l]))
  if (byId.size !== lessons.length) problems.push('Two lessons share an id')
  const src = new Set(sources.map((s) => s.id))
  for (const w of weeks) w.lessons.forEach((l, i) => { if (l.week !== w.week || l.day !== i + 1) problems.push(`${l.id}: week or day does not match its place`) })
  for (const l of lessons) {
    if (new Set(l.steps.map((s) => s.id)).size !== l.steps.length) problems.push(`${l.id}: repeated step id`)
    if (!l.steps.some((s) => s.depth === 10)) problems.push(`${l.id}: nothing to do in ten minutes`)
    for (const s of l.steps) {
      if ('sources' in s) for (const r of s.sources) if (!src.has(r)) problems.push(`${l.id}/${s.id}: unknown source ${r}`)
      const wants = (lesson: string, step: string) => { if (!byId.get(lesson)?.steps.some((x) => x.id === step && x.type === 'attempt')) problems.push(`${l.id}/${s.id}: no attempt at ${lesson}/${step}`) }
      if (s.type === 'attempt' && s.optionsFrom) wants(s.optionsFrom.lesson, s.optionsFrom.step)
      if (s.type === 'compare') { wants(s.lesson, s.step); wants(l.id, s.now) }
      if (s.type === 'calibration') for (const q of [s.set, s.compareWith]) if (q && !quizzes[q]) problems.push(`${l.id}/${s.id}: unknown question set ${q}`)
      if (s.type === 'table') for (const r of s.rows) if (r.length !== s.columns.length) problems.push(`${l.id}/${s.id}: uneven table row`)
    }
  }
  return problems
}
