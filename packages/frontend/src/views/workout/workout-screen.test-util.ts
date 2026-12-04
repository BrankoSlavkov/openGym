// The Solid workout screen for tests (migration-plan.md, E3b): what `mountRoot(host).render` takes,
// with no JSX, so the workout tests keep their names and their React-era shape
// (`root.render(workoutView())` where they drew `<TestRouter><Workout /></TestRouter>`).
import { createComponent } from 'solid-js'
import Workout from '../Workout.tsx'
import type { TestView } from '../../test-mount.ts'

/** The workout screen as a Solid view. */
export const workoutView = (): TestView => () => createComponent(Workout, { pathname: '/workout', params: {} })
