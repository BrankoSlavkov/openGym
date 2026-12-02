// The sets looked at in Focus, across a change of epoch (an exercise moved, added or swapped).
import { describe, expect, it } from 'vite-plus/test'
import { noPointers, shownSetIndex, withoutPointer, withPointer } from './focus-pointers.ts'

const entry = (done: boolean[]) => ({ id: 'x', sets: done.map((d) => ({ done: d })) })

describe('Focus set pointers', () => {
  it('show the set looked at, else the next one to do, else the last', () => {
    const state = withPointer(noPointers(1), 1, 0, 2)
    expect(shownSetIndex(state, 1, 0, entry([true, false, false]))).toBe(2)
    expect(shownSetIndex(state, 1, 1, entry([true, false, false]))).toBe(1)
    expect(shownSetIndex(state, 1, 1, entry([true, true]))).toBe(1)
    expect(shownSetIndex(state, 1, 0, entry([false, false]))).toBe(1)
  })

  it('count for nothing under another epoch, and are not carried into it', () => {
    const old = withPointer(noPointers(1), 1, 0, 2)
    expect(shownSetIndex(old, 2, 0, entry([false, false, false]))).toBe(0)
    expect([...withPointer(old, 2, 1, 1).pointers]).toEqual([[1, 1]])
  })

  it('are all dropped when one is cleared from another epoch (a hold that outlived a move)', () => {
    const now = withPointer(noPointers(2), 2, 0, 2)
    expect(withoutPointer(now, 1, 1)).toEqual(noPointers(1))
    expect(withoutPointer(now, 1, undefined)).toEqual(noPointers(1))
  })

  it('stay the same object when there is nothing to clear', () => {
    const state = withPointer(noPointers(1), 1, 0, 2)
    expect(withoutPointer(state, 1, 1)).toBe(state)
    expect(withoutPointer(state, 1, undefined)).toBe(state)
    expect(withoutPointer(state, 1, 0).pointers.size).toBe(0)
  })
})
