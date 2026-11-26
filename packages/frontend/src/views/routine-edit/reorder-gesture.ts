// The routine list's long-press drag without a framework, installed by create-routine-reorder.solid.ts
// while the list has rows. A long press (a mouse on the grip: at once) lifts the row's superset unit,
// which follows the finger over a drop line while the list scrolls near its edges; letting go inside
// the list commits one move (`st.onDrop`). A changed routine, a second pointer, Escape, a blur or a
// hidden page drops the gesture.
import type { RoutineSlot } from '../../lib/domain-types.ts'
import {
  ROUTINE_DRAG_SLOP,
  ROUTINE_LONG_PRESS_MS,
  autoScrollStep,
  clamp,
  isLifted,
  scrollHostFor,
  unitGeometry,
  type DragView,
  type Lifted,
  type ReorderGesture,
  type UnitBox,
} from './reorder.ts'

/** What the gesture shares with its owner: the live routine, the press, the drop and the click guard. */
export interface ReorderState {
  /** The routine as last drawn (its identity: a new one mid-gesture cancels it). */
  routine: unknown
  exercises: readonly RoutineSlot[]
  gesture: ReorderGesture | null
  /** Eat the compatibility click that follows a lift or a drop. */
  suppress: boolean
  suppressTimer: number | undefined
  onDrop: (sourceIndex: number, targetSlot: number) => void
  setDrag: (drag: DragView | null) => void
}

