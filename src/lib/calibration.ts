/** Average confidence and share right, for quiz results saved by an earlier version of the site. */
export function calibrate(rows: { confidence: number; correct: boolean }[]) {
  const n = rows.length || 1
  return { confidence: rows.reduce((s, r) => s + r.confidence, 0) / n, right: rows.filter((r) => r.correct).length }
}
