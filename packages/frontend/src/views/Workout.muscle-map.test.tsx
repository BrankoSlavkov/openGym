import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import { beforeAll, afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadSolidSheets } from '../components/sheets/solid-sheets-lazy.ts'
import { workoutView } from './workout/workout-screen.test-util.ts'
import { createComponent } from 'solid-js'
import { SessionMuscles } from '../components/SessionMusclesSheet.solid.tsx'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { EXIDX } from '../lib/exercises.ts'
import { musclesOf } from '../lib/muscles.ts'
import { interact, mountRoot, type TestRoot, type Container, type Renderable } from '../test-mount.ts'

// #670: the workout header carries a tiny body of what the session hits, brighter where sets are
// already ticked, in every layout, behind a switch that is on by default.

// The body drawing is stood in for: the props it is handed are kept (Solid's, so `levels` reads
// what it is handed now).
type MapProps = Parameters<typeof import('../components/BodyMap.solid.tsx').default>[0]
const maps = vi.hoisted(() => [] as MapProps[])
vi.mock('../components/BodyMap.solid.tsx', () => ({
  default: (props: MapProps) => {
    maps.push(props)
    const el = document.createElement('div')
    el.dataset.bodyMap = props.class || ''
    return el
  },
  BodyMapLegend: () => null,
}))
vi.mock('../lib/sound.ts', () => ({
  beep: vi.fn(),
  chime: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
  unlock: vi.fn(),
}))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})), beacon: vi.fn(), appBase: () => '/' }))

const BENCH = '0289'
const SQUAT = '0043'
const top = (id: string) => Object.entries(musclesOf(EXIDX[id])).sort((a, b) => b[1] - a[1])[0][0]
const CHEST = top(BENCH)
const QUADS = top(SQUAT)
const row = (done = false) => ({ w: 20, r: 8, done })
const entry = (id: string, sets: import('../lib/domain-types.ts').SetRow[]) => ({ id, target: { sets: sets.length, reps: 8 }, sets })

let root: TestRoot, container: HTMLElementTagNameMap['div']
function setActive(entries: import('../lib/domain-types.ts').ActiveEntry[], { wc, workoutView }: Pick<import('../lib/domain-types.ts').AppState, 'wc' | 'workoutView'> = {}) {
  const S = JSON.parse(JSON.stringify(DEF))
  if (wc) S.wc = { ...S.wc, ...wc }
  S.hints = { swipeSets: true }
  S.active = {
    id: 'mm',
    d: '2026-10-19',
    start: Date.now(),
    routineId: null,
    name: 'Push',
    bw: null,
    cur: 0,
    entries,
    ...(workoutView ? { workoutView } : {}),
  }
  useStore.setState({ S, user: null })
}
function render(node: Renderable = workoutView()) {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = mountRoot(container)
  void interact(() => root.render(node))
}
const headerMap = () => container.querySelector<HTMLElement>('[data-session-map]')
const lastHeaderLevels = () => maps.filter((p) => /bm-mini/.test(p.class ?? '')).at(-1)?.levels
const edit = (fn: (s: ProfileState) => void) => interact(() => useStore.getState().update(fn))

afterEach(() => {
  void interact(() => root?.unmount())
  container?.remove()

  maps.length = 0
  useUI.setState({ sheets: [] })
})

// The Solid sheets come in a chunk of their own: loaded first, a sheet is on the stack as its opener returns.
beforeAll(() => loadSolidSheets())

