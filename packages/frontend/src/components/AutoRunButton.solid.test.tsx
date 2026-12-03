/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The "Auto" button on a timed exercise's card, in Solid (migration-plan.md, E1): only in a running
// workout, on turns this workout's holds on (and says how it starts), off stops them.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { requiredTestValue } from '../test-required.ts'
import { interact, type TestRoot } from '../test-mount.ts'
import { unmountAll } from './sheets/top-sheet.test-util.ts'
import { drawInto } from './workout-pieces/draw.test-util.ts'
import AutoRunRow from './AutoRunButton.solid.tsx'

const mounted: TestRoot[] = []
let stopAuto: ReturnType<typeof vi.fn<() => void>>
const realStop = useUI.getState().stopAuto
beforeEach(() => {
  stopAuto = vi.fn<() => void>()
  useUI.setState({ toastMsg: '', stopAuto })
  useStore.setState({
    S: { ...structuredClone(DEF), active: { id: 'a', name: 'Core', start: 1, cur: 0, entries: [] } },
  })
})
afterEach(() => {
  unmountAll(mounted)
  useUI.setState({ stopAuto: realStop })
})
const draw = (show = true) =>
  drawInto(mounted, () => (
    <AutoRunRow show={show} target={null}>
      <span class="planline">3 × 30 s</span>
    </AutoRunRow>
  ))

describe('the Auto button', () => {
  it('turns the holds of this workout on, then stops them', () => {
    const host = draw()
    const btn = requiredTestValue(host.querySelector<HTMLButtonElement>('button'))
    expect(host.querySelector('.planline')?.textContent).toBe('3 × 30 s')
    expect(btn.textContent).toBe('Auto')
    expect(btn.getAttribute('aria-pressed')).toBe('false')
    expect(btn.title).toBe('Start every hold by itself, 15 s apart')
    interact(() => btn.click())
    expect(useStore.getState().S.active?.autoRun).toBe(true)
    expect(useUI.getState().toastMsg).toBe('Auto on: start the first hold, the rest run by themselves')
    expect(btn.getAttribute('aria-pressed')).toBe('true')
    expect(btn.title).toBe('Holds start by themselves. Tap to stop.')
    interact(() => btn.click())
    expect(stopAuto).toHaveBeenCalledOnce()
  })

  it('without a workout, or not asked for, only the plan line is there', () => {
    expect(draw(false).querySelector('button')).toBeNull()
    expect(draw(false).querySelector('.planline')).not.toBeNull()
    useStore.setState((s) => ({ S: { ...s.S, active: null } }))
    const host = draw()
    expect(host.querySelector('button')).toBeNull()
    expect(host.querySelector('.planline')).not.toBeNull()
  })
})
