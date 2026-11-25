import { rectFixture } from './dom.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { Window } from 'happy-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { EXIDX } from '../lib/exercises.ts'
import { MUSCLES, levelsOf } from '../lib/muscles.ts'
import {
  FATIGUE_STATES,
  STRENGTH_FLOOR,
  fatigueHalfLifeOf,
  FATIGUE_SETS_PER_UNIT,
  resolveSetRir,
} from '../lib/recovery.ts'
import { fatigueStateOf } from '../lib/recovery-view.ts'
import Stats from './Stats.tsx'
import Modals from '../components/Modals.solid.tsx'
import { bindUI } from '../components/ui.tsx'
import { useUI } from '../store/useUI.ts'
import { interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

const DAY = 86400000

const BASE_NOW = Date.UTC(2026, 0, 22, 12)
const LEGACY_SNAPSHOT_ID = 'legacy-snapshot-only'

const mocks = vi.hoisted(() => ({
  maps: [] as Array<{
    load?: Record<string, number>
    thresholds?: readonly { at: number; level: number; exclusive?: boolean }[]
    levels?: Record<string, number>
    body?: string
    onMuscle?: (slug: string) => void
    selected?: string | readonly string[] | null
    className?: string
  }>,
  charts: [] as Array<import('../components/LineChart.tsx').LineChartProps>,
  mapMounts: 0,
  exerciseHistorySheet: vi.fn<typeof import('../sheets.tsx').exerciseHistorySheet>(),
  S: {
    unit: 'kg',
    body: 'male',
    effort: 'rir',
    targetW: null,
    bodyweight: [],
    routines: [],
    workouts: [],
  } as import('../lib/domain-types.ts').AppState,
}))

// Passed through untouched; the spy only counts how often the Effort card reads a set.
vi.mock('../lib/recovery.ts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/recovery.ts')>()
  return { ...actual, resolveSetRir: vi.fn(actual.resolveSetRir) }
})

vi.mock('../store/useStore.ts', () => ({
  useStore: <T,>(selector: (state: { S: typeof mocks.S }) => T) => selector({ S: mocks.S }),
}))
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../sheets.tsx', () => ({
  bwSheet: () => {},
  goalSheet: () => {},
  calendarSheet: () => {},
  workoutDetailSheet: () => {},
  exerciseHistorySheet: mocks.exerciseHistorySheet,
  WorkoutRow: () => React.createElement('div'),
  bwDeltaColor: () => 'inherit',
  weighInsSheet: () => {},
}))
vi.mock('../components/LineChart.tsx', () => ({
  default: (props: Parameters<typeof import('../components/LineChart.tsx').default>[0]) => {
    mocks.charts.push(props)
    return React.createElement('div')
  },
}))
vi.mock('../components/Heatmap.tsx', () => ({ default: () => React.createElement('div') }))
vi.mock('../components/Icon.tsx', () => ({
  default: (props: Parameters<typeof import('../components/Icon.tsx').default>[0]) =>
    React.createElement('span', props),
}))
vi.mock('../components/BodyMap.tsx', () => ({
  default: (props: Parameters<typeof import('../components/BodyMap.tsx').default>[0]) => {
    mocks.maps.push(props)
    React.useEffect(() => {
      mocks.mapMounts += 1
      return () => {}
    }, [])
    return React.createElement(
      'div',
      { 'data-body-map': true, 'data-selected-muscle': props.selected || '' },
      React.createElement(
        'button',
        {
          'data-muscle': 'chest',
          onClick: () => props.onMuscle?.('chest'),
        },
        'Chest',
      ),
    )
  },
  BodyMapLegend: () => React.createElement('div', { 'data-balance-legend': true }),
}))

bindUI(useUI)

let dom: (globalThis.Window & typeof globalThis) | Window | null
let root: TestRoot | null
let sheetRoot: TestRoot | null = null
let container: HTMLElementTagNameMap['div'] | null

function iso(timestamp: string | number | Date) {
  return new Date(timestamp).toISOString().slice(0, 10)
}

function set(done: boolean, extra: { rir?: number; w?: number; r?: number; failure?: boolean } = {}) {
  return { done, w: 80, r: 8, unit: 'kg', ...extra }
}

function workout(
  id: string,
  start: number,
  entries:
    | {
        id: string
        muscleSnapshot: { n: string; bp: string; primaries: string[]; secondaries: string[]; muscleGroups: string[] }
        sets: { done: boolean; w: number; r: number; unit: string }[]
      }[]
    | {
        id: string
        muscleSnapshot: { n: string; muscleWeights: { chest: number; biceps: number } }
        sets: { done: boolean; w: number; r: number; unit: string }[]
      }[]
    | (
        | {
            id: string
            sets: { done: boolean; w: number; r: number; unit: string }[] | { done: boolean; w: number; r: number }[]
          }
        | { id: string; target: { mode: string }; topW: number; sets: never[] }
      )[],
) {
  return { id, d: iso(start), start, unit: 'kg', entries }
}

