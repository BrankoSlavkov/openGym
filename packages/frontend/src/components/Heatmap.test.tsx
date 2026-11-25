import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import Heatmap from './Heatmap.tsx'
import { isoOf } from '../lib/format.ts'
import { workoutDay } from '../lib/history.ts'
import { $ } from '../test-dom.test-util.ts'

let root: import('react-dom/client').Root | undefined, host: HTMLElementTagNameMap['div'] | undefined
globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
afterEach(() => {
  void act(() => root?.unmount())
  host?.remove()
  root = undefined
  host = undefined
})

it('changes shading and legend by metric while retaining day actions and history', () => {
  const now = new Date(),
    workouts = [1, 2, 3, 4].map((n, i) => {
      const d = new Date(now)
      d.setDate(d.getDate() - n)
      return { d: isoOf(d), start: +d, end: +d + n * 60000, vol: (4 - i) * 100 }
    })
  const S = { workouts, unit: 'kg' as const },
    before = structuredClone(S),
    onDay = vi.fn(),
    onMetricChange = vi.fn()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  void act(() => requiredTestValue(root).render(<Heatmap S={S} onDay={onDay} onMetricChange={onMetricChange} />))
  const first = () => [...requiredTestValue(host).querySelectorAll<HTMLElement>('.hm-c[title]')].find((e) => e.title.startsWith(workouts[0].d))
  expect(requiredTestValue(first()).classList.contains('l1')).toBe(true)
  void act(() => requiredTestValue([...requiredTestValue(host).querySelectorAll('button')].find((e) => e.textContent === 'Volume')).click())
  expect(requiredTestValue(first()).classList.contains('l4')).toBe(true)
  expect(requiredTestValue(host).textContent).toContain('More volume')
  expect(onMetricChange).toHaveBeenCalledWith('vol')
  void act(() => requiredTestValue(first()).click())
  expect(onDay).toHaveBeenCalledWith(workouts[0].d)
  expect(S).toEqual(before)
})

it('uses the local session day and canonical completed volume', () => {
  const start = new Date()
  start.setDate(start.getDate() - 1)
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
            sides: {
              L: { w: 14, r: 10, done: true },
              R: { w: 12.5, r: 6, done: true },
            },
          },
        ],
      },
    ],
  }
  expect(workoutDay(workout)).toBe(day)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  void act(() => requiredTestValue(root).render(<Heatmap S={{ workouts: [workout], unit: 'lb' }} />))
  const cell = () => [...requiredTestValue(host).querySelectorAll<HTMLElement>('.hm-c[title]')].find((e) => e.title.startsWith(day))
  expect(requiredTestValue(cell()).title).toContain('15 min · 215 lb')
  void act(() => requiredTestValue([...requiredTestValue(host).querySelectorAll('button')].find((e) => e.textContent === 'Volume')).click())
  expect(requiredTestValue(cell()).classList.contains('l4')).toBe(true)
})

it('keeps a valid saved day ahead of a mismatched timestamp', () => {
  const timestamp = new Date()
  timestamp.setDate(timestamp.getDate() - 2)
  const savedDay = isoOf(new Date(timestamp))
  timestamp.setDate(timestamp.getDate() - 1)
  expect(workoutDay({ d: savedDay, start: +timestamp })).toBe(savedDay)
})

it('leaves malformed history out of the activity map', () => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  void act(() =>
    requiredTestValue(root).render(<Heatmap S={{ workouts: [{ d: 'not-a-day', start: NaN, end: NaN, vol: 100 }], unit: 'kg' }} />),
  )
  expect(requiredTestValue(host).querySelectorAll<HTMLElement>('.hm-grid .hm-c:not(.l0)')).toHaveLength(0)
})

it('honors a saved volume preference on the next render', () => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  void act(() => requiredTestValue(root).render(<Heatmap S={{ workouts: [], unit: 'kg', heatmapMetric: 'vol' }} />))
  expect(requiredTestValue(host).textContent).toContain('More volume')
  expect(
    requiredTestValue([...requiredTestValue(host).querySelectorAll('button')].find((e) => e.textContent === 'Volume')).getAttribute('aria-pressed'),
  ).toBe('true')
})

