// Opens a sheet whose content is Solid (migration-plan.md, S8). The sheet host is still React
// (components/Modals.tsx), so the content goes in through a SolidIsland:
//
//   openSolidSheet((close) => <GlyphGrid onPick={(g) => { close(); onPick(g) }} />)
//
// Same handle and options as useUI's openSheet. F1, when the host is Solid, makes this openSheet.
import { createElement } from 'react'
import type { Element as SolidElement } from 'solid-js'
import { useUI } from '../store/useUI.ts'
import { SolidIsland } from './SolidIsland.tsx'

type SheetOptions = Parameters<ReturnType<typeof useUI.getState>['openSheet']>[1]

export function openSolidSheet(view: (close: () => void) => SolidElement, opts?: SheetOptions) {
  return useUI.getState().openSheet((close) => createElement(SolidIsland, { view: () => view(close) }), opts)
}
