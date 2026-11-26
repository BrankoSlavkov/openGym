// The progression part of an exercise's settings (issue #17), framework-free: which step a rule needs,
// where back-off sets are offered, and the draft the config sheet edits. Drawn by
// ProgressionFields.solid.tsx; the rules themselves are lib/progression.ts. migration-plan.md, B7.
import { isAssisted } from '../../../lib/exercises.ts'
import type { SlotCfg } from '../../../lib/history.ts'
import { policyFor, defaultIncrement, MAX_TRIPLE_SETS } from '../../../lib/progression.ts'
import { normalizeRepRange } from '../../../lib/rep-range.ts'
import type { ExerciseMode, Intensifier, ProgressionPolicy, Routine, WeightUnit } from '../../../lib/domain-types.ts'
import type { Ex } from '../shared/store.ts'

/** The config sheet's draft: a slot, plus a pyramid kept aside while the toggle is off. */
export type ConfigDraft = SlotCfg & { pyramidDraft?: SlotCfg['pyramid'] }
/** Which freestyle sheet this is: adding or swapping (no rule offered), or an exercise's own settings. */
export type Freestyle = 'add' | 'edit' | false
/** Changes the draft: hands over the current one, takes the next. */
export type SetDraft = (fn: (x: ConfigDraft) => ConfigDraft) => void

export const progressionStepOf = (c: SlotCfg, mode: ExerciseMode, ex: Ex, unit: WeightUnit | undefined): number =>
  c.inc != null && c.inc >= 0 ? c.inc : mode === 'time' ? 5 : defaultIncrement(ex.id, unit)
// Back-off sets step down by the same Step, so a plan using them needs one even with no rule.
// Bodyweight reps with nothing added (#583) have no load to step: they climb in reps, then sets
// (lib/progression.ts climbsReps), so no step is asked for there.
export const progressionStepIsValid = (step: number, policy: ProgressionPolicy, backoff = false, weightless = false) =>
  weightless || (policy === 'off' && !backoff) || (Number.isFinite(step) && step > 0)
export const weightlessOf = (c: SlotCfg, mode: ExerciseMode, bw: boolean) =>
  mode === 'reps' && bw && !(Number(c.weight) > 0)
// Back-off sets (lib/backoff.ts) are offered where there is a load to step down: rep work on a
// loaded exercise, not a pyramid (it owns each set), not a rest-pause (one work set), not an
// assistance machine (less load is harder there).
export const backoffOffered = (c: SlotCfg, mode: ExerciseMode, ex: Ex, bw: boolean) =>
  mode === 'reps' &&
  !bw &&
  !isAssisted({ ...c, id: ex.id }) &&
  !(Array.isArray(c.pyramid) && c.pyramid.length) &&
  c.intensifier?.type !== 'restpause'

// Double and triple progression both climb a rep range (`repsMin`..`reps`), so the sheet keeps it
// normalised for either.
export const climbsRange = (policy: ProgressionPolicy): boolean =>
  policy === 'double' || policy === 'steady' || policy === 'triple'
// Triple progression's set ceiling while it is being edited: never below the starting sets.
export const setsMaxOf = (c: SlotCfg) =>
  Math.max(Math.max(1, Math.round(c.sets ?? NaN) || 1), Math.min(MAX_TRIPLE_SETS, Math.round(c.setsMax ?? NaN) || 0))

// Triple progression adds sets and then load. Bodyweight work with nothing added already climbs
// reps and then sets on its own (the rep ceiling), and has no load to finish the cycle with, so it
// is not offered there. Undulating days and shorter rests move a load too, so the same holds for them.
const LOADED_ONLY: ProgressionPolicy[] = ['triple', 'undulating', 'density']
export const ruleOptions = (all: readonly ProgressionPolicy[], c: ConfigDraft, bw: boolean) =>
  all.filter((p) => !LOADED_ONLY.includes(p) || !bw || (c.weight ?? 0) > 0 || c.prog === p)

/** The draft with rule `v` picked (or '' to follow the routine). */
export function withRule(
  x: ConfigDraft,
  v: ProgressionPolicy | '',
  ex: Ex,
  routine: Pick<Routine, 'prog'> | null | undefined,
  mode: ExerciseMode,
  fallback: ProgressionPolicy,
  stride: number,
): ConfigDraft {
  const next: ConfigDraft = { ...x, prog: v || undefined }
  // Greyskull's final set is taken to failure by design, so choosing it here switches "Last set
  // to failure" on too, unless it was already decided. Only the sheet's draft: nothing is
  // written until Save, and a plan saved before stays what it was.
  if (v === 'greyskull' && next.lastToFailure == null) next.lastToFailure = true
  const picked = policyFor({ ...next, id: ex.id }, routine, mode, fallback)
  // Triple progression opens with room for two more sets, the usual 3 to 5.
  if (picked === 'triple' && !((next.setsMax ?? 0) > 0))
    next.setsMax = Math.min(MAX_TRIPLE_SETS, Math.max(1, Math.round(next.sets ?? NaN) || 1) + 2)
  return climbsRange(picked) ? { ...next, ...normalizeRepRange(next.reps, next.repsMin, stride) } : next
}

// The drop-set and rest-pause fields take what is typed and are held to their minimums once left
// (Stepper `min`). A sheet saved from a field still being typed in is held to them here: an
// emptied weight drop would otherwise plan drops at the same weight.
export const intensifierToSave = (x: Intensifier): Intensifier =>
  x.type === 'dropset'
    ? (({ on, ...rest }): Intensifier => ({
        ...rest,
        count: Math.max(1, Math.round(Number(x.count)) || 0),
        pct: Math.max(5, Number(x.pct) || 0),
        ...(on === 'last' ? { on: 'last' as const } : {}),
      }))(x)
    : x.type === 'restpause'
      ? {
          ...x,
          totalReps: Math.max(1, Math.round(Number(x.totalReps)) || 0),
          restSec: Math.max(5, Number(x.restSec) || 0),
        }
      : x.type === 'cluster'
        ? { ...x, size: Math.max(1, Math.round(Number(x.size)) || 0), restSec: Math.max(5, Number(x.restSec) || 0) }
        : x
