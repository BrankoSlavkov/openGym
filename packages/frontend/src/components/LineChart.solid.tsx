/** @jsxImportSource @solidjs/web */
// The line chart in Solid (migration-plan.md, D5a), beside LineChart.tsx until the React callers are
// gone. The scales, ticks and paths are line-chart-core.ts, the hover line-chart-hover.ts, both shared,
// so both draw the same SVG. The model is a memo over the points and options; a hover only moves the
// marker and the tooltip.
import { createEffect, createMemo, createSignal, For, Show } from 'solid-js'
import { sx } from '../solid/sx.ts'
import { styles } from './LineChart.styles.ts'
import {
  W,
  chartModel,
  type ChartModel,
  type ChartOptions,
  type ChartPoint,
  type HoverPoint,
} from './line-chart-core.ts'
import { eventClientX, nearestPoint, placeTip, tipText } from './line-chart-hover.ts'

export type { ChartPoint, ChartSeries, ChartOverlay } from './line-chart-core.ts'

export interface LineChartProps extends ChartOptions {
  points: ChartPoint[] | null | undefined
}

export default function LineChart(props: LineChartProps) {
  let svg: SVGSVGElement | undefined
  let wrap: HTMLDivElement | undefined
  let tip: HTMLDivElement | undefined
  const model = createMemo(() => {
    const points = props.points
    if (!points || !points.length) return null
    return chartModel(points, {
      h: props.h,
      color: props.color,
      axes: props.axes,
      goal: props.goal,
      invert: props.invert,
      series: props.series,
      yHint: props.yHint,
      tickPrefix: props.tickPrefix,
      overlay: props.overlay,
    })
  })
  // The hover belongs to the model it was taken on: a new dataset has other coordinates and meaning,
  // so the marker is gone the moment the model changes, without an effect writing it back.
  const [picked, setPicked] = createSignal<{ m: ChartModel; p: HoverPoint } | null>(null)
  const shown = createMemo(() => {
    const h = picked()
    return h && h.m === model() ? h : null
  })
  const hover = () => shown()?.p
  createEffect(shown, (h) => {
    if (h && tip && wrap) placeTip(tip, wrap, h.p, h.m.H)
  })
  const onMove = (e: MouseEvent | TouchEvent) => {
    const m = model()
    const x = eventClientX(e)
    if (!m || x === undefined || !svg) return
    const best = nearestPoint(m.hoverPts, x, svg.getBoundingClientRect())
    if (best) setPicked((h) => (h && h.m === m && h.p === best ? h : { m, p: best }))
  }

  return (
    <Show when={model()} fallback={<div class="empty small">No data yet</div>}>
      {(m) => (
        <div
          class="chart-i"
          ref={(el) => (wrap = el)}
          onMouseMove={onMove}
          onMouseDown={onMove}
          onMouseLeave={() => setPicked(null)}
          onTouchStart={onMove}
          onTouchMove={onMove}
        >
          <svg
            ref={(el) => (svg = el)}
            viewBox={`0 0 ${W} ${m().H}`}
            preserveAspectRatio="none"
            style={{ 'aspect-ratio': `${W}/${m().H}` }}
          >
            <defs>
              <linearGradient id={m().gid} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color={m().color} stop-opacity=".18" />
                <stop offset="1" stop-color={m().color} stop-opacity="0" />
              </linearGradient>
            </defs>
            <For each={m().yTicks} keyed={(tk) => tk.key}>
              {(tk) => (
                <g>
                  <line x1={m().P.l} y1={tk().y} x2={W - m().P.r} y2={tk().y} stroke="var(--sep-op)" stroke-width="1" />
                  <text x={m().P.l - 5} y={tk().y + 3.5} text-anchor="end" font-size="9.5" fill="var(--label-2)">
                    {tk().label}
                  </text>
                </g>
              )}
            </For>
            <For each={m().xTicks} keyed={(tk) => tk.key}>
              {(tk) => (
                <g>
                  <line
                    x1={tk().x}
                    y1={m().P.t}
                    x2={tk().x}
                    y2={m().H - m().P.b}
                    stroke="var(--sep-op)"
                    stroke-width="1"
                  />
                  <text x={tk().x} y={m().H - 7} text-anchor={tk().anchor} font-size="9.5" fill="var(--label-2)">
                    {tk().txt}
                  </text>
                </g>
              )}
            </For>
            <Show when={m().hint}>
              <text x="2" y="11" font-size="9.5" fill="var(--label-2)">
                ↑ {m().hint}
              </text>
            </Show>
            <Show when={m().goal}>
              {(g) => (
                <>
                  <line
                    x1={m().P.l}
                    y1={g().y}
                    x2={W - m().P.r}
                    y2={g().y}
                    stroke="var(--gold-ink)"
                    stroke-width="1.6"
                    stroke-dasharray="7 4"
                  />
                  <text
                    x={W - m().P.r - 2}
                    y={g().y - 5}
                    text-anchor="end"
                    font-size="9.5"
                    font-weight="700"
                    fill="var(--gold-ink)"
                  >
                    {g().label}
                  </text>
                </>
              )}
            </Show>
            <Show when={m().series} fallback={<MainLine m={m()} />}>
              {(series) => (
                <For each={series()} keyed={(s) => s.key}>
                  {(s) => (
                    <g>
                      <Show when={s().line}>
                        <polyline
                          points={s().line ?? ''}
                          fill="none"
                          stroke={s().color}
                          stroke-width={s().width}
                          stroke-linejoin="round"
                          stroke-linecap="round"
                        />
                      </Show>
                      <For each={s().dots} keyed={(d) => d.key}>
                        {(d) => <circle cx={d().cx} cy={d().cy} r={d().r} fill={s().color} />}
                      </For>
                    </g>
                  )}
                </For>
              )}
            </Show>
            <Show when={hover()}>{(h) => <HoverMarks m={m()} h={h()} />}</Show>
          </svg>
          <Show when={hover()}>
            {(h) => (
              <div {...sx('ctip', styles.ctip)} ref={(el) => (tip = el)}>
                {tipText(h(), m(), props.unit ?? '')}
              </div>
            )}
          </Show>
        </div>
      )}
    </Show>
  )
}

