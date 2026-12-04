/** @jsxImportSource @solidjs/web */
// The weekly-sets line on Home, in Solid (migration-plan.md, D5a; Settings → Look & Home → Weekly sets
// on Home): the muscle with the most room this week, worded by weekly-sets-core.ts. The sheet with
// each muscle's range is stats-sheets/MuscleTargetsSheet.solid.tsx.
import { createMemo, Show } from 'solid-js'
import type { AppState } from '../lib/domain-types.ts'
import Icon from './Icon.solid.tsx'
import { weeklySetsLine } from './weekly-sets-core.ts'

export function WeeklySetsHomeLine(props: { S: AppState; onOpen: () => void }) {
  const line = createMemo(() => weeklySetsLine(props.S))
  return (
    <Show when={line()}>
      <button type="button" class="wsets-home small" onClick={() => props.onOpen()}>
        <Icon name="figureStrength" />
        <span>{line()}</span>
        <Icon name="chevronRight" class="chev" />
      </button>
    </Show>
  )
}
