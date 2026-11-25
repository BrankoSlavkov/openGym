import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import type { ActiveSession } from '../../lib/domain-types.ts'
import { unitScroller } from './scroll-to-unit.ts'

// The list opens at the exercise you are on, not at the top of the session (issue #224): you
// switch to it mid-workout to look at what comes before and after. Only on the way in — once
// the list is open, "current" moves because you tick rows in it, and a list that scrolls
// itself under your thumb is worse than one that stays put. List ↔ Compact counts as a way
// in: the rows change height, so the same scroll offset lands somewhere else.
//
// The scroll waits for the next frame rather than running in the effect itself. App.tsx
// restores the route's remembered position in a frame it asked for during the same commit
// (a back navigation), and a sheet closing (⋯ → Layout → List) puts the page back
// where it was before the sheet opened, in an effect cleanup that runs before this one —
// both would win over a scroll made right here. A frame asked for now runs after theirs.
export function useListScroll({
  A,
  cur,
  listMode,
  workoutView,
  hdrRef,
  listRef,
  scrollToUnit,
}: {
  A: ActiveSession
  cur: number
  listMode: boolean
  workoutView: string
  hdrRef: RefObject<HTMLDivElement | null>
  listRef: RefObject<HTMLDivElement | null>
  scrollToUnit: ReturnType<typeof unitScroller>
}) {
  const [visibleExercise, setVisibleExercise] = useState(cur)
  useEffect(() => {
    setVisibleExercise(cur)
  }, [cur, listMode, A.id])
  useEffect(() => {
    if (!listMode) return
    let frame: number | undefined
    const measure = () => {
      frame = undefined
      const line = (hdrRef.current?.getBoundingClientRect().bottom || 0) + 24
      const rows = [...(listRef.current?.querySelectorAll<HTMLElement>('.wl-unit') || [])]
        .map((el) => ({ index: Number(el.dataset.exidx), rect: el.getBoundingClientRect() }))
        .filter(({ rect }) => rect.height > 0 && rect.bottom > line && rect.top < window.innerHeight)
      if (rows[0]) setVisibleExercise(rows[0].index)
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
  }, [listMode, A.id])

  useEffect(() => {
    if (!listMode) return
    const schedule = (callback: () => void) =>
      window.requestAnimationFrame ? window.requestAnimationFrame(callback) : window.setTimeout(() => callback(), 0)
    const cancel = (frame: number) =>
      window.cancelAnimationFrame ? window.cancelAnimationFrame(frame) : window.clearTimeout(frame)
    // scrollToUnit (below) clears the sticky header at whatever height it has right now.
    const frame = schedule(() => scrollToUnit(listRef.current?.querySelector('.wl-unit.cur')))
    return () => cancel(frame)
  }, [workoutView])
  return [visibleExercise, setVisibleExercise] as const
}
