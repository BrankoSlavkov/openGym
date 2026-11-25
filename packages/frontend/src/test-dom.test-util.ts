// Typed DOM lookups for component tests. A lookup that finds nothing throws
// with the selector in the message, where `host.querySelector(sel).click()` used to throw a bare
// TypeError, so a test fails the same way but says why.
//
//   $(host, '.card-head-title').textContent  // HTMLElement, or $<HTMLInputElement>(host, 'input')
//   $$(host, '.chip').map((e) => e.textContent)
//   must([...host.querySelectorAll('button')].find((b) => b.textContent === 'Save'), 'Save').click()
export function $<K extends keyof HTMLElementTagNameMap>(root: ParentNode, selector: K): HTMLElementTagNameMap[K]
export function $<E extends Element = HTMLElement>(root: ParentNode, selector: string): E
export function $<E extends Element = HTMLElement>(root: ParentNode, selector: string): E {
  const el = root.querySelector<E>(selector)
  if (!el) throw new Error(`no element matches ${selector}`)
  return el
}

export const $$ = <E extends Element = HTMLElement>(root: ParentNode, selector: string): E[] => [
  ...root.querySelectorAll<E>(selector),
]

export function must<T>(value: T | null | undefined, what = 'value'): T {
  if (value == null) throw new Error(`missing ${what}`)
  return value
}
