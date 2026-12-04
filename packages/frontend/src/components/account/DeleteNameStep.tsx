/** @jsxImportSource @solidjs/web */
// The delete sheet's first step (DeleteAccount.solid.tsx): the backup export, then the account's name
// typed back. Continue stays off until it matches exactly.
import { Show } from 'solid-js'
import Button from '../Button.solid.tsx'
import { errStyle } from '../password/password-fields.ts'

export function DeleteNameStep(props: {
  name: string
  typed: string
  setTyped: (v: string) => void
  blocked: string | null
  exportBackup: () => unknown
  /** Offered instead of the JSON export when the profile has photos or videos. */
  exportBackupZip?: (() => unknown) | undefined
  next: () => void
  close: () => void
  inputRef?: (el: HTMLInputElement) => void
}) {
  const match = () => !!props.name && props.typed.trim() === props.name
  const next = (ev: SubmitEvent) => {
    ev.preventDefault()
    if (match()) props.next()
  }
  return (
    <>
      <div class="small" style={{ 'margin-bottom': '8px' }}>
        Want a copy first? Export a backup. You can import it into RepLedger anytime.
      </div>
      <Show
        when={props.exportBackupZip}
        fallback={
          <Button icon="share" onClick={() => props.exportBackup()}>
            Export backup (JSON)
          </Button>
        }
      >
        {(zip) => (
          <Button icon="share" onClick={() => zip()()}>
            {'Export with photos & videos (.zip)'}
          </Button>
        )}
      </Show>
      <Show
        when={props.blocked}
        fallback={
          <form onSubmit={next} novalidate style={{ 'margin-top': '18px' }}>
            <label class="small" for="delete-account-name" style={{ display: 'block', 'margin-bottom': '6px' }}>
              {`Type ${props.name} to confirm.`}
            </label>
            <input
              ref={(el) => props.inputRef?.(el)}
              id="delete-account-name"
              class="input"
              placeholder="Account name"
              autocomplete="off"
              autocapitalize="none"
              autocorrect="off"
              spellcheck={false}
              value={props.typed}
              onInput={(e) => props.setTyped(e.currentTarget.value)}
            />
            <div style={{ height: '14px' }} />
            <button type="submit" class="btn danger" disabled={!match()}>
              Continue
            </button>
          </form>
        }
      >
        {(m) => (
          <div class="small" role="alert" style={errStyle}>
            {m()}
          </div>
        )}
      </Show>
      <div style={{ height: '8px' }} />
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Cancel
      </Button>
    </>
  )
}
