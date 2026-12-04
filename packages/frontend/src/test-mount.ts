// Mounting components in tests (migration-plan.md, S2, F1).
//
//   const root = mountRoot(host)
//   interact(() => root.render(() => <Home />))  // a function returning JSX
//   interact(() => button.click())               // the action, then Solid's queued updates flushed
//   await interactAsync(async () => { ... })     // the same for async work
import { flush } from 'solid-js'
import { render as renderSolid } from '@solidjs/web'
import type { JSX } from '@solidjs/web'

/** What a test root draws into. */
export type Container = Element | DocumentFragment

/** A Solid view: called inside Solid's render, so its JSX is created under the root's owner. */
export type SolidView = () => JSX.Element

/** What `mountRoot(host).render` takes: a Solid view, or null to draw nothing. */
export type Renderable = SolidView | null

export interface TestRoot {
  /** Draws `node` into the host, replacing what was drawn before. */
  render(node: Renderable): void
  /** Takes everything drawn down again. */
  unmount(): void
}

/** A root on `host` that draws Solid views. */
export function mountRoot(host: Container): TestRoot {
  let dispose: (() => void) | null = null
  const clear = () => {
    dispose?.()
    dispose = null
  }
  return {
    render(node) {
      clear()
      if (node) dispose = renderSolid(node, host as HTMLElement)
      flush()
    },
    unmount: clear,
  }
}

const isThenable = (r: unknown): r is PromiseLike<unknown> =>
  r !== null && typeof r === 'object' && typeof (r as { then?: unknown }).then === 'function'

/** A few microtask turns with Solid's queue flushed after each: what React's async act waited. */
async function settle() {
  for (let i = 0; i < 3; i++) {
    await Promise.resolve()
    flush()
  }
}

/**
 * Runs `fn` the way a user's action runs: Solid's queued updates flushed, so the DOM can be read
 * right after. When `fn` returns a promise, so does this, settled the same way; for async work,
 * `interactAsync`.
 */
export function interact<T>(fn: () => Promise<T>): Promise<T>
export function interact<T>(fn: () => T): T
export function interact<T>(fn: () => T | Promise<T>): T | Promise<T> {
  const r = fn()
  flush()
  if (isThenable(r))
    return Promise.resolve(r).then(async (v) => {
      flush()
      await settle()
      return v as T
    })
  return r
}

/** `interact` for async work, and for a sync `fn` whose effects need a turn to land. */
export async function interactAsync<T>(fn: () => T | Promise<T>): Promise<T> {
  const result = await fn()
  flush()
  await settle()
  return result
}
