/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid Focus view over time: the sets looked at, holds that end later, answers that come after
// the card has moved on, and what makes it walk the history again.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vite-plus/test'
import { loadSolidSheets } from '../components/sheets/solid-sheets-lazy.ts'
import * as history from '../lib/history.ts'
import { useStore } from '../store/useStore.ts'
import { useUI, type HoldOwner } from '../store/useUI.ts'
import { interact } from '../test-mount.ts'
import {
  CURL,
  PRESS,
  SQUAT,
  badge,
  cleanUp,
  drawn,
  goTo,
  item,
  lift,
  mount,
  named,
  openMenu,
  openSheet,
  q,
  rate,
  tap,
  type Entry,
} from './focus/focus-dom.test-util.ts'
import { entryAt, session, setAt } from './focus/focus-screen.test-util.ts'

vi.mock('../lib/sound.ts', () => ({ beep: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn(), unlock: vi.fn() }))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/' }))
vi.mock('../lib/history.ts', { spy: true })

beforeAll(() => loadSolidSheets())
afterEach(cleanUp)

const PLANK = '0463'
const hold = (n: number, over: Partial<Entry> = {}): Entry => ({
  id: PLANK,
  target: { mode: 'time', sec: 45, weight: 0 },
  sets: Array.from({ length: n }, () => ({ sec: 45, w: 0, done: false })),
  ...over,
})

describe('the set looked at', () => {
  it('is kept per exercise', () => {
    mount([lift(SQUAT, [false, false, false]), lift(CURL, [false, false])])
    tap(named('Set 3'))
    goTo(1)
    expect(badge()).toBe('1/2')
    goTo(0)
    expect(badge()).toBe('3/3')
  })

  it('is forgotten when exercises move or one is swapped', () => {
    mount([lift(SQUAT, [false, false, false]), lift(CURL, [false, false, false])])
    tap(named('Set 3'))
    goTo(1)
    interact(() => drawn.edits().moveUnitAt(1, -1))
    expect(session().cur).toBe(0)
    expect(q('h2')?.textContent).toBe('band alternating biceps curl')
    expect(badge()).toBe('1/3')

    tap(named('Set 3'))
    tap(item(openMenu('More'), 'Swap exercise'))
    interact(() =>
      useStore.getState().update((s) => {
        if (s.active) s.active.entries[0] = lift(PRESS, [true, false, false])
      }),
    )
    expect(badge()).toBe('2/3')
  })

  it('stays in range when its set is deleted', () => {
    mount([lift(SQUAT, [false, false])])
    tap(named('Set 2'))
    tap(item(openMenu('Set menu'), 'Delete set'))
    expect(entryAt().sets).toHaveLength(1)
    expect(badge()).toBe('1/1')
  })
})

describe('a hold', () => {
  it('starts on the timer instead of taking reps, and moves on as it ends', () => {
    mount([hold(1), lift(CURL, [false])])
    expect(drawn.host.textContent).toContain('45s hold')
    expect(named('Increase reps')).toBeNull()
    tap(named('Start set'))
    drawn.endHold(38)
    expect(setAt()).toMatchObject({ done: true, sec: 38 })
    expect(session().cur).toBe(1)
  })

  it('cannot start while another runs', () => {
    mount([hold(1)])
    expect(named('Start set')?.disabled).toBe(false)
    interact(() => useUI.setState({ work: { left: 9, total: 9, endsAt: Date.now() + 9000, label: 'Plank' } }))
    expect(named('Start set')?.disabled).toBe(true)
  })

  it('shows the set after the one it was started on, whatever is looked at when it ends', () => {
    mount([hold(3)])
    tap(named('Start set'))
    tap(named('Set 3'))
    drawn.endHold(45)
    expect(setAt().done).toBe(true)
    expect(setAt(2).done).toBe(false)
    expect(badge()).toBe('2/3')
  })

  it('that started before exercises moved leaves the set on screen alone', () => {
    mount([hold(3), lift(CURL, [false])])
    tap(named('Start set'))
    interact(() => drawn.edits().pairAt(0, 1))
    interact(() => drawn.edits().unpairAt(0))
    drawn.endHold(45)
    expect(setAt().done).toBe(true)
    expect(badge()).toBe('2/3')
    tap(named('Set 3'))
    expect(badge()).toBe('3/3')
  })

  it('that runs by itself brings its set on screen once, and another can be looked at', () => {
    mount([hold(3), lift(CURL, [false])])
    const at = (idx: number, i: number): HoldOwner => ({ idx, i, id: PLANK })
    const countIn = (owner: HoldOwner, left = 3) => ({ owner, total: 3, left, endsAt: Date.now() + left * 1000 })
    interact(() => useUI.setState({ countIn: countIn(at(0, 1)) }))
    expect(badge()).toBe('2/3')
    tap(named('Set 3'))
    // The next second of the same count-in, then the hold itself: still that set's.
    interact(() => useUI.setState({ countIn: countIn(at(0, 1), 2) }))
    expect(badge()).toBe('3/3')
    const work = { left: 45, total: 45, endsAt: Date.now() + 45000, label: 'Plank', auto: true, owner: at(0, 1) }
    interact(() => useUI.setState({ countIn: null, work }))
    expect(badge()).toBe('3/3')
    interact(() => useUI.setState({ work: { ...work, owner: at(0, 0) } }))
    expect(badge()).toBe('1/3')
    // One of another exercise, or one started by hand, moves nothing here.
    interact(() => useUI.setState({ work: { ...work, owner: at(1, 2) } }))
    interact(() => useUI.setState({ work: { ...work, auto: false, owner: at(0, 2) } }))
    expect(badge()).toBe('1/3')
  })
})

