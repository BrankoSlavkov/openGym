/** @jsxImportSource @solidjs/web */
// The activity heatmap in Solid (migration-plan.md, D5a), beside Heatmap.tsx until Stats (D5b) is
// Solid. The counting, shading and the grid are heatmap-core.ts, shared with the React one; the grid
// is one memo over the profile, the metric and the counts. The 53 x 7 cells are kept by place, so a
// profile edit only writes the classes and titles that changed.
import { createMemo, createSignal, For, onSettled, Show, untrack } from 'solid-js'
import { sx } from '../solid/sx.ts'
import Segmented from './ui/Segmented.solid.tsx'
import type { AppState } from '../lib/domain-types.ts'
import { componentStyles, styles } from './Heatmap.styles.ts'
import { heatmapModel, normalizeMetric, METRIC_OPTIONS, type HeatCell, type Metric } from './heatmap-core.ts'

export interface HeatmapProps {
  S: AppState
  onDay?: (iso: string) => void
  metric?: Metric
  onMetricChange?: (metric: Metric) => void
  counts?: Readonly<Record<string, number>>
  legend?: readonly [string, string]
  countLabel?: (count: number) => string
}

/** One day. Whether it takes a tap can change in place (its first workout), so it is read live. */
function Cell(props: { c: HeatCell; onDay: (iso: string) => void }) {
  const press = (e: MouseEvent | KeyboardEvent) => {
    if (!props.c.tap) return
    if (e instanceof KeyboardEvent) {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault()
    }
    props.onDay(props.c.key)
  }
  return (
    <div
      class={props.c.cls}
      title={props.c.title}
      role={props.c.tap ? 'button' : undefined}
      tabindex={props.c.tap ? 0 : undefined}
      onClick={press}
      onKeyDown={press}
    />
  )
}

export default function Heatmap(props: HeatmapProps) {
  let wrap: HTMLDivElement | undefined
  // The metric the card opens on (the saved one); a caller that passes `metric` drives it instead.
  const [local, setLocal] = createSignal(untrack(() => normalizeMetric(props.metric ?? props.S?.heatmapMetric)))
  const metric = () => normalizeMetric(props.metric ?? local())
  onSettled(() => {
    if (wrap) wrap.scrollLeft = wrap.scrollWidth
  })
  const change = (value: Metric) => {
    const next = normalizeMetric(value)
    if (props.metric == null) setLocal(next)
    props.onMetricChange?.(next)
  }
  const m = createMemo(() =>
    heatmapModel({
      S: props.S,
      metric: metric(),
      counts: props.counts,
      legend: props.legend,
      countLabel: props.countLabel,
    }),
  )

  return (
    <>
      <Show when={!props.counts}>
        <Segmented value={metric()} onChange={change} options={METRIC_OPTIONS} />
      </Show>
      <div class="hm-wrap" ref={(el) => (wrap = el)}>
        <div {...sx('hm-months', componentStyles.hmMonths)} style={{ 'margin-inline-start': '30px' }}>
          <For each={m().months} keyed={false}>
            {(txt) => <span>{txt()}</span>}
          </For>
        </div>
        <div {...sx('hm-body', styles.hmBody)}>
          <div {...sx('hm-days', componentStyles.hmDays)}>
            <For each={m().dayLabels} keyed={false}>
              {(lbl) => <span>{lbl()}</span>}
            </For>
          </div>
          <div {...sx('hm-grid', styles.hmGrid)}>
            <For each={m().cols} keyed={false}>
              {(col) => (
                <div {...sx('hm-col', styles.hmCol)}>
                  <For each={col().cells} keyed={false}>
                    {(c) => <Cell c={c()} onDay={(day) => props.onDay?.(day)} />}
                  </For>
                </div>
              )}
            </For>
          </div>
        </div>
      </div>
      <div class="hm-legend">
        {m().less} <div class="hm-c l0" />
        <div class="hm-c l1" />
        <div class="hm-c l2" />
        <div class="hm-c l3" />
        <div class="hm-c l4" /> {m().more}
      </div>
    </>
  )
}
