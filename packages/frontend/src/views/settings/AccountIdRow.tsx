import * as stylex from '@stylexjs/stylex'
import { styles } from '../Settings.styles.ts'
import { useUI } from '../../store/useUI.ts'
import { copyText } from '../../lib/clipboard.ts'
import { Row } from '../../components/ui.tsx'

// The account's id, small and one tap to copy (#219). It is what an admin puts in ADMIN_UIDS,
// and the one thing that names an account beyond doubt when someone asks their admin for help:
// display names are free text and need not be unique. copyText also reaches the clipboard on a
// plain-http LAN address, where the Clipboard API is missing and password sign-in (#118) is the
// usual way in; where no copy works at all the id is still on screen to read out.
export function AccountIdRow({ id }: { id: string | null | undefined }) {
  const toast = useUI((s) => s.toast)
  if (!id) return null
  const copy = async () => {
    if (await copyText(id)) toast('Account ID copied')
  }
  return (
    <Row
      icon="personCircle"
      iconTint="var(--grey)"
      title="Account ID"
      subtitle={<span className={'acct-id ' + stylex.props(styles.acctId).className}>{id}</span>}
      onClick={copy}
    />
  )
}
