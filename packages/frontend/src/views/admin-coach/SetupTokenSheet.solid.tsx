/** @jsxImportSource @solidjs/web */
import { createSignal } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import { connectCoach } from '../../data/coach-admin.solid.ts'
import { Button, TextField } from '../../components/ui.solid.ts'
import { message } from './coach-text.ts'
import type { KeySheetProps } from './types.ts'
import SetupTokenRisk from './SetupTokenRisk.solid.tsx'

export default function SetupTokenSheet(props: KeySheetProps) {
  const toast = useUI.getState().toast
  const [token, setToken] = createSignal('')
  // Which account this token belongs to. Optional, and stored as a plain label — it is what the
  // admin card and the user's Coach screen both show when they name whose account is spent.
  const [account, setAccount] = createSignal('')
  const [busy, setBusy] = createSignal(false)

  const save = async () => {
    setBusy(true)
    try {
      const r = await connectCoach({ type: 'cli-token', token: token().trim(), account: account().trim() })
      setToken('')
      toast(r.test?.ok ? 'Connected' : 'Token saved')
      props.close()
      props.onDone()
    } catch (e) {
      toast(message(e))
      setBusy(false)
    }
  }

  return (
    <>
      <h3>Connect {props.label}</h3>
      <div class="muted small" style={{ 'line-height': '1.5', 'margin-bottom': '12px' }}>
        On a trusted computer where you use Claude Code, run <code>claude setup-token</code>, complete its normal
        browser sign-in, then paste the token it prints here. This app never opens or handles Claude's authorization
        flow.
      </div>
      <SetupTokenRisk />
      <TextField
        value={token()}
        autofocus
        type="password"
        placeholder="paste setup token"
        onInput={(e) => setToken(e.currentTarget.value)}
      />
      <div style={{ height: '8px' }} />
      <TextField
        value={account()}
        placeholder="whose account is this? (e.g. you@example.com)"
        onInput={(e) => setAccount(e.currentTarget.value)}
      />
      <div style={{ height: '12px' }} />
      <Button variant="primary" disabled={busy() || !token().trim()} onClick={save}>
        Save token
      </Button>
      <div style={{ height: '8px' }} />
    </>
  )
}
