/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The line chart (migration-plan.md, D5a): what it draws, the hover date, the hover cleared by new
// points, and the y and x axes.
import { createSignal } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import LineChart, { type LineChartProps } from './LineChart.solid.tsx'
import type { ChartPoint } from './line-chart-core.ts'
import { fmtDate, isoOf } from '../lib/format.ts'
import { $ } from '../test-dom.test-util.ts'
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

const point = (year: number, month: number, day: number, y: number, extra: Partial<ChartPoint> = {}) => ({
  d: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
  t: new Date(year, month - 1, day, 12).getTime(),
  y,
  ...extra,
})

const draw = (props: LineChartProps) => interact(() => root.render(() => <LineChart {...props} />))
function hoverAt(clientX: number) {
  interact(() => $(host, '.chart-i').dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX })))
  return $(host, '.ctip').textContent
}

describe('LineChart (Solid)', () => {
  it('says No data yet without points', () => {
    draw({ points: [] })
    expect($(host, '.empty.small').textContent).toBe('No data yet')
  })

  it('draws a goal, an overlay, each series and the hint, in the svg namespace', () => {
    const pts = [point(2026, 1, 3, 80, { m: 0.5 }), point(2026, 2, 10, 79), point(2026, 3, 20, 81.4, { m: 1 })]
    draw({
      points: pts,
      invert: true,
      goal: 78,
      yHint: { hi: 'Harder' },
      tickPrefix: 'RIR ',
      overlay: { points: pts.map((p) => ({ ...p, y: p.y - 1 })) },
      series: [
        { points: pts, color: 'red' },
        { points: pts.slice(0, 1), color: 'blue' },
      ],
    })
    expect([...host.querySelectorAll('svg *')].every((el) => el.namespaceURI === 'http://www.w3.org/2000/svg')).toBe(
      true,
    )
    const text = [...host.querySelectorAll('text')].map((n) => n.textContent)
    expect(text.some((l) => l?.startsWith('RIR '))).toBe(true)
    expect(text.some((l) => l?.includes('Harder'))).toBe(true)
    const colours = [...host.querySelectorAll('svg *')].map(
      (el) => el.getAttribute('stroke') ?? el.getAttribute('fill'),
    )
    expect(colours).toContain('red')
    expect(colours).toContain('blue')
  })
})

describe('LineChart (Solid) hover', () => {
  it('keeps same-year points compact and names the year across a year', () => {
    const first = point(2026, 1, 15, 70)
    draw({ points: [first, point(2026, 2, 15, 71)], axes: false, unit: 'kg' })
    expect(hoverAt(0)).toBe(`${fmtDate(first.d, true)} · 70 kg`)
    const a = point(2025, 11, 30, 70),
      b = point(2026, 2, 1, 71)
    draw({ points: [a, b], axes: false, unit: 'kg' })
    expect(hoverAt(0)).toBe(`${fmtDate(a.d, true, true)} · 70 kg`)
    expect(hoverAt(340)).toBe(`${fmtDate(b.d, true, true)} · 71 kg`)
  })

  it('keeps a single point compact, and reads the year off timestamps alone', () => {
    const only = point(2026, 7, 4, 70)
    draw({ points: [only], axes: false, unit: 'kg' })
    expect(hoverAt(170)).toBe(`${fmtDate(only.d, true)} · 70 kg`)
    const first = point(2025, 12, 31, 70),
      last = point(2026, 1, 1, 71)
    draw({ points: [first, last].map(({ t, y }) => ({ t, y })), axes: false, unit: 'kg' })
    expect(hoverAt(340)).toBe(`${fmtDate(isoOf(new Date(last.t)), true, true)} · 71 kg`)
  })

  it('clears the marker when the points change, then hovers again', () => {
    const [points, setPoints] = createSignal([point(2026, 1, 1, 80), point(2026, 1, 15, 82)])
    interact(() => root.render(() => <LineChart points={points()} axes={false} unit="kg" />))
    hoverAt(170)
    expect(host.querySelector('.ctip')).toBeTruthy()
    expect(host.querySelector('.cvl')).toBeTruthy()
    expect(host.querySelector('.chl')).toBeTruthy()
    interact(() => setPoints([point(2026, 2, 1, 78), point(2026, 2, 15, 79)]))
    expect(host.querySelector('.ctip')).toBeNull()
    expect(host.querySelector('.cvl')).toBeNull()
    hoverAt(170)
    expect(host.querySelector('.ctip')).toBeTruthy()
    interact(() => $(host, '.chart-i').dispatchEvent(new MouseEvent('mouseleave')))
    expect(host.querySelector('.ctip')).toBeNull()
  })
})

