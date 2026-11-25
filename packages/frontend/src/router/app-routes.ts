// The app's routes on @solidjs/router (migration-plan.md, S4).
//
// One flat list, hash history (#/home, as before). The table carries paths and what to show, not
// components: the shell (App.solid.tsx) matches a pathname itself and draws the page, because it
// draws two pages at once while an edge swipe back is under way (the current one and the one
// underneath, each at its own location). So every route's component is empty and its `info` says
// which screen it is, who may see it, and where an old address forwards to.
//
// `gate` is checked when a page renders, every render, so switching a module off in Settings takes
// its screens away at once and the address falls back to Home.
import { createRouter, defineRoutes, type RouterHistory } from '@solidjs/router'

/** Who may see a route. Modules are Settings → Modules (lib/modules.ts `isOn`). */
export type RouteGate = 'community' | 'body' | 'coach' | 'user' | 'admin'

/** The screens the shell knows how to draw. */
export type ViewName =
  | 'Home'
  | 'Plan'
  | 'RoutineEdit'
  | 'Programmes'
  | 'ProgrammeEdit'
  | 'Workout'
  | 'Stats'
  | 'History'
  | 'Library'
  | 'Muscles'
  | 'Community'
  | 'StructuralBalance'
  | 'Tools'
  | 'Journal'
  | 'ProgressPhotos'
  | 'Measurements'
  | 'Connect'
  | 'Assistants'
  | 'Settings'
  | 'CoachChat'
  | 'CoachIntake'
  | 'Admin'
  | 'Trainer'

declare module '@solidjs/router' {
  interface RouteInfo {
    /** The screen this route shows; absent on a redirect-only route. */
    view?: ViewName
    gate?: RouteGate
    /** A route that only forwards (an old address): replace it with this path. */
    redirect?: string
  }
}

const Empty = () => null

const route = <const P extends string>(path: P, view: ViewName, gate?: RouteGate) =>
  ({ path, component: Empty, info: gate ? { view, gate } : { view } }) as const

export const appRoutes = defineRoutes([
  route('/home', 'Home'),
  route('/plan', 'Plan'),
  route('/plan/r/:id', 'RoutineEdit'),
  route('/plan/programmes', 'Programmes'),
  route('/plan/prog/:id', 'ProgrammeEdit'),
  route('/workout', 'Workout'),
  route('/stats', 'Stats'),
  route('/history', 'History'),
  route('/library', 'Library'),
  route('/muscles', 'Muscles'),
  route('/community', 'Community', 'community'),
  route('/structural-balance', 'StructuralBalance'),
  route('/tools', 'Tools'),
  route('/journal', 'Journal'),
  route('/progress-photos', 'ProgressPhotos', 'body'),
  route('/measurements', 'Measurements', 'body'),
  // The MCP connector's consent screen (api/oauth.js): an assistant sent the browser here.
  route('/connect/:id', 'Connect'),
  // Use your subscription: openGym as a connector in Claude, ChatGPT or Gemini.
  route('/assistants', 'Assistants'),
  route('/settings', 'Settings'),
  route('/settings/:page', 'Settings'),
  // The Coach screens gate themselves on the instance config; the routes exist whenever the AI
  // Coach module is on, so a deep link from a notification lands somewhere sane.
  route('/coach', 'CoachChat', 'coach'),
  route('/coach/intake', 'CoachIntake', 'coach'),
  { path: '/coach/proposal', component: Empty, info: { gate: 'coach', redirect: '/coach' } },
  route('/admin', 'Admin', 'admin'),
  // The trainer dashboard decides for itself once the config is in, so a deep link survives the boot.
  route('/trainer', 'Trainer', 'user'),
  route('/trainer/m/:id', 'Trainer', 'user'),
])

/** The app's router on `history` (hash history in the app, memory history in tests). */
export function createAppRouter(history?: RouterHistory) {
  return createRouter({ routes: appRoutes, ...(history ? { history, scrollRestoration: false } : {}) })
}

export type AppRouter = ReturnType<typeof createAppRouter>

/** Matching only: the table without a history, for code that asks what a pathname shows. */
const matcher = createAppRouter()

export interface RouteMatchInfo {
  pattern: string
  params: Record<string, string>
  view?: ViewName
  gate?: RouteGate
  redirect?: string
}

/** What a pathname shows: the route's info and its params, or null when nothing matches. */
export function matchPath(pathname: string): RouteMatchInfo | null {
  const leaf = matcher.match(pathname).at(-1)
  if (!leaf) return null
  const params: Record<string, string> = {}
  for (const [k, v] of Object.entries(leaf.params)) if (typeof v === 'string') params[k] = v
  return { pattern: leaf.pattern, params, ...leaf.info }
}
