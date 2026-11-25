import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The Stats redesign: half the page, nothing lost. The streak once, Challenges folded, three
// recent workouts, the pages behind Stats as one list; one Muscles card where there were three
// lists of sets per muscle (Completed / Planned, the target range, the plan as a tick); exercise
// progress with a chart menu and a day a row; strength levels five at a time; effort with a calm
// headline, harder up in words, and the RIR spread as one stacked bar.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { MUSCLES, loadOfWeeklyPlan } from '../lib/muscles.ts'
import { TARGET_MUSCLES, DEFAULT_TARGETS } from '../lib/muscle-targets.ts'
import { buildDemoState } from '../lib/demoSeed.ts'
import { DEF, type ProfileState } from '../store/useStore.ts'
import Stats from './Stats.tsx'
import { pickFrom, pickerOptions } from './stats-pick.test-util.ts'
import type { AppState } from '../lib/domain-types.ts'

const mocks = vi.hoisted(() => ({ S: null as import('../lib/domain-types.ts').AppState | null, nav: vi.fn(), charts: [] as import('../components/LineChart.tsx').LineChartProps[], maps: [] as Parameters<typeof import('../components/BodyMap.tsx').default>[0][], history: vi.fn() }))
vi.mock('../store/useStore.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../store/useStore.ts')>()
  const useStore = <T,>(selector: (state: { S: typeof mocks.S }) => T) => selector({ S: mocks.S })
  useStore.getState = () => ({ S: mocks.S, update: () => {} })
  return { ...actual, useStore }
})
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => mocks.nav }))
vi.mock('../sheets.tsx', () => ({
  bwSheet: vi.fn(),
  goalSheet: vi.fn(),
  calendarSheet: vi.fn(),
  workoutDetailSheet: vi.fn(),
  dayOverrideSheet: vi.fn(),
  exerciseHistorySheet: (...a: Parameters<NonNullable<typeof mocks.history>>) => mocks.history(...a),
  weighInsSheet: vi.fn(),
  bwDeltaColor: () => '',
  WorkoutRow: ({ w }: { w: import('../lib/domain-types.ts').Workout }) => React.createElement('div', { 'data-workout-row': w.id }),
}))
vi.mock('../components/Heatmap.tsx', () => ({ default: () => React.createElement('div') }))
vi.mock('../components/LineChart.tsx', () => ({
  default: (props: import('../components/LineChart.tsx').LineChartProps) => {
    mocks.charts.push(props)
    return React.createElement('div')
  },
}))
vi.mock('../components/BodyMap.tsx', () => ({
  default: (props: Parameters<typeof import('../components/BodyMap.tsx').default>[0]) => {
    mocks.maps.push(props)
    return React.createElement(
      'div',
      { 'data-body-map': true, 'data-selected': props.selected || '' },
      ...['chest', 'trapezius'].map((m) =>
        React.createElement('button', { key: m, 'data-map-muscle': m, onClick: () => props.onMuscle?.(m) }, m),
      ),
    )
  },
  BodyMapLegend: () => React.createElement('div', { 'data-body-map-legend': true }),
}))

