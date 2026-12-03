// @vitest-environment happy-dom
// The folded units of the list: finished, not current, not tapped open; the opened ones start over
// when the number of exercises changes.
import { describe, expect, it } from 'vite-plus/test'
import { collapsedUnits, noOpened, openedKeys, unitFinished, withUnitOpen } from './opened-units.ts'
import { entry } from './workout-hooks.test-util.ts'

const entries = [entry('a', [true]), entry('b', [true, true]), entry('c', [false]), entry('d', [])]
const units = [[0], [1], [2], [3]]

describe('opened units', () => {
  it('counts a unit finished only with every set ticked and at least one set', () => {
    expect(unitFinished(entries, [0, 1])).toBe(true)
    expect(unitFinished(entries, [1, 2])).toBe(false)
    expect(unitFinished(entries, [3])).toBe(false)
  })

  it('folds finished units except the current one and the ones opened by hand', () => {
    expect([...collapsedUnits(entries, units, 2, new Set(), true)]).toEqual(['0', '1'])
    expect([...collapsedUnits(entries, units, 0, new Set(['1']), true)]).toEqual([])
    expect([...collapsedUnits(entries, units, 2, new Set(), false)]).toEqual([])
  })

  it('opens and folds by key, and starts over for another number of exercises', () => {
    let s = withUnitOpen(noOpened(4), 4, '0', true)
    s = withUnitOpen(s, 4, '1', true)
    expect([...openedKeys(s, 4)]).toEqual(['0', '1'])
    s = withUnitOpen(s, 4, '0', false)
    expect([...openedKeys(s, 4)]).toEqual(['1'])
    expect(openedKeys(s, 5).size).toBe(0)
    expect([...withUnitOpen(s, 5, '2', true).keys]).toEqual(['2'])
  })
})
