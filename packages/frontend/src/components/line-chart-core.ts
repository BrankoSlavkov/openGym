// The line chart's drawing math, shared by LineChart.tsx (React) and LineChart.solid.tsx (Solid)
// (migration-plan.md, D5a). Everything the SVG shows is worked out here from the points and options;
// the two components only lay it out, so they draw the same paths, ticks and labels. The pointer and
// the tooltip are line-chart-hover.ts.
//
// points: [{ t: ms, y: num, d?: iso, m?: 0..1, note?: str }] sorted by t.
//   m    marks the point — a second reading carried by the same dot (bigger and more solid =
//        more of it). Used for effort on the weight curve, where the two belong on one line:
//        the same weight with less left in the tank is not the same session.
//   note extra text for that point's tooltip.
// opts: { h, unit, color, axes, goal, invert, series }
//   invert flips the y axis, for a scale that counts down as it gets harder (RIR). Without it
//   a curve of reps-in-reserve reads upside down, with the hardest sets at the floor.
//   yHint names the direction of the y axis in words ({ hi: 'Harder' }), drawn over the axis, for a
//   scale whose numbers alone read the wrong way round (RIR, where 0 is the hardest set).
//   tickPrefix goes in front of every y tick ("RIR 0"), so the axis says which scale it counts.
//   series draws several lines instead of one: [{ points, color }] (issue #145, one per set
//   number). `points` then only anchors the hover — one per date, its `note` the tooltip — and
//   the y axis spans every series.
//   overlay draws one more line over the main one, { points: [{ t, y }], color } (the body-weight
//   average): no dots, no fill, no hover of its own, but the y axis spans it too.
import { fmtNum, MONTHS, isoOf } from '../lib/format.ts'

/** viewBox width; the svg stretches to its container, height comes from `h`. */
export const W = 340

/** One point on the chart: `t` in ms, `y` the value, `d` its ISO date, `m` a 0..1 mark, `note` tooltip text. */
export interface ChartPoint {
  t: number
  y: number
  d?: string
  m?: number | null
  note?: string
}

/** One extra line in `series` mode. */
export interface ChartSeries {
  points: ChartPoint[]
  color: string
}

/** The line drawn over the main one (no dots, no hover). */
export interface ChartOverlay {
  points: ChartPoint[]
  color?: string
}

/** The options both components take, with their defaults applied by `chartOptions`. */
export interface ChartOptions {
  h?: number
  unit?: string
  color?: string
  axes?: boolean
  goal?: number | null
  invert?: boolean
  series?: ChartSeries[] | null
  yHint?: { hi?: string } | null
  tickPrefix?: string
  overlay?: ChartOverlay | null
}

export interface HoverPoint {
  x: number
  y: number
  t: number
  iso: string
  v: number
  note: string | undefined
}

export interface YTick {
  key: string
  y: number
  label: string
}

export interface XTick {
  key: string
  x: number
  txt: string
  anchor: 'start' | 'middle' | 'end'
}

export interface Dot {
  key: string
  cx: number
  cy: number
  r: number
  opacity?: number
}

export interface SeriesLine {
  key: string
  color: string
  width: number
  /** The polyline's points, null for a series of one point (dots only). */
  line: string | null
  dots: Dot[]
}

export interface ChartModel {
  H: number
  P: { l: number; r: number; t: number; b: number }
  color: string
  gid: string
  yTicks: YTick[]
  xTicks: XTick[]
  hint: string | null
  goal: { y: number; label: string } | null
  series: SeriesLine[] | null
  /** Single-line mode: the filled area, the line, the marks, the last point and the overlay. */
  area: string
  line: string
  marks: Dot[]
  last: { cx: number; cy: number }
  overlay: { line: string; color: string } | null
  hoverPts: HoverPoint[]
  showYear: boolean
  /** The series dots at a hovered date, ringed (series mode). */
  hoverDots: (t: number) => (Dot & { color: string })[]
}

