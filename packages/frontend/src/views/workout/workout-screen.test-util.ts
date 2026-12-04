// The Solid workout screen for tests (migration-plan.md, E3b): what `mountRoot(host).render` takes,
// with no JSX, so the workout tests keep their names and their React-era shape
// (`root.render(workoutView())` where they drew `<TestRouter><Workout /></TestRouter>`).
import { createComponent } from 'solid-js'
import Workout from '../Workout.tsx'
import { setNav } from '../../lib/nav.ts'
import { createMemoryLocationStore, setAppLocationStore } from '../../router/location-store.ts'
import type { TestView } from '../../test-mount.ts'

/** The workout screen as a Solid view. */
export const workoutView = (): TestView => () => createComponent(Workout, { pathname: '/workout', params: {} })

/** Puts the app at /workout in memory; `navigate` stands in for the router's (a spy, say). */
export function atWorkout(navigate?: (to: string | number, opts?: unknown) => void) {
  const loc = createMemoryLocationStore(['/workout'])
  setAppLocationStore(loc)
  setNav(navigate ?? loc.navigate)
  return loc
}
