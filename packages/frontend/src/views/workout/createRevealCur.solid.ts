/** @jsxImportSource @solidjs/web */
// Solid side of useRevealCur (reveal-cur.ts): after a tick finished a unit in the list, the new
// current one glides up under the header if it sits out of reach. Whenever the marker moves.
import { createEffect, createMemo, untrack } from 'solid-js'
import type { Box } from './box.ts'
import { revealCurAfterMove } from './reveal-cur.ts'
import type { unitScroller } from './scroll-to-unit.ts'

export function createRevealCur(input: {
  revealCur: Box<boolean>
  cur: () => number
  listMode: () => boolean
  listRef: Box<HTMLElement | null>
  hdrRef: Box<HTMLElement | null>
  scrollToUnit: ReturnType<typeof unitScroller>
}): void {
  createEffect(createMemo(input.cur), () =>
    revealCurAfterMove({
      revealCur: input.revealCur,
      listMode: untrack(input.listMode),
      listRef: input.listRef,
      hdrRef: input.hdrRef,
      scrollToUnit: input.scrollToUnit,
    }),
  )
}
