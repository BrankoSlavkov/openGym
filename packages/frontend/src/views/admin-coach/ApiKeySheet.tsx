import { useState } from 'react'
import { useUI } from '../../store/useUI.ts'
import { api } from '../../lib/api.ts'
import { Button, TextField } from '../../components/ui.tsx'
import { message } from './coach-text.ts'
import type { ConnectAnswer, KeySheetProps } from './types.ts'

export default function ApiKeySheet({
  close,
  onDone,
  label,
  placeholder,
  optional,
}: KeySheetProps & { placeholder?: string | null; optional?: boolean }) {
  const toast = useUI((s) => s.toast)
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try {
      const r = await api<ConnectAnswer>('/api/admin/coach/connect', {
        method: 'POST',
        body: JSON.stringify({ type: 'apikey', token: key.trim() }),
      })
      toast(r.test?.ok ? 'Key saved and tested' : 'Key saved')
      close()
      onDone()
    } catch (e) {
      toast(message(e))
      setBusy(false)
    }
  }
  return (
    <>
      <h3>{label} API key</h3>
      <div className="muted small" style={{ lineHeight: 1.5, marginBottom: 12 }}>
        Stored encrypted on this server and sent to the provider only while a job runs. It is never shown again and
        never leaves the server
        {optional ? '. For an endpoint that takes no key, you can leave this empty and close the sheet.' : '.'}
      </div>
      <TextField
        value={key}
        autoFocus
        type="password"
        placeholder={placeholder || 'sk-…'}
        autoCapitalize="none"
        autoCorrect="off"
        onChange={(e) => setKey(e.target.value)}
      />
      <div style={{ height: 12 }} />
      <Button variant="primary" disabled={busy || !key.trim()} onClick={save}>
        Save key
      </Button>
      <div style={{ height: 8 }} />
    </>
  )
}
