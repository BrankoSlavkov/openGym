// The card swipe of the workout's Cards and Focus layouts, without a framework: where it may start,
// when it locks sideways, when letting go turns the card, the settle, and the click it swallows.
// SwipeCards.tsx (React) and SwipeCards.solid.tsx draw the surface and hand their events to it.

// What a card swipe never starts on: things that take a sideways drag themselves (a slider, a
// chip row that scrolls, a video's scrubber, a text area), and what has its own swipe (a set row,
// SwipeRow, marks itself data-swipe-ignore). Buttons, fields, the tick and the animation used to
// be on this list too, and on a phone that left almost no card to swipe (#431): a swipe may now
// start on any of them, and a tap is still a tap. The click a swipe leaves behind is swallowed.
const IGNORED_TARGETS =
  'textarea,select,input[type="range"],[role="slider"],[contenteditable="true"],video[controls],audio,.chips,[data-swipe-ignore]'
const AXIS_SLOP = 8
const AXIS_RATIO = 1.2
const AXIS_DECIDE = 24
const COMMIT_DISTANCE = 70
const FLING_DISTANCE = 30
const FLING_SPEED = 0.35
const GAP = 12
const DURATION = 200
const SWALLOW = 600

/**
 * The axis a card swipe has settled on after a move of (dx, dy): null while it is still too
 * short or too diagonal to tell, 'x' to turn the card, 'y' to leave it to the page's scroll.
 * Anything at least as vertical as it is sideways is the scroll's (with touch-action: pan-y the
 * browser takes those anyway). A clearly sideways move locks at once; a diagonal one that leans
 * sideways is watched a little longer and then turns the card, instead of being dropped as it was
 * at a strict 1.5 to 1 (#431), a gesture the browser had not scrolled either, so it did nothing.
 */
export function cardAxis(dx: number, dy: number): 'x' | 'y' | null {
  const ax = Math.abs(dx),
    ay = Math.abs(dy)
  if (Math.max(ax, ay) < AXIS_SLOP) return null
  if (ay >= ax) return 'y'
  if (ax >= ay * AXIS_RATIO || ax >= AXIS_DECIDE) return 'x'
  return null
}

/**
 * Whether letting go turns the card: far enough (70 px), or a flick (30 px at 0.35 px/ms or
 * more) the way the card moved. `v` is the release speed in px/ms, signed like dx.
 */
export function cardCommits(dx: number, dy: number, v = 0): boolean {
  const ax = Math.abs(dx)
  if (ax <= Math.abs(dy)) return false
  return ax >= COMMIT_DISTANCE || (ax >= FLING_DISTANCE && v * Math.sign(dx) >= FLING_SPEED)
}

// Which physical side the next card lies on: the right in a left-to-right language, the left in
// a right-to-left one (Arabic), where the exercises run from right to left like the text. A
// swipe towards the other side brings the next card in. `direction` stays logical throughout
// (+1 next, -1 previous) and only the pixels are multiplied by this.
const nextSide = () => (typeof document !== 'undefined' && document.documentElement.dir === 'rtl' ? -1 : 1)

/** +1 for the next card, -1 for the previous one. */
export type SwipeDirection = 1 | -1

/** What the owner draws now, read whenever an event needs it. */
export interface CardSwipeState {
  onNavigate: (direction: SwipeDirection) => void
  index: number
  count: number
  /** Identities compared by reference: a change cancels a swipe in flight. */
  revision?: unknown
  timerKey?: unknown
  workKey?: unknown
}

export interface CardSwipeHost {
  surface: () => HTMLElement | null
  card: () => HTMLElement | null
  /** The neighbour's preview, drawn while a direction is set. */
  preview: () => HTMLElement | null
  state: () => CardSwipeState
  /** Which neighbour to draw as the preview; null for none. */
  setDirection: (direction: SwipeDirection | null) => void
}

