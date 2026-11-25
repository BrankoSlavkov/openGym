// Reorder a flat list by its handle, without a framework: the gesture behind
// lib/use-list-reorder.ts (React) and primitives/create-list-reorder.ts (Solid). Press the handle
// and the row follows the finger at once (no long press: the handle only exists while you are
// reordering, so there is no scroll to tell apart), the rows it passes slide out of its way, and
// letting go commits one move. The arrow keys on a focused handle move the row one place, for a
// keyboard.
//
// `to` is the row's index after the move, so splice(from, 1) then splice(to, 0, row) applies it.

type Reorder = { from: number; to: number; stride: number }
export type Drag = Reorder & { dy: number }

/** What a handle's events carry that the gesture uses: a React event or a DOM one. */
type Handle = Pick<HTMLElement, 'setPointerCapture' | 'releasePointerCapture'>
export type ReorderPointer = {
  button: number
  pointerId: number
  clientY: number
  currentTarget: Handle
  preventDefault: () => void
  stopPropagation: () => void
}
export type ReorderKey = { key: string; preventDefault: () => void }
type Gesture = Reorder & { id: number; el: Handle; y0: number; rects: DOMRect[] }

/** The distance from one row to the next, gap included: how far a passed row slides. */
export function reorderStride(rects: readonly DOMRect[]) {
  const [first, second] = rects
  if (!first) return 0
  return second ? Math.abs(second.top - first.top) || first.height : first.height
}

/** The held row's new index: how many of the other rows now sit above its middle. */
export function reorderTarget(rects: readonly DOMRect[], from: number, dy: number) {
  const held = rects[from]
  if (!held) return from
  const mid = held.top + held.height / 2 + dy
  return rects.reduce((n, r, k) => n + (k !== from && r.top + r.height / 2 < mid ? 1 : 0), 0)
}

/** How far row `i` is shifted while `drag` is under way, and whether it is the held one. The held
 *  row follows the pointer; the rows between where it was and where it would land slide one place
 *  towards the gap it left. undefined: no drag, the row is not touched. */
export function rowShift(drag: Drag | null, i: number): { y: number; held: boolean } | undefined {
  if (!drag) return undefined
  if (i === drag.from) return { y: drag.dy, held: true }
  if (drag.from < drag.to && i > drag.from && i <= drag.to) return { y: -drag.stride, held: false }
  if (drag.to < drag.from && i >= drag.to && i < drag.from) return { y: drag.stride, held: false }
  return { y: 0, held: false }
}

/** `list` with the entry at `from` moved to index `to` (a new array). */
export const moved = <T>(list: readonly T[], from: number, to: number) => {
  const next = [...list]
  const item = next.splice(from, 1)
  next.splice(to, 0, ...item)
  return next
}

/**
 * The gesture as plain functions. `list()` is the element whose `[data-reorder-row]` children are
 * the rows; `count()` and `onMove` are read when used; `setDrag` is told the drag to paint (null:
 * none).
 */
export function listReorderController({
  list,
  count,
  onMove,
  setDrag,
}: {
  list: () => Element | null
  count: () => number
  onMove: (from: number, to: number) => void
  setDrag: (drag: Drag | null) => void
}) {
  let gesture: Gesture | null = null

  const end = (commit: boolean) => {
    const g = gesture
    if (!g) return
    gesture = null
    try {
      g.el.releasePointerCapture?.(g.id)
    } catch {
      /* already released */
    }
    setDrag(null)
    if (commit && g.to !== g.from) onMove(g.from, g.to)
  }

  const rowsOf = () => [...(list()?.children || [])].filter((el) => el.hasAttribute('data-reorder-row'))

  /** The handle's events for row `index()` (read as the event comes, so a row that moved is right). */
  const handle = (index: () => number) => ({
    onPointerDown: (e: ReorderPointer) => {
      if (e.button != null && e.button !== 0) return
      const i = index()
      const rows = rowsOf()
      if (!rows[i]) return
      e.preventDefault()
      e.stopPropagation()
      const rects = rows.map((row) => row.getBoundingClientRect())
      if (!rects[0]) return
      const stride = reorderStride(rects)
      gesture = { id: e.pointerId, el: e.currentTarget, from: i, to: i, y0: e.clientY, rects, stride }
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId)
      } catch {
        /* unsupported */
      }
      setDrag({ from: i, to: i, dy: 0, stride })
    },
    onPointerMove: (e: Pick<ReorderPointer, 'pointerId' | 'clientY' | 'preventDefault'>) => {
      const g = gesture
      if (!g || e.pointerId !== g.id) return
      e.preventDefault()
      const dy = e.clientY - g.y0
      if (!g.rects[g.from]) return
      g.to = reorderTarget(g.rects, g.from, dy)
      setDrag({ from: g.from, to: g.to, dy, stride: g.stride })
    },
    onPointerUp: (e: Pick<ReorderPointer, 'pointerId'>) => {
      if (gesture && e.pointerId === gesture.id) end(true)
    },
    onPointerCancel: () => end(false),
    onClick: (e: Pick<ReorderPointer, 'stopPropagation'>) => e.stopPropagation(),
    onKeyDown: (e: ReorderKey) => {
      const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
      if (!d) return
      e.preventDefault()
      const i = index()
      const to = i + d
      if (to >= 0 && to < count()) onMove(i, to)
    },
  })

  /** The list is going away: a gesture in progress is dropped without a move. */
  const drop = () => {
    gesture = null
  }

  return { handle, drop }
}

export type ListReorderController = ReturnType<typeof listReorderController>
