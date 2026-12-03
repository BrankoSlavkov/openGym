import { useEffect, useRef, useState } from 'react'
import { timedHolds, type StartTimed, type TimedHoldsCtx } from './timed-holds.ts'

// The holds are in timed-holds.ts (shared with createTimedHolds.solid.ts). Each render hands in
// the screen as it is; a hold keeps the edits of the render it started in.
export function useTimedHolds(ctx: TimedHoldsCtx): StartTimed {
  const live = useRef(ctx)
  live.current = ctx
  const [holds] = useState(() => timedHolds(() => live.current))
  useEffect(() => holds.bindAuto(), [])
  useEffect(() => {
    holds.bindWork()
  }, [])
  return holds.startTimed
}
