// Adding an exercise to the routine and replacing one, through the exercise picker.
import { useStore } from '../../store/useStore.ts'
import { exerciseNameText } from '../../lib/format.ts'
import { pickedExerciseConfig } from '../../lib/history.ts'
import { exercisePicker } from '../../components/sheets/solid-sheets-lazy.ts'
import { exConfigSheet } from '../../components/sheets/shared/react-sheet-parts.ts' // B7
import { replaceSlotExercise } from '../../lib/routines.ts'
import type { Exercise, Routine, RoutineSlot } from '../../lib/domain-types.ts'

/** Changes the routine's exercises in the store (RoutineEdit's edit). */
export type EditSlots = (fn: (ex: RoutineSlot[]) => void) => void
type Toast = (msg: string) => void

// Replace (#110): the picker chooses what goes into slot `i`, and the slot keeps its sets, reps,
// weight and the rest (lib/routines.js replaceSlotExercise). "+" on a picker row replaces at
// once; tapping the row opens the new exercise's settings at those numbers first, the way the
// add flow does. One pick and the picker closes — it is a chooser here, not a stack you keep
// adding from. A slot that is no longer the exercise the sheet was opened on is left alone.
export function replaceRoutineSlot(r: Routine, id: string, i: number, edit: EditSlots, toast: Toast) {
  const openedOn = r.ex[i]?.id
  const commit = (ex: Exercise, fn: (current: RoutineSlot) => RoutineSlot) => {
    picker.close()
    let done = false
    edit((x) => {
      const cur = x[i]
      if (cur && cur.id === openedOn) {
        x[i] = fn(cur)
        done = true
      }
    })
    if (done) toast(`Replaced with “${exerciseNameText(ex)}”`)
  }
  const picker = exercisePicker(
    (ex: Exercise, quick?: boolean) => {
      // The slot and the history as they are now, not as this render saw them: a sync can land
      // while the picker is open, and the new exercise's weight comes from its own sessions.
      const live = useStore.getState().S
      const slot = live.routines.find((x) => x.id === id)?.ex[i]
      if (!slot || slot.id !== openedOn) {
        picker.close()
        return
      }
      // "+" on the exercise that is already in the slot: nothing to replace, and no toast that
      // says something was.
      if (quick && ex.id === openedOn) {
        picker.close()
        return
      }
      if (quick) {
        commit(ex, (current) => replaceSlotExercise(current, ex.id, live, id))
        return
      }
      const next = replaceSlotExercise(slot, ex.id, live, id)
      exConfigSheet(
        ex,
        next,
        (cfg: Partial<RoutineSlot>) => commit(ex, (current) => ({ id: ex.id, sg: current.sg, ...cfg })),
        null,
        r,
        null,
        null,
        'Replace',
        { backups: true },
      )
    },
    { title: 'Replace exercise', like: openedOn, backups: r.ex[i]?.subs },
  )
}

export function addRoutineExercise(r: Routine, edit: EditSlots, toast: Toast) {
  return exercisePicker((ex: Exercise, quick?: boolean) => {
    if (quick) {
      edit((x) => {
        x.push({ id: ex.id, ...pickedExerciseConfig(ex.id, undefined, useStore.getState().S) })
      })
      toast(`“${exerciseNameText(ex)}” added to ${r.name}`)
    } else {
      exConfigSheet(
        ex,
        null,
        (cfg: Partial<RoutineSlot>) =>
          edit((x) => {
            x.push({ id: ex.id, ...cfg })
          }),
        null,
        r,
        null,
        null,
        undefined,
        { backups: true },
      )
    }
  })
}
