import type { ReactNode } from 'react'
import type { SetRow } from '../../lib/domain-types.ts'
import SwipeRow from '../../components/SwipeRow.tsx'
import { useUI } from '../../store/useUI.ts'
import { setUI } from './set-ops.ts'
import { setSwipe } from './set-item-core.ts'
import type { BlockCtx } from './block-ctx.ts'

// Swipe on sets (v1.3.11, Settings → Workout; set-item-core.ts setSwipe). Off, the row is the plain
// row it was, and the Cards swipe works from it again.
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
  const { swipeOn, onRemoveSetAt, onCopySetAt } = ctx
  const dismissHint = () => {
    if (useUI.getState().swipeHint) setUI({ swipeHint: null })
  }
  if (!swipeOn) return row
  const sw = setSwipe(ctx, s, i)
  return (
    <SwipeRow
      data-tour="swipe"
      canDelete={sw.canDelete}
      deleteName={sw.deleteName}
      copyName={sw.copyName}
      onDelete={() => onRemoveSetAt(i)}
      onCopy={() => onCopySetAt(i)}
      onBlocked={() => useUI.getState().toast('Keep at least one set, champ')}
      onStart={dismissHint}
      closeKey={sw.closeKey}
      flash={sw.flash}
      peek={sw.peek}
    >
      {row}
    </SwipeRow>
  )
}
