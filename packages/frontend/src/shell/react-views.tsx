// The React screens the Solid shell draws through <ReactIsland> (migration-plan.md, S4), one per
// route view. Each batch that converts a screen to Solid takes it out of here and the shell draws
// the Solid component directly. Removed in F1.
// Empty since E3b (the workout went Solid); kept for F1, which deletes the islands.
import type { ComponentType, ReactNode } from 'react'
import ErrorBoundary from '../components/ErrorBoundary.tsx'
import { PageProvider } from '../router/hooks.tsx'
import type { ViewName } from '../router/app-routes.ts'

/** What each route in router/app-routes.ts draws, while it is React (Solid ones: solid-views.ts). */
export const VIEWS: Partial<Record<ViewName, ComponentType>> = {}

/** A page's providers: its params (the page under an edge swipe has its own) and an error boundary,
 *  so a screen that throws is contained and the tab bar is always a way out. */
export const pageWrap = (pathname: string, params: Record<string, string>) => (node: ReactNode) => (
  <ErrorBoundary>
    <PageProvider pathname={pathname} params={params}>
      {node}
    </PageProvider>
  </ErrorBoundary>
)
