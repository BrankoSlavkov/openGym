import { requiredTestValue } from '../test-required.ts'
// Away from the gym (1.4.5): starter plans for no kit, dumbbells, bands and a hotel room.
import { describe, expect, it } from 'vite-plus/test'
import { AWAY_PLANS, buildStarterPlan, starterPlanOptions } from './starter.ts'
import { EXIDX } from './exercises.ts'
import { eqAvailable } from './equipment.ts'

const NEEDS: Record<string, string[]> = { 'home-bw': [], hotel: [], dumbbells: ['dumbbell'], bands: ['band'] }

describe('away-from-the-gym starter plans', () => {
  it('are offered, every exercise is in the catalogue', () => {
    const ids = starterPlanOptions().map((o) => o.id)
    for (const id of AWAY_PLANS) {
      expect(ids).toContain(id)
      for (const r of requiredTestValue(buildStarterPlan(id)).routines) for (const e of r.ex) expect(EXIDX[e.id], e.id).toBeTruthy()
    }
  })
  it('need nothing but their own kit: no bench, no bar, nothing swapped when fitted to it', () => {
    for (const id of AWAY_PLANS) {
      const plan = buildStarterPlan(id, NEEDS[id])
      expect(requiredTestValue(plan).fit, id).toEqual({ swapped: 0, dropped: 0 })
      for (const r of requiredTestValue(plan).routines)
        for (const e of r.ex) expect(eqAvailable(NEEDS[id], EXIDX[e.id]), EXIDX[e.id].n).toBe(true)
    }
  })
  it('plans holds as timed sets', () => {
    const plank = requiredTestValue(buildStarterPlan('hotel')).routines[0].ex.find((e) => e.id === '0463')
    expect(plank).toMatchObject({ mode: 'time' as const, sec: 45 })
  })
})
