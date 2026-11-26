// The scroll-wheel's behaviour without a framework (DurationWheel.tsx, DurationWheel.solid.tsx):
// one controller per wheel column, attached to its scroller element. Both the React and the Solid
// wheel are thin markup around it, so the momentum, settle, tick and drum rules live once.
//
// Each wheel is a plain scroller with CSS scroll snapping, so a flick keeps its native momentum
// on iPhone Safari and Android Chrome, and a mouse wheel or a trackpad scrolls it on a desktop.
// Where it comes to rest is the value: a short pause in the scroll events (or the `scrollend`
// event, where there is one) reads the row under the highlight band and reports it.
import { vibrate } from '../lib/sound.ts'

// One row of a wheel, in CSS px. Kept in step with --dw-item in index.css.
export const WHEEL_ITEM = 40
// How long the scroll events have to stop before the wheel counts as settled, where the browser
// has no `scrollend` (Safari before 18.x, older WebViews).
export const SETTLE_MS = 120

export const pad2 = (n: number) => String(n).padStart(2, '0')

const clampRow = (count: number, i: number) => Math.max(0, Math.min(count - 1, i))

/**
 * The row a key moves a spinbutton to (arrows by one, Page Up/Down by `step`, Home/End to the
 * ends), clamped; undefined for a key the wheel does not handle.
 */
export function keyRow(key: string, index: number, count: number, step: number): number | undefined {
  const big = Math.max(1, step)
  const rows: Record<string, number> = {
    ArrowUp: index + 1,
    ArrowDown: index - 1,
    PageUp: index + big,
    PageDown: index - big,
    Home: 0,
    End: count - 1,
  }
  const to = rows[key]
  return to === undefined ? undefined : clampRow(count, to)
}

export interface WheelHooks {
  /** The number of rows, read when needed (it may change). */
  count: () => number
  /** The row the parent holds. */
  index: () => number
  /** Called when the wheel comes to rest on another row than `index()`. */
  onPick: (row: number) => void
  /** The row under the band, as it changes (for the `on` mark). */
  onShown: (row: number) => void
}

export interface WheelController {
  /** Rolls the wheel to `index()` (at once the first time, smoothly after), unless a finger is on it. */
  sync: () => void
  /** A tap on a row above or below the band rolls it in; it counts once it settles. */
  tap: (row: number) => void
  /** The row under the band right now, settled or not. */
  live: () => number
  dispose: () => void
}

export function attachWheel(el: HTMLElement, hooks: WheelHooks): WheelController {
  let live = hooks.index() // the row under the band right now
  let touching = false
  let programmatic = false // a scroll we started: no tick, no pick on the way
  let settleTimer: ReturnType<typeof setTimeout> | undefined
  let frame = 0
  let mounted = false

  const rowAt = () => clampRow(hooks.count(), Math.round(el.scrollTop / WHEEL_ITEM))

  // The rows near the band lean back like a drum: smaller and fainter the further they are.
  const paint = () => {
    frame = 0
    const top = el.scrollTop
    const items = el.querySelectorAll<HTMLElement>('.dw-it')
    const first = Math.max(0, Math.floor(top / WHEEL_ITEM) - 3)
    const last = Math.min(items.length - 1, Math.ceil(top / WHEEL_ITEM) + 3)
    for (let i = first; i <= last; i++) {
      const item = items[i]
      if (!item) continue
      const d = (i * WHEEL_ITEM - top) / WHEEL_ITEM
      const a = Math.min(3, Math.abs(d))
      item.style.transform = `rotateX(${(-d * 20).toFixed(1)}deg) scale(${(1 - a * 0.07).toFixed(3)})`
      item.style.opacity = String(Math.max(0.15, 1 - a * 0.3))
    }
  }
  const schedulePaint = () => {
    if (!frame) frame = requestAnimationFrame(paint)
  }

  const scrollToRow = (i: number, smooth: boolean) => {
    const top = i * WHEEL_ITEM
    if (Math.abs(el.scrollTop - top) < 1) return
    programmatic = true
    if (typeof el.scrollTo === 'function') el.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' })
    else el.scrollTop = top
    if (!smooth) programmatic = false
  }

  const settle = () => {
    clearTimeout(settleTimer)
    if (touching) return
    const was = programmatic
    programmatic = false
    const i = rowAt()
    // Without snapping (an old engine), finish the job ourselves.
    if (Math.abs(el.scrollTop - i * WHEEL_ITEM) >= 1) scrollToRow(i, true)
    if (!was && i !== hooks.index()) hooks.onPick(i)
  }
  const settleSoon = () => {
    clearTimeout(settleTimer)
    settleTimer = setTimeout(settle, SETTLE_MS)
  }

  const onScroll = () => {
    const i = rowAt()
    if (i !== live) {
      live = i
      hooks.onShown(i)
      // the click of a detent, where the phone can give one (Android); iOS has no buzz for a page
      if (!programmatic) vibrate(4)
    }
    schedulePaint()
    settleSoon()
  }
  const onEnd = () => settle()
  const down = () => {
    touching = true
    programmatic = false
  }
  const up = () => {
    touching = false
    settleSoon()
  }
  // A mouse wheel moves one row per notch; a trackpad's small deltas scroll natively.
  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey) return
    const notch = e.deltaMode !== 0 || Math.abs(e.deltaY) >= 50
    if (!notch || !e.deltaY) return
    e.preventDefault()
    const next = clampRow(hooks.count(), live + Math.sign(e.deltaY))
    if (next === live) return
    programmatic = false
    if (typeof el.scrollTo === 'function') el.scrollTo({ top: next * WHEEL_ITEM, behavior: 'smooth' })
    else {
      el.scrollTop = next * WHEEL_ITEM
      onScroll()
    }
  }
  el.addEventListener('scroll', onScroll, { passive: true })
  el.addEventListener('scrollend', onEnd)
  el.addEventListener('touchstart', down, { passive: true })
  el.addEventListener('touchend', up, { passive: true })
  el.addEventListener('touchcancel', up, { passive: true })
  el.addEventListener('wheel', onWheel, { passive: false })

  return {
    // Start where the value is; follow it when it changes from outside (a key, a clamp).
    sync() {
      if (touching) return
      const index = hooks.index()
      if (rowAt() !== index) scrollToRow(index, mounted)
      live = index
      hooks.onShown(index)
      mounted = true
      schedulePaint()
    },
    tap(i) {
      if (i === live) return
      programmatic = false
      if (typeof el.scrollTo === 'function') el.scrollTo({ top: i * WHEEL_ITEM, behavior: 'smooth' })
      else hooks.onPick(i)
    },
    live: () => clampRow(hooks.count(), live),
    dispose() {
      el.removeEventListener('scroll', onScroll)
      el.removeEventListener('scrollend', onEnd)
      el.removeEventListener('touchstart', down)
      el.removeEventListener('touchend', up)
      el.removeEventListener('touchcancel', up)
      el.removeEventListener('wheel', onWheel)
      clearTimeout(settleTimer)
      cancelAnimationFrame(frame)
      frame = 0
    },
  }
}
