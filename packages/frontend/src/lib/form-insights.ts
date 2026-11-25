// Daily form insights (v1.4.5, gm-insights): how the days you slept well, felt full of beans or
// woke up sore compare with how the workout went. Patterns, not proof: the card says how many
// workouts are on each side, says when a gap could just be chance, and shows nothing until there is
// enough to compare (MIN_GROUP workouts on each side, MIN_TOTAL in all, which is about three weeks
// of training with the check-in on).
//
// How a workout "went", three ways, each against your own recent normal so that a light day and a
// heavy day of a different routine can be compared:
//   strength  each exercise's best estimated 1RM in the session (lib/onerm.js bestSetOf) over the
//             median of its last five sessions before it, averaged over the session's exercises
//             (one with fewer than two sessions before it is left out);
//   volume    the session's volume over the median of the last five sessions of the same routine;
//   effort    the mean reps in reserve of the rated work sets (lib/effort.js rirOf).
//
// What a day "was": the check-in's answers (lib/daily-form.js). A day the check-in made lighter is left out of every comparison: it
// was easier on purpose. Pure, and nothing here is sent anywhere.
import { workoutDay, sessionVolume } from './history.ts'
import { bestSetOf, formulaOf } from './onerm.ts'
import { isCardio } from './exercises.ts'
import { isWarmupRow } from './workout-model.ts'
import { rirOf } from './effort.ts'
import { formOf, formScore } from './daily-form.ts'
import type { FormReading } from './daily-form.ts'
import type { AppState, ISODate } from './domain-types.ts'

/** How one workout went, each against your own recent normal; null where it cannot be told. */
export interface WorkoutPerformance {
  id: string | null | undefined
  d: ISODate | null
  strength: number | null
  volume: number | null
  effort: number | null
}
/** A check-in answer the insights compare by. */
export type FormFactor = 'sleep' | 'energy' | 'sore' | 'stress' | 'form'
/** A way a workout is measured. */
export type PerformanceMetric = 'strength' | 'volume' | 'effort'
/** How sure a gap is. */
export type InsightConfidence = 'chance' | 'maybe' | 'consistent'
/** One comparison (formInsights). */
export interface FormInsight {
  factor: FormFactor
  metric: PerformanceMetric
  diff: number
  good: { n: number; mean: number }
  other: { n: number; mean: number }
  flat: boolean
  confidence: InsightConfidence
  t: number
}

export const MIN_GROUP = 5
export const MIN_TOTAL = 14
const LOOKBACK = 5
// Gaps smaller than these read as "about the same".
const FLAT_PCT = 2
const FLAT_RIR = 0.3

const median = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? (s[m] ?? NaN) : ((s[m - 1] ?? NaN) + (s[m] ?? NaN)) / 2
}
const mean = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length
const variance = (xs: readonly number[]): number => {
  const m = mean(xs)
  return xs.length > 1 ? xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1) : 0
}

const sorted = (S?: AppState | null | undefined) =>
  (Array.isArray(S?.workouts) ? S.workouts : [])
    .filter((w) => w && workoutDay(w))
    .sort((a, b) =>
      (workoutDay(a) ?? '') < (workoutDay(b) ?? '')
        ? -1
        : (workoutDay(a) ?? '') > (workoutDay(b) ?? '')
          ? 1
          : (Number(a.start) || 0) - (Number(b.start) || 0),
    )

/** Per workout, oldest first: { id, d, strength, volume, effort }, each null when it cannot be told. */
export function workoutPerformance(S?: AppState | null | undefined): WorkoutPerformance[] {
  const formula = formulaOf(S)
  const exHist = new Map<string, number[]>() // exercise id -> recent best estimates
  const volHist = new Map<string, number[]>() // routine key -> recent volumes
  const out: WorkoutPerformance[] = []
  for (const w of sorted(S)) {
    const ratios: number[] = []
    const seen = new Set<string>()
    for (const e of Array.isArray(w.entries) ? w.entries : []) {
      if (!e || typeof e.id !== 'string' || seen.has(e.id) || isCardio(e.id)) continue
      const best = bestSetOf(e, formula)
      if (!best) continue
      seen.add(e.id)
      const prev = exHist.get(e.id) || []
      if (prev.length >= 2) ratios.push(best.est / median(prev))
      exHist.set(e.id, [...prev, best.est].slice(-LOOKBACK))
    }
    const routines = w.routineIds || w.routineId || []
    const key =
      (Array.isArray(routines) ? routines : [routines])
        .filter(Boolean)
        .sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0))
        .join('+') || 'free'
    const vol = sessionVolume(w, S)
    const prevVol = volHist.get(key) || []
    const volume = vol > 0 && prevVol.length >= 2 ? vol / median(prevVol) : null
    if (vol > 0) volHist.set(key, [...prevVol, vol].slice(-LOOKBACK))
    const rirs = (w.entries || [])
      .flatMap((e) => (e?.sets || []).filter((s) => s && s.done && !isWarmupRow(s)).map((s) => rirOf(s)))
      .filter((r): r is number => r != null)
    out.push({
      id: w.id,
      d: workoutDay(w),
      strength: ratios.length ? mean(ratios) : null,
      volume,
      effort: rirs.length ? mean(rirs) : null,
    })
  }
  return out
}

