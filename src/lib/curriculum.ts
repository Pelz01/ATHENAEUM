import course from '../../content/courses/metacognition/course.yaml'
import w1 from '../../content/courses/metacognition/week-1.yaml'
import w2 from '../../content/courses/metacognition/week-2.yaml'
import w3 from '../../content/courses/metacognition/week-3.yaml'
import companion from '../../content/courses/metacognition/companion.yaml'
import sourcesRaw from '../../content/sources.yaml'
import programmeRaw from '../../content/programme.yaml'
import quizRaw from '../../content/calibration.yaml'
import editionsRaw from '../../content/editions.yaml'
import practiceRaw from '../../content/practice.yaml'
import { CompanionSchema, CourseSchema, EditionSchema, PracticeSchema, ProgrammeSchema, QuizSchema, SourceSchema, WeekSchema, enrich, type LessonT, type SourceT } from './content'

export const COURSE = CourseSchema.parse(course)
export const SOURCES: SourceT[] = SourceSchema.array().parse(sourcesRaw)
const book = SOURCES.find((s) => s.id === COURSE.book.source)!
export const BOOK = book
export const WEEKS = enrich(WeekSchema.array().parse([w1, w2, w3]), CompanionSchema.parse(companion), COURSE, `*${book.title}* by ${book.author}`)
export const LESSONS: LessonT[] = WEEKS.flatMap((w) => w.lessons)
export const PROGRAMME = ProgrammeSchema.parse(programmeRaw)
export const QUIZ = QuizSchema.parse(quizRaw)
export const EDITIONS = EditionSchema.parse(editionsRaw)
export const PRACTICE = PracticeSchema.parse(practiceRaw)
export const lesson = (id: string) => LESSONS.find((l) => l.id === id)
export const source = (id: string) => SOURCES.find((s) => s.id === id)
export const lessonTitle = (id: string) => {
  const l = lesson(id)
  return l ? `Week ${l.week}, day ${l.day}: ${l.title}` : id
}
