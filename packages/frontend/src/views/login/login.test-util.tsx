// Mounting for the sign-in screen's Solid tests (views/Login.*.solid.test.tsx, migration-plan.md, A5):
// pages and sheets into hosts of their own, unmounted together after each test, and the buttons by text.
import type { SheetEntry, SheetOptions } from '../../store/useUI.ts'
import { interact, mountRoot, type Renderable, type TestRoot } from '../../test-mount.ts'

/** A sheet as the mocked useUI caught it: React `render`, and `view` when its content is Solid. */
export interface CaughtSheet {
  render: SheetEntry['render']
  view?: SheetOptions['view']
}

const mounted: { root: TestRoot; host: HTMLDivElement }[] = []

export function mount(el: Renderable): HTMLDivElement {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push({ root, host })
  interact(() => root.render(el))
  return host
}

/** Draws a caught sheet: its Solid view where it has one, else the React render. */
export function mountSheet(sheet: CaughtSheet | undefined, close: () => void = () => {}): HTMLDivElement {
  if (!sheet) throw new Error('no sheet was opened')
  const view = sheet.view
  return mount(view ? () => view(close) : sheet.render(close))
}

export const unmountAll = () =>
  interact(() => {
    mounted.splice(0).forEach(({ root, host }) => {
      root.unmount()
      host.remove()
    })
  })

export const buttons = (host: HTMLElement) => [...host.querySelectorAll('button')].map((b) => b.textContent.trim())
export const button = (host: HTMLElement, text: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)
