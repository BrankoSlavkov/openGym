import { useEffect, useRef } from 'react'
import type { ActiveSession } from '../../lib/domain-types.ts'
import { workoutControls } from '../../lib/workout-controls.ts'
import type { Update, ProfileState } from './store-types.ts'
import { clearSwipeHint, hintWanted, scheduleSwipeHint, type HintTimer } from './swipe-hint-show.ts'

// The rules are in swipe-hint-show.ts (shared with createSwipeHint.solid.ts).
export function useSwipeHint({
  S,
  A,
  wc,
  cur,
  listMode,
  update,
}: {
  S: ProfileState
  A: ActiveSession
  wc: ReturnType<typeof workoutControls>
  cur: number
  listMode: boolean
  update: Update
}) {
  const hintSeen = !!(S.hints && S.hints.swipeSets)
  const hintTm: HintTimer = useRef(undefined)
  useEffect(() => {
    if (!hintWanted(!!wc.swipeSets, hintSeen, A.entries.length)) return
    return scheduleSwipeHint(listMode, update, hintTm)
  }, [wc.swipeSets, hintSeen, A.entries.length, cur, listMode])
  useEffect(() => () => clearSwipeHint(hintTm), [])
}
