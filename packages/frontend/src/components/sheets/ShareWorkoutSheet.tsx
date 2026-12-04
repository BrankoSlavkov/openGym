import { openSheet } from '../../shell/open-sheet.ts'
import type { Workout } from '../../lib/domain-types.ts'
import ShareWorkout from '../ShareWorkout.tsx'

export const shareWorkoutSheet = (w: Workout) => openSheet((close) => <ShareWorkout w={w} close={close} />)