function entry(
  id: string,
  sets: { done: boolean; w: number; r: number; unit: string }[] | { done: boolean; w: number; r: number }[],
) {
  return { id, sets }
}

function lifecycleWorkouts(now = BASE_NOW) {
  // Six same-load sets on the chest score 6/8 of a full session, amplified by the
  // acute:chronic gain of a lone recent session ((6+4)/(1.5+4)). Position that
  // stimulus 30 seconds before its .5 crossing so the real interval update flips it.
  // (The 30-day-old balance session sits outside the 28-day chronic window.)
  const loneGain = (6 + 4) / (6 / 4 + 4)
  const fatigueEdge =
    now - (fatigueHalfLifeOf('chest') * Math.log2(((6 / FATIGUE_SETS_PER_UNIT) * loneGain) / Math.LN2) - 30000)
  const balanceEdge = now - (30 * DAY - 30000)
  const strengthEdge = now - (14 * DAY - 30000)
  return [
    workout('fatigue-edge', fatigueEdge, [
      entry(
        '1254',
        Array.from({ length: 6 }, () => set(true, { rir: 0 })),
      ),
    ]),
    workout('balance-edge', balanceEdge, [entry('1254', [set(true, { rir: 2 })])]),
    workout('strength-edge', strengthEdge, [entry('1001', [set(true, { rir: 2 })])]),
    workout('abs-completed', now - 20 * DAY, [entry('1002', [set(true, { rir: 2 })])]),
    workout('abs-undone', now - DAY, [entry('1002', [set(false, { rir: 0 })])]),
  ]
}

function allFatiguedWorkout(now: number = BASE_NOW, wid: string = 'all-fatigued') {
  const ids = [
    '1018',
    '1012',
    '1167',
    '1013',
    '3011',
    '1413',
    '1399',
    '1016',
    '1005',
    '1010',
    '1003',
    '1001',
    '1511',
    '1494',
    '1002',
    '1000',
    '1396',
  ]
  return workout(
    wid,
    now,
    ids.map((id) =>
      entry(
        id,
        Array.from({ length: 12 }, () => set(true)),
      ),
    ),
  )
}

function allSubfullWorkout(now = BASE_NOW) {
  return workout('all-subfull', now - 15 * DAY, [entry('1254', [set(true)])])
}

function exercisePickerWorkouts(now = BASE_NOW) {
  return [
    workout('bench', now, [entry('0025', [set(true, { w: 80 })])]),
    workout('squat', now - DAY, [entry('0043', [set(true, { w: 60 })])]),
    workout('legacy', now - 2 * DAY, [
      {
        id: LEGACY_SNAPSHOT_ID,
        muscleSnapshot: {
          n: 'Legacy shoulder press',
          bp: 'shoulders',
          primaries: ['deltoids'],
          secondaries: ['triceps'],
          muscleGroups: ['deltoids', 'triceps'],
        },
        sets: [set(true, { w: 50 })],
      },
    ]),
  ]
}

function resetFixture(workouts = lifecycleWorkouts()) {
  mocks.S.unit = 'kg'
  mocks.S.bodyweight = []
  mocks.S.workouts = workouts
  mocks.maps.length = 0
  mocks.charts.length = 0
  mocks.mapMounts = 0
  mocks.exerciseHistorySheet.mockClear()
  useUI.setState({ sheets: [] })
}

function installDom() {
  dom = new Window({ url: 'http://localhost/' })
  dom.scrollTo = vi.fn()
  Object.assign(globalThis, { ['window']: dom })
  Object.assign(globalThis, { ['document']: dom.document })
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.navigator })
  Object.defineProperty(globalThis, 'location', { configurable: true, value: dom.location })
  Object.defineProperty(globalThis, 'history', { configurable: true, value: dom.history })
  for (const key of ['HTMLElement', 'HTMLIFrameElement', 'Node', 'Element', 'Event', 'MouseEvent']) {
    Object.assign(globalThis, { [key]: Reflect.get(dom, key) })
  }
  container = document.createElement('div')
  document.body.append(container)
  root = mountRoot(container)
  // The sheet host is Solid: a root of its own beside the React screen.
  const sheets = document.createElement('div')
  document.body.append(sheets)
  sheetRoot = mountRoot(sheets)
}

async function mountStats() {
  installDom()
  await interactAsync(async () => {
    requiredTestValue(root).render(React.createElement(Stats))
    requiredTestValue(sheetRoot).render(() => Modals())
  })
}

async function unmountStats() {
  if (!root) return
  await interactAsync(async () => {
    requiredTestValue(root).unmount()
    sheetRoot?.unmount()
  })
  sheetRoot = null

  container = null

  root = null
  requiredTestValue(dom).close()
  dom = null
}

