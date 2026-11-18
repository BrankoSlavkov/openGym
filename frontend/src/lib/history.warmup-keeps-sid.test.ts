// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
import { describe, it, expect } from 'vitest'
import { makeWarmupAt, makeWorkAt } from './history.ts'

// A set turned into a warm-up is still the same set: when it was ticked stays with it.
describe("a warm-up move keeps the set's identity", () => {
  it('keeps the tick time through Make it a warm-up set, and back', () => {
    const sets = [
      { w: 60, r: 8, done: true, at: 1000 },
      { w: 60, r: 8, done: false },
    ]
    const rows = makeWarmupAt(sets, 0)
    const warm = rows.find((r) => r.warmup)
    expect(warm).toMatchObject({ at: 1000, done: true })
    const back = makeWorkAt(rows, rows.indexOf(warm))
    expect(back.find((r) => r.at === 1000)).toMatchObject({ done: true })
  })

  it('a per-side set keeps its tick time too', () => {
    const rows = [
      {
        at: 5,
        sides: { L: { w: 10, r: 8, done: true }, R: { w: 10, r: 8, done: true } },
        w: 10,
        r: 16,
        done: true,
      },
    ]
    expect(makeWarmupAt(rows, 0)[0]).toMatchObject({ at: 5, warmup: true })
  })
})
