import { useUI } from '../../store/useUI.ts'
import { Button } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import type { CodeSheetProps } from './types.ts'

// The one time a recovery code (#584) is visible. Locked like the reset code's sheet.
export default function RecoveryCodeSheet({ name, code, expires, close }: CodeSheetProps) {
  const toast = useUI((s) => s.toast)
  const copy = () => {
    navigator.clipboard?.writeText(code).catch(() => {})
    toast('Copied')
  }
  return (
    <>
      <h3>Recovery code for {name}</h3>
      <div {...sx(null, adm.lead)}>
        Give them this code. On the sign-in screen they tap “Lost access?” → “I have a code” (or “Use a code from your
        other device”) and enter it; the device they use gets a new passkey for <b>{name}</b> and is signed in. It works
        once, until {new Date(expires).toLocaleString()}, and will not be shown again.
      </div>
      <button {...sx(null, adm.codeChip, adm.codeBig)} onClick={copy} aria-label="copy code">
        {code}
      </button>
      <div style={{ height: 12 }} />
      <Button variant="primary" onClick={close}>
        Done
      </Button>
    </>
  )
}
