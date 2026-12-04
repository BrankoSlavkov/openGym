import { createEffect, createSignal } from 'solid-js'

/** Give exact results their own frame and skip suggestions for queries still being typed. */
export function createSimilarQuery(query: () => string) {
  const [settled, setSettled] = createSignal('')
  createEffect(query, (value) => {
    const timer = setTimeout(() => setSettled(value), 120)
    return () => clearTimeout(timer)
  })
  return settled
}