const clone = (v: Pick<ProfileState,"week"|"rotation"|"unit"|"restSec"|"restPauseSec"|"sound"|"soundOnSilent"|"timerFlash"|"timedSetOvertime"|"keepAwake"|"theme"|"accent"|"body"|"targetW"|"rateGoal"|"bodyweight"|"routines"|"dayPlan"|"dayNotes"|"dayForm"|"measurements"|"measurementEnabled"|"customMeasurements"|"measureUnit"|"queue"|"scheduleMode"|"programmes"|"programme"|"exWeights"|"workouts"|"active"|"customEx"|"gifSize"|"heatmapMetric"|"volumeWarmups"|"volumeBodyweight"|"workoutView"|"collapseCompleted"|"exerciseView"|"wc"|"hints"|"reminder"|"effort"|"equipProfiles"|"activeEquipId"|"equipFilterOn"|"exNotes"|"exAliases"|"exShownName"|"favEx"|"weekStart"|"wdec"|"speedUnit"|"barWeights"|"plates"|"loadKind"|"dbLoad"|"dumbbells"|"stackWeights"|"exUnit"|"showWeightCard"|"weighIn"|"connStatus"|"shareMap"|"shareHide"|"connLocal"|"startFrom"|"warmupAuto"|"lastFrom"|"progDefault"|"logRef"|"balanceTemplate"|"balanceOverrides">) => JSON.parse(JSON.stringify(v))
const press = { id: 'press', n: 'Press', primaries: ['chest'], secondaries: ['triceps'], custom: true }
const done = (d: string, muscle: string, sets: number) => ({
  id: `${d}-${muscle}`,
  d,
  start: new Date(`${d}T12:00:00`).getTime(),
  entries: [
    {
      id: `custom-${muscle}`,
      exercise: { primaries: [muscle], secondaries: [] },
      sets: Array.from({ length: sets }, () => ({ done: true })),
    },
  ],
})
const small = (over: AppState|undefined): import('../lib/domain-types.ts').AppState => ({
  ...clone(DEF),
  unit: 'kg',
  body: 'male',
  effort: 'none',
  targetW: null,
  bodyweight: [],
  exWeights: {},
  routines: [{ id: 'push', name: 'Push', ex: [{ id: 'press', sets: 12 }] }],
  customEx: [press],
  week: { 1: ['push'] },
  weekStart: 1,
  workouts: [],
  ...over,
})

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
beforeEach(() => {
  globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  mocks.nav.mockClear()
  mocks.history.mockClear()
  mocks.charts.length = 0
  mocks.maps.length = 0
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
  window.location.hash = ''
  vi.useRealTimers()
})

const mount = (S: import('../lib/domain-types.ts').AppState | null) => {
  mocks.S = S
  void act(() => root.render(<Stats />))
}
const card = (sel: string) => host.querySelector<HTMLElement>(sel)
const muscles = () => card('[data-muscles]')
const rows = () => [...requiredTestValue(muscles()).querySelectorAll<HTMLElement>('[data-muscle-volume]')]
const rowOf = (m: string) => requiredTestValue(muscles()).querySelector<HTMLElement>(`[data-muscle-volume="${m}"]`)
const btn = (scope: HTMLElement|null, text: string) => [...requiredTestValue(scope).querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.trim() === text)
const click = (el: HTMLElement|null|undefined) => act(() => requiredTestValue(el).click())

describe('Stats redesign: Overview', () => {
  it('shows the streak once, folds Challenges, lists three recent workouts and History has the rest', () => {
    mount(Object.assign(clone(DEF), buildDemoState()))
    const overview = card('#stats-overview')
    const kpis = requiredTestValue(overview).querySelector<HTMLElement>('[data-tour="stats-tiles"]')
    expect([...requiredTestValue(kpis).querySelectorAll<HTMLElement>('.tile .l')].map((l) => l.textContent)).toEqual([
      'Workouts',
      'This month',
      'Weight 30d',
      'Lifted in total',
    ])
    expect(host.textContent.match(/Week streak/g)).toHaveLength(1)
    expect(host.querySelectorAll<HTMLElement>('[data-streak-card]')).toHaveLength(1)
    const fold = requiredTestValue(overview).querySelector<HTMLElement>('[data-challenge-shelf] .card-fold')
    if (fold) expect(fold.getAttribute('aria-expanded')).toBe('false')
    expect(requiredTestValue(overview).querySelectorAll<HTMLElement>('[data-workout-row]')).toHaveLength(3)
    const all = btn(overview, `All ${requiredTestValue(requiredTestValue(mocks.S).workouts).length}`)
    void click(all)
    expect(mocks.nav).toHaveBeenCalledWith('/history')
  })

  it('offers Progress photos before the first workout, so the first photo can be taken', () => {
    mount(Object.assign(clone(DEF), { workouts: [] }))
    const titles = [...host.querySelectorAll<HTMLElement>('[data-stats-links] .lrow-t')].map((t) => t.textContent)
    expect(titles).toContain('Progress photos')
  })

  it('puts the pages behind Stats in one grouped list of rows under Body', () => {
    mount(Object.assign(clone(DEF), buildDemoState()))
    const list = card('#stats-body [data-stats-links]')
    const titles = [...requiredTestValue(list).querySelectorAll<HTMLElement>('.lrow-t')].map((t) => t.textContent)
    expect(titles.slice(0, 3)).toEqual(['Body measurements', 'Progress photos', 'Structural balance'])
    expect(titles).toContain('Your year')
    // rows, not cards with a paragraph and an Open button
    expect(btn(host, 'Open')).toBeUndefined()
    expect(requiredTestValue(list).querySelector<HTMLElement>('[data-tour="stats-measure"]')).toBeTruthy()
    void click([...requiredTestValue(list).querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent.startsWith('Body measurements')))
    expect(mocks.nav).toHaveBeenCalledWith('/measurements')
  })
})

