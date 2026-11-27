// Finishing a workout: the questions before, the session reduced back into state
// (lib/finish-workout.ts, unchanged), then the summary. A plain module (migration-plan.md, B5; was
// FinishWorkout.tsx) so the save happens at once; the confirm, the menu and the summary are Solid
// sheets from the lazy chunk.
import { useCircuit } from '../../../store/useCircuit.ts'
import { useUI } from '../../../store/useUI.ts'
import { EXIDX, beatsWeight, isCustomEx } from '../../../lib/exercises.ts'
import { bestWeightForEntry, workoutVolume, setsDoneActive, setUnitsTotal } from '../../../lib/history.ts'
import { beep } from '../../../lib/sound.ts'
import { applyProgramAdvances, withoutAdvances } from '../../../lib/circuit.ts'
import { markUsed } from '../../../lib/session-targets.ts'
import { isGymSplit, brandAt } from '../../../lib/gym-split.ts'
import { exerciseMuscleSnapshot } from '../../../lib/muscles.ts'
import { sessionPrs, buildCompletedWorkout, sessionEnd } from '../../../lib/finish-workout.ts'
import { refillAfter } from '../../../lib/rotation.ts'
import { routineAdditions } from '../../../lib/session-routines.ts'
import { backfillEnd, completeBackfill } from '../../../lib/backfill.ts'
import { rebuildPrHistory } from '../../../lib/workout-date.ts'
import { stampWorkout } from '../../../lib/sync-merge.ts'
import type { Workout } from '../../../lib/domain-types.ts'
import { S, snd, update } from '../shared/store.ts'
import { type SolidSheets as Sheets, withSolidSheets } from '../solid-sheets-lazy.ts'
import { saveWorkoutEdits } from '../edit-exit/workout-edit-exit.ts'

const confirmSheet = (o: Parameters<Sheets['confirmSheet']>[0]) => withSolidSheets((m) => m.confirmSheet(o))
const menuSheet = (o: Parameters<Sheets['menuSheet']>[0]) => withSolidSheets((m) => m.menuSheet(o))

