import type { ReactNode } from 'react'
import { Button } from '../ui.tsx'
import { ui } from './shared/store.ts'

/* ============================ custom confirm dialog ============================ */
// `noCancel`: one button only, for an explainer that must lead straight to the browser's own
// permission prompt; pass `locked` with it so the sheet can't be swiped away.
export interface ConfirmOptions {
  title?: ReactNode
  message?: ReactNode
  confirmText?: ReactNode
  cancelText?: ReactNode
  danger?: boolean
  noCancel?: boolean
  onConfirm?: () => void
  onCancel?: () => void
  /** The sheet can't be swiped away. */
  locked?: boolean
}
interface ConfirmDialogProps extends ConfirmOptions {
  close: () => void
}
function ConfirmDialog({
  title,
  message,
  confirmText,
  cancelText,
  danger,
  noCancel,
  onConfirm,
  onCancel,
  close,
}: ConfirmDialogProps) {
  return (
    <div style={{ textAlign: 'center', padding: '4px 0' }}>
      {title && <h3 style={{ marginBottom: 8 }}>{title}</h3>}
      <div className="muted" style={{ marginBottom: 18, lineHeight: 1.5 }}>
        {message}
      </div>
      <button
        className={'btn ' + (danger ? 'danger' : 'primary')}
        onClick={() => {
          close()
          onConfirm && onConfirm()
        }}
      >
        {confirmText || 'Confirm'}
      </button>
      {!noCancel && (
        <>
          <div style={{ height: 8 }} />
          <Button
            variant="ghost"
            className="dim"
            onClick={() => {
              close()
              onCancel && onCancel()
            }}
          >
            {cancelText || 'Cancel'}
          </Button>
        </>
      )}
    </div>
  )
}

// Themed replacement for window.confirm — callback-based (no blocking).
export function confirmSheet(opts: ConfirmOptions) {
  ui().openSheet((close) => <ConfirmDialog {...opts} close={close} />, {
    kind: 'center',
    ...(opts.locked ? { locked: true } : {}),
  })
}
