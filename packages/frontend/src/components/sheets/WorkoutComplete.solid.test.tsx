/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The last set checked: finish the workout, or close and keep going with a hint.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useUI } from '../../store/useUI.ts'
import { interact, type TestRoot } from '../../test-mount.ts'
import { buttonIn, mountTopSheet, unmountAll } from './top-sheet.test-util.ts'

const finish = vi.hoisted(() => vi.fn())
vi.mock('./shared/react-sheet-parts.ts', async (load) => ({
  ...(await load<typeof import('./shared/react-sheet-parts.ts')>()),
  finishWorkout: finish,
}))
const { workoutCompleteSheet } = await import('./WorkoutComplete.solid.tsx')

const mounted: TestRoot[] = []
beforeEach(() => {
  finish.mockReset()
  useUI.setState({ sheets: [], toastMsg: '' })
  document.body.innerHTML = ''
})
afterEach(() => unmountAll(mounted))

describe('workout complete', () => {
  it('is a centred sheet that finishes the workout', () => {
    workoutCompleteSheet()
    expect(useUI.getState().sheets.at(-1)!.kind).toBe('center')
    const host = mountTopSheet(mounted)
    expect(host.querySelector('h3')!.textContent).toBe("That's the whole workout!")
    interact(() => buttonIn(host, 'Finish workout')!.click())
    expect(finish).toHaveBeenCalledOnce()
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('Continue closes it and says where to add another exercise', () => {
    workoutCompleteSheet()
    const host = mountTopSheet(mounted)
    interact(() => buttonIn(host, 'Continue workout')!.click())
    expect(finish).not.toHaveBeenCalled()
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(useUI.getState().toastMsg).toBe('Keep going: tap “+ Add exercise” below')
  })
})
