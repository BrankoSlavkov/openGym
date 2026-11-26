// Deleting and merging an exercise (Solid side, migration-plan.md B6; was CustomExActions.tsx): the
// confirm and the picker are the Solid ones.
import { exerciseNameText } from '../../lib/format.ts'
import { cleanupSg } from '../../lib/history.ts'
import { exerciseMuscleSnapshot } from '../../lib/muscles.ts'
import { mergeExercise, undoMerge, mergePreview, mergeBlocked } from '../../lib/exercise-merge.ts'
import type { CustomExercise } from '../../lib/domain-types.ts'
import { confirmSheet } from './ConfirmSheet.solid.tsx'
import { exercisePicker } from './ExercisePicker.solid.tsx'
import { type Ex, S, toast, ui, update, updateGet } from './shared/store.ts'

export function deleteCustomEx(ex: CustomExercise, afterDelete?: () => void) {
  if (S().active?.entries?.some((e) => e.id === ex.id)) {
    toast('Finish your current workout first')
    return
  }
  confirmSheet({
    title: `Delete “${ex.n}”?`,
    message: 'It will be removed from your routines. Already-logged workouts keep their sets.',
    confirmText: 'Delete',
    danger: true,
    onConfirm: () => {
      update((s) => {
        // Keep display and muscle metadata in history before the custom catalogue row disappears.
        const snapshot = exerciseMuscleSnapshot(ex)
        s.workouts.forEach((w) =>
          (w.entries || []).forEach((e) => {
            if (e.id !== ex.id) return
            e.n = ex.n
            if (!e.muscleSnapshot || !Object.keys(e.muscleSnapshot).length) e.muscleSnapshot = snapshot
          }),
        )
        s.customEx = (s.customEx || []).filter((x) => x.id !== ex.id)
        s.routines.forEach((r) => {
          r.ex = r.ex.filter((e) => e.id !== ex.id)
          cleanupSg(r.ex)
        })
        delete s.exWeights[ex.id]
        s.favEx = (s.favEx || []).filter((id) => id !== ex.id)
      })
      toast('Exercise deleted')
      afterDelete && afterDelete()
    },
  })
}

// Merge into… (#656): pick the exercise this one's history goes to, see what moves, confirm; the
// toast's Undo puts it all back (lib/exercise-merge.ts).
export function mergeExerciseFlow(ex: Ex, afterMerge?: () => void) {
  if (S().active?.entries?.some((e) => e.id === ex.id)) {
    toast('Finish your current workout first')
    return
  }
  const name = exerciseNameText(ex)
  const picker = exercisePicker(
    (target) => {
      picker.close()
      const live = S()
      const why = mergeBlocked(live, ex.id, target.id)
      if (why) {
        toast(why)
        return
      }
      const p = mergePreview(live, ex.id, target.id)
      const into = exerciseNameText(target)
      const moves = [
        p.workouts && (p.workouts === 1 ? `${p.workouts} workout` : `${p.workouts} workouts`),
        p.routines && (p.routines === 1 ? `${p.routines} routine` : `${p.routines} routines`),
        p.programmes && (p.programmes === 1 ? `${p.programmes} programme` : `${p.programmes} programmes`),
      ].filter(Boolean)
      confirmSheet({
        title: `Merge into “${into}”?`,
        message: [
          moves.length
            ? `${moves.join(', ')} move to “${into}”, with every set, note and record.`
            : 'Nothing is logged or planned with it yet.',
          p.custom
            ? `Then “${name}” is deleted.`
            : `Then “${name}” is hidden from your lists, and searching for it finds “${into}”.`,
        ].join(' '),
        confirmText: 'Merge',
        onConfirm: () => {
          let undo: ReturnType<typeof mergeExercise>['undo'] | undefined
          try {
            undo = updateGet((s) => mergeExercise(s, ex.id, target.id, { names: [name] }).undo)
          } catch (e) {
            toast(e instanceof Error ? e.message : String(e))
            return
          }
          afterMerge && afterMerge()
          ui().toast(`Merged into “${into}”`, {
            action: 'Undo',
            onAction: () => {
              if (undo) update((s) => undoMerge(s, undo))
            },
          })
        },
      })
    },
    { title: 'Merge into…', actionIcon: 'merge' },
  )
}
