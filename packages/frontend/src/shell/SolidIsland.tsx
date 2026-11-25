// Solid content drawn inside a React tree (migration-plan.md, S8): the other direction of
// solid/ReactIsland.solid.tsx, for the places a React host still owns the layout, the sheet host
// (components/Modals.tsx) above all. A Solid sheet goes through solidSheet() (solid-sheet.ts).
// Removed in F1, when the hosts are Solid.
import { useLayoutEffect, useRef } from 'react'
import { render } from '@solidjs/web'
import type { Element as SolidElement } from 'solid-js'

export function SolidIsland(props: { view: () => SolidElement }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!ref.current) return
    return render(props.view, ref.current)
  }, [props.view])
  return <div ref={ref} style={{ display: 'contents' }} />
}
