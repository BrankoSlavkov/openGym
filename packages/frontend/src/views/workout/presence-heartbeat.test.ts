// @vitest-environment happy-dom
// The presence heartbeat: signed-in, live workouts only; a beat at once and every 20 s; "left" on
// hide (once per hide), on close, and when the screen goes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const net = vi.hoisted(() => ({ api: vi.fn(() => Promise.resolve({})), beacon: vi.fn() }))
vi.mock('../../lib/api.ts', () => net)
const { HEARTBEAT_MS, startPresenceHeartbeat } = await import('./presence-heartbeat.ts')
const { useStore } = await import('../../store/useStore.ts')
const { entry, startSession } = await import('./workout-hooks.test-util.ts')

const beats = () => net.api.mock.calls.map((c) => JSON.parse((c as unknown as [string, { body: string }])[1].body))
const setVisibility = (state: 'hidden' | 'visible') => {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  vi.useFakeTimers()
  net.api.mockClear()
  net.beacon.mockClear()
  startSession([entry('a', [true, false]), entry('b', [false])], { cur: 1 }, {}, { uid: 'u1' })
})
afterEach(() => {
  setVisibility('visible')
  vi.useRealTimers()
})

describe('startPresenceHeartbeat', () => {
  it('beats at once and every 20 s with the progress, and says it left when stopped', () => {
    const stop = startPresenceHeartbeat(false)
    expect(beats()).toEqual([
      { active: true, name: 'Test', exIdx: 2, exTotal: 2, setsDone: 1, setsTotal: 3, startedAt: 1 },
    ])
    vi.advanceTimersByTime(HEARTBEAT_MS)
    expect(beats()).toHaveLength(2)
    stop?.()
    expect(net.beacon).toHaveBeenCalledWith('/api/activity', { active: false, reason: 'navigated' })
    expect(beats().at(-1)).toEqual({ active: false, reason: 'navigated' })
    vi.advanceTimersByTime(HEARTBEAT_MS * 2)
    expect(beats()).toHaveLength(3)
  })

  it('sends nothing for a guest, a past workout or the tour', () => {
    expect(startPresenceHeartbeat(true)).toBeUndefined()
    useStore.setState({ tourSandbox: true } as never)
    expect(startPresenceHeartbeat(false)).toBeUndefined()
    useStore.setState({ tourSandbox: false, user: null } as never)
    expect(startPresenceHeartbeat(false)).toBeUndefined()
    expect(net.api).not.toHaveBeenCalled()
  })

  it('says hidden once per hide, closed on pagehide, and beats again when shown', () => {
    const stop = startPresenceHeartbeat(false)
    setVisibility('hidden')
    setVisibility('hidden')
    expect(net.beacon.mock.calls).toEqual([['/api/activity', { active: false, reason: 'hidden' }]])
    window.dispatchEvent(new Event('pagehide'))
    window.dispatchEvent(new Event('pagehide'))
    expect(net.beacon.mock.calls.at(-1)).toEqual(['/api/activity', { active: false, reason: 'closed' }])
    expect(net.beacon).toHaveBeenCalledTimes(2)
    net.api.mockClear()
    setVisibility('visible')
    expect(beats()).toHaveLength(1)
    stop?.()
  })
})
