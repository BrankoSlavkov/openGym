// The location for Solid screens while React screens still share it (migration-plan.md, S8).
//
// Solid code reads where the app is from the same store the React hooks read (location-store.ts),
// and navigates through lib/nav.ts `nav()`, which goes through the shell's bridge. Navigating with
// @solidjs/router's own useNavigate() would skip the bridge, and the store would record the move
// as a POP (wrong scroll restoration). F1, when nothing is React, switches Solid screens to the
// router's hooks and removes this file.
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
