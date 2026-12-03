import { useEffect, useState } from 'react'
import type { ActiveSession } from '../../lib/domain-types.ts'
import type { Box } from './box.ts'
import { scrollToCurrentUnit, watchVisibleUnit } from './list-scroll.ts'
import { unitScroller } from './scroll-to-unit.ts'

// The rules are in list-scroll.ts (shared with createListScroll.solid.ts).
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
  hdrRef: Box<HTMLElement | null>
  listRef: Box<HTMLElement | null>
  scrollToUnit: ReturnType<typeof unitScroller>
}) {
  const [visibleExercise, setVisibleExercise] = useState(cur)
  useEffect(() => {
    setVisibleExercise(cur)
  }, [cur, listMode, A.id])
  useEffect(() => (listMode ? watchVisibleUnit(hdrRef, listRef, setVisibleExercise) : undefined), [listMode, A.id])
  useEffect(() => (listMode ? scrollToCurrentUnit(listRef, scrollToUnit) : undefined), [workoutView])
  return [visibleExercise, setVisibleExercise] as const
}