describe('Stats redesign: Muscles', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 8, 30, 12))
  })

  it('is one card: the three lists of sets per muscle are gone', () => {
    mount(small({ workouts: [done('2026-09-30', 'chest', 8)] }))
    expect(host.querySelectorAll<HTMLElement>('[data-muscles]')).toHaveLength(1)
    expect(host.querySelector<HTMLElement>('[data-weekly-sets]')).toBeNull()
    expect(host.querySelector<HTMLElement>('[data-weekly-muscle-volume]')).toBeNull()
    expect(requiredTestValue(muscles()).id).toBe('weekly-volume')
    expect(requiredTestValue(muscles()).dataset.tour).toBe('stats-body')
  })

  it('draws each main muscle against its range, five rows until Show more, the plan as a tick', () => {
    mount(
      small({
        workouts: [done('2026-09-30', 'chest', 8), done('2026-09-30', 'biceps', 3), done('2026-09-30', 'forearm', 2)],
      }),
    )
    expect(rows().map((r) => r.dataset.muscleVolume)).toEqual([
      'chest',
      'biceps',
      'triceps',
      'front-delts',
      'side-delts',
    ])
    const chest = rowOf('chest')
    expect(requiredTestValue(requiredTestValue(chest).querySelector<HTMLElement>('.sbar-v')).textContent).toBe('8 / 10–20')
    expect(requiredTestValue(chest).classList.contains('below')).toBe(true)
    expect(requiredTestValue(chest).querySelector<HTMLElement>('.sbar-band')).toBeTruthy()
    // the plan (12 chest sets a week) is a tick on this week's bar, and said in words
    expect(requiredTestValue(chest).querySelector<HTMLElement>('.sbar-tick')).toBeTruthy()
    expect(requiredTestValue(chest).getAttribute('aria-label')).toBe('Chest: 8 sets, Target range 10–20, room for more, Planned 12 sets')
    void click(requiredTestValue(muscles()).querySelector<HTMLElement>('.weekly-volume-toggle'))
    expect(rows()).toHaveLength(TARGET_MUSCLES.length + 1)
    // a muscle without a range has no band
    expect(requiredTestValue(rowOf('forearm')).querySelector<HTMLElement>('.sbar-band')).toBeNull()
    expect(requiredTestValue(requiredTestValue(rowOf('forearm')).querySelector<HTMLElement>('.sbar-v')).textContent).toBe('2')
  })

  it('colours a fill by where it sits against the range, by class, never inline', () => {
    mount(small({ workouts: [done('2026-09-30', 'chest', 14), done('2026-09-30', 'biceps', 30)] }))
    expect(requiredTestValue(rowOf('chest')).classList.contains('in')).toBe(true)
    expect(requiredTestValue(rowOf('biceps')).classList.contains('above')).toBe(true)
    for (const r of rows()) expect(requiredTestValue(r.querySelector<HTMLElement>('.sbar-f')).style.background).toBe('')
  })

  it('switches to the plan: Planned counts the routines of a week, a running rotation too', () => {
    mount(small({ week: { 1: ['push'], 3: 'push' } }))
    void click(btn(muscles(), 'Planned'))
    expect(requiredTestValue(requiredTestValue(muscles()).querySelector<HTMLElement>('[data-weekly-volume-comparison]')).dataset.mode).toBe('planned')
    expect(requiredTestValue(requiredTestValue(rowOf('chest')).querySelector<HTMLElement>('.sbar-v')).textContent).toBe('24 / 10–20')
    expect(requiredTestValue(requiredTestValue(rowOf('triceps')).querySelector<HTMLElement>('.sbar-v')).textContent).toBe('9.6 / 6–16')
    expect(requiredTestValue(muscles()).textContent).toContain('Planned sets per week, from your plan.')
    // no period and no week arrows: a plan is a week
    expect(pickerOptions(requiredTestValue(muscles()), 'Period')).toEqual([])
    void act(() => root.unmount())
    root = createRoot(host)
    mount(small({ week: {}, queue: { ids: ['push'], since: Date.now(), startsOn: '2026-01-01', label: 'R' } }))
    void click(btn(muscles(), 'Planned'))
    expect(requiredTestValue(requiredTestValue(rowOf('chest')).querySelector<HTMLElement>('.sbar-v')).textContent).toBe(`${loadOfWeeklyPlan(mocks.S).chest} / 10–20`)
  })

  it('says so when there is no plan', () => {
    mount(small({ routines: [], week: {}, workouts: [done('2026-09-30', 'chest', 2)] }))
    void click(btn(muscles(), 'Planned'))
    expect(requiredTestValue(muscles()).textContent).toContain('No muscle volume planned.')
  })

  it('reads a longer period as sets a week on average, against the same range', () => {
    mount(small({ workouts: [done('2026-09-30', 'chest', 6), done('2026-09-20', 'chest', 6)] }))
    expect(pickerOptions(requiredTestValue(muscles()), 'Period')).toEqual(['Week', '30d', '90d', 'All'])
    pickFrom(requiredTestValue(muscles()), 'Period', '30d')
    expect(requiredTestValue(muscles()).textContent).toContain('Average sets a week')
    expect(requiredTestValue(requiredTestValue(rowOf('chest')).querySelector<HTMLElement>('.sbar-v')).textContent).toBe(`${Math.round((12 / (30 / 7)) * 10) / 10} / 10–20`)
    // the plan tick belongs to this week only
    expect(requiredTestValue(rowOf('chest')).querySelector<HTMLElement>('.sbar-tick')).toBeNull()
  })

  it('steps back through the weeks and respects a Sunday week start', () => {
    mount(small({ weekStart: 0, workouts: [done('2026-09-27', 'biceps', 1), done('2026-09-20', 'quadriceps', 4)] }))
    const cmp = () => requiredTestValue(muscles()).querySelector<HTMLElement>('[data-weekly-volume-comparison]')
    expect(requiredTestValue(cmp()).dataset.week).toBe('2026-09-27')
    const next = () => requiredTestValue(muscles()).querySelector<HTMLButtonElement>('button[aria-label="Next week"]')
    expect(requiredTestValue(next()).disabled).toBe(true)
    void click(requiredTestValue(muscles()).querySelector<HTMLButtonElement>('button[aria-label="Previous week"]'))
    expect(requiredTestValue(cmp()).dataset.week).toBe('2026-09-20')
    expect(requiredTestValue(mocks.maps.at(-1)).load).toEqual({ quadriceps: 4 })
    expect(requiredTestValue(requiredTestValue(rowOf('quadriceps')).querySelector<HTMLElement>('.sbar-v')).textContent).toBe('4 / 8–18')
    expect(requiredTestValue(next()).disabled).toBe(false)
    void click(requiredTestValue(muscles()).querySelector<HTMLButtonElement>('button[aria-label="Previous week"]'))
    expect(requiredTestValue(muscles()).textContent).toContain('No workouts in this period yet.')
  })

  it('lists an untrained muscle once: a row when it is on one, a quiet chip that opens its exercises when not', () => {
    mount(small({ workouts: [done('2026-09-30', 'chest', 8)] }))
    const fold = requiredTestValue(muscles()).querySelector<HTMLElement>('.mus-miss')
    expect(requiredTestValue(fold).getAttribute('aria-expanded')).toBe('false')
    expect(requiredTestValue(muscles()).querySelectorAll<HTMLElement>('.mchip.miss')).toHaveLength(0)
    void click(fold)
    const chips = [...requiredTestValue(muscles()).querySelectorAll<HTMLElement>('.mchip.miss')]
    expect(requiredTestValue(requiredTestValue(fold).querySelector<HTMLElement>('.mus-miss-n')).textContent).toBe(String(chips.length))
    const onRows = new Set(rows().map((r) => r.dataset.muscleVolume))
    expect(chips.length).toBe(MUSCLES.length - 1 - (onRows.size - 1))
    for (const c of chips) expect(onRows.has(c.dataset.muscle)).toBe(false)
    void click(chips[0])
    expect(mocks.nav).toHaveBeenCalledWith('/muscles?m=' + chips[0].dataset.muscle, { state: { from: '/stats' } })
  })

  it('a muscle picked on the map shows its row, and its exercises when it was not trained', () => {
    mount(small({ workouts: [done('2026-09-30', 'biceps', 3)] }))
    void click(requiredTestValue(muscles()).querySelector<HTMLElement>('[data-map-muscle="chest"]'))
    expect(rows().map((r) => r.dataset.muscleVolume)).toEqual(['chest'])
    const find = requiredTestValue(muscles()).querySelector<HTMLElement>('[data-find-exercises="chest"]')
    expect(requiredTestValue(find).getAttribute('aria-label')).toBe('Exercises for Chest')
    void click(find)
    expect(mocks.nav).toHaveBeenCalledWith('/muscles?m=chest', { state: { from: '/stats' } })
  })

  it('opens on Planned and scrolls itself into view when Plan links here', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 8, 30, 12))
    window.location.hash = '#/stats?focus=weekly-volume'
    const scroll = vi.fn()
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    const orig = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = scroll
    try {
      mount(small({}))
      act(() => {
        vi.advanceTimersByTime(50)
      })
      expect(requiredTestValue(requiredTestValue(muscles()).querySelector<HTMLElement>('[data-weekly-volume-comparison]')).dataset.mode).toBe('planned')
      expect(scroll).toHaveBeenCalled()
    } finally {
      Element.prototype.scrollIntoView = orig
    }
  })

  it('keeps the ranges one tap away, beside the key that explains them', () => {
    mount(small({ workouts: [done('2026-09-30', 'chest', 8)] }))
    const key = requiredTestValue(muscles()).querySelector<HTMLElement>('.mus-key')
    expect([...requiredTestValue(key).querySelectorAll<HTMLElement>('.slegend-l')].map((l) => l.textContent)).toEqual(['Target range', 'Planned'])
    expect(btn(key, 'Ranges')).toBeTruthy()
    expect(DEFAULT_TARGETS.chest).toEqual([10, 20])
  })
})

