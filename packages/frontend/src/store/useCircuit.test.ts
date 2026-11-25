import type { ActiveEntry, CircuitConfig, EntryTarget, SetRow } from '../lib/domain-types.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import { describe, expect, it, beforeEach, afterEach, vi } from 'vite-plus/test'
import { useStore } from './useStore.ts'
import { useCircuit, circuitUnitAt, restoreCircuit } from './useCircuit.ts'
import { useUI } from './useUI.ts'
import { buildCompletedWorkout } from '../lib/finish-workout.ts'
import { PREP_SEC } from '../lib/circuit.ts'

const original = useStore.getState()
const entry = (id: string, sg: string, cfg: CircuitConfig, sets: { w: number; r: number; done: boolean }[], target: Partial<EntryTarget> = {}): ActiveEntry => ({
  id,
  sg,
  target: { mode: 'reps', reps: 10, sg, sgCircuit: cfg, ...target },
  sets,
})
const rows = (n: number, extra = {}) => Array.from({ length: n }, () => ({ w: 0, r: 10, done: false, ...extra }))

function seed(cfg: CircuitConfig, entries: ActiveEntry[]) {
  useStore.setState({
    S: {
      ...original.S,
      sound: false,
      spokenCues: false,
      workouts: [],
      active: { id: 'w1', name: 'Burner', start: Date.now(), d: '2026-11-06', cur: 0, entries },
    },
  })
}

describe("the circuit player's clock", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000_000)
    useCircuit.getState().reset()
  })
  afterEach(() => {
    useCircuit.getState().reset()
    useUI.getState().stopRest()
    vi.useRealTimers()
    useStore.setState({ S: original.S })
  })

  it('finds the circuit around an entry, and nothing for a plain superset', () => {
    const cfg = { mode: 'emom' as const, every: 60, count: 4 }
    seed(cfg, [
      entry('a', 'g', cfg, rows(2)),
      entry('b', 'g', cfg, rows(2)),
      { id: 'c', sg: 'h', target: { sg: 'h' }, sets: rows(1) },
      { id: 'd', sg: 'h', target: { sg: 'h' }, sets: rows(1) },
    ])
    expect(circuitUnitAt(useStore.getState().S.active, 1)).toMatchObject({ unit: [0, 1], sg: 'g', cfg })
    expect(circuitUnitAt(useStore.getState().S.active, 2)).toBe(null)
  })

  it('writes each station into the session as the clock runs, and the result at the end', () => {
    const cfg = { mode: 'emom' as const, every: 60, count: 2 }
    seed(cfg, [entry('a', 'g', cfg, rows(1)), entry('b', 'g', cfg, rows(1))])
    useUI.getState().startRest(90)
    const c = useCircuit.getState()
    c.openAt(0)
    expect(useCircuit.getState().open).toBe(true)
    c.start()
    // one clock at a time
    expect(useUI.getState().timer).toBe(null)
    vi.setSystemTime(1_000_000 + PREP_SEC * 1000 + 20_000)
    useCircuit.getState().done() // the split of interval 1
    vi.setSystemTime(1_000_000 + PREP_SEC * 1000 + 61_000)
    useCircuit.getState().tick()
    let A = useStore.getState().S.active
    expect(requiredTestValue(requiredTestValue(A).entries[0].sets)[0]).toMatchObject({ done: true, r: 10 })
    expect(requiredTestValue(A).cur).toBe(1)
    vi.setSystemTime(1_000_000 + PREP_SEC * 1000 + 121_000)
    useCircuit.getState().tick()
    A = useStore.getState().S.active
    expect(requiredTestValue(requiredTestValue(A).entries[1].sets)[0].done).toBe(true)
    expect(requiredTestValue(A).circuits).toHaveLength(1)
    expect(requiredTestValue(requiredTestValue(A).circuits)[0]).toMatchObject({ mode: 'emom' as const, rounds: 1, ids: ['a', 'b'], ended: 'done' })
    expect(requiredTestValue(useCircuit.getState().result).rounds).toBe(1)
    // and the saved workout keeps it
    const w = buildCompletedWorkout(requiredTestValue(A), { end: Date.now() })
    expect(requiredTestValue(w.circuits)[0].mode).toBe('emom')
  })

  it('asks for the reps of the station the AMRAP cap caught, then saves them', () => {
    const cfg = { mode: 'amrap' as const, cap: 60 }
    seed(cfg, [
      entry('a', 'g', cfg, rows(1, { r: 5 }), { reps: 5 }),
      entry('b', 'g', cfg, rows(1, { r: 5 }), { reps: 5 }),
    ])
    const c = useCircuit.getState()
    c.openAt(0)
    c.start()
    vi.setSystemTime(1_000_000 + PREP_SEC * 1000)
    useCircuit.getState().tick()
    for (let k = 1; k <= 3; k++) {
      vi.setSystemTime(1_000_000 + PREP_SEC * 1000 + k * 15_000)
      useCircuit.getState().done()
    }
    vi.setSystemTime(1_000_000 + PREP_SEC * 1000 + 61_000)
    useCircuit.getState().tick()
    expect(useCircuit.getState().ask).toEqual({ m: 1 })
    useCircuit.getState().finish(3)
    const A = useStore.getState().S.active
    expect(requiredTestValue(requiredTestValue(A).circuits)[0]).toMatchObject({ rounds: 1, extra: 5 + 3 })
    expect(requiredTestValue(requiredTestValue(A).entries[1].sets).map((s) => s.r)).toEqual([5, 3])
    // nothing owed: unticked rows are gone
    expect(requiredTestValue(A).entries.every((e) => requiredTestValue(e.sets).every((s) => s.done))).toBe(true)
  })

  it('comes back after a reload where the clock is', () => {
    const cfg = { mode: 'intervals' as const, work: 20, rest: 10, rounds: 3 }
    seed(cfg, [entry('a', 'g', cfg, rows(3), { mode: 'time', sec: 20 })])
    useCircuit.getState().openAt(0)
    useCircuit.getState().start()
    const saved = localStorage.getItem('gym_circuit_v1')
    useCircuit.setState({ run: null })
    localStorage.setItem('gym_circuit_v1', requiredTestValue(saved))
    vi.setSystemTime(1_000_000 + PREP_SEC * 1000 + 45_000)
    expect(restoreCircuit()).toBe(true)
    const A = useStore.getState().S.active
    // two work intervals ran while the page was gone (0-20, 30-50 s: the second still runs)
    expect(requiredTestValue(requiredTestValue(A).entries[0].sets).filter((s) => s.done).length).toBe(1)
    expect(requiredTestValue(requiredTestValue(A).entries[0].sets)[0].sec).toBe(20)
  })

  it('a finish with the clock still going stops it and keeps what was done', () => {
    const cfg = { mode: 'circuit' as const, rounds: 3 }
    seed(cfg, [entry('a', 'g', cfg, rows(3))])
    useCircuit.getState().openAt(0)
    useCircuit.getState().start()
    useCircuit.getState().done() // go now
    vi.setSystemTime(1_000_030)
    useCircuit.getState().done() // round 1 done
    useCircuit.getState().wrapUp()
    const A = useStore.getState().S.active
    expect(requiredTestValue(requiredTestValue(A).circuits)[0]).toMatchObject({ rounds: 1, ended: 'stopped' })
    expect(requiredTestValue(requiredTestValue(A).entries[0].sets).length).toBe(1)
  })
})
