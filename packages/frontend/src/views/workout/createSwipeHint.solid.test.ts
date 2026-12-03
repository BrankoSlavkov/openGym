// @vitest-environment happy-dom
// createSwipeHint: shown once after the quiet moment, not for someone who has seen it, and taken
// down when the screen goes.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { createSwipeHint } from './createSwipeHint.solid.ts'
import { mountPrimitive } from './primitive.test-util.ts'
import { HINT_DELAY_MS, _resetHintQuiet } from './swipe-hint.ts'
import { entry, startSession, update } from './workout-hooks.test-util.ts'

const S = () => useStore.getState().S
const mount = () =>
  mountPrimitive(() =>
    createSwipeHint({
      S,
      entries: () => S().active?.entries ?? [],
      cur: () => S().active?.cur ?? 0,
      listMode: () => false,
      update,
    }),
  )

beforeEach(() => {
  vi.useFakeTimers()
  _resetHintQuiet()
  useUI.setState({ swipeHint: null, setFlash: null })
})
afterEach(() => vi.useRealTimers())

describe('createSwipeHint', () => {
  it('shows after the quiet moment and goes with the screen', () => {
    startSession([entry('a', [false])])
    const unmount = mount()
    vi.advanceTimersByTime(HINT_DELAY_MS)
    expect(useUI.getState().swipeHint).toMatchObject({ idx: 0, i: 0 })
    unmount()
    expect(useUI.getState().swipeHint).toBeNull()
  })

  it('waits for nothing once it has been seen, and a screen gone before its moment shows nothing', () => {
    startSession([entry('a', [false])], {}, { hints: { swipeSets: true } })
    const seen = mount()
    vi.advanceTimersByTime(HINT_DELAY_MS)
    expect(useUI.getState().swipeHint).toBeNull()
    seen()
    startSession([entry('a', [false])])
    mount()()
    vi.advanceTimersByTime(HINT_DELAY_MS)
    expect(useUI.getState().swipeHint).toBeNull()
  })
})
