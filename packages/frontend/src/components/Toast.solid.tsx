/** @jsxImportSource @solidjs/web */
// The app's toast on Sonner (solid-sonner; migration-plan.md, S8). The UI store stays the one source
// of truth: `useUI.getState().toast(msg, { action, onAction })` everywhere, its timer, its
// pause/resume and its Undo, so every caller and the store's tests are unchanged. This component
// shows that state through Sonner's <Toaster>: one toast at a time, above the tab bar, with the
// action (Undo) at its end and a close button while it offers one. It holds still while a finger
// or the mouse rests on it (the store's pause), as before.
import { createEffect, untrack } from 'solid-js'
import { Toaster, toast } from 'solid-sonner'
import { useUI } from '../store/useUI.ts'
import { useStore } from '../store/useStore.ts'

const ID = 'app-toast'

export default function Toast() {
  const msg = useUI.select((s) => s.toastMsg)
  const action = useUI.select((s) => s.toastAction)
  const theme = useStore.select((s) => s.S.theme)
  const live = () => !!(msg() && action())

  // Mirrors the store into Sonner: a primitive key, so it runs once per message or action change.
  createEffect(
    () => msg() + '\n' + (action()?.id ?? ''),
    () => {
      const m = untrack(msg)
      const a = untrack(action)
      if (!m) {
        toast.dismiss(ID)
        return
      }
      toast(m, {
        id: ID,
        // The store's timer decides when it goes (and pauses while touched), not Sonner's.
        duration: Number.POSITIVE_INFINITY,
        closeButton: !!a,
        ...(a ? { action: { label: a.label, onClick: () => useUI.getState().runToastAction() } } : {}),
        // Closed from Sonner (its ×, a swipe): the store hears of it, unless it moved on already.
        onDismiss: () => {
          if (useUI.getState().toastMsg === m) useUI.getState().dismissToast()
        },
      })
    },
  )

  // Handlers are bound once in Solid: each checks `live` itself rather than being swapped.
  const pause = () => live() && useUI.getState().pauseToast()
  const resume = () => live() && useUI.getState().resumeToast()
  return (
    <div
      id="toast-host"
      role="status"
      onPointerEnter={pause}
      onPointerDown={pause}
      onPointerLeave={resume}
      onPointerCancel={resume}
      onPointerUp={(e) => e.pointerType !== 'mouse' && resume()}
    >
      <Toaster
        position="bottom-center"
        toastOptions={{ closeButtonAriaLabel: 'Close' }}
        visibleToasts={1}
        theme={theme() === 'light' || theme() === 'dark' ? theme() : 'system'}
        offset={{ bottom: 'var(--toast-bottom, 96px)' }}
        mobileOffset={{ bottom: 'var(--toast-bottom, 96px)' }}
      />
    </div>
  )
}
