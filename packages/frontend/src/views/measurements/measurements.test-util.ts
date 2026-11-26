import type { Element as SolidElement } from 'solid-js'
import { mountTopSheet, unmountAll } from '../../components/sheets/top-sheet.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'

const mounted: TestRoot[] = []
const hosts: HTMLDivElement[] = []

export function renderMeasurements(view: () => SolidElement) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  hosts.push(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(view))
  return host
}

export function topSheet() {
  const host = mountTopSheet(mounted)
  hosts.push(host)
  return host
}

export function unmountMeasurements() {
  unmountAll(mounted)
  for (const host of hosts.splice(0)) host.remove()
}
