// @vitest-environment happy-dom
// createCircuitAutoOpen: checked as the screen mounts and again for another workout.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createSignal, flush } from 'solid-js'
import type { ActiveEntry } from '../../lib/domain-types.ts'
import { useCircuit } from '../../store/useCircuit.ts'
import { createCircuitAutoOpen } from './createCircuitAutoOpen.solid.ts'
import { mountPrimitive } from './primitive.test-util.ts'
import { entry, startSession } from './workout-hooks.test-util.ts'

const member = (id: string): ActiveEntry => {
  const e = entry(id, [false], { sg: 'c1' })
  return { ...e, target: { ...e.target, sg: 'c1', sgCircuit: { mode: 'amrap', cap: 600 } } }
}
const openAt = vi.fn(() => true)
let unmount = () => {}
beforeEach(() => {
  openAt.mockClear()
  useCircuit.setState({ run: null, openAt })
})
afterEach(() => unmount())

describe('createCircuitAutoOpen', () => {
  it('opens on mount, and again only for another workout', () => {
    startSession([member('a'), member('b')], { id: 'solid-c1' })
    const [id, setId] = createSignal('solid-c1')
    unmount = mountPrimitive(() => createCircuitAutoOpen(id))
    expect(openAt).toHaveBeenCalledTimes(1)
    startSession([member('a'), member('b')], { id: 'solid-c2' })
    setId('solid-c2')
    flush()
    expect(openAt).toHaveBeenCalledTimes(2)
  })
})
