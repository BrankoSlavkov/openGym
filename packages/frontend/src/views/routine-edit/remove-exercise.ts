import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameText } from '../../lib/format.ts'
import { cleanupSg } from '../../lib/history.ts'
import { markEntryUndone } from '../../lib/sync-merge.ts'
import type { RoutineSlot } from '../../lib/domain-types.ts'

/** What removeRoutineExercise keeps for its Undo. */
interface RemovedSlot {
  routineId: string
  i: number
  before: RoutineSlot[]
  after: string
  base: number
  del: number
}

/**
 * Takes exercise `i` out of routine `routineId` with an Undo (v1.3.11: the row's swipe and the
 * exercise sheet's Remove). While the routine's exercises are still what the removal left, Undo
 * puts the list back as it was, superset links included (a partner left alone loses its link,
 * cleanupSg). Once something else changed them, the exercise goes back in at its old place.
 */
export function removeRoutineExercise(routineId: string, i: number) {
  const st = useStore.getState()
  const routine = st.S.routines.find((x) => x.id === routineId)
  const slot = routine?.ex?.[i]
  if (!routine || !slot) return false
  const before = structuredClone(routine.ex)
  const base = Number(routine._f?.ex) || 0
  st.update((s) => {
    const ex = s.routines.find((x) => x.id === routineId)?.ex
    if (!ex) return
    ex.splice(i, 1)
    cleanupSg(ex)
  })
  const now = useStore.getState().S.routines.find((x) => x.id === routineId)
  const after = JSON.stringify(now?.ex)
  const del = Number(now?._f?.ex) || 0
  useUI.getState().toast(`“${exerciseNameText(exOr(slot.id))}” left the routine.`, {
    action: 'Undo',
    onAction: () => undoRemoveRoutineExercise({ routineId, i, before, after, base, del }),
  })
  return true
}
function undoRemoveRoutineExercise({ routineId, i, before, after, base, del }: RemovedSlot) {
  if (!useStore.getState().S.routines.some((x) => x.id === routineId)) {
    useUI.getState().toast('Too late, that one’s gone')
    return false
  }
  useStore.getState().update((s) => {
    const routine = s.routines.find((x) => x.id === routineId)
    if (!routine) return
    // Put back exactly, so a change another device made to these exercises before it saw the
    // removal still wins (lib/sync-merge.js, "Undo").
    if (JSON.stringify(routine.ex) === after) {
      routine.ex = structuredClone(before)
      if (del) markEntryUndone(routine, 'ex', base, del)
      return
    }
    const slot = before[i]
    if (slot) routine.ex.splice(Math.min(i, routine.ex.length), 0, structuredClone(slot))
    cleanupSg(routine.ex)
  })
  return true
}
