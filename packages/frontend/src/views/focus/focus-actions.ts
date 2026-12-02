// What a tap in Focus does (FocusView.tsx and FocusView.solid.tsx). Every function works on the
// snapshot it was made from: the exercise, set, pointer epoch and callbacks on screen at the tap. A
// hold reports its end a minute later, and a menu or the effort picker is answered after the card
// may have moved on (a hold that starts itself); both must still write the set they were opened for.
import type { ActiveEntry, AppState, ExerciseMode, SetRow } from '../../lib/domain-types.ts'
import type { EffortKind } from '../../lib/history.ts'
import { useStore } from '../../store/useStore.ts'
import { isSideSet } from '../../lib/workout-model.ts'
import type { FocusProgress, LiveEntry, Side } from '../workout-block-types.ts'
import { clampSet, withoutPointer, withPointer, type FocusPointers } from './focus-pointers.ts'
import type { FocusViewProps } from './focus-props.ts'
import { supersetSequence } from './focus-sets.ts'
import { effortCell } from './focus-text.ts'

export interface FocusSnapshot extends FocusViewProps {
  /** The profile in the exercise's own unit (focusProfile). */
  S: AppState
  entries: readonly ActiveEntry[]
  entry: LiveEntry
  mode: ExerciseMode
  setIdx: number
  set: SetRow
  changePointers: (change: (state: FocusPointers) => FocusPointers) => void
}

type EffortPicker = (
  kind: EffortKind,
  value: number | null | undefined,
  onPick: (v: number | null) => void,
  opts?: { cardio?: boolean },
) => unknown

export function focusActions(at: FocusSnapshot) {
  const { entry, entryIdx, pointerEpoch, set, setIdx, unit } = at
  const point = (idx: number, to: number) => at.changePointers((state) => withPointer(state, pointerEpoch, idx, to))

  const selectSet = (index: number) => point(entryIdx, clampSet(entry, index))
  const clearPointer = (index: number | undefined) =>
    at.changePointers((state) => withoutPointer(state, pointerEpoch, index))
  /** To a set of the superset, by its place in supersetSequence. */
  const selectSequence = (index: number) => {
    const item = supersetSequence(at.entries, unit)[index]
    if (!item) return
    point(item.entryIdx, item.setIdx)
    at.onSelectEntry(item.entryIdx)
  }

  const onProgress: FocusProgress = ({ unitDone }) => {
    const active = useStore.getState().S.active
    if (!active) return
    if (unitDone) {
      at.onAdvanceUnit()
      const nextEntryIdx = useStore.getState().S.active?.cur
      if (nextEntryIdx !== entryIdx) clearPointer(nextEntryIdx)
    } else if (unit.length === 1) selectSet(setIdx + 1)
    else clearPointer(active.cur)
  }

  const complete = () => {
    if (!isSideSet(set)) return at.onToggle(setIdx, onProgress)
    const both: Side[] = ['L', 'R']
    const sides = set.done ? both : both.filter((side) => !set.sides[side].done)
    sides.forEach((side, index) => at.onToggleSide(setIdx, side, index === sides.length - 1 ? onProgress : undefined))
  }
  /** One side's tick: the card moves on only when it finishes the set. */
  const completeSide = (side: Side) => {
    if (!isSideSet(set)) return
    const { L, R } = set.sides
    at.onToggleSide(setIdx, side, !set.sides[side].done && (L.done || R.done) ? onProgress : undefined)
  }
  const startHold = () => at.onStartTimed(setIdx, onProgress)

  // One more set, or a warm-up in front, like the Cards layout's buttons (Discord: "how do I add an
  // extra set?"). The set on screen goes back to the next one to do, which is the new set once the
  // others are done; a stored pointer would also sit on the wrong row after a warm-up goes in front.
  const addSet = () => {
    at.onAddSet()
    clearPointer(entryIdx)
  }
  const addWarmup = () => {
    at.onAddWarmup()
    clearPointer(entryIdx)
  }

  const rateEffort = (effort: 'none' | EffortKind, open: EffortPicker) => {
    const cell = effortCell(effort, set)
    if (effort === 'none' || !cell) return // the cell is drawn only for a profile that logs effort
    open(effort, cell.value, (value) => at.onField(setIdx, cell.field, value))
  }
  /** Cardio is rated in RPE whatever the profile's scale. */
  const rateCardio = (open: EffortPicker) => {
    open('rpe', set.rpe ?? null, (value) => at.onField(setIdx, 'rpe', value), { cardio: true })
  }

  return {
    selectSet,
    selectSequence,
    complete,
    completeSide,
    startHold,
    addSet,
    addWarmup,
    rateEffort,
    rateCardio,
  }
}

export type FocusActions = ReturnType<typeof focusActions>
export type { EffortPicker }
