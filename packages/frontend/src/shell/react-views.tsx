// The React screens the Solid shell draws through <ReactIsland> (migration-plan.md, S4), one per
// route view. Each batch that converts a screen to Solid takes it out of here and the shell draws
// the Solid component directly. Removed in F1.
// Only the workout screen is left (E); Settings went Solid in D4 (its idle prefetch is in solid-views.ts).
import type { ComponentType, ReactNode } from 'react'
import ErrorBoundary from '../components/ErrorBoundary.tsx'
import { PageProvider } from '../router/hooks.tsx'
import type { ViewName } from '../router/app-routes.ts'
import Workout from '../views/Workout.tsx'

/** What each route in router/app-routes.ts draws, while it is React (Solid ones: solid-views.ts). */
export const VIEWS = {
  Workout,
} satisfies Partial<Record<ViewName, ComponentType>>

/** A page's providers: its params (the page under an edge swipe has its own) and an error boundary,
 *  so a screen that throws is contained and the tab bar is always a way out. */
export const pageWrap = (pathname: string, params: Record<string, string>) => (node: ReactNode) => (
  <ErrorBoundary>
    <PageProvider pathname={pathname} params={params}>
      {node}
    </PageProvider>
  </ErrorBoundary>
)
