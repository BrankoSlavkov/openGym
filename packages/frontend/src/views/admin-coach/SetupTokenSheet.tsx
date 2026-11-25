import { useState } from 'react'
import { useUI } from '../../store/useUI.ts'
import { api } from '../../lib/api.ts'
import { Button, TextField } from '../../components/ui.tsx'
import { message } from './coach-text.ts'
import type { ConnectAnswer, KeySheetProps } from './types.ts'
import SetupTokenRisk from './SetupTokenRisk.tsx'

export default function SetupTokenSheet({ close, onDone, label }: KeySheetProps) {
  const toast = useUI((s) => s.toast)
  const [token, setToken] = useState('')
  // Which account this token belongs to. Optional, and stored as a plain label — it is what the
  // admin card and the user's Coach screen both show when they name whose account is spent.
  const [account, setAccount] = useState('')
  const [busy, setBusy] = useState(false)

  const save = async () => {
    setBusy(true)
    try {
      const r = await api<ConnectAnswer>('/api/admin/coach/connect', {
        method: 'POST',
        body: JSON.stringify({ type: 'cli-token', token: token.trim(), account: account.trim() }),
      })
      setToken('')
      toast(r.test?.ok ? 'Connected' : 'Token saved')
      close()
      onDone()
    } catch (e) {
      toast(message(e))
      setBusy(false)
    }
  }

  return (
    <>
      <h3>Connect {label}</h3>
      <div className="muted small" style={{ lineHeight: 1.5, marginBottom: 12 }}>
        On a trusted computer where you use Claude Code, run <code>claude setup-token</code>, complete its normal
        browser sign-in, then paste the token it prints here. This app never opens or handles Claude's authorization
        flow.
      </div>
      <SetupTokenRisk />
      <TextField
        value={token}
        autoFocus
        type="password"
        placeholder="paste setup token"
        onChange={(e) => setToken(e.target.value)}
      />
      <div style={{ height: 8 }} />
      <TextField
        value={account}
        placeholder="whose account is this? (e.g. you@example.com)"
        onChange={(e) => setAccount(e.target.value)}
      />
      <div style={{ height: 12 }} />
      <Button variant="primary" disabled={busy || !token.trim()} onClick={save}>
        Save token
      </Button>
      <div style={{ height: 8 }} />
    </>
  )
}
