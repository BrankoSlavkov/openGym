// What Focus reads of a set and how its menus and fields change one (FocusView.tsx and
// FocusView.solid.tsx): plain functions over lib/workout-model.ts, which holds the rules.
import type { ActiveEntry, AppState, EntryTarget, ExerciseMode, SetRow } from '../../lib/domain-types.ts'
import type { CountIn, WorkTimer } from '../../store/useUI.ts'
import type { LiveEntry } from '../workout-block-types.ts'
import { ownedWeightsFor, stepOwned } from '../../lib/dumbbells.ts'
import { exView } from '../../lib/ex-unit.ts'
import { sessionGymView } from '../../lib/gym-inventory.ts'
import { modeOf } from '../../lib/history.ts'
import { stepWeight } from '../../lib/progression.ts'
import {
  addCluster,
  addDrop,
  addSideCluster,
  addSideDrop,
  clustersOf,
  dropsOf,
  isSideSet,
  isWarmupRow,
  nextBurstReps,
  nextDropWeight,
  setClusterAt,
} from '../../lib/workout-model.ts'

/** In the exercise's own weight unit when it has one (#657); the parent stores every change back. */
export const focusProfile = (live: AppState, entryIdx: number): AppState =>
  exView(sessionGymView(live), live.active?.entries[entryIdx]?.id) ?? live

/** The entry as Focus reads it; empty once the exercise is gone from the session. */
export const focusEntry = (shown: ActiveEntry | undefined): LiveEntry => ({
  ...shown,
  id: shown?.id ?? '',
  sets: shown?.sets ?? [],
})

/** The entry as an exercise's config, for the helpers that read one. */
export const slotOf = (entry: LiveEntry) => ({ ...(entry.target || {}), id: entry.id })

/** Bell to bell over the dumbbells you own, when the profile lists them (issue #376). */
export function loadStepper(S: AppState, entry: LiveEntry, mode: ExerciseMode) {
  const owned = mode === 'reps' ? ownedWeightsFor(S, slotOf(entry)) : null
  return owned ? (v: number, _step: number, dir: number) => stepOwned(owned, v, dir) : stepWeight
}

/**
 * Holds that run themselves (lib/auto-holds.js): the set of this exercise the chain is counting in
 * or holding, which no tap moved to; null for none.
 */
export function autoSetAt(ui: { countIn?: CountIn | null; work?: WorkTimer | null }, entryIdx: number): number | null {
  const o = ui.countIn?.owner || (ui.work?.auto ? ui.work.owner : null)
  return o && o.idx === entryIdx ? o.i : null
}

export interface SequenceItem {
  entryIdx: number
  setIdx: number
}

/** A superset's sets in the order they are done, round by round; none for an exercise alone. */
export function supersetSequence(entries: readonly ActiveEntry[], unit: readonly number[]): SequenceItem[] {
  if (unit.length <= 1) return []
  const rounds = Math.max(0, ...unit.map((index) => entries[index]?.sets?.length || 0))
  return Array.from({ length: rounds }, (_, setIdx) =>
    unit.filter((entryIdx) => entries[entryIdx]?.sets?.[setIdx]).map((entryIdx) => ({ entryIdx, setIdx })),
  ).flat()
}

export const sequenceIndex = (sequence: readonly SequenceItem[], entryIdx: number, setIdx: number) =>
  sequence.findIndex((item) => item.entryIdx === entryIdx && item.setIdx === setIdx)

type Extras = Pick<SetRow, 'drops' | 'clusters'>
export const dropRows = (set: Extras) =>
  dropsOf(set).length ? dropsOf(set) : Array.isArray(set.drops) ? set.drops : []
export const burstRows = (set: Extras) =>
  clustersOf(set).length ? clustersOf(set) : Array.isArray(set.clusters) ? set.clusters : []

export const toggleWarmup = (row: SetRow): SetRow => {
  const next = { ...row }
  if (isWarmupRow(next)) {
    delete next.phase
    delete next.warmup
  } else {
    next.phase = 'warmup'
    // A warm-up is never taken to failure (isFailureSet ignores it anyway); dropping the mark
    // keeps it from coming back if the row is made a work set again.
    delete next.failure
  }
  return next
}

// The planned drop's percentage, when the slot plans a drop set.
const dropPct = (target: EntryTarget | null | undefined) =>
  target?.intensifier?.type === 'dropset' ? target.intensifier.pct : undefined

export const addDropTo = (row: SetRow, target: EntryTarget | null | undefined): SetRow => {
  if (isSideSet(row)) return addSideDrop(row, dropPct(target))
  const drops = dropsOf(row).length ? dropsOf(row) : row.drops || []
  const base = drops.at(-1)?.w ?? row.w ?? 0
  return addDrop(row, { w: nextDropWeight(base, dropPct(target)), r: row.r || 0 })
}

// The rest between bursts a rest-pause or cluster slot plans (undefined: its own default).
// Null when the slot plans neither, so the profile's rest-pause rest applies.
const restOfBursts = (target: EntryTarget | null | undefined): number | undefined | null => {
  const it = target?.intensifier
  return it && (it.type === 'restpause' || it.type === 'cluster') ? it.restSec : null
}

export const addBurstTo = (
  row: SetRow,
  target: EntryTarget | null | undefined,
  profileRest: number | undefined,
): SetRow => {
  const planned = restOfBursts(target)
  const restSec = planned === null ? profileRest || 15 : planned
  if (isSideSet(row)) return addSideCluster(row, restSec)
  const clusters = clustersOf(row).length ? clustersOf(row) : row.clusters || []
  const reps = nextBurstReps(clusters.at(-1)?.r ?? row.r ?? 0)
  return { ...addCluster(row, { r: reps, restSec }), r: (row.r || 0) + reps }
}

/** Other reps for one burst: the set's own reps, which count every burst, move with it. */
export const setBurstReps = (row: SetRow, index: number, value: number): SetRow => {
  const delta = (Number(value) || 0) - (clustersOf(row)[index]?.r ?? row.clusters?.[index]?.r ?? 0)
  return { ...setClusterAt(row, index, { r: value }), r: Math.max(0, (row.r || 0) + delta) }
}

/** The shown entry's logging mode. */
export const focusMode = (entry: LiveEntry): ExerciseMode => modeOf(slotOf(entry))
