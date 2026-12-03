// @vitest-environment happy-dom
// timedHolds: a hold starts on its row's plan, hands back what was held (ticking the set through
// the normal path), keeps the plan aside when a rest displaced it, and binds the chain's hooks
// and a hold restored after a reload.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { AutoHooks, WorkDone, WorkTimer } from '../../store/useUI.ts'

vi.mock('../../lib/sound.ts', () => ({
  beep: vi.fn(),
  chime: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
  unlock: vi.fn(),
}))
const { useUI } = await import('../../store/useUI.ts')
const { hold } = await import('./set-ops.ts')
const { timedHolds } = await import('./timed-holds.ts')
const { live, startSession, timedEntry, update } = await import('./workout-hooks.test-util.ts')
type Ctx = import('./timed-holds.ts').TimedHoldsCtx

const toggle = vi.fn()
const mutEntry: Ctx['mutEntry'] = (idx, fn) =>
  update((s) => {
    const e = s.active?.entries[idx]
    if (e) fn(e as Parameters<typeof fn>[0])
  })
const holds = (editing = false) =>
  timedHolds(() => ({ A: live()!, S: startProfile, editing, update, mutEntry, toggle }))
let startProfile: Ctx['S']
const row = (i = 0) => live()!.entries[0]!.sets![i]!

beforeEach(() => {
  vi.useFakeTimers()
  toggle.mockClear()
  hold.at = null
  useUI.getState().stopWork()
  startProfile = startSession([timedEntry('plank', [false, false])])
})
afterEach(() => {
  useUI.getState().stopWork()
  vi.useRealTimers()
})

describe('timedHolds', () => {
  it('starts a hold on the row seconds, or the plan a displaced hold put aside', () => {
    holds().startTimed(0, 0)
    expect(useUI.getState().work).toMatchObject({ total: 30, owner: { idx: 0, i: 0, id: 'plank' } })
    expect(hold.at).toMatchObject({ idx: 0, i: 0 })
    useUI.getState().stopWork()
    update((s) => {
      const r = s.active!.entries[0]!.sets![1]!
      r.sec = 3
      r.planSec = 30
    })
    holds().startTimed(0, 1)
    expect(useUI.getState().work?.total).toBe(30)
  })

  it('starts nothing while a past workout is edited', () => {
    holds(true).startTimed(0, 0)
    expect(useUI.getState().work).toBeNull()
  })

  it('logs what was held and ticks the set through the normal path', () => {
    const done = holds().holdDone({ idx: 0, i: 0 }, 30)
    update((s) => {
      s.active!.entries[0]!.sets![0]!.planSec = 30
    })
    done(24, { chimed: true })
    expect(row()).toMatchObject({ sec: 24 })
    expect(row().planSec).toBeUndefined()
    expect(toggle).toHaveBeenCalledWith(0, 0, undefined, { quiet: true, onFocusProgress: undefined })
  })

  it('keeps the seconds and the plan of a hold a rest displaced, without ticking it', () => {
    holds().holdDone({ idx: 0, i: 0 }, 30)(12, { abandoned: true })
    expect(row()).toMatchObject({ sec: 12, planSec: 30 })
    expect(toggle).not.toHaveBeenCalled()
  })

  it('writes to where the row moved while the hold ran', () => {
    const owner = { idx: 0, i: 0 }
    hold.at = { owner, idx: 0, i: 1 }
    holds().holdDone(owner, 30)(20, { abandoned: true })
    expect(row(1).sec).toBe(20)
    expect(hold.at).toBeNull()
  })

  it('hands the chain its hooks: focus moves the marker, stop turns the chain off', () => {
    let hooks: AutoHooks | null = null
    const unbind = vi.fn()
    useUI.setState({ bindAuto: (h: AutoHooks) => ((hooks = h), unbind) })
    startSession([timedEntry('a', [true]), timedEntry('b', [false])])
    expect(holds().bindAuto()).toBe(unbind)
    hooks!.focus?.({ idx: 1, i: 0, id: 'b' })
    expect(live()?.cur).toBe(1)
    hooks!.stop?.()
    expect(live()?.autoHoldsOff).toBe(true)
  })

  it('gives a hold restored after a reload its hand-back', () => {
    let make: ((wk: WorkTimer) => WorkDone) | null = null
    useUI.setState({ bindWork: (m: (wk: WorkTimer) => WorkDone) => void (make = m) })
    holds().bindWork()
    const done = make!({ owner: { idx: 0, i: 1, id: 'plank' }, total: 30 } as WorkTimer)
    expect(hold.at).toMatchObject({ idx: 0, i: 1 })
    done(30, {})
    expect(row(1).sec).toBe(30)
    expect(toggle).toHaveBeenCalledWith(0, 1, undefined, { quiet: false, onFocusProgress: undefined })
  })
})
