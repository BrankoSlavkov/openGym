// For the D5a tests that draw a chart in React and in Solid and compare (migration-plan.md, D5a):
// every element under `host`, in document order, as its tag and its attributes sorted by name.
// Text is compared per element too (an element's own text nodes), so labels count, and so is the
// namespace: a <line> made as an HTML element has the same attributes and draws nothing.
// An inline style is compared without its spacing: Solid writes a static one into its template as
// text ("gap:8px"), React through the CSSOM ("gap: 8px;").
const value = (a: Attr) => (a.name === 'style' ? a.value.replace(/\s*([:;])\s*/g, '$1').replace(/;$/, '') : a.value)

export function svgShape(host: Element): string[] {
  return [...host.querySelectorAll('*')].map((el) => {
    const attrs = [...el.attributes]
      .map((a) => `${a.name}=${value(a)}`)
      .sort()
      .join(' ')
    const text = [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent)
      .join('')
      .trim()
    const ns = el.namespaceURI === 'http://www.w3.org/2000/svg' ? 'svg:' : ''
    return `${ns}${el.tagName.toLowerCase()}[${attrs}]${text ? ' ' + text : ''}`
  })
}
