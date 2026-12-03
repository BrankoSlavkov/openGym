// A stand-in for a bound store (store/create-store.ts) over a test's own snapshot, for the workout
// tests that mock useStore and useUI with plain objects (migration-plan.md, E3b). Solid reads the
// store through `select`: `refreshMockStores()` makes every slice read the snapshot again, which is
// what the React tests' "render again" did. The tests change their snapshot in place too, so a
// refresh always counts as a change (a real store hands out a new state on every write). Every function the snapshot
// hands out (the store's update, the timers' start and stop) refreshes after it runs.
import { createSignal, onCleanup } from 'solid-js'
import type { StoreApi } from '../../store/create-store.ts'

const refreshers = new Set<() => void>()

/** Re-reads every mock store's snapshot into its slices. */
export const refreshMockStores = () => refreshers.forEach((refresh) => refresh())

export interface MockStore<T> {
  <U>(selector?: (state: T) => U): U
  getState: () => T
  subscribe: StoreApi<T>['subscribe']
  select: <U>(selector: (state: T) => U) => () => U
  setState: (patch: Partial<T> | ((state: T) => Partial<T>)) => void
}

/** A bound store over `snapshot`; `setState` hands a patch to `apply` (the test's own fields). */
export function mockStore<T>(snapshot: () => T, apply?: (patch: Partial<T>) => void): MockStore<T> {
  const listeners = new Set<(state: T, previous: T) => void>()
  const subscribe = (listener: (state: T, previous: T) => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
  refreshers.add(() => {
    const state = read()
    listeners.forEach((listener) => listener(state, state))
  })
  const wrapped = new WeakMap<object, unknown>()
  const read = (): T => {
    const state = snapshot()
    if (!state || typeof state !== 'object') return state
    const out: Record<string, unknown> = { ...(state as Record<string, unknown>) }
    for (const [key, value] of Object.entries(out)) {
      if (typeof value !== 'function') continue
      let fn = wrapped.get(value)
      if (!fn) {
        fn = (...args: unknown[]) => {
          const result: unknown = Reflect.apply(value, undefined, args)
          refreshMockStores()
          return result
        }
        wrapped.set(value, fn)
      }
      out[key] = fn
    }
    return out as T
  }
  const store = (<U,>(selector?: (state: T) => U) =>
    selector ? selector(read()) : (read() as unknown as U)) as MockStore<T>
  store.getState = read
  store.subscribe = subscribe
  store.select = (selector) => {
    const [version, setVersion] = createSignal(0, { ownedWrite: true })
    onCleanup(subscribe(() => setVersion((v) => v + 1)))
    return () => {
      version()
      return selector(read())
    }
  }
  store.setState = (patch) => {
    apply?.(typeof patch === 'function' ? patch(read()) : patch)
    refreshMockStores()
  }
  return store
}