function muscleCard() {
  return [...requiredTestValue(container).querySelectorAll<HTMLElement>('.card')].find((card) =>
    [...card.querySelectorAll<HTMLButtonElement>('.seg button')].some((button) =>
      ['Sets', 'Fatigue', 'Strength'].includes(button.textContent.trim()),
    ),
  )
}

function buttonWithText(scope: HTMLElement | null | undefined, text: string) {
  return [...requiredTestValue(scope).querySelectorAll<HTMLButtonElement>('button')].find(
    (button) => button.textContent.trim() === text,
  )
}

function viewButton(text: string) {
  return buttonWithText(muscleCard(), text)
}

// The period of the Sets view is a menu button since the stats redesign ("Period: Week"); it opens
// the shared picker sheet, mounted here by Modals.
const periodButton = () =>
  [...requiredTestValue(muscleCard()).querySelectorAll<HTMLButtonElement>('button')].find((b) =>
    (b.getAttribute('aria-label') || '').startsWith('Period:'),
  )
async function pickPeriod(text: string) {
  await click(periodButton())
  await click(
    [
      ...requiredTestValue(document.querySelector<HTMLElement>('#modal-root')).querySelectorAll<HTMLButtonElement>(
        '.sect-b button',
      ),
    ].find((b) => b.textContent.trim() === text),
  )
}
const expectPeriod = (text: string) => expect(periodButton()?.getAttribute('aria-label')).toBe('Period: ' + text)

