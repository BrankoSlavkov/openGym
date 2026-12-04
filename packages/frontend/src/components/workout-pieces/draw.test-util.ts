// Mounts a workout piece in a fresh host. Pass a list that afterEach unmounts with unmountAll.
import { interact, mountRoot, type Renderable, type TestRoot } from '../../test-mount.ts'

export function drawInto(mounted: TestRoot[], node: Renderable): HTMLDivElement {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(node))
  return host
}
