// Mounts sheet views in a test-owned host. Pass a list that afterEach unmounts.
import { useUI, type SheetEntry } from '../../store/useUI.ts'
import { interact, mountRoot, type Renderable, type TestRoot } from '../../test-mount.ts'

export function mountTopSheet(mounted: TestRoot[]): HTMLDivElement {
  const sheet = useUI.getState().sheets.at(-1)
  if (!sheet) throw new Error('no sheet on top')
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(sheetNode(sheet)))
  return host
}

/** What draws a sheet entry: its `view`, closing it on close. */
export function sheetNode(sheet: SheetEntry): Renderable {
  const close = () => useUI.getState().closeSheet(sheet.id)
  return () => sheet.view(close)
}

/** Unmounts every root mountTopSheet made. */
export const unmountAll = (mounted: TestRoot[]) =>
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })

/** Types into a text field the way a person does: the native setter, then an input event. */
export function typeInto(el: Element | null | undefined, value: string) {
  if (!el) throw new Error('no field')
  // oxlint-disable-next-line typescript/unbound-method -- called with its receiver just below.
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set
  setter?.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

/** The button whose text (trimmed) is `text`. */
export const buttonIn = (host: ParentNode, text: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
