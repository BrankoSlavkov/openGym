import * as stylex from '@stylexjs/stylex'
import { styles } from './LineChart.styles.ts'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent, TouchEvent } from 'react'
import { W, chartModel, type ChartOptions, type ChartPoint, type HoverPoint } from './line-chart-core.ts'
import { eventClientX, nearestPoint, placeTip, tipText } from './line-chart-hover.ts'

// The math (scales, ticks, paths) is line-chart-core.ts, the hover line-chart-hover.ts, both shared with
// LineChart.solid.tsx (migration-plan.md, D5a); the options are described there.
export type { ChartPoint, ChartSeries, ChartOverlay } from './line-chart-core.ts'

export interface LineChartProps extends ChartOptions {
  points: ChartPoint[] | null | undefined
}

export default function LineChart(props: LineChartProps) {
  const { points, h = 150, unit = '', series = null, yHint = null, tickPrefix = '', overlay = null } = props
  const { color = 'var(--acc)', axes = true, goal = null, invert = false } = props
  const svgRef = useRef<SVGSVGElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<HoverPoint | null>(null)

  // A new dataset has different coordinates and meaning, so never carry the previous
  // point selection into it. Layout timing removes the marker before the new chart paints.
  useLayoutEffect(() => {
    setHover(null)
  }, [points])

  // Placed after layout, from its measured size (line-chart-hover.ts placeTip).
  useLayoutEffect(() => {
    const tip = tipRef.current,
      wrap = wrapRef.current
    if (!hover || !tip || !wrap) return
    placeTip(tip, wrap, hover, h)
  })

  const m = useMemo(
    () =>
      points && points.length
        ? chartModel(points, { h, color, axes, goal, invert, series, yHint, tickPrefix, overlay })
        : null,
    [points, h, color, axes, goal, invert, series, yHint, tickPrefix, overlay],
  )
  if (!m) return <div className="empty small">No data yet</div>
  const { H, P } = m

  const onMove = (e: MouseEvent<HTMLDivElement> | TouchEvent<HTMLDivElement>) => {
    const x = eventClientX(e)
    const svg = svgRef.current
    if (x === undefined || !svg) return
    const best = nearestPoint(m.hoverPts, x, svg.getBoundingClientRect())
    if (best) setHover(best)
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
          <linearGradient id={m.gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={m.color} stopOpacity=".18" />
            <stop offset="1" stopColor={m.color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {m.yTicks.map((tk) => (
          <g key={tk.key}>
            <line x1={P.l} y1={tk.y} x2={W - P.r} y2={tk.y} stroke="var(--sep-op)" strokeWidth="1" />
            <text x={P.l - 5} y={tk.y + 3.5} textAnchor="end" fontSize="9.5" fill="var(--label-2)">
              {tk.label}
            </text>
          </g>
        ))}
        {m.xTicks.map((tk) => (
          <g key={tk.key}>
            <line x1={tk.x} y1={P.t} x2={tk.x} y2={H - P.b} stroke="var(--sep-op)" strokeWidth="1" />
            <text x={tk.x} y={H - 7} textAnchor={tk.anchor} fontSize="9.5" fill="var(--label-2)">
              {tk.txt}
            </text>
          </g>
        ))}
        {m.hint && (
          <text x="2" y="11" fontSize="9.5" fill="var(--label-2)">
            ↑ {m.hint}
          </text>
        )}
        {m.goal && (
          <>
            <line
              x1={P.l}
              y1={m.goal.y}
              x2={W - P.r}
              y2={m.goal.y}
              stroke="var(--gold-ink)"
              strokeWidth="1.6"
              strokeDasharray="7 4"
            />
            <text
              x={W - P.r - 2}
              y={m.goal.y - 5}
              textAnchor="end"
              fontSize="9.5"
              fontWeight="700"
              fill="var(--gold-ink)"
            >
              {m.goal.label}
            </text>
          </>
        )}
        {m.series ? (
          m.series.map((s) => (
            <g key={s.key}>
              {s.line && (
                <polyline
                  points={s.line}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={s.width}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}
              {s.dots.map((d) => (
                <circle key={d.key} cx={d.cx} cy={d.cy} r={d.r} fill={s.color} />
              ))}
            </g>
          ))
        ) : (
          <>
            <polygon points={m.area} fill={`url(#${m.gid})`} />
            <polyline
              points={m.line}
              fill="none"
              stroke={m.color}
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {m.marks.map((d) => (
              <circle key={d.key} cx={d.cx} cy={d.cy} r={d.r} fill={m.color} opacity={d.opacity} />
            ))}
            <circle cx={m.last.cx} cy={m.last.cy} r="4" fill={m.color} />
            {m.overlay && (
              <polyline
                className="chart-overlay"
                points={m.overlay.line}
                fill="none"
                stroke={m.overlay.color}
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
            {m.series ? (
              m
                .hoverDots(hover.t)
                .map((d) => (
                  <circle key={d.key} cx={d.cx} cy={d.cy} r={d.r} fill={d.color} stroke="var(--bg)" strokeWidth="2" />
                ))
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
                <circle cx={hover.x} cy={hover.y} r="5" fill={m.color} stroke="var(--bg)" strokeWidth="2" />
              </>
            )}
          </g>
        )}
      </svg>
      {hover && (
        <div className={'ctip ' + stylex.props(styles.ctip).className} ref={tipRef}>
          {tipText(hover, m, unit)}
        </div>
      )}
    </div>
  )
}