/** Listens for the drag on `list` and the document; returns what removes it again. */
export function installRoutineReorder(list: HTMLElement, st: ReorderState): () => void {
  let frame: number | null = null
  st.setDrag(null)

  const clearFrame = () => {
    if (frame != null) window.cancelAnimationFrame(frame)
    frame = null
  }
  const clearTimer = (gesture: ReorderGesture | null) => {
    if (gesture?.timer != null) window.clearTimeout(gesture.timer)
    if (gesture) gesture.timer = null
  }
  const matchesSnapshot = (gesture: ReorderGesture) =>
    st.routine === gesture.routineIdentity &&
    st.exercises === gesture.listIdentity &&
    JSON.stringify(st.exercises) === gesture.snapshot
  const releaseCapture = (gesture: ReorderGesture | null) => {
    const target = gesture?.captureTarget
    if (!gesture || !target?.releasePointerCapture) return
    try {
      target.releasePointerCapture(gesture.pointerId)
    } catch {
      /* already released */
    }
  }
  const finish = (
    gesture: ReorderGesture | null,
    commit: boolean,
    x = gesture?.lastX ?? 0,
    y = gesture?.lastY ?? 0,
  ) => {
    if (!gesture || st.gesture !== gesture) return
    clearTimer(gesture)
    clearFrame()
    st.gesture = null
    if (!gesture.active) return
    releaseCapture(gesture)
    st.suppress = true
    window.clearTimeout(st.suppressTimer)
    // The compatibility click lands synchronously after pointerup; anything
    // later is a real tap, so the guard only needs to outlive that one event.
    st.suppressTimer = window.setTimeout(() => {
      st.suppress = false
    }, 150)
    st.setDrag(null)
    const rect = list.getBoundingClientRect()
    const inside = x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
    const geometry = unitGeometry(list, st.exercises)
    if (
      commit &&
      inside &&
      geometry &&
      matchesSnapshot(gesture) &&
      gesture.targetSlot != null &&
      gesture.targetSlot !== gesture.sourcePosition
    ) {
      st.onDrop(gesture.sourceIndex, gesture.targetSlot)
    }
  }
  const indicatorTop = (geometry: UnitBox[], gesture: Lifted, slot: number, listRect: DOMRect) => {
    if (slot === gesture.sourcePosition) return clamp(gesture.sourceTop - listRect.top, 0, listRect.height)
    const remaining = geometry.filter((unit) => unit.position !== gesture.sourcePosition)
    let top: number
    if (slot <= 0) top = remaining[0]?.top ?? gesture.sourceTop
    else if (slot >= remaining.length) top = remaining.at(-1)?.bottom ?? gesture.sourceBottom
    else top = ((remaining[slot - 1]?.bottom ?? 0) + (remaining[slot]?.top ?? 0)) / 2
    return clamp(top - listRect.top, 0, listRect.height)
  }
  const updateDrag = (gesture: ReorderGesture, x: number, y: number, schedule = true) => {
    if (st.gesture !== gesture || !gesture.active || !matchesSnapshot(gesture) || !isLifted(gesture)) {
      if (st.gesture === gesture) finish(gesture, false)
      return
    }
    const geometry = unitGeometry(list, st.exercises)
    if (!geometry) {
      finish(gesture, false)
      return
    }
    const listRect = list.getBoundingClientRect()
    const remaining = geometry.filter((unit) => unit.position !== gesture.sourcePosition)
    const probeY = clamp(y, listRect.top, listRect.bottom)
    const moved = Math.hypot(x - gesture.startX, y - gesture.startY) > ROUTINE_DRAG_SLOP
    const slot = moved
      ? remaining.reduce((count, unit) => count + (probeY > unit.center ? 1 : 0), 0)
      : gesture.sourcePosition
    const rawDelta = y - gesture.grabOffset - gesture.sourceTop
    const deltaY = clamp(rawDelta, listRect.top - gesture.sourceTop, listRect.bottom - gesture.sourceBottom)
    gesture.lastX = x
    gesture.lastY = y
    gesture.targetSlot = slot
    st.setDrag({
      first: gesture.sourceUnit[0],
      last: gesture.sourceUnit.at(-1),
      deltaY,
      indicatorTop: indicatorTop(geometry, gesture, slot, listRect),
    })
    if (schedule && frame == null) frame = window.requestAnimationFrame(runAutoScroll)
  }
  function runAutoScroll() {
    frame = null
    const gesture = st.gesture
    if (!gesture?.active) return
    const host = gesture.scrollHost
    if (!host) return
    const step = autoScrollStep(host, gesture.lastY)
    if (!step) return
    if (host instanceof HTMLElement) host.scrollTop += step
    else window.scrollBy(0, step)
    updateDrag(gesture, gesture.lastX, gesture.lastY, false)
    if (st.gesture === gesture) frame = window.requestAnimationFrame(runAutoScroll)
  }
  const lift = (gesture: ReorderGesture) => {
    if (st.gesture !== gesture) return
    if (!matchesSnapshot(gesture)) {
      finish(gesture, false)
      return
    }
    const geometry = unitGeometry(list, st.exercises)
    const source = geometry?.find((unit) => unit.unit.includes(gesture.sourceIndex))
    if (!source) {
      finish(gesture, false)
      return
    }
    gesture.active = true
    gesture.timer = null
    gesture.sourcePosition = source.position
    gesture.sourceUnit = source.unit
    gesture.sourceTop = source.top
    gesture.sourceBottom = source.bottom
    gesture.grabOffset = gesture.lastY - source.top
    gesture.targetSlot = source.position
    gesture.scrollHost = scrollHostFor(list)
    gesture.captureTarget = gesture.downTarget
    try {
      gesture.captureTarget.setPointerCapture(gesture.pointerId)
    } catch {
      /* unsupported */
    }
    st.suppress = true
    window.clearTimeout(st.suppressTimer)
    updateDrag(gesture, gesture.lastX, gesture.lastY)
  }
  const onPointerDown = (event: PointerEvent) => {
    // a new touch is intentional — never let the post-drop guard eat its click
    st.suppress = false
    window.clearTimeout(st.suppressTimer)
    const current = st.gesture
    if (current) {
      if (event.pointerId !== current.pointerId) finish(current, false)
      return
    }
    if (event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)) return
    const target = event.target
    if (
      !(target instanceof Element) ||
      target.closest('button:not([data-row-open]),a,input,textarea,select,[data-nodrag]')
    )
      return
    const row = target.closest<HTMLElement>('[data-routine-row]')
    if (!row || !list.contains(row)) return
    const sourceIndex = Number(row.dataset.exIndex)
    if (!Number.isInteger(sourceIndex)) return
    const gesture: ReorderGesture = {
      pointerId: event.pointerId,
      sourceIndex,
      downTarget: target,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      routineIdentity: st.routine,
      listIdentity: st.exercises,
      snapshot: JSON.stringify(st.exercises),
      active: false,
      timer: null,
    }
    st.gesture = gesture
    // The grip, pressed with a mouse, picks the row up at once (#277): the hold exists so a
    // finger can still scroll the list, and a mouse scrolls with its wheel. preventDefault
    // keeps the press from starting a text selection or the row's swipe-to-delete, which
    // listen to the mouse events a pointerdown would otherwise go on to fire.
    if (event.pointerType === 'mouse' && target.closest('[data-drag-handle]')) {
      event.preventDefault()
      lift(gesture)
      return
    }
    gesture.timer = window.setTimeout(() => lift(gesture), ROUTINE_LONG_PRESS_MS)
  }
  const onPointerMove = (event: PointerEvent) => {
    const gesture = st.gesture
    if (!gesture || event.pointerId !== gesture.pointerId) return
    if (!gesture.active) {
      if (Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) > ROUTINE_DRAG_SLOP) {
        clearTimer(gesture)
        st.gesture = null
      } else {
        gesture.lastX = event.clientX
        gesture.lastY = event.clientY
      }
      return
    }
    event.preventDefault()
    updateDrag(gesture, event.clientX, event.clientY)
  }
  const onPointerUp = (event: PointerEvent) => {
    const gesture = st.gesture
    if (!gesture || event.pointerId !== gesture.pointerId) return
    if (gesture.active) event.preventDefault()
    finish(gesture, gesture.active, event.clientX, event.clientY)
  }
  const onPointerCancel = (event: PointerEvent) => {
    const gesture = st.gesture
    if (gesture && event.pointerId === gesture.pointerId) finish(gesture, false)
  }
  const onLostCapture = (event: PointerEvent) => {
    const gesture = st.gesture
    if (gesture && event.pointerId === gesture.pointerId) finish(gesture, false)
  }
  const cancelActive = () => finish(st.gesture, false)
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !st.gesture) return
    event.preventDefault()
    cancelActive()
  }
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') cancelActive()
  }
  const onContextMenu = (event: MouseEvent) => {
    if (st.gesture?.active && event.target instanceof Element && event.target.closest('[data-routine-row]'))
      event.preventDefault()
  }
  const onDragStart = (event: DragEvent) => {
    if (event.target instanceof Element && event.target.closest('[data-routine-row]')) event.preventDefault()
  }

  // Touch: the rows keep `touch-action: pan-y` so the list still scrolls with a finger, but once
  // a long-press has lifted a row the browser must not claim the vertical drag as a pan — it
  // would fire pointercancel and scroll instead. preventDefault on a pointer event cannot stop
  // that; only a non-passive touchmove listener can, and only while a drag is actually active.
  const onTouchMove = (event: TouchEvent) => {
    if (st.gesture?.active) event.preventDefault()
  }

  const on: [EventTarget, string, EventListener, AddEventListenerOptions?][] = [
    [document, 'pointerdown', onPointerDown as EventListener],
    [document, 'touchmove', onTouchMove as EventListener, { passive: false }],
    [document, 'pointermove', onPointerMove as EventListener, { passive: false }],
    [document, 'pointerup', onPointerUp as EventListener, { passive: false }],
    [document, 'pointercancel', onPointerCancel as EventListener],
    [document, 'lostpointercapture', onLostCapture as EventListener],
    [document, 'keydown', onKeyDown as EventListener],
    [document, 'visibilitychange', onVisibility],
    [list, 'contextmenu', onContextMenu as EventListener],
    [list, 'dragstart', onDragStart as EventListener],
    [window, 'blur', cancelActive],
  ]
  for (const [target, type, fn, opts] of on) target.addEventListener(type, fn, opts)
  return () => {
    const gesture = st.gesture
    clearTimer(gesture)
    clearFrame()
    st.gesture = null
    releaseCapture(gesture)
    for (const [target, type, fn] of on) target.removeEventListener(type, fn)
  }
}
