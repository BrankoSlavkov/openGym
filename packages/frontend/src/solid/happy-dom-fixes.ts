// oxlint-disable typescript/unbound-method -- the accessors are re-bound with Reflect.apply
// Vitest setup (vite.config.ts test.setupFiles), for the Solid migration (migration-plan.md).
//
// happy-dom 21 treats `el.textContent = 0` as empty: no text node is made. Browsers write "0".
// Solid writes a number child that way (`<span>{count()}</span>` starting at 0), and its next update
// then finds no text node to change. Here the setter gets the string a browser would make of it.
// happy-dom defines the accessor on Node and again on Element (and others), so each one is wrapped.
type Ctor = { prototype: object }

const OWNERS = ['Node', 'Element', 'DocumentFragment', 'CharacterData', 'Attr'] as const

export function fixTextContent(g: Record<string, unknown> & { document?: unknown } = globalThis as never) {
  if (typeof g.document === 'undefined') return
  for (const name of OWNERS) {
    const proto = (g[name] as Ctor | undefined)?.prototype
    const desc = proto && Object.getOwnPropertyDescriptor(proto, 'textContent')
    if (!proto || !desc?.set || !desc.get) continue
    const own = desc
    Object.defineProperty(proto, 'textContent', {
      configurable: true,
      enumerable: own.enumerable ?? false,
      get(this: unknown) {
        return Reflect.apply(own.get!, this, [])
      },
      set(this: unknown, value: unknown) {
        Reflect.apply(own.set!, this, [typeof value === 'number' ? String(value) : value])
      },
    })
  }
}

fixTextContent()
