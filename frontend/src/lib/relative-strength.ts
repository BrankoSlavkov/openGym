/* Relative strength: an exercise's progress against body weight over time.
 *
 * Each workout becomes one point: (best effective load) ÷ (body weight then), drawn as "×BW".
 * "Effective load" is what was actually moved, so one chart covers every kind of exercise:
 *   normal lift          logged weight
 *   bodyweight, loaded   body weight + the added weight (weighted pull-up, belted dip)
 *   bodyweight, bare     body weight
 *   assisted machine     body weight − the assistance (less help = a higher ratio)
 * The best is taken either as an estimated 1RM ('e1rm') or as the heaviest set ('top').
 * Pure, so the chart and the tests read the same thing. */
import { isAssisted } from './exercises.ts'
import { entriesForExercise, metricRowsForEntry, workoutAt } from './history.ts'
import { onLifter } from './structuralBalance.ts'
import { isSideSet } from './workout-model.ts'
import { estimate1RM, formulaOf } from './onerm.ts'
import { currentDbLoad, workoutAs, isBellEx } from './dumbbells.ts'
import type { FormulaInput } from './onerm.ts'
import type { AppState, SetRow, SetSide } from './domain-types.ts'

/** A weigh-in as bodyweightAt reads it: a day and maybe a stamp. */
export interface WeighInPoint {
  d?: string
  t?: number
  w?: number | string
}
/** How a set's logged weight relates to what was moved. */
export interface LoadKindFlags {
  assisted?: boolean
  bodyweight?: boolean
}
/** One workout's point on the relative-strength chart. */
export interface RelativePoint {
  t: number
  d: string | undefined
  y: number
  load: number
  bw: number
  assisted: boolean
}

const DAY = 86400000
// A weigh-in further than this from a workout says nothing about that day.
export const BW_MAX_GAP_DAYS = 30

const timeOf = (b: WeighInPoint | null | undefined): number => Number(b?.t) || new Date(b?.d ?? NaN).getTime()

/** Body weight at time `t`, from the weigh-in log: interpolated between the two weigh-ins around
 *  it, or the nearest one when `t` is outside the log. Null when the nearest weigh-in is more
 *  than `maxGapDays` away, or there is none. */
export function bodyweightAt(
  log: readonly WeighInPoint[] | null | undefined,
  t: number,
  maxGapDays: number = BW_MAX_GAP_DAYS,
): number | null {
  const pts = (log || [])
    .map((b) => ({ t: timeOf(b), w: Number(b?.w) }))
    .filter((b) => Number.isFinite(b.t) && Number.isFinite(b.w) && b.w > 0)
    .sort((a, b) => a.t - b.t)
  if (!pts.length || !Number.isFinite(t)) return null
  let before: { t: number; w: number } | null = null,
    after: { t: number; w: number } | null = null
  for (const p of pts) {
    if (p.t <= t) before = p
    else {
      after = p
      break
    }
  }
  const gap = (p: { t: number } | null): number => (p ? Math.abs(p.t - t) : Infinity)
  const limit = maxGapDays * DAY
  if (before && after) {
    if (Math.min(gap(before), gap(after)) > limit) return null
    return before.w + (after.w - before.w) * ((t - before.t) / (after.t - before.t))
  }
  const near = before || after
  return near && gap(near) <= limit ? near.w : null
}

/** The weight actually moved by one set, or 0 when it cannot be told (assistance above body weight). */
export function effectiveLoad({ assisted, bodyweight }: LoadKindFlags, w: unknown, bw: number): number {
  const load = Number(w) || 0
  if (assisted) return Math.max(0, bw - load)
  if (bodyweight) return bw + load
  return load
}

const doneSides = (set: SetRow & { sides: { L: SetSide; R: SetSide } }): SetSide[] => [set.sides.L, set.sides.R].filter((side) => side?.done === true)

/** One point per workout: [{ t, d, y, bw, load, note? }], chronological. `y` is the ratio to body
 *  weight; `load` the effective load it was made from; `assisted` that the best set was on an
 *  assistance machine (as the entry says, so a routine's own setting counts), where there is no
 *  1RM and `y` is always the heaviest set. `basis` is 'e1rm' or 'top'. A workout with
 *  no weigh-in near it, or no set the basis can use, has no point. */
export function relativeSeries(
  S: AppState,
  exId: string,
  { basis = 'e1rm', formula = formulaOf(S) }: { basis?: 'e1rm' | 'top'; formula?: FormulaInput } = {},
): RelativePoint[] {
  const out: RelativePoint[] = []
  // Dumbbells and kettlebells are read as the total of both bells, whatever the exercise is set to
  // for its own display: body weight is one number, so the load it is divided into must be the
  // whole load, not the weight of one bell. One-arm work has one bell and so no conversion.
  const as = isBellEx(exId) ? 'total' : currentDbLoad(S, exId)
  for (const workout of S.workouts || []) {
    const t = workoutAt(workout)
    // The weigh-in the workout was logged at wins; the log fills in for older workouts.
    const logged = Number(workout.bw)
    const bw = logged > 0 ? logged : bodyweightAt(S.bodyweight, t)
    if (bw === null || !(bw > 0)) continue
    let best = 0,
      viaHelp = false
    for (const entry of entriesForExercise(workoutAs(workout, exId, as), exId)) {
      // The same reading as the structural balance (lib/structuralBalance.js onLifter): the entry's
      // own flag, else the exercise, and belt-and-vest pull-ups and dips, whose logged weight is
      // the plate on the belt, so body weight is part of the load there too.
      const kind = { assisted: isAssisted(entry), bodyweight: onLifter(entry) }
      for (const row of metricRowsForEntry(entry, 'reps')) {
        for (const set of isSideSet(row) ? doneSides(row) : [row]) {
          const load = effectiveLoad(kind, set.w, bw)
          if (load <= 0) continue
          // No one-rep max on an assistance machine (issue #232): the load is partly the machine's,
          // so extrapolating 9 reps at 78 kg to a "102 kg 1RM" says you out-lift your own body
          // weight on a machine that is still helping you. It is always the heaviest set there.
          const y = basis === 'top' || kind.assisted ? load : estimate1RM(load, set.r, formula, set.rir ?? null)
          if (y !== null && y > best) {
            best = y
            viaHelp = kind.assisted
          }
        }
      }
    }
    if (best > 0) out.push({ t, d: workout.d, y: best / bw, load: best, bw, assisted: viaHelp })
  }
  return out
}
