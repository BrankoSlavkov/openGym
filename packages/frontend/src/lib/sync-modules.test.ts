import { requiredTestValue } from '../test-required.ts'
/* Settings → Modules (lib/modules.js) syncs per module: two devices that each switch a different
   module keep both, and the server stamps a writer that does not stamp per module too. */
import { describe, expect, it } from 'vite-plus/test'
import { mergeStates, stampEdits } from './sync-merge.ts'
import { stampPut } from '../../../api/sync-stamps.ts'

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))

describe('modules sync per module', () => {
  it('the later switch of the same module wins, back on included', () => {
    const base = {
      _ts: 100,
      unit: 'kg' as const,
      workouts: [] as import('./domain-types.ts').Workout[],
      routines: [] as import('./domain-types.ts').Routine[],
      modules: { body: false },
      edited: { 'modules.body': 100 },
    }
    const a = clone(base)
    a.modules = { body: true }
    a._ts = 150
    stampEdits(base, a, 400)
    const b: import('./domain-types.ts').AppState = clone(base)
    b.modules = { body: false, coach: false }
    b._ts = 500
    stampEdits(base, b, 300)
    const out = mergeStates(a, b)
    expect(requiredTestValue(out.modules).body).toBe(true)
    expect(requiredTestValue(out.modules).coach).toBe(false)
  })

  it('the API stamps each module on its own', () => {
    const before = {
      _ts: 10,
      modules: { body: true, coach: true },
      edited: { 'modules.body': 10, 'modules.coach': 10 },
    }
    const after = structuredClone(before)
    after.modules.body = false
    stampPut(before, after, { overRead: true, now: 100 })
    expect(after.edited['modules.body']).toBe(100)
    expect(after.edited['modules.coach']).toBe(10)
  })
})
