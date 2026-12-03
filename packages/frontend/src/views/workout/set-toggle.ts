import type { ActiveSession, AppState, SetRow } from '../../lib/domain-types.ts'
import type { FocusProgress, Side } from '../workout-block-types.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI, type UIState } from '../../store/useUI.ts'
import { nextAutoHold } from '../../lib/auto-holds.ts'
import { autoRunRestSec } from '../../lib/auto-run.ts'
import { isAssisted } from '../../lib/exercises.ts'
import { bestsFor, lastRowFor, oddValues } from '../../lib/typo-check.ts'
import { lastEntryFor, bestWeightForEntry, supersetUnits, unitOf, modeOf, setSpanAt } from '../../lib/history.ts'
import { fmtNum } from '../../lib/format.ts'
import { beep, vibrate } from '../../lib/sound.ts'
import { pyramidRestFor } from '../../lib/pyramid.ts'
import {
  nextUnfinishedUnit,
  setProgressHighWater,
  supersetFlowStep,
  restAfterSet,
  restOnRecheck,
  restSecFor,
  warmupRestSecFor,
  sideRestFor,
  ownSetRest,
  transitionRestFor,
  restKindAfter,
} from '../../lib/supersetFlow.ts'
import { workoutCompleteSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import type { Box } from './box.ts'
import { sessionHistory } from '../../lib/backfill.ts'
import { isWarmupRow, toggleSide } from '../../lib/workout-model.ts'
import { isPaused, resumeWorkout } from '../../lib/workout-pause.ts'
import { entryDbLoad } from '../../lib/dumbbells.ts'
import { exView } from '../../lib/ex-unit.ts'
import { formulaOf } from '../../lib/onerm.ts'
import { cues } from '../../lib/spoken-cues.ts'
import { recordBaseline, entryRecords, liveRecordsOn, recordSoundOn } from '../../lib/set-records.ts'
import { timedAt } from './timed-at.ts'
import type { Update, ProfileState } from './store-types.ts'
import { SWITCH_SIDES_SEC } from './constants.ts'

// Ticking a set in the running workout (ActiveWorkout.solid.tsx): the record cheer, the rest it earns,
// the move on to the next exercise, and the check for a mistyped number first.
export function setToggles({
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
}: {
  A: ActiveSession
  S: ProfileState
  update: Update
  editing: boolean
  units: number[][]
  startRest: UIState['startRest']
  stopRest: () => void
  progressHighWater: Box<number[]>
  collapseOn: boolean
  revealCur: Box<boolean>
  modeAt: (idx: number) => ReturnType<typeof modeOf>
}) {
  // `quiet`: the hold that ticks this set has just ended with the chime and its buzz pattern
  // (store/useUI.js). The tick's own beep would sound over the chime's first note and clip it,
  // and its short buzz would cut the pattern off: a new vibrate call replaces the running one.
  // A set that just set a record (lib/set-records.js) gets its own buzz and, with sounds on, two
  // bright notes after the tick's beep: the trophy on the row says which record it was.
  const cheerRecord = (idx: number, i: number) => {
    const st = useStore.getState().S
    const e = st.active?.entries?.[idx]
    if (!e || !liveRecordsOn(st) || modeAt(idx) !== 'reps') return
    const formula = formulaOf(st)
    const kinds =
      entryRecords(e, recordBaseline(sessionHistory(st), e.id, { as: entryDbLoad(e), formula }), formula)[i] || []
    if (!kinds.length) return
    vibrate([40, 60, 40, 60, 120])
    if (recordSoundOn(st)) {
      beep(st.sound, 1320, 0.1, 0.14)
      beep(st.sound, 1760, 0.22, 0.26)
    }
    // Spoken cues (Settings → Timer alerts → Voice): the style's line for a record, or a clip.
    cues.record()
  }
  const toggle = (
    idx: number,
    i: number,
    side?: Side,
    { quiet = false, onFocusProgress }: { quiet?: boolean; onFocusProgress?: FocusProgress } = {},
  ) => {
    // Ticking a set ends the typing in that row: drop the keyboard before the rest timer, the
    // effort sheet or the next exercise moves in. WebKit keeps the input focused across the
    // button tap, and a focused input with its keyboard gone is what leaves the tab bar
    // mid-screen on iOS (lib/viewport-guard.js).
    if (typeof document !== 'undefined') {
      const a = document.activeElement
      if (a instanceof HTMLElement && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) a.blur?.()
    }
    const m = modeAt(idx)
    const cardioEntry = m === 'cardio'
    let exJustDone = false,
      workoutDone = false,
      checked = false
    update((s) => {
      const e = s.active?.entries[idx]
      const sets = e?.sets
      const was = sets?.[i]
      if (!s.active || !e || !sets || !was) return
      // A per-side tick flips just that side; the row's own `done` (both sides) is then
      // recomputed by toggleSide, so every completion check below still reads a single boolean.
      const row = side ? toggleSide(was, side) : was
      if (side) sets[i] = row
      else row.done = !row.done
      checked = !!row.done
      // When the work happened, for the session's end (lib/finish-workout.js sessionEnd).
      if (!editing && (side ? row.sides?.[side]?.done : checked)) row.at = Date.now()
      // A finished row has no use for a plan set aside by a hold that did not finish.
      if (checked && row.planSec != null) delete row.planSec
      if (row.done && !editing) {
        // A set logged while paused (#976): you are back, and so is the clock.
        if (isPaused(s.active)) resumeWorkout(s.active)
        if (!quiet) {
          beep(S.sound, 1040, 0.12)
          vibrate(30)
        }
        // The unit that owns the ticked set — not the marked one. Since !92 the marker no longer
        // follows a finished exercise, and in list mode any exercise can be worked on, so judging
        // the marker's unit here declared the workout complete after one set elsewhere.
        const ownUnit = unitOf(units, idx)
        const unitDone = ownUnit.every((ui) => ((ui === idx ? e : A.entries[ui])?.sets ?? []).every((x) => x.done))
        if (unitDone) workoutDone = !nextUnfinishedUnit(A.entries, supersetUnits(A.entries), idx)
        if (sets.every((x) => x.done)) {
          exJustDone = true
          // topW is captured now; exWeights only at the finish (doFinishWorkout), so a typo you
          // correct before finishing, or a discarded workout, never becomes the remembered best.
          e.topW = bestWeightForEntry(e) || null
        }
      }
    }, true)
    if (editing) return
    if (checked && !quiet) cheerRecord(idx, i)
    if (workoutDone) workoutCompleteSheet()
    else if (exJustDone && cardioEntry) useUI.getState().toast('Cardio logged')
    else if (exJustDone && m === 'time') useUI.getState().toast('Hold logged')

    // One side of a per-side reps set ticked, the other still to go: the set's own rest when it
    // has one ("Rest after this set", #853), else the exercise's break between sides
    // (sideRestFor); none otherwise, as before.
    if (side && !checked) {
      const sets = useStore.getState().S.active?.entries[idx]?.sets
      const row = sets?.[i]
      const other = side === 'L' ? 'R' : 'L'
      if (sets && row?.sides?.[side]?.done && !row.sides[other]?.done) {
        const ownSec = ownSetRest(sets[setSpanAt(sets, i)[0]])
        // Untimed: restAfter and switchSec only count for a timed pair.
        const pause = sideRestFor(useStore.getState().S.active?.entries[idx]?.target, {
          timed: false,
          restAfter: 0,
          switchSec: 0,
          ownSec,
        })
        if (pause != null && pause > 0) startRest(pause, idx, { kind: 'switch', forSet: i })
      }
    }
    // Only progress beyond this exercise's high-water mark may navigate or change rest. This
    // prevents an uncheck/re-check of finished work from replaying the flow side effects.
    const fresh = useStore.getState().S.active
    const freshEntry = fresh?.entries[idx]
    if (fresh && checked && freshEntry) {
      const freshSets = freshEntry.sets ?? []
      const progress = setProgressHighWater(fresh.entries[idx], progressHighWater.current[idx] || 0)
      progressHighWater.current[idx] = progress.highWater

      const freshUnits = supersetUnits(fresh.entries)
      const freshUnit = freshUnits.find((u) => u.includes(idx))
      const freshUnitDone = !!freshUnit?.every((ui) => (fresh.entries[ui]?.sets ?? []).every((x) => x.done))
      const nextUnit = freshUnitDone ? nextUnfinishedUnit(fresh.entries, freshUnits, idx) : null
      const freshWorkoutDone = freshUnitDone && !nextUnit
      // The rest this set has earned: the exercise's own restSec when it set one, the global
      // timer when it did not, and the longest of the group's across a superset (issue #10).
      // Resolved once here so every branch below times the same break.
      // A pyramid set may carry its own rest, standing in for the exercise's (pyramidRestFor).
      const setRest = { idx, sec: pyramidRestFor(freshEntry.target, freshSets, i) }
      const restSec = restSecFor(fresh.entries, freshUnit || [idx], S.restSec, setRest)
      // A warm-up ramp set may rest shorter than a work set (the exercise's warmupRestSec, else the
      // profile's); the last ramp set, into the first work set, still gets the working rest.
      // A set given its own rest in its menu (#609) keeps it, whatever the exercise would rest.
      const ownRest = ownSetRest(freshSets[setSpanAt(freshSets, i)[0]])
      let restAfter = ownRest ?? warmupRestSecFor(freshEntry, i, restSec, useStore.getState().S.warmupRestSec)
      // The exercise is done and another follows: the rest into it may be a transition of its
      // own (D#487), the exercise's or the profile's. A set given its own rest still keeps that.
      if (ownRest == null && freshUnitDone && nextUnit) {
        const into = transitionRestFor(fresh.entries, freshUnit || [idx], useStore.getState().S.nextRestSec)
        if (into !== null) restAfter = into
      }
      // Fork: the card's Auto button pauses 15 s before the next hold (lib/auto-run.js).
      const autoRest = autoRunRestSec(useStore.getState().S, {
        unit: freshUnit || [idx],
        ownSetRest: ownRest,
        next: nextAutoHold(useStore.getState().S, timedAt),
      })
      if (autoRest != null) restAfter = autoRest

      // A re-check of finished work must not navigate or reopen a sheet, but it may still owe
      // you a rest — see restOnRecheck, and the other half of issue #3. A rest that already ran
      // out and only shows Ready is not running: it has nothing left to time. A paused one is
      // still the rest you are in, held on purpose, and a re-check leaves it as it is.
      if (!progress.isNew) {
        const rest = useUI.getState().timer
        if (
          restOnRecheck({ timerRunning: !!(rest && !rest.ready), unitDone: freshUnitDone, lastUnit: freshWorkoutDone })
        )
          startRest(restAfter, idx, {
            forSet: i,
            rest: restKindAfter({
              row: freshSets[i],
              unitDone: freshUnitDone,
              superset: (freshUnit?.length || 0) > 1,
            }),
          })
        return
      }

      // With finished exercises folding away in the list, the one you just finished does too: the
      // marker moves on to what is left, so the open unit is the next thing to do (Discord: "view
      // only what I have yet to do"). The scroll anchor holds what is on screen while it folds,
      // and revealCur brings the next exercise up if it was left low on the screen. Only on new
      // progress, never on a re-tick, and never in the other layouts, where the marker stays put.
      if (collapseOn && freshUnitDone && nextUnit && fresh.cur != null && freshUnit?.includes(fresh.cur)) {
        revealCur.current = true
        update((s) => {
          if (s.active) s.active.cur = nextUnit[0]
        })
      }

      // Between the two sides of one timed per-side set (a side plank's left, then its right):
      // a short "Switch sides" pause instead of the set's whole rest, which comes once both
      // sides are held (owner's call). A rest switched Off stays off.
      const rows = freshSets
      const sideOf = (r: SetRow | undefined) => (r && !isWarmupRow(r) ? r.side : null)
      const partner =
        sideOf(rows[i]) === 'L' && sideOf(rows[i + 1]) === 'R'
          ? rows[i + 1]
          : sideOf(rows[i]) === 'R' && sideOf(rows[i - 1]) === 'L'
            ? rows[i - 1]
            : null
      if (m === 'time' && partner && !partner.done) {
        const pause = sideRestFor(freshEntry.target, { timed: true, restAfter, switchSec: SWITCH_SIDES_SEC })
        if (pause != null && pause > 0) {
          startRest(pause, idx, { kind: 'switch', forSet: i })
          return
        }
        // "No timer" between sides: straight on to the other side, the set's rest still to come.
        if (freshEntry.target?.sideRestOff === true) {
          stopRest()
          return
        }
      }

      // Singleton units are ordinary exercises: they rest between sets and after the closing
      // one (also when the next exercise starts with warm-ups, #853), and never enter superset
      // navigation.
      // stopRest() first so a rest that belongs after this set replaces the one that was running.
      if (freshUnitDone) stopRest()
      if (!freshUnit || freshUnit.length <= 1) {
        if (restAfterSet({ unitDone: freshUnitDone, lastUnit: freshWorkoutDone }))
          startRest(restAfter, idx, {
            forSet: i,
            rest: restKindAfter({ row: freshSets[i], unitDone: freshUnitDone }),
          })
        onFocusProgress?.({ unitDone: freshUnitDone })
        return
      }

      const step = supersetFlowStep(fresh.entries, freshUnit, idx)
      if (!step) {
        onFocusProgress?.({ unitDone: freshUnitDone })
        return
      }
      if (step.unitDone) {
        if (nextUnit?.length) startRest(restAfter, idx, { forSet: i, rest: 'exercise' })
      } else {
        if (step.nextIdx != null)
          update((s) => {
            if (s.active && step.nextIdx != null) s.active.cur = step.nextIdx
          })
        if (step.roundDone) startRest(restAfter, idx, { forSet: i, rest: 'superset' })
      }
      onFocusProgress?.({ unitDone: freshUnitDone })
    }
  }
  // A tap that ticks a set whose weight or reps look mistyped (300 for 30, 8 for 80; see
  // lib/typo-check.js) asks first: what you tick becomes last time, the next target and maybe a
  // PR. Fix it leaves the set unticked to correct; Log as typed ticks it. Only a tick by hand in
  // a live session: never an untick, a hold's timer, or a saved workout being edited.
  const checkedToggle = (idx: number, i: number, side: Side | undefined, opts: { onFocusProgress?: FocusProgress }) => {
    // Held against the exercise's own numbers, in its own unit (#657).
    const live = useStore.getState().S
    const st: AppState = exView(live, live.active?.entries?.[idx]?.id ?? '') ?? live
    const e = st.active?.entries?.[idx]
    const row = side ? e?.sets?.[i]?.sides?.[side] : e?.sets?.[i]
    if (editing || !e?.id || !row || row.done || modeAt(idx) !== 'reps') return toggle(idx, i, side, opts)
    const last = lastEntryFor(st, e.id, e.rid)
    const odd = oddValues(row, bestsFor(st.workouts, e.id), {
      unit: st.unit,
      assisted: isAssisted(e.id),
      last: lastRowFor(last?.sets, e.sets, i, side),
    })
    if (!odd.length) return toggle(idx, i, side, opts)
    const kg = (v: number) => fmtNum(v) + ' ' + st.unit
    const say = ({ f, typed, ref, low }: (typeof odd)[number]) =>
      f === 'w'
        ? low
          ? `Weight: ${kg(typed)} is under a third of last time’s ${kg(ref)}.`
          : `Weight: ${kg(typed)} is more than twice your heaviest, ${kg(ref)}.`
        : low
          ? `Reps: ${typed} is under a third of last time’s ${ref}.`
          : `Reps: ${typed} is more than twice your most, ${ref}.`
    confirmSheet({
      title: 'Is that right?',
      message: odd.map(say).join(' '),
      confirmText: 'Fix it',
      cancelText: 'Log as typed',
      onCancel: () => toggle(idx, i, side, opts),
    })
  }
  return { toggle, checkedToggle }
}
