// The exercise config sheet's state (migration-plan.md, B7; was the top of ExConfigSheet.tsx): the
// draft, what it means (mode, bodyweight, per side, pyramid, the rule in force) as memos, and save.
// Shown and typed in the exercise's own weight unit when it has one (#657, lib/ex-unit.ts); the
// config it opened with and the one it saves are in the profile's.
import { createMemo, createSignal, untrack, type Accessor } from 'solid-js'
import { useStore, type ProfileState } from '../../../store/useStore.ts'
import { exView, viewTarget, storedTarget } from '../../../lib/ex-unit.ts'
import { isCardio } from '../../../lib/exercises.ts'
import { pickedExerciseConfig, modeOf, isBw, isPerSide, type SlotCfg } from '../../../lib/history.ts'
import { usesBands, withBandEx } from '../../../lib/bands.ts'
import { policyFor, profileRule } from '../../../lib/progression.ts'
import { isPyramid } from '../../../lib/pyramid.ts'
import type { AppState, ExerciseMode, ProgressionPolicy, Routine } from '../../../lib/domain-types.ts'
import {
  backoffOffered,
  climbsRange,
  type ConfigDraft,
  type Freestyle,
  progressionStepIsValid,
  progressionStepOf,
  type SetDraft,
  weightlessOf,
} from '../config/progression-core.ts'
import { type Ex, S, update } from '../shared/store.ts'
import { initialDraft, withMode } from './config-draft.ts'
import { buildSlot } from './config-save.ts'

/** What the sheet is opened with; read once, they never change while it is open. */
export interface ExConfigSetup {
  ex: Ex
  /** The slot being edited, in the profile's unit. */
  existing?: SlotCfg | null
  /** What a new slot opens at when there is no `existing`. */
  initial?: SlotCfg | null
  routine?: Routine | null
  freestyle: Freestyle
  /** Gets the config to save, in the profile's unit. */
  onSave: (cfg: SlotCfg) => void
  close: () => void
}

export interface ExConfigModel {
  ex: Ex
  routine: Routine | null | undefined
  freestyle: Freestyle
  c: Accessor<ConfigDraft>
  setC: SetDraft
  /** The profile in the exercise's own unit. */
  st: Accessor<AppState>
  /** A cardio exercise, or a slot saved in its cardio form: Cardio is offered as a mode. */
  cardioEx: boolean
  mode: Accessor<ExerciseMode>
  cardio: Accessor<boolean>
  bw: Accessor<boolean>
  perSide: Accessor<boolean>
  bandsOn: Accessor<boolean>
  setBandsOn: (on: boolean) => void
  pyramid: Accessor<boolean>
  policy: Accessor<ProgressionPolicy>
  ranged: Accessor<boolean>
  triple: Accessor<boolean>
  invalid: Accessor<boolean>
  setMode: (m: ExerciseMode) => void
  /** The exercise's unit changed: the numbers on screen follow it. */
  unitChanged: (before: ProfileState, after: ProfileState) => void
  save: () => void
}

export function createExConfig(setup: ExConfigSetup): ExConfigModel {
  const ex = setup.ex
  const routine = setup.routine
  const live = useStore.select((s) => s.S)
  const st = createMemo(() => exView(live(), ex.id))
  const seedStored = untrack(() => setup.existing || setup.initial || pickedExerciseConfig(ex.id, undefined, live()))
  const seed = untrack(() => viewTarget(live(), ex.id, seedStored))
  // A catalogue cardio exercise logs intervals by default, but it can be counted in sets x reps
  // or timed like any other (#678). A saved duration/speed plan keeps its cardio form even after
  // the catalogue moved its exercise out of cardio (jumping jacks, #717).
  const cardioEx = isCardio(ex.id) || modeOf({ ...seed, id: ex.id }) === 'cardio'
  const [c, setDraft] = createSignal<ConfigDraft>(untrack(() => initialDraft(seed, ex.id, routine, st())))
  const setC: SetDraft = (fn) => setDraft((x) => fn(x))
  // Cardio keeps its own duration+speed form; the reps/time choice (issue #16) is offered for
  // everything else. A slot that picked Reps or Time says so in its `mode` (modeOf reads it first).
  const mode = createMemo(() => modeOf({ ...c(), id: ex.id }))
  const cardio = createMemo(() => cardioEx && mode() === 'cardio')
  // Both default from the dataset and are then whatever the config says — see isBw.
  const bw = createMemo(() => !cardio() && isBw({ ...c(), id: ex.id }))
  const perSide = createMemo(() => isPerSide(c()))
  // Bands per set (lib/bands.ts): the exercise's own say lives in S.bandEx, for every slot of it.
  const bandsByEq = usesBands({}, ex.id)
  const bandsOn = createMemo(() => mode() === 'reps' && usesBands(live(), ex.id))
  const setBandsOn = (on: boolean) =>
    update((s) => {
      s.bandEx = withBandEx(s.bandEx, ex.id, on, bandsByEq)
    })
  // Pyramid sets: one rep target per set, in place of the flat Sets × Reps (CONTEXT.md).
  const pyramid = createMemo(() => mode() === 'reps' && isPyramid({ ...c(), mode: mode() }))
  // Freestyle follows no rule unless one is picked on the exercise mid-workout (ProgressionFields, #910).
  const policy = createMemo<ProgressionPolicy>(() => {
    const x = c()
    const ruleless = !routine && (setup.freestyle === 'add' || (setup.freestyle === 'edit' && !x.prog))
    return ruleless ? 'off' : policyFor({ ...x, id: ex.id }, routine, mode(), profileRule(st()))
  })
  const invalid = createMemo(() => {
    const x = c()
    return !progressionStepIsValid(
      progressionStepOf(x, mode(), ex, st().unit),
      policy(),
      x.backoff === true && backoffOffered(x, mode(), ex, bw()),
      weightlessOf(x, mode(), bw()),
    )
  })
  // Both climb a range: the flat Reps stepper gives way to "Reps from" / "Reps up to".
  const ranged = createMemo(() => mode() === 'reps' && climbsRange(policy()))
  const triple = createMemo(() => mode() === 'reps' && policy() === 'triple')
  const save = () => {
    if (invalid()) return
    setup.close()
    const out = buildSlot(c(), {
      ex,
      mode: mode(),
      cardio: cardio(),
      bw: bw(),
      perSide: perSide(),
      pyramid: pyramid(),
      bandsOn: bandsOn(),
      policy: policy(),
    })
    // Back in the profile's unit, a number shown and left alone kept exactly as it was stored.
    setup.onSave(storedTarget(S(), ex.id, out, seedStored))
  }
  return {
    ex,
    routine,
    freestyle: setup.freestyle,
    c,
    setC,
    st,
    cardioEx,
    mode,
    cardio,
    bw,
    perSide,
    bandsOn,
    setBandsOn,
    pyramid,
    policy,
    ranged,
    triple,
    invalid,
    setMode: (m) => setC((x) => withMode(x, m, ex.id, routine, st(), S())),
    unitChanged: (before, after) => setC((x) => viewTarget(after, ex.id, storedTarget(before, ex.id, x, seedStored))),
    save,
  }
}
