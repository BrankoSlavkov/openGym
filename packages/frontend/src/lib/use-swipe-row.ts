import type { PointerEvent as ReactPointerEvent } from 'react'
import { useEffect, useRef, useState } from 'react'
import { installSwipeRows, swipeRowController } from './swipe-row-core.ts'
import type { Side, SwipeOptions, SwipeRowController } from './swipe-row-core.ts'

// Swipe on sets (v1.3.11): the React side of components/SwipeRow.tsx. The gesture itself, its
// thresholds and the page-wide "one open row" registry are in lib/swipe-row-core.ts (shared with
// the Solid primitive, primitives/create-swipe-row.ts); this hook only ties them to React refs.
export {
  EDGE,
  REVEAL,
  OPEN_MIN,
  BAND,
  inEdgeZone,
  axisOf,
  shapeOffset,
  armedFor,
  commitFor,
  velocityOf,
  reducedMotion,
  closeOpenRow,
} from './swipe-row-core.ts'

/**
 * The gesture for one row. `onCommit('delete' | 'copy')` acts; `canDelete` false greys the delete
 * side and turns a delete into a rubber band and `onBlocked()`. `closeKey` closes the row whenever
 * it changes (the entry's rows were added or removed, a tick, a timer start: the row under the
 * finger may no longer be the set it was). `onStart` runs when a swipe locks (the hint chip goes).
 * `canCopy` false is a delete-only row. `canSwipe()`, when given, is asked as a touch starts and
 * again before it locks: false leaves the touch to someone else (the routine editor's long-press
 * reorder, once it has picked a row up).
 */
export function useSwipeRow({
  canDelete = true,
  canCopy = true,
  canSwipe,
  onCommit,
  onBlocked,
  onStart,
  closeKey,
}: SwipeOptions) {
  const outerRef = useRef<HTMLDivElement>(null)
  const frontRef = useRef<HTMLDivElement>(null)
  const delRef = useRef<HTMLDivElement>(null)
  const cpRef = useRef<HTMLDivElement>(null)
  const [openSide, setOpenSide] = useState<Side | null>(null)
  const props = useRef<SwipeOptions>({})
  props.current = { canDelete, canCopy, canSwipe, onCommit, onBlocked, onStart }
  const ctl = useRef<SwipeRowController | null>(null)
  ctl.current ??= swipeRowController(
    {
      outer: () => outerRef.current,
      front: () => frontRef.current,
      del: () => delRef.current,
      cp: () => cpRef.current,
    },
    () => props.current,
    setOpenSide,
  )
  const c = ctl.current

  // Any change the row's owner names closes it at once and drops a gesture mid-way.
  useEffect(() => {
    c.reset()
  }, [closeKey, c])
  useEffect(() => () => c.dispose(), [c])

  // touchmove is attached by hand and not passive, so a locked sideways swipe can keep the page
  // from scrolling under it on browsers that do not honour touch-action on the row: React's own
  // touch handlers are passive, and on iOS Safari a touch that starts on a row is claimed for the
  // page's scroll before a passive handler gets a say. Before the lock it does nothing.
  useEffect(() => {
    installSwipeRows()
    const el = outerRef.current
    if (!el) return
    el.addEventListener('touchmove', c.onTouchMove, { passive: false })
    return () => el.removeEventListener('touchmove', c.onTouchMove)
  }, [c])

  return {
    outerRef,
    frontRef,
    delRef,
    cpRef,
    openSide,
    peek: c.peek,
    pressDelete: c.pressDelete,
    pressCopy: c.pressCopy,
    handlers: {
      onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => c.onPointerDown(e),
      onPointerMove: (e: ReactPointerEvent<HTMLDivElement>) => c.onPointerMove(e),
      onPointerUp: (e: ReactPointerEvent<HTMLDivElement>) => c.onPointerUp(e),
      onPointerCancel: (e: ReactPointerEvent<HTMLDivElement>) => c.onPointerCancel(e),
    },
  }
}
