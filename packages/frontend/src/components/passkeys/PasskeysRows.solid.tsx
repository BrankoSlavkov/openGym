/** @jsxImportSource @solidjs/web */
/* Settings → Account: the passkeys, and a code for another device (migration-plan.md, D1; was
   PasskeysRow and DeviceLinkRow in Passkeys.tsx). `changed` tells Settings to read the list again,
   and the password row with it — whether a password may be removed depends on how many passkeys
   there are. */
import { Show } from 'solid-js'
import type { AccountScope } from '../../data/account-auth.solid.ts'
import { openAccountSheet } from '../account-sheet.solid.tsx'
import { Row } from '../ui.solid.ts'
import type { PasskeyState } from './passkeys-core.ts'
import { PasskeysSheet } from './PasskeysSheet.solid.tsx'
import { DeviceLinkSheet } from './DeviceLinkSheet.solid.tsx'

interface RowProps {
  scope: AccountScope
  state: PasskeyState | null
  changed?: () => void
}

export function PasskeysRow(props: RowProps) {
  const subtitle = (n: number) =>
    n === 0 ? 'None yet. Add one and sign in without your password.' : n === 1 ? '1 passkey' : `${n} passkeys`
  const open = () => {
    const scope = props.scope
    openAccountSheet((close) => <PasskeysSheet scope={scope} close={close} changed={props.changed} />)
  }
  return (
    <Show when={props.state}>
      {(st) => (
        <Row
          icon="fingerprint"
          iconTint="var(--acc)"
          title="Passkeys"
          accessory="chevron"
          subtitle={subtitle(st().passkeys.length)}
          onClick={open}
        />
      )}
    </Show>
  )
}

export function DeviceLinkRow(props: Omit<RowProps, 'changed'>) {
  const open = () => {
    const scope = props.scope
    openAccountSheet((close) => <DeviceLinkSheet scope={scope} close={close} />)
  }
  return (
    <Show when={props.state}>
      <Row
        icon="qr"
        iconTint="var(--blue)"
        title="Add another device"
        accessory="chevron"
        subtitle="A one-time code lets your phone or another computer sign in with a passkey of its own."
        onClick={open}
      />
    </Show>
  )
}
