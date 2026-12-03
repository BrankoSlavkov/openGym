/** @jsxImportSource @solidjs/web */
// Solid side of useAutoAdvance: the next exercise comes up when the rest after it runs out (the
// rule is auto-advance.ts). Once per rest: whenever the ready rest's end changes, and as it mounts.
import { createEffect, createMemo, untrack } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import { autoAdvance } from './auto-advance.ts'
import type { Update } from './store-types.ts'

export function createAutoAdvance(input: { listMode: () => boolean; editing: () => boolean; update: Update }): void {
  const readyRestEnds = useUI.select((s) => (s.timer?.ready ? s.timer.endsAt : undefined))
  // Effects run again on an unchanged key; a memo compares.
  createEffect(createMemo(readyRestEnds), (ends) => {
    autoAdvance({
      readyRestEnds: ends,
      listMode: untrack(input.listMode),
      editing: untrack(input.editing),
      update: input.update,
    })
  })
}
