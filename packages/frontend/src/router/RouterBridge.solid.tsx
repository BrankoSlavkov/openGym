/** @jsxImportSource @solidjs/web */
// Connects the Solid router to the location store the React views read (router/hooks.tsx), both
// ways: each location the router settles on is published, and the store's navigate() goes through
// the router. Rendered once, under <Router>, by the shell (and by tests that need real history).
// Removed in F1 with the React views.
import { createEffect, createMemo, flush, untrack } from 'solid-js'
import { useLocation, useNavigate } from '@solidjs/router'
import type { createBridgeStore, NavigationType } from './location-store.ts'

type BridgeStore = ReturnType<typeof createBridgeStore>
type EntryState = { usr?: unknown; __TSR_key?: unknown; key?: unknown } | null | undefined

export function RouterBridge(props: { store: BridgeStore }) {
  const location = useLocation()
  const navigate = useNavigate()
  // The entry the store shows, as path + key: a publish only happens for a different one.
  let shown = ''
  // How the navigation in flight came about: navigate() sets it, and whichever publish runs first
  // (the effect inside navigate's flush, or navigate itself after it) uses it.
  let pending: NavigationType | null = null
  const publish = (fallback: NavigationType) => {
    const st = (typeof window !== 'undefined' ? window.history.state : null) as EntryState
    const key = typeof st?.__TSR_key === 'string' ? st.__TSR_key : typeof st?.key === 'string' ? st.key : 'default'
    const where = untrack(() => ({ pathname: location.pathname, search: location.search, hash: location.hash }))
    const sig = [where.pathname, where.search, where.hash, key].join('\n')
    if (sig === shown) return
    shown = sig
    const navType = pending ?? fallback
    pending = null
    props.store.publish({ location: { ...where, state: st?.usr ?? null, key }, navType })
  }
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
    // navigation (Modals.tsx: did the page move on under this sheet?). Then the store hears of it,
    // with how it came about.
    flush()
    publish(pending ?? 'PUSH')
    pending = null
  })
  // Everything else that moves the router (back, forward, a typed address, the first location) is
  // a POP. Effects re-run on every new compute value, so a memo gives them a string that only
  // changes when the place does; the router re-reading the same entry is not a navigation.
  const place = createMemo(() => location.pathname + location.search + location.hash)
  createEffect(
    () => place(),
    () => publish('POP'),
  )
  return null
}
