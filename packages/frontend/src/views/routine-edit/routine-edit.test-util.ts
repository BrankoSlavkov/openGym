// Drawing the Solid routine editor for its tests (migration-plan.md, D8): the routine `r1` from the
// store, at /plan/r/r1, with nav() on a memory location so "back to Plan" can be read.
import { createComponent } from 'solid-js'
import RoutineEdit from '../RoutineEdit.solid.tsx'
import { setNav } from '../../lib/nav.ts'
import { createMemoryLocationStore, setAppLocationStore } from '../../router/location-store.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'

export interface DrawnEditor {
  host: HTMLDivElement
  root: TestRoot
  loc: ReturnType<typeof createMemoryLocationStore>
}

/** Draws the editor for routine `id` into a fresh host on the page. */
export function drawRoutineEdit(id = 'r1'): DrawnEditor {
  const loc = createMemoryLocationStore(['/plan', `/plan/r/${id}`])
  setAppLocationStore(loc)
  setNav(loc.navigate)
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  interact(() => root.render(() => createComponent(RoutineEdit, { pathname: `/plan/r/${id}`, params: { id } })))
  return { host, root, loc }
}

/** Takes the editor down and its host off the page. */
export function removeRoutineEdit(drawn: DrawnEditor | null | undefined) {
  if (!drawn) return
  interact(() => drawn.root.unmount())
  drawn.host.remove()
}
