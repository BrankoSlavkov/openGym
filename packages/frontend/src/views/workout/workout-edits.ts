import type { RefObject } from 'react'
import type { ActiveSession, AppState, EntryTarget, SetRow } from '../../lib/domain-types.ts'
import { type LiveEntry, type SetNumField, isLiveEntry } from '../workout-block-types.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import {
  modeOf,
  isPerSide,
  cascadeWeight,
  insertWarmupRow,
  barFloor,
  removeLastSet,
  pairAdjacent,
  unpairSuperset,
} from '../../lib/history.ts'
import { settleSpeed } from '../../lib/distance.ts'
import { inclineFrom, levelFrom } from '../../lib/incline.ts'
import { defaultIncrement } from '../../lib/progression.ts'
import { isWarmupRow, isSideSet, makeSideSet, WEIGHT_ORIGIN_MANUAL, markWarmupEdited } from '../../lib/workout-model.ts'
import {
  canMoveActiveWorkoutUnit,
  moveActiveWorkoutUnit,
  canMoveActiveWorkoutEntry,
  moveActiveWorkoutEntry,
} from '../../lib/active-workout-order.ts'
import { ownedWeightsFor } from '../../lib/dumbbells.ts'
import { exView, inEntryUnit } from '../../lib/ex-unit.ts'
import { rerampOpen } from '../../lib/reramp-open.ts'
import { deleteActiveSet } from './set-ops.ts'
import type { Update, ProfileState } from './store-types.ts'

