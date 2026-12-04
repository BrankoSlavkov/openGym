/** @jsxImportSource @solidjs/web */
import { action, createOptimistic, createSignal, createMemo } from 'solid-js'
import { Button } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as adm } from '../Admin.styles.ts'

interface ReasonSheetProps {
  title: string
  lead: string
  confirm: string
  danger?: boolean
  optional?: boolean
  onDone: (reason: string) => Promise<void>
  close: () => void
}

export default function ReasonSheet(props: ReasonSheetProps) {
  const [reason, setReason] = createSignal('')
  const [submitted, setSubmitted] = createSignal(false)
  const [busy, setBusy] = createOptimistic(() => submitted())
  const submit = action(function* () {
    setBusy(true)
    setSubmitted(true)
    yield props.onDone(reason().trim())
  })
  const ok = createMemo(() => props.optional || reason().trim().length > 0)
  return (
    <>
      <h3>{props.title}</h3>
      <div {...sx(null, adm.lead)}>{props.lead}</div>
      <input
        class="field"
        placeholder="A short reason, for the activity log"
        value={reason()}
        maxlength={200}
        onInput={(e) => setReason(e.currentTarget.value)}
        aria-label="reason"
      />
      <div style={{ height: '12px' }} />
      <Button variant={props.danger ? 'danger' : 'primary'} disabled={!ok() || busy()} onClick={submit}>
        {props.confirm}
      </Button>
      <Button variant="ghost" onClick={props.close}>
        Cancel
      </Button>
    </>
  )
}