const xy = (X: (t: number) => number, Y: (y: number) => number, ps: ChartPoint[]) =>
  ps.map((p) => X(p.t).toFixed(1) + ',' + Y(p.y).toFixed(1)).join(' ')

/** The month or date labels under the plot (before thinning to every n-th). */
function xLabels(t0: number, t1: number, single: boolean): { t: number; txt: string; anchor?: XTick['anchor'] }[] {
  const d0 = new Date(t0),
    d1 = new Date(t1)
  const ticks: { t: number; txt: string; anchor?: XTick['anchor'] }[] = []
  let m = new Date(d0.getFullYear(), d0.getMonth() + 1, 1)
  while (m <= d1) {
    ticks.push({ t: +m, txt: MONTHS[m.getMonth()] ?? '' })
    m = new Date(m.getFullYear(), m.getMonth() + 1, 1)
  }
  if (ticks.length === 0 && !single) {
    // Start, middle and end. A span of a day or two gives the same date twice ("16 Oct | 17 Oct |
    // 17 Oct"), so each date is written once: the end kept over a middle that reads the same,
    // and a span inside one day gets one date, in the middle.
    for (let i = 0; i <= 2; i++) {
      const tv = t0 + ((t1 - t0) * i) / 2,
        dd = new Date(tv)
      const tk = {
        t: tv,
        txt: dd.getDate() + ' ' + (MONTHS[dd.getMonth()] ?? ''),
        anchor: (i === 0 ? 'start' : i === 2 ? 'end' : 'middle') as XTick['anchor'],
      }
      if (ticks.length && ticks[ticks.length - 1]!.txt === tk.txt) {
        if (i === 2) ticks[ticks.length - 1] = tk
        continue
      }
      ticks.push(tk)
    }
    // One tick left (`only` set and no second one): centre it.
    const only = ticks[0]
    if (only && !ticks[1]) ticks[0] = { ...only, t: (t0 + t1) / 2, anchor: 'middle' }
  } else if (ticks.length >= 13) {
    // Twelve month names come round again from the thirteenth month on ("Apr | … | Mar | Apr"),
    // so each month then says its year: "Apr '25". Counted in months, not milliseconds, so a span
    // of exactly a year and a day, or one across a clock change, is caught as well.
    for (const tk of ticks) tk.txt += " '" + String(new Date(tk.t).getFullYear()).slice(2)
  }
  return ticks
}

