/** @jsxImportSource @solidjs/web */
/* The connection, always in view while the app is not connected to a server (migration-plan.md,
   A3): offline, the server unreachable or answering with an error (its HTTP code, for whoever runs
   it), a server that no longer accepts this device, an answer that is not openGym's, and a guest in
   a browser. A problem cannot be dismissed; it goes when the condition does, or when Settings →
   "Show connection status" is off, and then a dot on Home says a problem is there. The guest line
   alone has an ×, which hides it for good (#454). Other lines describe the sync status and offer a
   retry or sign-in.

   Pinned under the status bar, above the page and the pinned workout and chat headers, below the
   tab bar, the timer and every sheet. Its height goes into --conn on the root, which the page's
   top padding and those headers add in, so it takes its own room instead of covering a control.
   The public demo has no server by design and says so itself; it never shows there. */
import { createEffect, createMemo, Show } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { nav } from '../lib/nav.ts'
import { sx } from '../solid/sx.ts'
import Icon from './shell-icon.solid.tsx'
import { bannerStyles } from './SyncBanner.styles.ts'
import { actionLabel, showsConnection, showsLocalLine, syncNowWithToast } from './connection-core.ts'
import { createConnection } from './create-connection.solid.ts'

export default function SyncBanner(props: {
  /** Signing in again (account/server-leave.ts signInAgain), for a refused browser or a guest's session. */
  signIn: () => unknown
}) {
  const on = useStore.select((s) => showsConnection(s.S))
  const local = useStore.select((s) => showsLocalLine(s.S))
  const conn = createConnection()
  const quiet = () => conn.view()?.tone === 'quiet'
  const show = createMemo(() => conn.show() && on() && (!quiet() || local()))
  let row: HTMLDivElement | undefined

  createEffect(show, (shown) => {
    const root = document.documentElement
    const el = row
    if (!shown || !el) {
      root.style.removeProperty('--conn')
      return
    }
    const fit = () => root.style.setProperty('--conn', el.offsetHeight + 'px')
    fit()
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null
    ro?.observe(el)
    return () => {
      ro?.disconnect()
      root.style.removeProperty('--conn')
    }
  })

  // Signed in, or with a session the server ended: the passkey right here. A guest goes to
  // Settings, where signing in sits next to creating a profile.
  const act = () => {
    const action = conn.view()?.action
    if (action === 'retry') void syncNowWithToast()
    else if (action === 'signin') {
      if (conn.user() || conn.status() === 'auth') void props.signIn()
      else nav('/settings/account')
    }
  }
  const tone = () => conn.view()?.tone
  const hasAct = () => !!conn.view()?.action
  const label = () => {
    const v = conn.view()
    return v && hasAct() ? actionLabel(v) : null
  }
  const line = () =>
    sx(
      'conn',
      bannerStyles.line,
      tone() === 'off' && bannerStyles.offlineLine,
      tone() === 'bad' && bannerStyles.errorLine,
      quiet() && bannerStyles.quietLine,
      hasAct() && bannerStyles.actionLine,
    )
  const inner = () => (
    <>
      <Icon
        name={conn.view()?.icon ?? ''}
        class={
          sx(null, bannerStyles.icon, tone() === 'bad' && bannerStyles.errorIcon, quiet() && bannerStyles.quietIcon)
            .class
        }
      />
      <span {...sx('conn-t', bannerStyles.message)}>{conn.view()?.banner}</span>
      <Show when={label()}>
        {(l) => <span {...sx('conn-a', bannerStyles.label, quiet() && bannerStyles.quietLabel)}>{l()}</span>}
      </Show>
    </>
  )
  return (
    <Show when={show() && conn.view()}>
      <div {...sx(['conn-bar', tone()], bannerStyles.bar)}>
        <div
          {...sx('conn-row', bannerStyles.row, quiet() && bannerStyles.quietRow)}
          ref={(n) => (row = n)}
          role="status"
          aria-live="polite"
        >
          <Show when={hasAct()} fallback={<div {...line()}>{inner()}</div>}>
            <button {...line()} onClick={act}>
              {inner()}
            </button>
          </Show>
          {/* Connecting or signing in is still in Settings, so hiding the line takes nothing away. */}
          <Show when={quiet()}>
            <button
              type="button"
              {...sx('conn-x', bannerStyles.close)}
              aria-label="Close"
              onClick={() =>
                useStore.getState().update((s) => {
                  s.connLocal = false
                })
              }
            >
              <Icon name="xmark" />
            </button>
          </Show>
        </div>
      </div>
    </Show>
  )
}
