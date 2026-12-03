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

/**
 * A host's markup as a comparable string: icons left out (React and Solid draw them differently,
 * Lucide in Solid), Solid's placeholder comments dropped and attributes in name order.
 */
export function withoutIcons(host: HTMLElement): string {
  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? ''
    if (!(node instanceof Element) || node.tagName.toLowerCase() === 'svg') return ''
    const attrs = [...node.attributes]
      .filter((a) => !(a.name === 'class' && a.value === ''))
      .map((a) => `${a.name}="${a.value}"`)
      .sort()
    const tag = node.tagName.toLowerCase()
    return `<${[tag, ...attrs].join(' ')}>${[...node.childNodes].map(walk).join('')}</${tag}>`
  }
  return [...host.childNodes].map(walk).join('')
}
