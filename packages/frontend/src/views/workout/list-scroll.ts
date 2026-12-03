// The list opens at the exercise you are on, not at the top of the session (issue #224): you
// switch to it mid-workout to look at what comes before and after. Only on the way in: once the
// list is open, "current" moves because you tick rows in it, and a list that scrolls itself under
// your thumb is worse than one that stays put. List ↔ Compact counts as a way in: the rows change
// height, so the same scroll offset lands somewhere else.
//
// The scroll waits for the next frame rather than running at once. App.tsx restores the route's
// remembered position in a frame it asked for during the same commit (a back navigation), and a
// sheet closing (⋯ → Layout → List) puts the page back where it was before the sheet opened, in a
// cleanup that runs before this one: both would win over a scroll made right away. A frame asked
// for now runs after theirs.
//
// While the list is open, the chips at the top light up the exercise at the top of the screen
// (watchVisibleUnit). Shared by React's useListScroll and the Solid createListScroll.
import type { Box } from './box.ts'
import type { unitScroller } from './scroll-to-unit.ts'

/** The index of the first exercise showing below the pinned header, if any. */
export function firstVisibleUnit(hdr: HTMLElement | null, list: HTMLElement | null): number | undefined {
  const line = (hdr?.getBoundingClientRect().bottom || 0) + 24
  const rows = [...(list?.querySelectorAll<HTMLElement>('.wl-unit') || [])]
    .map((el) => ({ index: Number(el.dataset.exidx), rect: el.getBoundingClientRect() }))
    .filter(({ rect }) => rect.height > 0 && rect.bottom > line && rect.top < window.innerHeight)
  return rows[0]?.index
}

/** Calls `onVisible` with the exercise at the top after each scroll or resize, once a frame. */
export function watchVisibleUnit(
  hdrRef: Box<HTMLElement | null>,
  listRef: Box<HTMLElement | null>,
  onVisible: (index: number) => void,
): () => void {
  let frame: number | undefined
  const measure = () => {
    frame = undefined
    const index = firstVisibleUnit(hdrRef.current, listRef.current)
    if (index !== undefined) onVisible(index)
  }
  const onScroll = (event: Event) => {
    // Revealing a chip scrolls the header horizontally, not the exercise list.
    if (event.target instanceof Node && hdrRef.current?.contains(event.target)) return
    if (frame === undefined) frame = window.requestAnimationFrame(measure)
  }
  window.addEventListener('scroll', onScroll, { passive: true, capture: true })
  window.addEventListener('resize', onScroll)
  return () => {
    window.removeEventListener('scroll', onScroll, true)
    window.removeEventListener('resize', onScroll)
    if (frame !== undefined) window.cancelAnimationFrame(frame)
  }
}

/** Runs `callback` in the next frame (a timeout where there are no frames); returns its cancel. */
export function nextFrame(callback: () => void): () => void {
  if (window.requestAnimationFrame) {
    const frame = window.requestAnimationFrame(() => callback())
    return () => window.cancelAnimationFrame(frame)
  }
  const tm = window.setTimeout(() => callback(), 0)
  return () => window.clearTimeout(tm)
}

/** In the next frame, brings the current exercise up under the header (at its height right now). */
export function scrollToCurrentUnit(
  listRef: Box<HTMLElement | null>,
  scrollToUnit: ReturnType<typeof unitScroller>,
): () => void {
  return nextFrame(() => scrollToUnit(listRef.current?.querySelector('.wl-unit.cur')))
}
