/** @jsxImportSource @solidjs/web */
// A Settings account read that found the server down asks again whenever the store hears from the
// server (a push or pull that landed, a check that found both sides in step), until it gets an
// answer (passkeys-core.ts notReached; was useAgainOnceReached in PasswordAuth.tsx).
import { createEffect, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'

export function createAgainOnceReached(unreached: () => boolean, load: () => unknown) {
  const reachedAt = useStore.select((s) => s.sync?.lastSynced)
  createEffect(reachedAt, () => {
    if (untrack(unreached)) load()
  })
}
