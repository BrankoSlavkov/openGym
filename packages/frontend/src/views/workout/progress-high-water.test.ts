// @vitest-environment happy-dom
// The high-water marks: ticked sets per exercise, lowered when a set is removed, never raised here.
import { describe, expect, it } from 'vite-plus/test'
import { doneCounts, lowerMarksForRemovedSets, setCounts } from './progress-high-water.ts'
import { entry } from './workout-hooks.test-util.ts'

describe('progress high water', () => {
  it('counts ticked sets and set rows per entry', () => {
    const es = [entry('a', [true, false, true]), entry('b', []), { id: 'c' }]
    expect(doneCounts(es)).toEqual([2, 0, 0])
    expect(setCounts(es)).toEqual([3, 0, 0])
  })

  it('brings a mark down to what is ticked when a set is removed', () => {
    const marks = [3, 1]
    const es = [entry('a', [true, true]), entry('b', [true])]
    lowerMarksForRemovedSets(marks, [3, 1], [2, 1], es)
    expect(marks).toEqual([2, 1])
  })

  it('leaves the marks alone when sets are added or the number of exercises changed', () => {
    const marks = [3, 1]
    lowerMarksForRemovedSets(marks, [3, 1], [4, 1], [entry('a', [false, false, false, false]), entry('b', [true])])
    expect(marks).toEqual([3, 1])
    lowerMarksForRemovedSets(marks, [3, 1], [1], [entry('a', [false])])
    expect(marks).toEqual([3, 1])
  })
})
