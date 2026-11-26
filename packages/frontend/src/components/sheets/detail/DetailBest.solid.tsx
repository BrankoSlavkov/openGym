/** @jsxImportSource @solidjs/web */
// The detail sheet's best weight and last session, in the exercise's own weight unit (#657). One
// line of text that wraps as a sentence: as a flex row, the last session became a separate column
// beside "Best: 105 kg" once it wrapped (design review 1.4.5). migration-plan.md, B4.
import { createMemo, Show } from 'solid-js'
import type { AppState } from '../../../lib/domain-types.ts'
import { profileUnit } from '../../../lib/ex-unit.ts'
import { fmtDate, fmtWeight } from '../../../lib/format.ts'
import { bestWeightFor, lastEntryFor, setLabel } from '../../../lib/history.ts'
import { currentDbLoad } from '../../../lib/dumbbells.ts'
import { speedUnitOf } from '../../../lib/speed.ts'
import Icon from '../../Icon.solid.tsx'

export default function DetailBest(props: { exId: string; st: AppState }) {
  const best = createMemo(() => bestWeightFor(props.st, props.exId, currentDbLoad(props.st, props.exId)))
  const lastLine = createMemo(() => {
    const last = lastEntryFor(props.st, props.exId)
    return last
      ? ` · last ${fmtDate(last.d)}: ${last.sets.map((s) => setLabel(props.exId, s, last.target, speedUnitOf(props.st))).join(', ')}`
      : ''
  })
  return (
    <Show when={best() > 0}>
      <div class="small ex-best">
        <Icon name="trophy" style={{ 'font-size': '14px', color: 'var(--gold-ink)' }} />
        Best:{' '}
        <b class="accent" style={{ 'white-space': 'nowrap' }}>
          {fmtWeight(best(), profileUnit(props.st))}
        </b>
        <Show when={lastLine()}>
          <span class="muted">{lastLine()}</span>
        </Show>
      </div>
    </Show>
  )
}
