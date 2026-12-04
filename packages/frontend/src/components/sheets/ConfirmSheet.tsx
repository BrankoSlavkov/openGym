/* ============================ custom confirm dialog (Solid) ============================ */
// Themed replacement for window.confirm, callback-based (no blocking); the Solid side of
// ConfirmSheet.tsx for Solid callers (migration-plan.md, A2). `noCancel`: one button only, for an
// explainer that must lead straight to the browser's own permission prompt; pass `locked` with it
// so the sheet can't be swiped away.
import { Show, type Element as JSXElement } from 'solid-js'
import { openSheet } from '../../shell/open-sheet.ts'
import Button from '../Button.tsx'

export interface ConfirmOptions {
  title?: JSXElement
  message?: JSXElement
  confirmText?: JSXElement
  cancelText?: JSXElement
  danger?: boolean
  noCancel?: boolean
  onConfirm?: () => void
  onCancel?: () => void
  /** The sheet can't be swiped away. */
  locked?: boolean
}

function ConfirmDialog(props: ConfirmOptions & { close: () => void }) {
  return (
    <div style={{ 'text-align': 'center', padding: '4px 0' }}>
      <Show when={props.title}>{(t) => <h3 style={{ 'margin-bottom': '8px' }}>{t()}</h3>}</Show>
      <div class="muted" style={{ 'margin-bottom': '18px', 'line-height': '1.5' }}>
        {props.message}
      </div>
      <button
        class={['btn', props.danger ? 'danger' : 'primary']}
        onClick={() => {
          props.close()
          props.onConfirm?.()
        }}
      >
        {props.confirmText || 'Confirm'}
      </button>
      <Show when={!props.noCancel}>
        <div style={{ height: '8px' }} />
        <Button
          variant="ghost"
          class="dim"
          onClick={() => {
            props.close()
            props.onCancel?.()
          }}
        >
          {props.cancelText || 'Cancel'}
        </Button>
      </Show>
    </div>
  )
}

export function confirmSheet(opts: ConfirmOptions) {
  return openSheet((close) => <ConfirmDialog {...opts} close={close} />, {
    kind: 'center',
    ...(opts.locked ? { locked: true } : {}),
  })
}
