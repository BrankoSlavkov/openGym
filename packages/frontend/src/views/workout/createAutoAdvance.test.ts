// @vitest-environment happy-dom
// createAutoAdvance: the rest running out after a timed exercise brings the next one up, once per
// rest, and never in the list (the rule is auto-advance.test.ts).
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { createSignal, flush } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import { createAutoAdvance } from './createAutoAdvance.solid.ts'
import { mountPrimitive } from './primitive.test-util.ts'
import { entry, live, startSession, timedEntry, update } from './workout-hooks.test-util.ts'

const ready = (endsAt: number) =>
  useUI.setState({ timer: { left: 0, total: 60, endsAt, forIdx: 0, ready: true } as never })
let unmount = () => {}
beforeEach(() => useUI.setState({ timer: null }))
afterEach(() => unmount())

describe('createAutoAdvance', () => {
  it('moves on when the rest after a timed exercise turns ready', () => {
    startSession([timedEntry('plank', [true]), entry('squat', [false])])
    unmount = mountPrimitive(() => createAutoAdvance({ listMode: () => false, editing: () => false, update }))
    expect(live()?.cur).toBe(0)
    ready(1000)
    flush()
    expect(live()?.cur).toBe(1)
  })

  it('stays put in the list, read when the rest turns ready', () => {
    startSession([timedEntry('plank', [true]), entry('squat', [false])])
    const [listMode, setListMode] = createSignal(false)
    unmount = mountPrimitive(() => createAutoAdvance({ listMode, editing: () => false, update }))
    setListMode(true)
    flush()
    ready(2000)
    flush()
    expect(live()?.cur).toBe(0)
  })

  it('acts on a rest already ready as the screen mounts', () => {
    startSession([timedEntry('plank', [true]), entry('squat', [false])])
    ready(3000)
    unmount = mountPrimitive(() => createAutoAdvance({ listMode: () => false, editing: () => false, update }))
    expect(live()?.cur).toBe(1)
  })
})
