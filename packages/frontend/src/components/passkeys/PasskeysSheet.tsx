/** @jsxImportSource @solidjs/web */
// Settings → Account → Passkeys: the list, each one to rename or remove, and adding one
// (migration-plan.md, D1; was PasskeysSheet in Passkeys.tsx).
import { For, Show } from 'solid-js'
import type { PasskeyList, PasskeyListPasskeysItem } from '../../generated/models/index.ts'
import { webauthnOK } from '../../lib/api.ts'
import type { AccountScope } from '../../data/account-auth.solid.ts'
import { openAccountSheet } from '../account-sheet.solid.tsx'
import Button from '../Button.solid.tsx'
import { Row } from '../ui.solid.ts'
import { LAST_WAY_IN, label, listOf, meta, type PasskeyState } from './passkeys-core.ts'
import { createPasskeys } from './create-passkeys.solid.ts'
import { PasskeySheet } from './PasskeySheet.solid.tsx'
import { AddPasskeySheet } from './AddPasskeySheet.solid.tsx'

export function PasskeysSheet(props: { scope: AccountScope; close: () => void; changed?: (() => void) | undefined }) {
  const passkeys = createPasskeys(props.scope, () => true)
  const done = (r: PasskeyList) => {
    passkeys.set(listOf(r) || passkeys.st())
    props.changed?.()
  }
  const edit = (st: PasskeyState, p: PasskeyListPasskeysItem, i: number) =>
    openAccountSheet((c) => (
      <PasskeySheet scope={props.scope} passkey={p} title={label(p, i)} state={st} close={c} done={done} />
    ))
  const add = (st: PasskeyState) =>
    openAccountSheet((c) => <AddPasskeySheet scope={props.scope} state={st} close={c} done={done} />)
  return (
    <Show
      when={passkeys.st()}
      fallback={
        <>
          <h3>Passkeys</h3>
          <div class="muted small">…</div>
        </>
      }
    >
      {(st) => (
        <>
          <h3>Passkeys</h3>
          <div class="muted small" style={{ 'margin-bottom': '14px' }}>
            Each one signs in to this profile from the device or password manager that keeps it. Tap one to rename or
            remove it.
          </div>
          <Show when={st().passkeys.length > 0}>
            <div class="sect-b">
              <For each={st().passkeys} keyed={(p) => p.id ?? ''}>
                {(p, i) => (
                  <Row
                    icon="fingerprint"
                    iconTint="var(--grey)"
                    title={label(p(), i())}
                    subtitle={meta(p()) || null}
                    accessory="chevron"
                    onClick={() => edit(st(), p(), i())}
                  />
                )}
              </For>
            </div>
          </Show>
          <Show when={st().passkeys.length === 1 && st().lastWayIn}>
            <div class="dim small" style={{ 'margin-top': '8px' }}>
              {LAST_WAY_IN}
            </div>
          </Show>
          <div style={{ height: '14px' }} />
          <Show when={webauthnOK()}>
            <Button variant="primary" icon="plus" onClick={() => add(st())}>
              Add a passkey
            </Button>
            <div style={{ height: '8px' }} />
          </Show>
          <Button onClick={() => props.close()}>Done</Button>
        </>
      )}
    </Show>
  )
}
