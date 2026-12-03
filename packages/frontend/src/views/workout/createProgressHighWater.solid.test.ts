// @vitest-environment happy-dom
// createProgressHighWater: the marks start at the ticked sets, come down when a set is removed,
// and start over when the number of exercises changes.
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { createSignal, flush } from 'solid-js'
import type { ActiveEntry } from '../../lib/domain-types.ts'
import type { Box } from './box.ts'
import { createProgressHighWater } from './createProgressHighWater.solid.ts'
import { mountPrimitive } from './primitive.test-util.ts'
import { entry } from './workout-hooks.test-util.ts'

let unmount = () => {}
afterEach(() => unmount())

describe('createProgressHighWater', () => {
  it('follows removed sets down, keeps raised marks, and re-baselines on a new length', () => {
    const [entries, setEntries] = createSignal<ActiveEntry[]>([entry('a', [true, true, false]), entry('b', [true])])
    let marks!: Box<number[]>
    unmount = mountPrimitive(() => {
      marks = createProgressHighWater(entries)
    })
    expect(marks.current).toEqual([2, 1])
    flush()
    marks.current[0] = 3 // a tick the screen counted (set-toggle.ts)
    setEntries([entry('a', [true, true, false, false]), entry('b', [true])])
    flush()
    expect(marks.current).toEqual([3, 1])
    setEntries([entry('a', [true, false, false]), entry('b', [true])])
    flush()
    expect(marks.current).toEqual([1, 1])
    setEntries([entry('b', [true])])
    flush()
    expect(marks.current).toEqual([1])
  })
})
