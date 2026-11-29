/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
// Issue #511: the Exercise progress card gets the Body weight card's 1M / 3M / 1Y / All range.
// It cuts every chart mode to the range, starts on All, keeps "Best:" all-time, and says so when
// the range holds fewer than two workouts instead of drawing a lone dot.
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { pickFrom } from './stats-pick.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { chartValues, drawStats, exerciseCard } from './stats-screen.test-util.ts'

const BENCH = '0025'
const DAY = 86400000
// A bench session `ago` days back, two working sets at weight w.
const session = (ago: number, w: number) => {
  const start = Date.now() - ago * DAY
  return {
    id: 'w' + ago,
    d: new Date(start).toISOString().slice(0, 10),
    start,
    end: start + 3600000,
    name: 'Push',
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
    id: string
    d: string
    start: number
    end: number
    name: string
    entries: {
      id: string
      target: { id: string; sets: number; reps: number }
      sets: { w: number; r: number; done: boolean }[]
    }[]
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

describe('Stats: exercise progress date range', () => {
  it('starts on All and cuts the top-set line to the picked range, Best staying all-time', () => {
    mount([session(400, 100), session(200, 90), session(60, 70), session(10, 75), session(3, 80)])
    const card = exCard()
    expect(
      [...requiredTestValue(card).querySelectorAll<HTMLButtonElement>('.seg button.on')].map((b) => b.textContent),
    ).toEqual(['All'])
    expect([...requiredTestValue(card).querySelectorAll<HTMLElement>('.lrow-v')].map((v) => v.textContent)).toContain(
      'Top set',
    )
    expect(chartValues(card)).toEqual([100, 90, 70, 75, 80])

    press(card, '1M')
    expect(chartValues(card)).toEqual([75, 80])
    press(card, '3M')
    expect(chartValues(card)).toEqual([70, 75, 80])
    expect(requiredTestValue(card).textContent).toContain('Best: 100 kg')
  })

  it('applies to the other chart modes too', () => {
    mount([session(400, 100), session(200, 90), session(60, 70), session(10, 75), session(3, 80)])
    const card = exCard()
    pickFrom(requiredTestValue(card), 'Chart', 'Est. 1RM')
    const all = chartValues(card).length
    press(card, '1M')
    expect(all).toBe(5)
    expect(chartValues(card)).toHaveLength(2)
    pickFrom(requiredTestValue(card), 'Chart', 'Per set')
    // one line per set number, each with the two workouts in the range
    const lines = [...card.querySelectorAll('.chart-i polyline')].map((l) => l.getAttribute('points')?.split(' '))
    expect(lines).toHaveLength(2)
    for (const line of lines) expect(line).toHaveLength(2)
    expect([...card.querySelectorAll('.ex-legend li')].map((li) => li.textContent)).toEqual(['Set 1', 'Set 2'])
  })

  it('shows a hint instead of the chart when the range holds fewer than two workouts', () => {
    mount([session(400, 100), session(200, 90), session(5, 80)])
    const card = exCard()
    press(card, '1M')
    expect(requiredTestValue(card).textContent).toContain('Fewer than two workouts in this period. Pick a longer one.')
    press(card, '1Y')
    expect(requiredTestValue(card).textContent).not.toContain('Fewer than two workouts')
    expect(chartValues(card)).toEqual([90, 80])
  })
})
