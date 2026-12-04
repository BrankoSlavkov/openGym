/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Home's streak follows everything streakInfo reads. A sick, travel or injury note can carry the
// streak over a missed week, up to a yearly cap (lib/streak.ts): both must redraw the card, which
// had neither in its list of inputs, nor had the React Home before it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../../store/useStore.ts'
import { streakInfo } from '../../lib/streak.ts'
import { todayISO } from '../../lib/format.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'
import StreakCard from './StreakCard.solid.tsx'

let host: HTMLDivElement, root: TestRoot, before: ProfileState
beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-10-22T12:00:00') })
  before = useStore.getState().S
  const S = JSON.parse(JSON.stringify(DEF)) as ProfileState
  S.streakRule = { rule: 'off', since: null, history: [] }
  // Three weeks trained, one missed (from Monday 5 October), then two more.
  S.workouts = ['2026-09-15', '2026-09-22', '2026-09-29', '2026-10-13', '2026-10-20'].map((d) => ({
    id: 'w-' + d,
    d,
    start: new Date(d + 'T10:00:00').getTime(),
    entries: [{ id: '0025', sets: [{ done: true, w: 60, r: 5 }] }],
  })) as never
  useStore.setState({ S, user: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  interact(() => root.render(() => <StreakCard />))
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  useStore.setState({ S: before })
  vi.useRealTimers()
})

const now = () => streakInfo(useStore.getState().S, todayISO()).current
const shown = () => Number(/(\d+) week streak/.exec(host.textContent)?.[1])
const edit = (change: (s: ProfileState) => void) => interact(() => useStore.getState().update(change))

describe("Home's streak card", () => {
  it('follows a day note that excuses a missed week', () => {
    const first = now()
    expect(shown()).toBe(first)
    edit((s) => {
      s.dayNotes = { '2026-10-07': { tag: 'sick', _ts: 1 } }
    })
    expect(now()).toBeGreaterThan(first) // the note really changes the streak
    expect(shown()).toBe(now())
  })

  it('follows the yearly cap on excused weeks', () => {
    edit((s) => {
      s.dayNotes = { '2026-10-07': { tag: 'sick', _ts: 1 } }
      s.workouts = [...s.workouts]
    })
    const excused = now()
    expect(shown()).toBe(excused)
    edit((s) => {
      s.streakExcuse = 0
    })
    expect(now()).toBeLessThan(excused)
    expect(shown()).toBe(now())
  })
})
