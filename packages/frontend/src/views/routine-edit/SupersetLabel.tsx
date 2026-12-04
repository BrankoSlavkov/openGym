/** @jsxImportSource @solidjs/web */
import { createMemo, Show } from 'solid-js'
import { supersetMeta } from '../../lib/superset-meta.ts'
import { circuitOf } from '../../lib/circuit.ts'
import { circuitLine } from '../../lib/circuit-copy.ts'
import { fmtRest } from '../../lib/duration.ts'
import Icon from '../../components/Icon.solid.tsx'
import type { RoutineSlot } from '../../lib/domain-types.ts'

// The label above a group's first row: its name, and its rest or how its circuit runs. A tap
// opens the superset sheet.
export default function SupersetLabel(props: { ex: RoutineSlot[]; unit: number[] | undefined; onEdit: () => void }) {
  const meta = createMemo(() => supersetMeta(props.ex, props.unit))
  const circ = createMemo(() => circuitOf(props.ex, props.unit))
  return (
    <button
      type="button"
      class="ss-label ss-label-btn"
      onClick={() => props.onEdit()}
      title="Name and rest of this superset"
    >
      <Show
        when={circ()}
        fallback={
          <>
            <Icon name="link" />
            <span class="ss-label-name">{meta().name || 'Superset'}</span>
            <Show when={meta().rest > 0}>
              <span class="dim">· {`${fmtRest(meta().rest)} rest after each round`}</span>
            </Show>
          </>
        }
      >
        {(c) => (
          <>
            <Icon name="stopwatch" />
            <span class="ss-label-name">{meta().name ? `${meta().name} · ${circuitLine(c())}` : circuitLine(c())}</span>
          </>
        )}
      </Show>
      <Icon name="pencil" />
    </button>
  )
}
