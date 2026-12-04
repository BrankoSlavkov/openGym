/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid activity heatmap (migration-plan.md, D5a): the metric switch, day taps, week start,
// what a day counts, and given counts.
import { createSignal } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Heatmap, { type HeatmapProps } from './Heatmap.solid.tsx'
import type { AppState } from '../lib/domain-types.ts'
import { isoOf } from '../lib/format.ts'
import { workoutDay } from '../lib/history.ts'
import { $, $$, must } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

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

const daysAgo = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d
}
const workouts = [1, 2, 3, 4].map((n, i) => {
  const d = daysAgo(n)
  return { d: isoOf(d), start: +d, end: +d + n * 60000, vol: (4 - i) * 100 }
})
const S = { workouts, unit: 'kg', dayNotes: { [isoOf(daysAgo(6))]: { text: 'Sick' } } } as unknown as AppState
const draw = (props: HeatmapProps) => interact(() => root.render(() => <Heatmap {...props} />))
const cell = (day: string) =>
  must(
    $$(host, '.hm-c[title]').find((e) => e.title.startsWith(day)),
    day,
  )
const button = (text: string) =>
  must(
    $$(host, 'button').find((b) => b.textContent === text),
    text,
  )
const dayLabels = () => $$(host, '.hm-days span').map((s) => s.textContent)
const lastColumn = () => [...must($$(host, '.hm-grid .hm-col').at(-1), 'column').querySelectorAll<HTMLElement>('.hm-c')]