export function finishWorkout() {
  if (S().active?.editingWorkoutId) {
    saveWorkoutEdits()
    return
  }
  const A = S().active
  if (!A) return
  const done = setsDoneActive(A)
  const total = setUnitsTotal(A.entries)
  if (!done) {
    confirmSheet({
      title: 'Nothing logged yet',
      message: 'You haven’t checked off any sets. Finish the workout anyway?',
      confirmText: 'Finish anyway',
      onConfirm: doFinishWorkout,
    })
    return
  }
  if (done < total) {
    confirmSheet({
      title: 'Finish early?',
      message:
        total - done === 1
          ? `${total - done} set still unchecked. Finish the workout now?`
          : `${total - done} sets still unchecked. Finish the workout now?`,
      confirmText: 'Finish workout',
      onConfirm: doFinishWorkout,
    })
    return
  }
  doFinishWorkout()
}
// The workout screen's Finish pill (v1.3.11): one sheet with both ways out, Finish and save or
// Discard. It says what finishWorkout's confirm would have said about sets still unchecked, so
// the save needs no second question. `onDiscard` is the screen's own discard, with its confirm.
// The editor of a saved workout still saves at once.
export function finishWorkoutSheet({ onDiscard }: { onDiscard?: () => void } = {}) {
  if (S().active?.editingWorkoutId) {
    saveWorkoutEdits()
    return
  }
  const A = S().active
  if (!A) return
  const done = setsDoneActive(A)
  const total = setUnitsTotal(A.entries)
  menuSheet({
    title: !done ? 'Nothing logged yet' : done < total ? 'Finish early?' : 'Finish workout?',
    subtitle: !done
      ? 'You haven’t checked off any sets. Finish the workout anyway?'
      : done < total
        ? total - done === 1
          ? `${total - done} set still unchecked. Finish the workout now?`
          : `${total - done} sets still unchecked. Finish the workout now?`
        : null,
    sections: [
      { items: [{ icon: 'flag', accent: true, label: 'Finish and save', onClick: doFinishWorkout }] },
      { items: [onDiscard && { icon: 'trash', danger: true, label: 'Discard workout', onClick: onDiscard }] },
    ],
  })
}
// Finish and save without a question.
export const finishWorkoutNow = () => doFinishWorkout()
function doFinishWorkout() {
  // A circuit's clock still running (store/useCircuit.ts) stops first, so its result is saved too.
  useCircuit.getState().wrapUp()
  const st = S()
  const A = st.active
  if (!A) return
  const past = !!A.backfill
  // A workout logged into the past is held against the history before it, the way an edit of a
  // saved one is (rebuildPrHistory, below): it gains a badge it leads with, and a later session
  // it outdoes loses its own. It used to report none at all while the editor's Save awarded them
  // (QA 1.3.9). The confirmed weights are left alone either way.
  // The decision itself is lib/finish-workout.ts sessionPrs, shared with the live trophy.
  const { prs, e1prs } = past ? { prs: [], e1prs: [] } : sessionPrs(st, A.entries)
  const w = buildCompletedWorkout(A, {
    end: past ? backfillEnd({ backfill: A.backfill, start: Number(A.start) }) : sessionEnd(A),
    prs,
    snapshotFor: (e) => {
      const ex = e.id ? EXIDX[e.id] : undefined
      return isCustomEx(ex) ? exerciseMuscleSnapshot(ex) : null
    },
    brandFor: (id) => (isGymSplit(st, id) ? brandAt(st, id, A.gym?.id) : ''),
  })
  w.vol = workoutVolume(w)
  // A run/walk session's step up its ladder was only noted when the run ended (store/useCircuit.ts);
  // it is taken below, with the save, and the saved workout does not carry it.
  if (Array.isArray(w.circuits)) w.circuits = withoutAdvances(w.circuits)
  // Read before the session is gone: the summary offers these to their routines (#592).
  const additions = past ? [] : routineAdditions(A, st.routines)
  let shown: Workout = w
  const replaceId = A.backfill?.replaceId
  update((s) => {
    if (past) {
      // Its start and end are in the past; the stamp says when it was logged, which is what a
      // merge after a reset elsewhere asks of it (lib/sync-merge.ts sinceReset).
      stampWorkout(w)
      const replaced = replaceId ? s.workouts.find((x) => x.id === replaceId) : null
      const touched = [
        ...new Set([...(replaced?.entries || []), ...w.entries].map((e) => e?.id).filter((id) => id != null)),
      ]
      s.workouts = rebuildPrHistory(completeBackfill(s.workouts, A, w), touched, w)
      shown = s.workouts.find((x) => x === w || (w.id != null && x.id === w.id)) || w
      prs.push(...(shown.prs || []))
    } else {
      w.entries.forEach((e) => {
        const id = e.id
        if (id == null) return
        const mx = bestWeightForEntry(e)
        if (mx > 0 && beatsWeight(id, mx, s.exWeights[id]?.w || 0)) s.exWeights[id] = { w: mx, d: w.d }
      })
      s.workouts.push(w)
    }
    // The run/walk ladder moves up now that the session is saved (lib/circuit.ts).
    applyProgramAdvances(s.routines, A.circuits)
    // A session target (#972) is for one workout: this one, now saved, has used it.
    if (!past) s.sessionTargets = markUsed(s.sessionTargets, A.entries, w.id)
    s.active = null
    // A rotation pass this app manages starts its next pass the moment the last session lands
    // (lib/rotation.ts). A planner's queue is left alone: it completes and waits for its writer.
    refillAfter(s, w)
  })
  useUI.getState().stopRest()
  // A hold still counting (a plank left unchecked, then Finish early) goes with the workout, as
  // on Discard: its bar is app-wide and would chime over the summary, and its callback writes
  // into s.active, which is gone. What it held is not logged, like any set left unchecked.
  useUI.getState().stopWork()
  beep(snd(), 880, 0.15)
  beep(snd(), 1100, 0.15, 0.18)
  beep(snd(), 1320, 0.3, 0.36)
  withSolidSheets((m) => m.finishSummarySheet({ w: shown, prs, e1prs, additions }))
}