async function click(button: Element | null | undefined) {
  expect(button, `expected a button named ${button?.textContent || 'unknown'}`).toBeTruthy()
  await interactAsync(async () => {
    requiredTestValue(button).dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}

async function tick(milliseconds: number) {
  await interactAsync(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
}

const lastMap = () => mocks.maps.at(-1)
const expectPressed = (button: HTMLButtonElement | undefined) =>
  expect(button?.getAttribute('aria-pressed')).toBe('true')

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(BASE_NOW)
  resetFixture()
})

afterEach(async () => {
  await unmountStats()
  useUI.setState({ sheets: [] })
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Stats muscle recovery view runtime', () => {
  it('dispatches real clicks through Balance, Fatigue, and Strength and preserves selection', async () => {
    await mountStats()
    expectPressed(viewButton('Sets'))
    expectPeriod('Week')

    await pickPeriod('30d')
    await click(buttonWithText(muscleCard(), 'All'))
    await click(requiredTestValue(requiredTestValue(muscleCard()).querySelector<HTMLElement>('[data-muscle="chest"]')))
    expect(buttonWithText(muscleCard(), 'Hard')).toBeTruthy()

    await click(viewButton('Fatigue'))
    expectPressed(viewButton('Fatigue'))
    expect(requiredTestValue(lastMap()).thresholds).toBeTruthy()
    expect(requiredTestValue(container).textContent).toContain(
      'Fatigue shows how recently each muscle was trained. High means rest.',
    )
    expect(requiredTestValue(container).querySelector<HTMLElement>('[data-selected-muscle="chest"]')).toBeTruthy()

    await click(viewButton('Strength'))
    expectPressed(viewButton('Strength'))
    expect(requiredTestValue(requiredTestValue(lastMap()).thresholds).at(-1)).toEqual({ at: 1, level: 4 })
    expect(requiredTestValue(container).textContent).toContain(
      'Strength shows retained muscle strength. Train again to reset it.',
    )

    await click(viewButton('Sets'))
    expectPeriod('30d')
    expect(buttonWithText(muscleCard(), 'Hard')).toBeTruthy()
    expect(requiredTestValue(lastMap()).selected).toBe('chest')
    expect(requiredTestValue(requiredTestValue(lastMap()).load).chest).toBe(7)
  })

  it('updates the rendered Fatigue map and Balance window on the real 60-second interval', async () => {
    await mountStats()
    await pickPeriod('30d')
    await click(viewButton('Fatigue'))
    await click(requiredTestValue(requiredTestValue(muscleCard()).querySelector<HTMLElement>('[data-muscle="chest"]')))

    const mountsBeforeTick = mocks.mapMounts
    const beforeTick = requiredTestValue(requiredTestValue(lastMap()).load).chest
    expect(fatigueStateOf(beforeTick)).toBe(FATIGUE_STATES.FATIGUED)
    expect(requiredTestValue(container).textContent).toContain('Fatigued')

    await tick(60000)

    const afterTick = requiredTestValue(requiredTestValue(lastMap()).load).chest
    expect(mocks.mapMounts).toBe(mountsBeforeTick)
    expect(afterTick).toBeLessThan(beforeTick)
    expect(fatigueStateOf(afterTick)).toBe(FATIGUE_STATES.RECOVERING)
    expect(requiredTestValue(container).textContent).toContain('Recovering')

    await click(viewButton('Strength'))
    expect(requiredTestValue(requiredTestValue(lastMap()).load).quadriceps).toBeLessThan(1)
    await click(viewButton('Sets'))
    expect(requiredTestValue(requiredTestValue(lastMap()).load).chest).toBe(6)
  })

  it('shows the selected muscle fatigue as a labelled zone bar with a value marker', async () => {
    await mountStats()
    await click(viewButton('Fatigue'))
    await click(requiredTestValue(requiredTestValue(muscleCard()).querySelector<HTMLElement>('[data-muscle="chest"]')))
    const value = requiredTestValue(requiredTestValue(lastMap()).load).chest
    expect(value).toBeGreaterThan(0.5)
    const pct = Math.round(value * 100)
    const card = muscleCard()
    const bar = requiredTestValue(card).querySelector<HTMLElement>('.fbar')
    expect(bar).toBeTruthy()
    // The bar carries the band, reads the same state the map does, and marks the value.
    expect(requiredTestValue(bar).getAttribute('aria-label')).toBe(`Fatigue: ${pct}% · Fatigued`)
    expect(requiredTestValue(bar).querySelector<HTMLElement>('.zone.fatigued')).toBeTruthy()
    expect(
      requiredTestValue(requiredTestValue(card).querySelector<HTMLElement>('.knob')).getAttribute('style'),
    ).toContain(`${pct}%`)
    // The value rides above the marker; the scale runs 0–100 with each zone named.
    expect(requiredTestValue(requiredTestValue(card).querySelector<HTMLElement>('.fval')).textContent).toBe(`${pct}%`)
    const ends = [...requiredTestValue(card).querySelectorAll<HTMLElement>('.fends span')].map((el) => el.textContent)
    expect(ends).toEqual(['0%', '100%'])
    const zones = [...requiredTestValue(card).querySelectorAll<HTMLElement>('.fzones .z')].map((el) => el.textContent)
    expect(zones).toEqual(['Ready', 'Recovering', 'Fatigued'])
    expect(requiredTestValue(card).textContent).toContain('Recovering in')
    expect(requiredTestValue(card).textContent).toContain('Ready in')
  })

  it('lists when each tired muscle is ready again, soonest first, and a tap selects it', async () => {
    await mountStats()
    await click(viewButton('Fatigue'))
    const list = requiredTestValue(muscleCard()).querySelector<HTMLElement>('[data-recovery-etas]')
    expect(list).toBeTruthy()
    const rows = [...requiredTestValue(list).querySelectorAll<HTMLElement>('[data-eta]')]
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.map((r) => r.dataset.eta)).toContain('chest')
    expect(rows[0].getAttribute('aria-label')).toMatch(/ready in ~\d+/)
    await click(rows.find((r) => r.dataset.eta === 'chest'))
    expect(
      requiredTestValue(requiredTestValue(muscleCard()).querySelector<HTMLElement>('.fdetail')).textContent,
    ).toContain('Chest')
  })

  it('derives a pound-profile bodyweight in kg and passes it into the rendered Fatigue map', async () => {
    const bodyweightWorkout = workout('bodyweight', BASE_NOW, [entry('0001', [{ done: true, w: 0, r: 10 }])])
    resetFixture([bodyweightWorkout])
    mocks.S.unit = 'lb'
    mocks.S.bodyweight = [
      { d: '2026-01-20', w: 180 },
      { d: '2026-01-22', w: 220.462262 },
    ]

    await mountStats()
    await click(viewButton('Fatigue'))

    // One unloaded set is one effective set whatever the profile unit or body mass:
    // intensity is session-local and relative, so the 220 lb bodyweight only travels
    // through opts while the score stays 1 - exp(-1/8 x novice gain of 5/4.25).
    expect(requiredTestValue(requiredTestValue(lastMap()).load).abs).toBeCloseTo(1 - Math.exp(-5 / 34), 6)
    expect(requiredTestValue(lastMap()).thresholds).toBeTruthy()
  })

  it('renders fixed absolute bands through the actual Fatigue and Strength views', async () => {
    // Two back-to-back full sessions: even 0.4-weighted secondary movers accumulate
    // 2 x 12 x 0.4 / 8 = 1.2 raw units, clearing the top band everywhere.
    resetFixture([allFatiguedWorkout(), allFatiguedWorkout(BASE_NOW, 'all-fatigued-2')])
    await mountStats()
    await click(viewButton('Fatigue'))
    const fatigueMap = lastMap()
    expect(Object.keys(requiredTestValue(requiredTestValue(fatigueMap).load))).toEqual(MUSCLES)
    expect(Object.values(requiredTestValue(requiredTestValue(fatigueMap).load)).every((value) => value > 0.5)).toBe(
      true,
    )
    expect(
      Object.values(
        levelsOf(requiredTestValue(requiredTestValue(fatigueMap).load), requiredTestValue(fatigueMap).thresholds),
      ).every((level) => level === 4),
    ).toBe(true)

    await unmountStats()
    resetFixture([allSubfullWorkout()])
    await mountStats()
    await click(viewButton('Strength'))
    const strengthMap = lastMap()
    expect(Object.values(requiredTestValue(requiredTestValue(strengthMap).load)).every((value) => value < 1)).toBe(true)
    expect(Math.min(...Object.values(requiredTestValue(requiredTestValue(strengthMap).load)))).toBe(STRENGTH_FLOOR)
    expect(requiredTestValue(requiredTestValue(strengthMap).thresholds).at(-1)).toEqual({ at: 1, level: 4 })
  })

  it('keeps zero-weight snapshots out of recovery maps and last-trained recency', async () => {
    resetFixture([
      workout('zero-mapped', BASE_NOW, [
        {
          id: 'deleted-zero-mapped',
          muscleSnapshot: { n: 'Zero mapped', muscleWeights: { chest: 1, biceps: 0 } },
          sets: [set(true)],
        },
      ]),
    ])
    await mountStats()

    expect(requiredTestValue(lastMap()).load).toEqual({ chest: 1 })
    await click(viewButton('Fatigue'))
    expect(requiredTestValue(requiredTestValue(lastMap()).load).chest).toBeGreaterThan(0)
    expect(requiredTestValue(requiredTestValue(lastMap()).load).biceps).toBe(0)
    expect(
      levelsOf(requiredTestValue(requiredTestValue(lastMap()).load), requiredTestValue(lastMap()).thresholds).biceps,
    ).toBe(0)

    await click(viewButton('Strength'))
    expect(requiredTestValue(requiredTestValue(lastMap()).load).chest).toBe(1)
    expect(requiredTestValue(requiredTestValue(lastMap()).load).biceps).toBe(STRENGTH_FLOOR)
    const bicepsRow = [...requiredTestValue(muscleCard()).querySelectorAll<HTMLElement>('.sbar-row')].find(
      (row) => row.querySelector<HTMLElement>('.sbar-n')?.textContent === 'Biceps',
    )
    expect(requiredTestValue(requiredTestValue(bicepsRow).querySelector<HTMLElement>('.sbar-v')).textContent).toContain(
      'not trained',
    )
  })
})

