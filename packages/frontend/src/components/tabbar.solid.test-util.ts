// Drawing the Solid tab bar in tests: a memory location the bar reads and navigates through
// (router/location-store.ts), the way the shell's bridge does it.
import { setNav } from '../lib/nav.ts'
import { createMemoryLocationStore, setAppLocationStore } from '../router/location-store.ts'

export function memoryLocation(entries: string[], state?: unknown) {
  const loc = createMemoryLocationStore(entries)
  if (state !== undefined) loc.navigate(entries.at(-1) ?? '/', { replace: true, state })
  setAppLocationStore(loc)
  setNav(loc.navigate)
  return loc
}
