/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// What the running session hits (#670) in Solid (migration-plan.md, E1; the cases of
// Workout.muscle-map.test.tsx for the button and the sheet): the header body lights up as sets are
// ticked, a typed weight does not work it out again, and the sheet lists done/planned sets per muscle.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

// The body map draws its shapes from a lazily fetched geometry; here it shows its levels as text.
const maps = vi.hoisted(() => [] as Record<string, number>[])
vi.mock('./BodyMap.solid.tsx', async () => {
  const { createEffect } = await import('solid-js')
  return {
    default: (props: { class?: string; levels: Record<string, number> }) => {
      createEffect(
        () => props.levels,
        (levels) => {
          maps.push(levels)
        },
      )
      const el = document.createElement('div')
      el.setAttribute('data-body-map', props.class ?? '')
      createEffect(
        () => JSON.stringify(props.levels),
        (json) => el.setAttribute('data-levels', json),
      )
      return el
    },
  }
})

import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { EXIDX } from '../lib/exercises.ts'
import { musclesOf } from '../lib/muscles.ts'
import type { ActiveEntry, SetRow } from '../lib/domain-types.ts'
import { requiredTestValue } from '../test-required.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { loadSolidSheets } from './sheets/solid-sheets-lazy.ts'
import { buttonIn, unmountAll } from './sheets/top-sheet.test-util.ts'
import { SessionMapButton } from './SessionMuscles.solid.tsx'
import { SessionMuscles } from './SessionMusclesSheet.solid.tsx'

beforeAll(() => loadSolidSheets())

const BENCH = '0289'
const SQUAT = '0043'
const top = (id: string) => Object.entries(musclesOf(EXIDX[id])).sort((a, b) => b[1] - a[1])[0][0]
const CHEST = top(BENCH)
const QUADS = top(SQUAT)
const row = (done = false): SetRow => ({ w: 20, r: 8, done })
const entry = (id: string, sets: SetRow[]): ActiveEntry => ({ id, target: { sets: sets.length, reps: 8 }, sets })

const mounted: TestRoot[] = []
let host: HTMLDivElement
function setActive(entries: ActiveEntry[]) {
  const S = structuredClone(DEF)
  S.active = { id: 'mm', d: '2026-10-19', start: Date.now(), name: 'Push', cur: 0, entries }
  useStore.setState({ S, user: null })
}
function draw(view: () => import('@solidjs/web').JSX.Element) {
  host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(view))
}
const button = () => {
  const entries = useStore.select((s) => s.S.active?.entries)
  return <SessionMapButton entries={entries()} body={useStore.getState().S.body} />
}
const levels = () =>
  JSON.parse(host.querySelector('[data-body-map]')?.getAttribute('data-levels') ?? '{}') as Record<string, number>
const edit = (fn: (s: ProfileState) => void) => interact(() => useStore.getState().update(fn))

beforeEach(() => {
  maps.length = 0
  useUI.setState({ sheets: [] })
})
afterEach(() => unmountAll(mounted))

describe('the header map (#670)', () => {
  it('lights a muscle up when its set is ticked, still-to-come ones stay faint', () => {
    setActive([entry(BENCH, [row(), row()]), entry(SQUAT, [row(), row()])])
    draw(button)
    const map = requiredTestValue(host.querySelector<HTMLElement>('[data-session-map]'))
    expect(map.getAttribute('aria-label')).toBe('What this session hits')
    expect(requiredTestValue(host.querySelector('[data-body-map]')).getAttribute('data-body-map')).toBe(
      'bm-mini bm-session',
    )
    expect(levels()[CHEST]).toBe(1)
    expect(levels()[QUADS]).toBe(1)
    edit((s) => {
      requiredTestValue(requiredTestValue(s.active).entries[0].sets)[0].done = true
    })
    expect(levels()[CHEST]).toBeGreaterThanOrEqual(3)
    expect(levels()[QUADS]).toBe(1)
  })

  it('typing a weight does not work the map out again', () => {
    setActive([entry(BENCH, [row(), row()])])
    draw(button)
    const seen = maps.length
    edit((s) => {
      requiredTestValue(requiredTestValue(s.active).entries[0].sets)[1].w = 25
    })
    expect(requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[1].w).toBe(25)
    expect(maps.length).toBe(seen)
  })

  it('is absent for an empty freestyle session, and opens the sheet on a tap', () => {
    setActive([])
    draw(button)
    expect(host.querySelector('[data-session-map]')).toBeNull()
    edit((s) => {
      requiredTestValue(s.active).entries = [entry(BENCH, [row()])]
    })
    interact(() => requiredTestValue(host.querySelector<HTMLElement>('[data-session-map]')).click())
    expect(useUI.getState().sheets).toHaveLength(1)
  })
})

describe('Session muscles sheet (#670)', () => {
  const value = (m: string) =>
    requiredTestValue(host.querySelector<HTMLElement>(`[data-muscle-session="${m}"] .v`)).textContent

  it('lists done/planned sets per muscle, busiest first, and follows new ticks', () => {
    setActive([entry(BENCH, [row(true), row(), row()]), entry(SQUAT, [row(), row()])])
    draw(() => <SessionMuscles close={() => {}} />)
    const rows = () => [...host.querySelectorAll<HTMLElement>('[data-muscle-session]')]
    expect(rows()[0].dataset.muscleSession).toBe(CHEST)
    const w = musclesOf(EXIDX[BENCH])[CHEST]
    const r = (v: number) => String(Math.round(v))
    expect(value(CHEST)).toBe(`${r(w)}/${r(w * 3)}`)
    expect(value(QUADS)).toMatch(/^0\//)
    edit((s) => {
      requiredTestValue(requiredTestValue(s.active).entries[1].sets)[0].done = true
    })
    expect(value(QUADS)).not.toMatch(/^0\//)
    expect(host.textContent).toContain('Already worked')
    expect(host.textContent).toContain('Still to come')
  })

  it('shows whole sets, not the fractions a secondary muscle adds up to', () => {
    const shoulder = requiredTestValue(Object.entries(musclesOf(EXIDX[BENCH])).find(([, v]) => v > 0 && v < 0.5))[0]
    setActive([entry(BENCH, [row(true), row(), row()])])
    draw(() => <SessionMuscles close={() => {}} />)
    expect(value(shoulder)).toBe('<1/1')
    for (const el of host.querySelectorAll<HTMLElement>('[data-muscle-session] .v'))
      expect(el.textContent).not.toMatch(/\./)
    edit((s) => {
      requiredTestValue(s.active).entries[0].sets = [row()]
    })
    expect(value(shoulder)).toBe('0/<1')
    expect(value(CHEST)).toBe('0/1')
  })

  it('shows six muscles, then the rest behind Show more; Done closes', () => {
    setActive([entry(BENCH, [row()]), entry(SQUAT, [row()]), entry('0025', [row()]), entry('0027', [row()])])
    const close = vi.fn()
    draw(() => <SessionMuscles close={close} />)
    const count = () => host.querySelectorAll('[data-muscle-session]').length
    const more = requiredTestValue(buttonIn(host, 'Show more'))
    expect(count()).toBe(6)
    expect(more.getAttribute('aria-expanded')).toBe('false')
    interact(() => more.click())
    expect(count()).toBeGreaterThan(6)
    expect(requiredTestValue(buttonIn(host, 'Show less')).getAttribute('aria-expanded')).toBe('true')
    interact(() => requiredTestValue(buttonIn(host, 'Done')).click())
    expect(close).toHaveBeenCalled()
  })
})
