/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// TEMPORARY (migration-plan.md, E3b): the React and the Solid workout screen driven through the same
// taps on the same session, side by side, before the React one is deleted. After every step it
// records the session, the rest and hold timers, the sheets on the stack and the screen's markup
// (icons aside), and the two records must match: set toggles, the finish, the rest timer and its
// auto-advance, holds, and the superset flow.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vite-plus/test'
import { createElement } from 'react'
import type { ActiveEntry, AppState } from '../lib/domain-types.ts'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { interact, interactAsync, type TestRoot } from '../test-mount.ts'
import { TestRouter } from '../router/testing.tsx'
import { loadSolidSheets } from '../components/sheets/solid-sheets-lazy.ts'
import { unmountAll } from '../components/sheets/top-sheet.test-util.ts'
import { drawInto, withoutIcons } from '../components/workout-pieces/draw.test-util.ts'
import ReactWorkout from './Workout.tsx'
import SolidWorkout from './Workout.solid.tsx'
import { atWorkout } from './workout/workout-screen.test-util.ts'

vi.mock('../lib/sound.ts', () => ({
  beep: vi.fn(),
  chime: vi.fn(),
  vibrate: vi.fn(),
  alertBuzz: vi.fn(),
  unlock: vi.fn(),
}))
vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})), beacon: vi.fn(), appBase: () => '/' }))

beforeAll(() => loadSolidSheets())
const mounted: TestRoot[] = []
afterEach(() => {
  unmountAll(mounted)
  vi.useRealTimers()
})

const T0 = new Date('2026-12-03T10:00:00Z').getTime()

function seed(entries: ActiveEntry[], patch: Partial<AppState> = {}) {
  const S = {
    ...structuredClone(DEF),
    unit: 'kg' as const,
    restSec: 60,
    effort: 'none' as const,
    gifSize: 'off',
    ...patch,
  }
  S.hints = { swipeSets: true }
  S.active = {
    id: 'parity',
    d: '2026-12-03',
    start: T0,
    routineId: null,
    name: 'Parity',
    bw: null,
    cur: 0,
    entries: structuredClone(entries),
  }
  useStore.setState({ S, user: null })
  useUI.setState({ sheets: [], toastMsg: '', timer: null, work: null, countIn: null })
}

function markup(host: HTMLElement) {
  for (const el of host.querySelectorAll('input')) el.setAttribute('value', el.value)
  for (const el of host.querySelectorAll('[class]'))
    el.setAttribute('class', (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean).join(' '))
  const probe = document.createElement('div')
  for (const el of host.querySelectorAll<HTMLElement>('[style]')) {
    probe.style.cssText = el.getAttribute('style') ?? ''
    el.setAttribute(
      'style',
      probe.style.cssText
        .split(';')
        .map((d) => d.trim())
        .filter(Boolean)
        .sort()
        .join('; '),
    )
  }
  for (const el of host.querySelectorAll('[draggable]')) el.removeAttribute('draggable')
  return (
    withoutIcons(host)
      .replace(/(id|aria-describedby|aria-controls|for)="(_r_[0-9a-z]+_|cl-[0-9a-z-]+)"/g, '$1="gen"')
      .replace(/<!---->/g, '')
      .replace(/(data-[a-z-]+)="true"/g, '$1=""')
      // React's lazy body map draws a placeholder while its chunk loads, Solid's nothing.
      .replace('<div aria-hidden="true" class="bm-ph"></div>', '')
  )
}

type Step = (host: HTMLElement) => void | Promise<void>
interface Snap {
  active: unknown
  timer: unknown
  work: unknown
  sheets: number
  toast: string
  html: string
}

async function record(draw: 'react' | 'solid', entries: ActiveEntry[], patch: Partial<AppState>, steps: Step[]) {
  vi.useFakeTimers({ now: T0 })
  seed(entries, patch)
  atWorkout()
  const view =
    draw === 'react'
      ? createElement(TestRouter, { initialEntries: ['/workout'] }, createElement(ReactWorkout))
      : () => <SolidWorkout pathname="/workout" params={{}} />
  const host = drawInto(mounted, view)
  const out: Snap[] = []
  const snap = () => {
    const ui = useUI.getState()
    out.push({
      active: structuredClone(useStore.getState().S.active),
      timer: ui.timer && {
        forIdx: ui.timer.forIdx,
        total: ui.timer.total,
        ready: !!ui.timer.ready,
        endsAt: ui.timer.endsAt,
      },
      work: ui.work && { endsAt: ui.work.endsAt },
      sheets: ui.sheets.length,
      toast: ui.toastMsg,
      html: markup(host),
    })
  }
  snap()
  for (const step of steps) {
    await interactAsync(() => step(host))
    snap()
  }
  unmountAll(mounted)
  useUI.getState().stopRest()
  useUI.getState().stopWork()
  vi.useRealTimers()
  return out
}