/** Everything the chart draws for these points; `points` must not be empty. */
export function chartModel(points: ChartPoint[], o: ChartOptions = {}): ChartModel {
  const H = o.h ?? 150
  const axes = o.axes ?? true
  const color = o.color ?? 'var(--acc)'
  const goal = o.goal ?? null
  const tickPrefix = o.tickPrefix ?? ''
  const P = { l: axes ? (tickPrefix ? 44 : 34) : 8, r: 12, t: o.yHint?.hi ? 24 : 10, b: axes ? 22 : 8 }
  const first = points[0]!
  const single = points.length === 1
  const pts = single ? [first, first] : points
  const multiSeries = Array.isArray(o.series) && o.series.length > 0 ? o.series : null
  const ov = o.overlay
  const over = !multiSeries && ov && (ov.points?.length ?? 0) > 1 ? ov : null
  const ys = multiSeries ? multiSeries.flatMap((s) => s.points.map((p) => p.y)) : pts.map((p) => p.y)
  if (over) ys.push(...over.points.map((p) => p.y))
  let ymin = Math.min(...ys),
    ymax = Math.max(...ys)
  const hasGoal = goal != null && isFinite(goal)
  if (hasGoal) {
    ymin = Math.min(ymin, goal)
    ymax = Math.max(ymax, goal)
  }
  if (ymin === ymax) {
    ymin -= 1
    ymax += 1
  }
  const pad = (ymax - ymin) * 0.12
  ymin -= pad
  ymax += pad
  const lastPt = pts[pts.length - 1]!
  const t0 = first.t,
    t1 = lastPt.t || t0 + 1
  const X = (t: number) => (t1 === t0 ? (P.l + W - P.r) / 2 : P.l + ((t - t0) / (t1 - t0)) * (W - P.l - P.r))
  const Y = (y: number) => {
    const f = (y - ymin) / (ymax - ymin)
    return P.t + (o.invert ? f : 1 - f) * (H - P.t - P.b)
  }

  const yTicks: YTick[] = []
  const xTicks: XTick[] = []
  if (axes) {
    const raw = (ymax - ymin) / 3
    const pow = Math.pow(10, Math.floor(Math.log10(raw)))
    let step = 10 * pow
    for (const m of [1, 2, 2.5, 5, 10])
      if (raw <= m * pow) {
        step = m * pow
        break
      }
    for (let v0 = Math.ceil(ymin / step) * step; v0 <= ymax + 1e-9; v0 += step) {
      // Snapped to the step, so adding it up never drifts, and `|| 0` turns the -0 that
      // Math.ceil gives a range just under zero into a plain 0 instead of a "-0" label.
      const v = Math.round(v0 / step) * step || 0
      yTicks.push({ key: 'y' + v, y: Y(v), label: tickPrefix + fmtNum(v) })
    }
    const ticks = xLabels(t0, t1, single)
    const every = Math.max(1, Math.ceil(ticks.length / 7))
    ticks.forEach((tk, i) => {
      if (i % every) return
      xTicks.push({ key: 'x' + i, x: X(tk.t), txt: tk.txt, anchor: tk.anchor || 'middle' })
    })
  }

  const hoverSource = single ? [first] : points
  const hoverDates = hoverSource.map((p) => p.d || isoOf(new Date(p.t)))
  const showYear = new Set(hoverDates.map((iso) => new Date(iso + 'T12:00:00').getFullYear())).size > 1
  const hoverPts: HoverPoint[] = hoverSource.map((p, i) => ({
    x: X(p.t),
    y: Y(p.y),
    t: p.t,
    iso: hoverDates[i] ?? '',
    v: p.y,
    note: p.note,
  }))
  const marked = points.some((p) => p.m != null)
  const poly = xy(X, Y, pts)
  // The first series is drawn widest and underneath, each next one thinner on top, so lines that
  // share their values show as nested stripes instead of hiding each other.
  const widthOf = (k: number) => 2 + ((multiSeries?.length ?? 1) - 1 - k) * 2.4
  return {
    H,
    P,
    color,
    gid: 'g' + Math.round(t0 % 1e7) + '_' + H,
    yTicks,
    xTicks,
    hint: o.yHint?.hi || null,
    goal: hasGoal ? { y: Y(goal), label: fmtNum(goal) } : null,
    series: multiSeries
      ? multiSeries.map((s, k) => ({
          key: 's' + k,
          color: s.color,
          width: widthOf(k),
          line: s.points.length > 1 ? xy(X, Y, s.points) : null,
          dots: s.points.map((p, i) => ({ key: String(i), cx: X(p.t), cy: Y(p.y), r: widthOf(k) / 2 + 1.2 })),
        }))
      : null,
    area: `${P.l},${H - P.b} ${poly} ${X(lastPt.t).toFixed(1)},${H - P.b}`,
    line: poly,
    marks: marked
      ? pts.flatMap((p, i) =>
          p.m == null ? [] : [{ key: 'm' + i, cx: X(p.t), cy: Y(p.y), r: 2.4 + p.m * 3, opacity: 0.3 + p.m * 0.7 }],
        )
      : [],
    last: { cx: X(lastPt.t), cy: Y(lastPt.y) },
    overlay: over ? { line: xy(X, Y, over.points), color: over.color || 'var(--label-2)' } : null,
    hoverPts,
    showYear,
    hoverDots: (t) =>
      (multiSeries ?? []).flatMap((s, k) =>
        s.points
          .filter((p) => p.t === t)
          .map((p, i) => ({ key: k + '_' + i, cx: X(p.t), cy: Y(p.y), r: 4.5, color: s.color })),
      ),
  }
}
