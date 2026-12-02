import { useEffect, useRef } from 'react'
import * as stylex from '@stylexjs/stylex'
import { componentStyles } from '../Workout.styles.ts'
import type { ActiveSession } from '../../lib/domain-types.ts'
import type { BlockCallbacks } from '../workout-block-types.ts'
import { useNavigate } from '../../router/hooks.tsx'
import { useStore } from '../../store/useStore.ts'
import { workoutControls } from '../../lib/workout-controls.ts'
import { useUI } from '../../store/useUI.ts'
import { setsDoneActive, setUnitsTotal, supersetUnits, unitOf, modeOf, isBw, sessionVolume } from '../../lib/history.ts'
import WorkoutScrollAnchor from '../../components/WorkoutScrollAnchor.tsx'
import WorkoutChips from '../../components/WorkoutChips.tsx'
import type { ExerciseChip } from '../../lib/exercise-chips.ts'
import { supersetMeta } from '../../lib/superset-meta.ts'
import { circuitOf } from '../../lib/circuit.ts'
import { circuitLine } from '../../lib/circuit-copy.ts'
import { SessionMapButton } from '../../components/SessionMuscles.tsx'
import { fmtRest } from '../../lib/duration.ts'
import { swapActiveWorkoutExercise, swapActiveWorkoutToBackup } from '../../sheets.tsx'
import Icon from '../../components/Icon.tsx'
import { useCoachGate } from '../../lib/use-coach-gate.ts'
import { workoutCoachSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { hasConsent } from '../../lib/coach.ts'
import { isWarmupRow } from '../../lib/workout-model.ts'
import { canMoveActiveWorkoutEntry } from '../../lib/active-workout-order.ts'
import { isPaused } from '../../lib/workout-pause.ts'
import { copyActiveSet } from './set-ops.ts'
import WorkoutList from './WorkoutList.tsx'
import WorkoutFooter from './WorkoutFooter.tsx'
import WorkoutCards from './WorkoutCards.tsx'
import WorkoutHeader from './WorkoutHeader.tsx'
import { usePresenceHeartbeat } from './usePresenceHeartbeat.ts'
import { useWorkoutKeys } from './useWorkoutKeys.ts'
import { useRevealCur } from './useRevealCur.ts'
import { useTimedHolds } from './useTimedHolds.ts'
import { setToggles } from './set-toggle.ts'
import { removeExerciseActions } from './remove-exercise.tsx'
import { progressionSettings } from './progression-settings.ts'
import { exerciseRestMenu } from './exercise-rest-menu.ts'
import { workoutMenu } from './workout-menu.ts'
import { addExerciseActions } from './add-exercise.ts'
import { workoutNav } from './workout-nav.ts'
import { routineActions } from './routine-actions.ts'
import { workoutEdits } from './workout-edits.ts'
import { useListScroll } from './useListScroll.ts'
import { unitScroller } from './scroll-to-unit.ts'
import { useSupersetScroll } from './useSupersetScroll.ts'
import { useSwipeHint } from './useSwipeHint.ts'
import { useProgressHighWater } from './useProgressHighWater.ts'
import { useEntryRefs, usePruneEntryRefs } from './useEntryRefs.ts'
import { useOpenedUnits } from './useOpenedUnits.ts'
import { useAutoAdvance } from './useAutoAdvance.ts'
import { useCircuitAutoOpen } from './useCircuitAutoOpen.ts'

// `A` is S.active, handed in by Workout, which draws this only while a session runs.
export default function ActiveWorkout({ A }: { A: ActiveSession }) {
  const nav = useNavigate()
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  // Whether "Ask the Coach" is on the exercise menu (lib/use-coach-gate.js).
  const coachGate = useCoachGate()
  // Only what this screen shows of the two timers: the whole UI store here re-rendered every card
  // of the workout once a second while a rest or a hold counted down (`left` changes each tick).
  const liveRest = useUI((s) => s.startRest)
  const stopRest = useUI((s) => s.stopRest)
  const stopWork = useUI((s) => s.stopWork)
  const working = useUI((s) => !!s.work)
  const workKey = useUI((s) => s.work?.endsAt)
  const timerKey = useUI((s) => s.timer && `${s.timer.endsAt}:${s.timer.forIdx ?? ''}`)
  const readyRestEnds = useUI((s) => (s.timer?.ready ? s.timer.endsAt : undefined))
  const editing = !!A.editingWorkoutId
  const paused = isPaused(A)
  // Paused here, by a reload of a paused workout or on another device (#976): the timers hold too.
  useEffect(() => {
    if (paused) useUI.getState().pauseAuto()
  }, [paused])
  // A past workout has no rest to time — the sets were done days ago. The work timer for
  // timed sets stays, since counting a hold is how its duration gets entered.
  const startRest = A.backfill || editing ? () => {} : liveRest
  const units = supersetUnits(A.entries)
  const cur =
    A.cur !== undefined && Number.isInteger(A.cur) ? Math.min(Math.max(A.cur, 0), Math.max(0, A.entries.length - 1)) : 0
  const unit = A.entries.length ? unitOf(units, cur) : []
  const unitIdx = units.findIndex((u) => u === unit)
  const isSuperset = unit.length > 1
  // Cards show one unit at a time with Prev/Next + swipe; list and compact stack every unit so
  // the whole session is visible and scrollable (Settings → During a workout → Workout view,
  // seeded onto s.active and overridable for this session from the header ⋮). compact is list
  // with the per-exercise media, tag chips, note lines, "last time" and progression line
  // stripped — just names, the one-line plan and set rows. Every set handler below is already entry-index
  // parameterised, so these only change what is rendered — completion, rest, top-weight and
  // auto-advance share one path. Unknown/absent values read as cards, keeping every
  // pre-existing profile (and a session started before this field) as it was.
  const requestedView = A.workoutView || S.workoutView
  const workoutView = ['list', 'compact', 'focus'].includes(requestedView) ? requestedView : 'cards'
  const listMode = workoutView === 'list' || workoutView === 'compact'
  const focusMode = workoutView === 'focus'
  const dense = workoutView === 'compact'
  // A superset's heading: its own name and rest between rounds when it has them (#292).
  const ssTitle = (u: number[]) => {
    const m = supersetMeta(A.entries, u, { onTarget: true })
    // A circuit says what it is: "Finisher · AMRAP · 12:00 on the clock" (lib/circuit.js).
    const circ = circuitOf(A.entries, u, { onTarget: true })
    if (circ) return m.name ? `${m.name} · ${circuitLine(circ)}` : circuitLine(circ)
    if (m.rest > 0) return `${m.name || 'Superset'} · back-to-back, ${fmtRest(m.rest)} rest after each round`
    return m.name
      ? `${m.name} · do these back-to-back, rest when done`
      : 'Superset · do these back-to-back, rest when done'
  }
  // Collapse finished exercises in the list (#241). The current unit stays open, superset
  // members included, until you move on (ticking its last set does that, see toggle); an empty
  // exercise or a half-done warm-up or side stays open too.
  // The session's own choice (the Layout menu) wins over the saved one (Settings → Workout), the
  // way the layout itself does, so someone who always wants it switches it on once.
  const collapseOn = listMode && !!(A.collapseCompleted ?? S.collapseCompleted)
  // Cards and Focus: Prev, Next and the swipe jump over finished exercises (#523).
  const skipDone = !listMode && S.skipCompleted === true
  useCircuitAutoOpen(A)
  useAutoAdvance({ readyRestEnds, listMode, editing, update })
  const { opened, finished, collapsed, setUnitOpen } = useOpenedUnits({ A, units, cur, collapseOn })
  const wc = workoutControls(S)
  const { exRefs, setRefs, bindExRef, bindSetRef } = useEntryRefs()
  const focusPointerEpoch = useRef(0)
  const progressHighWater = useProgressHighWater(A)
  useSwipeHint({ S, A, wc, cur, listMode, update })
  usePruneEntryRefs({ A, exRefs, setRefs })
  const listRef = useRef<HTMLDivElement>(null)
  const hdrRef = useRef<HTMLDivElement>(null)
  const lastCur = useSupersetScroll({ A, cur, unit, isSuperset, listMode, exRefs, setRefs, hdrRef, listRef })
  const scrollToUnit = unitScroller(hdrRef, listRef)
  const [visibleExercise, setVisibleExercise] = useListScroll({
    A,
    cur,
    listMode,
    workoutView,
    hdrRef,
    listRef,
    scrollToUnit,
  })
  const total = setUnitsTotal(A.entries)
  const done = setsDoneActive(A)
  // The volume so far (#774), in the header every layout shares. It shows from the first second
  // whenever the session holds something to weigh, so nothing moves when the first set is
  // ticked; runs, holds and bodyweight work alone have no tonnage to show.
  const vol = sessionVolume(A, S)
  const weighable =
    vol > 0 ||
    A.entries.some((e) => {
      const c = { ...(e.target || {}), id: e.id }
      return modeOf(c) === 'reps' && !isBw(c)
    })
  const { mutEntry, setField, modeAt, addSet, removeSet, addWarmup, removeSetAt, pairAt, unpairAt, moveUnitAt } =
    workoutEdits({ A, S, update, editing, focusMode, focusPointerEpoch, progressHighWater, lastCur })
  const onPairPrev = !isSuperset && cur > 0 ? () => pairAt(cur - 1, cur) : null
  const onPairNext = !isSuperset && cur < A.entries.length - 1 ? () => pairAt(cur, cur + 1) : null
  const moveCurrentUnit = (direction: number) => moveUnitAt(cur, direction)
  const { setNoProg, routineKeepsOut, noProgSwitchable, toggleSessionNoProg, routineUpdateFor, keepWarmupsFor } =
    routineActions({ A, S, update, editing })
  const { selectFocusEntry, advanceFocusUnit, navigateUnit, focusUnit, LAYOUT_LABEL, openLayoutMenu } = workoutNav({
    update,
    skipDone,
    workoutView,
    listMode,
    collapseOn,
  })
  const { markAllDone, addExercise } = addExerciseActions({
    A,
    S,
    update,
    focusMode,
    focusPointerEpoch,
    progressHighWater,
  })
  const { discardWorkout, gymSwitchable, gymShown, sessionPin, openGymMenu, togglePause, openViewMenu } = workoutMenu({
    A,
    S,
    update,
    nav,
    stopRest,
    stopWork,
    editing,
    paused,
    workoutView,
    LAYOUT_LABEL,
    markAllDone,
    addExercise,
    openLayoutMenu,
    noProgSwitchable,
    toggleSessionNoProg,
  })
  const openExerciseRest = exerciseRestMenu(update)
  const openProgressionSettings = progressionSettings(update)
  const { confirmRemoveExercise, removeExerciseSheet } = removeExerciseActions({ A, unit, cur, focusPointerEpoch })
  const revealCur = useRef(false)
  const { toggle, checkedToggle } = setToggles({
    A,
    S,
    update,
    editing,
    units,
    startRest,
    stopRest,
    progressHighWater,
    collapseOn,
    revealCur,
    modeAt,
  })
  const startTimed = useTimedHolds({ A, S, editing, update, mutEntry, toggle })
  // One prop object per entry so the card and list layouts share the exact same wiring. The
  // exercise-level actions (swap, move, remove) address the entry itself, so the "more" menu of
  // a superset member acts on that member, not on whatever the marker happens to point at.
  const swapExercise = (idx: number) => {
    if (focusMode) focusPointerEpoch.current++
    // The Coach, for a machine that's taken (#1003): the same door as the ⋯ menu's Ask the Coach.
    const coachOk =
      coachGate.ok && hasConsent(S) && !editing && (A.entries[idx]?.sets || []).some((x) => !isWarmupRow(x) && !x.done)
    if (coachOk) swapActiveWorkoutExercise(idx, { askCoach: () => workoutCoachSheet(idx, 'busy') })
    else swapActiveWorkoutExercise(idx)
  }
  const blockProps = (idx: number): BlockCallbacks => ({
    editing,
    onSwap: () => swapExercise(idx),
    onSwapBackup: (id) => {
      if (focusMode) focusPointerEpoch.current++
      swapActiveWorkoutToBackup(idx, id)
    },
    onMoveUp: () => moveUnitAt(idx, -1, true),
    onMoveDown: () => moveUnitAt(idx, 1, true),
    canMoveUp: canMoveActiveWorkoutEntry(A, idx, -1),
    canMoveDown: canMoveActiveWorkoutEntry(A, idx, 1),
    onRemoveExercise: () => confirmRemoveExercise(idx),
    busy: working,
    onToggle: (i, onFocusProgress) => checkedToggle(idx, i, undefined, { onFocusProgress }),
    onToggleSide: (i, side, onFocusProgress) => checkedToggle(idx, i, side, { onFocusProgress }),
    onField: (i, f, v) => setField(idx, i, f, v),
    onMutateSet: (i, fn) =>
      mutEntry(idx, (entry) => {
        const row = entry.sets[i]
        if (row) entry.sets[i] = fn(row)
      }),
    onAddSet: () => addSet(idx),
    onRemoveSet: () => removeSet(idx),
    onAddWarmup: () => addWarmup(idx),
    onKeepWarmups: keepWarmupsFor(idx),
    // Only with the Coach set up and agreed to, live (not a past workout), and something left to do.
    onAskCoach:
      coachGate.ok && hasConsent(S) && !editing && (A.entries[idx]?.sets || []).some((x) => !isWarmupRow(x) && !x.done)
        ? () => workoutCoachSheet(idx)
        : null,
    onRemoveSetAt: (i) => removeSetAt(idx, i),
    onCopySetAt: (i) => copyActiveSet(idx, i),
    onStartTimed: (i, onFocusProgress) => startTimed(idx, i, onFocusProgress),
    onProgressionSettings: editing ? null : () => openProgressionSettings(idx),
    onRest: editing ? null : () => openExerciseRest(idx),
    onNoProg: routineKeepsOut(A.entries[idx]) ? null : (on) => setNoProg(idx, on),
    routineUpdate: routineUpdateFor(idx),
  })
  useRevealCur({ revealCur, cur, listMode, listRef, hdrRef, scrollToUnit })
  // A tap on a chip at the top (#323). Cards and Focus show one unit, so the chip makes it the one
  // on screen: the marker moves because you asked it to, never on its own. The list already shows
  // every unit, so there the chip scrolls to it and lights up, and "Current" stays where it was,
  // the same as scrolling there by hand; the frame wait is the one opening the list uses (above).
  const pickChip = (chip: ExerciseChip) => {
    const first = chip.unit[0]
    if (first === undefined) return
    if (listMode) {
      setVisibleExercise(first)
      // A folded unit opens as you jump to it: you tapped it to see it.
      if (collapsed.has(chip.key)) setUnitOpen(chip.key, true)
      const go = () => scrollToUnit(listRef.current?.querySelector(`.wl-unit[data-unit-key="${chip.key}"]`), true)
      if (window.requestAnimationFrame) window.requestAnimationFrame(go)
      else window.setTimeout(go, 0)
      return
    }
    if (chip.unit.includes(cur)) return
    update((s) => {
      if (s.active) s.active.cur = first
    })
  }
  // What the session hits so far (#670). It rides at the end of the chip row, which is taller
  // than it and scrolls sideways anyway, so it costs no height; the header bar has no width to
  // spare on a phone (a second line under the name). With the chips off it sits in the header.
  const sessionMap = wc.muscleMap ? <SessionMapButton entries={A.entries} body={S.body} /> : null
  const chipRow =
    wc.exerciseChips && A.entries.length > 0 ? (
      <div className={'wchips-row ' + stylex.props(componentStyles.wchipsRow).className}>
        <WorkoutChips entries={A.entries} cur={listMode ? visibleExercise : cur} onPick={pickChip} />
        {sessionMap}
      </div>
    ) : null
  useWorkoutKeys({ listMode, listRef, scrollToUnit, focusUnit, modeAt, startTimed, checkedToggle, navigateUnit })
  usePresenceHeartbeat(editing)

  return (
    <WorkoutScrollAnchor enabled={collapseOn} collapsed={[...collapsed].join(',')}>
      <WorkoutHeader
        A={A}
        S={S}
        nav={nav}
        editing={editing}
        paused={paused}
        done={done}
        total={total}
        vol={vol}
        weighable={weighable}
        listMode={listMode}
        hdrRef={hdrRef}
        chipRow={chipRow}
        sessionMap={sessionMap}
        gymShown={gymShown}
        gymSwitchable={gymSwitchable}
        sessionPin={sessionPin}
        openGymMenu={openGymMenu}
        openViewMenu={openViewMenu}
        discardWorkout={discardWorkout}
        togglePause={togglePause}
      />

      {A.entries.length ? (
        listMode ? (
          <WorkoutList
            A={A}
            units={units}
            cur={cur}
            dense={dense}
            collapsed={collapsed}
            collapseOn={collapseOn}
            opened={opened}
            finished={finished}
            setUnitOpen={setUnitOpen}
            focusUnit={focusUnit}
            ssTitle={ssTitle}
            pairAt={pairAt}
            unpairAt={unpairAt}
            bindExRef={bindExRef}
            bindSetRef={bindSetRef}
            blockProps={blockProps}
            listRef={listRef}
          />
        ) : (
          <WorkoutCards
            A={A}
            units={units}
            unit={unit}
            unitIdx={unitIdx}
            cur={cur}
            isSuperset={isSuperset}
            focusMode={focusMode}
            skipDone={skipDone}
            chipRow={chipRow}
            timerKey={timerKey}
            workKey={workKey}
            navigateUnit={navigateUnit}
            ssTitle={ssTitle}
            pairAt={pairAt}
            unpairAt={unpairAt}
            onPairPrev={onPairPrev}
            onPairNext={onPairNext}
            selectFocusEntry={selectFocusEntry}
            advanceFocusUnit={advanceFocusUnit}
            focusPointerEpoch={focusPointerEpoch}
            bindExRef={bindExRef}
            bindSetRef={bindSetRef}
            blockProps={blockProps}
          />
        )
      ) : (
        <div className="empty">
          <div className="ico">
            <Icon name="shuffle" />
          </div>
          Freestyle workout. Add your first exercise and off you go.
        </div>
      )}

      <WorkoutFooter
        A={A}
        units={units}
        unitIdx={unitIdx}
        cur={cur}
        listMode={listMode}
        editing={editing}
        working={working}
        wc={wc}
        navigateUnit={navigateUnit}
        addExercise={addExercise}
        moveCurrentUnit={moveCurrentUnit}
        swapExercise={swapExercise}
        removeExerciseSheet={removeExerciseSheet}
      />
    </WorkoutScrollAnchor>
  )
}
