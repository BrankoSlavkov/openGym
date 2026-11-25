import { supersetMeta } from '../../lib/superset-meta.ts'
import { circuitOf } from '../../lib/circuit.ts'
import { circuitLine } from '../../lib/circuit-copy.ts'
import { fmtRest } from '../../lib/duration.ts'
import Icon from '../../components/Icon.tsx'
import type { RoutineSlot } from '../../lib/domain-types.ts'

// The label above a group's first row: its name, and its rest or how its circuit runs. A tap
// opens the superset sheet.
export default function SupersetLabel({
  ex,
  unit,
  onEdit,
}: {
  ex: RoutineSlot[]
  unit: number[] | undefined
  onEdit: () => void
}) {
  const meta = supersetMeta(ex, unit)
  return (
    <button type="button" className="ss-label ss-label-btn" onClick={onEdit} title="Name and rest of this superset">
      {(() => {
        const circ = circuitOf(ex, unit)
        return circ ? (
          <>
            <Icon name="stopwatch" />
            <span className="ss-label-name">
              {meta.name ? `${meta.name} · ${circuitLine(circ)}` : circuitLine(circ)}
            </span>
          </>
        ) : (
          <>
            <Icon name="link" />
            <span className="ss-label-name">{meta.name || 'Superset'}</span>
            {meta.rest > 0 && <span className="dim">· {`${fmtRest(meta.rest)} rest after each round`}</span>}
          </>
        )
      })()}
      <Icon name="pencil" />
    </button>
  )
}
