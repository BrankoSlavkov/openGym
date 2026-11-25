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

export const SOLID_VIEWS: Partial<Record<ViewName, Component<ScreenProps>>> = {
  Muscles: lazy(() => import('../views/Muscles.solid.tsx')),
}
