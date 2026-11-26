// What the exercise config sheet's controls do to its draft, framework-free (migration-plan.md, B7;
// was inline in ExConfigSheet.tsx). Nothing here is saved: save builds the slot (config-save.ts).
import { defaultConfig, modeOf, isPerSide, type SlotCfg } from '../../../lib/history.ts'
import { dbLoadOf, dbLoadFor } from '../../../lib/dumbbells.ts'
import { policyFor, profileRule } from '../../../lib/progression.ts'
import { normalizeRepRange } from '../../../lib/rep-range.ts'
import type { AppState, ExerciseMode, Intensifier, Routine } from '../../../lib/domain-types.ts'
import { climbsRange, type ConfigDraft } from '../config/progression-core.ts'

/** A draft whose rule climbs a rep range, with that range normalised. */
const ranged = (next: ConfigDraft, exId: string, routine: Routine | null | undefined, st: AppState, stride: number) =>
  climbsRange(policyFor({ ...next, id: exId }, routine, 'reps', profileRule(st)))
    ? { ...next, ...normalizeRepRange(next.reps, next.repsMin, stride) }
    : next

/** The draft a sheet opens with, from the slot in the exercise's own unit. */
export function initialDraft(seed: SlotCfg, exId: string, routine: Routine | null | undefined, st: AppState) {
  const cfg: SlotCfg = { ...seed }
  // A session's target carries the meaning of its dumbbell weight as a stamp (lib/dumbbells.ts);
  // one that only repeats the exercise's own default is not the slot's choice, so it is not kept.
  if (cfg.dbLoad != null && dbLoadOf(cfg.dbLoad) === dbLoadFor(st, exId)) delete cfg.dbLoad
  return climbsRange(policyFor({ ...cfg, id: exId }, routine, modeOf({ ...cfg, id: exId }), profileRule(st)))
    ? { ...cfg, ...normalizeRepRange(cfg.reps, cfg.repsMin, isPerSide(cfg) ? 2 : 1) }
    : cfg
}

// Keep whatever the other mode already had (sets, weight) and fill only what is missing.
export function withMode(
  x: ConfigDraft,
  m: ExerciseMode,
  exId: string,
  routine: Routine | null | undefined,
  st: AppState,
  now: AppState,
) {
  // Intervals and sets count different things: crossing into or out of cardio starts from the
  // new mode's own count instead of 1 set of 10 jumping jacks.
  const { sets: _sets, ...rest } = x
  const crossing = (m === 'cardio') !== (modeOf({ ...x, id: exId }) === 'cardio')
  const next: ConfigDraft = { ...defaultConfig(exId, m, now), ...(crossing ? rest : x), mode: m }
  return m === 'reps' ? ranged(next, exId, routine, st, isPerSide(next) ? 2 : 1) : next
}

// Reps: turning it on rounds the target up to an even number, since half of an odd total is a rep
// one side does not get. Time: nothing to round — a hold's whole duration happens twice, so only
// the flag changes (buildWorkSets doubles the planned sets).
export function withPerSide(
  x: ConfigDraft,
  v: boolean,
  mode: ExerciseMode,
  exId: string,
  routine: Routine | null | undefined,
  st: AppState,
) {
  if (mode === 'time') return { ...x, side: v || undefined }
  const next = { ...x, side: v || undefined, reps: v ? Math.ceil((x.reps || 0) / 2) * 2 : x.reps }
  return ranged(next, exId, routine, st, v ? 2 : 1)
}

/** One of the rest rows' two keys: a time of its own, or "No timer". */
export interface RestKeys {
  sec: 'restSec' | 'nextRestSec' | 'warmupRestSec' | 'sideRestSec'
  off: 'restOff' | 'nextRestOff' | 'warmupRestOff' | 'sideRestOff'
}
const cleared = (x: ConfigDraft, k: RestKeys): ConfigDraft => {
  const out = { ...x }
  delete out[k.sec]
  delete out[k.off]
  return out
}
/** Back to the default: neither key. */
export const restDefault = (x: ConfigDraft, k: RestKeys) => cleared(x, k)
/** No timer. */
export const restOff = (x: ConfigDraft, k: RestKeys): ConfigDraft => ({ ...cleared(x, k), [k.off]: true })
/** A time from the wheel, where 0:00 is `zero` (no timer, or the default). */
export const restTime = (x: ConfigDraft, k: RestKeys, v: number, zero: 'off' | 'default'): ConfigDraft =>
  v > 0 ? { ...cleared(x, k), [k.sec]: v } : zero === 'off' ? restOff(x, k) : cleared(x, k)

/** The intensifier picked in the Set type row, keeping what the draft already had for it. */
export function intensifierFor(x: ConfigDraft, v: string, restPauseSec: number | undefined): Intensifier | undefined {
  const i = x.intensifier
  if (!v) return undefined
  if (v === 'dropset')
    return {
      type: 'dropset',
      count: (i?.type === 'dropset' && i.count) || 1,
      pct: (i?.type === 'dropset' && i.pct) || 20,
    }
  // A cluster set keeps the sets and reps above and cuts each set into mini-sets.
  if (v === 'cluster')
    return {
      type: 'cluster',
      size: (i?.type === 'cluster' && i.size) || Math.min(3, Math.max(1, Math.round((x.reps || 9) / 3))),
      restSec: i?.type === 'cluster' ? i.restSec : 20,
    }
  // The activation set's own reps are whatever "Reps" above already says — a rest-pause plan only
  // adds two new numbers: the total extra reps wanted past it, and the rest between the bursts that
  // total gets split into.
  return {
    type: 'restpause',
    totalReps: (i?.type === 'restpause' && i.totalReps) || x.reps || 8,
    restSec: (i && 'restSec' in i && i.restSec) || restPauseSec || 15,
  }
}

type Of<T extends Intensifier['type']> = Partial<Extract<Intensifier, { type: T }>>
/** The planned intensifier's own fields, on the kind it is. */
export const patchIntensifier = <T extends Intensifier['type']>(x: ConfigDraft, type: T, p: Of<T>): ConfigDraft =>
  x.intensifier?.type === type ? { ...x, intensifier: { ...x.intensifier, ...p } as Intensifier } : x