// The running workout's own edits (ActiveWorkout.tsx): a row's numbers, sets and warm-ups added and
// removed, supersets paired and parted, exercises moved.
export function workoutEdits({
  A,
  S,
  update,
  editing,
  focusMode,
  focusPointerEpoch,
  progressHighWater,
  lastCur,
}: {
  A: ActiveSession
  S: ProfileState
  update: Update
  editing: boolean
  focusMode: boolean
  focusPointerEpoch: RefObject<number>
  progressHighWater: RefObject<number[]>
  lastCur: RefObject<number | null>
}) {
  // An exercise with a unit of its own (#657) is changed in that unit, as it is shown and typed:
  // a weight from its row, a cascade, an added set or warm-up.
  // An index that no longer holds an entry (a sheet that outlived it) changes nothing.
  const mutEntry = (idx: number, fn: (e: LiveEntry) => void) =>
    update((s) => {
      inEntryUnit(s, idx, (e) => {
        if (isLiveEntry(e)) fn(e)
      })
    }, true)
  // Clearing an optional field drops the key rather than storing null, so a set only carries
  // what was actually logged — in the session, in history and in a backup.
  const setField = (idx: number, i: number, field: SetNumField, v: number | null | undefined) =>
    mutEntry(idx, (e) => {
      const row = e.sets[i]
      if (!row) return
      if (v == null) delete row[field]
      else row[field] = v
      // Typing a duration IS the new plan, the same way ticking the row ends it: a plan a displaced
      // hold put aside must not outrank what you just typed, or the field would read 45 and the ▶
      // would still hold the 30 the row was asking for before.
      if (field === 'sec') delete row.planSec
      // A cardio row with a distance (#887): its speed follows the distance and the minutes.
      if (field === 'km' || (field === 'min' && Number(row.km) > 0)) settleSpeed(row)
      // Changing a work set's weight cascades to the following inherited work sets, so a correction
      // carries through without retyping every row while explicit manual exceptions stay put. A
      // warm-up edit stays on its own row, and the later rungs keep their ramp loads.
      if (field === 'w') {
        row.weightOrigin = WEIGHT_ORIGIN_MANUAL
        e.sets = cascadeWeight(e.sets, i, v, undefined, e.target?.backoffStep)
        rerampOpen(useStore.getState().S, e, i)
      }
      // A warm-up you changed is yours from now on ("Your last session" carries it, #525).
      const now = e.sets[i]
      if (now) e.sets[i] = markWarmupEdited(now, field)
    })
  const modeAt = (idx: number) => modeOf({ ...(A.entries[idx]?.target || {}), id: A.entries[idx]?.id })
  const addSet = (idx: number) =>
    mutEntry(idx, (e) => {
      const l = e.sets[e.sets.length - 1]
      const t: EntryTarget = e.target || {}
      const m = modeOf({ ...t, id: e.id })
      if (m === 'cardio')
        e.sets.push({
          min: l ? l.min : t.min || 20,
          speed: l ? l.speed : t.speed || 8,
          ...(Number(l?.km) > 0 ? { km: l?.km } : {}),
          ...inclineFrom(l || t),
          ...levelFrom(l || t),
          done: false,
        })
      else if (m === 'time') {
        const sec = l ? l.sec : t.sec || 45
        const w = l ? l.w || 0 : t.weight || 0
        // A timed per-side exercise is planned in pairs (buildWorkSets), so one more "set" is one
        // more hold on each side, not a lone row an L/R count would fall out of sync with.
        if (isPerSide(t)) e.sets.push({ sec, w, done: false, side: 'L' }, { sec, w, done: false, side: 'R' })
        else e.sets.push({ sec, w, done: false })
      } else {
        // An extra set past a pyramid copies the last one's target, Max included.
        const row: SetRow = { w: l ? l.w : 0, r: l ? l.r : t.reps, done: false, ...(l && l.max ? { max: true } : {}) }
        // A unilateral exercise keeps adding per-side rows (issue #60): seed each side from the
        // previous set's own side when it had one, else split the row's total evenly.
        e.sets.push(
          isPerSide(t)
            ? l && isSideSet(l)
              ? makeSideSet({ w: l.sides.L.w, r: (l.sides.L.r || 0) * 2 })
              : makeSideSet(row)
            : row,
        )
      }
    })
  const removeSet = (idx: number) =>
    mutEntry(idx, (e) => {
      e.sets = removeLastSet(e.sets)
    })
  const addWarmup = (idx: number) =>
    mutEntry(idx, (e) => {
      const m = modeOf({ ...(e.target || {}), id: e.id })
      const V: AppState = exView(S, e.id) ?? S
      // A warm-up of a dumbbell lift lands on a bell you own when the profile lists them (#376).
      const ramp =
        (m === 'reps' && ownedWeightsFor(V, { ...(e.target || {}), id: e.id })) || defaultIncrement(e.id, V.unit)
      const at = e.sets.findIndex((x) => !isWarmupRow(x))
      e.sets = insertWarmupRow(e.sets, m, { ...(e.target || {}), id: e.id }, ramp, barFloor(V, e.id))
      // A warm-up added by hand is part of your setup, so the block keeps its length next time.
      const added = at === -1 ? e.sets.length - 1 : at
      const row = e.sets[added]
      if (row) e.sets[added] = markWarmupEdited(row)
    })
  // The set-number menu's Remove and the swipe both go through deleteActiveSet, Undo and all.
  const removeSetAt = (idx: number, i: number) => deleteActiveSet(idx, i, { editing })
  const pairAt = (first: number, second: number) =>
    update((s) => {
      if (focusMode) focusPointerEpoch.current++
      if (s.active) s.active.entries = pairAdjacent(s.active.entries, first, second)
    })
  const unpairAt = (idx: number) =>
    update((s) => {
      if (focusMode) focusPointerEpoch.current++
      if (s.active) s.active.entries = unpairSuperset(s.active.entries, idx)
    })
  // `member`: the exercise ⋯ menu's move, which reorders a superset member inside its superset
  // (lib/active-workout-order.js moveActiveWorkoutEntry). The buttons below the exercise move the
  // whole unit. Both return the same index permutation, so everything below remaps the same way.
  const moveUnitAt = (at: number, direction: number, member = false) => {
    const ui = useUI.getState()
    const active = useStore.getState().S.active
    const canMove = member ? canMoveActiveWorkoutEntry : canMoveActiveWorkoutUnit
    if (ui.work || !canMove(active, at, direction)) return
    // Invalidate an old timed callback before indexes shift. A running rest is not cancelled:
    // it belongs to an exercise (timer.forIdx), and that exercise only changes position.
    ui.stopWork()
    focusPointerEpoch.current++
    update((s) => {
      const moved = (member ? moveActiveWorkoutEntry : moveActiveWorkoutUnit)(s.active, at, direction)
      if (!moved) return
      // The marker follows its unit: the superset card's scroll must not read that as a move.
      lastCur.current = s.active?.cur ?? null
      progressHighWater.current = moved.indices.map((index) => progressHighWater.current[index] ?? 0)
      const rest = useUI.getState().timer
      if (rest && rest.forIdx != null) {
        const forIdx = moved.indices.indexOf(rest.forIdx)
        if (forIdx >= 0) useUI.setState({ timer: { ...rest, forIdx } })
      }
    }, true)
  }
  return { mutEntry, setField, modeAt, addSet, removeSet, addWarmup, removeSetAt, pairAt, unpairAt, moveUnitAt }
}
