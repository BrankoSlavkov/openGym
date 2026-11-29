/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
// The Bodyweight view of Exercise progress: a lift measured against body weight at the time.
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { pickFrom, pickerOptions } from './stats-pick.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { chartTips, chartUnit, chartValues, drawStats, exerciseCard } from './stats-screen.test-util.ts'

const BENCH = '0025'
const DAY = 86400000
// A bench session `ago` days back: two sets at weight w, logged at body weight bw (when given).
const session = (ago: number, w: number, bw?: number) => {
  const start = Date.now() - ago * DAY
  return {
    id: 'w' + ago,
    d: new Date(start).toISOString().slice(0, 10),
    start,
    end: start + 3600000,
    name: 'Push',
    ...(bw ? { bw } : {}),
    entries: [
      {
        id: BENCH,
        target: { id: BENCH, sets: 2, reps: 5 },
        sets: [
          { w, r: 5, done: true },
          { w, r: 4, done: true },
        ],
      },
    ],
  }
}
let root: TestRoot, host: HTMLElementTagNameMap['div']
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

function mount(
  workouts: {
    entries: {
      id: string
      target: { id: string; sets: number; reps: number }
      sets: { w: number; r: number; done: boolean }[]
    }[]
    bw?: number | undefined
    id: string
    d: string
    start: number
    end: number
    name: string
  }[],
) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  drawStats(root, {
    body: 'male',
    effort: 'none',
    unit: 'kg',
    targetW: null,
    bodyweight: [],
    routines: [],
    exWeights: {},
    workouts,
  })
}
const exCard = () => exerciseCard(host)
const press = (scope: HTMLElement | undefined, label: string) =>
  interact(() =>
    requiredTestValue(
      [...requiredTestValue(scope).querySelectorAll<HTMLButtonElement>('.seg button')].find(
        (b) => b.textContent === label,
      ),
    ).click(),
  )
// Since the stats redesign the chart is picked from a sheet (the Chart row), the body weight basis
// as two entries of it ("Bodyweight · Est. 1RM", "Bodyweight · Top set") instead of a second toggle.
const labels = (scope: ParentNode) => pickerOptions(scope, 'Chart')
const pickChart = (scope: ParentNode, label: string) => pickFrom(scope, 'Chart', label)

describe('Stats: Bodyweight view of exercise progress', () => {
  it('is not offered without a body weight to compare with, or with a single workout', () => {
    mount([session(20, 80), session(10, 85)])
    expect(labels(requiredTestValue(exCard())).some((l) => l.startsWith('Bodyweight'))).toBe(false)
    interact(() => root.unmount())
    host.remove()
    mount([session(10, 80, 80)])
    expect(labels(requiredTestValue(exCard())).some((l) => l.startsWith('Bodyweight'))).toBe(false)
  })

  it('draws the lift as a percentage of the body weight it was logged at', () => {
    mount([session(20, 80, 80), session(10, 100, 80)])
    const card = exCard()
    expect(labels(requiredTestValue(card)).some((l) => l.startsWith('Bodyweight'))).toBe(true)
    pickChart(requiredTestValue(card), 'Bodyweight')
    expect(chartUnit(card)).toBe('% BW')
    const ys = chartValues(card)
    expect(ys).toHaveLength(2)
    expect(ys[1]).toBeGreaterThan(ys[0])
    // Gaining the same weight as the lift leaves the ratio where it was.
    expect(requiredTestValue(card).textContent).toContain('Body weight over this period: 80 kg → 80 kg.')
  })

  it('offers the basis toggle, and the top set reads the heaviest set over body weight', () => {
    mount([session(20, 80, 80), session(10, 100, 80)])
    const card = exCard()
    pickChart(requiredTestValue(card), 'Bodyweight')
    expect(labels(requiredTestValue(card))).toEqual(
      expect.arrayContaining(['Bodyweight · Est. 1RM', 'Bodyweight · Top set']),
    )
    pickChart(requiredTestValue(card), 'Bodyweight · Top set')
    expect(chartValues(card)).toEqual([100, 125])
    expect(requiredTestValue(card).textContent).toContain('Heaviest set as a share of body weight, per workout')
  })

  it('names the estimated 1RM, not a weight lifted, in the point note', () => {
    mount([session(20, 80, 80), session(10, 100, 80)])
    pickChart(exCard(), 'Bodyweight')
    const notes = chartTips(exCard()).map((tip) => tip.split(' · ')[2])
    expect(notes).toHaveLength(2)
    for (const note of notes) expect(note).toMatch(/^Est\. 1RM [\d.]+ kg @ 80 kg$/)
  })

  it('offers no Est. 1RM basis for an exercise assisted by its routine setting, and says heaviest set', () => {
    const assisted = (ago: number, help: number) => {
      const s = session(ago, help, 80)
      Object.assign(s.entries[0].target, { assisted: true })
      return s
    }
    mount([assisted(20, 30), assisted(10, 10)])
    const card = exCard()
    pickChart(requiredTestValue(card), 'Bodyweight')
    expect(labels(requiredTestValue(card))).toContain('Bodyweight')
    expect(labels(requiredTestValue(card))).not.toContain('Bodyweight · Est. 1RM')
    expect(requiredTestValue(card).textContent).toContain('Heaviest set as a share of body weight, per workout')
    expect(chartValues(card)).toEqual([62.5, 87.5])
  })

  it('still offers Bodyweight for sets above the 1RM estimate cap, on the heaviest set', () => {
    const high = (ago: number, w: number) => {
      const s = session(ago, w, 80)
      s.entries[0].sets = [{ w, r: 20, done: true }]
      return s
    }
    mount([high(20, 100), high(10, 120)])
    const card = exCard()
    expect(labels(requiredTestValue(card)).some((l) => l.startsWith('Bodyweight'))).toBe(true)
    pickChart(requiredTestValue(card), 'Bodyweight')
    expect(chartValues(card)).toEqual([125, 150])
    expect(requiredTestValue(card).textContent).toContain('Heaviest set as a share of body weight, per workout')
  })

  it('follows the date range and says so when it holds fewer than two workouts', () => {
    mount([session(200, 70, 80), session(20, 80, 80), session(5, 90, 80)])
    const card = exCard()
    pickChart(requiredTestValue(card), 'Bodyweight')
    expect(chartValues(card)).toHaveLength(3)
    press(card, '1M')
    expect(chartValues(card)).toHaveLength(2)
  })
})
