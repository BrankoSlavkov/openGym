// @vitest-environment happy-dom
// createPresenceHeartbeat: beats from mount, says it left on unmount; nothing while editing.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const net = vi.hoisted(() => ({ api: vi.fn(() => Promise.resolve({})), beacon: vi.fn() }))
vi.mock('../../lib/api.ts', () => net)
const { createPresenceHeartbeat } = await import('./createPresenceHeartbeat.solid.ts')
const { mountPrimitive } = await import('./primitive.test-util.ts')
const { entry, startSession } = await import('./workout-hooks.test-util.ts')

beforeEach(() => {
  vi.useFakeTimers()
  net.api.mockClear()
  net.beacon.mockClear()
  startSession([entry('a', [false])], {}, {}, { uid: 'u1' })
})
afterEach(() => vi.useRealTimers())

describe('createPresenceHeartbeat', () => {
  it('beats while mounted and says it left when unmounted', () => {
    const unmount = mountPrimitive(() => createPresenceHeartbeat(() => false))
    expect(net.api).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(20000)
    expect(net.api).toHaveBeenCalledTimes(2)
    unmount()
    expect(net.beacon).toHaveBeenCalledWith('/api/activity', { active: false, reason: 'navigated' })
    vi.advanceTimersByTime(40000)
    expect(net.api).toHaveBeenCalledTimes(3)
  })

  it('sends nothing for a past workout being edited', () => {
    const unmount = mountPrimitive(() => createPresenceHeartbeat(() => true))
    unmount()
    expect(net.api).not.toHaveBeenCalled()
    expect(net.beacon).not.toHaveBeenCalled()
  })
})
