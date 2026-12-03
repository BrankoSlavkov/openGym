import type { SetRow, SetSide } from '../../lib/domain-types.ts'
import type { Side } from '../workout-block-types.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import Icon from '../../components/Icon.tsx'
import { NumberField } from '../../components/ui.tsx'
import { type NumCol, sideNum } from './set-columns.ts'
import { bumpSide } from './set-cells.ts'
import type { BlockCtx } from './block-ctx.ts'

// Per-side versions of the weight/reps stepper and the effort picker. Same markup and stepping
// rules as the row-level `cell`/`effortCell`, but bound to one side of a unilateral row and
// routed through setSide so the aggregate stays correct. Reads the live side value from the
// store for the same stale-closure reason `bump` does.
export default function SideCell({
  ctx,
  s,
  sd,
  i,
  side,
  col,
  cls,
}: {
  ctx: BlockCtx
  s: SetRow
  sd: SetSide
  i: number
  side: Side
  col: NumCol
  cls: string
}) {
  const { setSide, wc, inSet } = ctx
  const sideBump = (i: number, side: Side, col: NumCol, dir: number) => bumpSide(ctx, i, side, col, dir)
  return (
    <div className={'stp ' + cls + (wc.steppers ? '' : ' plain')} role="group" aria-label={inSet(s, i, col.hd, side)}>
      {wc.steppers && (
        <button aria-label={inSet(s, i, nameIn(col.hd, 'Decrease'), side)} onClick={() => sideBump(i, side, col, -1)}>
          <Icon name="minus" />
        </button>
      )}
      <span className="val">
        <NumberField
          decimal={col.dec}
          value={sideNum(sd, col.f) ?? ''}
          aria-label={inSet(s, i, col.hd, side)}
          onChange={(v: number) => setSide(i, side, col.f, v)}
        />
      </span>
      {wc.steppers && (
        <button aria-label={inSet(s, i, nameIn(col.hd, 'Increase'), side)} onClick={() => sideBump(i, side, col, 1)}>
          <Icon name="plus" />
        </button>
      )}
    </div>
  )
}
