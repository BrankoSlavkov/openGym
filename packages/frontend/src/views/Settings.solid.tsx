/** @jsxImportSource @solidjs/web */
// The Settings route, in Solid (migration-plan.md, D4; was SettingsRoute in views/Settings.tsx):
// /settings and /settings/<page>. An unknown page, or one this profile does not have (a page of a
// module that is off, lib/modules.ts), goes back to the root.
import { createMemo, onSettled, Show } from 'solid-js'
import { nav, keyBefore } from '../lib/nav.ts'
import { useStore } from '../store/useStore.ts'
import { locationStateString } from '../router/location-state.ts'
import { useAppLocation } from '../router/solid-location.solid.ts'
import type { ScreenProps } from '../shell/solid-views.ts'
import { isPageId, pageOf, pageVisible } from './settings-pages.ts'
import { routeCtx } from './settings/settings-ctx.ts'
import SettingsScreen from './settings/SettingsScreen.solid.tsx'

/** Back to the root once drawn (as react-router's <Navigate replace> did, after paint). */
function ToRoot() {
  onSettled(() => {
    let active = true
    // The router bridge flushes synchronously. Leave the current Solid flush first.
    queueMicrotask(() => {
      if (active) nav('/settings', { replace: true })
    })
    return () => {
      active = false
    }
  })
  return null
}

export default function Settings(props: ScreenProps) {
  const loc = useAppLocation()
  const modules = useStore.select((s) => s.S.modules)
  const user = useStore.select((s) => s.user)
  const config = useStore.select((s) => s.config)
  const page = () => props.params.page as string | undefined
  const pageId = () => {
    const p = page()
    return isPageId(p) ? p : null
  }
  const lost = createMemo(() => {
    const p = page()
    if (!p) return false
    const known = pageOf(p)
    const ctx = routeCtx(modules(), user(), config())
    return !known || !pageVisible(known.parent || p, ctx) || !pageVisible(p, ctx)
  })
  // This page's own location: the address bar's, or under an edge swipe back the entry before it.
  const here = () => loc().pathname === props.pathname
  return (
    <Show when={!lost()} fallback={<ToRoot />}>
      <SettingsScreen
        page={pageId()}
        find={here() ? locationStateString(loc(), 'find') || null : null}
        via={here() ? locationStateString(loc(), 'via') || null : null}
        entryKey={here() ? loc().key : keyBefore(props.pathname)}
      />
    </Show>
  )
}
