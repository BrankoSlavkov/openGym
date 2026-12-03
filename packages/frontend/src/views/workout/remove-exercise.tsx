import type { RefObject } from 'react'
import type { ActiveSession } from '../../lib/domain-types.ts'
import { useUI } from '../../store/useUI.ts'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import { confirmSheet } from '../../sheets.tsx'
import Icon from '../../components/Icon.tsx'
import { removeExerciseWith } from './remove-exercise-core.ts'

// Which exercise of a superset to remove, in React (the Solid sheet is RemoveExerciseSheet.solid.tsx).
function pickSheet(A: ActiveSession, unit: number[], onPick: (idx: number) => void) {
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
              onPick(idx)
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
}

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
  return removeExerciseWith({ A, unit, cur, focusPointerEpoch }, { confirmSheet, pickSheet })
}
