/** @jsxImportSource @solidjs/web */
// The weekly rate under the body-weight chart (#759) in Solid (migration-plan.md, D5a): the
// trend, and whether it is on pace with a corridor set. Without one and without enough weigh-ins it
// stays out of the way. The words are weight-rate-core.ts; tapping it opens the
// corridor sheet (stats-sheets/RateGoalSheet.solid.tsx). The trend is worked out again only when the
// weigh-ins change, whatever else in the profile does.
import { createMemo, Show } from 'solid-js'
import type { AppState } from '../lib/domain-types.ts'
import { sx } from '../solid/sx.ts'
import Icon from './Icon.solid.tsx'
import { rateGoalSheet } from './sheets/solid-sheets-lazy.ts'
import { rateLine, weightRate } from './weight-rate-core.ts'
import { styles } from './WeightRate.styles.ts'

export default function WeightRate(props: { S: AppState }) {
  const weighIns = createMemo(() => props.S.bodyweight)
  const rate = createMemo(() => weightRate(weighIns()))
  const line = createMemo(() => rateLine(rate(), props.S.rateGoal, props.S.unit))
  return (
    <Show when={line()}>
      {(l) => (
        <button type="button" class="bw-rate small" onClick={() => rateGoalSheet()} aria-label="Weekly rate">
          <Icon name="chartLine" style={{ 'font-size': 'var(--fs-footnote)' }} />
          <span {...sx('bw-rate-t', styles.bwRateT)}>{l().text}</span>
          <Show when={l().status}>{(s) => <b style={{ color: s().color }}>{s().text}</b>}</Show>
          <Icon
            name="chevronRight"
            class="dim"
            style={{ 'font-size': 'var(--fs-caption2)', 'margin-inline-start': 'auto' }}
          />
        </button>
      )}
    </Show>
  )
}
