// The app's stores without zustand (migration-plan.md, S3).
//
// The same contract zustand gave the app, so the store modules, their ~2,000 getState/setState
// calls and the tests stay as they are: plain immutable state, `setState(partial | fn, replace?)`
// merging one level, `subscribe(listener)` with (state, previous), and a bound function that React
// components call as a hook. What is new is `select`, the Solid read:
//
//   const theme = useStore.select((s) => s.S.theme)   // in a Solid component: an accessor
//   <div data-theme={theme()} />
//
// Each `select` is one signal, updated when its slice changes (Object.is, or `equals`), so a Solid
// component re-runs only the bindings that read a changed slice. The state stays a plain object on
// purpose: sync-merge compares snapshots by reference and writes them to storage as they are.
// F1 removes the React hook; `select` stays.
import { useCallback, useSyncExternalStore } from 'react'
import { createSignal, onCleanup, type Accessor } from 'solid-js'

type SetStateInternal<T> = {
  _(partial: T | Partial<T> | ((state: T) => T | Partial<T>), replace?: false): void
  _(state: T | ((state: T) => T), replace: true): void
}['_']

export interface StoreApi<T> {
  setState: SetStateInternal<T>
  getState: () => T
  getInitialState: () => T
  subscribe: (listener: (state: T, previousState: T) => void) => () => void
}

export type StateCreator<T> = (set: StoreApi<T>['setState'], get: StoreApi<T>['getState'], api: StoreApi<T>) => T

/** A store with no framework attached: what zustand/vanilla's createStore made. */
export function createStore<T>(createState: StateCreator<T>): StoreApi<T> {
  let state: T
  const listeners = new Set<(state: T, previousState: T) => void>()
  const setState: StoreApi<T>['setState'] = (partial, replace) => {
    const next = typeof partial === 'function' ? (partial as (s: T) => T | Partial<T>)(state) : partial
    if (Object.is(next, state)) return
    const previous = state
    state =
      (replace ?? (typeof next !== 'object' || next === null)) ? (next as T) : Object.assign({}, state, next)
    listeners.forEach((listener) => listener(state, previous))
  }
  const api: StoreApi<T> = {
    setState,
    getState: () => state,
    getInitialState: () => initialState,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  const initialState = (state = createState(setState, api.getState, api))
  return api
}

const identity = <T,>(state: T) => state

/** A slice of the store as a Solid accessor. Call it inside a component or another owner. */
export function selectFrom<T, U>(
  api: StoreApi<T>,
  selector: (state: T) => U,
  equals: (a: U, b: U) => boolean = Object.is,
): Accessor<U> {
  // Boxed, because a slice may itself be a function (an action), which createSignal would take for
  // a derived signal. ownedWrite: the store writes this signal, also when an effect's apply or a
  // handler inside an owner changes the store; that is not the component writing its own state.
  const [box, setBox] = createSignal<{ v: U }>(
    { v: selector(api.getState()) },
    { equals: (a, b) => equals(a.v, b.v), ownedWrite: true },
  )
  const stop = api.subscribe((state) => setBox({ v: selector(state) }))
  onCleanup(stop)
  return () => box().v
}

/** The React hook a bound store is called as (zustand's `useStore(api, selector)`). */
function useBoundSlice<T, U>(api: StoreApi<T>, selector: (state: T) => U): U {
  return useSyncExternalStore(
    api.subscribe,
    useCallback(() => selector(api.getState()), [api, selector]),
    () => selector(api.getInitialState()),
  )
}

export type BoundStore<T> = {
  (): T
  <U>(selector: (state: T) => U): U
  /** The Solid read: a slice as an accessor (see selectFrom). */
  select<U>(selector: (state: T) => U, equals?: (a: U, b: U) => boolean): Accessor<U>
} & StoreApi<T>

function bind<T>(api: StoreApi<T>): BoundStore<T> {
  const useBound = (<U,>(selector?: (state: T) => U) =>
    useBoundSlice(api, (selector ?? identity) as (state: T) => U)) as BoundStore<T>
  Object.assign(useBound, api)
  useBound.select = (selector, equals) => selectFrom(api, selector, equals)
  return useBound
}

/** zustand's `create`, both forms: create(fn) and create<T>()(fn). */
export function create<T>(createState: StateCreator<T>): BoundStore<T>
export function create<T>(): (createState: StateCreator<T>) => BoundStore<T>
export function create<T>(createState?: StateCreator<T>) {
  return createState ? bind(createStore(createState)) : (fn: StateCreator<T>) => bind(createStore(fn))
}