describe('Stats estimated effort', () => {
  const effortHead = () =>
    [...requiredTestValue(container).querySelectorAll<HTMLElement>('.card h2')].find((h) =>
      h.textContent.trim().startsWith('Effort'),
    )

  it('badges estimated numbers on unrated import history', async () => {
    resetFixture([
      workout('unrated', BASE_NOW, [
        entry(
          '0025',
          Array.from({ length: 6 }, () => set(true, { w: 80, r: 8 })),
        ),
      ]),
    ])
    await mountStats()
    const head = effortHead()
    expect(head, 'expected an Effort card for estimable history').toBeTruthy()
    // Six self-anchored sets estimate RIR 0: a real average with an honest badge.
    expect(requiredTestValue(head).textContent).toContain('estimated')
    expect(requiredTestValue(container).textContent).toContain('0 rated')
  })

  // The summary, the weekly curve and the histogram share one reading per set.
  it('reads each set once for the whole card', async () => {
    resetFixture([
      workout('unrated', BASE_NOW, [
        entry(
          '0025',
          Array.from({ length: 6 }, () => set(true, { w: 80, r: 8 })),
        ),
      ]),
    ])
    vi.mocked(resolveSetRir).mockClear()
    await mountStats()
    expect(requiredTestValue(effortHead()).textContent).toContain('estimated')
    const sets = vi.mocked(resolveSetRir).mock.calls.map((c) => c[0])
    expect(sets.length).toBeGreaterThan(0)
    expect(new Set(sets).size).toBe(sets.length)
  })

  it('keeps the logged view badge-free on rated history', async () => {
    resetFixture([
      workout('rated', BASE_NOW, [
        entry(
          '0025',
          Array.from({ length: 6 }, () => set(true, { w: 80, r: 8, rir: 2 })),
        ),
      ]),
    ])
    await mountStats()
    const head = effortHead()
    expect(head, 'expected an Effort card for rated history').toBeTruthy()
    expect(requiredTestValue(head).textContent).not.toContain('estimated')
  })

  it('estimates the unrated rest when the only ratings are imported failures', async () => {
    // The v1.4.0 import case: six sets taken to failure across six sessions, every
    // other set unrated. Averaging rated sets only would read 0 RIR / 100% hard.
    const day = (ago: number, w: number, fw: number) =>
      workout(`import-${ago}`, BASE_NOW - ago * DAY, [
        entry('0025', [
          set(true, { w, r: 8 }),
          set(true, { w, r: 8 }),
          set(true, { w: 40, r: 5 }),
          set(true, { w: fw, r: 9, failure: true }),
        ]),
      ])
    resetFixture([
      day(80, 60, 62.5),
      day(65, 60, 62.5),
      day(50, 62.5, 65),
      day(35, 62.5, 65),
      day(15, 65, 67.5),
      day(5, 65, 67.5),
    ])
    await mountStats()
    const card = effortHead()?.closest('.card')
    expect(card, 'expected an Effort card for failure-marked imports').toBeTruthy()
    expect(requiredTestValue(effortHead()).textContent).toContain('estimated')
    // Six imported failures plus estimates for the eighteen unrated sets.
    expect(requiredTestValue(card).textContent).toContain('6 rated · 18 estimated of 24 sets')
    // The average speaks for the whole training, not just the failures.
    const avg = requiredTestValue(requiredTestValue(card).querySelector<HTMLElement>('.stat-v')).textContent.trim()
    expect(avg).toMatch(/RIR$/)
    expect(parseFloat(avg)).toBeGreaterThan(0)
    expect(requiredTestValue(requiredTestValue(card).querySelector<HTMLElement>('.effort-sub b')).textContent).not.toBe(
      '100%',
    )
    // The failures stay a visible share at the hard end of the stacked bar's key.
    const zeroBin = [...requiredTestValue(card).querySelectorAll<HTMLElement>('.sstack-legend li')].find(
      (li) => li.querySelector<HTMLElement>('.slegend-l')?.textContent.trim() === 'RIR 0',
    )
    expect(requiredTestValue(zeroBin?.querySelector<HTMLElement>('.slegend-v')).textContent).toMatch(/^6 · /)

    // The resolver applies on every window, not just the default 90d.
    await click(buttonWithText(requiredTestValue(card).querySelector<HTMLElement>('.seg'), '30d'))
    expect(requiredTestValue(card).textContent).toContain('2 rated · 6 estimated of 8 sets')
  })
})

