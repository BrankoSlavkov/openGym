/** @jsxImportSource @solidjs/web */
// This profile's passkeys, GET /api/account/passkeys (was usePasskeys in Passkeys.tsx): null until it
// answers with a list. Read for the account the screen was opened for: an answer that lands after
// another account signed in is dropped by the data layer (data/account-auth.solid.ts).
import { createEffect, createSignal } from 'solid-js'
import { readPasskeys, type AccountScope } from '../../data/account-auth.solid.ts'
import { listOf, notReached, type PasskeyState } from './passkeys-core.ts'
import { createAgainOnceReached } from './create-again-once-reached.solid.ts'

export function createPasskeys(scope: AccountScope, on: () => boolean) {
  const [st, setSt] = createSignal<PasskeyState | null>(null)
  const [unreached, setUnreached] = createSignal(false)
  const load = () =>
    readPasskeys(scope)
      .then((r) => {
        setSt(listOf(r))
        setUnreached(false)
      })
      .catch((e) => {
        if (!scope.aborted) setUnreached(notReached(e))
      })
  createEffect(on, (yes) => {
    if (yes) void load()
  })
  createAgainOnceReached(() => on() && unreached(), load)
  return { st, load, set: setSt }
}
