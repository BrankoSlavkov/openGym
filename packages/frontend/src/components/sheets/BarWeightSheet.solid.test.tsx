/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The plate-loading sheet around the editors (their behaviour: sheets.plates/stack/ex-unit tests):
// the exercise's name, the stack editor only where a stack can be, and Done.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { EXIDX } from '../../lib/exercises.ts'
import { exerciseNameFor } from '../../lib/exercise-name.ts'
import { canHaveStack } from '../../lib/dumbbells.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { barWeightSheet } from './BarWeightSheet.solid.tsx'
import { buttonIn, mountTopSheet, unmountAll } from './top-sheet.test-util.ts'

const SQUAT = '0043'
const STACK = Object.values(EXIDX).find((e) => canHaveStack(e))!.id
const mounted: TestRoot[] = []

beforeEach(() => {
  useUI.setState({ sheets: [] })
  useStore.setState({ S: JSON.parse(JSON.stringify(DEF)), user: null })
  document.body.innerHTML = ''
})
afterEach(() => unmountAll(mounted))

describe('plate loading sheet', () => {
  it('names the exercise, draws the editor, and closes on Done', () => {
    barWeightSheet(SQUAT, { id: SQUAT })
    const host = mountTopSheet(mounted)
    expect(host.querySelector('h3')!.textContent).toBe('Plate loading')
    expect(host.querySelector('.muted.small')!.textContent).toBe(exerciseNameFor(EXIDX[SQUAT]))
    expect(host.textContent).toContain('Applies to this exercise everywhere, not just this plan.')
    expect(host.textContent).not.toContain('Weight stack')
    interact(() => buttonIn(host, 'Done')!.click())
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('adds the weight stack where the exercise can have one', () => {
    barWeightSheet(STACK)
    const host = mountTopSheet(mounted)
    expect(host.querySelector('h4.sec')!.textContent).toBe('Weight stack')
  })
})
