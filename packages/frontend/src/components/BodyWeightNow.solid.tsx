/** @jsxImportSource @solidjs/web */
// Fork-only: the Home body-weight card's summary (latest weigh-in, change since the one before, its
// date, and the N-day average), so another screen can show the same numbers as Home. In Solid
// (migration-plan.md, C1; was BodyWeightNow.tsx, which had no callers left). The average line for a
// chart beside it is bwAvgOverlay in lib/bw-summary.ts.
import { createMemo, Show } from 'solid-js'
import { fmtNum, fmtDate } from '../lib/format.ts'
import { lastBW } from '../lib/history.ts'
import { recentAverage } from '../lib/bodyweight.ts'
import { bwDeltaTone } from '../lib/bw-summary.ts'
import type { BodyweightDay } from '../lib/domain-types.ts'
import Icon from './Icon.solid.tsx'

type BodyweightState = { bodyweight: BodyweightDay[]; unit: string; targetW?: number | null }

/** Latest weigh-in, its change, its date and the recent average, as on the Home card. */
export default function BodyWeightNow(props: { S: BodyweightState }) {
  const bw = createMemo(() => lastBW(props.S))
  const delta = createMemo(() => {
    const list = props.S.bodyweight
    const last = bw()
    const prev = list.length > 1 ? list[list.length - 2] : null
    return last && prev ? last.w - prev.w : null
  })
  const avg = createMemo(() => recentAverage(props.S.bodyweight))
  return (
    <Show when={bw()}>
      {(b) => (
        <div style={{ 'margin-bottom': '8px' }}>
          <div class="row" style={{ gap: '8px', 'align-items': 'baseline' }}>
            <div class="big">
              {fmtNum(b().w)}{' '}
              <span class="muted" style={{ 'font-size': 'var(--fs-callout)' }}>
                {props.S.unit}
              </span>
            </div>
            <Show when={delta()}>
              {(d) => (
                <span
                  class="small row"
                  style={{ gap: '2px', 'font-weight': 500, color: bwDeltaTone(d(), b().w, props.S.targetW) }}
                >
                  <Icon name={d() > 0 ? 'arrowUp' : 'arrowDown'} style={{ 'font-size': 'var(--fs-caption)' }} />
                  {fmtNum(Math.abs(d()))}
                </span>
              )}
            </Show>
            <span class="dim small" style={{ 'margin-inline-start': 'auto' }}>
              {fmtDate(b().d, true)}
            </span>
          </div>
          <Show when={avg()}>
            {(a) => (
              <div class="small muted bw-avg row" style={{ 'margin-top': '2px', gap: '6px' }}>
                <span class="bw-avg-m" aria-hidden="true" />
                {`${a().n}-day average`}{' '}
                <b style={{ color: 'var(--label)' }}>
                  {fmtNum(a().avg)} {props.S.unit}
                </b>
              </div>
            )}
          </Show>
        </div>
      )}
    </Show>
  )
}
