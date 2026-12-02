/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Your month in openGym (v1.4.5, Solid): the year's stories for one month.
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { useWrappedUI, openMonthStory } from '../lib/wrapped-ui.ts'
import Wrapped from './Wrapped.solid.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type SolidView, type TestRoot } from '../test-mount.ts'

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
const render = (view: SolidView) => interact(() => root.render(view))
const button = (text: string) =>
  [...host.querySelectorAll('button')].find(
    (b) => b.textContent.trim() === text || b.getAttribute('aria-label') === text,
  )

beforeEach(() => {
  useUI.setState({ sheets: [] })
  useWrappedUI.setState({ year: null, month: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  document.body.innerHTML = ''
})

describe('the month as stories', () => {
  it('opens on the month, steps through its cards and closes, without marking the year as seen', () => {
    seed({ workouts: ['2026-10-02', '2026-10-09', '2026-10-16'].map((d) => W(d)) })
    interact(() => openMonthStory('2026-10'))
    render(() => <Wrapped />)
    expect($(host, '.wr-year').textContent).toBe('October 2026')
    expect(host.textContent).toContain('Your month in RepLedger')
    interact(() => requiredTestValue(button('Next card')).click())
    expect(host.textContent).toContain('Workouts this month')
    expect(S().wrapped?.opened || []).toEqual([])
    interact(() => requiredTestValue(button('Close')).click())
    expect(useWrappedUI.getState().month).toBeNull()
  })
  it('ignores a month that is not one', () => {
    interact(() => openMonthStory('october'))
    expect(useWrappedUI.getState().month).toBeNull()
  })
})
