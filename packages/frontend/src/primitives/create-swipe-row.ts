// Swipe on sets (v1.3.11), the Solid side: the same gesture as lib/use-swipe-row.ts, driven by
// the shared core in lib/swipe-row-core.ts (its header explains the gesture). A React row and a
// Solid row on one page still close each other: the open-row registry lives in the core.
//
//   const sw = createSwipeRow(() => ({ canDelete: props.canDelete, onCommit: props.onCommit, closeKey: props.closeKey }))
//   <div ref={sw.outerRef} {...sw.handlers}> <div ref={sw.delRef} /> <div ref={sw.cpRef} />
//     <div ref={sw.frontRef}>…</div> </div>
import { createEffect, createMemo, createSignal, onSettled, untrack } from 'solid-js'
import { installSwipeRows, swipeRowController } from '../lib/swipe-row-core.ts'
import type { Side, SwipeOptions } from '../lib/swipe-row-core.ts'

/**
 * The gesture for one row. `options()` is read when a touch needs it, so the latest callbacks and
 * flags are always the ones used. `onCommit('delete' | 'copy')` acts; `canDelete` false greys the
 * delete side and turns a delete into a rubber band and `onBlocked()`. `closeKey` closes the row
 * whenever it changes (the entry's rows were added or removed, a tick, a timer start: the row
 * under the finger may no longer be the set it was). `onStart` runs when a swipe locks (the hint
 * chip goes). `canCopy` false is a delete-only row. `canSwipe()`, when given, is asked as a touch
 * starts and again before it locks: false leaves the touch to someone else.
 */
export function createSwipeRow(options: () => SwipeOptions) {
  let outer: HTMLDivElement | null = null
  let front: HTMLDivElement | null = null
  let del: HTMLDivElement | null = null
  let cp: HTMLDivElement | null = null
  const [openSide, setOpenSide] = createSignal<Side | null>(null)
  const c = swipeRowController(
    { outer: () => outer, front: () => front, del: () => del, cp: () => cp },
    options,
    setOpenSide,
  )

  // Any change the row's owner names closes it at once and drops a gesture mid-way. The memo
  // keeps a change to any other option from counting as one.
  const closeKey = createMemo(() => options().closeKey)
  createEffect(closeKey, () => untrack(() => c.reset()))

  // touchmove is attached by hand and not passive, so a locked sideways swipe can keep the page
  // from scrolling under it on browsers that do not honour touch-action on the row (on iOS Safari
  // a touch that starts on a row is claimed for the page's scroll before a passive handler gets a
  // say). Before the lock it does nothing.
  onSettled(() => {
    installSwipeRows()
    const el = outer
    if (el) el.addEventListener('touchmove', c.onTouchMove, { passive: false })
    return () => {
      el?.removeEventListener('touchmove', c.onTouchMove)
      c.dispose()
    }
  })

  return {
    outerRef: (el: HTMLDivElement) => {
      outer = el
    },
    frontRef: (el: HTMLDivElement) => {
      front = el
    },
    delRef: (el: HTMLDivElement) => {
      del = el
    },
    cpRef: (el: HTMLDivElement) => {
      cp = el
    },
    openSide,
    peek: c.peek,
    pressDelete: c.pressDelete,
    pressCopy: c.pressCopy,
    handlers: {
      onPointerDown: c.onPointerDown,
      onPointerMove: c.onPointerMove,
      onPointerUp: c.onPointerUp,
      onPointerCancel: c.onPointerCancel,
    },
  }
}
