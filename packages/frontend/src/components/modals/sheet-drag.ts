// Swipe-to-dismiss for one bottom sheet, framework-free (components/modals/Sheet.solid.tsx).
// Moved from Modals.tsx in A2.
import { dismissesOnRelease, scrolledAboveTop } from '../../lib/sheet-dismiss.ts'

// A gesture that begins on a slider (or an opted-out control) belongs to that control, and a
// sideways strip scrolls on its own: neither may wobble or pull down the sheet.
const NODRAG = 'input[type=range], [data-nodrag], .chips, .hm-wrap'

// startY null = no gesture. axis stays null until the finger has travelled far enough to tell a
// vertical pull from a sideways scroll; 'x' hands the gesture to whatever scrolls under it.
interface Drag {
  startX: number | null | undefined
  startY: number | null
  axis: 'x' | 'y' | null
  delta: number
  vy: number
  lastY: number
  lastT: number
}
const idle = (): Drag => ({ startX: null, startY: null, axis: null, delta: 0, vy: 0, lastY: 0, lastT: 0 })

/** `el()`: the sheet; `dismiss()`: closes it unless it is locked (checked by the caller). */
export function createSheetDrag(el: () => HTMLElement | undefined, canDismiss: () => boolean, dismiss: () => void) {
  let d = idle()

  const begin = (target: EventTarget | null, x: number | undefined, y: number) => {
    const node = target instanceof Node ? target : null
    // Only from the very top: the sheet, and anything scrollable inside it, at rest (#897).
    if ((node instanceof Element && node.closest(NODRAG)) || scrolledAboveTop(node, el() ?? null)) {
      d = idle()
      return
    }
    d = { ...idle(), startX: x, startY: y, lastY: y, lastT: performance.now() }
  }

  const move = (e: { preventDefault: () => void }, x: number | undefined, y: number) => {
    const sheet = el()
    if (d.startY === null || !sheet) return
    // Synthetic events (tests) may carry no x: that reads as straight down.
    const dx = typeof x === 'number' && Number.isFinite(x) ? x - (d.startX ?? NaN) : 0
    const dy = y - d.startY
    if (d.axis === null) {
      // Axis lock after ~10px: clearly more vertical (and down) wins the sheet, anything else is a
      // scroll, and the rest of that touch stays one.
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return
      d.axis = Math.abs(dy) > Math.abs(dx) * 1.2 && dy > 0 ? 'y' : 'x'
    }
    if (d.axis === 'x') return
    const now = performance.now()
    // Velocity from the last move, so a fast short flick can be told from a slow drag.
    if (now > d.lastT) {
      d.vy = (y - d.lastY) / (now - d.lastT)
      d.lastY = y
      d.lastT = now
    }
    if (dy > 0 && sheet.scrollTop <= 0) {
      e.preventDefault()
      d.delta = dy
      sheet.style.transition = 'none'
      sheet.style.transform = `translateY(${dy}px)`
    } else if (d.delta > 0) {
      // The pull reversed above the start: snap back before the sheet may scroll.
      e.preventDefault()
      d.delta = 0
      sheet.style.transform = 'translateY(0px)'
    }
  }

  const end = () => {
    const sheet = el()
    if (d.startY === null || !sheet) return
    sheet.style.transition = 'transform .2s'
    // Where the pull was going decides, not where it was let go (#897). A release that has not
    // moved for a moment carries no speed.
    const vy = performance.now() - d.lastT > 80 ? 0 : d.vy
    if (dismissesOnRelease({ delta: d.delta, vy, height: sheet.offsetHeight }) && canDismiss()) {
      sheet.style.transform = 'translateY(110%)'
      setTimeout(dismiss, 180)
    } else sheet.style.transform = ''
    d = idle()
  }

  return { begin, move, end }
}
