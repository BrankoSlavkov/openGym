/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Daily form card in Solid (QA 1.4.5: it walked the whole history, ~120 ms over 2,000
// workouts, on every visit to Stats, also for the one-time offer): the one-time offer and its answers, no card when switched off, and the history walk
// only for the card that shows the comparison.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore } from '../store/useStore.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { cachedPerformance } from './daily-form-card.ts'

const perfSpy = vi.fn()
vi.mock('../lib/form-insights.ts', async (orig) => {
  const real = await orig<typeof import('../lib/form-insights.ts')>()
  return {
    ...real,
    workoutPerformance: (S: Parameters<typeof real.workoutPerformance>[0]) => {
      perfSpy(S)
      return real.workoutPerformance(S)
    },
  }
})
const { default: DailyFormCard } = await import('./DailyFormCard.solid.tsx')

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v))
const W = (d: string) => {
  const start = new Date(d + 'T18:00:00').getTime()
  return {
    id: d,
    d,
    start,
    end: start + 3e6,
    name: 'Push',
    routineIds: ['A'],
    entries: [{ id: '0025', sets: [{ w: 60, r: 8, done: true }] }],
    prs: [],
  }
}
const workouts = ['2026-09-01', '2026-09-03', '2026-09-05'].map(W)
let host: HTMLDivElement, root: TestRoot
beforeEach(() => {
  perfSpy.mockClear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})
const Card = () => {
  const S = useStore.select((s) => s.S)
  return <DailyFormCard S={S()} />
}

describe('Daily form card (Solid)', () => {
  it('the one-time offer does not walk the workouts, and Turn it on shows the card', () => {
    useStore.setState({ S: { ...clone(DEF), workouts: clone(workouts) } })
    interact(() => root.render(() => <Card />))
    expect(host.querySelector('[data-daily-form="offer"]')).toBeTruthy()
    expect(host.querySelector('.card-head-title')!.textContent).toBe('Check in before workouts?')
    expect(perfSpy).not.toHaveBeenCalled()
    interact(() => [...host.querySelectorAll('button')].find((b) => b.textContent === 'Turn it on')!.click())
    expect(useStore.getState().S.dailyForm).toBe(true)
    expect(host.querySelector('[data-daily-form="offer"]')).toBeNull()
    expect(host.querySelector('[data-daily-form]')).toBeTruthy()
    expect(host.querySelector('.card-head-title')!.textContent).toBe('How your days and your workouts line up')
    expect(host.querySelector('.dfc-note')!.textContent).toMatch(/^Insights show up once there is enough to compare/)
  })
  it('switched off ("Not for me") and nothing logged: no card, no walk', () => {
    useStore.setState({ S: { ...clone(DEF), workouts: clone(workouts), dailyForm: false } })
    interact(() => root.render(() => <Card />))
    expect(host.innerHTML).toBe('')
    expect(perfSpy).not.toHaveBeenCalled()
  })
  it('switched on: an unrelated change does not walk the history again', () => {
    useStore.setState({ S: { ...clone(DEF), workouts: clone(workouts), dailyForm: true, unit: 'kg' } })
    interact(() => root.render(() => <Card />))
    const calls = perfSpy.mock.calls.length
    expect(calls).toBeLessThanOrEqual(1)
    interact(() => useStore.setState((s) => ({ S: { ...s.S, theme: 'dark' } })))
    expect(perfSpy.mock.calls.length).toBe(calls)
  })
  it('switched on: computed once per workout list, again for a new 1RM formula', () => {
    const S = { ...clone(DEF), workouts: clone(workouts), dailyForm: true }
    useStore.setState({ S })
    interact(() => root.render(() => <Card />))
    interact(() => root.unmount())
    root = mountRoot(host)
    interact(() => root.render(() => <Card />))
    expect(perfSpy).toHaveBeenCalledTimes(1)
    cachedPerformance({ ...S, oneRmFormula: 'brzycki' })
    expect(perfSpy).toHaveBeenCalledTimes(2)
    cachedPerformance({ ...S, workouts: [...S.workouts] })
    expect(perfSpy).toHaveBeenCalledTimes(3)
  })
})
