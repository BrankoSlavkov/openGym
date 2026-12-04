// Draws a Solid view or a React element into a fresh host, for the workout pieces' tests
// (migration-plan.md, E1). Pass a list that afterEach unmounts (unmountAll in top-sheet.test-util.ts).
import { interact, mountRoot, type Renderable, type TestRoot } from '../../test-mount.ts'

export function drawInto(mounted: TestRoot[], node: Renderable): HTMLDivElement {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(node))
  return host
}
