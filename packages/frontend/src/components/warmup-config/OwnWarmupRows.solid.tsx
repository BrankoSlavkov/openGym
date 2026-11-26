/** @jsxImportSource @solidjs/web */
// The rows of a warm-up block of your own (#525): each a share of the work weight (or the bar, or the
// body alone) and its reps. Kept by position, so a field keeps its focus while it is typed in.
// migration-plan.md, B7 (part of WarmupConfig).
import { For, Show } from 'solid-js'
import type { OwnWarmupRow } from '../../lib/domain-types.ts'
import { MAX_OWN_WARMUPS, OWN_PCT_MAX } from '../../lib/warmup-ramp.ts'
import Stepper from '../Stepper.solid.tsx'
import Button from '../Button.solid.tsx'
import { nextOwnRow, pctLabel, withRowPct } from '../warmup-config-core.ts'

export default function OwnWarmupRows(props: {
  rows: OwnWarmupRow[]
  floor: number
  /** The lightest a rung can be: the bar on a barbell lift, the body alone on a bodyweight one. */
  lowest: number
  setRows: (rows: OwnWarmupRow[]) => void
}) {
  const setAt = (i: number, fn: (x: OwnWarmupRow) => OwnWarmupRow) =>
    props.setRows(props.rows.map((x, j) => (j !== i ? x : fn(x))))
  return (
    <div class="warmup-rows">
      <For each={props.rows} keyed={false}>
        {(r, i) => (
          <div class="row cfgrow warmup-row" style={{ 'margin-bottom': '6px', 'align-items': 'flex-end' }}>
            <Stepper
              label={`Warm-up ${i + 1}`}
              value={r().wb ? 0 : (r().wp ?? 0)}
              step={5}
              min={props.lowest}
              max={OWN_PCT_MAX}
              decimal={false}
              ariaLabel={`Warm-up ${i + 1}` + ': ' + pctLabel(r())}
              unit="%"
              display={r().wb ? 'Bar' : r().wp === 0 ? 'Body' : undefined}
              onChange={(v) => setAt(i, (x) => withRowPct(x, v, props.floor))}
            />
            <Stepper
              label="Reps"
              value={r().r}
              step={1}
              min={1}
              max={30}
              decimal={false}
              onChange={(v) => setAt(i, (x) => ({ ...x, r: Math.max(1, Math.round(v) || 1) }))}
            />
            <Button
              size="sm"
              icon="trash"
              aria-label={`Remove warm-up ${i + 1}`}
              onClick={() => props.setRows(props.rows.filter((_, j) => j !== i))}
            />
          </div>
        )}
      </For>
      <Show when={props.rows.length < MAX_OWN_WARMUPS}>
        <Button size="sm" icon="plus" onClick={() => props.setRows([...props.rows, nextOwnRow(props.rows)])}>
          Add a warm-up
        </Button>
      </Show>
    </div>
  )
}
