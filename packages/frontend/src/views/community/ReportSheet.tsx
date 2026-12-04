/** @jsxImportSource @solidjs/web */
import { createSignal, For } from 'solid-js'
import type { SharedItem } from '../../generated/models/index.ts'
import { reportShared } from '../../data/community.solid.ts'
import { REPORT_REASONS, reasonLabel, sharedError, sharedErrorFields } from '../../lib/shared-library.ts'
import { useUI } from '../../store/useUI.ts'
import { Button, TextArea } from '../../components/ui.solid.ts'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../Community.styles.ts'

export default function ReportSheet(props: { item: SharedItem; close: () => void }) {
  const [reason, setReason] = createSignal<(typeof REPORT_REASONS)[number] | ''>('')
  const [note, setNote] = createSignal('')
  const [busy, setBusy] = createSignal(false)
  const send = async () => {
    const why = reason()
    if (!why || busy()) return
    const toast = useUI.getState().toast
    setBusy(true)
    try {
      await reportShared(props.item.id ?? '', { reason: why, note: note() })
      toast('Thanks. An admin will take a look.')
      props.close()
    } catch (e) {
      setBusy(false)
      toast(sharedError(sharedErrorFields(e)))
    }
  }
  return (
    <div {...sx(null, x.sheet)}>
      <h3 {...sx(null, x.h3)}>Something off?</h3>
      <p class="small dim">
        {`Tell us what is up. Only the admins see it, not ${props.item.by?.name || 'the person who shared it'}.`}
      </p>
      <div {...sx(null, x.reasons)} role="radiogroup" aria-label="Reason">
        <For each={REPORT_REASONS} keyed={false}>
          {(r) => (
            <button
              type="button"
              role="radio"
              aria-checked={reason() === r() ? 'true' : 'false'}
              class={['chip nocap', { on: reason() === r() }]}
              onClick={() => setReason(r())}
            >
              {reasonLabel(r())}
            </button>
          )}
        </For>
      </div>
      <TextArea
        value={note()}
        maxlength={300}
        rows={3}
        placeholder="A few words, if you like"
        aria-label="Note"
        onInput={(e) => setNote(e.currentTarget.value)}
      />
      <div {...sx(null, x.reportGap)} />
      <Button variant="primary" disabled={!reason() || busy()} onClick={send}>
        Send report
      </Button>
      <Button variant="ghost" onClick={() => props.close()}>
        Cancel
      </Button>
    </div>
  )
}
