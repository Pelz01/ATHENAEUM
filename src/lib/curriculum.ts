/// <reference types="vite/client" />
import course from '../../content/courses/metacognition/course.yaml'
import sourcesRaw from '../../content/sources.yaml'
import programmeRaw from '../../content/programme.yaml'
import editionsRaw from '../../content/editions.yaml'
import { CourseSchema, EditionSchema, LessonSchema, ProgrammeSchema, SourceSchema, type LessonT, type SourceT } from './content'

const files = import.meta.glob('../../content/courses/metacognition/notes/*.yaml', { eager: true, import: 'default' })

export const COURSE = CourseSchema.parse(course)
export const SOURCES: SourceT[] = SourceSchema.array().parse(sourcesRaw)
export const BOOK = SOURCES.find((s) => s.id === COURSE.book.source)!
export const LESSONS: LessonT[] = Object.values(files).map((f) => LessonSchema.parse(f)).sort((a, b) => a.week - b.week || a.day - b.day)
export const PROGRAMME = ProgrammeSchema.parse(programmeRaw)
export const EDITIONS = EditionSchema.parse(editionsRaw)
export const source = (id: string) => SOURCES.find((s) => s.id === id)
export const lessonTitle = (id: string) => {
  const l = LESSONS.find((x) => x.id === id)
  return l ? `Week ${l.week}, day ${l.day}: ${l.title}` : id === 'baseline' ? 'Before the course' : id
}
