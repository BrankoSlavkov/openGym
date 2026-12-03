import type { SetRow, SetSide } from '../../lib/domain-types.ts'
import type { Side } from '../workout-block-types.ts'
import { stepEffort } from '../../lib/history.ts'
import { fmtNum } from '../../lib/format.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import { effortPickerSheet } from '../../sheets.tsx'
import { effortTint, pickSideEffort } from './set-cells.ts'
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
  const { setSide, inSet, wc } = ctx
  const v = sd[col.f] ?? null
  const color = effortTint(col.eff, v)
  const open = () => effortPickerSheet(col.eff, v, pickSideEffort(ctx, i, side, col))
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
