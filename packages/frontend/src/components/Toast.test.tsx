// @vitest-environment happy-dom
// The toast on Sonner: what the UI store says, shown by solid-sonner, with the store still in
// charge of timing and the Undo.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Toast from './Toast.tsx'
import { useUI } from '../store/useUI.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

let root: TestRoot
let host: HTMLDivElement
beforeEach(() => {
  useUI.setState({ toastMsg: '', toastAction: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  interact(() => root.render(() => <Toast />))
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

const shown = () => host.querySelector<HTMLElement>('[data-sonner-toast]:not([data-removed="true"])')
// Sonner mounts and removes a toast on timers and frames (its enter and exit motion): real time.
const settle = () => interactAsync(() => new Promise((r) => setTimeout(r, 450)))

describe('the toast (Sonner)', async () => {
  it('shows a message, then goes when the store says so', async () => {
    interact(() => useUI.getState().toast('Saved'))
    await settle()
    expect(shown()?.querySelector('[data-title]')?.textContent).toBe('Saved')
    expect(shown()?.querySelector('[data-action]')).toBeNull()
    expect(shown()?.querySelector('[data-close-button]')).toBeNull()
    // The store's own timer ends it (its timing has its own tests); here, the end itself.
    interact(() => useUI.getState().dismissToast())
    await settle()
    expect(useUI.getState().toastMsg).toBe('')
    expect(shown()).toBeNull()
  })

  it('offers its action with a close button, and runs it once', async () => {
    const run = vi.fn()
    interact(() => useUI.getState().toast('Set removed', { action: 'Undo', onAction: run }))
    await settle()
    const act = shown()!.querySelector<HTMLButtonElement>('[data-action]')!
    expect(act.textContent).toBe('Undo')
    expect(shown()!.querySelector('[data-close-button][aria-label="Close"]')).not.toBeNull()
    interact(() => act.click())
    await settle()
    expect(run).toHaveBeenCalledTimes(1)
    expect(useUI.getState().toastMsg).toBe('')
    expect(shown()).toBeNull()
  })

  it('closes at once from its ×, and the store hears of it', async () => {
    interact(() => useUI.getState().toast('Set removed', { action: 'Undo', onAction: () => {} }))
    await settle()
    interact(() => shown()!.querySelector<HTMLButtonElement>('[data-close-button]')!.click())
    await settle()
    expect(useUI.getState().toastMsg).toBe('')
    expect(shown()).toBeNull()
  })

  it('replaces an actionable toast with a plain message and removes its buttons', async () => {
    const undo = vi.fn()
    interact(() => useUI.getState().toast('Set removed', { action: 'Undo', onAction: undo }))
    await settle()
    expect(shown()?.querySelector('[data-action]')?.textContent).toBe('Undo')

    interact(() => useUI.getState().toast('Workout saved'))
    await settle()
    expect(shown()?.querySelector('[data-title]')?.textContent).toBe('Workout saved')
    expect(shown()?.querySelector('[data-action]')).toBeNull()
    expect(shown()?.querySelector('[data-close-button]')).toBeNull()
    expect(undo).not.toHaveBeenCalled()
  })

  it('holds still while touched (the store pauses its timer)', async () => {
    const pause = vi.spyOn(useUI.getState(), 'pauseToast')
    interact(() => useUI.getState().toast('Set removed', { action: 'Undo', onAction: () => {} }))
    await settle()
    interact(() => host.querySelector('#toast-host')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })))
    expect(pause).toHaveBeenCalled()
  })
})
