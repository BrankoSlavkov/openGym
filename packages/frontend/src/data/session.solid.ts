/** @jsxImportSource @solidjs/web */
import { query, revalidate } from '@solidjs/router'
import { runWithOwner } from 'solid-js'
import { useStore } from '../store/useStore.ts'

const prefix = 'openGym:'
let account = new AbortController()

useStore.subscribe((state, previous) => {
  if (state.user?.id === previous.user?.id) return

  const oldAccount = account
  account = new AbortController()
  // Notify mounted readers before dropping their cache entries. Their next read starts fresh.
  revalidate(prefix)
  query.clear()
  oldAccount.abort()
})

export function sessionSignal() {
  return account.signal
}

/**
 * Whether the account signed in now is still the one it was when this was called, without a change in
 * between. Compare accounts with this, not by id: after a sign-out and back in the id is the same
 * again, and what was asked before it must still not land.
 */
export function sameSession(): () => boolean {
  const { signal } = account
  return () => !signal.aborted
}

export const dataKey = (path: string) => prefix + path

/** Account changes abort the fetch and discard any answer that still arrives afterward. */
export function dataQuery<Args extends unknown[], T>(
  name: string,
  read: (signal: AbortSignal, ...args: Args) => Promise<T>,
) {
  return query(async (...args: Args) => {
    const signal = sessionSignal()
    let cancel!: () => void
    const cancelled = new Promise<never>((_, reject) => {
      cancel = () => reject(signal.reason)
      signal.addEventListener('abort', cancel, { once: true })
    })
    // The transport also receives the signal. Racing it prevents even a late transport
    // response from reaching the caller after the account changes.
    try {
      return await Promise.race([cancelled, (async () => read(signal, ...args))()])
    } finally {
      signal.removeEventListener('abort', cancel)
    }
  }, dataKey(name))
}

/**
 * A write, then the reads it changed. The request is sent outside Solid's `action()`: an action holds
 * back every write made in the tick that starts it until its request has been answered, so a screen
 * that set "busy" (or wrote to the store) and called one showed neither until the server replied,
 * and its button could be pressed twice. For an optimistic value, use `action()` itself around the
 * request (createCalendarCompletionPreference).
 */
export function dataAction<Args extends unknown[], T>(request: (...args: Args) => Promise<T>, ...keys: string[]) {
  return async (...args: Args): Promise<T> => {
    const signal = sessionSignal()
    const result = await request(...args)
    if (signal.aborted) throw signal.reason
    if (keys.length) revalidate(keys)
    return result
  }
}

/** Explicit reads fetch again, without making the calling owner subscribe to the router cache. */
export function readFresh<Args extends unknown[], T>(
  read: ((...args: Args) => T) & { keyFor: (...args: Args) => string },
  ...args: Args
): T {
  return runWithOwner(null, () => {
    revalidate(read.keyFor(...args))
    return read(...args)
  })
}
