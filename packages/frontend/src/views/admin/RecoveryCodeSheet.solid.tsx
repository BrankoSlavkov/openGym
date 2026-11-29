/** @jsxImportSource @solidjs/web */
import { useUI } from '../../store/useUI.ts'
import { Button } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import type { CodeSheetProps } from './types.ts'

// The one time a recovery code (#584) is visible. Locked like the reset code's sheet.
export default function RecoveryCodeSheet(props: CodeSheetProps) {
  const toast = useUI.getState().toast
  const copy = () => {
    navigator.clipboard?.writeText(props.code).catch(() => {})
    toast('Copied')
  }
  return (
    <>
      <h3>Recovery code for {props.name}</h3>
      <div {...sx(null, adm.lead)}>
        Give them this code. On the sign-in screen they tap “Lost access?” → “I have a code” (or “Use a code from your
        other device”) and enter it; the device they use gets a new passkey for <b>{props.name}</b> and is signed in. It
        works once, until {new Date(props.expires).toLocaleString()}, and will not be shown again.
      </div>
      <button {...sx(null, adm.codeChip, adm.codeBig)} onClick={copy} aria-label="copy code">
        {props.code}
      </button>
      <div style={{ height: '12px' }} />
      <Button variant="primary" onClick={props.close}>
        Done
      </Button>
    </>
  )
}
