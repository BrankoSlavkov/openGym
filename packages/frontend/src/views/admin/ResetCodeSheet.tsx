/** @jsxImportSource @solidjs/web */
import { Show } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import { Button } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as adm } from '../Admin.styles.ts'
import type { CodeSheetProps } from './types.ts'

// The one time the reset code is visible. Locked, so a tap beside the sheet cannot lose it
// before it has been copied or written down.
export default function ResetCodeSheet(props: CodeSheetProps & { email?: string | null }) {
  const toast = useUI.getState().toast
  const copy = () => {
    navigator.clipboard?.writeText(props.code).catch(() => {})
    toast('Copied')
  }
  return (
    <>
      <h3>Reset code for {props.name}</h3>
      <div {...sx(null, adm.lead)}>
        Give them this code. They choose “Sign in with password” → “Have a reset code from your admin?”, enter their
        name <b>{props.name}</b>
        <Show when={props.email}>
          <>
            {' '}
            (or their sign-in e-mail <b>{props.email}</b>)
          </>
        </Show>
        , the code and a new password. It works once, until {new Date(props.expires).toLocaleString()}, and will not be
        shown again.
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
