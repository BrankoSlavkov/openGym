// The state behind the Solid Focus view (FocusView.solid.tsx): the set on screen and what the card
// reads of it, a memo each, so a tap redraws what it changed and an edit elsewhere in the profile
// walks no history. The rules are the plain modules beside it, shared with the React view.
import { createEffect, createMemo, createSignal, untrack } from 'solid-js'
import type { ActiveEntry, SetRow } from '../../lib/domain-types.ts'
import type { SetNumField } from '../workout-block-types.ts'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameFor } from '../../lib/exercise-name.ts'
import { gymSplitView } from '../../lib/gym-split.ts'
import { effortOf, lastEntryFor, pinnedNoteFor } from '../../lib/history.ts'
import { weightIncrement } from '../../lib/progression.ts'
import { isSideSet } from '../../lib/workout-model.ts'
import { createDepsMemo } from '../../solid/create-deps-memo.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { focusActions, type FocusSnapshot } from './focus-actions.ts'
import { firstIncomplete, noPointers, shownSetIndex, type FocusPointers } from './focus-pointers.ts'
import type { FocusViewProps } from './focus-props.ts'
import { autoSetAt, focusEntry, focusMode, focusProfile, loadStepper, slotOf } from './focus-sets.ts'
import { effortCell } from './focus-text.ts'

const NO_ENTRIES: readonly ActiveEntry[] = []
const NO_SET: SetRow = {}

export function createFocus(props: FocusViewProps) {
  const live = useStore.select((s) => s.S)
  const S = createMemo(() => focusProfile(live(), props.entryIdx))
  const entries = createMemo(() => S().active?.entries ?? NO_ENTRIES)
  const shown = createMemo(() => entries()[props.entryIdx])
  const entry = createMemo(() => focusEntry(shown()))
  const id = createMemo(() => entry().id)
  const mode = createMemo(() => focusMode(entry()))
  const unit = createMemo(() => S().unit)
  const effort = createMemo(() => effortOf(S()))
  // Own exercises and the names people give exercises are registered from the profile.
  const ex = createMemo(() => {
    live()
    return exOr(id())
  })
  const name = createMemo(() => {
    live()
    return exerciseNameFor(ex())
  })

  // gymSplitView keeps one list per history, exercise and place, so this is a new list only when
  // "last time" may have changed.
  const history = createMemo(() => gymSplitView(S(), id()).workouts)
  const last = createDepsMemo(
    () => [history(), id()],
    () => lastEntryFor(S(), id()),
  )
  const pinnedNote = createDepsMemo(
    () => [S().workouts, S().active?.editingWorkoutId, id()],
    () => pinnedNoteFor(S(), id()),
  )

  const [pointers, setPointers] = createSignal<FocusPointers>(untrack(() => noPointers(props.pointerEpoch)))
  const setIdx = createMemo(() => shownSetIndex(pointers(), props.pointerEpoch, props.entryIdx, entry()))
  const set = createMemo(() => entry().sets[setIdx()] ?? NO_SET)
  const firstOpen = createMemo(() => firstIncomplete(entry()))
  const done = createMemo(() => !!set().done)
  const locked = createMemo(() => !done() && setIdx() > firstOpen())
  const readOnly = () => done() || locked()

  /** What is on screen now. Taken once per tap: what it leaves open later works on that set. */
  const at = (): FocusSnapshot => ({
    ...props,
    S: S(),
    entries: entries(),
    entry: entry(),
    mode: mode(),
    setIdx: setIdx(),
    set: set(),
    changePointers: setPointers,
  })
  const act = () => focusActions(at())

  // Holds that run themselves (lib/auto-holds.js): the set on screen follows the one the chain is
  // counting in or holding, which no tap here moved to. Only a new set of the chain moves it, so
  // looking at another set meanwhile works.
  const countIn = useUI.select((s) => s.countIn)
  const work = useUI.select((s) => s.work)
  const autoAt = createMemo(() => autoSetAt({ countIn: countIn(), work: work() }, props.entryIdx))
  createEffect(autoAt, (to) => {
    if (to != null && to !== untrack(setIdx)) untrack(act).selectSet(to)
  })

  return {
    props,
    S,
    entries,
    entry,
    ex,
    name,
    mode,
    unit,
    effort,
    last,
    pinnedNote,
    setIdx,
    set,
    firstOpen,
    done,
    locked,
    readOnly,
    /** Whether the exercise is still in the session, with a set to show. */
    present: createMemo(() => !!shown() && set() !== NO_SET),
    sided: createMemo(() => isSideSet(set())),
    effortCell: createMemo(() => effortCell(effort(), set())),
    loadStep: createMemo(() => weightIncrement(slotOf(entry()), unit())),
    stepLoad: (v: number, step: number, dir: number) => loadStepper(S(), entry(), mode())(v, step, dir),
    setField: (field: SetNumField, value: number | null) => props.onField(setIdx(), field, value),
    changeSet: (change: (row: SetRow) => SetRow) => props.onMutateSet(setIdx(), change),
    at,
    act,
  }
}

export type Focus = ReturnType<typeof createFocus>
