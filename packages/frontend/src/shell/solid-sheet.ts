// Opens a sheet (migration-plan.md, S8, A2):
//
//   openSolidSheet((close) => <GlyphGrid onPick={(g) => { close(); onPick(g) }} />)
//
// The same as useUI's openSheet, under the name the sheets were converted with. The sheet host
// (components/Modals.solid.tsx) draws `view` directly.
import type { Element as SolidElement } from 'solid-js'
import { useUI } from '../store/useUI.ts'

type SheetOptions = Parameters<ReturnType<typeof useUI.getState>['openSheet']>[1]

export function openSolidSheet(view: (close: () => void) => SolidElement, opts?: SheetOptions) {
  return useUI.getState().openSheet(view, opts)
}
