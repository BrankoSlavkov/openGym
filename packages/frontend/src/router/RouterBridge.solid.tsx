/** @jsxImportSource @solidjs/web */
// Connects the Solid router to the location store the React views read (router/hooks.tsx), both
// ways: each location the router settles on is published, and the store's navigate() goes through
// the router. Rendered once, under <Router>, by the shell (and by tests that need real history).
// Removed in F1 with the React views.
import { createEffect, flush } from 'solid-js'
import { useLocation, useNavigate } from '@solidjs/router'
import type { createBridgeStore, NavigationType } from './location-store.ts'

type BridgeStore = ReturnType<typeof createBridgeStore>
type EntryState = { usr?: unknown; __TSR_key?: unknown; key?: unknown } | null | undefined

export function RouterBridge(props: { store: BridgeStore }) {
  const location = useLocation()
  const navigate = useNavigate()
  // How the next location came about: set by navigate() below; anything else (back, forward, a
  // typed address) is a POP.
  let pending: NavigationType | null = null
  props.store.setNavigator((to, opts) => {
    if (typeof to === 'number') {
      window.history.go(to)
      return
    }
    pending = opts?.replace ? 'REPLACE' : 'PUSH'
    navigate(to, {
      replace: !!opts?.replace,
      scroll: false,
      ...(opts?.state === undefined ? {} : { state: { usr: opts.state } }),
    })
    // The entry is written now, not at the next flush: the app reads location.href right after a
    // navigation (Modals.tsx: did the page move on under this sheet?).
    flush()
  })
  createEffect(
    () => ({
      pathname: location.pathname,
      search: location.search,
      hash: location.hash,
      state: location.state as EntryState,
    }),
    (now) => {
      const key = now.state?.__TSR_key ?? now.state?.key
      props.store.publish({
        location: {
          pathname: now.pathname,
          search: now.search,
          hash: now.hash,
          state: now.state?.usr ?? null,
          key: typeof key === 'string' ? key : 'default',
        },
        navType: pending ?? 'POP',
      })
      pending = null
    },
  )
  return null
}
