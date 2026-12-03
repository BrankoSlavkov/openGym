/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Removing an exercise from the running session in Solid (migration-plan.md, E3a): the confirm always
// asks first, saying what is lost; in a superset the pick sheet (RemoveExerciseSheet.solid.tsx) first
// asks which exercise. The flow is remove-exercise-core.ts, shared with the React workout.
import { afterEach, beforeAll, describe, expect, it } from 'vite-plus/test'
import type { ActiveEntry } from '../../lib/domain-types.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { requiredTestValue } from '../../test-required.ts'
import { loadSolidSheets } from '../../components/sheets/solid-sheets-lazy.ts'
import { buttonIn, mountTopSheet, unmountAll } from '../../components/sheets/top-sheet.test-util.ts'
import { removeExerciseActions } from './remove-exercise.solid.ts'
import { seedSession } from './block.test-util.ts'

const SQUAT = '0043' // barbell full squat
const BENCH = '0025' // barbell bench press

const mounted: TestRoot[] = []
beforeAll(() => loadSolidSheets())
afterEach(() => unmountAll(mounted))

const entries: ActiveEntry[] = [
  { id: SQUAT, sg: 'a', target: { sets: 1, reps: 5 }, sets: [{ w: 60, r: 5 }] },
  { id: BENCH, sg: 'a', target: { sets: 1, reps: 5 }, sets: [{ w: 40, r: 5, done: true }] },
]
const actions = (unit: number[], cur = 0) => {
  const epoch = { current: 0 }
  const A = requiredTestValue(useStore.getState().S.active)
  return { epoch, ...removeExerciseActions({ A, unit, cur, focusPointerEpoch: epoch }) }
}
const ids = () => useStore.getState().S.active?.entries.map((e) => e.id)

describe('removing an exercise', () => {
  it('on its own: the confirm names it, and Remove takes it out', () => {
    seedSession(entries)
    const { removeExerciseSheet, epoch } = actions([0], 0)
    interact(() => removeExerciseSheet())
    const sheet = mountTopSheet(mounted)
    expect(sheet.querySelector('h3')?.textContent).toBe('Remove Barbell Full Squat?')
    expect(sheet.textContent).toContain('This removes the exercise from your current session.')
    interact(() => requiredTestValue(buttonIn(sheet, 'Remove')).click())
    expect(ids()).toEqual([BENCH])
    expect(epoch.current).toBe(1)
  })

  it('in a superset: which one first, then the confirm says the logged sets go', () => {
    seedSession(entries)
    const { removeExerciseSheet } = actions([0, 1], 0)
    interact(() => removeExerciseSheet())
    const pick = mountTopSheet(mounted)
    expect(pick.querySelector('h3')?.textContent).toBe('Remove exercise')
    const rows = [...pick.querySelectorAll<HTMLElement>('.item')]
    expect(rows.map((r) => r.querySelector('.tt')?.textContent)).toEqual(['barbell full squat', 'barbell bench press'])
    interact(() => rows[1]?.click())
    expect(useUI.getState().sheets).toHaveLength(1)
    const confirm = mountTopSheet(mounted)
    expect(confirm.querySelector('h3')?.textContent).toBe('Remove Barbell Bench Press?')
    expect(confirm.textContent).toContain('The sets you logged for this exercise in this session will be lost.')
    interact(() => requiredTestValue(buttonIn(confirm, 'Cancel')).click())
    expect(ids()).toEqual([SQUAT, BENCH])
  })
})
