import type { ActiveSession } from '../../lib/domain-types.ts'
import { type SlotCfg, freestyleConfig, pickedExerciseConfig, supersetUnits } from '../../lib/history.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { exerciseNameText } from '../../lib/format.ts'
import { insertionIndexAfterCurrentUnit } from '../../lib/supersetFlow.ts'
import { exercisePicker, exConfigSheet, workoutCompleteSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import type { Box } from './box.ts'
import { buildSessionEntry, builtOutOfProgression } from '../../lib/session-start.ts'
import { joinSessionNoProg } from '../../lib/session-noprog.ts'
import { markAllSetsDone, sessionHistory } from '../../lib/backfill.ts'
import type { Update, ProfileState } from './store-types.ts'

export function addExerciseActions({
  A,
  S,
  update,
  focusMode,
  focusPointerEpoch,
  progressHighWater,
}: {
  A: ActiveSession
  S: ProfileState
  update: Update
  focusMode: boolean
  focusPointerEpoch: Box<number>
  progressHighWater: Box<number[]>
}) {
  // Logging a past workout (#284): the sets were done days ago, so one tap ticks them all and
  // offers the finish, the same sheet the last set of a live session opens. What went
  // differently is still edited on the rows before finishing.
  const markAllDone = () => {
    update((s) => {
      if (s.active) s.active.entries = markAllSetsDone(s.active.entries)
    }, true)
    const fresh = useStore.getState().S.active
    // Ticked here rather than row by row: without this, unticking and reticking one of them
    // would count as new progress and replay the flow a first tick runs.
    if (fresh) progressHighWater.current = fresh.entries.map((e) => (e.sets ?? []).filter((s) => s.done).length)
    workoutCompleteSheet()
  }
  // Adds an exercise after the current unit: the button under the session and the ⋯ menu's Add.
  const addExercise = () =>
    exercisePicker((ex, quick) => {
      // A freehand add inherits the current unit's routine (its `rid`) so it lands in that
      // routine's block in a combined session and gets a real prescription; a routine-less
      // freestyle session has no `rid` to inherit. It inherits the block's `noProg` too: an
      // exercise added to a rehab or deload routine's block is kept out of progression like the
      // rest of it, the way a swap or an edit there is — it takes the routine's own numbers and
      // never becomes the baseline the regular sessions progress from. An exercise kept out by
      // hand (its ⋯ menu) is that exercise's own choice for today and is not passed on; a session
      // kept out as a whole (the header ⋮) takes the new one with it (joinSessionNoProg).
      const curEntry = A.entries[A.cur ?? -1]
      const curRid = curEntry?.rid
      const routine = curRid ? S.routines.find((r) => r.id === curRid) : null
      const freestyle = !routine
      const noProg = !freestyle && builtOutOfProgression(curEntry, routine)
      // Freestyle has no routine prescription to apply: show the last target in the config
      // sheet and carry its completed rows forward. A planned session uses its configured
      // target when progression is off, while progression-enabled sessions keep their path.
      const seed = freestyle
        ? freestyleConfig(sessionHistory(S), { id: ex.id, ...pickedExerciseConfig(ex.id, undefined, S) })
        : null
      const commit = (cfg: SlotCfg) => {
        if (focusMode) focusPointerEpoch.current++
        update((s) => {
          if (!s.active) return
          // A planned session builds the exercise the way its routine would (prescription, reps
          // source, target); freestyle reproduces what you did last time (buildSessionEntry).
          const built = buildSessionEntry(s, ex.id, cfg, routine, curEntry)
          const insertAt = insertionIndexAfterCurrentUnit(
            supersetUnits(s.active.entries),
            s.active.cur,
            s.active.entries.length,
          )
          // `addedInSession`: the finish summary offers to keep it in the routine (#592).
          s.active.entries.splice(
            insertAt,
            0,
            joinSessionNoProg(s.active, {
              id: ex.id,
              ...built,
              ...(curRid ? { rid: curRid, addedInSession: true } : {}),
              ...(noProg ? { noProg: true } : {}),
            }),
          )
          s.active.cur = insertAt
          useUI.getState().shiftRestOwner(insertAt, 1)
        })
      }
      // The "+" on a picker row reads as "add this now" — routed through the same detail
      // sheet before, so it added nothing until you'd scrolled past it and found the real
      // button. Quick-add commits with the same default (or, freestyle, last-session) config
      // the sheet would have opened with; tapping the row still opens that sheet for anyone
      // who wants to set sets/reps first.
      if (quick) {
        commit(seed || pickedExerciseConfig(ex.id, undefined, S))
        useUI.getState().toast(`“${exerciseNameText(ex)}” added to ${routine ? routine.name : 'Freestyle'}`)
      }
      // The confirm names what it changes: this workout, never the routine behind it.
      else
        exConfigSheet(ex, null, commit, null, routine, seed, null, 'Add to this workout', {
          freestyle: freestyle ? 'add' : false,
        })
    })
  return { markAllDone, addExercise }
}
