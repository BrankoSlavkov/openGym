// Per-exercise bar weight (issue: plate math for barbell work). Logged weights stay the
// TOTAL on the bar — history, progression and 1RM keep meaning exactly what they always
// did. The bar weight is display metadata: it feeds the "X per side" plate math and
// nothing else.
//
// Unit: stored in the profile unit (S.unit), like every other weight in state — set
// weights, exWeights, bodyweight are all written in whatever unit the profile logs and a
// unit switch re-labels them without converting. A canonical-kg bar would be the one
// number that shifts under the user on a unit switch while the totals around it stay
// put, so the override follows the same rule. The equipment *defaults* therefore exist
// per unit too: a kg profile gets the 20 kg olympic bar, a lb profile the 45 lb bar its
// gym actually racks — not a 44.1 lb conversion no bar is stamped with.

import { exerciseOf as exOf } from './exercises.js'
import type { AppState } from './domain-types.ts'

type BarUnitMap = Record<string, number>
/** S.barDefaults: your own bar weights per unit and bar type. */
type BarDefaults = { kg?: BarUnitMap; lb?: BarUnitMap; [unit: string]: BarUnitMap | undefined }
type BarState = { unit?: string; barDefaults?: BarDefaults | null; barWeights?: Record<string, number> | null } | AppState | null | undefined

/** Equipment values (e.eq) that put a bar in your hands. */
export const BAR_EQ = new Set(['barbell', 'olympic barbell', 'ez barbell', 'smith machine', 'trap bar'])

/** Typical bar weights per equipment type, for a kg profile. */
export const DEFAULT_BAR_KG: Record<string, number> = { barbell: 20, 'olympic barbell': 20, 'ez barbell': 10, 'smith machine': 9, 'trap bar': 25 }
/** The same bars as a lb profile knows them — real markings, not converted kg. */
export const DEFAULT_BAR_LB: Record<string, number> = { barbell: 45, 'olympic barbell': 45, 'ez barbell': 25, 'smith machine': 20, 'trap bar': 55 }


/** Whether this exercise (object or id) is done with a bar. */
export const usesBar = (exOrId: unknown) => BAR_EQ.has(exOf(exOrId)?.eq)

/** The default bar weight for an equipment type, in the given unit. null off the list. */
export const defaultBarWeight = (eq: string, unit: unknown): number | null =>
  (unit === 'lb' ? DEFAULT_BAR_LB : DEFAULT_BAR_KG)[eq] ?? null

/** The bar types Settings > Equipment > Your bars lists, most used first. */
export const BAR_TYPES = ['barbell', 'olympic barbell', 'ez barbell', 'trap bar', 'smith machine']

/** Quick picks for a bar's weight, per unit: the bars gyms actually rack (15 kg / 35 lb is the short one). */
export const BAR_PICKS = { kg: [20, 15, 10, 7.5], lb: [45, 35, 25, 15] }
export const barPicks = (unit: unknown) => BAR_PICKS[unit === 'lb' ? 'lb' : 'kg']

/**
 * Your own weight for a bar type, set once for the whole profile (Discord: the 15 kg short
 * olympic bar). S.barDefaults = { kg: { 'olympic barbell': 15 }, lb: { … } }: kept per unit like
 * the plate inventory, so a unit switch finds the other unit's bars instead of a 33.07 lb one.
 * A plain setting, synced and stamped as a whole (lib/sync-merge.js stampEdits). null when you
 * kept the built-in weight.
 */
export function ownBarDefault(S: BarState, eq: string) {
  if (!BAR_EQ.has(eq)) return null
  const v = (S?.barDefaults as BarDefaults | null | undefined)?.[S?.unit === 'lb' ? 'lb' : 'kg']?.[eq]
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null
}

/** The bar an exercise of this type starts from: yours for the type, else the built-in. */
export const barTypeWeight = (S: BarState, eq: string) => ownBarDefault(S, eq) ?? defaultBarWeight(eq, S?.unit)

/**
 * A new S.barDefaults with the profile unit's `eq` set to `w`, or back on the built-in for
 * anything not above 0 (or the built-in weight itself). Empty unit maps are dropped.
 */
export function withBarDefault(S: BarState, eq: string, w: unknown): BarDefaults {
  const unit = S?.unit === 'lb' ? 'lb' : 'kg'
  const all: BarDefaults = { ...(S?.barDefaults && typeof S.barDefaults === 'object' ? (S.barDefaults as BarDefaults) : {}) }
  const mine: BarUnitMap = { ...(all[unit] || {}) }
  const n = Math.round((Number(w) || 0) * 100) / 100
  if (n > 0 && n !== defaultBarWeight(eq, unit)) mine[eq] = n; else delete mine[eq]
  if (Object.keys(mine).length) all[unit] = mine; else delete all[unit]
  return all
}

/** S.barDefaults with the profile unit back on the built-in bars; the other unit's are kept. */
export const withStandardBars = (S: BarState) => BAR_TYPES.reduce<BarDefaults | null | undefined>((all, eq) => withBarDefault({ unit: S?.unit as string | undefined, barDefaults: all }, eq, 0), S?.barDefaults as BarDefaults | null | undefined)

/**
 * A stored 0 is "no bar", not "unset" (issue #138). Smith machines that counterbalance their
 * carriage put nothing in your hands, so the plate math and the drop-set steps have to start
 * from the weight you logged, not from a 9 kg bar that is not there. The key being absent is
 * what means "use the default for this bar type" — which is why the editor clears the key
 * rather than writing a 0 when you ask for the default back.
 */
export const isNoBar = (S: BarState, exId: string) => ((S?.barWeights || {}) as Record<string, number>)[exId] === 0

/** True when the user has set their own bar weight for this exercise — including "no bar". */
export const hasBarOverride = (S: BarState, exId: string) => {
  const own = ((S?.barWeights || {}) as Record<string, number>)[exId]
  return own === 0 || (own as number) > 0
}

/**
 * Effective bar weight for one exercise, in the profile unit: the explicit
 * S.barWeights[exId] if set — an explicit 0 is "no bar" (a Smith machine whose carriage is
 * counterbalanced, issue #138) and stays 0 — else your bar for the type (ownBarDefault), else
 * the built-in default. null for anything that is not a bar exercise.
 */
export function barWeightFor(S: BarState, exOrId: unknown): number | null {
  const ex = exOf(exOrId)
  if (!BAR_EQ.has(ex?.eq)) return null
  const own = ((S?.barWeights || {}) as Record<string, number>)[ex.id]
  if (own === 0) return 0
  if ((own as number) > 0) return own as number
  return barTypeWeight(S, ex.eq)
}

/**
 * Plates per side: (total − bar) / 2, rounded to 2 decimals. null when there is nothing
 * sensible to show — a missing number, or a total at or below the bar itself. A bar of 0
 * ("no bar") splits the whole total.
 */
export function plateSplit(total: number | null | undefined, bar: number | null | undefined) {
  // `bar` of 0 is a real answer, not a missing one: with no bar every kilo you logged is on the
  // ends, so the split is simply half of it (issue #138).
  if (!((total as number) > 0) || !((bar as number) >= 0) || bar === null || bar === undefined || (total as number) <= bar) return null
  return Math.round((((total as number) - bar) / 2) * 100) / 100
}
