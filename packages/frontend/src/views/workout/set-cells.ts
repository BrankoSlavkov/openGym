// What a set row's cells do on a tap, for the React cells (NumCell.tsx, SideCell.tsx, EffortCell.tsx,
// SideEffortCell.tsx, MiniStepper.tsx) and the Solid ones beside them.
import type { SetRow } from '../../lib/domain-types.ts'
import type { Side } from '../workout-block-types.ts'
import type { EffortKind } from '../../lib/history.ts'
import { useStore } from '../../store/useStore.ts'
import { effortColor } from '../../lib/effort.ts'
import { type NumCol, type EffortCol, sideNum, viewOf, valueOf } from './set-columns.ts'
import type { BlockCtx } from './block-ctx.ts'

type StepLoad = (v: number | undefined, step: number, dir: number) => number

/** One step of a set's number cell. Weight and reps step up from 0 with no ceiling. */
export function bumpCell(ctx: BlockCtx, s: SetRow, i: number, col: NumCol, dir: number) {
  const { mode, onField, stepLoad, liveRow } = ctx
  // Read the current value directly from the store rather than from the render-time snapshot.
  // In a superset both blocks share the same store subscription, so when one member's field
  // changes the partner redraws too, replacing the `s` it was drawn with before the next tap
  // fires. Reading from the store keeps every tap operating on the real current value.
  const fresh = liveRow(i)
  const cur = valueOf(col, fresh || s)
  if (mode === 'reps' && col.f === 'w') return onField(i, col.f, stepLoad(cur, col.step, dir))
  // The step is in the unit on screen: +0.5 mph, not +0.5 km/h shown as +0.31.
  const next = Math.max(0, Math.round(((viewOf(col, cur) || 0) + dir * col.step) * 100) / 100)
  onField(i, col.f, col.store ? col.store(next) : next)
}

/** One step of one side's cell of a per-side row, read live for the same reason as bumpCell. */
export function bumpSide(ctx: BlockCtx, i: number, side: Side, col: NumCol, dir: number) {
  const { liveRow, setSide, stepLoad } = ctx
  const fresh = liveRow(i)?.sides?.[side]
  const cur = fresh ? sideNum(fresh, col.f) : 0
  if (col.f === 'w') return setSide(i, side, col.f, stepLoad(cur, col.step, dir))
  // Reps step by one per side: repCol's step of two keeps the *combined* total evenly
  // splittable, but here each side is logged directly, so one tap is one rep.
  const step = col.f === 'r' ? 1 : col.step
  setSide(i, side, col.f, Math.max(0, Math.round(((cur || 0) + dir * step) * 100) / 100))
}

/** The tint of a logged effort, by how close to failure it was, the same for RIR and RPE (null: none). */
export function effortTint(eff: EffortKind, v: number | null) {
  const rir = eff === 'rpe' ? (v == null ? null : 10 - v) : v
  return effortColor(rir)
}

/** The cell's colours for a tint, in CSS property names. */
export const tintStyle = (color: string) => ({
  color,
  'border-color': color,
  background: `color-mix(in srgb, ${color} 20%, var(--surface-2))`,
})

/**
 * What picking an effort in the picker does. Logging an effort concludes the set (issue #64): once
 * you rate how a set felt, it is done, so picking a value also ticks the set and starts the rest
 * timer. Clearing a rating (null) never un-ticks: ending a set stays a manual undo via the
 * checkmark. Reads `done` live from the store, and only ticks a set that is not already done.
 */
export const pickEffort = (ctx: BlockCtx, i: number, col: EffortCol) => (nv: number | null) => {
  ctx.onField(i, col.f, nv)
  if (nv == null) return
  const fresh = useStore.getState().S.active?.entries[ctx.entryIdx]?.sets?.[i]
  if (fresh && !fresh.done) ctx.onToggle(i)
}

/** pickEffort for one side of a per-side row: it ticks that side. */
export const pickSideEffort = (ctx: BlockCtx, i: number, side: Side, col: EffortCol) => (nv: number | null) => {
  ctx.setSide(i, side, col.f, nv)
  const fresh = useStore.getState().S.active?.entries[ctx.entryIdx]?.sets?.[i]?.sides?.[side]
  if (nv != null && fresh && !fresh.done) ctx.onToggleSide(i, side)
}

/** One step of a drop's or a burst's small stepper: snapped to the loads you own, or by `step`. */
export const miniStep = (value: number | undefined, step: number, dir: number, snap: boolean, stepLoad: StepLoad) =>
  snap ? stepLoad(value, step, dir) : Math.max(0, Math.round(((value || 0) + dir * step) * 100) / 100)