describe('Stats strength exercise rows', () => {
  // The rows under "Exercises · <muscle>" are presented as buttons (role, tabIndex, pointer
  // cursor) but for a year called a handler that never existed, so every tap threw
  // "onExercise is not defined" and opened nothing (QA C13). A tap now opens the exercise's
  // history sheet — the one place that already draws the Est. 1RM curve the row quotes.
  it('opens the exercise history sheet when a row is tapped instead of throwing', async () => {
    resetFixture(exercisePickerWorkouts())
    await mountStats()
    const thrown: unknown[] = []
    window.addEventListener('error', (e) => {
      thrown.push(e.error || e.message)
      e.preventDefault()
    })

    await click(viewButton('Strength'))
    await click(requiredTestValue(requiredTestValue(muscleCard()).querySelector<HTMLElement>('[data-muscle="chest"]')))
    expect(requiredTestValue(muscleCard()).textContent).toContain('Exercises · Chest')
    const row = [...requiredTestValue(muscleCard()).querySelectorAll<HTMLElement>('.sbar-row[role="button"]')].find(
      (el) => el.textContent.includes('Est. 1RM'),
    )
    expect(row, 'expected a tappable exercise row for the chest').toBeTruthy()
    expect(requiredTestValue(row).textContent).toContain('barbell bench press')

    await click(row)
    expect(thrown).toEqual([])
    expect(mocks.exerciseHistorySheet).toHaveBeenCalledTimes(1)
    expect(mocks.exerciseHistorySheet).toHaveBeenCalledWith('0025')

    // The keyboard path of tappable() must land in the same place.
    await interactAsync(async () => {
      requiredTestValue(row).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })
    expect(thrown).toEqual([])
    expect(mocks.exerciseHistorySheet).toHaveBeenCalledTimes(2)
  })

  // The retained-strength bar used a 'to right' gradient, which fills from the left in Arabic too.
  // A width fills from the inline start, the way the detrained rows' bars already did.
  it('fills the retained-strength bar by width, so it follows the text direction', async () => {
    resetFixture([workout('bench-old', BASE_NOW - 20 * DAY, [entry('0025', [set(true, { w: 80 })])])])
    await mountStats()
    await click(viewButton('Strength'))
    await click(requiredTestValue(requiredTestValue(muscleCard()).querySelector<HTMLElement>('[data-muscle="chest"]')))
    const row = [...requiredTestValue(muscleCard()).querySelectorAll<HTMLElement>('.sbar-row[role="button"]')].find(
      (el) => el.textContent.includes('Est. 1RM'),
    )
    expect(row).toBeTruthy()
    const pct = requiredTestValue(
      requiredTestValue(requiredTestValue(row).querySelector<HTMLElement>('.sbar-v')).textContent.match(/(\d+)%/),
    )[1]
    expect(Number(pct)).toBeLessThan(100)
    const fill = requiredTestValue(row).querySelector<HTMLElement>('.sbar-f')
    expect(requiredTestValue(fill).style.width).toBe(pct + '%')
    expect(requiredTestValue(fill).getAttribute('style')).not.toMatch(/to right|gradient/)
  })
})

