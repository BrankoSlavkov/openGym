// The React screens the Solid shell draws through <ReactIsland> (migration-plan.md, S4), one per
// route view. Each batch that converts a screen to Solid takes it out of here and the shell draws
// the Solid component directly. Removed in F1.
//
// Screens most sessions never open (the Coach, the admin dashboard, photos, measurements, the
// balance check) are their own chunks rather than part of the code every start parses. The service
// worker caches the chunks for offline use. Fetching them when the app first goes idle lets these
// screens render immediately on later visits (prefetchViews).
import { Suspense, lazy, type ComponentType, type ReactNode } from 'react'
import ErrorBoundary from '../components/ErrorBoundary.tsx'
import { PageProvider } from '../router/hooks.tsx'
import type { ViewName } from '../router/app-routes.ts'
import Home from '../views/Home.tsx'
import Plan from '../views/Plan.tsx'
import Workout from '../views/Workout.tsx'

type ScreenModule = { default: ComponentType }
const views: (() => Promise<ScreenModule>)[] = []
function lazyView(load: () => Promise<ScreenModule>): ComponentType {
  let View: ComponentType | null = null
  const fetchIt = () =>
    load().then((m) => {
      View = m.default
      return m
    })
  const Lazy = lazy(fetchIt)
  views.push(fetchIt)
  return function LazyView() {
    return View ? (
      <View />
    ) : (
      <Suspense fallback={null}>
        <Lazy />
      </Suspense>
    )
  }
}

/** What each route in router/app-routes.ts draws, while it is React. */
export const VIEWS = {
  Home,
  Plan,
  Workout,
  RoutineEdit: lazyView(() => import('../views/RoutineEdit.tsx')),
  Programmes: lazyView(() => import('../views/Programmes.tsx')),
  ProgrammeEdit: lazyView(() => import('../views/Programmes.tsx').then((m) => ({ default: m.ProgrammeEdit }))),
  Stats: lazyView(() => import('../views/Stats.tsx')),
  History: lazyView(() => import('../views/History.tsx')),
  Library: lazyView(() => import('../views/Library.tsx')),
  Muscles: lazyView(() => import('../views/Muscles.tsx')),
  // The community library of the server: only with LIBRARY=on and the module on.
  Community: lazyView(() => import('../views/Community.tsx')),
  StructuralBalance: lazyView(() => import('../views/StructuralBalance.tsx')),
  Tools: lazyView(() => import('../views/Tools.tsx')),
  Journal: lazyView(() => import('../views/Journal.tsx')),
  ProgressPhotos: lazyView(() => import('../views/ProgressPhotos.tsx')),
  Measurements: lazyView(() => import('../views/Measurements.tsx')),
  Connect: lazyView(() => import('../views/Connect.tsx')),
  Assistants: lazyView(() => import('../views/Assistants.tsx')),
  Settings: lazyView(() => import('../views/Settings.tsx').then((m) => ({ default: m.SettingsRoute }))),
  CoachChat: lazyView(() => import('../views/CoachChat.tsx')),
  CoachIntake: lazyView(() => import('../views/CoachIntake.tsx')),
  Admin: lazyView(() => import('../views/Admin.tsx')),
  // The trainer dashboard: only for sessions that train someone or lead a gym.
  Trainer: lazyView(() => import('../views/Trainer.tsx')),
} satisfies Record<ViewName, ComponentType>

let viewsPrefetched = false
/** Fetches the lazily loaded screens once the app is idle, so later visits render at once. */
export function prefetchViews() {
  if (viewsPrefetched) return
  viewsPrefetched = true
  const run = () => {
    for (const f of views) f().catch(() => {})
  }
  if (typeof globalThis.requestIdleCallback === 'function') globalThis.requestIdleCallback(run, { timeout: 4000 })
  else setTimeout(run, 1500)
}

/** A page's providers: its params (the page under an edge swipe has its own) and an error boundary,
 *  so a screen that throws is contained and the tab bar is always a way out. */
export const pageWrap = (pathname: string, params: Record<string, string>) => (node: ReactNode) => (
  <ErrorBoundary>
    <PageProvider pathname={pathname} params={params}>
      {node}
    </PageProvider>
  </ErrorBoundary>
)