async function same(entries: ActiveEntry[], patch: Partial<AppState>, steps: Step[]) {
  const react = await record('react', entries, patch, steps)
  const solid = await record('solid', entries, patch, steps)
  expect(solid.length).toBe(react.length)
  react.forEach((r, k) => {
    const s = solid[k]!
    expect({ step: k, ...s, html: '' }).toEqual({ step: k, ...r, html: '' })
    if (s.html !== r.html) {
      let i = 0
      while (i < r.html.length && r.html[i] === s.html[i]) i++
      expect(`step ${k}: ` + s.html.slice(Math.max(0, i - 120), i + 300)).toBe(
        `step ${k}: ` + r.html.slice(Math.max(0, i - 120), i + 300),
      )
    }
  })
  // Every scenario must have moved the session on, or its taps missed.
  expect(react.at(-1)?.active).not.toEqual(react[0]?.active)
  return react
}

const tick = (n: number) => (host: HTMLElement) => {
  const boxes = host.querySelectorAll<HTMLElement>('[role="checkbox"]')
  boxes[n]?.click()
}
const button = (label: string) => (host: HTMLElement) =>
  [...host.querySelectorAll<HTMLButtonElement>('button')]
    .find((b) => b.textContent.trim() === label || b.getAttribute('aria-label') === label)
    ?.click()
const start = (n: number) => (host: HTMLElement) =>
  host.querySelectorAll<HTMLButtonElement>('button[aria-label*=": Start set"]')[n]?.click()
const wait = (ms: number) => () => {
  vi.advanceTimersByTime(ms)
}
const lift = (id: string, n: number, extra: Partial<ActiveEntry> = {}): ActiveEntry => ({
  id,
  target: { mode: 'reps', sets: n, reps: 5, weight: 60 },
  sets: Array.from({ length: n }, () => ({ w: 60, r: 5, done: false })),
  ...extra,
})
const hold = (id: string, n: number): ActiveEntry => ({
  id,
  target: { mode: 'time', sets: n, sec: 20 },
  sets: Array.from({ length: n }, () => ({ sec: 20, done: false })),
})

describe('the workout screen, React and Solid', () => {
  it('set toggles: ticks, the rest each earns, an untick and a re-check', async () => {
    const r = await same([lift('0043', 3), lift('0025', 2)], {}, [
      tick(0),
      tick(1),
      tick(1),
      tick(1),
      wait(10_000),
      tick(2),
    ])
    expect(r.at(-1)?.timer).toBeTruthy()
  })

  it('the rest runs out, and the next exercise comes up (Cards, auto-advance)', async () => {
    const r = await same([lift('0043', 1), lift('0025', 2)], { autoNextExercise: true }, [
      tick(0),
      wait(61_000),
      wait(1_000),
    ])
    expect(r.map((x) => (x.active as { cur: number }).cur)).toEqual([0, 0, 1, 1])
  })

  it('the finish: the last set opens the finish prompt, and the header Finish its sheet', async () => {
    const r = await same([lift('0043', 1), lift('0025', 1)], {}, [tick(0), button('Next'), tick(0), button('Finish')])
    expect(r.map((x) => x.sheets)).toEqual([0, 0, 0, 1, 2])
  })

  it('a superset: member to member, the round rest, and on to the next unit', async () => {
    await same([lift('0043', 2, { sg: 'g' }), lift('0025', 2, { sg: 'g' }), lift('0001', 1)], {}, [
      tick(0),
      tick(2),
      wait(61_000),
      tick(1),
      tick(3),
      wait(61_000),
      button('Next'),
    ])
  })

  it('the list: a superset and folding finished exercises', async () => {
    await same(
      [lift('0043', 1), lift('0025', 1, { sg: 'g' }), lift('0001', 1, { sg: 'g' })],
      { workoutView: 'list', collapseCompleted: true },
      [tick(0), tick(1), tick(2), button('Set current')],
    )
  })

  it('a hold: started, counted and logged, its rest after', async () => {
    const r = await same([hold('1001', 2)], {}, [
      start(0),
      wait(21_000),
      wait(61_000),
      start(1),
      wait(5_000),
      wait(30_000),
    ])
    expect((r.at(-1)?.active as { entries: ActiveEntry[] }).entries[0]!.sets.map((t) => t.done)).toEqual([true, true])
  })

  it('Focus: a tick moves the card on', async () => {
    const r = await same([lift('0043', 1), lift('0025', 1)], { workoutView: 'focus' }, [
      button('Complete set'),
      wait(61_000),
    ])
    expect(r.map((x) => (x.active as { cur: number }).cur)).toEqual([0, 1, 1])
  })
})
