import { isValidElement } from 'react'
import type { SheetEntry } from '../store/useUI.ts'

// Typed DOM lookups for the view tests. A test that goes on to click or read an element needs it
// to be there: these fail with the selector named instead of "cannot read properties of null".

/** The first element under `root` matching `selector`; throws when there is none. */
export function $<K extends keyof HTMLElementTagNameMap>(root: ParentNode, selector: K): HTMLElementTagNameMap[K]
export function $<E extends Element = HTMLElement>(root: ParentNode, selector: string): E
export function $<E extends Element = HTMLElement>(root: ParentNode, selector: string): E {
  const found = root.querySelector<E>(selector)
  if (!found) throw new Error(`No element matches ${selector}`)
  return found
}

/** Every element under `root` matching `selector`, as an array. */
export function $$(root: ParentNode, selector: string): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(selector)]
}

/** Supply layout in environments that do not compute element geometry. */
export function rectFixture({ left = 0, top = 0, width = 0, height = 0 }: Partial<DOMRectInit> & { left?: number; top?: number } = {}): DOMRect {
  return { x: left, y: top, width, height, left, top, right: left + width, bottom: top + height, toJSON: () => ({ x: left, y: top, width, height }) }
}


/** The exercise picker and config sheets expose their callbacks as props. */
export function sheetProps<Props>(sheet: SheetEntry): Props {
  const node = sheet.render(() => {})
  if (!isValidElement<Props>(node)) throw new Error('Expected a sheet element')
  return node.props
}
