// Opens a sheet whose content is Solid (migration-plan.md, S8, A2):
//
//   openSolidSheet((close) => <GlyphGrid onPick={(g) => { close(); onPick(g) }} />)
//
// Same handle and options as useUI's openSheet. The Solid sheet host (components/Modals.solid.tsx)
// draws `view` directly; `render` wraps it in a SolidIsland for whatever still draws a sheet entry
// as React (tests that draw the top sheet). F1 makes this openSheet.
import { createElement } from 'react'
import type { Element as SolidElement } from 'solid-js'
import { useUI } from '../store/useUI.ts'
import { SolidIsland } from './SolidIsland.tsx'

type SheetOptions = Parameters<ReturnType<typeof useUI.getState>['openSheet']>[1]

export function openSolidSheet(view: (close: () => void) => SolidElement, opts?: SheetOptions) {
  return useUI.getState().openSheet((close) => createElement(SolidIsland, { view: () => view(close) }), {
    ...opts,
    view,
  })
}
