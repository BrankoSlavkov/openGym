import type { SetRow } from '../../lib/domain-types.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import Icon from '../../components/Icon.tsx'
import { NumberField } from '../../components/ui.tsx'
import { type NumCol, viewOf, valueOf } from './set-columns.ts'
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
  const { mode, onField, stepLoad, liveRow, wc, inSet } = ctx
  // The effort column walks its own scale — see stepEffort. Weight and reps step up from 0
  // with no ceiling, as they always did.
  const bump = (s: SetRow, i: number, col: NumCol, dir: number) => {
    // Read the current value directly from the store rather than from the render-time snapshot.
    // In a superset both ExerciseBlock instances share the same store subscription, so when one
    // member's field changes the partner re-renders too, replacing the closure's `s` reference
    // with a fresh clone before the next tap fires. Reading from the store avoids that stale-
    // closure problem entirely and keeps every tap operating on the real current value.
    const fresh = liveRow(i)
    const cur = valueOf(col, fresh || s)
    if (mode === 'reps' && col.f === 'w') return onField(i, col.f, stepLoad(cur, col.step, dir))
    // The step is in the unit on screen: +0.5 mph, not +0.5 km/h shown as +0.31.
    const next = Math.max(0, Math.round(((viewOf(col, cur) || 0) + dir * col.step) * 100) / 100)
    onField(i, col.f, col.store ? col.store(next) : next)
  }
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