describe('Stats redesign: Lifts and Effort on the example profile', () => {
  const demo = () => Object.assign(clone(DEF), buildDemoState())

  it('picks the chart from a menu and lists one row a day: the top set, effort as a tag', () => {
    mount(demo())
    const ex = [...host.querySelectorAll<HTMLElement>('.card')].find(
      (c) => c.querySelector<HTMLElement>('h2')?.textContent === 'Exercise progress',
    )
    // one range control, no segmented control of metrics
    expect(requiredTestValue(ex).querySelectorAll<HTMLElement>('.seg')).toHaveLength(1)
    expect(pickerOptions(requiredTestValue(ex), 'Chart')).toEqual(expect.arrayContaining(['Top set', 'Est. 1RM']))
    const days = [...requiredTestValue(ex).querySelectorAll<HTMLElement>('[data-ex-days] .ex-day')]
    expect(days.length).toBeGreaterThan(0)
    expect(days.length).toBeLessThanOrEqual(5)
    for (const d of days) {
      expect(requiredTestValue(d.querySelector<HTMLElement>('.ex-day-s')).textContent).not.toMatch(/RIR|RPE/)
      expect(requiredTestValue(d.querySelector<HTMLElement>('.ex-day-s')).textContent).not.toMatch(/ {2}/) // one set, not the session
    }
    expect(days.some((d) => d.querySelector<HTMLElement>('.ex-eff'))).toBe(true)
    void click(days[0])
    expect(mocks.history).toHaveBeenCalledTimes(1)
  })

  it('shows five strength levels, one line each, then Show more', () => {
    mount(demo())
    const lv = card('[data-strength-levels]')
    if (!lv) return
    const n = lv.querySelectorAll<HTMLElement>('.slevel-row').length
    expect(n).toBeLessThanOrEqual(5)
    const more = btn(lv, 'Show more')
    if (more) {
      void click(more)
      expect(lv.querySelectorAll<HTMLElement>('.slevel-row').length).toBeGreaterThan(5)
    }
    expect(lv.querySelector<HTMLElement>('.slevel-bar')).toBeNull()
  })

  it('effort: the average leads in ink, harder is up in words, the spread is one stacked bar', () => {
    mount(demo())
    const eff = card('.effort-card')
    expect(eff).toBeTruthy()
    expect(requiredTestValue(eff).querySelectorAll<HTMLElement>('.stat-v')).toHaveLength(1)
    for (const el of requiredTestValue(eff).querySelectorAll<HTMLElement>('[style]')) expect(el.getAttribute('style')).not.toMatch(/gold-ink\)?;?\s*$/)
    const chart = mocks.charts.find((c) => c.h === 140)
    expect(requiredTestValue(chart).yHint).toEqual({ hi: 'Harder' })
    expect(requiredTestValue(chart).tickPrefix).toMatch(/^(RIR|RPE) $/)
    const bar = requiredTestValue(eff).querySelector<HTMLElement>('.sstack-bar')
    expect(requiredTestValue(bar).getAttribute('role')).toBe('img')
    expect(requiredTestValue(eff).querySelectorAll<HTMLElement>('.sstack-legend li')).toHaveLength(5)
    expect(requiredTestValue(eff).querySelector<HTMLElement>('.mrow')).toBeNull()
  })
})

// Card dismiss pass (1.4.4): the redesigned Stats keeps every control a sibling, never inside
// another (the folded Challenges header, the tapped bar rows, the day rows, the links list).
describe('Stats: no control inside a control', () => {
  it('nothing interactive sits inside anything interactive, with every section shown', () => {
    mount(Object.assign(clone(DEF), buildDemoState()))
    void act(() => host.querySelector<HTMLElement>('[data-challenge-shelf] .card-fold')?.click())
    const sel =
      'button, a[href], input, select, textarea, [role="button"], [role="link"], [tabindex]:not([tabindex="-1"])'
    const nested = [...host.querySelectorAll<HTMLElement>(sel)]
      .filter((el) => el.parentElement?.closest(sel))
      .map((el) => el.outerHTML.slice(0, 80))
    expect(host.querySelectorAll<HTMLElement>(sel).length).toBeGreaterThan(20)
    expect(nested).toEqual([])
  })
})
