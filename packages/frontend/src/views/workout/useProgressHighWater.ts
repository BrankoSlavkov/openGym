import { useEffect, useRef } from 'react'
import type { ActiveSession } from '../../lib/domain-types.ts'

export function useProgressHighWater(A: ActiveSession) {
  const progressHighWater = useRef(A.entries.map((e) => (e.sets ?? []).filter((s) => s.done).length))
  // The marks are index-keyed, and removing an exercise shifts every index above it down
  // (removeActiveExercise splices). Re-baseline whenever the list length changes, otherwise a
  // shifted exercise inherits its predecessor's mark and its real progress reads as a re-check.
  useEffect(() => {
    progressHighWater.current = A.entries.map((e) => (e.sets ?? []).filter((s) => s.done).length)
  }, [A.entries.length])
  // A removed set takes its tick with it (deleteActiveSet): the exercise's mark comes down to what
  // is ticked now, or ticking the next set would read as a re-check and start no rest. Only on the
  // way down; a set added or put back by Undo leaves the mark where it is.
  const setCounts = A.entries.map((e) => e.sets?.length ?? 0)
  const lastCounts = useRef(setCounts)
  useEffect(() => {
    const was = lastCounts.current
    lastCounts.current = setCounts
    if (was.length !== setCounts.length) return
    setCounts.forEach((n, k) => {
      if (n < (was[k] ?? 0))
        progressHighWater.current[k] = Math.min(
          progressHighWater.current[k] || 0,
          (A.entries[k]?.sets ?? []).filter((s) => s.done).length,
        )
    })
  }, [setCounts.join(',')])
  return progressHighWater
}
