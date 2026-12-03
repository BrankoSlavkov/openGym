// @vitest-environment happy-dom
// createTimedHolds: binds the chain's hooks and a restored hold as the screen mounts, takes the
// chain's hooks back as it goes, and starts holds on the session as it is now.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createSignal, flush } from 'solid-js'

vi.mock('../../lib/sound.ts', () => ({
  beep: vi.fn(),
  chime: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
  unlock: vi.fn(),
}))
const { useStore } = await import('../../store/useStore.ts')
const { useUI } = await import('../../store/useUI.ts')
const { createTimedHolds } = await import('./createTimedHolds.solid.ts')
const { mountPrimitive } = await import('./primitive.test-util.ts')
const { live, startSession, timedEntry, update } = await import('./workout-hooks.test-util.ts')

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  useUI.getState().stopWork()
  vi.useRealTimers()
})

describe('createTimedHolds', () => {
  it('binds on mount (the chain first), unbinds on unmount, and starts holds', () => {
    startSession([timedEntry('plank', [false])])
    const order: string[] = []
    const unbind = vi.fn()
    const { bindAuto, bindWork } = useUI.getState()
    useUI.setState({
      bindAuto: (h) => (order.push('auto'), bindAuto(h), unbind),
      bindWork: (m) => (order.push('work'), bindWork(m)),
    })
    const [editing, setEditing] = createSignal(true)
    let startTimed!: ReturnType<typeof createTimedHolds>
    const unmount = mountPrimitive(() => {
      startTimed = createTimedHolds({
        A: () => live()!,
        S: () => useStore.getState().S,
        editing,
        update,
        mutEntry: vi.fn(),
        toggle: vi.fn(),
      })
    })
    expect(order).toEqual(['auto', 'work'])
    startTimed(0, 0)
    expect(useUI.getState().work).toBeNull()
    setEditing(false)
    flush()
    startTimed(0, 0)
    expect(useUI.getState().work?.total).toBe(30)
    unmount()
    expect(unbind).toHaveBeenCalledTimes(1)
    useUI.setState({ bindAuto, bindWork })
  })
})
