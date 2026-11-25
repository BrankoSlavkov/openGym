import type { SetRow, SetSide } from '../../lib/domain-types.ts'
import type { Side } from '../workout-block-types.ts'
import { useStore } from '../../store/useStore.ts'
import { stepEffort } from '../../lib/history.ts'
import { fmtNum } from '../../lib/format.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import { effortPickerSheet } from '../../sheets.tsx'
import { effortColor } from '../../lib/effort.ts'
import Icon from '../../components/Icon.tsx'
import type { EffortCol } from './set-columns.ts'
import type { BlockCtx } from './block-ctx.ts'

// The effort picker of one side of a per-side row (SideRow.tsx), as EffortCell.tsx is for a row.
export default function SideEffortCell({
  ctx,
  s,
  sd,
  i,
  side,
  col,
}: {
  ctx: BlockCtx
  s: SetRow
  sd: SetSide
  i: number
  side: Side
  col: EffortCol
}) {
  const { setSide, entryIdx, onToggleSide, inSet, wc } = ctx
  const v = sd[col.f] ?? null
  const rir = col.eff === 'rpe' ? (v == null ? null : 10 - v) : v
  const color = effortColor(rir)
  const open = () =>
    effortPickerSheet(col.eff, v, (nv: number | null) => {
      setSide(i, side, col.f, nv)
      const fresh = useStore.getState().S.active?.entries[entryIdx]?.sets?.[i]?.sides?.[side]
      if (nv != null && fresh && !fresh.done) onToggleSide(i, side)
    })
  if (v == null)
    return (
      <button className="effcell is-empty" aria-label={inSet(s, i, col.hd, side)} onClick={open}>
        {col.hd}
      </button>
    )
  const step = (dir: number) => setSide(i, side, col.f, stepEffort(col.eff, v, dir))
  return (
    <div
      className={'stp effcell-stp' + (wc.steppers ? '' : ' plain')}
      style={
        color
          ? { color, borderColor: color, background: `color-mix(in srgb, ${color} 20%, var(--surface-2))` }
          : undefined
      }
    >
      {wc.steppers && (
        <button aria-label={inSet(s, i, nameIn(col.hd, 'Decrease'), side)} onClick={() => step(-1)}>
          <Icon name="minus" />
        </button>
      )}
      <button className="val" aria-label={inSet(s, i, col.hd, side)} onClick={open}>
        {fmtNum(v)}
      </button>
      {wc.steppers && (
        <button aria-label={inSet(s, i, nameIn(col.hd, 'Increase'), side)} onClick={() => step(1)}>
          <Icon name="plus" />
        </button>
      )}
    </div>
  )
}
