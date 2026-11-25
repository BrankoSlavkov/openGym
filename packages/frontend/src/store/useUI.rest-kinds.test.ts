import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// A sound for each kind of rest (#165): the kind travels on the timer, and the end on screen plays
// it; a kind without one plays the rest's sound.
import { describe, expect, it, beforeEach, afterEach, vi } from 'vite-plus/test'
vi.mock('../lib/sound.ts', () => ({ beep: vi.fn(), chime: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn() }))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({ ok: true })) }))

import { useUI } from './useUI.ts'
import { useStore, type ProfileState } from './useStore.ts'

let original: ProfileState|undefined
beforeEach(() => {
  vi.useFakeTimers()
  original = useStore.getState().S
  useStore.setState({
    S: {
      ...original,
      sound: true,
      timerFlash: false,
      restSound: 'chime',
      restSoundByKind: { exercise: 'bell', superset: 'whistle' },
    },
    user: null,
  })
  useUI.setState({ timer: null })
})
afterEach(() => {
  useUI.getState().stopRest()
  useStore.setState({ S: original, user: null })
  vi.useRealTimers()
})

describe('rest kinds', () => {
  it('an unknown kind is not kept, and a switch-sides pause has none', () => {
    useUI.getState().startRest(5, 0, { rest: 'nap' })
    expect(requiredTestValue(useUI.getState().timer).rk).toBeUndefined()
    useUI.getState().startRest(5, 0, { kind: 'switch', rest: 'exercise' })
    expect(requiredTestValue(useUI.getState().timer).rk).toBeUndefined()
  })
})
