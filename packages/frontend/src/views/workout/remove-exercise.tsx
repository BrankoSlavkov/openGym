import type { RefObject } from 'react'
import type { ActiveSession } from '../../lib/domain-types.ts'
import { useUI } from '../../store/useUI.ts'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameText } from '../../lib/format.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { confirmSheet } from '../../sheets.tsx'
import Icon from '../../components/Icon.tsx'
import { removeActiveExercise } from './set-ops.ts'

export function removeExerciseActions({
  A,
  unit,
  cur,
  focusPointerEpoch,
}: {
  A: ActiveSession
  unit: number[]
  cur: number
  focusPointerEpoch: RefObject<number>
}) {
  // Remove a whole exercise from the session. The confirmation always asks first; in a
  // superset it asks WHICH exercise of the group to remove.
  const removeExercise = (idx: number) => {
    focusPointerEpoch.current++
    removeActiveExercise(idx)
  }
  const confirmRemoveExercise = (idx: number) => {
    const e = A.entries[idx]
    if (!e) return
    const hasDone = (e.sets || []).some((s) => s.done)
    confirmSheet({
      title: `Remove ${exerciseNameText(exOr(e.id ?? ''))}?`,
      message: hasDone
        ? 'The sets you logged for this exercise in this session will be lost.'
        : 'This removes the exercise from your current session.',
      confirmText: 'Remove',
      danger: true,
      onConfirm: () => removeExercise(idx),
    })
  }
  const removeExerciseSheet = () => {
    if (unit.length > 1) {
      useUI.getState().openSheet((close) => (
        <div>
          <h3>Remove exercise</h3>
          <div className="muted small" style={{ marginBottom: 12 }}>
            Which exercise in this superset do you want to remove?
          </div>
          <div className="list">
            {unit.map((idx) => (
              <div
                key={idx}
                className="item"
                onClick={() => {
                  close()
                  confirmRemoveExercise(idx)
                }}
              >
                <div className="grow">
                  <div className={`tt ${exerciseNameClass(exOr(A.entries[idx]?.id ?? ''))}`}>
                    {exerciseNameFor(exOr(A.entries[idx]?.id ?? ''))}
                  </div>
                </div>
                <Icon name="chevronRight" />
              </div>
            ))}
          </div>
        </div>
      ))
    } else confirmRemoveExercise(cur)
  }
  return { confirmRemoveExercise, removeExerciseSheet }
}
