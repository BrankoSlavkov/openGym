/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Stats walks the whole history (migration-plan.md, D5b): an edit of something a card does not read
// leaves its figures, and its elements, alone; an edit of something it reads does not.
import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { heatmapModel } from '../components/heatmap-core.ts'
import { levelRows } from '../components/strength-level-core.ts'
import { buildDemoState } from '../lib/demoSeed.ts'
import { anchorsByWorkout, fatigueOf } from '../lib/recovery.ts'
import { lifetimeVolume } from '../lib/history.ts'
import { loadOfWeeklyPlan, loadOfWorkouts } from '../lib/muscles.ts'
import { e1rmSeries } from '../lib/onerm.ts'
import { streakInfo } from '../lib/streak.ts'
import { createProfileView } from '../solid/create-profile-view.ts'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { $, must } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { createCountedProfile } from './stats/create-counted-profile.ts'
import { drawStats } from './stats-screen.test-util.ts'

// Passed through untouched, only counted.
vi.mock('../components/heatmap-core.ts', { spy: true })
vi.mock('../components/strength-level-core.ts', { spy: true })
vi.mock('../lib/recovery.ts', { spy: true })
vi.mock('../lib/history.ts', { spy: true })
vi.mock('../lib/muscles.ts', { spy: true })
vi.mock('../lib/onerm.ts', { spy: true })
vi.mock('../lib/streak.ts', { spy: true })

const walks = {
  heatmapModel,
  levelRows,
  anchorsByWorkout,
  fatigueOf,
  lifetimeVolume,
  loadOfWeeklyPlan,
  loadOfWorkouts,
  e1rmSeries,
  streakInfo,
}
const demo = (): ProfileState => Object.assign(structuredClone(DEF), buildDemoState())
let host: HTMLDivElement, root: TestRoot
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})
/** Which of the walks an edit started. */
const walked = (edit: (s: ProfileState) => void) => {
  for (const fn of Object.values(walks)) vi.mocked(fn).mockClear()
  interact(() => useStore.getState().update(edit))
  return Object.entries(walks)
    .filter(([, fn]) => vi.mocked(fn).mock.calls.length > 0)
    .map(([name]) => name)
}

describe('Stats after a profile edit', () => {
  it('walks nothing again for an edit no card reads, and keeps what it drew', () => {
    drawStats(root, demo())
    expect(streakInfo).toHaveBeenCalled()
    const heat = $(host, '.hm-grid .hm-c')
    const row = $(host, '[data-muscle-volume]')
    const seg = $(host, '.stats-index button')
    expect(
      walked((s) => {
        s.restSec = 45
        s.theme = 'dark'
      }),
    ).toEqual([])
    expect($(host, '.hm-grid .hm-c')).toBe(heat)
    expect($(host, '[data-muscle-volume]')).toBe(row)
    expect($(host, '.stats-index button')).toBe(seg)
  })

  it('works out only what reads the edit', () => {
    drawStats(root, demo())
    expect(walked((s) => (s.muscleTargets = { chest: [1, 2] }))).toEqual([])
    expect(host.querySelector('[data-muscle-volume="chest"] .sbar-of')?.textContent).toBe(' / 1–2')
    expect(walked((s) => (s.dayNotes = { '2026-01-05': { tag: 'sick', _ts: 1 } }))).toEqual([
      'heatmapModel',
      'streakInfo',
    ])
    const plan = walked((s) => {
      must(s.routines[0]).ex = []
    })
    expect(plan).toEqual(['loadOfWeeklyPlan'])
  })

  it('follows a new workout everywhere', () => {
    drawStats(root, demo())
    const before = Number($(host, '.kpis .tile .v').textContent)
    const did = walked((s) => {
      s.workouts = [...s.workouts, { ...must(s.workouts.at(-1)), id: 'new', start: Date.now(), end: Date.now() + 1 }]
    })
    expect(did).toEqual(expect.arrayContaining(['heatmapModel', 'levelRows', 'lifetimeVolume', 'streakInfo']))
    expect(Number($(host, '.kpis .tile .v').textContent)).toBe(before + 1)
  })

  it('works out fatigue only while its view is open, once for an unrelated edit', () => {
    drawStats(root, demo())
    expect(fatigueOf).not.toHaveBeenCalled()
    interact(() => {
      for (const b of host.querySelectorAll<HTMLButtonElement>('[data-muscles] .seg button'))
        if (b.textContent === 'Fatigue') b.click()
    })
    expect(fatigueOf).toHaveBeenCalledTimes(1)
    expect(walked((s) => (s.restSec = 50))).toEqual([])
  })
})

describe('the profile Stats reads', () => {
  const inRoot = <T,>(fn: () => T) => {
    let dispose = () => {}
    const out = createRoot((d) => {
      dispose = d
      return fn()
    })
    return { out, dispose }
  }

  it('a view is the same object until a listed field changes', () => {
    const [S, setS] = createSignal({ a: 1, b: 1 })
    const { out: view, dispose } = inRoot(() => createProfileView(S, ['a']))
    const first = view()
    setS({ a: 1, b: 2 })
    flush()
    expect(view()).toBe(first)
    setS({ a: 2, b: 2 })
    flush()
    expect(view()).toEqual({ a: 2, b: 2 })
    dispose()
  })

  it('a daily view is also renewed by the first edit of a new day', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date(2026, 10, 29, 23))
      const [S, setS] = createSignal({ a: 1, b: 1 })
      const { out: view, dispose } = inRoot(() => createProfileView(S, ['a'], { daily: true }))
      const first = view()
      setS({ a: 1, b: 2 })
      flush()
      expect(view()).toBe(first)
      vi.setSystemTime(new Date(2026, 10, 30, 1))
      setS({ a: 1, b: 3 })
      flush()
      expect(view()).toEqual({ a: 1, b: 3 })
      dispose()
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps one counted history while the workouts and the deload routines stay', () => {
    const start = { ...demo(), routines: [{ id: 'd', name: 'Deload', ex: [] }] } as ProfileState
    const w = must(start.workouts[0])
    start.workouts = [
      { ...w, id: 'out', routineId: 'd', routineIds: ['d'], excludeFromProgression: true },
      ...start.workouts,
    ]
    const [S, setS] = createSignal(start)
    const { out: counted, dispose } = inRoot(() => createCountedProfile(S))
    const list = counted().workouts
    expect(list.map((x) => x.id)).not.toContain('out')
    setS((s) => ({ ...s, restSec: 45, routines: [{ id: 'd', name: 'Renamed', ex: [] }] }))
    flush()
    expect(counted().restSec).toBe(45)
    expect(counted().workouts).toBe(list)
    // a deload routine's workouts are training done, so they count
    setS((s) => ({ ...s, routines: [{ id: 'd', name: 'Deload', ex: [], excludeFromProgression: true }] }))
    flush()
    expect(counted().workouts.map((x) => x.id)).toContain('out')
    dispose()
  })
})
