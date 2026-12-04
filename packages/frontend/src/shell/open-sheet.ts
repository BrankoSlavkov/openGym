// Open a sheet whose content is drawn by components/Modals.tsx.
import type { Element as JSXElement } from 'solid-js'
import { useUI } from '../store/useUI.ts'

type SheetOptions = Parameters<ReturnType<typeof useUI.getState>['openSheet']>[1]

export function openSheet(view: (close: () => void) => JSXElement, opts?: SheetOptions) {
  return useUI.getState().openSheet(view, opts)
}
