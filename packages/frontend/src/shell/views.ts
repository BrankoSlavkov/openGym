// The screens that are Solid (migration-plan.md, S8). The shell draws a route's view from here when
// it is listed, and through a React island (react-views.tsx) otherwise. A batch that converts a
// screen adds it here and removes it from react-views.tsx. Each is its own chunk, as before.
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
const loadHome = import('../views/Home.solid.tsx')
// Plan the same way (C7a): it was imported eagerly while it was React, so it is fetched at start
// as before, but as its own chunk beside the boot instead of inside it.
const loadPlan = import('../views/Plan.solid.tsx')
// The workout too (E3b): the React one came with the first load, so a reload mid-session draws it at
// once. Its own chunk now, fetched at start beside the boot.
const loadWorkout = import('../views/Workout.solid.tsx')

// Settings was fetched when the app first went idle while it was React (react-views.tsx), so it
// draws at once on a later visit; it still is (prefetchViews).
const SettingsView = lazy(() => import('../views/Settings.solid.tsx'))

export const SOLID_VIEWS: Partial<Record<ViewName, Component<ScreenProps>>> = {
  Admin: lazy(() => import('../views/Admin.solid.tsx')),
  Home: lazy(() => loadHome),
  Muscles: lazy(() => import('../views/Muscles.solid.tsx')),
  History: lazy(() => import('../views/History.solid.tsx')),
  Community: lazy(() => import('../views/Community.solid.tsx')),
  Library: lazy(() => import('../views/Library.solid.tsx')),
  Assistants: lazy(() => import('../views/Assistants.solid.tsx')),
  CoachIntake: lazy(() => import('../views/CoachIntake.solid.tsx')),
  CoachChat: lazy(() => import('../views/CoachChat.solid.tsx')),
  ProgressPhotos: lazy(() => import('../views/ProgressPhotos.solid.tsx')),
  Journal: lazy(() => import('../views/Journal.solid.tsx')),
  Measurements: lazy(() => import('../views/Measurements.solid.tsx')),
  RoutineEdit: lazy(() => import('../views/RoutineEdit.solid.tsx')),
  Plan: lazy(() => loadPlan),
  Programmes: lazy(() => import('../views/Programmes.solid.tsx')),
  Stats: lazy(() => import('../views/Stats.solid.tsx')),
  ProgrammeEdit: lazy(() => import('../views/ProgrammeEdit.solid.tsx')),
  StructuralBalance: lazy(() => import('../views/StructuralBalance.solid.tsx')),
  Tools: lazy(() => import('../views/Tools.solid.tsx')),
  Trainer: lazy(() => import('../views/Trainer.solid.tsx')),
  Connect: lazy(() => import('../views/Connect.solid.tsx')),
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
