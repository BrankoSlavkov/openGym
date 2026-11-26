import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, MouseEvent, PointerEvent } from 'react'
import { listReorderController, rowShift } from './list-reorder-core.ts'
import type { Drag, ListReorderController } from './list-reorder-core.ts'

export { moved } from './list-reorder-core.ts'

// Reorder a flat list by its handle. Press the handle and the row
// follows the finger at once (no long press: the handle only exists while you are reordering, so
// there is no scroll to tell apart), the rows it passes slide out of its way, and letting go
// commits one move. The arrow keys on a focused handle move the row one place, for a keyboard.
// The gesture itself is lib/list-reorder-core.ts, shared with primitives/create-list-reorder.ts.
//
// The routine editor has its own, superset-aware drag (views/routine-edit/reorder-gesture.ts). This one is for lists
// with nothing grouped: Plan's routines and the rotation's loop.
//
//   const r = useListReorder(items.length, (from, to) => …)
//   <div ref={r.listRef}>{items.map((x, i) => <div data-reorder-row style={r.rowStyle(i)}>
//     … <button {...r.handle(i)} /></div>)}</div>
//
// `to` is the row's index after the move, so splice(from, 1) then splice(to, 0, row) applies it.
export function useListReorder(count: number, onMove: (from: number, to: number) => void) {
  const listRef = useRef<HTMLDivElement>(null)
  const onMoveRef = useRef(onMove)
  onMoveRef.current = onMove
  const countRef = useRef(count)
  countRef.current = count
  const [drag, setDrag] = useState<Drag | null>(null)
  const ctl = useRef<ListReorderController | null>(null)
  ctl.current ??= listReorderController({
    list: () => listRef.current,
    count: () => countRef.current,
    onMove: (from, to) => onMoveRef.current(from, to),
    setDrag,
  })
  const c = ctl.current

  useEffect(() => () => c.drop(), [c])

  const handle = (i: number) => {
    const h = c.handle(() => i)
    return {
      'data-reorder-handle': '',
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => h.onPointerDown(e),
      onPointerMove: (e: PointerEvent<HTMLButtonElement>) => h.onPointerMove(e),
      onPointerUp: (e: PointerEvent<HTMLButtonElement>) => h.onPointerUp(e),
      onPointerCancel: () => h.onPointerCancel(),
      onClick: (e: MouseEvent<HTMLButtonElement>) => h.onClick(e),
      onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => h.onKeyDown(e),
    }
  }

  // The held row follows the pointer; the rows between where it was and where it would land
  // slide one place towards the gap it left.
  const rowStyle = (i: number): CSSProperties | undefined => {
    const shift = rowShift(drag, i)
    if (!shift) return undefined
    if (shift.held)
      return { transform: `translateY(${shift.y}px)`, zIndex: 2, position: 'relative', transition: 'none' }
    return { transform: `translateY(${shift.y}px)` }
  }

  return { listRef, drag, handle, rowStyle }
}
