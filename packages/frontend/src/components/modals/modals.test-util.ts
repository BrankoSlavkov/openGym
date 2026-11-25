// Shared set-up for the sheet host's tests (components/Modals.*.solid.test.tsx): the real useUI
// store, history spied on, a window with no keyboard up, and the host drawn into the page.
import { createElement, type ReactNode } from 'react'
import type { Element as SolidElement } from 'solid-js'
import { vi } from 'vite-plus/test'
import { useUI, type SheetEntry } from '../../store/useUI.ts'
import { interactAsync, mountRoot, type TestRoot } from '../../test-mount.ts'
import { requiredTestValue } from '../../test-required.ts'

interface SheetOpts {
  locked?: boolean
  kind?: SheetEntry['kind']
  /** Solid content; the default is an empty div. */
  view?: (close: () => void) => SolidElement
  /** React content instead of `view`, drawn in an island. */
  render?: (close: () => void) => ReactNode
}

/** A sheet entry as useUI.openSheet makes it, with Solid content unless `render` is given. */
export function sheet(id: string, { locked = false, kind = 'sheet', view, render }: SheetOpts = {}): SheetEntry {
  if (render) return { id, kind, locked, wide: false, render }
  return {
    id,
    kind,
    locked,
    wide: false,
    render: () => createElement('div'),
    view: view ?? (() => document.createElement('div')),
  }
}

export const sheets = () => useUI.getState().sheets
export const sheetIds = () => sheets().map((s) => s.id)

export const setSheets = (list: SheetEntry[]) =>
  interactAsync(async () => {
    useUI.setState({ sheets: list })
  })

export const closeSheet = (id: string) =>
  interactAsync(async () => {
    useUI.getState().closeSheet(id)
  })

export const popstate = () =>
  interactAsync(async () => {
    window.dispatchEvent(new PopStateEvent('popstate'))
  })

export const mouseupOutside = () => window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))

export function mouse(target: Element | null, type: string, clientY: number, clientX = 0) {
  requiredTestValue(target).dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0, clientX, clientY }))
}

/** The window's height and the visual viewport's: below 800 the keyboard is up (viewport-guard.ts). */
export function viewport(height: number) {
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 })
  const vv = Object.assign(new EventTarget(), { height, width: 0, offsetLeft: 0, offsetTop: 0, scale: 1 })
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: vv })
}

export function scrollY(y: number) {
  Object.defineProperty(window, 'scrollY', { configurable: true, value: y })
}

/** requestAnimationFrame held back: the callbacks are returned, to run when the test says. */
export function holdFrames(): FrameRequestCallback[] {
  const rafs: FrameRequestCallback[] = []
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((fn) => rafs.push(fn))
  return rafs
}

export interface Mounted {
  host: HTMLElement
  root: TestRoot
  pushState: ReturnType<typeof vi.fn>
  go: ReturnType<typeof vi.fn>
  scrollTo: ReturnType<typeof vi.fn>
}

/** Resets the page and the store, spies on history and scrollTo, and draws the host with `draw`. */
export async function mountHost(draw: (root: TestRoot) => void): Promise<Mounted> {
  useUI.setState({ sheets: [] })
  document.body.removeAttribute('style')
  document.body.innerHTML = '<button id="opener">Log</button><input id="field"><div id="host"></div>'
  history.replaceState(null, '', '#/workout')
  viewport(800)
  scrollY(0)
  const scrollTo = vi.fn()
  window.scrollTo = scrollTo
  const pushState = vi.fn()
  const go = vi.fn()
  vi.spyOn(history, 'pushState').mockImplementation(pushState)
  vi.spyOn(history, 'go').mockImplementation(go)
  const host = requiredTestValue(document.getElementById('host'))
  const root = mountRoot(host)
  await interactAsync(async () => {
    draw(root)
  })
  return { host, root, pushState, go, scrollTo }
}

export async function unmountHost(m: Mounted | null) {
  if (m)
    await interactAsync(async () => {
      m.root.unmount()
    })
  useUI.setState({ sheets: [] })
  vi.useRealTimers()
  vi.restoreAllMocks()
}
