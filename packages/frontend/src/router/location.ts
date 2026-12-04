// Read the current location from the store published by RouterBridge. Use nav() from
// lib/nav.ts to navigate through that bridge so scroll restoration sees the navigation type.
import { createSignal, onCleanup, type Accessor } from 'solid-js'
import { appLocationStore, type AppLocation } from './location-store.ts'

/** Where the app is, as an accessor. Call it inside a component. */
export function useAppLocation(): Accessor<AppLocation> {
  const store = appLocationStore()
  const [loc, setLoc] = createSignal<AppLocation>(store.getSnapshot().location, { ownedWrite: true })
  onCleanup(store.subscribe(() => setLoc(store.getSnapshot().location)))
  return loc
}

/** One query parameter of the current address, as an accessor. */
export function useSearchParam(name: string): Accessor<string | null> {
  const loc = useAppLocation()
  return () => new URLSearchParams(loc().search).get(name)
}