describe('an answer that comes after the card moved on', () => {
  it('rates the set the effort picker was opened for', () => {
    mount([lift(SQUAT, [false, false]), lift(CURL, [false])], { effort: 'rpe' })
    tap(named('RPE'))
    const sheet = openSheet()
    goTo(1)
    rate('8', sheet)
    expect(setAt(0, 0).rpe).toBe(8)
    expect(setAt(0, 1).rpe).toBeUndefined()
  })

  it('changes the set its menu was opened for', () => {
    mount([lift(SQUAT, [false, false]), lift(CURL, [false])])
    const drop = item(openMenu('Set menu'), 'Add drop set')
    goTo(1)
    tap(drop)
    expect(setAt(0, 0).drops).toHaveLength(1)
    expect(setAt(1, 0).drops).toBeUndefined()
    expect(setAt(0, 1).drops).toBeUndefined()
  })

  it('adds to the exercise its menu was opened for', () => {
    mount([lift(SQUAT, [false, false]), lift(CURL, [false])])
    const add = item(openMenu('More'), 'Add set')
    goTo(1)
    tap(add)
    expect(entryAt(0).sets).toHaveLength(3)
    expect(entryAt(1).sets).toHaveLength(1)
  })
})

describe('the history behind the card', () => {
  const past = (d: string) => ({
    id: d,
    d,
    name: 'Past',
    entries: [{ id: SQUAT, sets: [{ w: 50, r: 5, done: true }] }],
  })

  it('is not walked again for a tap or a setting, only for a new workout or exercise', () => {
    mount([lift(SQUAT, [false, false]), lift(CURL, [false])], { workouts: [past('2026-11-02')] })
    // Focus asks without a routine; the tick's own checks ask with the entry's.
    const walks = () => vi.mocked(history.pinnedNoteFor).mock.calls.length
    const before = walks()
    tap(named('Increase load'))
    tap(named('Next set'))
    interact(() => useStore.getState().update((s) => void (s.theme = 'dark')))
    expect(walks()).toBe(before)
    interact(() => useStore.getState().update((s) => void s.workouts.push(past('2026-11-09'))))
    expect(walks()).toBe(before + 1)
    goTo(1)
    expect(walks()).toBe(before + 2)
  })

  it('follows the gym of an exercise kept apart per gym (#988)', () => {
    const at = (d: string, gym: string) => ({ ...past(d), gym: { id: gym, name: gym } })
    mount([lift(SQUAT, [false])], {
      workouts: [at('2026-11-02', 'home'), at('2026-11-09', 'big')],
      exGym: { [SQUAT]: { split: true, _ts: 1 } },
      equipProfiles: ['home', 'big'].map((id) => ({ id, name: id, equipment: [] })),
      activeEquipId: 'home',
    })
    expect(drawn.host.textContent).toContain('Last time · 2 Nov')
    interact(() =>
      useStore.getState().update((s) => {
        s.activeEquipId = 'big'
        if (s.active) s.active.gym = { id: 'big', name: 'big' }
      }),
    )
    expect(drawn.host.textContent).toContain('Last time · 9 Nov')
  })
})
