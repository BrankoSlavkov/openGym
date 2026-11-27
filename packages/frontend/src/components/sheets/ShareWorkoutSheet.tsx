// The workout as a picture (#453, redone in 1.4.5): "Share" on the finish summary and "Share as
// image" in a past workout's options open components/ShareWorkout.tsx: four templates, your own
// photo, a switch per element, story, 4:5 or square. Still React (F-prep); the Solid sheets call it
// through shared/react-sheet-parts.ts (migration-plan.md, B5).
import ShareWorkout from '../ShareWorkout.tsx'
import type { Workout } from '../../lib/domain-types.ts'
import { ui } from './shared/store.ts'

export const shareWorkoutSheet = (w: Workout) => ui().openSheet((close) => <ShareWorkout w={w} close={close} />)
