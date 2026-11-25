// Reorder a flat list by its handle, the Solid side of lib/use-list-reorder.ts. The gesture is
// lib/list-reorder-core.ts: press the handle and the row follows the finger at once, the rows it
// passes slide out of its way, letting go commits one move; the arrow keys on a focused handle
// move the row one place, for a keyboard.
//
// For lists with nothing grouped (Plan's routines, the rotation's loop); the routine editor has
// its own, superset-aware drag.
//
//   const r = createListReorder(() => items().length, (from, to) => …)
//   <div ref={r.listRef}><For each={items()}>{(x, i) => <div data-reorder-row style={r.rowStyle(i())}>
//     … <button {...r.handle(i)} /></div>}</For></div>
//
// `to` is the row's index after the move, so splice(from, 1) then splice(to, 0, row) applies it.
import { createSignal, onSettled } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { listReorderController, rowShift } from '../lib/list-reorder-core.ts'
import type { Drag } from '../lib/list-reorder-core.ts'

export function createListReorder(count: () => number, onMove: (from: number, to: number) => void) {
  let list: HTMLElement | null = null
  const [drag, setDrag] = createSignal<Drag | null>(null)
  const c = listReorderController({ list: () => list, count, onMove, setDrag })

  // A gesture in progress when the list goes away is dropped without a move.
  onSettled(() => c.drop)

  /** The handle's props for row `i`: a number, or the row's index accessor from `<For>`. */
  const handle = (i: number | (() => number)) => ({
    'data-reorder-handle': '',
    ...c.handle(typeof i === 'function' ? i : () => i),
  })

  // The held row follows the pointer; the rows between where it was and where it would land
  // slide one place towards the gap it left.
  const rowStyle = (i: number): JSX.CSSProperties | undefined => {
    const shift = rowShift(drag(), i)
    if (!shift) return undefined
    if (shift.held)
      return { transform: `translateY(${shift.y}px)`, 'z-index': 2, position: 'relative', transition: 'none' }
    return { transform: `translateY(${shift.y}px)` }
  }

  return {
    listRef: (el: HTMLElement) => {
      list = el
    },
    drag,
    handle,
    rowStyle,
  }
}
