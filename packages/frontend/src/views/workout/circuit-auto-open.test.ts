// @vitest-environment happy-dom
// circuitAutoOpen: a workout that is one circuit opens its player once, before any set.
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { ActiveEntry } from '../../lib/domain-types.ts'
import { useCircuit } from '../../store/useCircuit.ts'
import { circuitAutoOpen } from './circuit-auto-open.ts'
import { entry, startSession } from './workout-hooks.test-util.ts'

const member = (id: string, done: boolean): ActiveEntry => {
  const e = entry(id, [done], { sg: 'c1' })
  return { ...e, target: { ...e.target, sg: 'c1', sgCircuit: { mode: 'amrap', cap: 600 } } }
}
const circuit = (done = false) => [member('burpee', done), member('squat', false)]
const openAt = vi.fn(() => true)

beforeEach(() => {
  openAt.mockClear()
  useCircuit.setState({ run: null, openAt })
})

describe('circuitAutoOpen', () => {
  it('opens a one-circuit workout on its player once', () => {
    startSession(circuit(), { id: 'c-once' })
    circuitAutoOpen()
    circuitAutoOpen()
    expect(openAt.mock.calls).toEqual([[0]])
  })

  it('leaves it closed once a set is ticked, for a past workout, or for more than one unit', () => {
    startSession(circuit(true), { id: 'c-ticked' })
    circuitAutoOpen()
    startSession(circuit(), { id: 'c-edit', editingWorkoutId: 'w1' })
    circuitAutoOpen()
    startSession([entry('a', [false]), entry('b', [false])], { id: 'c-plain' })
    circuitAutoOpen()
    expect(openAt).not.toHaveBeenCalled()
  })

  it('does not open over a circuit already running', () => {
    useCircuit.setState({ run: {} as never })
    startSession(circuit(), { id: 'c-running' })
    circuitAutoOpen()
    expect(openAt).not.toHaveBeenCalled()
  })
})
