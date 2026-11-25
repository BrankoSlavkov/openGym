import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Your month in openGym (v1.4.5): the year's stories for one month, and the Daily form card.
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createRoot, type Root } from 'react-dom/client'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { useWrappedUI, openMonthStory } from '../lib/wrapped-ui.ts'
import Wrapped from './Wrapped.tsx'
import DailyFormCard from './DailyFormCard.tsx'
import { $ } from '../test-dom.test-util.ts'

vi.mock('../router/hooks.tsx', () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: '/home', search: '' }),
}))

const clone = (v: Pick<ProfileState,"week"|"rotation"|"unit"|"restSec"|"restPauseSec"|"sound"|"soundOnSilent"|"timerFlash"|"timedSetOvertime"|"keepAwake"|"theme"|"accent"|"body"|"targetW"|"rateGoal"|"bodyweight"|"routines"|"dayPlan"|"dayNotes"|"dayForm"|"measurements"|"measurementEnabled"|"customMeasurements"|"measureUnit"|"queue"|"scheduleMode"|"programmes"|"programme"|"exWeights"|"workouts"|"active"|"customEx"|"gifSize"|"heatmapMetric"|"volumeWarmups"|"volumeBodyweight"|"workoutView"|"collapseCompleted"|"exerciseView"|"wc"|"hints"|"reminder"|"effort"|"equipProfiles"|"activeEquipId"|"equipFilterOn"|"exNotes"|"exAliases"|"exShownName"|"favEx"|"weekStart"|"wdec"|"speedUnit"|"barWeights"|"plates"|"loadKind"|"dbLoad"|"dumbbells"|"stackWeights"|"exUnit"|"showWeightCard"|"weighIn"|"connStatus"|"shareMap"|"shareHide"|"connLocal"|"startFrom"|"warmupAuto"|"lastFrom"|"progDefault"|"logRef"|"balanceTemplate"|"balanceOverrides">) => JSON.parse(JSON.stringify(v))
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
let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
const seed = (over: { workouts: { id: string; d: string; start: number; end: number; name: string; routineIds: string[]; entries: { id: string; sets: { w: number; r: number; done: boolean }[] }[]; prs: never[] }[]|{ id: string; d: string; start: number; end: number; name: string; routineIds: string[]; entries: { id: string; sets: { w: number; r: number; done: boolean }[] }[]; prs: never[] }[]; dailyForm?: boolean; dayForm?: { [k: string]: { energy: number; _ts: number } }|{ '2026-10-02': { energy: number; _ts: number } } }) => {
  const st = clone(DEF)
  Object.assign(st, over)
  useStore.setState({ S: st, user: null })
}
const S = () => useStore.getState().S
const render = (el: React.JSX.Element) => act(() => root.render(el))
const button = (text: string) =>
  [...host.querySelectorAll('button')].find(
    (b) => b.textContent.trim() === text || b.getAttribute('aria-label') === text,
  )

beforeEach(() => {
  globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
  useUI.setState({ sheets: [] })
  useWrappedUI.setState({ year: null, month: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
  document.body.innerHTML = ''
})

describe('the month as stories', () => {
  it('opens on the month, steps through its cards and closes, without marking the year as seen', () => {
    seed({ workouts: ['2026-10-02', '2026-10-09', '2026-10-16'].map((d) => W(d)) })
    void act(() => openMonthStory('2026-10'))
    void render(<Wrapped />)
    expect($(host, '.wr-year').textContent).toBe('October 2026')
    expect(host.textContent).toContain('Your month in openGym')
    void act(() => requiredTestValue(button('Next card')).click())
    expect(host.textContent).toContain('Workouts this month')
    expect(S().wrapped?.opened || []).toEqual([])
    void act(() => requiredTestValue(button('Close')).click())
    expect(useWrappedUI.getState().month).toBeNull()
  })
  it('ignores a month that is not one', () => {
    void act(() => openMonthStory('october'))
    expect(useWrappedUI.getState().month).toBeNull()
  })
})

describe('Stats: the Daily form card', () => {
  const Card = () => <DailyFormCard S={useStore((s) => s.S)} />
  it('asks once whether to switch the check-in on, and remembers the answer', () => {
    seed({ workouts: ['2026-10-02', '2026-10-09', '2026-10-16'].map((d) => W(d)) })
    void render(<Card />)
    expect(host.textContent).toContain('Check in before workouts?')
    void act(() => requiredTestValue(button('Not for me')).click())
    expect(S().dailyForm).toBe(false)
    void render(<Card key="2" />)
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
    void render(<Card />)
    const ins = host.querySelector<HTMLElement>('[data-insights]')
    expect(ins).not.toBeNull()
    expect(requiredTestValue(ins).textContent).toContain('When your energy is 4 or 5')
    expect(requiredTestValue(ins).textContent).toMatch(/\d+ vs \d+ workouts/)
    expect(host.textContent).toContain('Patterns, not proof.')
  })
  it('says how far it is from the first insight', () => {
    seed({ dailyForm: true, workouts: [W('2026-10-02')], dayForm: { '2026-10-02': { energy: 4, _ts: 1 } } })
    void render(<Card />)
    expect(host.textContent).toMatch(/Insights show up once there is enough to compare/)
  })
})
