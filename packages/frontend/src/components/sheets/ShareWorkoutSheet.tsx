/** @jsxImportSource @solidjs/web */
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import type { Workout } from '../../lib/domain-types.ts'
import ShareWorkout from '../ShareWorkout.solid.tsx'

export const shareWorkoutSheet = (w: Workout) => openSolidSheet((close) => <ShareWorkout w={w} close={close} />)