describe('Heatmap (Solid)', () => {
  it('draws 53 weeks, a noted day off among them, and leaves the profile as it was', () => {
    const before = structuredClone(S)
    draw({ S, onDay: () => {} })
    expect($$(host, '.hm-col')).toHaveLength(53)
    expect($$(host, '.hm-grid .hm-c')).toHaveLength(53 * 7)
    expect($$(host, '.hm-months span')).toHaveLength(53)
    expect(cell(isoOf(daysAgo(0))).classList.contains('today')).toBe(true)
    expect(cell(isoOf(daysAgo(6))).classList.contains('noted')).toBe(true)
    expect(cell(isoOf(daysAgo(6))).title).toContain('Sick')
    expect(S).toEqual(before)
  })

  it('uses the local session day and canonical completed volume', () => {
    const start = daysAgo(1)
    start.setHours(8, 0, 0, 0)
    const day = isoOf(start)
    const workout = {
      d: 'not-a-day',
      start: +start,
      end: +start + 15 * 60000,
      vol: 999,
      entries: [
        {
          sets: [
            { w: 100, r: 10, done: true, phase: 'warmup' },
            {
              w: 14,
              r: 16,
              done: true,
              sides: { L: { w: 14, r: 10, done: true }, R: { w: 12.5, r: 6, done: true } },
            },
          ],
        },
      ],
    }
    expect(workoutDay(workout)).toBe(day)
    draw({ S: { workouts: [workout], unit: 'lb' } as unknown as AppState })
    expect(cell(day).title).toContain('15 min · 215 lb')
    interact(() => button('Volume').click())
    expect(cell(day).classList.contains('l4')).toBe(true)
  })

  it('keeps a valid saved day ahead of a mismatched timestamp', () => {
    const saved = isoOf(daysAgo(2))
    expect(workoutDay({ d: saved, start: +daysAgo(3) })).toBe(saved)
  })

  it('leaves malformed history out of the activity map', () => {
    draw({
      S: { workouts: [{ d: 'not-a-day', start: NaN, end: NaN, vol: 100 }], unit: 'kg' } as unknown as AppState,
    })
    expect($$(host, '.hm-grid .hm-c:not(.l0)')).toHaveLength(0)
  })

  it.each([0, 1])('keeps week start %i when the activity metric is switched', (weekStart) => {
    draw({ S: { workouts: [], unit: 'kg', weekStart } as unknown as AppState })
    const firstDay = must(lastColumn()[0], 'cell').title.slice(0, 10)
    const labels = dayLabels()
    expect(lastColumn().map((c) => c.title.slice(0, 10))).toContain(isoOf(new Date()))
    interact(() => button('Volume').click())
    expect(must(lastColumn()[0], 'cell').title.slice(0, 10)).toBe(firstDay)
    expect(new Date(firstDay + 'T12:00:00').getDay()).toBe(weekStart)
    expect(dayLabels()).toEqual(labels)
    expect(host.textContent).toContain('More volume')
  })

  it('changes shading and legend by metric and keeps day taps', () => {
    const onDay = vi.fn(),
      onMetricChange = vi.fn()
    draw({ S, onDay, onMetricChange })
    const first = workouts[0]!.d
    expect(cell(first).classList.contains('l1')).toBe(true)
    interact(() => button('Volume').click())
    expect(cell(first).classList.contains('l4')).toBe(true)
    expect(host.textContent).toContain('More volume')
    expect(onMetricChange).toHaveBeenCalledWith('vol')
    interact(() => cell(first).click())
    expect(onDay).toHaveBeenCalledWith(first)
  })

  it('keeps its cells when the profile changes, and a newly trained day takes taps', () => {
    const [s, setS] = createSignal({ ...S, workouts: [] } as AppState)
    const onDay = vi.fn()
    interact(() => root.render(() => <Heatmap S={s()} onDay={onDay} />))
    const day = workouts[0]!.d
    const before = cell(day)
    expect(before.hasAttribute('role')).toBe(false)
    interact(() => before.click())
    expect(onDay).not.toHaveBeenCalled()
    interact(() => setS(() => S))
    expect(cell(day)).toBe(before)
    expect(before.getAttribute('role')).toBe('button')
    interact(() => before.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(onDay).toHaveBeenCalledWith(day)
  })

  it('honours a saved volume preference', () => {
    draw({ S: { workouts: [], unit: 'kg', heatmapMetric: 'vol' } as unknown as AppState })
    expect(host.textContent).toContain('More volume')
    expect(button('Volume').getAttribute('aria-pressed')).toBe('true')
  })

  it('follows the week start', () => {
    draw({ S: { workouts: [], unit: 'kg' } as unknown as AppState })
    expect(dayLabels()).toEqual(['Mon', '', 'Wed', '', 'Fri', '', ''])
    draw({ S: { workouts: [], unit: 'kg', weekStart: 0 } as unknown as AppState })
    expect(dayLabels()).toEqual(['', 'Mon', '', 'Wed', '', 'Fri', ''])
    const first = must(lastColumn()[0], 'cell').title.slice(0, 10)
    expect(new Date(first + 'T12:00:00').getDay()).toBe(0)
    expect(lastColumn().map((c) => c.title.slice(0, 10))).toContain(isoOf(new Date()))
  })

  it('draws given counts with the caller legend and no metric switch', () => {
    const day = (n: number) => isoOf(daysAgo(n))
    const onDay = vi.fn()
    draw({
      S: { workouts: [{ d: day(5), start: 1, end: 60001 }], dayNotes: {} } as unknown as AppState,
      counts: { [day(1)]: 1, [day(2)]: 4, [day(3)]: 0 },
      onDay,
      legend: ['Fewer', 'More'],
      countLabel: (n) => n + ' photos',
    })
    expect(host.querySelector('.seg')).toBeNull()
    expect($(host, '.hm-legend').textContent).toContain('Fewer')
    expect(cell(day(2)).title).toBe(day(2) + ' · 4 photos')
    expect(cell(day(2)).classList.contains('l4')).toBe(true)
    expect(cell(day(3)).classList.contains('l0')).toBe(true)
    expect(cell(day(5)).classList.contains('l0')).toBe(true) // a workout is not a photo
    interact(() => cell(day(1)).click())
    expect(onDay).toHaveBeenCalledWith(day(1))
  })
})
