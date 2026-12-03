// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import type { ExerciseChip } from '../../lib/exercise-chips.ts'
import type { ActiveSession } from '../../lib/domain-types.ts'
import { pickChip, type PickChipCtx } from './pick-chip.ts'

const chip = (unit: number[], key = unit.join('-')) => ({ key, unit }) as unknown as ExerciseChip

function ctx(over: Partial<PickChipCtx> = {}) {
  const active = { cur: 0 } as ActiveSession
  const c: PickChipCtx = {
    listMode: false,
    cur: 0,
    collapsed: new Set(),
    setVisibleExercise: vi.fn(),
    setUnitOpen: vi.fn(),
    scrollToUnit: vi.fn() as unknown as PickChipCtx['scrollToUnit'],
    listRef: { current: null },
    update: (fn) => fn({ active } as never),
    ...over,
  }
  return { c, active }
}

afterEach(() => vi.useRealTimers())

describe('pickChip', () => {
  it('Cards and Focus: the tapped unit becomes current', () => {
    const { c, active } = ctx()
    pickChip(c, chip([2, 3]))
    expect(active.cur).toBe(2)
  })

  it('leaves the marker alone when the tapped unit is already current', () => {
    const { c, active } = ctx({ cur: 3 })
    active.cur = 3
    pickChip(c, chip([2, 3]))
    expect(active.cur).toBe(3)
  })

  it('the list: lights the unit up, opens it when folded and scrolls to it, the marker stays', () => {
    vi.useFakeTimers()
    const raf = window.requestAnimationFrame
    ;(window as { requestAnimationFrame?: unknown }).requestAnimationFrame = undefined
    try {
      const { c, active } = ctx({ listMode: true, collapsed: new Set(['1']) })
      pickChip(c, chip([1]))
      expect(c.setVisibleExercise).toHaveBeenCalledWith(1)
      expect(c.setUnitOpen).toHaveBeenCalledWith('1', true)
      expect(c.scrollToUnit).not.toHaveBeenCalled()
      vi.runAllTimers()
      expect(c.scrollToUnit).toHaveBeenCalledWith(undefined, true)
      expect(active.cur).toBe(0)
    } finally {
      window.requestAnimationFrame = raf
    }
  })
})
