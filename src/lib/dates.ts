/** All scheduling uses local calendar days ("YYYY-MM-DD") in the student's chosen time zone. */
export type Day = string

export const dayIn = (tz: string, at: Date = new Date()): Day =>
  new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)

export const addDays = (d: Day, n: number): Day => {
  const t = new Date(`${d}T00:00:00Z`)
  t.setUTCDate(t.getUTCDate() + n)
  return t.toISOString().slice(0, 10)
}

export const daysBetween = (a: Day, b: Day) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000)

export const longDay = (d: Day) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${d}T00:00:00Z`))

export const plainDay = (d: Day) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${d}T00:00:00Z`))

/** The day someone began the course: their earliest reading. Older records only know when they last changed. */
export const startDay = (read: { startedAt?: string; updatedAt: string }[], tz: string): Day | undefined => {
  const first = read.map((p) => p.startedAt ?? p.updatedAt).sort()[0]
  return first && dayIn(tz, new Date(first))
}

export const shortDay = (d: Day) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${d}T00:00:00Z`))

export const stamp = (iso: string, tz: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: tz, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
