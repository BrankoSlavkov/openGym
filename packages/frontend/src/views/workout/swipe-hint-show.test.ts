// @vitest-environment happy-dom
// The one-time swipe hint: after a quiet moment, on the first open set of what is on screen, marked
// seen at once and taken down after a while; a touch pushes it back, a stop cancels it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { box } from './box.ts'
import { HINT_DELAY_MS, HINT_QUIET_MS, _resetHintQuiet } from './swipe-hint.ts'
import {
  HINT_SHOWN_MS,
  clearSwipeHint,
  hintRow,
  hintWanted,
  scheduleSwipeHint,
  type HintTimer,
} from './swipe-hint-show.ts'
import { entry, startSession, update } from './workout-hooks.test-util.ts'

const hint = () => useUI.getState().swipeHint

beforeEach(() => {
  vi.useFakeTimers()
  _resetHintQuiet()
  useUI.setState({ swipeHint: null, setFlash: null })
  startSession([entry('a', [true]), entry('b', [true, false]), entry('c', [false])], { cur: 1 })
})
afterEach(() => vi.useRealTimers())

describe('swipe hint', () => {
  it('is wanted with swiping on, not yet seen, and something to show', () => {
    expect(hintWanted(true, false, 2)).toBe(true)
    expect(hintWanted(false, false, 2) || hintWanted(true, true, 2) || hintWanted(true, false, 0)).toBe(false)
  })

  it('picks the first open set of the unit on screen, or from the marker on in the list', () => {
    expect(hintRow(false)).toEqual({ idx: 1, i: 1 })
    startSession([entry('a', [false]), entry('b', [true])], { cur: 1 })
    expect(hintRow(false)).toBeNull()
    expect(hintRow(true)).toEqual({ idx: 0, i: 0 })
  })

  it('shows after the delay, marks itself seen, and goes after a while', () => {
    const tm: HintTimer = box(undefined)
    scheduleSwipeHint(false, update, tm)
    vi.advanceTimersByTime(HINT_DELAY_MS - 1)
    expect(hint()).toBeNull()
    vi.advanceTimersByTime(1)
    expect(hint()).toMatchObject({ idx: 1, i: 1 })
    expect(useStore.getState().S.hints?.swipeSets).toBe(true)
    vi.advanceTimersByTime(HINT_SHOWN_MS)
    expect(hint()).toBeNull()
  })

  it('waits for a quiet moment after a touch, and never shows once stopped', () => {
    const tm: HintTimer = box(undefined)
    document.dispatchEvent(new Event('pointerdown'))
    const stop = scheduleSwipeHint(false, update, tm)
    vi.advanceTimersByTime(HINT_QUIET_MS - 1)
    expect(hint()).toBeNull()
    vi.advanceTimersByTime(1)
    expect(hint()).not.toBeNull()
    useUI.setState({ swipeHint: null })
    useStore.setState({ S: { ...useStore.getState().S, hints: {} } })
    scheduleSwipeHint(false, update, tm)()
    vi.advanceTimersByTime(HINT_QUIET_MS)
    expect(hint()).toBeNull()
    stop()
  })

  it('takes the hint and a flash down when the screen goes', () => {
    const tm: HintTimer = box(undefined)
    scheduleSwipeHint(false, update, tm)
    vi.advanceTimersByTime(HINT_DELAY_MS)
    useUI.setState({ setFlash: { idx: 0, i: 0 } as never })
    clearSwipeHint(tm)
    expect(hint()).toBeNull()
    expect(useUI.getState().setFlash).toBeNull()
  })
})
