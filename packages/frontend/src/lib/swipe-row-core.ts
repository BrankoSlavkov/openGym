// Swipe on sets (v1.3.11): the gesture core behind components/SwipeRow.tsx, without a framework.
// primitives/create-swipe-row.ts both drive it, so the
// open row and the swallowed click below are one registry for every row on the page.
//
// A set row swiped toward the start of the line (left in a left-to-right language, right in
// Arabic) deletes, toward the end copies. A short swipe leaves the row open on a button; a long
// one, or a flick, acts on release. Everything below is in that logical sense: a negative offset
// is toward the start and is turned into pixels only when painted, the way SwipeCards does it.
//
// The row is almost all controls (the set number, the steppers, the value fields, the tick), so a
// swipe may start on any of them, and a tap must still be a tap. Nothing is captured until the
// touch has gone 8 px and clearly sideways (1.5 times more x than y, the same lock SwipeCards
// uses); a touch that goes vertical first is the page's scroll for the rest of its life. Once
// locked, the pointer is captured, the next click is swallowed, so the ± or tick under the finger
// does not fire after the swipe, and a field that took focus on the way in lets it go again.
//
// Touches that start within 24 px of either screen edge are left alone: that is iOS Safari's back
// swipe and Android's gesture navigation. The page gutter and the card's padding are wider than
// that, so the zone costs almost no row.
//
// Mouse drags are not swipes: a desktop has the set-number menu and the keyboard.
//
// Plan's lists use the same gesture (v1.3.11): routines (delete, duplicate), the loop and a
// routine's exercises (remove only). A row with nothing on the end side (`canCopy` false) only
// gives a short rubber band that way, so it still feels alive but never shows an empty pane.
import { vibrate } from './sound.ts'

type Timer = ReturnType<typeof setTimeout>
export type Side = 'delete' | 'copy'
type Sample = [number, number]
type Gesture = { id: number; x0: number; y0: number; o0: number; lock: 'x' | 'y' | null; w?: number; samples: Sample[] }
export type SwipeOptions = {
  canDelete?: boolean
  canCopy?: boolean
  canSwipe?: () => boolean
  onCommit?: (kind: Side) => void
  onBlocked?: () => void
  onStart?: () => void
  closeKey?: unknown
}
type OpenRow = { el: HTMLDivElement; close: (instant?: boolean) => void; dragging: () => boolean }

export const EDGE = 24
const SLOP = 8
const RATIO = 1.5
export const REVEAL = 76
export const OPEN_MIN = 40
const DELETE_AT = 0.6
const DELETE_FLING_AT = 0.4
const COPY_AT = 0.4
const COPY_FLING_AT = 0.25
const FLING = 0.5
const RESIST = 0.35
/** How far a row with no end-side action gives toward the end before it stops. */
export const BAND = 14
const PEEK = 32

/** +1 in a left-to-right page, -1 in a right-to-left one: logical offset × this = pixels. */
const lineDir = () => (typeof document !== 'undefined' && document.documentElement.dir === 'rtl' ? -1 : 1)

/** Whether a touch at clientX starts in the screen's edge zone (back gestures live there). */
export const inEdgeZone = (x: number, width: number) => x < EDGE || x > width - EDGE

/** The axis a move has settled on: null while under the slop, 'x' once clearly sideways, else 'y'. */
export function axisOf(dx: number, dy: number) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SLOP) return null
  return Math.abs(dx) > RATIO * Math.abs(dy) ? 'x' : 'y'
}

/** Where the row sits for a raw logical drag `raw` on a row `w` wide: with the finger up to the
 *  commit point, then at a third of the pace beyond it, never past the row's own width. */
export function shapeOffset(raw: number, w: number, canCopy = true) {
  if (raw > 0 && !canCopy) return Math.min(BAND, raw * RESIST)
  const at = (raw < 0 ? DELETE_AT : COPY_AT) * w
  const d = Math.abs(raw)
  const out = d <= at ? d : at + (d - at) * RESIST
  return Math.sign(raw) * Math.min(w, out)
}

/** Whether an offset is past the commit point, i.e. letting go now acts. */
export function armedFor(o: number, w: number, canCopy = true) {
  if (o < 0) return -o >= DELETE_AT * w - 0.5 ? 'delete' : null
  if (o > 0) return canCopy && o >= COPY_AT * w - 0.5 ? 'copy' : null
  return null
}

/** What letting go does, for a row resting at logical offset `o` on a row `w` wide, released at
 *  logical velocity `v` (px/ms): 'delete' | 'copy' act; 'open-delete' | 'open-copy' leave the row
 *  open on its button; 'close' snaps it shut. A flick back the other way always closes. A row
 *  with no end-side action (`canCopy` false) only ever closes from that side. */
