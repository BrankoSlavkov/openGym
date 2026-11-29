/** @jsxImportSource @solidjs/web */
import { createSignal } from 'solid-js'
import { useUI } from '../../store/useUI.ts'
import { connectCoach } from '../../data/coach-admin.solid.ts'
import { Button, TextField } from '../../components/ui.solid.ts'
import { message } from './coach-text.ts'
import type { KeySheetProps } from './types.ts'

export default function ApiKeySheet(props: KeySheetProps & { placeholder?: string | null; optional?: boolean }) {
  const toast = useUI.getState().toast
  const [key, setKey] = createSignal('')
  const [busy, setBusy] = createSignal(false)
  const save = async () => {
    setBusy(true)
    try {
      const r = await connectCoach({ type: 'apikey', token: key().trim() })
      setKey('')
      toast(r.test?.ok ? 'Key saved and tested' : 'Key saved')
      props.close()
      props.onDone()
    } catch (e) {
      toast(message(e))
      setBusy(false)
    }
  }
  return (
    <>
      <h3>{props.label} API key</h3>
      <div class="muted small" style={{ 'line-height': '1.5', 'margin-bottom': '12px' }}>
        Stored encrypted on this server and sent to the provider only while a job runs. It is never shown again and
        never leaves the server
        {props.optional ? '. For an endpoint that takes no key, you can leave this empty and close the sheet.' : '.'}
      </div>
      <TextField
        value={key()}
        autofocus
        type="password"
        placeholder={props.placeholder || 'sk-…'}
        autocapitalize="none"
        autocorrect="off"
        onInput={(e) => setKey(e.currentTarget.value)}
      />
      <div style={{ height: '12px' }} />
      <Button variant="primary" disabled={busy() || !key().trim()} onClick={save}>
        Save key
      </Button>
      <div style={{ height: '8px' }} />
    </>
  )
}
