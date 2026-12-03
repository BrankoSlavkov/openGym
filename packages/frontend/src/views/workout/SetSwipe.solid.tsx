/** @jsxImportSource @solidjs/web */
// Swipe on sets (v1.3.11, Settings → Workout), in Solid (SetSwipe.tsx is the React one; the rules are
// set-item-core.ts setSwipe). Off, the row is the plain row it was.
import { children, createMemo, Show, type Element as SolidElement } from 'solid-js'
import type { SetRow } from '../../lib/domain-types.ts'
import SwipeRow from '../../components/SwipeRow.solid.tsx'
import { useUI } from '../../store/useUI.ts'
import { setUI } from './set-ops.ts'
import { setSwipe } from './set-item-core.ts'
import type { BlockCtx } from './block-ctx.ts'

export default function SetSwipe(props: { ctx: BlockCtx; s: SetRow; i: number; children?: SolidElement }) {
  // Created once: both branches draw the same row.
  const row = children(() => props.children)
  const swipe = createMemo(() => setSwipe(props.ctx, props.s, props.i))
  const dismissHint = () => {
    if (useUI.getState().swipeHint) setUI({ swipeHint: null })
  }
  return (
    <Show when={props.ctx.swipeOn} fallback={row()}>
      <SwipeRow
        data-tour="swipe"
        canDelete={swipe().canDelete}
        deleteName={swipe().deleteName}
        copyName={swipe().copyName}
        onDelete={() => props.ctx.onRemoveSetAt(props.i)}
        onCopy={() => props.ctx.onCopySetAt(props.i)}
        onBlocked={() => useUI.getState().toast('Keep at least one set, champ')}
        onStart={dismissHint}
        closeKey={swipe().closeKey}
        flash={swipe().flash}
        peek={swipe().peek}
      >
        {row()}
      </SwipeRow>
    </Show>
  )
}
