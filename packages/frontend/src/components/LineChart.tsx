import * as stylex from '@stylexjs/stylex'
import { styles } from './LineChart.styles.ts'
import { useLayoutEffect, useRef, useState } from 'react'
import type { MouseEvent, ReactElement, TouchEvent } from 'react'
import { fmtNum, fmtDate, MONTHS, isoOf } from '../lib/format.ts'

const W = 340 // viewBox width; the svg stretches to its container, height comes from `h`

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

export interface LineChartProps {
  points: ChartPoint[] | null | undefined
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

interface HoverPoint {
  x: number
  y: number
  t: number
  iso: string
  v: number
  note: string | undefined
}

interface XTick {
  t: number
  txt: string
  anchor?: 'start' | 'middle' | 'end'
}

export default function LineChart({
  points,
  h = 150,
  unit = '',
  color = 'var(--acc)',
  axes = true,
  goal = null,
  invert = false,
  series = null,
  yHint = null,
  tickPrefix = '',
  overlay = null,
}: LineChartProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<HoverPoint | null>(null)

  // A new dataset has different coordinates and meaning, so never carry the previous
  // point selection into it. Layout timing removes the marker before the new chart paints.
  useLayoutEffect(() => {
    setHover(null)
  }, [points])

  // The tooltip is placed after layout, from its measured size, because the chart
  // lives in an overflow-clipped box: a fixed half-width offset (what this used to
  // do) hangs the label off the edge on the first and last point, and the clip then
  // eats it. Reading offsetWidth here also covers translated labels, which are not
  // all the same length. Writing straight to the node's style keeps this off the
  // render path — hover fires on every mouse move.
  useLayoutEffect(() => {
    const tip = tipRef.current,
      wrap = wrapRef.current
    if (!hover || !tip || !wrap) return
    const cw = wrap.clientWidth,
      ch = wrap.clientHeight
    const tw = tip.offsetWidth,
      th = tip.offsetHeight
    const M = 4 // breathing room against the clip
    const cx = (hover.x / W) * cw,
      cy = (hover.y / h) * ch
    tip.style.left = Math.max(M, Math.min(cw - tw - M, cx - tw / 2)) + 'px'
    // Parked at the top, but dropped below the point when the point sits high
    // enough that the label would cover the very value it is reporting.
    tip.style.top = (cy < th + 14 ? Math.min(ch - th - M, cy + 14) : M) + 'px'
  })

  if (!points || points.length === 0) return <div className="empty small">No data yet</div>
  const H = h
  const P = { l: axes ? (tickPrefix ? 44 : 34) : 8, r: 12, t: yHint?.hi ? 24 : 10, b: axes ? 22 : 8 }
  const first = points[0]!
  const single = points.length === 1
  const pts = single ? [first, first] : points
  const multiSeries = Array.isArray(series) && series.length > 0 ? series : null
  const multi = multiSeries != null
  const over = !multi && overlay && (overlay.points?.length ?? 0) > 1 ? overlay : null
  const ys = multiSeries ? multiSeries.flatMap((s) => s.points.map((p) => p.y)) : pts.map((p) => p.y)
  if (over) ys.push(...over.points.map((p) => p.y))
  let ymin = Math.min(...ys),
    ymax = Math.max(...ys)
  if (goal != null && isFinite(goal)) {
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
    return P.t + (invert ? f : 1 - f) * (H - P.t - P.b)
  }

  const gridlines: ReactElement[] = []
  if (axes) {
    const range = ymax - ymin,
      raw = range / 3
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
      const y = Y(v)
      gridlines.push(
        <g key={'y' + v}>
          <line x1={P.l} y1={y} x2={W - P.r} y2={y} stroke="var(--sep-op)" strokeWidth="1" />
          <text x={P.l - 5} y={y + 3.5} textAnchor="end" fontSize="9.5" fill="var(--label-2)">
            {tickPrefix}
            {fmtNum(v)}
          </text>
        </g>,
      )
    }
    const d0 = new Date(t0),
      d1 = new Date(t1)
    const ticks: XTick[] = []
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
        const tk: XTick = {
          t: tv,
          txt: dd.getDate() + ' ' + (MONTHS[dd.getMonth()] ?? ''),
          anchor: i === 0 ? 'start' : i === 2 ? 'end' : 'middle',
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
    const every = Math.max(1, Math.ceil(ticks.length / 7))
    ticks.forEach((tk, i) => {
      if (i % every) return
      const x = X(tk.t)
      gridlines.push(
        <g key={'x' + i}>
          <line x1={x} y1={P.t} x2={x} y2={H - P.b} stroke="var(--sep-op)" strokeWidth="1" />
          <text x={x} y={H - 7} textAnchor={tk.anchor || 'middle'} fontSize="9.5" fill="var(--label-2)">
            {tk.txt}
          </text>
        </g>,
      )
    })
  }

  const poly = pts.map((p) => X(p.t).toFixed(1) + ',' + Y(p.y).toFixed(1)).join(' ')
  const last = lastPt
  const gid = 'g' + Math.round(t0 % 1e7) + '_' + H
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

  const onMove = (e: MouseEvent<HTMLDivElement> | TouchEvent<HTMLDivElement>) => {
    const c = 'touches' in e ? e.touches[0] : e
    if (!c || c.clientX === undefined) return
    const svg = svgRef.current
    if (!svg) return
    const r = svg.getBoundingClientRect()
    const w = r.width || W
    const vx = ((c.clientX - r.left) / w) * W
    let best = hoverPts[0]
    if (!best) return
    for (const p of hoverPts) if (Math.abs(p.x - vx) < Math.abs(best.x - vx)) best = p
    setHover(best)
  }

  return (
    <div
      className="chart-i"
      ref={wrapRef}
      onMouseMove={onMove}
      onMouseDown={onMove}
      onMouseLeave={() => setHover(null)}
      onTouchStart={onMove}
      onTouchMove={onMove}
    >
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ aspectRatio: `${W}/${H}` }}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity=".18" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {gridlines}
        {yHint?.hi && (
          <text x="2" y="11" fontSize="9.5" fill="var(--label-2)">
            ↑ {yHint.hi}
          </text>
        )}
        {goal != null && isFinite(goal) && (
          <>
            <line
              x1={P.l}
              y1={Y(goal)}
              x2={W - P.r}
              y2={Y(goal)}
              stroke="var(--gold-ink)"
              strokeWidth="1.6"
              strokeDasharray="7 4"
            />
            <text
              x={W - P.r - 2}
              y={Y(goal) - 5}
              textAnchor="end"
              fontSize="9.5"
              fontWeight="700"
              fill="var(--gold-ink)"
            >
              {fmtNum(goal)}
            </text>
          </>
        )}
        {/* The first series is drawn widest and underneath, each next one thinner on top, so
            lines that share their values show as nested stripes instead of hiding each other. */}
        {multiSeries ? (
          multiSeries.map((s, k) => {
            const sw = 2 + (multiSeries.length - 1 - k) * 2.4
            return (
              <g key={'s' + k}>
                {s.points.length > 1 && (
                  <polyline
                    points={s.points.map((p) => X(p.t).toFixed(1) + ',' + Y(p.y).toFixed(1)).join(' ')}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={sw}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                )}
                {s.points.map((p, i) => (
                  <circle key={i} cx={X(p.t)} cy={Y(p.y)} r={sw / 2 + 1.2} fill={s.color} />
                ))}
              </g>
            )
          })
        ) : (
          <>
            <polygon points={`${P.l},${H - P.b} ${poly} ${X(last.t).toFixed(1)},${H - P.b}`} fill={`url(#${gid})`} />
            <polyline
              points={poly}
              fill="none"
              stroke={color}
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {marked &&
              pts.map((p, i) =>
                p.m == null ? null : (
                  <circle
                    key={'m' + i}
                    cx={X(p.t)}
                    cy={Y(p.y)}
                    r={2.4 + p.m * 3}
                    fill={color}
                    opacity={0.3 + p.m * 0.7}
                  />
                ),
              )}
            <circle cx={X(last.t)} cy={Y(last.y)} r="4" fill={color} />
            {over && (
              <polyline
                className="chart-overlay"
                points={over.points.map((p) => X(p.t).toFixed(1) + ',' + Y(p.y).toFixed(1)).join(' ')}
                fill="none"
                stroke={over.color || 'var(--label-2)'}
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
          </>
        )}
        {hover && (
          <g>
            <line
              className="cvl"
              x1={hover.x}
              y1={P.t}
              x2={hover.x}
              y2={H - P.b}
              stroke="var(--label-3)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            {multiSeries ? (
              multiSeries.map((s, k) =>
                s.points
                  .filter((p) => p.t === hover.t)
                  .map((p, i) => (
                    <circle
                      key={k + '_' + i}
                      cx={X(p.t)}
                      cy={Y(p.y)}
                      r="4.5"
                      fill={s.color}
                      stroke="var(--bg)"
                      strokeWidth="2"
                    />
                  )),
              )
            ) : (
              <>
                <line
                  className="chl"
                  x1={P.l}
                  y1={hover.y}
                  x2={W - P.r}
                  y2={hover.y}
                  stroke="var(--label-3)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle cx={hover.x} cy={hover.y} r="5" fill={color} stroke="var(--bg)" strokeWidth="2" />
              </>
            )}
          </g>
        )}
      </svg>
      {hover && (
        <div className={'ctip ' + stylex.props(styles.ctip).className} ref={tipRef}>
          {multi ? (
            <>
              {fmtDate(hover.iso, true, showYear)}
              {hover.note ? ' · ' + hover.note : ''}
            </>
          ) : (
            <>
              {fmtDate(hover.iso, true, showYear)} · {fmtNum(hover.v)}
              {unit ? ' ' + unit : ''}
              {hover.note ? ' · ' + hover.note : ''}
            </>
          )}
        </div>
      )}
    </div>
  )
}
