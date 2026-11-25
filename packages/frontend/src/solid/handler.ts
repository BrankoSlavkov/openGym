// Calling an event handler a Solid component got as a prop, alongside its own: Solid's handler
// props may be a function or a bound pair [handler, data] (JSX.EventHandlerUnion).
type Bound<E> = { 0: (data: unknown, e: E) => void; 1: unknown }

export function callHandler<E>(h: ((e: E) => void) | Bound<E> | undefined | null | false, e: E) {
  if (typeof h === 'function') h(e)
  else if (h) h[0](h[1], e)
}
