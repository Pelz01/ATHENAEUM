/// <reference types="vite/client" />
import sourcesRaw from '../../content/sources.yaml'
import programmeRaw from '../../content/programme.yaml'
import editionsRaw from '../../content/editions.yaml'
import { CourseSchema, EditionSchema, HeadSchema, LessonSchema, ProgrammeSchema, SourceSchema, type HeadT, type LessonT, type SourceT } from './content'

const about = import.meta.glob('../../content/courses/*/course.yaml', { eager: true, import: 'default' })
// The top of every lesson comes with the site. Each full lesson is its own file, fetched when it is opened.
const heads = import.meta.glob('../../content/courses/*/notes/*.yaml', { eager: true, import: 'default', query: '?head' })
const files = import.meta.glob('../../content/courses/*/notes/*.yaml', { import: 'default' })
const folder = (path: string) => path.split('/courses/')[1].split('/')[0]

export const PROGRAMME = ProgrammeSchema.parse(programmeRaw)
export const SOURCES: SourceT[] = SourceSchema.array().parse(sourcesRaw)
export const source = (id: string) => SOURCES.find((s) => s.id === id)
export const EDITIONS = EditionSchema.parse(editionsRaw)

/** The courses that have been written, in the order of the programme. A course's folder is named after its subject. */
export const COURSES = PROGRAMME.terms.flatMap((group) => group.subjects.flatMap((s) => {
  const file = Object.entries(about).find(([p]) => folder(p) === s.id)
  if (!file) return []
  const course = CourseSchema.parse(file[1])
  const lessons: HeadT[] = Object.entries(heads).filter(([p]) => folder(p) === s.id).map(([, f]) => HeadSchema.parse(f)).sort((a, b) => a.week - b.week || a.day - b.day)
  return [{ ...course, group: group.title, lessons, book: source(course.book.source)! }]
}))
export type CourseT = (typeof COURSES)[number]

/** Every lesson, course after course. */
export const LESSONS = COURSES.flatMap((c) => c.lessons)
const file = new Map(Object.entries(files).map(([p, open]) => [p.split('/').at(-1)!.replace('.yaml', ''), open]))
/** The whole lesson. Fails if it can't be fetched, for example without a connection on a first visit. */
export const readLesson = async (id: string): Promise<LessonT> => LessonSchema.parse(await file.get(id)!())
const home = new Map(COURSES.flatMap((c) => c.lessons.map((l) => [l.id, c] as const)))
export const courseOf = (lessonId: string) => home.get(lessonId)!
export const place = (l: HeadT) => `${courseOf(l.id).title}, week ${l.week}, day ${l.day}`
export const lessonTitle = (id: string) => {
  const l = LESSONS.find((x) => x.id === id)
  return l ? `${place(l)}: ${l.title}` : id === 'baseline' ? 'Before the course' : id
}
