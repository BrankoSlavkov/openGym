import { requiredTestValue } from '../test-required.ts'
import type { AppState } from './domain-types.ts'
import { describe, it, expect } from 'vite-plus/test'
import {
  readActivity,
  activitiesOf,
  withActivity,
  activityTotals,
  activityStimuli,
  activityLine,
} from './activities.ts'
import { streakInfo } from './streak.ts'
import { fatigueOf } from './recovery.ts'

const at = (iso: string, h = 18) => new Date(`${iso}T${String(h).padStart(2, '0')}:00:00`).getTime()

describe('activities: the stored entry', () => {
  it('keeps a manually logged walk as Walking when read back', () => {
    const activities = withActivity({}, 'morning-walk', { d: '2026-11-18', sport: 'walk', min: 30 })
    const [walk] = activitiesOf({ activities })
    expect(walk).toMatchObject({ sport: 'walk', min: 30 })
    expect(activityLine(walk)).toBe('Walking · 30 min')
  })
  it('reads a clean entry, an old source mark as a plain entry, and drops broken ones', () => {
    for (const src of ['hc', 'ah', 'import', 'or', 'manual'])
      expect(readActivity({ d: '2026-11-02', sport: 'run', min: 42.4, km: 8.123, src })).toEqual({
        d: '2026-11-02',
        sport: 'run',
        min: 42,
        km: 8.12,
      })
    expect(requiredTestValue(readActivity({ d: '2026-11-02', sport: 'quidditch', min: 30 })).sport).toBe('other')
    expect(readActivity({ d: '2026-11-02', sport: 'run', min: 0 })).toBe(null)
    expect(readActivity({ d: 'yesterday', sport: 'run', min: 30 })).toBe(null)
    expect(readActivity({ _ts: 5 })).toBe(null)
  })
  it('a removal is a stamped empty entry, so it syncs and stays gone', () => {
    let map = withActivity({}, 'a1', { d: '2026-11-02', sport: 'football', min: 90 }, 10)
    expect(activitiesOf({ activities: map })).toHaveLength(1)
    map = withActivity(map, 'a1', null, 20)
    expect(map.a1).toEqual({ _ts: 20 })
    expect(activitiesOf({ activities: map })).toEqual([])
  })
  it('adds up a month', () => {
    const S = {
      activities: {
        a: { d: '2026-10-03', sport: 'run', min: 40, km: 8 },
        b: { d: '2026-10-10', sport: 'run', min: 50, km: 10.5 },
        c: { d: '2026-10-10', sport: 'racket', min: 60 },
        d: { d: '2026-09-30', sport: 'run', min: 30 },
      },
    } satisfies AppState
    const tot = activityTotals(S, '2026-10-01', '2026-10-31')
    expect(tot).toMatchObject({ n: 3, min: 150, km: 18.5, days: 2 })
    expect(tot.sports[0]).toMatchObject({ sport: 'run', n: 2, min: 90 })
    expect(activityLine({ d: '2026-10-10', sport: 'run', min: 42, km: 8.1 })).toBe('Run · 42 min · 8.1 km')
  })
})

describe('activities: the week streak', () => {
  const S = {
    workouts: [{ id: 'w', d: '2026-10-19', entries: [] as import('./domain-types.ts').WorkoutEntry[] }],
    activities: { a: { d: '2026-10-28', sport: 'football', min: 90 } },
  } satisfies AppState
  it('counts only when the profile opted in', () => {
    expect(streakInfo(S, '2026-10-30').current).toBe(1)
    expect(streakInfo({ ...S, activityStreak: true }, '2026-10-30').current).toBe(2)
  })
  it('a removed activity counts for nothing', () => {
    expect(streakInfo({ ...S, activityStreak: true, activities: { a: { _ts: 3 } } }, '2026-10-30').current).toBe(1)
  })
})

describe('activities: the recovery model', () => {
  it('football tires the legs and leaves the arms alone', () => {
    const now = at('2026-11-02', 21)
    const S = { activities: { a: { d: '2026-11-02', sport: 'football', min: 90, at: at('2026-11-02', 18) } } } satisfies AppState
    const f = fatigueOf([], now, { activities: activityStimuli(S, now) })
    expect(f.quadriceps).toBeGreaterThan(0.4)
    expect(f.hamstring).toBeGreaterThan(0.4)
    expect(f.biceps).toBe(0)
    // nothing without activities, and nothing once switched off
    expect(fatigueOf([], now).quadriceps).toBe(0)
    expect(activityStimuli({ ...S, activityRecovery: false }, now)).toEqual([])
  })
  it('fades with time and never counts the future', () => {
    const S = { activities: { a: { d: '2026-11-02', sport: 'run', min: 45, at: at('2026-11-02', 7) } } } satisfies AppState
    const soon = at('2026-11-02', 9),
      later = at('2026-11-05', 9)
    const a = fatigueOf([], soon, { activities: activityStimuli(S, soon) }).calves
    const b = fatigueOf([], later, { activities: activityStimuli(S, later) }).calves
    expect(a).toBeGreaterThan(b)
    expect(activityStimuli(S, at('2026-11-01'))).toEqual([])
  })
})
