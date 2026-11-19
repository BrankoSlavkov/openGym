import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, MouseEvent, PointerEvent } from 'react'

type Reorder = { from: number; to: number; stride: number }
type Drag = Reorder & { dy: number }
type Gesture = Reorder & { id: number; el: HTMLButtonElement; y0: number; rects: DOMRect[] }

// Reorder a flat list by its handle. Press the handle and the row
// follows the finger at once (no long press: the handle only exists while you are reordering, so
// there is no scroll to tell apart), the rows it passes slide out of its way, and letting go
// commits one move. The arrow keys on a focused handle move the row one place, for a keyboard.
//
// The routine editor has its own, superset-aware drag (RoutineEdit.tsx). This one is for lists
// with nothing grouped: Plan's routines and the rotation's loop.
//
//   const r = useListReorder(items.length, (from, to) => …)
//   <div ref={r.listRef}>{items.map((x, i) => <div data-reorder-row style={r.rowStyle(i)}>
//     … <button {...r.handle(i)} /></div>)}</div>
//
// `to` is the row's index after the move, so splice(from, 1) then splice(to, 0, row) applies it.
export function useListReorder(count: number, onMove: (from: number, to: number) => void) {
  const listRef = useRef<HTMLDivElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const onMoveRef = useRef(onMove)
  onMoveRef.current = onMove
  const [drag, setDrag] = useState<Drag | null>(null)

  useEffect(
    () => () => {
      gesture.current = null
    },
    [],
  )

  const end = (commit: boolean) => {
    const g = gesture.current
    if (!g) return
    gesture.current = null
    try {
      g.el.releasePointerCapture?.(g.id)
    } catch {
      /* already released */
    }
    setDrag(null)
    if (commit && g.to !== g.from) onMoveRef.current(g.from, g.to)
  }

  const rowsOf = () => [...(listRef.current?.children || [])].filter((el) => el.hasAttribute('data-reorder-row'))

  const handle = (i: number) => ({
    'data-reorder-handle': '',
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button != null && e.button !== 0) return
      const rows = rowsOf()
      if (!rows[i]) return
      e.preventDefault()
      e.stopPropagation()
      const rects = rows.map((row) => row.getBoundingClientRect())
      // The distance from one row to the next, gap included, is how far a passed row slides.
      const [first, second] = rects
      if (!first) return
      const stride = second ? Math.abs(second.top - first.top) || first.height : first.height
      gesture.current = { id: e.pointerId, el: e.currentTarget, from: i, to: i, y0: e.clientY, rects, stride }
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId)
      } catch {
        /* unsupported */
      }
      setDrag({ from: i, to: i, dy: 0, stride })
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      const g = gesture.current
      if (!g || e.pointerId !== g.id) return
      e.preventDefault()
      const dy = e.clientY - g.y0
      const held = g.rects[g.from]
      if (!held) return
      const mid = held.top + held.height / 2 + dy
      // The new index is how many of the other rows now sit above the held row's middle.
      g.to = g.rects.reduce((n, r, k) => n + (k !== g.from && r.top + r.height / 2 < mid ? 1 : 0), 0)
      setDrag({ from: g.from, to: g.to, dy, stride: g.stride })
    },
    onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
      if (gesture.current && e.pointerId === gesture.current.id) end(true)
    },
    onPointerCancel: () => end(false),
    onClick: (e: MouseEvent<HTMLButtonElement>) => e.stopPropagation(),
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
      const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
      if (!d) return
      e.preventDefault()
      const to = i + d
      if (to >= 0 && to < count) onMoveRef.current(i, to)
    },
  })

  // The held row follows the pointer; the rows between where it was and where it would land
  // slide one place towards the gap it left.
  const rowStyle = (i: number): CSSProperties | undefined => {
    if (!drag) return undefined
    if (i === drag.from)
      return { transform: `translateY(${drag.dy}px)`, zIndex: 2, position: 'relative', transition: 'none' }
    if (drag.from < drag.to && i > drag.from && i <= drag.to) return { transform: `translateY(${-drag.stride}px)` }
    if (drag.to < drag.from && i >= drag.to && i < drag.from) return { transform: `translateY(${drag.stride}px)` }
    return { transform: 'translateY(0)' }
  }

  return { listRef, drag, handle, rowStyle }
}

/** `list` with the entry at `from` moved to index `to` (a new array). */
export const moved = <T>(list: readonly T[], from: number, to: number) => {
  const next = [...list]
  const item = next.splice(from, 1)
  next.splice(to, 0, ...item)
  return next
}
