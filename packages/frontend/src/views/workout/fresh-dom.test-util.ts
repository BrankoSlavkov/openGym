// Solid listens for clicks on the document it loaded with. Clear that document, restore the
// window and element properties changed by tests, and disable matchMedia for the next mount.
const KEYS: [object, PropertyKey][] = [
  [Element.prototype, 'scrollIntoView'],
  [Element.prototype, 'getBoundingClientRect'],
  [HTMLElement.prototype, 'offsetHeight'],
  [window, 'innerHeight'],
  [window, 'scrollY'],
  [window, 'scrollTo'],
  [window, 'requestAnimationFrame'],
  [window, 'cancelAnimationFrame'],
  [window, 'matchMedia'],
  [document, 'visibilityState'],
]

const saved = KEYS.map(([target, key]) => ({ target, key, desc: Object.getOwnPropertyDescriptor(target, key) }))

/** Puts back everything KEYS lists as it was when this module loaded. */
function restoreDom() {
  for (const { target, key, desc } of saved) {
    if (desc) Object.defineProperty(target, key, desc)
    else Reflect.deleteProperty(target, key)
  }
}

/** An empty page with a `#root` to draw into; returns the window. */
export function freshDom(): Window & typeof globalThis {
  restoreDom()
  Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: undefined })
  // A test can set the scroll position.
  Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 0 })
  document.body.innerHTML = '<div id="root"></div>'
  return window as Window & typeof globalThis
}
