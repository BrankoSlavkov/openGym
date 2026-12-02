/** @jsxImportSource @solidjs/web */
// Sheets and confirms that belong to the account that opened them (migration-plan.md, D6; shared with
// Settings → Account in D1): when another one signs in (or this one out), the sheet is gone at once,
// with whatever it was still waiting for (a passkey prompt is called off as it unmounts), and a
// confirm left open does nothing.
import { createEffect, createMemo, Show, untrack, type Element as SolidElement } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { sameSession } from '../data/session.solid.ts'
import { confirmSheet, type ConfirmOptions } from './sheets/ConfirmSheet.solid.tsx'

/** Draws its sheet while `current()` holds, and closes it once the account changes. */
function OwnSheet(props: { current: () => boolean; close: () => void; view: () => SolidElement }) {
  const account = useStore.select((s) => s.user?.id ?? null)
  const opener = untrack(account)
  const left = createMemo(() => account() !== opener || !props.current())
  createEffect(left, (gone) => {
    if (gone) props.close()
  })
  return <Show when={!left()}>{props.view()}</Show>
}

export function openAccountSheet(view: (close: () => void) => SolidElement) {
  const current = sameSession()
  return openSolidSheet((close) => <OwnSheet current={current} close={close} view={() => view(close)} />)
}

export function accountConfirm(opts: ConfirmOptions) {
  const current = sameSession()
  return confirmSheet({
    ...opts,
    onConfirm: () => {
      if (current()) opts.onConfirm?.()
    },
  })
}
