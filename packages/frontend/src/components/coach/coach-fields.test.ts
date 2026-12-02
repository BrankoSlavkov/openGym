// @vitest-environment happy-dom
// The Coach's screens keep what they worked out until a field in COACH_FIELDS changes. A field a
// calculation reads that its list leaves out would leave an old figure, or a suggestion shown as
// still fitting, on screen: every calculation runs here over a profile that records its reads.
import { describe, expect, it } from 'vite-plus/test'
import { changeTitle, changeValues, markStale, planHash, type CoachProposalLike } from '../../lib/coach.ts'
import { adaptFor, markAdaptStale } from '../../lib/coach-adapt.ts'
import { insightsFor, sessionInsights } from '../../lib/coach-insights.ts'
import { buildDemoState } from '../../lib/demoSeed.ts'
import { DEF, type ProfileState } from '../../store/useStore.ts'
import { actionCards } from '../coach-actions/coach-actions-core.ts'
import { COACH_FIELDS } from './coach-fields.ts'

const demo = (): ProfileState => Object.assign(structuredClone(DEF), buildDemoState())
const VARIANTS: Partial<ProfileState>[] = [
  {},
  { volumeBodyweight: true, volumeWarmups: true, unit: 'lb', targetW: 80 },
  { workouts: [], bodyweight: [] },
]

const routine = demo().routines[0]
const ex = routine?.ex[0]
const target = { routineId: routine?.id, exId: ex?.id }
const change = (type: string, over: object = {}) => ({ id: type, type, target, before: 1, after: 2, why: '', ...over })
const proposal: CoachProposalLike = {
  planHash: 'other',
  changes: [
    ...['sets', 'reps', 'repsMin', 'sec', 'inc', 'exercise-prog', 'routine-prog', 'rename-routine', 'warmup'].map((x) =>
      change(x),
    ),
    change('week', { target: { weekday: 1 }, before: ['x'], after: [routine?.id] }),
    change('programme', { target: { programmeId: 'p' }, after: { name: 'P', weeks: [] } }),
    change('add-exercise', { after: { id: ex?.id } }),
    change('swap-exercise', { after: { id: ex?.id } }),
  ],
}
const running = {
  id: 'a',
  cur: 0,
  entries: [{ id: ex?.id ?? '', target: {}, sets: [{ w: 1, r: 1, done: false }] }],
}
const adapt = {
  kind: 'adapt',
  activeId: 'a',
  changes: ['swap', 'sets', 'add', 'move', 'rest'].map((type) => ({
    id: type,
    type,
    entry: 0,
    exId: ex?.id,
    to: ex?.id,
  })),
}

const CALCULATIONS: Record<keyof typeof COACH_FIELDS, (S: ProfileState) => unknown> = {
  plan: (S) => [
    planHash(S),
    markStale(proposal, S),
    proposal.changes?.map((c) => [changeTitle(c, S), changeValues(c, S)]),
    actionCards(
      [
        { type: 'start', routineId: routine?.id },
        { type: 'show', exId: ex?.id },
      ],
      S,
    ),
  ],
  insights: (S) => [
    insightsFor(S),
    insightsFor(S, { from: '2020-01-01', to: '2999-01-01' }),
    sessionInsights(S, (S.workouts || []).at(-1)),
    S.unit,
  ],
  adapt: (S) => [adaptFor(S, adapt), markAdaptStale(S, adapt)],
}

describe('COACH_FIELDS names every field its calculation reads', () => {
  it.each(Object.keys(CALCULATIONS) as (keyof typeof COACH_FIELDS)[])('%s', (name) => {
    const read = new Set<PropertyKey>()
    for (const variant of VARIANTS) {
      const S = new Proxy(Object.assign(demo(), { active: running }, variant), {
        get: (profile, key) => {
          read.add(key)
          return Reflect.get(profile, key)
        },
      })
      CALCULATIONS[name](S as ProfileState)
    }
    expect(read.size).toBeGreaterThan(0)
    const listed: readonly PropertyKey[] = COACH_FIELDS[name]
    expect([...read].filter((key) => !listed.includes(key))).toEqual([])
  })
})
