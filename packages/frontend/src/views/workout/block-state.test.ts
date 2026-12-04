import { describe, expect, it } from 'vite-plus/test'
import type { AppState } from '../../lib/domain-types.ts'
import { sameBlockState } from './block-state.ts'

const state = (): AppState => ({
  active: {
    cur: 0,
    entries: [
      { id: 'a', sets: [{ done: false }] },
      { id: 'b', sets: [{ done: false }] },
    ],
  },
})

describe('sameBlockState', () => {
  it('only invalidates the block whose rows changed when a set is logged', () => {
    const before = state()
    const after = state()
    Object.assign(after.active!.entries[0]!.sets![0]!, { done: true, at: 123 })
    Object.assign(after.active!.entries[0]!, { topW: 40 })
    Object.assign(after, { _ts: 123, edited: {} })
    expect(sameBlockState(before, after, 0)).toBe(false)
    expect(sameBlockState(before, after, 1)).toBe(true)
  })

  it('invalidates even unchanged rows when their session, neighbours or settings change', () => {
    const before = state()
    const reordered = state()
    reordered.active!.entries.reverse()
    const otherRest = state()
    otherRest.active!.entries[0]!.target = { restSec: 30 }
    const moved = state()
    moved.active!.cur = 1
    for (const next of [reordered, otherRest, moved, { ...before, unit: 'lb' as const }, { ...before, active: null }]) {
      expect(sameBlockState(before, next, 1)).toBe(false)
    }
  })
})
