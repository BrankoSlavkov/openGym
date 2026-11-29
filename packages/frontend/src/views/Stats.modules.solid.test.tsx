/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Settings → Modules on Stats: Body, Effort, Motivation and Strength levels each take their parts
// (and their place in the index) with them when off, and bring them back when on.
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { presetModules } from '../lib/modules.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { drawStats } from './stats-screen.test-util.ts'

const day = (n: number) => {
  const t = Date.now() - n * 86400000
  return { t, d: new Date(t).toISOString().slice(0, 10) }
}
const workout = (n: number, rir: number) => {
  const { t, d } = day(n)
  return {
    id: 'w' + n,
    d,
    start: t,
    end: t + 3600000,
    name: 'Push',
    entries: [{ id: '0025', target: { id: '0025', sets: 1, reps: 5 }, sets: [{ w: 60 + n, r: 5, rir, done: true }] }],
  }
}
let root: TestRoot, host: HTMLElementTagNameMap['div']
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  window.history.replaceState(null, '', '#/')
})
function mount(
  modules:
    | Partial<
        Record<
          'body' | 'effort' | 'plates' | 'coach' | 'strength' | 'videos' | 'health' | 'motivation' | 'community',
          boolean
        >
      >
    | null
    | undefined,
) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  drawStats(root, {
    body: 'male',
    effort: 'rir',
    unit: 'kg',
    targetW: null,
    bodyweight: [{ d: day(1).d, w: 80, t: day(1).t }],
    routines: [],
    exWeights: {},
    workouts: [workout(9, 2), workout(6, 1), workout(3, 2), workout(1, 1)],
    modules: modules ?? undefined,
  })
}
const parts = () => [...host.querySelectorAll<HTMLButtonElement>('.stats-index .seg button')].map((b) => b.textContent)
const kpis = () => [...host.querySelectorAll<HTMLElement>('.kpis .tile .l')].map((e) => e.textContent)
const links = () => [...host.querySelectorAll<HTMLElement>('[data-stats-links] .lrow-t')].map((e) => e.textContent)

describe('Stats follows the modules', () => {
  it('Everything: Body and Effort in the index, the streak, and the links under Body', () => {
    mount(undefined)
    expect(parts()).toEqual(['Overview', 'Body', 'Lifts', 'Effort'])
    expect(kpis()).not.toContain('Weight 30d')
    expect(host.querySelector<HTMLElement>('#stats-body [data-stats-links]')).toBeTruthy()
    expect(links()).toContain('Body measurements')
    expect(host.querySelector<HTMLElement>('.kpis.two')).toBeTruthy()
  })

  it('Just training: no Body, no Effort, no streak; Structural balance moves to the end of Lifts', () => {
    mount(presetModules('training'))
    // Effort stays in "Just training": the part is there
    expect(parts()).toEqual(['Overview', 'Lifts', 'Effort'])
    expect(host.querySelector<HTMLElement>('#stats-body')).toBeFalsy()
    expect(kpis()).not.toContain('Weight 30d')
    expect(host.querySelector<HTMLElement>('.kpis.two')).toBeTruthy()
    expect(host.querySelector<HTMLElement>('#stats-lifts [data-stats-links]')).toBeTruthy()
    expect(links()).toEqual(['Structural balance', 'Journal', 'Tools'])
  })

  it('Effort off takes its part and the effort chart away; on brings them back', () => {
    mount({ effort: false })
    expect(parts()).not.toContain('Effort')
    expect(host.querySelector<HTMLElement>('#stats-effort')).toBeFalsy()
    expect(host.textContent).not.toMatch(/RIR \d/)
    mount({ effort: true })
    expect(parts()).toContain('Effort')
  })
})
