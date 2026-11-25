import type { SetRow } from '../../lib/domain-types.ts'
import { useStore } from '../../store/useStore.ts'
import { stepEffort } from '../../lib/history.ts'
import { fmtNum } from '../../lib/format.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import { effortPickerSheet } from '../../sheets.tsx'
import { effortColor } from '../../lib/effort.ts'
import Icon from '../../components/Icon.tsx'
import type { EffortCol } from './set-columns.ts'
import type { BlockCtx } from './block-ctx.ts'

// The effort cell is a single button, not a stepper: it shows the rating in the profile's
// scale, tinted by how close to failure it was, and opens the picker on tap — to set a
// rating or change one. rirOf-via-effortColor keeps the colour identical whether the value
// is logged as RIR or RPE. With the +/- buttons switched off (Workout controls) a logged
// rating is just the tinted value, which still opens the picker.
export default function EffortCell({ ctx, s, i, col }: { ctx: BlockCtx; s: SetRow; i: number; col: EffortCol }) {
  const { onField, entryIdx, onToggle, inSet, wc } = ctx
  const v = s[col.f] ?? null
  const rir = col.eff === 'rpe' ? (v == null ? null : 10 - v) : v
  const color = effortColor(rir)
  // Logging an effort concludes the set (issue #64): once you rate how a set felt, it is done —
  // so picking a value also ticks the set and starts the rest timer, sparing the redundant
  // second confirmation. Clearing a rating (null) never un-ticks: ending a set stays a manual
  // undo via the checkmark. Reads `done` live from the store, since a superset re-render can
  // stale the closure's `s`, and only ticks a set that is not already done.
  const pickEffort = (nv: number | null) => {
    onField(i, col.f, nv)
    if (nv == null) return
    const fresh = useStore.getState().S.active?.entries[entryIdx]?.sets?.[i]
    if (fresh && !fresh.done) onToggle(i)
  }
  const open = () => effortPickerSheet(col.eff, v, pickEffort)
  if (v == null)
    return (
      <button className="effcell is-empty" aria-label={inSet(s, i, col.hd)} onClick={open}>
        {col.hd}
      </button>
    )
  const step = (dir: number) => onField(i, col.f, stepEffort(col.eff, v, dir))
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
        <button aria-label={inSet(s, i, nameIn(col.hd, 'Decrease'))} onClick={() => step(-1)}>
          <Icon name="minus" />
        </button>
      )}
      <button className="val" aria-label={inSet(s, i, col.hd)} onClick={open}>
        {fmtNum(v)}
      </button>
      {wc.steppers && (
        <button aria-label={inSet(s, i, nameIn(col.hd, 'Increase'))} onClick={() => step(1)}>
          <Icon name="plus" />
        </button>
      )}
    </div>
  )
}
