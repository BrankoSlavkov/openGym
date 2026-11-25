import { useUI } from '../../store/useUI.ts'
import { Button } from '../../components/ui.tsx'
import { sx } from '../../lib/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import type { CodeSheetProps } from './types.ts'

// The one time the reset code is visible. Locked, so a tap beside the sheet cannot lose it
// before it has been copied or written down.
export default function ResetCodeSheet({
  name,
  email,
  code,
  expires,
  close,
}: CodeSheetProps & { email?: string | null }) {
  const toast = useUI((s) => s.toast)
  const copy = () => {
    navigator.clipboard?.writeText(code).catch(() => {})
    toast('Copied')
  }
  return (
    <>
      <h3>Reset code for {name}</h3>
      <div {...sx(null, adm.lead)}>
        Give them this code. They choose “Sign in with password” → “Have a reset code from your admin?”, enter their
        name <b>{name}</b>
        {email && (
          <>
            {' '}
            (or their sign-in e-mail <b>{email}</b>)
          </>
        )}
        , the code and a new password. It works once, until {new Date(expires).toLocaleString()}, and will not be shown
        again.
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
