// The shell's one-off and session work (migration-plan.md, S4; App.tsx's effects before it):
// the circuit clock after a reload, the OpenRouter sign-in return, the push subscription, the
// device-link sheet, the workout-edit exit guard, the page-level guards, the tab-bar-less workout
// and the boot logo. Called once, by the shell.
import { createEffect, createMemo, onSettled, untrack, type Accessor } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { hideBoot } from '../lib/boot.ts'
import { wireCircuit, restoreCircuit } from '../store/useCircuit.ts'
import { installViewportGuard } from '../lib/viewport-guard.ts'
import { installChipDrag } from '../lib/hchips.ts'
import { syncPushSubscription } from '../lib/push.ts'
import { openDeviceLinkRedeem } from '../components/passkeys/device-link-redeem.ts'
import { exitWorkoutEdit } from '../components/sheets/edit-exit/workout-edit-exit.ts'
import type { LocationSnapshot, NavigateFn } from '../router/location-store.ts'

export function createShellEffects(opts: {
  snap: Accessor<LocationSnapshot>
  navigate: NavigateFn
  authed: Accessor<boolean>
  inWorkout: Accessor<boolean>
}) {
  const ready = useStore.select((s) => s.ready)
  const userId = useStore.select((s) => s.user?.id ?? null)
  const isAdmin = useStore.select((s) => !!s.user?.admin)
  const linkCode = useStore.select((s) => s.linkCode)
  const editing = useStore.select((s) => s.S.active?.editingWorkoutId ?? null)

  // A circuit's clock that was running before a reload carries on from where it is now.
  createEffect(
    () => ready(),
    (r) => {
      if (!r) return
      wireCircuit()
      restoreCircuit()
    },
  )

  // Back from "Sign in with OpenRouter" on the admin card (lib/openrouter-signin.ts): the code in
  // the address is traded for the key, which becomes the instance's OpenRouter key. Admin only.
  createEffect(
    () => isAdmin(),
    (admin) => {
      if (!admin) return
      import('../lib/openrouter-signin.ts')
        .then(async (m) => {
          if (!m.isWebReturn()) return
          const { api } = await import('../lib/api.ts')
          const r = await m
            .finishWebSignIn({
              save: async (key) => {
                await api('/api/admin/coach/connect', {
                  method: 'POST',
                  body: JSON.stringify({
                    provider: 'openrouter',
                    type: 'apikey',
                    token: key,
                    account: 'OpenRouter sign-in',
                  }),
                })
                await api('/api/admin/coach/config', {
                  method: 'POST',
                  body: JSON.stringify({ provider: 'openrouter' }),
                })
              },
            })
            .catch((e: Error) => ({ ok: false, error: e.message }))
          useUI
            .getState()
            .toast(r.ok ? 'Signed in with OpenRouter. The Coach uses it now.' : 'OpenRouter sign-in failed: ' + r.error)
          opts.navigate('/admin', { replace: true })
        })
        .catch(() => {})
    },
  )

  // Any in-app route exit, browser back included, returns to the persisted draft and asks for a
  // save decision. The live store, not a snapshot: a save that just closed the editor may not have
  // reached this read yet, and asking again would offer to delete the workout it saved.
  let lastPath = untrack(() => opts.snap().location.pathname)
  const where = createMemo(() => opts.snap().location.pathname + opts.snap().location.search + '\n' + editing())
  createEffect(
    () => where(),
    () => {
      const { pathname, search } = untrack(() => opts.snap().location)
      const previous = lastPath
      lastPath = pathname
      if (previous !== '/workout' || !useStore.getState().S.active?.editingWorkoutId || pathname === '/workout') return
      const destination = pathname + search
      opts.navigate('/workout', { replace: true })
      exitWorkoutEdit(() => opts.navigate(destination, { replace: true }))
    },
  )

  // iOS leaves the page displaced after the keyboard goes away (lib/viewport-guard.ts); click-drag
  // a chip strip sideways on a desktop (lib/hchips.ts).
  onSettled(() => {
    const stopGuard = installViewportGuard()
    const stopDrag = installChipDrag()
    return () => {
      stopGuard?.()
      stopDrag?.()
    }
  })

  // Once per signed-in boot, hand the server this browser's push subscription again (lib/push.ts).
  createEffect(
    () => (ready() ? userId() : null),
    (id) => {
      if (id) syncPushSubscription().catch(() => {})
    },
  )

  // Opened from a device-link QR code: once boot knows who is here, the redeem sheet opens by
  // itself, once per visit.
  let linkOffered = false
  createEffect(
    () => ready() && !!linkCode(),
    (due) => {
      if (!due || linkOffered) return
      linkOffered = true
      openDeviceLinkRedeem()
    },
  )

  // A running workout has the whole screen: no tab bar, and the rest bar docks to the bottom edge.
  createEffect(
    () => opts.inWorkout(),
    (inWorkout) => {
      document.body.classList.toggle('no-tabbar', inWorkout)
      return () => document.body.classList.remove('no-tabbar')
    },
  )

  // The boot screen in index.html covers the start; it goes once there is something to show.
  createEffect(
    () => ready() || opts.authed(),
    (show) => {
      if (show) hideBoot()
    },
  )
}