// The factors, each with the side of it that counts as the good one.
const FACTORS: Record<FormFactor, { good: (v: number) => boolean }> = {
  sleep: { good: (v) => v >= 4 },
  energy: { good: (v) => v >= 4 },
  sore: { good: (v) => v <= 2 },
  stress: { good: (v) => v <= 2 },
  form: { good: (v) => v >= 3.5 },
}
const METRICS: readonly PerformanceMetric[] = ['strength', 'volume', 'effort']

function factorValue(name: FormFactor, f: FormReading | null): number | null {
  if (!f) return null
  if (name === 'form') return formScore(f)
  return f[name] ?? null
}

/**
 * The comparisons there is enough data for, most telling first:
 *   [{ factor, metric, good: { n, mean }, other: { n, mean }, diff, flat, confidence }]
 * `diff` is in percent for strength and volume (good side over the other, minus one) and in reps
 * in reserve for effort (good side minus the other: more means the sets felt easier). `confidence`
 * is 'chance' (the gap is within the day-to-day noise), 'maybe' or 'consistent', from a plain
 * two-sample t statistic; `flat` is a gap too small to mention as one.
 */
export function formInsights(
  S?: AppState | null | undefined,
  { perf = workoutPerformance(S) }: { perf?: readonly WorkoutPerformance[] } = {},
): FormInsight[] {
  const out: FormInsight[] = []
  for (const factor of Object.keys(FACTORS) as FormFactor[]) {
    for (const metric of METRICS) {
      const good: number[] = [],
        other: number[] = []
      for (const p of perf) {
        const v = p[metric]
        if (v == null) continue
        const f = p.d ? formOf(S, p.d) : null
        if (f?.lighter) continue
        const x = factorValue(factor, f)
        if (x == null) continue
        ;(FACTORS[factor].good(x) ? good : other).push(v)
      }
      if (good.length < MIN_GROUP || other.length < MIN_GROUP || good.length + other.length < MIN_TOTAL) continue
      const mg = mean(good),
        mo = mean(other)
      const se = Math.sqrt(variance(good) / good.length + variance(other) / other.length)
      const tStat = se > 0 ? Math.abs(mg - mo) / se : mg === mo ? 0 : Infinity
      const diff = metric === 'effort' ? Math.round((mg - mo) * 10) / 10 : Math.round((mg / mo - 1) * 1000) / 10
      out.push({
        factor,
        metric,
        diff,
        good: { n: good.length, mean: mg },
        other: { n: other.length, mean: mo },
        flat: Math.abs(diff) < (metric === 'effort' ? FLAT_RIR : FLAT_PCT),
        confidence: tStat >= 2 ? 'consistent' : tStat >= 1 ? 'maybe' : 'chance',
        t: tStat,
      })
    }
  }
  return out.sort((a, b) => Number(a.flat) - Number(b.flat) || b.t - a.t)
}

/**
 * How far the data is from the first insight: { have, need } workouts with both a check-in and a
 * performance reading. For the card's "come back in a while" line.
 */
export function insightProgress(
  S?: AppState | null | undefined,
  { perf = workoutPerformance(S) }: { perf?: readonly WorkoutPerformance[] } = {},
): { have: number; need: number } {
  const have = perf.filter(
    (p) => (p.strength != null || p.volume != null) && !!p.d && !!formOf(S, p.d) && !formOf(S, p.d)?.lighter,
  ).length
  return { have, need: MIN_TOTAL }
}
