import { useEffect, useRef } from 'react'
import type { ActiveSession } from '../../lib/domain-types.ts'
import { doneCounts, lowerMarksForRemovedSets, setCounts as countSets } from './progress-high-water.ts'

// The rules are in progress-high-water.ts (shared with createProgressHighWater.solid.ts).
export function useProgressHighWater(A: ActiveSession) {
  const progressHighWater = useRef(doneCounts(A.entries))
  // The marks are index-keyed, and removing an exercise shifts every index above it down
  // (removeActiveExercise splices). Re-baseline whenever the list length changes, otherwise a
  // shifted exercise inherits its predecessor's mark and its real progress reads as a re-check.
  useEffect(() => {
    progressHighWater.current = doneCounts(A.entries)
  }, [A.entries.length])
  const setCounts = countSets(A.entries)
  const lastCounts = useRef(setCounts)
  useEffect(() => {
    const was = lastCounts.current
    lastCounts.current = setCounts
    lowerMarksForRemovedSets(progressHighWater.current, was, setCounts, A.entries)
  }, [setCounts.join(',')])
  return progressHighWater
}
