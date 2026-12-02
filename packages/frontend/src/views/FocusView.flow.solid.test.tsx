/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid Focus view: what a tick does to the set on screen, the rest, and a superset's order.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vite-plus/test'
import { loadSolidSheets } from '../components/sheets/solid-sheets-lazy.ts'
import type { SetRow } from '../lib/domain-types.ts'
import { useUI } from '../store/useUI.ts'
import { interact } from '../test-mount.ts'
import {
  CURL,
  PRESS,
  SQUAT,
  badge,
  cleanUp,
  complete,
  drawn,
  goTo,
  item,
  lift,
  mount,
  named,
  openMenu,
  q,
  tap,
  type Entry,
} from './focus/focus-dom.test-util.ts'
import { session, setAt } from './focus/focus-screen.test-util.ts'

vi.mock('../lib/sound.ts', () => ({ beep: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn(), unlock: vi.fn() }))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/' }))

beforeAll(() => loadSolidSheets())
afterEach(cleanUp)

const perSide = (target = {}, set: SetRow = {}): Entry =>
  lift('0410', [], {
    target: { mode: 'reps', reps: 10, weight: 20, side: true, ...target },
    sets: [false, false].map(() => ({
      w: 20,
      r: 10,
      done: false,
      ...set,
      sides: { L: { w: 20, r: 5, done: false }, R: { w: 20, r: 5, done: false } },
    })),
  })
const arms = { sg: 'arms' }
const superset = () => q('.focus-superset-inline')?.textContent ?? ''

describe('a tick', () => {
  it('starts the rest, shows the next set, then the next unfinished exercise', () => {
    mount([lift(SQUAT, [false, false]), lift(CURL, [false])])
    complete()
    expect(setAt().done).toBe(true)
    expect(drawn.startRest).toHaveBeenLastCalledWith(90, 0, { forSet: 0, rest: 'work' })
    expect(useUI.getState().timer).toMatchObject({ total: 90, forIdx: 0, forSet: 0 })
    expect(badge()).toBe('2/2')
    complete()
    expect(setAt(1).done).toBe(true)
    expect(session().cur).toBe(1)
    expect(q('h2')?.textContent).toBe('band alternating biceps curl')
    expect(badge()).toBe('1/1')
  })

  it('does not move on when a finished set is ticked off and on again', () => {
    mount([lift(SQUAT, [true]), lift(CURL, [false])])
    complete()
    expect(setAt().done).toBe(false)
    complete()
    expect(setAt().done).toBe(true)
    expect(session().cur).toBe(0)
  })

  it('shows the set after the one ticked, also when an earlier one is still open', () => {
    mount([lift(SQUAT, [false, false, false])])
    tap(named('Set 2'))
    complete()
    expect(setAt(1).done).toBe(true)
    expect(badge()).toBe('3/3')
    const done = [...drawn.host.querySelectorAll('.focus-dots button')].map((b) => b.classList.contains('done'))
    expect(done).toEqual([false, true, false])
  })

  it('shows the next set to do of the exercise it moves on to, not the one looked at there', () => {
    mount([lift(SQUAT, [false]), lift(CURL, [false, false, false])])
    goTo(1)
    tap(named('Set 3'))
    goTo(0)
    complete()
    expect(session().cur).toBe(1)
    expect(badge()).toBe('1/3')
  })

  it('keeps the button it came from, with its focus', () => {
    mount([lift(SQUAT, [false, false])])
    const button = named('Complete set')
    button?.focus()
    complete()
    expect(named('Complete set')).toBe(button)
    expect(document.activeElement).toBe(button)
  })
})