describe('LineChart (Solid) tooltip', () => {
  it('is placed inside the chart from its measured size', () => {
    draw({ points: [point(2026, 1, 1, 80), point(2026, 1, 15, 82)], axes: false })
    const size = (el: Element, sizes: Record<string, number>) => {
      for (const [k, value] of Object.entries(sizes)) Object.defineProperty(el, k, { value, configurable: true })
    }
    size($(host, '.chart-i'), { clientWidth: 340, clientHeight: 150 })
    hoverAt(340)
    const tip = $(host, '.ctip')
    size(tip, { offsetWidth: 100, offsetHeight: 20 })
    hoverAt(0)
    expect($(host, '.ctip')).toBe(tip) // moved, not rebuilt
    expect(tip.style.left).toBe('4px')
    hoverAt(340)
    expect(tip.style.left).toBe('236px')
    expect(tip.style.top).not.toBe('4px') // the last point is high: dropped below it
  })
})

describe('LineChart (Solid) axes', () => {
  const xLabels = (points: ChartPoint[], h = 150) => {
    draw({ points, h, axes: true, unit: 'kg' })
    return [...host.querySelectorAll('text')]
      .filter((n) => n.getAttribute('y') === String(h - 7))
      .map((n) => n.textContent)
  }
  const at = (year: number, month: number, day: number, hour: number, y: number) => ({
    t: new Date(year, month - 1, day, hour).getTime(),
    y,
  })

  it('labels the zero line 0, never -0', () => {
    draw({ points: [point(2026, 1, 1, 70), point(2026, 1, 8, 9999)], axes: true })
    const labels = [...host.querySelectorAll('text')].map((n) => n.textContent)
    expect(labels).toContain('0')
    expect(labels.some((l) => /^[-−]0$/.test(l ?? ''))).toBe(false)
  })

  it('writes each date once, and months with their year over more than a year', () => {
    expect(xLabels([at(2026, 10, 16, 10, 50), at(2026, 10, 17, 18, 60)])).toEqual(['16 Oct', '17 Oct'])
    expect(xLabels([at(2026, 10, 16, 9, 50), at(2026, 10, 16, 19, 60)])).toEqual(['16 Oct'])
    expect(xLabels([at(2026, 10, 1, 12, 50), at(2026, 10, 15, 12, 60)])).toEqual(['1 Oct', '8 Oct', '15 Oct'])
    const long = xLabels([at(2025, 3, 18, 12, 50), at(2026, 10, 17, 12, 60)])
    expect(long[0]).toBe("Apr '25")
    expect(long.at(-1)).toBe("Oct '26")
    expect(new Set(long).size).toBe(long.length)
    expect(xLabels([at(2025, 10, 20, 12, 50), at(2026, 9, 30, 12, 60)]).every((l) => !l?.includes("'"))).toBe(true)
  })

  it('gives the months their year at exactly 366 days, where Apr comes round again', () => {
    const edge = xLabels([at(2025, 3, 31, 0, 50), at(2026, 4, 1, 0, 60)])
    expect(edge[0]).toBe("Apr '25")
    expect(edge.at(-1)).toBe("Apr '26")
    expect(new Set(edge).size).toBe(edge.length)
  })
})