describe('Workout muscle map (#670)', () => {
  for (const view of ['cards', 'list', 'compact', 'focus'] as const) {
    it(`is in the header in ${view}`, () => {
      setActive([entry(BENCH, [row(), row()])], { workoutView: view })
      render()
      expect(headerMap()).toBeTruthy()
      expect(requiredTestValue(headerMap()).getAttribute('aria-label')).toBe('What this session hits')
      // it rides at the end of the exercise chips, not in the crowded header bar
      expect(requiredTestValue(headerMap()).closest('.wchips-row')).toBeTruthy()
      expect(container.querySelector<HTMLElement>('.whdr-bar [data-session-map]')).toBeNull()
    })
  }

  it('moves into the header bar when the exercise chips are off', () => {
    setActive([entry(BENCH, [row(), row()])], { wc: { exerciseChips: false } })
    render()
    expect(container.querySelector<HTMLElement>('.whdr-bar [data-session-map]')).toBeTruthy()
  })

  it('lights a muscle up when its set is ticked, still-to-come ones stay faint', () => {
    setActive([entry(BENCH, [row(), row()]), entry(SQUAT, [row(), row()])])
    render()
    expect(requiredTestValue(lastHeaderLevels())[CHEST]).toBe(1)
    expect(requiredTestValue(lastHeaderLevels())[QUADS]).toBe(1)
    edit((s) => {
      requiredTestValue(requiredTestValue(s.active).entries[0].sets)[0].done = true
    })
    expect(requiredTestValue(lastHeaderLevels())[CHEST]).toBeGreaterThanOrEqual(3)
    expect(requiredTestValue(lastHeaderLevels())[QUADS]).toBe(1)
  })

  it('typing a weight does not work the map out again', () => {
    setActive([entry(BENCH, [row(), row()])])
    render()
    const before = lastHeaderLevels()
    edit((s) => {
      requiredTestValue(requiredTestValue(s.active).entries[0].sets)[1].w = 25
    })
    expect(requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[1].w).toBe(25)
    expect(lastHeaderLevels()).toBe(before)
  })

  it('is gone when switched off, and absent for an empty freestyle session', () => {
    setActive([entry(BENCH, [row()])], { wc: { muscleMap: false } })
    render()
    expect(headerMap()).toBeNull()
    void interact(() => root.unmount())
    container.remove()
    setActive([])
    render()
    expect(headerMap()).toBeNull()
  })

  it('opens the session sheet on a tap', () => {
    setActive([entry(BENCH, [row()])])
    render()
    void interact(() => requiredTestValue(headerMap()).click())
    expect(useUI.getState().sheets).toHaveLength(1)
  })
})

describe('Session muscles sheet (#670)', () => {
  it('lists done/planned sets per muscle, busiest first, and follows new ticks', () => {
    setActive([entry(BENCH, [row(true), row(), row()]), entry(SQUAT, [row(), row()])])
    render(() => createComponent(SessionMuscles, { close: () => {} }))
    const rows = () => [...container.querySelectorAll<HTMLElement>('[data-muscle-session]')]
    expect(rows()[0].dataset.muscleSession).toBe(CHEST)
    const w = musclesOf(EXIDX[BENCH])[CHEST]
    const r = (v: number) => String(Math.round(v))
    const value = (m: string) => requiredTestValue(container.querySelector<HTMLElement>(`[data-muscle-session="${m}"] .v`)).textContent
    expect(value(CHEST)).toBe(`${r(w)}/${r(w * 3)}`)
    expect(value(QUADS)).toMatch(/^0\//)
    edit((s) => {
      requiredTestValue(requiredTestValue(s.active).entries[1].sets)[0].done = true
    })
    expect(value(QUADS)).not.toMatch(/^0\//)
    expect(container.textContent).toContain('Already worked')
    expect(container.textContent).toContain('Still to come')
  })

  it('shows whole sets, not the fractions a secondary muscle adds up to', () => {
    // Bench is 0.4 of a set for the shoulders: one ticked of three is 0.4/1.2, a single set 0/0.4.
    const shoulder = requiredTestValue(Object.entries(musclesOf(EXIDX[BENCH])).find(([, v]) => v > 0 && v < 0.5))[0]
    setActive([entry(BENCH, [row(true), row(), row()])])
    render(() => createComponent(SessionMuscles, { close: () => {} }))
    const value = (m: string) => requiredTestValue(container.querySelector<HTMLElement>(`[data-muscle-session="${m}"] .v`)).textContent
    expect(value(shoulder)).toBe('<1/1')
    for (const el of container.querySelectorAll<HTMLElement>('[data-muscle-session] .v')) expect(el.textContent).not.toMatch(/\./)
    edit((s) => {
      requiredTestValue(s.active).entries[0].sets = [row()]
    })
    expect(value(shoulder)).toBe('0/<1')
    expect(value(CHEST)).toBe('0/1')
  })
})
