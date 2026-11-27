// The big number counting up to itself as its card comes in (migration-plan.md, A6; was useCountUp
// in Wrapped.tsx): whole numbers only, never with Reduce Motion, and the final text is always the
// card's own (formatted) one. null means "show the card's text".
import { createEffect, createMemo, createSignal, untrack, type Accessor } from 'solid-js'

export function createCountUp(target: () => number | undefined, still: boolean): Accessor<number | null> {
  const [v, setV] = createSignal<number | null>(
    untrack(() => (still || !Number.isInteger(target()) ? null : 0)),
    { ownedWrite: true },
  )
  // A memo: the count starts again only when the number changes, not when the card is redrawn.
  createEffect(createMemo(target), (t) => {
    if (still || t === undefined || !Number.isInteger(t) || t <= 1) {
      setV(null)
      return
    }
    let raf = 0
    const t0 = performance.now()
    const dur = Math.min(1400, 500 + t * 6)
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / dur)
      const eased = 1 - Math.pow(1 - p, 3)
      if (p >= 1) {
        setV(null)
        return
      }
      setV(Math.round(t * eased))
      raf = requestAnimationFrame(step)
    }
    setV(0)
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  })
  return v
}
