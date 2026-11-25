// @vitest-environment happy-dom
// createTourOffer: the app shell asks the first-run question once per start, after the first
// setup, in the first idle moment (lib/tour-offer.ts watchTourOffer, covered in tour-offer.test.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createRoot, createSignal, flush } from 'solid-js'
import { useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { closeTour, tourState } from '../lib/tour.ts'
import { OFFER_QUIET_MS, OFFER_SETTLE_MS } from '../lib/tour-offer.ts'
import { createTourOffer } from './create-tour-offer.ts'
import type { Workout, WorkoutEntry } from '../lib/domain-types.ts'

let S0: ProfileState
const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms)

beforeEach(async () => {
  if (window.location.hash !== '#/home') {
    window.location.hash = '#/home'
    await new Promise<void>((r) => setTimeout(r, 40))
  }
  vi.useFakeTimers()
  localStorage.clear()
  S0 = useStore.getState().S
  useStore.setState((st) => ({ user: null, S: { ...st.S, active: null, workouts: [] as Workout[] } }))
})
afterEach(() => {
  closeTour()
  useUI.getState().closeAll()
  useStore.setState({ S: S0 })
  vi.useRealTimers()
})

const mount = (ready: () => boolean, preload?: () => unknown) =>
  createRoot((d) => {
    createTourOffer(ready, { S: () => useStore.getState().S, synced: () => true, preload })
    return d
  })

describe('createTourOffer', () => {
  it('asks once the first setup is done and the app has been idle for the settle wait', async () => {
    const [ready, setReady] = createSignal(false)
    const dispose = mount(ready)
    flush()
    await tick(OFFER_SETTLE_MS * 5)
    expect(tourState()).toBe(null)
    setReady(true)
    flush()
    await tick(OFFER_SETTLE_MS - 10)
    expect(tourState()).toBe(null)
    await tick(20)
    expect(tourState()).toEqual({ kind: 'offer' })
    dispose()
  })

  it('asks once per start: a question closed unanswered does not come back', async () => {
    const [ready, setReady] = createSignal(true)
    const dispose = mount(ready)
    flush()
    await tick(OFFER_SETTLE_MS + 10)
    expect(tourState()).toEqual({ kind: 'offer' })
    closeTour()
    setReady(false)
    flush()
    setReady(true)
    flush()
    await tick(OFFER_SETTLE_MS + OFFER_QUIET_MS * 3)
    expect(tourState()).toBe(null)
    dispose()
  })

  it('a profile that has logged a workout is never asked, and the owner going away stops the watch', async () => {
    useStore.setState((st) => ({
      S: { ...st.S, workouts: [{ id: 'w1', date: '2026-11-01', entries: [] as WorkoutEntry[] }] },
    }))
    const dispose = mount(() => true)
    flush()
    await tick(OFFER_SETTLE_MS * 5)
    expect(tourState()).toBe(null)
    dispose()
    useStore.setState((st) => ({ S: { ...st.S, workouts: [] as Workout[] } }))
    const again = mount(() => true)
    flush()
    again()
    await tick(OFFER_SETTLE_MS * 5)
    expect(tourState()).toBe(null)
  })

  it('fetches the question first', async () => {
    const preload = vi.fn(() => Promise.resolve())
    const dispose = mount(() => true, preload)
    flush()
    await tick(OFFER_SETTLE_MS + 10)
    expect(preload).toHaveBeenCalledTimes(1)
    expect(tourState()).toEqual({ kind: 'offer' })
    dispose()
  })
})
