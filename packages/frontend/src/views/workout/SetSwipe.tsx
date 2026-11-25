import type { ReactNode } from 'react'
import type { SetRow } from '../../lib/domain-types.ts'
import SwipeRow from '../../components/SwipeRow.tsx'
import { useUI } from '../../store/useUI.ts'
import { setSpanAt } from '../../lib/history.ts'
import { setUI } from './set-ops.ts'
import type { BlockCtx } from './block-ctx.ts'

// Swipe on sets (v1.3.11, Settings → Workout): a set row swiped toward the start of the line is
// removed with an Undo, toward the end copied below itself. Off, the row is the plain row it
// was, and the Cards swipe works from it again. The row closes whenever its exercise's rows
// change, the row is ticked, or a rest or hold starts: rows are keyed by index, so an open row
// could otherwise end up showing another set.
export default function SetSwipe({
  ctx,
  s,
  i,
  children: row,
}: {
  ctx: BlockCtx
  s: SetRow
  i: number
  children: ReactNode
}) {
  const { swipeOn, entry, editing, inSet, onRemoveSetAt, onCopySetAt, restEnds, working, S, setFlash, swipeHint } = ctx
  const dismissHint = () => {
    if (useUI.getState().swipeHint) setUI({ swipeHint: null })
  }
  if (!swipeOn) return row
  // A timed per-side pair comes here once, at its L row, and stands for both rows.
  const [from, count] = setSpanAt(entry.sets, i)
  const mine = (j: number | null | undefined) => j != null && j >= from && j < from + count
  return (
    <SwipeRow
      data-tour="swipe"
      canDelete={editing || entry.sets.length > count}
      deleteName={inSet(s, i, 'Delete')}
      copyName={inSet(s, i, 'Copy set')}
      onDelete={() => onRemoveSetAt(i)}
      onCopy={() => onCopySetAt(i)}
      onBlocked={() => useUI.getState().toast('Keep at least one set, champ')}
      onStart={dismissHint}
      closeKey={[
        entry.sets.length,
        s.done ? 1 : 0,
        count === 2 && entry.sets[from + 1]?.done ? 1 : 0,
        s.sides?.L?.done ? 1 : 0,
        s.sides?.R?.done ? 1 : 0,
        restEnds || 0,
        working?.endsAt || 0,
        S.active?.cur,
      ].join('|')}
      flash={setFlash && mine(setFlash.i) ? setFlash.id : 0}
      peek={swipeHint && mine(swipeHint.i) ? swipeHint.id : 0}
    >
      {row}
    </SwipeRow>
  )
}