describe('Stats exercise progress picker', () => {
  it('keeps a legacy reps record whose load is stored only in topW', async () => {
    resetFixture([workout('legacy-topw', BASE_NOW, [{ id: '0025', target: { mode: 'reps' }, topW: 70, sets: [] }])])
    await mountStats()

    const card = [...requiredTestValue(container).querySelectorAll<HTMLElement>('.card')].find(
      (el) => el.querySelector<HTMLElement>('h2')?.textContent.trim() === 'Exercise progress',
    )
    expect(requiredTestValue(card).textContent).toContain('70 kg')
    const progressChart = mocks.charts.find((chart) => chart.points?.some((point: { y: number }) => point.y === 70))
    expect(progressChart?.points).toHaveLength(1)
    expect(requiredTestValue(requiredTestValue(progressChart).points)[0].y).toBe(70)
  })

  it('keeps the strongest topW across repeated legacy records', async () => {
    resetFixture([
      workout('legacy-topw-duplicates', BASE_NOW, [
        { id: '0025', target: { mode: 'reps' }, topW: 70, sets: [] },
        { id: '0025', target: { mode: 'reps' }, topW: 60, sets: [] },
      ]),
    ])
    await mountStats()

    const card = [...requiredTestValue(container).querySelectorAll<HTMLElement>('.card')].find(
      (el) => el.querySelector<HTMLElement>('h2')?.textContent.trim() === 'Exercise progress',
    )
    expect(requiredTestValue(card).textContent).toContain('70 kg')
    const progressChart = mocks.charts.find((chart) => chart.points?.some((point: { y: number }) => point.y === 70))
    expect(progressChart?.points).toHaveLength(1)
    expect(requiredTestValue(requiredTestValue(progressChart).points)[0].y).toBe(70)
  })

  it('keeps a legacy topW when a modern occurrence shares the workout', async () => {
    resetFixture([
      workout('modern-and-legacy', BASE_NOW, [
        entry('0025', [set(true, { w: 50, r: 5 })]),
        { id: '0025', target: { mode: 'reps' }, topW: 70, sets: [] },
      ]),
    ])
    await mountStats()

    const card = [...requiredTestValue(container).querySelectorAll<HTMLElement>('.card')].find(
      (el) => el.querySelector<HTMLElement>('h2')?.textContent.trim() === 'Exercise progress',
    )
    expect(requiredTestValue(card).textContent).toContain('70 kg')
    const progressChart = mocks.charts.find((chart) => chart.points?.some((point: { y: number }) => point.y === 70))
    expect(progressChart?.points).toHaveLength(1)
    expect(requiredTestValue(requiredTestValue(progressChart).points)[0].y).toBe(70)
  })

  it('aggregates duplicate exercise occurrences into one progress point', async () => {
    resetFixture([
      workout('duplicate', BASE_NOW, [
        entry('0025', [set(true, { w: 60, r: 5 })]),
        entry('0025', [set(true, { w: 80, r: 5 })]),
      ]),
    ])
    await mountStats()

    const card = [...requiredTestValue(container).querySelectorAll<HTMLElement>('.card')].find(
      (el) => el.querySelector<HTMLElement>('h2')?.textContent.trim() === 'Exercise progress',
    )
    expect(requiredTestValue(card).textContent).toContain('80 kg')
    const progressChart = mocks.charts.find((chart) => chart.points?.some((point: { y: number }) => point.y === 80))
    expect(progressChart?.points).toHaveLength(1)
    expect(requiredTestValue(requiredTestValue(progressChart).points)[0].y).toBe(80)
    // the table lists the day once, with its top set (stats redesign)
    const days = requiredTestValue(card).querySelectorAll<HTMLElement>('[data-ex-days] .ex-day')
    expect(days).toHaveLength(1)
    expect(requiredTestValue(days[0].querySelector<HTMLElement>('.ex-day-s')).textContent).toBe('80×5')
  })

  it('aggregates repeated assisted occurrences by the lightest load', async () => {
    resetFixture([
      workout('assisted-duplicate', BASE_NOW, [
        entry('0017', [set(true, { w: 30, r: 8 })]),
        entry('0017', [set(true, { w: 20, r: 8 })]),
      ]),
    ])
    await mountStats()

    const card = [...requiredTestValue(container).querySelectorAll<HTMLElement>('.card')].find(
      (el) => el.querySelector<HTMLElement>('h2')?.textContent.trim() === 'Exercise progress',
    )
    expect(requiredTestValue(card).textContent).toContain('20 kg')
    const progressChart = mocks.charts.find((chart) => chart.points?.some((point: { y: number }) => point.y === 20))
    expect(progressChart?.points).toHaveLength(1)
    expect(requiredTestValue(requiredTestValue(progressChart).points)[0].y).toBe(20)
  })

  it('filters with the shared exercise matcher and still selects from the mounted sheet', async () => {
    resetFixture(exercisePickerWorkouts())
    await mountStats()
    expect(EXIDX[LEGACY_SNAPSHOT_ID]).toBeUndefined()

    const card = [...requiredTestValue(container).querySelectorAll<HTMLElement>('.card')].find(
      (el) => el.querySelector<HTMLElement>('h2')?.textContent.trim() === 'Exercise progress',
    )
    const selector = [...requiredTestValue(card).querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.querySelector<HTMLElement>('.lrow-t')?.textContent.trim() === 'Exercise',
    )
    await click(selector)

    const modal = document.querySelector<HTMLElement>('#modal-root')
    const input = requiredTestValue(modal).querySelector('input')
    expect(input).toBeTruthy()
    expect(requiredTestValue(input).getAttribute('aria-label')).toBe('Search…')
    expect(requiredTestValue(input).getAttribute('placeholder')).toBe('Search…')
    expect(requiredTestValue(modal).querySelector<HTMLElement>('.picker-search')).toBeTruthy()
    const optionButtons = () => [...requiredTestValue(modal).querySelectorAll<HTMLButtonElement>('.sect-b button')]
    const initialOptionCount = optionButtons().length
    expect(initialOptionCount).toBe(3)
    expect(requiredTestValue(modal).textContent).toContain('Legacy shoulder press')
    expect(
      requiredTestValue(input).compareDocumentPosition(optionButtons()[0]) &
        globalThis.Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    const setter = requiredTestValue(
      Object.getOwnPropertyDescriptor(requiredTestValue(input).constructor.prototype, 'value'),
    ).set
    const setSearch = async (value: string) =>
      interactAsync(async () => {
        requiredTestValue(setter).call(input, value)
        requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
        requiredTestValue(input).dispatchEvent(new Event('change', { bubbles: true }))
      })

    // A focused search can leave a newly narrowed result below the visual viewport. The
    // correction must advance the sheet's own scroll position, not the page behind it.
    const sheet = requiredTestValue(modal).querySelector<HTMLElement>('.sheet')
    const firstOption = optionButtons()[0]
    Object.defineProperties(sheet, {
      clientHeight: { configurable: true, value: 400 },
      scrollHeight: { configurable: true, value: 1000 },
    })
    Object.defineProperty(sheet, 'getBoundingClientRect', { value: () => rectFixture({ height: 600 }) })
    vi.spyOn(firstOption, 'getBoundingClientRect').mockReturnValue(rectFixture({ height: 500 }))
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: { height: 300 } })
    requiredTestValue(input).focus()
    expect(requiredTestValue(sheet).style.getPropertyValue('--picker-visual-height')).toBe('300px')
    expect(requiredTestValue(sheet).style.getPropertyValue('--picker-keyboard-bottom')).toBe(
      `${Math.max(0, window.innerHeight - 300)}px`,
    )
    await setSearch('bench')
    await tick(100)
    expect(requiredTestValue(sheet).scrollTop).toBeGreaterThan(0)

    await setSearch('no such historical exercise')
    expect(requiredTestValue(modal).textContent).toContain('No match')
    expect(optionButtons()).toHaveLength(0)

    await click(
      requiredTestValue(requiredTestValue(modal).querySelector<HTMLButtonElement>('button[aria-label="Clear"]')),
    )
    expect(requiredTestValue(input).value).toBe('')
    expect(optionButtons()).toHaveLength(initialOptionCount)
    expect(requiredTestValue(modal).textContent).toContain('Legacy shoulder press')

    await setSearch('legacy shoulder press shoulders deltoids triceps')
    expect(optionButtons()).toHaveLength(1)
    expect(optionButtons()[0].textContent).toContain('Legacy shoulder press')

    await click(
      requiredTestValue(requiredTestValue(modal).querySelector<HTMLButtonElement>('button[aria-label="Clear"]')),
    )
    await setSearch('squat full bárbell')

    // A catalogue name is title-cased like it is in every list (exerciseNameText); the legacy
    // snapshot above keeps the name as it was typed.
    expect(requiredTestValue(modal).textContent).toContain('Barbell Full Squat')
    expect(requiredTestValue(modal).textContent).not.toContain('Barbell Bench Press')

    const matching = [...requiredTestValue(modal).querySelectorAll<HTMLButtonElement>('button')].find((button) =>
      button.textContent.includes('Barbell Full Squat'),
    )
    await click(matching)

    expect(useUI.getState().sheets).toHaveLength(0)
    expect(requiredTestValue(requiredTestValue(card).querySelector<HTMLElement>('.lrow-v')).textContent).toContain(
      'Barbell Full Squat',
    )
  })
})
