import type { SetRow } from '../../lib/domain-types.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import Icon from '../../components/Icon.tsx'
import { NumberField } from '../../components/ui.tsx'
import { type NumCol, viewOf, valueOf } from './set-columns.ts'
import { bumpCell } from './set-cells.ts'
import type { BlockCtx } from './block-ctx.ts'

// A set row's number cell (PlainSetRow.tsx): a typed number between − and + buttons.
export default function NumCell({
  ctx,
  s,
  i,
  col,
  cls,
}: {
  ctx: BlockCtx
  s: SetRow
  i: number
  col: NumCol
  cls: string
}) {
  const { onField, wc, inSet } = ctx
  const bump = (s: SetRow, i: number, col: NumCol, dir: number) => bumpCell(ctx, s, i, col, dir)
  // Uses the shared stepper markup so a set row picks up the same control styling
  // as every other +/- field in the app.
  return (
    <div className={'stp ' + cls + (wc.steppers ? '' : ' plain')} role="group" aria-label={inSet(s, i, col.hd)}>
      {wc.steppers && (
        <button aria-label={inSet(s, i, nameIn(col.hd, 'Decrease'))} onClick={() => bump(s, i, col, -1)}>
          <Icon name="minus" />
        </button>
      )}
      <span className="val">
        <NumberField
          decimal={col.dec}
          nullable={col.opt}
          value={viewOf(col, valueOf(col, s)) ?? ''}
          aria-label={inSet(s, i, col.hd)}
          onChange={(v: number | null) => onField(i, col.f, col.store ? col.store(v) : v)}
        />
      </span>
      {wc.steppers && (
        <button aria-label={inSet(s, i, nameIn(col.hd, 'Increase'))} onClick={() => bump(s, i, col, 1)}>
          <Icon name="plus" />
        </button>
      )}
    </div>
  )
}