/** The fields the gesture reads of a pointer event, native or a framework's own. */
export type SwipePointerEvent = Pick<
  PointerEvent,
  'pointerId' | 'pointerType' | 'clientX' | 'clientY' | 'timeStamp' | 'target'
>

interface Gesture extends Pick<CardSwipeState, 'revision' | 'timerKey' | 'workKey'> {
  id: number
  x: number
  y: number
  offset: number
  direction: SwipeDirection | null
  locked: boolean
  /** [timestamp ms, dx] pairs over the last 100 ms. */
  samples: [number, number][]
  side: number
}

/**
 * One surface's gesture. The owner calls `reset` when `revision`, `timerKey`, `workKey`, `index` or
 * `count` changes, `repaint` once a new direction's preview is in the page, `attach` when the
 * surface is, and `cancelPending` before it goes.
 */
export function createCardSwipe(host: CardSwipeHost) {
  let gesture: Gesture | null = null
  let pending: ReturnType<typeof setTimeout> | null = null

  const paint = (offset: number, animate = false, toward: SwipeDirection | null | undefined = gesture?.direction) => {
    const side = gesture?.side ?? nextSide()
    const card = host.card()
    const preview = host.preview()
    if (card) {
      card.style.transition = animate ? `transform ${DURATION}ms ease-out` : 'none'
      card.style.transform = `translateX(${offset}px)`
    }
    if (preview && toward) {
      preview.style.transition = animate ? `transform ${DURATION}ms ease-out` : 'none'
      const start = toward * side > 0 ? '100% + ' : '-100% - '
      preview.style.transform = `translateX(calc(${start}${GAP}px + ${offset}px))`
    }
  }

  /** Clears the settle without acting on it (the owner's effect cleanup). */
  const cancelPending = () => {
    if (pending) clearTimeout(pending)
  }

  const reset = () => {
    cancelPending()
    pending = null
    gesture = null
    host.setDirection(null)
    for (const node of [host.card(), host.preview()]) {
      node?.style.removeProperty('transform')
      node?.style.removeProperty('transition')
    }
  }

  // The click a swipe leaves behind: the button, tick or animation the finger started on must not
  // act once the card has moved. Cleared by the next touch, or after a moment.
  const swallow: { on: boolean; tm: ReturnType<typeof setTimeout> | null } = { on: false, tm: null }
  const swallowClick = () => {
    if (swallow.tm) clearTimeout(swallow.tm)
    swallow.on = true
    swallow.tm = setTimeout(() => {
      swallow.on = false
    }, SWALLOW)
  }

  const track = (active: Gesture, event: SwipePointerEvent, dx: number) => {
    const now = event.timeStamp || Date.now()
    active.samples.push([now, dx])
    while (active.samples.length > 2 && now - (active.samples[0]?.[0] ?? now) > 100) active.samples.shift()
  }

  return {
    reset,
    cancelPending,

    /** Puts the card and the preview just drawn where the finger has them. */
    repaint(direction: SwipeDirection | null) {
      if (gesture) paint(gesture.offset, false, direction)
    },

    // touchmove is attached by hand and not passive, so a locked sideways swipe keeps the page from
    // scrolling under it on browsers that do not honour touch-action (React's touch handlers are
    // passive). Before the lock it does nothing, so the page scrolls as usual.
    attach(el: HTMLElement): () => void {
      const onTouchMove = (e: TouchEvent) => {
        if (gesture?.locked && e.cancelable) e.preventDefault()
      }
      el.addEventListener('touchmove', onTouchMove, { passive: false })
      return () => {
        el.removeEventListener('touchmove', onTouchMove)
        if (swallow.tm) clearTimeout(swallow.tm)
      }
    },

    onPointerDown(this: void, event: SwipePointerEvent) {
      swallow.on = false
      if (pending || gesture) return
      if (event.pointerType && event.pointerType !== 'touch' && event.pointerType !== 'pen') return
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest(IGNORED_TARGETS)) return
      // A field you are typing in keeps a sideways drag for its caret.
      if (typeof document !== 'undefined' && target === document.activeElement && target?.matches('input')) return
      const { revision, timerKey, workKey } = host.state()
      gesture = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        offset: 0,
        direction: null,
        locked: false,
        samples: [],
        side: nextSide(),
        revision,
        timerKey,
        workKey,
      }
    },

    onPointerMove(this: void, event: SwipePointerEvent) {
      const active = gesture
      if (!active || active.id !== event.pointerId) return
      const dx = event.clientX - active.x
      const dy = event.clientY - active.y
      if (!active.locked) {
        const axis = cardAxis(dx, dy)
        if (!axis) return
        if (axis === 'y') {
          gesture = null
          return
        }
        active.locked = true
        const surface = host.surface()
        try {
          surface?.setPointerCapture(event.pointerId)
        } catch {
          /* the gesture still tracks */
        }
        swallowClick()
        const focused = typeof document !== 'undefined' ? document.activeElement : null
        if (focused instanceof HTMLElement && focused !== document.body && surface?.contains(focused)) focused.blur()
      }
      track(active, event, dx)

      const { index, count } = host.state()
      const nextDirection: SwipeDirection = dx * active.side < 0 ? 1 : -1
      const available = index + nextDirection >= 0 && index + nextDirection < count
      active.direction = nextDirection
      active.offset = available ? dx : dx * 0.35
      host.setDirection(available ? nextDirection : null)
      paint(active.offset, false, nextDirection)
    },

    /** The pointer went up, or was cancelled. */
    finish(event: SwipePointerEvent, cancelled = false) {
      const active = gesture
      if (!active || active.id !== event.pointerId) return
      // A tap, or a touch that never left the slop: nothing moved, so nothing to settle. It used
      // to wait out the 200 ms settle anyway, and a swipe started inside that wait was ignored.
      if (!active.locked) {
        gesture = null
        return
      }
      const lifted = Number.isFinite(event.clientX)
      const dx = lifted ? event.clientX - active.x : active.offset
      const dy = lifted && Number.isFinite(event.clientY) ? event.clientY - active.y : 0
      if (lifted && !cancelled) track(active, event, dx)
      const samples = active.samples
      const s0 = samples[0],
        sN = samples[samples.length - 1]
      const dt = s0 && sN && samples.length > 1 ? sN[0] - s0[0] : 0
      const speed = s0 && sN && dt > 0 ? (sN[1] - s0[1]) / dt : 0
      // Taken as the finger lifts: the card turns with what was on screen then.
      const { index, count, onNavigate } = host.state()
      const dir = active.direction
      const available = dir != null && index + dir >= 0 && index + dir < count
      const commit = !cancelled && dir != null && available && cardCommits(dx, dy, speed)
      const reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
      const width = host.surface()?.getBoundingClientRect().width || 360
      const stillCurrent = () => {
        const current = host.state()
        return (
          current.revision === active.revision &&
          current.timerKey === active.timerKey &&
          current.workKey === active.workKey
        )
      }
      const complete = () => {
        const navigate = commit && stillCurrent()
        reset()
        if (navigate && dir != null) onNavigate(dir)
      }

      paint(commit && dir != null ? -dir * active.side * (width + GAP) : 0, !reducedMotion, dir)
      if (reducedMotion) complete()
      else pending = setTimeout(complete, DURATION)
    },

    /** The surface (not a child handing the capture over to it) lost the pointer mid-swipe. */
    onLostPointerCapture(this: void, event: Pick<PointerEvent, 'pointerId' | 'target'>) {
      if (event.target === host.surface() && !pending && gesture?.id === event.pointerId) reset()
    },

    /** In the capture phase, so the control under the finger never hears the click. */
    onClickCapture(this: void, event: Pick<Event, 'preventDefault' | 'stopPropagation'>) {
      if (!swallow.on) return
      swallow.on = false
      event.preventDefault()
      event.stopPropagation()
    },
  }
}

export type CardSwipe = ReturnType<typeof createCardSwipe>
