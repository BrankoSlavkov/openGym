// A router for React screens in tests: an in-memory history at `initialEntries` (the last one is
// current). Replaces react-router's <MemoryRouter> and then TanStack's memory history.
//
//   root.render(<TestRouter initialEntries={['/plan/r/r1']}><RoutineEdit /></TestRouter>)
//
// useParams() reads the params from the address, matched against the app's routes, so a test does
// not declare <Routes><Route path=...> around the screen.
import { useState, type ReactNode } from 'react'
import { AppRouterProvider } from './hooks.tsx'
import { createMemoryLocationStore, type LocationStore } from './location-store.ts'

export type TestRouterStore = ReturnType<typeof createMemoryLocationStore>

export function createTestRouter(initialEntries: string[] = ['/']): TestRouterStore {
  return createMemoryLocationStore(initialEntries)
}

export function TestRouter({
  initialEntries,
  router,
  children,
}: {
  initialEntries?: string[]
  router?: LocationStore
  children: ReactNode
}) {
  const [r] = useState(() => router ?? createTestRouter(initialEntries))
  return <AppRouterProvider router={r}>{children}</AppRouterProvider>
}