/** The filled area, the line, its marks, the last point and the overlay (single-line mode). */
function MainLine(props: { m: ChartModel }) {
  return (
    <>
      <polygon points={props.m.area} fill={`url(#${props.m.gid})`} />
      <polyline
        points={props.m.line}
        fill="none"
        stroke={props.m.color}
        stroke-width="2.5"
        stroke-linejoin="round"
        stroke-linecap="round"
      />
      <For each={props.m.marks} keyed={(d) => d.key}>
        {(d) => <circle cx={d().cx} cy={d().cy} r={d().r} fill={props.m.color} opacity={d().opacity} />}
      </For>
      <circle cx={props.m.last.cx} cy={props.m.last.cy} r="4" fill={props.m.color} />
      <Show when={props.m.overlay}>
        {(o) => (
          <polyline
            class="chart-overlay"
            points={o().line}
            fill="none"
            stroke={o().color}
            stroke-width="2"
            stroke-linejoin="round"
            stroke-linecap="round"
          />
        )}
      </Show>
    </>
  )
}

/** The dashed cross through the hovered point and its ringed dot (or every series' dot at that date). */
function HoverMarks(props: { m: ChartModel; h: HoverPoint }) {
  return (
    <g>
      <line
        class="cvl"
        x1={props.h.x}
        y1={props.m.P.t}
        x2={props.h.x}
        y2={props.m.H - props.m.P.b}
        stroke="var(--label-3)"
        stroke-width="1"
        stroke-dasharray="3 3"
      />
      <Show
        when={props.m.series}
        fallback={
          <>
            <line
              class="chl"
              x1={props.m.P.l}
              y1={props.h.y}
              x2={W - props.m.P.r}
              y2={props.h.y}
              stroke="var(--label-3)"
              stroke-width="1"
              stroke-dasharray="3 3"
            />
            <circle cx={props.h.x} cy={props.h.y} r="5" fill={props.m.color} stroke="var(--bg)" stroke-width="2" />
          </>
        }
      >
        <For each={props.m.hoverDots(props.h.t)} keyed={(d) => d.key}>
          {(d) => <circle cx={d().cx} cy={d().cy} r={d().r} fill={d().color} stroke="var(--bg)" stroke-width="2" />}
        </For>
      </Show>
    </g>
  )
}