describe('a per-side set', () => {
  it('finishes both sides with one tick before moving on', () => {
    mount([perSide(), lift(CURL, [false])])
    complete()
    expect(setAt()).toMatchObject({ done: true, sides: { L: { done: true }, R: { done: true } } })
    expect(setAt(1).done).toBe(false)
    expect(badge()).toBe('2/2')
    // Only the side still open on the second set, and then the next exercise.
    tap(named('Complete left side'))
    expect(badge()).toBe('2/2')
    complete()
    expect(setAt(1)).toMatchObject({ done: true, sides: { L: { done: true }, R: { done: true } } })
    expect(session().cur).toBe(1)
  })

  it('lets only the last side it ticks move the card on', () => {
    const onToggleSide = vi.fn()
    mount([perSide()], {}, { onToggleSide })
    complete()
    expect(onToggleSide.mock.calls).toEqual([
      [0, 'L', undefined],
      [0, 'R', expect.any(Function)],
    ])
  })

  it('moves on with the second side, in either order', () => {
    mount([perSide(), lift(CURL, [false])])
    tap(named('Complete right side'))
    expect(badge()).toBe('1/2')
    tap(named('Complete left side'))
    expect(setAt().done).toBe(true)
    expect(badge()).toBe('2/2')
    tap(named('Complete left side'))
    tap(named('Complete right side'))
    expect(session().cur).toBe(1)
  })

  it("rests the exercise's break between the sides, the set's own over it (#853), or none", () => {
    mount([perSide({ sideRestSec: 20 })])
    tap(named('Complete left side'))
    expect(drawn.startRest).toHaveBeenLastCalledWith(20, 0, { kind: 'switch', forSet: 0 })
    interact(() => drawn.root.unmount())
    mount([perSide({ sideRestSec: 20 }, { restSec: 45 })])
    tap(named('Complete left side'))
    expect(drawn.startRest).toHaveBeenLastCalledWith(45, 0, { kind: 'switch', forSet: 0 })
    interact(() => drawn.root.unmount())
    mount([perSide()])
    tap(named('Complete left side'))
    expect(drawn.startRest).not.toHaveBeenCalled()
  })
})

describe('a superset', () => {
  it('shows one member at a time and follows the rounds', () => {
    mount([lift(CURL, [false, false], arms), lift(PRESS, [false, false], arms), lift(SQUAT, [false])])
    expect(superset()).toContain('Superset: band alternating biceps curl + band bench press')
    expect(superset()).toContain('Round 1 · Exercise 1 of 2')
    complete()
    expect(session().cur).toBe(1)
    expect(superset()).toContain('Round 1 · Exercise 2 of 2')
    expect(drawn.startRest).not.toHaveBeenCalled()
    complete()
    expect(session().cur).toBe(0)
    expect(drawn.startRest).toHaveBeenLastCalledWith(90, 1, { forSet: 0, rest: 'superset' })
    expect(superset()).toContain('Round 2')
    complete()
    expect(session().cur).toBe(1)
    complete()
    expect(session().cur).toBe(2)
    expect(q('.focus-superset-inline')).toBeNull()
  })

  it('looks through the sets in order without completing any, past the ones a member lacks', () => {
    mount([lift(CURL, [false, false], arms), lift(PRESS, [false], arms)])
    expect(named('Previous superset set')?.disabled).toBe(true)
    tap(named('Next superset set'))
    expect(session().cur).toBe(1)
    expect(superset()).toContain('Exercise 2 of 2')
    tap(named('Next superset set'))
    expect(superset()).toContain('Round 2 · Exercise 1 of 2')
    expect(named('Next superset set')?.disabled).toBe(true)
    expect(
      session()
        .entries.flatMap((entry) => entry.sets ?? [])
        .every((set) => !set.done),
    ).toBe(true)
  })

  it('drops the sets looked at once a tick moves on', () => {
    mount([lift(CURL, [false, false], arms), lift(PRESS, [false, false], arms)])
    tap(named('Next superset set'))
    tap(named('Previous superset set'))
    complete()
    complete()
    expect(superset()).toContain('Round 2')
    expect(badge()).toBe('2/2')
  })

  it('drops a chosen set when an uneven superset stays on the same exercise', () => {
    mount([lift(CURL, [false, false], arms), lift(PRESS, [true], arms)])
    tap(named('Set 1'))
    complete()
    expect(session().cur).toBe(0)
    expect(superset()).toContain('Round 2')
    expect(badge()).toBe('2/2')
  })

  it('is paired and parted from the card', () => {
    mount([lift(SQUAT, [false, false]), lift(CURL, [false])])
    tap(named('Set 2'))
    tap(item(openMenu('More'), 'Make superset with next'))
    expect(q('.focus-card .focus-superset-inline')).toBeTruthy()
    expect(badge()).toBe('1/2')
    tap(named('Set 2'))
    tap(named('Unpair'))
    expect(q('.focus-superset-inline')).toBeNull()
    expect(badge()).toBe('1/2')
  })
})
