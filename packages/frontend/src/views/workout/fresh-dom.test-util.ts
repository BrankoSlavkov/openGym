// A clean page for the workout tests that used to install a linkedom window per test (migration-
// plan.md, E3b). Solid listens for clicks on the document it was loaded with, so those tests now
// run on happy-dom's one page: `freshDom()` empties it, puts back what the previous test changed on
// the window and the element prototypes, and, like linkedom, leaves out matchMedia.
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
export function restoreDom() {
  for (const { target, key, desc } of saved) {
    if (desc) Object.defineProperty(target, key, desc)
    else Reflect.deleteProperty(target, key)
  }
}

/** An empty page with a `#root` to draw into; returns the window. */
export function freshDom(): Window & typeof globalThis {
  restoreDom()
  Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: undefined })
  // A test may say where the page is scrolled to, as it could on linkedom's window.
  Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 0 })
  document.body.innerHTML = '<div id="root"></div>'
  return window as Window & typeof globalThis
}
