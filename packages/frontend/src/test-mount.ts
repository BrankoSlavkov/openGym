// Mounting components in tests, for React and Solid alike (migration-plan.md, S2).
//
// The view tests were written against React's own test calls: `createRoot(host).render(<X />)`
// and `act(() => ...)`. They now go through these two, so a component can move to Solid without
// its test changing shape:
//
//   const root = mountRoot(host)
//   interact(() => root.render(<Home />))        // React: an element
//   interact(() => root.render(() => <Home />))  // Solid: a function returning JSX (*.solid.test.tsx)
//   interact(() => button.click())               // React's act, then Solid's flush
//   await interactAsync(async () => { ... })     // the same for async work
//
// F1 drops the React half: `interact` becomes flush() and `render` takes only functions.
import { act, isValidElement, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { flush } from 'solid-js'
import { render as renderSolid } from '@solidjs/web'
import type { JSX } from '@solidjs/web'

// React's act() warns unless the environment says it is a test: set once for every test file.
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

/** What a test root draws into. */
export type Container = Element | DocumentFragment

/** A Solid view: called inside Solid's render, so its JSX is created under the root's owner. */
export type SolidView = () => JSX.Element

/** What `mountRoot(host).render` takes: a React node, or a Solid view. */
export type Renderable = ReactNode | SolidView

export interface TestRoot {
  /** Draws `node` into the host, replacing what was drawn before (of either kind). */
  render(node: Renderable): void
  /** Takes everything drawn down again. */
  unmount(): void
}

const isSolidView = (node: Renderable): node is SolidView => typeof node === 'function' && !isValidElement(node)

/** A root on `host` that draws React elements or Solid views; the drop-in for react-dom's createRoot. */
export function mountRoot(host: Container): TestRoot {
  let react: ReturnType<typeof createRoot> | null = null
  let disposeSolid: (() => void) | null = null
  const clear = () => {
    disposeSolid?.()
    disposeSolid = null
  }
  return {
    render(node) {
      if (isSolidView(node)) {
        react?.unmount()
        react = null
        clear()
        disposeSolid = renderSolid(node, host as HTMLElement)
        flush()
        return
      }
      clear()
      react ??= createRoot(host)
      react.render(node)
    },
    unmount() {
      clear()
      react?.unmount()
      react = null
    },
  }
}

/**
 * Runs `fn` the way a user's action runs: React's updates applied (act) and Solid's queued updates
 * flushed, so the DOM can be read right after. When `fn` returns a promise (React's
 * `act(() => promise)`), so does this, settled the same way; for async work, `interactAsync`.
 */
export function interact<T>(fn: () => Promise<T>): Promise<T>
export function interact<T>(fn: () => T): T
export function interact<T>(fn: () => T | Promise<T>): T | Promise<T> {
  let result: T | undefined
  let pending = false
  const done = act(() => {
    const r = fn()
    // Solid's queued updates run inside act: an island's effect renders React, which act applies.
    flush()
    if (
      r instanceof Promise ||
      (r !== null && typeof r === 'object' && typeof (r as { then?: unknown }).then === 'function')
    ) {
      pending = true
      return Promise.resolve(r).then((v) => {
        flush()
        result = v
      })
    }
    result = r
    return undefined
  })
  if (pending)
    return Promise.resolve(done).then(() => {
      flush()
      return result as T
    })
  flush()
  return result as T
}

/**
 * `interact` for async work, and for a sync `fn` whose effects need a turn to land (React's
 * `await act(...)`): resolves once React and Solid have both settled.
 */
export async function interactAsync<T>(fn: () => T | Promise<T>): Promise<T> {
  let result: T | undefined
  await act(async () => {
    result = await fn()
    flush()
  })
  flush()
  return result as T
}