const baseS = { workouts: [], unit: 'kg' as const }
const render = (weekStart: number|undefined) => {
  if (!host) {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  }
  void act(() => requiredTestValue(root).render(<Heatmap S={{ ...baseS, weekStart }} onDay={() => {}} />))
}
const dayLabels = () => [...requiredTestValue(host).querySelectorAll<HTMLElement>('.hm-days span')].map((s) => s.textContent)
const lastColumn = () => {
  const cols = requiredTestValue(host).querySelectorAll<HTMLElement>('.hm-grid .hm-col')
  return [...cols[cols.length - 1].querySelectorAll<HTMLElement>('.hm-c')]
}

describe('Heatmap — week start', () => {
  it('rows read Mon/Wed/Fri for a Monday-first week (default)', () => {
    render(undefined)
    expect(dayLabels()).toEqual(['Mon', '', 'Wed', '', 'Fri', '', ''])
  })

  it('shifts the same three labels down a row for a Sunday-first week', () => {
    render(0)
    expect(dayLabels()).toEqual(['', 'Mon', '', 'Wed', '', 'Fri', ''])
  })

  it('the current (rightmost) column starts on the chosen week-start day and includes today', () => {
    render(1)
    let cells = lastColumn()
    expect(new Date(cells[0].title.slice(0, 10) + 'T12:00:00').getDay()).toBe(1)
    expect(cells.map((c) => c.title.slice(0, 10))).toContain(isoOf(new Date()))

    render(0)
    cells = lastColumn()
    expect(new Date(cells[0].title.slice(0, 10) + 'T12:00:00').getDay()).toBe(0)
    expect(cells.map((c) => c.title.slice(0, 10))).toContain(isoOf(new Date()))
  })
})

it.each([0, 1])('retains week start %i when switching the activity metric', (weekStart) => {
  render(weekStart)
  const firstDay = lastColumn()[0].title.slice(0, 10)
  const labels = dayLabels()
  void act(() => requiredTestValue([...requiredTestValue(host).querySelectorAll('button')].find((e) => e.textContent === 'Volume')).click())
  expect(lastColumn()[0].title.slice(0, 10)).toBe(firstDay)
  expect(new Date(firstDay + 'T12:00:00').getDay()).toBe(weekStart)
  expect(dayLabels()).toEqual(labels)
  expect(requiredTestValue(host).textContent).toContain('More volume')
})

// #949: the progress-photo gallery draws photo counts per day with the same chart, no Time/Volume switch.
it('draws given counts per day, with the caller legend and no metric switch', () => {
  const now = new Date()
  const day = (n: number) => {
    const d = new Date(now)
    d.setDate(d.getDate() - n)
    return isoOf(d)
  }
  const counts = { [day(1)]: 1, [day(2)]: 4, [day(3)]: 0 }
  const onDay = vi.fn()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  void act(() =>
    requiredTestValue(root).render(
      <Heatmap
        S={{ workouts: [{ d: day(5), start: 1, end: 60001 }], dayNotes: {} }}
        counts={counts}
        onDay={onDay}
        legend={['Fewer', 'More']}
        countLabel={(n) => n + ' photos'}
      />,
    ),
  )
  expect(requiredTestValue(host).querySelector<HTMLElement>('.seg')).toBeNull()
  expect($(host, '.hm-legend').textContent).toContain('Fewer')
  const cell = (d: string) => [...requiredTestValue(host).querySelectorAll<HTMLElement>('.hm-c[title]')].find((e) => e.title.startsWith(d))
  expect(requiredTestValue(cell(day(2))).title).toBe(day(2) + ' · 4 photos')
  expect(requiredTestValue(cell(day(2))).classList.contains('l4')).toBe(true)
  expect(requiredTestValue(cell(day(3))).classList.contains('l0')).toBe(true)
  expect(requiredTestValue(cell(day(5))).classList.contains('l0')).toBe(true) // a workout is not a photo
  void act(() => requiredTestValue(cell(day(1))).click())
  expect(onDay).toHaveBeenCalledWith(day(1))
})
