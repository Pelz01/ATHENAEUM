export interface Answered { confidence: number; correct: boolean }

export function calibrate(rows: Answered[]) {
  const n = rows.length
  const mean = (f: (r: Answered) => number) => (n ? rows.reduce((s, r) => s + f(r), 0) / n : 0)
  const confidence = mean((r) => r.confidence)
  const accuracy = mean((r) => (r.correct ? 100 : 0))
  const brier = mean((r) => (r.confidence / 100 - (r.correct ? 1 : 0)) ** 2)
  const bands = [50, 60, 70, 80, 90, 100].map((level) => {
    const at = rows.filter((r) => r.confidence === level)
    return { level, count: at.length, right: at.filter((r) => r.correct).length }
  })
  return { n, confidence, accuracy, gap: confidence - accuracy, brier, bands }
}

/** Small seeded generator, so a simulation can be repeated exactly. */
export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Simulated people with no psychology at all. `insight` (0 to 1) sets how far a self-estimate follows
 * the real score; the rest is chance. Returns the mean percentile per quartile, as in the famous graph.
 */
export function simulateQuartiles(people: number, insight: number, seed: number) {
  const r = rng(seed)
  const rows = Array.from({ length: people }, () => {
    const score = r()
    return { score, guess: insight * score + (1 - insight) * r() }
  })
  const pct = (key: 'score' | 'guess') => {
    const order = rows.map((_, i) => i).sort((a, b) => rows[a][key] - rows[b][key])
    const out: number[] = []
    order.forEach((i, rank) => (out[i] = ((rank + 0.5) / people) * 100))
    return out
  }
  const s = pct('score'), g = pct('guess')
  return [0, 1, 2, 3].map((q) => {
    const idx = s.map((_, i) => i).filter((i) => Math.min(3, Math.floor(s[i] / 25)) === q)
    const avg = (a: number[]) => idx.reduce((t, i) => t + a[i], 0) / idx.length
    return { actual: avg(s), estimated: avg(g) }
  })
}
