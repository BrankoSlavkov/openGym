import { createComponent } from 'solid-js'
import Workout from '../Workout.tsx'
import type { TestView } from '../../test-mount.ts'

/** The workout screen as a Solid view. */
export const workoutView = (): TestView => () => createComponent(Workout, { pathname: '/workout', params: {} })
