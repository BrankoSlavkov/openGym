// The router as the React views see it (migration-plan.md, S4).
//
// The Solid shell owns the router (@solidjs/router, App.solid.tsx) and publishes where the app is
// into a location store (location-store.ts). These hooks read that store, with the call shapes the
// views were written against, so ~150 navigation calls did not change:
//   useNavigate()          -> navigate('/plan/r/' + id), navigate(path, { replace, state }), navigate(-1)
//   useLocation()          -> { pathname, search ('?a=1'), hash, state, key }
//   useParams()            -> the params of the page being drawn (not always the address bar's:
//                             the page under an edge swipe back has its own location)
//   useSearchParams()      -> [URLSearchParams, setter]
//   useNavigationType()    -> 'POP' | 'PUSH' | 'REPLACE'
// Each React island is its own React root, so the hooks read the app's store directly
// (setAppLocationStore); a test gives its screen a memory store with <AppRouterProvider> or
// <TestRouter> (testing.tsx). Removed in F1, when the views are Solid and use the router's hooks.
import { createContext, useContext, useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { matchPath } from './app-routes.ts'
import {
  createBridgeStore,
  type AppLocation,
  type LocationSnapshot,
  type LocationStore,
  type NavigateFn,
  type NavigateOptions,
  type NavigationType,
} from './location-store.ts'

export type { AppLocation, LocationStore, NavigateFn, NavigateOptions, NavigationType }

/** The app's store until the shell sets its own (a React tree drawn before the shell: a test). */
let appStore: LocationStore = createBridgeStore({ pathname: '/', search: '', hash: '', state: null, key: 'default' })

/** The shell's store: what every React island reads when no provider is above it. */
export function setAppLocationStore(store: LocationStore) {
  appStore = store
}

/** A store for a test, kept for the tests written against TanStack's router: it is the store. */
export const locationStoreFor = (store: LocationStore): LocationStore => store

const StoreContext = createContext<LocationStore | null>(null)

/** A location store for the screens under it (a test's memory store). */
export function AppRouterProvider({ router, children }: { router: LocationStore; children: ReactNode }) {
  return <StoreContext.Provider value={router}>{children}</StoreContext.Provider>
}

const useStoreOf = (): LocationStore => useContext(StoreContext) ?? appStore

function useSnapshot(): LocationSnapshot {
  const store = useStoreOf()
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
}

export const useLocation = (): AppLocation => useSnapshot().location
export const useNavigationType = (): NavigationType => useSnapshot().navType
export const useNavigate = (): NavigateFn => useStoreOf().navigate

/** The page the shell is drawing, when it is not the address bar's (the edge swipe's preview). */
const PageContext = createContext<{ pathname: string; params: Record<string, string> } | null>(null)

export function PageProvider({
  pathname,
  params,
  children,
}: {
  pathname: string
  params: Record<string, string>
  children: ReactNode
}) {
  const value = useMemo(() => ({ pathname, params }), [pathname, JSON.stringify(params)])
  return <PageContext.Provider value={value}>{children}</PageContext.Provider>
}

export function useParams<T extends Record<string, string> = Record<string, string>>(): Partial<T> {
  const page = useContext(PageContext)
  const { pathname } = useLocation()
  if (page) return page.params as Partial<T>
  return (matchPath(pathname)?.params ?? {}) as Partial<T>
}

export function useSearchParams(): [
  URLSearchParams,
  (next: URLSearchParams | Record<string, string>, opts?: NavigateOptions) => void,
] {
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const params = useMemo(() => new URLSearchParams(search), [search])
  const set = (next: URLSearchParams | Record<string, string>, opts?: NavigateOptions) => {
    const q = new URLSearchParams(next).toString()
    navigate(pathname + (q ? '?' + q : ''), opts)
  }
  return [params, set]
}

/** Goes to `to` once rendered (after paint, as react-router's <Navigate> did). */
export function Navigate({ to, replace = false, state }: { to: string; replace?: boolean; state?: unknown }) {
  const navigate = useNavigate()
  const done = useRef(false)
  useEffect(() => {
    if (done.current) return
    done.current = true
    navigate(to, { replace, state })
  }, [])
  return null
}
