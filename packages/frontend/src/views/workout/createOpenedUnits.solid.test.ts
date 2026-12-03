// @vitest-environment happy-dom
// createOpenedUnits: finished units fold as the session changes, a tap opens one again, and a
// different number of exercises starts over.
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { createSignal, flush } from 'solid-js'
import type { ActiveEntry } from '../../lib/domain-types.ts'
import { createOpenedUnits } from './createOpenedUnits.solid.ts'
import { mountPrimitive } from './primitive.test-util.ts'
import { entry } from './workout-hooks.test-util.ts'

let unmount = () => {}
afterEach(() => unmount())

describe('createOpenedUnits', () => {
  it('folds, opens and starts over', () => {
    const [entries, setEntries] = createSignal<ActiveEntry[]>([entry('a', [false]), entry('b', [false])])
    const [cur, setCur] = createSignal(0)
    let u!: ReturnType<typeof createOpenedUnits>
    unmount = mountPrimitive(() => {
      u = createOpenedUnits({ entries, units: () => entries().map((_, i) => [i]), cur, collapseOn: () => true })
    })
    expect([...u.collapsed()]).toEqual([])
    setEntries([entry('a', [true]), entry('b', [false])])
    setCur(1)
    flush()
    expect([...u.collapsed()]).toEqual(['0'])
    expect(u.finished([0])).toBe(true)
    u.setUnitOpen('0', true)
    flush()
    expect([...u.collapsed()]).toEqual([])
    expect([...u.opened()]).toEqual(['0'])
    setEntries([entry('a', [true]), entry('b', [false]), entry('c', [false])])
    flush()
    expect([...u.opened()]).toEqual([])
    expect([...u.collapsed()]).toEqual(['0'])
  })
})
