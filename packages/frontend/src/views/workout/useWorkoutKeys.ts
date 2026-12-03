import { useEffect, useRef } from 'react'
import { attachWorkoutKeys, type WorkoutKeysCtx } from './workout-keys.ts'

// The keys are in workout-keys.ts (shared with createWorkoutKeys.solid.ts). The listeners are
// added once and call into the latest render's handlers.
export function useWorkoutKeys(ctx: WorkoutKeysCtx) {
  const live = useRef(ctx)
  live.current = ctx
  useEffect(() => attachWorkoutKeys(() => live.current), [])
}
