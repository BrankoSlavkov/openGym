/** @jsxImportSource @solidjs/web */
import { query, revalidate } from '@solidjs/router'
import { action, runWithOwner } from 'solid-js'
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

export function dataAction<Args extends unknown[], T>(request: (...args: Args) => Promise<T>, ...keys: string[]) {
  return action(async function* (...args: Args) {
    const signal = sessionSignal()
    const result = await request(...args)
    // Re-enter Solid's action transaction so revalidation participates in the update.
    yield
    if (signal.aborted) throw signal.reason
    if (keys.length) revalidate(keys)
    return result
  })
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
