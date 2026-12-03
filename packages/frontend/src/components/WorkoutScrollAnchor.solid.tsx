/** @jsxImportSource @solidjs/web */
// Holds the workout list still while finished tiles fold (#642), in Solid (migration-plan.md, E1;
// the React anchor, WorkoutScrollAnchor.tsx, stays for the React workout until E3). The measuring is
// workout-pieces/scroll-anchor-core.ts.
//
// Solid applies render effects in the order they were made, and user effects after all of them. The
// render effect below is made before the children are, so it applies while the DOM still shows the
// old tiles (it measures them); the user effect applies once the children have folded (it restores).
import { createEffect, createRenderEffect, untrack, type Element as SolidElement } from 'solid-js'
import { restoreAnchor, takeAnchor, type AnchorSnapshot } from './workout-pieces/scroll-anchor-core.ts'

export default function WorkoutScrollAnchor(props: { collapsed: string; enabled?: boolean; children?: SolidElement }) {
  let root: HTMLDivElement | undefined
  let seen = untrack(() => props.collapsed)
  let snapshot: AnchorSnapshot = null
  createRenderEffect(
    () => props.collapsed,
    (next) => {
      snapshot = takeAnchor(root, seen, next)
      seen = next
    },
  )
  createEffect(
    () => props.collapsed,
    () => {
      const held = snapshot
      snapshot = null
      restoreAnchor(root, held)
    },
  )
  return (
    <div ref={(el) => (root = el)} class="narrow" style={{ 'overflow-anchor': props.enabled ? 'none' : undefined }}>
      {props.children}
    </div>
  )
}
