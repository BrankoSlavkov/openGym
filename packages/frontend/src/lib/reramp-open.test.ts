import { describe, it, expect } from 'vite-plus/test'
import { rerampOpen } from './reramp-open.ts'
import type { ActiveEntry, AppState } from './domain-types.ts'

const SQUAT = '0043'
const S = { unit: 'kg', workouts: [], routines: [] } as unknown as AppState
const warm = (w: number, r: number) => ({ w, r, done: false, warmup: true, phase: 'warmup' as const })
const entry = (): ActiveEntry => ({
  id: SQUAT,
  target: { sets: 2, reps: 5 },
  sets: [warm(20, 10), warm(40, 5), warm(60, 3), { w: 110, r: 5, done: false }, { w: 110, r: 5, done: false }],
})

describe('rerampOpen', () => {
  it('moves the open warm-ups with the first work set', () => {
    const e = entry()
    rerampOpen(S, e, 3)
    const ramp = (e.sets ?? []).slice(0, 3).map((x) => x.w)
    expect(ramp).not.toEqual([20, 40, 60])
    expect(ramp.every((w) => (w ?? 0) < 110)).toBe(true)
  })
  it('leaves the rows alone for a warm-up, a later work set or a hold', () => {
    for (const [e, i] of [
      [entry(), 1],
      [entry(), 4],
      [{ ...entry(), target: { sets: 2, mode: 'time' as const } }, 3],
    ] as const) {
      const before = structuredClone(e.sets)
      rerampOpen(S, e, i)
      expect(e.sets).toEqual(before)
    }
  })
})
