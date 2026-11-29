// The weekly rate under the body-weight chart (#759), on Home and in Stats: the trend through the
// last three weeks of weigh-ins (lib/bodyweight.js weightRate), in the profile's unit and in
// percent of body weight, and, with a corridor set, whether it is on pace. Tapping it sets the
// corridor. Without one and without enough weigh-ins it stays out of the way.
// The words are weight-rate-core.ts, shared with WeightRate.solid.tsx; the sheet is Solid
// (stats-sheets/RateGoalSheet.solid.tsx) (migration-plan.md, D5a).
import * as stylex from '@stylexjs/stylex'
import { styles } from './WeightRate.styles.ts'
import { useMemo } from 'react'
import type { AppState } from '../lib/domain-types.ts'
import Icon from './Icon.tsx'
import { rateGoalSheet } from './sheets/solid-sheets-lazy.ts'
import { rateLine, weightRate } from './weight-rate-core.ts'

export { rateGoalSheet }

export default function WeightRate({ S }: { S: AppState }) {
  const rate = useMemo(() => weightRate(S.bodyweight), [S.bodyweight])
  const line = rateLine(rate, S.rateGoal, S.unit)
  if (!line) return null
  return (
    <button type="button" className="bw-rate small" onClick={rateGoalSheet} aria-label="Weekly rate">
      <Icon name="chartLine" style={{ fontSize: 'var(--fs-footnote)' }} />
      <span className={'bw-rate-t ' + stylex.props(styles.bwRateT).className}>{line.text}</span>
      {line.status && <b style={{ color: line.status.color }}>{line.status.text}</b>}
      <Icon name="chevronRight" className="dim" style={{ fontSize: 'var(--fs-caption2)', marginInlineStart: 'auto' }} />
    </button>
  )
}
