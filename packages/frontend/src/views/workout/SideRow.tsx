import type { SetRow, SetSide } from '../../lib/domain-types.ts'
import type { Side } from '../workout-block-types.ts'
import { Check } from '../../components/ui.tsx'
import SideEffortCell from './SideEffortCell.tsx'
import SideCell from './SideCell.tsx'
import type { NumCol, EffortCol } from './set-columns.ts'
import type { BlockCtx } from './block-ctx.ts'

// One side's row: the L or R badge, then the same weight/reps/effort controls as a straight
// row but bound to that side, and the side's own done tick.
export default function SideRow({
  ctx,
  s,
  i,
  side,
  col1,
  col2,
  col3,
}: {
  ctx: BlockCtx
  s: SetRow
  i: number
  side: Side
  col1: NumCol
  col2: NumCol | null
  col3: NumCol | EffortCol | null
}) {
  const { doneSay, onToggleSide } = ctx
  const sideCell = (s: SetRow, sd: SetSide, i: number, side: Side, col: NumCol, cls: string) => (
    <SideCell ctx={ctx} s={s} sd={sd} i={i} side={side} col={col} cls={cls} />
  )
  const sideEffortCell = (s: SetRow, sd: SetSide, i: number, side: Side, col: EffortCol) => (
    <SideEffortCell ctx={ctx} s={s} sd={sd} i={i} side={side} col={col} />
  )
  const sd: SetSide = (s.sides && s.sides[side]) || { w: 0, r: 0, done: false }
  return (
    <div className={'setrow side' + (sd.done ? ' done' : '') + (col3 ? ' eff3' : '')}>
      <span className="sidetag" aria-hidden="true">
        {side === 'L' ? 'L' : 'R'}
      </span>
      {sideCell(s, sd, i, side, col1, 'w')}
      {col2 && sideCell(s, sd, i, side, col2, 'r')}
      {col3 && 'eff' in col3 && sideEffortCell(s, sd, i, side, col3)}
      <Check checked={!!sd.done} label={doneSay(s, i, side)} onChange={() => onToggleSide(i, side)} />
    </div>
  )
}
