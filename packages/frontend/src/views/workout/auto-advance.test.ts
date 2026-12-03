// @vitest-environment happy-dom
// autoAdvance: after a timed exercise's last rest the next exercise comes up; weighted work waits
// unless "Next exercise when the rest ends" is on; never in the list or while editing.
import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { useUI } from '../../store/useUI.ts'
import { autoAdvance } from './auto-advance.ts'
import { entry, live, startSession, timedEntry, update } from './workout-hooks.test-util.ts'

const ready = (forIdx: number) =>
  useUI.setState({ timer: { left: 0, total: 60, endsAt: 1000, forIdx, ready: true } as never })

beforeEach(() => useUI.setState({ timer: null, work: null }))

describe('autoAdvance', () => {
  it('moves on after the rest that follows a finished timed exercise', () => {
    startSession([timedEntry('plank', [true, true]), entry('squat', [false])])
    ready(0)
    autoAdvance({ readyRestEnds: 1000, listMode: false, editing: false, update })
    expect(live()?.cur).toBe(1)
  })

  it('leaves weighted work where it is unless the profile asks to move on', () => {
    startSession([entry('bench', [true]), entry('squat', [false])])
    ready(0)
    autoAdvance({ readyRestEnds: 1000, listMode: false, editing: false, update })
    expect(live()?.cur).toBe(0)
    startSession([entry('bench', [true]), entry('squat', [false])], {}, { autoNextExercise: true })
    autoAdvance({ readyRestEnds: 1000, listMode: false, editing: false, update })
    expect(live()?.cur).toBe(1)
  })

  it('does nothing in the list, while editing, without a ready rest or with no end given', () => {
    const run = (o: Partial<Parameters<typeof autoAdvance>[0]>) =>
      autoAdvance({ readyRestEnds: 1000, listMode: false, editing: false, update, ...o })
    startSession([timedEntry('plank', [true]), entry('squat', [false])])
    ready(0)
    run({ listMode: true })
    run({ editing: true })
    run({ readyRestEnds: undefined })
    expect(live()?.cur).toBe(0)
    useUI.setState({ timer: { left: 5, total: 60, endsAt: 1000, forIdx: 0 } as never })
    run({})
    expect(live()?.cur).toBe(0)
  })
})
