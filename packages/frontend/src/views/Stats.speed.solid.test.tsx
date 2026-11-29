/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Stats charts cardio at its top speed per workout — in mph for a profile that reads mph
// (Discord "miles per hour"), from the km/h the sets are stored in.
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { chartUnit, chartValues, drawStats, exerciseCard } from './stats-screen.test-util.ts'

const BIKE = '2138'
const session = (d: string, speeds: number[]) => ({
  id: d,
  d,
  start: Date.parse(d + 'T10:00:00Z'),
  end: Date.parse(d + 'T10:40:00Z'),
  name: 'Cardio',
  entries: [
    {
      id: BIKE,
      target: { id: BIKE, sets: speeds.length, min: 20, speed: 8 },
      sets: speeds.map((speed: number) => ({ min: 20, speed, done: true })),
    },
  ],
})
let root: TestRoot, host: HTMLElementTagNameMap['div']
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

function mount(settings: { unit: import('../lib/domain-types.ts').WeightUnit } | null) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  drawStats(root, {
    body: 'male',
    effort: 'none',
    targetW: null,
    bodyweight: [],
    routines: [],
    exWeights: {},
    ...settings,
    workouts: [session('2026-09-01', [8, 9.66]), session('2026-09-08', [16.09])],
  })
  return exerciseCard(host)
}

describe('Stats — cardio speed', () => {
  it('charts and names the best speed in mph for a pound profile', () => {
    const chart = mount({ unit: 'lb' })
    expect(chartUnit(chart)).toBe('mph')
    expect(chartValues(chart)).toEqual([6, 10])
    expect(host.textContent).toContain('10 mph')
    expect(host.textContent).toContain('20 min @ 10 mph')
  })

  it('keeps km/h for a kg profile', () => {
    const chart = mount({ unit: 'kg' })
    expect(chartUnit(chart)).toBe('km/h')
    expect(chartValues(chart)).toEqual([9.7, 16.1])
    expect(host.textContent).toContain('16.1 km/h')
  })
})
