// The routine list's drag to reorder, in Solid: the gesture is reorder-gesture.ts (plain DOM), this
// owns its state. Like the React hook it replaces, the gesture is installed afresh whenever the
// routine changes (a new routine object: an edit, a sync), which drops a press in progress, and
// only while the list has rows.
//
//   const reorder = createRoutineReorder(routine, (sourceIndex, targetSlot) => …)
//   <div ref={reorder.listRef} class={{ 'is-reordering': !!reorder.drag() }}>…</div>
import { createEffect, createSignal, onCleanup, type Accessor } from 'solid-js'
import type { Routine } from '../../lib/domain-types.ts'
import type { DragView } from './reorder.ts'
import { installRoutineReorder, type ReorderState } from './reorder-gesture.ts'

export function createRoutineReorder(
  routine: Accessor<Routine | undefined>,
  onDrop: (sourceIndex: number, targetSlot: number) => void,
) {
  let list: HTMLDivElement | null = null
  const [drag, setDrag] = createSignal<DragView | null>(null, { ownedWrite: true })
  const st: ReorderState = {
    routine: undefined,
    exercises: [],
    gesture: null,
    suppress: false,
    suppressTimer: undefined,
    onDrop: (sourceIndex, targetSlot) => onDrop(sourceIndex, targetSlot),
    setDrag,
  }

  createEffect(routine, (r) => {
    st.routine = r
    st.exercises = r?.ex || []
    if (!list || !st.exercises.length) return undefined
    return installRoutineReorder(list, st)
  })
  onCleanup(() => {
    st.suppress = false
    window.clearTimeout(st.suppressTimer)
  })

  // The compatibility click after a lift or a drop never reaches the row: stopped on the way down,
  // so neither Solid's delegated handlers (at the document) nor anything else sees it.
  const onClickCapture = (event: MouseEvent) => {
    if (!st.suppress) return
    st.suppress = false
    window.clearTimeout(st.suppressTimer)
    event.preventDefault()
    event.stopPropagation()
  }

  return {
    listRef: (el: HTMLDivElement) => {
      list = el
      el.addEventListener('click', onClickCapture, true)
    },
    drag,
    /** Whether a long press has picked a row up: the row's swipe stays out of the way while it has. */
    lifted: () => !!st.gesture?.active,
  }
}
