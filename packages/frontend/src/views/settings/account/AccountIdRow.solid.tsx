/** @jsxImportSource @solidjs/web */
// The account's id, small and one tap to copy (#219; was AccountIdRow.tsx). It is what an admin puts
// in ADMIN_UIDS, and the one thing that names an account beyond doubt when someone asks their admin
// for help: display names are free text and need not be unique. copyText also reaches the clipboard
// on a plain-http LAN address, where the Clipboard API is missing and password sign-in (#118) is the
// usual way in; where no copy works at all the id is still on screen to read out.
import { Show } from 'solid-js'
import { useUI } from '../../../store/useUI.ts'
import { copyText } from '../../../lib/clipboard.ts'
import { sx } from '../../../solid/sx.ts'
import { styles } from '../../Settings.styles.ts'
import { Row } from '../../../components/ui.solid.ts'

export function AccountIdRow(props: { id: string | null | undefined }) {
  const copy = async () => {
    const id = props.id
    if (id && (await copyText(id))) useUI.getState().toast('Account ID copied')
  }
  return (
    <Show when={props.id}>
      {(id) => (
        <Row
          icon="personCircle"
          iconTint="var(--grey)"
          title="Account ID"
          subtitle={<span {...sx('acct-id', styles.acctId)}>{id()}</span>}
          onClick={copy}
        />
      )}
    </Show>
  )
}
