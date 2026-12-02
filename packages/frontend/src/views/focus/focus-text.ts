// The words of the Focus card, shared by FocusView.tsx and FocusView.solid.tsx.
import type { ActiveEntry, AppState, EntryTarget, ExerciseMode, SetRow } from '../../lib/domain-types.ts'
import type { LiveEntry } from '../workout-block-types.ts'
import { usesBar } from '../../lib/bar.ts'
import { effortColor, rirOf } from '../../lib/effort.ts'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameFor } from '../../lib/exercise-name.ts'
import { fmtNum, fmtPlate } from '../../lib/format.ts'
import { EFFORT, setsRepsOf } from '../../lib/history.ts'
import type { EffortKind } from '../../lib/history.ts'
import { isOn } from '../../lib/modules.ts'
import { baseWeightFor, inventoryFor, loadKindFor, rowLoad } from '../../lib/plates.ts'
import { plateText } from '../../lib/plate-text.ts'
import { focusMode, slotOf } from './focus-sets.ts'

// Ranges nothing in the app writes today; read when a target carries them.
type ShownTarget = EntryTarget & { weightMax?: number; rpeMin?: number; rpeMax?: number }

/** What is prescribed today, a badge each: reps, load, effort, rest, tempo. */
export function prescriptionBadges(entry: LiveEntry, unit: string, fallbackRest: number | undefined): string[] {
  const target: ShownTarget = entry.target || {}
  const { repsMin = 0, reps: tReps = 0, weight = 0, weightMax = 0, rpeMin = 0, rpeMax = 0 } = target
  const reps = repsMin > 0 ? `${repsMin}–${target.reps}` : tReps > 0 ? String(tReps) : ''
  const load = weight > 0 ? `@ ${fmtNum(weight)}${weightMax > weight ? `–${fmtNum(weightMax)}` : ''} ${unit}` : ''
  const rpe = rpeMin > 0 ? `RPE ${fmtNum(rpeMin)}${rpeMax > rpeMin ? `–${fmtNum(rpeMax)}` : ''}` : ''
  // An exercise on 'No timer' (restOff) shows no rest, whatever the default is.
  const rest =
    target.restOff === true
      ? ''
      : (target.restSec ?? 0) > 0
        ? `Rest ${target.restSec}s`
        : (fallbackRest ?? 0) > 0
          ? `Rest ${fallbackRest}s`
          : ''
  return [reps && `${reps} Reps`, load, rpe, rest, target.tempo].filter((label): label is string => !!label)
}

/** The plan when today's prescription differs from it, or null. */
export function planBadge(entry: LiveEntry, mode: ExerciseMode): string | null {
  const planned = entry.planned && mode !== 'cardio' ? entry.planned : null
  if (!planned) return null
  const today: EntryTarget = entry.target || {}
  const todaySets = today.sets || planned.sets || 1
  const inPlan =
    mode === 'time'
      ? today.sec == null || today.sec === planned.sec
      : today.reps == null ||
        ((planned.repsMin ?? 0) > 0
          ? today.reps >= (planned.repsMin ?? 0) && today.reps <= (planned.reps ?? NaN)
          : today.reps === planned.reps)
  if (todaySets === (planned.sets || 1) && inPlan) return entry.carried ? 'reps from your last session' : null
  return `Plan: ${setsRepsOf({ ...planned, mode })}`
}

/** The plates to load, and what is missing for it ("2.5 kg short"), or null. */
export function plateBadge(S: AppState, entry: LiveEntry, set: SetRow): { text: string; short: string | null } | null {
  if (!isOn(S, 'plates')) return null // Settings → Modules: Plates and warm-ups off
  if (focusMode(entry) !== 'reps') return null
  const base = baseWeightFor(S, entry.id)
  const load = rowLoad(loadKindFor(S, slotOf(entry)), set.w, base, inventoryFor(S))
  if (!load) return null
  return {
    // One set at a time here, so the bar it counts with is always named (lib/plate-text.ts).
    text: plateText(load, { unit: S.unit, base, first: true, bar: usesBar(entry.id) }),
    short: load.missing > 0 ? `${fmtPlate(load.missing) + ' ' + S.unit} short` : null,
  }
}

/** The set's effort on the profile's scale: the field it is kept in, what the cell says, and its tint. */
export function effortCell(effort: 'none' | EffortKind, set: SetRow) {
  if (effort === 'none') return null
  const { f: field, hd: label } = EFFORT[effort]
  const value = set[field] ?? null
  return {
    field,
    label,
    value,
    text: value == null ? label : fmtNum(value),
    tint: value == null ? null : effortColor(rirOf({ [field]: value })),
  }
}

/** The members of a superset, by name. */
export const supersetNames = (entries: readonly ActiveEntry[], unit: readonly number[]) =>
  unit.map((index) => exerciseNameFor(exOr(entries[index]?.id ?? ''))).join(' + ')
