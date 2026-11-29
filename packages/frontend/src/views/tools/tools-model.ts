// What the Tools cards share (migration-plan.md, C5; was in Tools.tsx): the lifts with an estimated
// 1RM, the last logged tape reading, and the words of the results. The formulas themselves are in
// lib/calculators.ts.
import { best1RM, formulaOf } from '../../lib/onerm.ts'
import { modeOf } from '../../lib/history.ts'
import { currentDbLoad } from '../../lib/dumbbells.ts'
import type { bmiBand } from '../../lib/calculators.ts'
import type { AppState, MeasurementKey } from '../../lib/domain-types.ts'
import type { Best1RM, FormulaChoice } from '../../lib/onerm.ts'

export type WeightUnit = 'kg' | 'lb'
export type LengthUnit = 'cm' | 'in'
export type Sex = 'male' | 'female'
/** A logged lift with an estimated 1RM: the chips of the % and RPE cards. */
export interface LiftOption {
  id: string
  best: Best1RM | null
}

// The big three for a powerlifting total, by catalogue id (as lib/strength-level.js grades them).
export const TOTAL_LIFTS = { squat: ['0043', '3593'], bench: ['0025'], deadlift: ['0032', '0117'] }
export const MI_KM = 1.609344

export const BMI_LABEL: Record<NonNullable<ReturnType<typeof bmiBand>>, string> = {
  under: 'Underweight',
  normal: 'Healthy range',
  over: 'Overweight',
  obese: 'Obese',
}

export const RACE_NAME: Record<string, string | undefined> = {
  '5k': '5K',
  '10k': '10K',
  half: 'Half marathon',
  marathon: 'Marathon',
}

/** True while nothing a 1RM is worked out from changed, so a typed height does not read the whole log again. */
export const sameLog = (a: AppState, b: AppState) =>
  a === b ||
  (a.workouts === b.workouts &&
    a.routines === b.routines &&
    a.customEx === b.customEx &&
    a.dbLoad === b.dbLoad &&
    formulaOf(a) === formulaOf(b))

/** Lifts with an estimated 1RM, most logged first: the chips of the % table. */
export function liftOptions(S: AppState, formula: FormulaChoice): LiftOption[] {
  const count = new Map<string, number>()
  for (const w of S.workouts || [])
    for (const e of w.entries || []) {
      const id = e.id
      if (id && modeOf({ ...(e.target || {}), id }) === 'reps') count.set(id, (count.get(id) || 0) + 1)
    }
  return [...count.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id)
    .map((id) => ({ id, best: best1RM(S, id, formula, currentDbLoad(S, id)) }))
    .filter((x) => (x.best?.est ?? 0) > 0)
    .slice(0, 6)
}

/** The squat, bench and deadlift added up from their best estimated 1RMs; null while one is missing. */
export function totalFromLog(S: AppState, formula: FormulaChoice): number | null {
  let total = 0
  for (const ids of Object.values(TOTAL_LIFTS)) {
    const best = Math.max(0, ...ids.map((id) => best1RM(S, id, formula)?.est || 0))
    if (!(best > 0)) return null
    total += best
  }
  return Math.round(total * 2) / 2
}

/** The last logged reading of one measurement, or null. */
export function latestMeasurement(S: AppState, key: MeasurementKey): number | null {
  const list = S.measurements || []
  for (let i = list.length - 1; i >= 0; i--) {
    const v = Number(list[i]?.[key])
    if (v > 0) return v
  }
  return null
}

/** "5 reps", "1 rep", "12+ reps": the About column of the % table. */
export const repsAbout = (reps: number | null | undefined) =>
  reps == null ? '12+ reps' : reps === 1 ? `${reps} rep` : `${reps} reps`
