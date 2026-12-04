// @vitest-environment happy-dom
// createWorkoutKeys: the keys work while the screen is mounted, read the layout at each press,
// and stop when it goes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createSignal, flush } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import { box } from './box.ts'
import { createWorkoutKeys } from './createWorkoutKeys.solid.ts'
import { mountPrimitive } from './primitive.test-util.ts'
import { entry, startSession } from './workout-hooks.test-util.ts'

const press = (key: string) =>
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))

beforeEach(() => {
  vi.useFakeTimers()
  useUI.setState({ sheets: [], work: null })
})
afterEach(() => vi.useRealTimers())

describe('createWorkoutKeys', () => {
  it('ticks and navigates while mounted, scrolling only in the list', () => {
    startSession([entry('a', [false]), entry('b', [false])])
    const [listMode, setListMode] = createSignal(false)
    const ctx = {
      listMode,
      listRef: box<HTMLElement | null>(document.createElement('div')),
      scrollToUnit: vi.fn(),
      focusUnit: vi.fn(),
      modeAt: () => 'reps' as const,
      startTimed: vi.fn(),
      checkedToggle: vi.fn(),
      navigateUnit: vi.fn(),
    }
    const unmount = mountPrimitive(() => createWorkoutKeys(ctx))
    press(' ')
    expect(ctx.checkedToggle).toHaveBeenCalledWith(0, 0, undefined, {})
    press('ArrowRight')
    vi.advanceTimersByTime(20)
    expect(ctx.navigateUnit).toHaveBeenCalledWith(1)
    expect(ctx.scrollToUnit).not.toHaveBeenCalled()
    setListMode(true)
    flush()
    press('ArrowRight')
    vi.advanceTimersByTime(20)
    expect(ctx.scrollToUnit).toHaveBeenCalledTimes(1)
    unmount()
    press(' ')
    expect(ctx.checkedToggle).toHaveBeenCalledTimes(1)
  })
})
