import { z } from 'zod'

const id = z.string().regex(/^[a-z0-9-]+$/)
/** Every name here needs a drawing in src/ui/Figures.tsx; the types make sure of it. */
export const FIGURE_NAMES = ['bicycles', 'knowing', 'fridge', 'buckets', 'panning', 'neptune', 'converge', 'steps', 'calibration', 'forgetting', 'dk', 'ladder', 'stakes', 'flip', 'compound', 'blindspot', 'mullerlyer'] as const
export type FigureName = (typeof FIGURE_NAMES)[number]

const Part = z.strictObject({
  title: z.string().min(1),
  body: z.string().min(1),
  /** Shown after the body, table first. `after` continues the text below them. */
  table: z.strictObject({ columns: z.array(z.string()).min(2), rows: z.array(z.array(z.string())).min(2) }).optional(),
  figure: z.enum(FIGURE_NAMES).optional(),
  after: z.string().optional(),
})
const Term = z.strictObject({ term: z.string(), meaning: z.string() })

/** A lesson is notes: teaching from top to bottom, then a few questions with the answers folded away. */
export const LessonSchema = z.strictObject({
  id, week: z.number().int(), day: z.number().int().min(1).max(7),
  title: z.string(), question: z.string(), why: z.string(), minutes: z.number().int(), sources: z.array(id).min(1),
  parts: z.array(Part).min(3),
  plain: z.array(z.string()).min(3), terms: z.array(Term).min(1),
  questions: z.array(z.strictObject({ q: z.string(), a: z.string() })).min(2).max(6),
  /** Brought back on later days, on the first page. */
  recall: z.array(z.strictObject({ prompt: z.string(), answer: z.string() })).min(1),
})
/** What lists and the first page need to know about a lesson. The rest is fetched when the lesson is opened. */
export const HEAD = ['id', 'week', 'day', 'title', 'question', 'why', 'minutes', 'terms'] as const
export const HeadSchema = LessonSchema.pick({ id: true, week: true, day: true, title: true, question: true, why: true, minutes: true, terms: true })
export const CourseSchema = z.object({
  id, version: z.number().int(), title: z.string(), question: z.string(), about: z.string(),
  book: z.object({ source: id, plan: z.array(z.string()) }),
  weeks: z.array(z.object({ week: z.number().int(), title: z.string(), question: z.string(), faculty: z.string(), connects: z.string() })),
})
export const SourceSchema = z.object({
  id, author: z.string(), title: z.string(), year: z.string(), kind: z.enum(['paper', 'article', 'book', 'talk', 'primary text']),
  url: z.url().optional(), access: z.string(), note: z.string(), checked: z.string().optional(),
})
export const ProgrammeSchema = z.object({
  terms: z.array(z.object({
    id, title: z.string(), question: z.string(), alongside: z.string(),
    subjects: z.array(z.object({ id, title: z.string(), question: z.string(), weeks: z.number().int(), book: z.string() })),
  })),
  after: z.string(),
})
export const EditionSchema = z.array(z.object({ id, subject: z.string(), title: z.string(), body: z.string(), challenge: z.string(), carry: z.string(), word: z.object({ term: z.string(), meaning: z.string() }), source: z.string().optional() }))

export type LessonT = z.infer<typeof LessonSchema>
export type HeadT = z.infer<typeof HeadSchema>
export type SourceT = z.infer<typeof SourceSchema>
export type EditionT = z.infer<typeof EditionSchema>[number]

/** Checks what a schema can't: order, links between files and even tables. Returns readable problems. */
export function crossCheck(lessons: LessonT[], sources: SourceT[]): string[] {
  const problems: string[] = [], known = new Set(sources.map((s) => s.id))
  if (new Set(lessons.map((l) => l.id)).size !== lessons.length) problems.push('Two lessons share an id')
  lessons.forEach((l, i) => {
    if (l.week !== Math.floor(i / 7) + 1 || l.day !== (i % 7) + 1) problems.push(`${l.id}: week ${l.week}, day ${l.day} is missing, repeated or out of place`)
    for (const s of l.sources) if (!known.has(s)) problems.push(`${l.id}: unknown source ${s}`)
    if (new Set(l.parts.map((p) => p.title)).size !== l.parts.length) problems.push(`${l.id}: two sections share a title`)
    for (const p of l.parts) for (const r of p.table?.rows ?? []) if (r.length !== p.table!.columns.length) problems.push(`${l.id}, ${p.title}: uneven table row`)
  })
  return problems
}
/** Everything a reader reads in a lesson, for search, word counts and checks. */
export const lessonText = (l: LessonT) => [
  l.title, l.question, l.why, ...l.parts.flatMap((p) => [p.title, p.body, ...(p.table ? [...p.table.columns, ...p.table.rows.flat()] : []), p.after ?? '']),
  ...l.plain, ...l.terms.flatMap((t) => [t.term, t.meaning]), ...l.questions.flatMap((q) => [q.q, q.a]),
].join('\n\n')
