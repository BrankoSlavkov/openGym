// Map route view names to their screen chunks.
import { lazy, type Component } from 'solid-js'
import type { ViewName } from '../router/app-routes.ts'

/** What a Solid screen is given: the page it draws (the edge swipe's preview has its own). */
export interface ScreenProps {
  pathname: string
  params: Record<string, string>
}

// Home is the start screen. It is its own chunk (it brings the Lucide icon map, ~16 KB gzip, which
// would otherwise join the entry), fetched the moment the shell loads rather than when its route
// first draws, so it downloads alongside the boot instead of after it.
const loadHome = import('../views/Home.tsx')
// Fetch Plan in its own chunk at startup.
const loadPlan = import('../views/Plan.tsx')
// Fetch Workout at startup so a reload during a session draws it promptly.
const loadWorkout = import('../views/Workout.tsx')

// Prefetch Settings when the app first goes idle so it opens quickly on a later visit.
const SettingsView = lazy(() => import('../views/Settings.tsx'))

export const VIEWS: Partial<Record<ViewName, Component<ScreenProps>>> = {
  Admin: lazy(() => import('../views/Admin.tsx')),
  Home: lazy(() => loadHome),
  Muscles: lazy(() => import('../views/Muscles.tsx')),
  History: lazy(() => import('../views/History.tsx')),
  Community: lazy(() => import('../views/Community.tsx')),
  Library: lazy(() => import('../views/Library.tsx')),
  Assistants: lazy(() => import('../views/Assistants.tsx')),
  CoachIntake: lazy(() => import('../views/CoachIntake.tsx')),
  CoachChat: lazy(() => import('../views/CoachChat.tsx')),
  ProgressPhotos: lazy(() => import('../views/ProgressPhotos.tsx')),
  Journal: lazy(() => import('../views/Journal.tsx')),
  Measurements: lazy(() => import('../views/Measurements.tsx')),
  RoutineEdit: lazy(() => import('../views/RoutineEdit.tsx')),
  Plan: lazy(() => loadPlan),
  Programmes: lazy(() => import('../views/Programmes.tsx')),
  Stats: lazy(() => import('../views/Stats.tsx')),
  ProgrammeEdit: lazy(() => import('../views/ProgrammeEdit.tsx')),
  StructuralBalance: lazy(() => import('../views/StructuralBalance.tsx')),
  Tools: lazy(() => import('../views/Tools.tsx')),
  Trainer: lazy(() => import('../views/Trainer.tsx')),
  Connect: lazy(() => import('../views/Connect.tsx')),
  Settings: SettingsView,
  Workout: lazy(() => loadWorkout),
}

let viewsPrefetched = false
/** Fetches the screens most visits reach (Settings) once the app is idle, so they render at once. */
export function prefetchViews() {
  if (viewsPrefetched) return
  viewsPrefetched = true
  const run = () => void SettingsView.preload().catch(() => {})
  if (typeof globalThis.requestIdleCallback === 'function') globalThis.requestIdleCallback(run, { timeout: 4000 })
  else setTimeout(run, 1500)
}
