// Planned substitutes for an exercise in a routine (Discord "Substitutions for a routine"): the
// machine is taken, the bar is busy, and the plan already says what to do instead. An optional
// list of exercise ids on the routine's entry, `subs`, picked in the routine editor; a running
// workout's swap sheet shows them first ("Your backups"), and the exercise's ⋯ menu offers each in
// one tap (#649). Nothing else reads it, and a routine entry without it is exactly what it was.

import { replaceSlotExercise } from './routines.ts'
import type { AppState, RoutineSlot } from './domain-types.ts'

type BackupConfigs = NonNullable<RoutineSlot['subCfg']>
type BackupConfig = BackupConfigs[string]
type KnownExercise = (id: string) => boolean

export const MAX_BACKUPS = 5

/**
 * The list as it may be stored: unique string ids, never the exercise itself, only ones `known`
 * says exist, at most MAX_BACKUPS. An empty result is no list at all (the field is left out).
 */
export function cleanBackups(list: unknown, selfId?: string | null, known: KnownExercise = () => true) {
  if (!Array.isArray(list)) return []
  const out: string[] = []
  for (const id of list) {
    if (typeof id !== 'string' || !id || id === selfId || out.includes(id) || !known(id)) continue
    out.push(id)
    if (out.length >= MAX_BACKUPS) break
  }
  return out
}

// A backup's own plan (#978): its sets, reps, weight, rest and progression, set in the routine
// editor by tapping the backup. Kept beside the list as `subCfg`, keyed by the backup's id, so
// `subs` stays a plain list of ids for everything else that reads it. A backup without one
// takes the slot's plan, as it always did (backupSlotConfig).
// What a backup's plan may not hold: who it is, its own backups, and the superset it sits in
// (that belongs to the slot).

/** One backup's plan as it may be stored, or null when there is nothing usable. */
function cleanBackupConfig(cfg?: Partial<RoutineSlot> | null | undefined): BackupConfig | null {
  if (!cfg || typeof cfg !== 'object' || Array.isArray(cfg)) return null
  const {
    id: _id,
    subs: _subs,
    subCfg: _subCfg,
    sg: _sg,
    sgName: _sgName,
    sgRest: _sgRest,
    sgCircuit: _sgCircuit,
    ...out
  } = cfg
  return Number(out.sets) > 0 ? out : null
}

/** The plans of the backups still in `subs`, cleaned; an empty map is no map. */
export function cleanBackupConfigs(map: BackupConfigs | null | undefined, subs: readonly string[]): BackupConfigs {
  if (!map || typeof map !== 'object' || Array.isArray(map) || !Array.isArray(subs)) return {}
  const out: BackupConfigs = {}
  for (const id of subs) {
    if (!Object.prototype.hasOwnProperty.call(map, id)) continue
    const c = cleanBackupConfig(map[id])
    if (c) out[id] = c
  }
  return out
}

/** `{ subs }` (and `{ subCfg }` when a backup has its own plan) to spread into a saved entry, or nothing when there are none. */
export const withBackups = (
  list: unknown,
  selfId?: string | null,
  known?: KnownExercise,
  configs?: BackupConfigs | null,
) => {
  const subs = cleanBackups(list, selfId, known)
  if (!subs.length) return {}
  const subCfg = cleanBackupConfigs(configs, subs)
  return Object.keys(subCfg).length ? { subs, subCfg } : { subs }
}

/** The plan a backup has of its own in this slot, or null when it follows the slot's. */
const ownBackupConfig = (slot: Partial<RoutineSlot>, id: string) => cleanBackupConfigs(slot.subCfg, [id])[id] || null

/**
 * The plan for `backupId` taking over a running slot in one tap (#649): the slot's own sets, reps,
 * rest, warm-ups and progression, carried the way the routine editor's Replace carries them
 * (replaceSlotExercise, so a bench at 80 kg does not open the dumbbells at 80). The exercise it
 * replaces goes to the front of the backups, so the machine coming free is one tap back too.
 * Only today's session sees this: the routine keeps its exercise and its list.
 */
export function backupSlotConfig(
  slot: Partial<RoutineSlot> | null | undefined,
  backupId: string,
  S?: AppState | null,
  rid?: string | null,
  known?: KnownExercise,
): RoutineSlot {
  const old = slot || {}
  const own = ownBackupConfig(old, backupId)
  // A backup with its own plan (#978) opens at that plan, in the slot's superset; one without
  // takes the slot's, carried as Replace carries it.
  const out: RoutineSlot = own
    ? {
        ...own,
        id: backupId,
        ...(old.sg
          ? {
              sg: old.sg,
              ...(old.sgName ? { sgName: old.sgName } : {}),
              ...(old.sgRest ? { sgRest: old.sgRest } : {}),
              ...(old.sgCircuit ? { sgCircuit: old.sgCircuit } : {}),
            }
          : {}),
      }
    : replaceSlotExercise(old, backupId, S, rid)
  delete out.subs
  delete out.subCfg
  // The exercise handing over keeps its plan as a backup's own, so swapping back restores it,
  // and the other backups keep theirs.
  const configs = { ...(old.subCfg || {}) }
  delete configs[backupId]
  if (old.id) {
    const mine = cleanBackupConfig(old)
    if (mine) configs[old.id] = mine
  }
  return { ...out, ...withBackups([old.id, ...(old.subs || [])], backupId, known, configs) }
}
