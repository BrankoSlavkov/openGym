/** @jsxImportSource @solidjs/web */
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The Daily form card (v1.4.5). Your month as stories is MonthStory.solid.test.tsx.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import DailyFormCard from './DailyFormCard.solid.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const clone = (
  v: Pick<
    ProfileState,
    | 'week'
    | 'rotation'
    | 'unit'
    | 'restSec'
    | 'restPauseSec'
    | 'sound'
    | 'soundOnSilent'
    | 'timerFlash'
    | 'timedSetOvertime'
    | 'keepAwake'
    | 'theme'
    | 'accent'
    | 'body'
    | 'targetW'
    | 'rateGoal'
    | 'bodyweight'
    | 'routines'
    | 'dayPlan'
    | 'dayNotes'
    | 'dayForm'
    | 'measurements'
    | 'measurementEnabled'
    | 'customMeasurements'
    | 'measureUnit'
    | 'queue'
    | 'scheduleMode'
    | 'programmes'
    | 'programme'
    | 'exWeights'
    | 'workouts'
    | 'active'
    | 'customEx'
    | 'gifSize'
    | 'heatmapMetric'
    | 'volumeWarmups'
    | 'volumeBodyweight'
    | 'workoutView'
    | 'collapseCompleted'
    | 'exerciseView'
    | 'wc'
    | 'hints'
    | 'reminder'
    | 'effort'
    | 'equipProfiles'
    | 'activeEquipId'
    | 'equipFilterOn'
    | 'exNotes'
    | 'exAliases'
    | 'exShownName'
    | 'favEx'
    | 'weekStart'
    | 'wdec'
    | 'speedUnit'
    | 'barWeights'
    | 'plates'
    | 'loadKind'
    | 'dbLoad'
    | 'dumbbells'
    | 'stackWeights'
    | 'exUnit'
    | 'showWeightCard'
    | 'weighIn'
    | 'connStatus'
    | 'shareMap'
    | 'shareHide'
    | 'connLocal'
    | 'startFrom'
    | 'warmupAuto'
    | 'lastFrom'
    | 'progDefault'
    | 'logRef'
    | 'balanceTemplate'
    | 'balanceOverrides'
  >,
) => JSON.parse(JSON.stringify(v))
const W = (d: string, w = 60) => {
  const start = new Date(d + 'T18:00:00').getTime()
  return {
    id: d,
    d,
    start,
    end: start + 50 * 60000,
    name: 'Push',
    routineIds: ['A'],
    entries: [
      {
        id: '0025',
        sets: [
          { w, r: 8, done: true },
          { w, r: 8, done: true },
        ],
      },
    ],
    prs: [],
  }
}
let host: HTMLElementTagNameMap['div'], root: TestRoot
const seed = (over: {
  workouts:
    | {
        id: string
        d: string
        start: number
        end: number
        name: string
        routineIds: string[]
        entries: { id: string; sets: { w: number; r: number; done: boolean }[] }[]
        prs: never[]
      }[]
    | {
        id: string
        d: string
        start: number
        end: number
        name: string
        routineIds: string[]
        entries: { id: string; sets: { w: number; r: number; done: boolean }[] }[]
        prs: never[]
      }[]
  dailyForm?: boolean
  dayForm?: { [k: string]: { energy: number; _ts: number } } | { '2026-10-02': { energy: number; _ts: number } }
}) => {
  const st = clone(DEF)
  Object.assign(st, over)
  useStore.setState({ S: st, user: null })
}
const S = () => useStore.getState().S
function Card() {
  const st = useStore.select((s) => s.S)
  return <DailyFormCard S={st()} />
}
const render = () => interact(() => root.render(() => <Card />))
const button = (text: string) =>
  [...host.querySelectorAll('button')].find(
    (b) => b.textContent.trim() === text || b.getAttribute('aria-label') === text,
  )

beforeEach(() => {
  useUI.setState({ sheets: [] })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  document.body.innerHTML = ''
})

describe('Stats: the Daily form card', () => {
  it('asks once whether to switch the check-in on, and remembers the answer', () => {
    seed({ workouts: ['2026-10-02', '2026-10-09', '2026-10-16'].map((d) => W(d)) })
    render()
    expect(host.textContent).toContain('Check in before workouts?')
    interact(() => requiredTestValue(button('Not for me')).click())
    expect(S().dailyForm).toBe(false)
    render()
    expect(host.querySelector<HTMLElement>('[data-daily-form]')).toBeNull()
  })
  it('shows a pattern with both counts once there is enough data, and how sure it is', () => {
    const days: Array<string> = []
    for (let i = 0; i < 20; i++) {
      const d = new Date(2026, 8, 1 + i * 2, 12)
      days.push(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      )
    }
    seed({
      dailyForm: true,
      workouts: days.map((d, i) => W(d, i % 2 ? 90 : 100)),
      dayForm: Object.fromEntries(days.map((d, i) => [d, { energy: i % 2 ? 2 : 5, _ts: 1 }])),
    })
    render()
    const ins = host.querySelector<HTMLElement>('[data-insights]')
    expect(ins).not.toBeNull()
    expect(requiredTestValue(ins).textContent).toContain('When your energy is 4 or 5')
    expect(requiredTestValue(ins).textContent).toMatch(/\d+ vs \d+ workouts/)
    expect(host.textContent).toContain('Patterns, not proof.')
  })
  it('says how far it is from the first insight', () => {
    seed({ dailyForm: true, workouts: [W('2026-10-02')], dayForm: { '2026-10-02': { energy: 4, _ts: 1 } } })
    render()
    expect(host.textContent).toMatch(/Insights show up once there is enough to compare/)
  })
})
