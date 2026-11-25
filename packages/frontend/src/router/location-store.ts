// Where the app is, for code on either side of the migration (migration-plan.md, S4).
//
// The Solid shell owns the router (@solidjs/router). React views still read the location and
// navigate through router/hooks.tsx, with react-router's call shapes. Between them sits this
// store: the shell publishes each location into it, and navigate() goes back through the shell's
// router. Tests use a memory store instead, with no router at all.
//
// Only navigations made through navigate(), and the browser's back and forward, move the app. A
// raw history.pushState / replaceState (a sheet's own entry in Modals.tsx, Stats writing
// ?section=) does not: the router only follows hashchange.

export type NavigationType = 'POP' | 'PUSH' | 'REPLACE'

/** A location in react-router's shape. `state` is what navigate(to, { state }) passed. */
export interface AppLocation {
  pathname: string
  search: string
  hash: string
  state: unknown
  key: string
}

export interface NavigateOptions {
  replace?: boolean
  state?: unknown
}

export type NavigateFn = (to: string | number, opts?: NavigateOptions) => void

export interface LocationSnapshot {
  location: AppLocation
  navType: NavigationType
}

export interface LocationStore {
  getSnapshot: () => LocationSnapshot
  subscribe: (listener: () => void) => () => void
  navigate: NavigateFn
}

/** Splits '/a/b?x=1#h' into its parts. */
export function parseTo(to: string): Pick<AppLocation, 'pathname' | 'search' | 'hash'> {
  const hashAt = to.indexOf('#')
  const hash = hashAt >= 0 ? to.slice(hashAt) : ''
  const rest = hashAt >= 0 ? to.slice(0, hashAt) : to
  const qAt = rest.indexOf('?')
  return {
    pathname: (qAt >= 0 ? rest.slice(0, qAt) : rest) || '/',
    search: qAt >= 0 ? rest.slice(qAt) : '',
    hash,
  }
}

const newKey = () => Math.random().toString(36).slice(2, 10)

/** A store fed from outside (the Solid shell): publish() sets the location, setNavigator() the way to move. */
export function createBridgeStore(initial: AppLocation) {
  let snap: LocationSnapshot = { location: initial, navType: 'POP' }
  let go: NavigateFn = () => {}
  const listeners = new Set<() => void>()
  const store: LocationStore & {
    publish: (next: LocationSnapshot) => void
    setNavigator: (fn: NavigateFn) => void
  } = {
    getSnapshot: () => snap,
    subscribe: (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    navigate: (to, opts) => go(to, opts),
    publish: (next) => {
      snap = next
      listeners.forEach((l) => l())
    },
    setNavigator: (fn) => {
      go = fn
    },
  }
  return store
}

/** An in-memory history for tests: the last of `entries` is current. Replaces TanStack's memory history. */
export function createMemoryLocationStore(entries: string[] = ['/']) {
  const stack: AppLocation[] = (entries.length ? entries : ['/']).map((to) => ({
    ...parseTo(to),
    state: null,
    key: newKey(),
  }))
  let index = stack.length - 1
  let snap: LocationSnapshot = { location: stack[index]!, navType: 'POP' }
  const listeners = new Set<() => void>()
  const emit = (navType: NavigationType) => {
    snap = { location: stack[index]!, navType }
    listeners.forEach((l) => l())
  }
  const store: LocationStore & { entries: () => AppLocation[]; index: () => number } = {
    getSnapshot: () => snap,
    subscribe: (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    navigate: (to, opts) => {
      if (typeof to === 'number') {
        const next = Math.max(0, Math.min(stack.length - 1, index + to))
        if (next === index) return
        index = next
        emit('POP')
        return
      }
      const loc: AppLocation = { ...parseTo(to), state: opts?.state ?? null, key: newKey() }
      if (opts?.replace) stack[index] = loc
      else {
        stack.splice(index + 1)
        stack.push(loc)
        index = stack.length - 1
      }
      emit(opts?.replace ? 'REPLACE' : 'PUSH')
    },
    entries: () => stack.slice(),
    index: () => index,
  }
  return store
}

/** The app's store until the shell sets its own (a React tree drawn before the shell: a test). */
let appStore: LocationStore = createBridgeStore({ pathname: '/', search: '', hash: '', state: null, key: 'default' })

/** The shell's store: what every React island reads when no provider is above it. */
export function setAppLocationStore(store: LocationStore) {
  appStore = store
}

export const appLocationStore = (): LocationStore => appStore