export function commitFor(o: number, w: number, v = 0, canCopy = true) {
  if (o < 0) {
    const d = -o
    if (d >= DELETE_AT * w || (d >= DELETE_FLING_AT * w && -v > FLING)) return 'delete'
    if (v > FLING) return 'close'
    return d >= OPEN_MIN ? 'open-delete' : 'close'
  }
  if (o > 0) {
    if (!canCopy) return 'close'
    if (o >= COPY_AT * w || (o >= COPY_FLING_AT * w && v > FLING)) return 'copy'
    if (-v > FLING) return 'close'
    return o >= OPEN_MIN ? 'open-copy' : 'close'
  }
  return 'close'
}

/** Logical velocity over the last 100 ms of [time, offset] samples. */
export function velocityOf(samples: Sample[]) {
  if (samples.length < 2) return 0
  const a = samples[0]!,
    b = samples[samples.length - 1]!
  const dt = b[0] - a[0]
  return dt > 0 ? (b[1] - a[1]) / dt : 0
}

export const reducedMotion = () => {
  try {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

// One open row at a time, and the click a swipe leaves behind. Shared by every row on the page.
const shared: { open: OpenRow | null; swallow: boolean; swallowTm: Timer | null; installed: boolean } = {
  open: null,
  swallow: false,
  swallowTm: null,
  installed: false,
}
const swallowNextClick = () => {
  shared.swallow = true
  if (shared.swallowTm != null) clearTimeout(shared.swallowTm)
  shared.swallowTm = setTimeout(() => {
    shared.swallow = false
  }, 600)
}
/** Closes whichever row is resting open, if any. */
export function closeOpenRow(instant = false) {
  const o = shared.open
  shared.open = null
  o?.close(instant)
}
/** The page-wide listeners: a touch elsewhere, the swallowed click, a scroll. Installed once. */
export function installSwipeRows() {
  if (shared.installed || typeof document === 'undefined') return
  shared.installed = true
  // Any touch elsewhere closes the open row. A tap that lands on another set only closes, so a
  // tick meant as "close that" does not tick (iOS Mail does the same).
  document.addEventListener(
    'pointerdown',
    (e) => {
      shared.swallow = false
      const o = shared.open
      if (o && !(e.target instanceof Node && o.el.contains(e.target))) {
        closeOpenRow()
        if (e.target instanceof Element && e.target.closest('.swrow')) swallowNextClick()
      }
    },
    true,
  )
  document.addEventListener(
    'click',
    (e) => {
      if (shared.swallow) {
        shared.swallow = false
        e.stopPropagation()
        e.preventDefault()
        return
      }
      // A tap on the open row itself (not its button) shuts it and does nothing else.
      const o = shared.open
      if (
        o &&
        e.target instanceof Node &&
        o.el.contains(e.target) &&
        !(e.target instanceof Element && e.target.closest('.swpane'))
      ) {
        e.stopPropagation()
        e.preventDefault()
        closeOpenRow()
      }
    },
    true,
  )
  window.addEventListener(
    'scroll',
    () => {
      if (shared.open && !shared.open.dragging()) closeOpenRow()
    },
    { passive: true, capture: true },
  )
}

/** What the gesture reads off a pointer event: a React one or a DOM one both have it. */
export type SwipePointer = Pick<
  PointerEvent,
  'pointerId' | 'pointerType' | 'target' | 'clientX' | 'clientY' | 'timeStamp'
>

/** The row's four elements, read when needed (they come from refs). */
export type SwipeParts = {
  outer: () => HTMLDivElement | null
  front: () => HTMLDivElement | null
  del: () => HTMLDivElement | null
  cp: () => HTMLDivElement | null
}

/**
 * The gesture for one row, as plain functions over the row's elements. `options()` is read at the
 * moment it matters, so the latest callbacks are always the ones called. `setOpenSide` is told
 * which button the row rests open on (null: shut), for the owner to render.
 */
export function swipeRowController(
  parts: SwipeParts,
  options: () => SwipeOptions,
  setOpenSide: (side: Side | null) => void,
) {
  let g: Gesture | null = null // the gesture in progress
  let o = 0 // current logical offset
  let closing = false // a transition at offset zero can still need to be cancelled
  let busy = false // an act is animating
  let peeking: Timer | null = null // the first-use hint's pending timer while it plays
  let timers: Timer[] = []
  let anim: Animation | null = null

  const later = (fn: () => void, ms: number) => {
    const id = setTimeout(fn, ms)
    timers.push(id)
    return id
  }
  const clearTimers = () => {
    timers.forEach(clearTimeout)
    timers = []
  }

  const paint = (off: number, ms = 0) => {
    if (!off && !o && !ms && !closing) return
    const outer = parts.outer(),
      front = parts.front()
    if (!outer || !front) return
    // Mid-drag the row's width is the one read as the swipe locked: reading it again on every
    // move, right after the last move wrote the panes' widths, forced a layout per frame (#431).
    // Resetting a shut row has no armed state to calculate. Reading clientWidth here would
    // force layout between each row's style writes when a rest timer resets the whole list.
    const w = off || o ? g?.w || outer.clientWidth || 1 : 1
    const copy = options().canCopy !== false
    const prevArmed = armedFor(o, w, copy)
    o = off
    const tr = ms && !reducedMotion() ? `${ms}ms cubic-bezier(.32,.72,0,1)` : ''
    closing = !off && !!tr
    front.style.transition = tr ? `transform ${tr}` : 'none'
    front.style.transform = off ? `translateX(${off * lineDir()}px)` : ''
    const del = parts.del(),
      cp = parts.cp()
    const panes: [HTMLDivElement | null, number][] = [
      [del, Math.max(0, -off)],
      [cp, Math.max(0, off)],
    ]
    for (const [pane, width] of panes) {
      if (!pane) continue
      pane.style.transition = tr ? `width ${tr}` : 'none'
      pane.style.width = width + 'px'
    }
    const armed = armedFor(off, w, copy)
    del?.classList.toggle('armed', armed === 'delete')
    cp?.classList.toggle('armed', armed === 'copy')
    outer.classList.toggle('go-del', off < 0)
    outer.classList.toggle('go-cp', off > 0)
    // A tiny buzz crossing the commit point, either way (Android; Safari has no vibrate).
    if (!ms && armed !== prevArmed && g?.lock) {
      const deleting = armed === 'delete' || prevArmed === 'delete'
      if (!(deleting && options().canDelete === false)) vibrate(8)
    }
  }

  /** Back to shut at once: timers, the hint, an animation and a gesture mid-way all dropped. */
  const reset = () => {
    clearTimers()
    if (peeking != null) clearTimeout(peeking)
    peeking = null
    anim?.cancel?.()
    anim = null
    busy = false
    g = null
    const outer = parts.outer()
    if (outer) outer.classList.remove('dragging', 'flash-red')
    paint(0)
    setOpenSide(null)
    if (shared.open?.el === outer) shared.open = null
  }

  const close = (instant = false) => {
    if (shared.open?.el === parts.outer()) shared.open = null
    setOpenSide(null)
    paint(0, instant ? 0 : 260)
  }

  const openTo = (side: Side) => {
    const outer = parts.outer()
    if (!outer) return
    if (shared.open && shared.open.el !== outer) closeOpenRow()
    paint(side === 'delete' ? -REVEAL : REVEAL, 260)
    setOpenSide(side)
    shared.open = { el: outer, close, dragging: () => !!g?.lock }
  }

  const pressDelete = () => {
    const outer = parts.outer()
    if (!outer) return
    if (shared.open?.el === outer) shared.open = null
    setOpenSide(null)
    if (options().canDelete === false) {
      paint(0, 380)
      outer.classList.remove('flash-red')
      void outer.offsetWidth
      outer.classList.add('flash-red')
      later(() => outer.classList.remove('flash-red'), 520)
      options().onBlocked?.()
      return
    }
    vibrate(15)
    if (reducedMotion()) {
      paint(0)
      options().onCommit?.('delete')
      return
    }
    busy = true
    paint(-(outer.clientWidth || 300), 170)
    later(() => {
      const h = outer.offsetHeight
      outer.style.overflow = 'hidden'
      const done = () => {
        busy = false
        options().onCommit?.('delete')
        // The row at this index now shows the next set (rows are keyed by index); the closeKey
        // effect puts it back. If nothing changed after all, this does.
        later(() => {
          if (anim) reset()
        }, 300)
      }
      if (typeof outer.animate === 'function') {
        anim = outer.animate([{ height: h + 'px' }, { height: '0px' }], {
          duration: 180,
          easing: 'cubic-bezier(.32,.72,0,1)',
          fill: 'forwards',
        })
        anim.onfinish = done
      } else done()
    }, 170)
  }

  const pressCopy = () => {
    if (options().canCopy === false) {
      close()
      return
    }
    if (shared.open?.el === parts.outer()) shared.open = null
    setOpenSide(null)
    vibrate(15)
    if (reducedMotion()) {
      paint(0)
      options().onCommit?.('copy')
      return
    }
    busy = true
    paint(0, 220)
    later(() => {
      busy = false
      options().onCommit?.('copy')
    }, 200)
  }

  const release = (v: number) => {
    const outer = parts.outer()
    if (!outer) return
    const act = commitFor(o, outer.clientWidth || 1, v, options().canCopy !== false)
    if (act === 'delete') pressDelete()
    else if (act === 'copy') pressCopy()
    else if (act === 'open-delete') openTo('delete')
    else if (act === 'open-copy') openTo('copy')
    else close()
  }

  const onPointerDown = (e: SwipePointer) => {
    if (busy || g) return
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return
    if (e.target instanceof Element && e.target.closest('.subrow,.swpane')) return
    const opts = options()
    if (opts.canSwipe && !opts.canSwipe()) return
    const width = typeof window !== 'undefined' ? window.innerWidth : 0
    if (width && inEdgeZone(e.clientX, width)) return
    // A real touch beats the first-use hint: it stops where it is and the row is the finger's
    // (QA 10-06: a swipe in the hint's first two seconds used to be swallowed).
    if (peeking) {
      clearTimeout(peeking)
      peeking = null
      paint(0)
    }
    g = { id: e.pointerId, x0: e.clientX, y0: e.clientY, o0: o, lock: null, samples: [] }
  }

  // The row under the finger, and a sample for the release's speed.
  const follow = (d: Gesture, e: SwipePointer) => {
    const logical = (e.clientX - d.x0) * lineDir()
    const now = e.timeStamp || Date.now()
    d.samples.push([now, logical])
    while (d.samples.length > 2 && now - d.samples[0]![0] > 100) d.samples.shift()
    const w = d.w || parts.outer()?.clientWidth || 1
    paint(Math.max(-w, Math.min(w, shapeOffset(d.o0 + logical, w, options().canCopy !== false))))
  }

  const onPointerMove = (e: SwipePointer) => {
    const d = g
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x0,
      dy = e.clientY - d.y0
    if (!d.lock) {
      const axis = axisOf(dx, dy)
      if (!axis) return
      if (axis === 'y') {
        g = null
        return
      }
      const opts = options()
      if (opts.canSwipe && !opts.canSwipe()) {
        g = null
        return
      }
      const outer = parts.outer()
      d.lock = 'x'
      d.w = outer?.clientWidth || 1
      try {
        outer?.setPointerCapture?.(e.pointerId)
      } catch {
        /* the gesture still tracks */
      }
      swallowNextClick()
      const a = typeof document !== 'undefined' ? document.activeElement : null
      if (a instanceof HTMLElement && a !== document.body && outer?.contains(a)) a.blur()
      if (shared.open && shared.open.el !== outer) closeOpenRow()
      outer?.classList.add('dragging')
      opts.onStart?.()
    }
    follow(d, e)
  }

  const end = (e: SwipePointer, cancelled: boolean) => {
    const d = g
    if (!d || d.id !== e.pointerId) return
    g = null
    if (!d.lock) return
    parts.outer()?.classList.remove('dragging')
    // Where the finger lifted counts: a busy phone can drop the last moves of a fast swipe, and
    // the row then stopped short of where the finger was and only opened (QA 2026-10-06).
    if (!cancelled && Number.isFinite(e.clientX)) follow(d, e)
    release(cancelled ? 0 : velocityOf(d.samples))
  }

  // The first-use hint: a nudge toward the start (red shows), back, toward the end, back. A
  // delete-only row nudges toward the start only.
  const peek = () => {
    if (reducedMotion() || busy || peeking || g) return
    const steps: [number, number][] = [
      [-PEEK, 250],
      [0, 250],
      ...(options().canCopy === false
        ? []
        : ([
            [PEEK, 250],
            [0, 250],
          ] as [number, number][])),
    ]
    let k = 0
    const step = () => {
      if (k >= steps.length) {
        peeking = null
        return
      }
      const [off, ms] = steps[k++]!
      paint(off, ms)
      peeking = setTimeout(step, ms + 50)
    }
    step()
  }

  // touchmove is attached by hand and not passive, so a locked sideways swipe can keep the page
  // from scrolling under it on browsers that do not honour touch-action on the row. Before the
  // lock it does nothing.
  const onTouchMove = (e: TouchEvent) => {
    if (g?.lock === 'x' && e.cancelable) e.preventDefault()
  }

  /** The row is going away: nothing of it may fire later, and it is no longer the open row. */
  const dispose = () => {
    clearTimers()
    if (peeking != null) clearTimeout(peeking)
    anim?.cancel?.()
    if (shared.open?.el === parts.outer()) shared.open = null
  }

  return {
    reset,
    peek,
    pressDelete,
    pressCopy,
    onPointerDown,
    onPointerMove,
    onPointerUp: (e: SwipePointer) => end(e, false),
    onPointerCancel: (e: SwipePointer) => end(e, true),
    onTouchMove,
    dispose,
  }
}

export type SwipeRowController = ReturnType<typeof swipeRowController>
