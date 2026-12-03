// @vitest-environment happy-dom
// attachWorkoutKeys: Space ticks the next set (or starts a timed one, or is a running hold's Done
// after its grace), arrows switch exercise, a sheet on top owns the keyboard, and a Space that
// ticked is kept from pressing a focused button on keyup.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useUI } from '../../store/useUI.ts'
import { box } from './box.ts'
import { HOLD_KEY_GRACE_MS, attachWorkoutKeys, type WorkoutKeysCtx } from './workout-keys.ts'
import { entry, startSession, timedEntry } from './workout-hooks.test-util.ts'

const press = (key: string, type = 'keydown') => {
  const event = new KeyboardEvent(type, { key, bubbles: true, cancelable: true })
  document.body.dispatchEvent(event)
  return event
}
let ctx: WorkoutKeysCtx
let detach = () => {}

beforeEach(() => {
  vi.useFakeTimers()
  useUI.setState({ sheets: [], work: null })
  ctx = {
    listMode: false,
    listRef: box<HTMLElement | null>(null),
    scrollToUnit: vi.fn(),
    focusUnit: vi.fn(),
    modeAt: vi.fn(() => 'reps' as const),
    startTimed: vi.fn(),
    checkedToggle: vi.fn(),
    navigateUnit: vi.fn(),
  }
  detach = attachWorkoutKeys(() => ctx)
})
afterEach(() => {
  detach()
  vi.useRealTimers()
})

describe('attachWorkoutKeys', () => {
  it('ticks the next open set with Space and keeps the keyup from pressing a button', () => {
    startSession([entry('a', [true, false])])
    expect(press(' ').defaultPrevented).toBe(true)
    expect(ctx.checkedToggle).toHaveBeenCalledWith(0, 1, undefined, {})
    expect(press(' ', 'keyup').defaultPrevented).toBe(true)
    expect(press(' ', 'keyup').defaultPrevented).toBe(false)
  })

  it('starts a timed set instead of ticking it', () => {
    startSession([timedEntry('plank', [false])])
    ctx.modeAt = () => 'time'
    press('Enter')
    expect(ctx.startTimed).toHaveBeenCalledWith(0, 0)
  })

  it('brings up the next exercise when the one on screen is done, and scrolls to it in the list', () => {
    startSession([entry('a', [true]), entry('b', [false])])
    ctx.listMode = true
    press(' ')
    expect(ctx.focusUnit).toHaveBeenCalledWith(1)
    expect(ctx.checkedToggle).not.toHaveBeenCalled()
    vi.advanceTimersByTime(20)
    expect(ctx.scrollToUnit).toHaveBeenCalledTimes(1)
  })

  it('switches exercise with the arrows, and leaves keys to a sheet on top', () => {
    startSession([entry('a', [false]), entry('b', [false])])
    press('ArrowRight')
    press('ArrowLeft')
    expect(ctx.navigateUnit).toHaveBeenNthCalledWith(1, 1)
    expect(ctx.navigateUnit).toHaveBeenNthCalledWith(2, -1)
    useUI.setState({ sheets: [{ id: 's' } as never] })
    expect(press(' ').defaultPrevented).toBe(false)
    expect(ctx.checkedToggle).not.toHaveBeenCalled()
  })

  it('ends a running hold only after its first moments', () => {
    startSession([timedEntry('plank', [false])])
    const finishWorkEarly = vi.fn()
    const now = Date.now()
    useUI.setState({ finishWorkEarly, work: { total: 30, endsAt: now + 30000 } as never })
    press(' ')
    expect(finishWorkEarly).not.toHaveBeenCalled()
    vi.advanceTimersByTime(HOLD_KEY_GRACE_MS)
    press(' ')
    expect(finishWorkEarly).toHaveBeenCalledTimes(1)
    expect(ctx.startTimed).not.toHaveBeenCalled()
  })

  it('stops listening once detached', () => {
    startSession([entry('a', [false])])
    detach()
    press(' ')
    expect(ctx.checkedToggle).not.toHaveBeenCalled()
  })
})
