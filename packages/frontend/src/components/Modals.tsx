/** @jsxImportSource @solidjs/web */
// The sheet host (migration-plan.md, A2; was Modals.tsx): every open sheet from useUI's stack, on
// top of the page. It gives each sheet a history entry so back closes it (modals/sheet-history.ts),
// closes the top one on Escape, keeps Tab inside it (lib/focus-trap.ts), and pins the page behind
// while any is open (modals/scroll-restore.ts). One sheet: modals/Sheet.solid.tsx.
import { createEffect, createMemo, For, onSettled, Show } from 'solid-js'
import { useUI } from '../store/useUI.ts'
import { trapTab } from '../lib/focus-trap.ts'
import Sheet from './modals/Sheet.solid.tsx'
import { createSheetHistory } from './modals/sheet-history.ts'
import { pinPage } from './modals/scroll-restore.ts'

export { afterScrollRestore, scrollRestorePending } from './modals/scroll-restore.ts'

const stillOpen = () => useUI.getState().sheets.length > 0
const topUnlocked = () => {
  const top = useUI.getState().sheets.at(-1)
  return top && !top.locked ? top : null
}

export default function Modals() {
  const sheets = useUI.select((s) => s.sheets)
  const count = createMemo(() => sheets().length)
  const open = createMemo(() => count() > 0)
  const entries = createSheetHistory()

  createEffect(count, (n) => entries.count(n))

  onSettled(() => {
    const onPop = () => {
      if (!entries.pop()) return
      const top = topUnlocked()
      if (top) useUI.getState().closeSheet(top.id)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  })

  // While any sheet is open: Escape closes the top one and Tab stays inside it.
  createEffect(open, (on) => {
    if (!on) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const top = topUnlocked()
        if (top) useUI.getState().closeSheet(top.id)
      }
      if (e.key === 'Tab') {
        const boxes = document.querySelectorAll<HTMLElement>('#modal-root [role="dialog"]')
        const to = trapTab(boxes[boxes.length - 1] ?? null, document.activeElement, e.shiftKey)
        if (to) {
          e.preventDefault()
          try {
            to.focus()
          } catch {
            /* */
          }
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // The page is pinned behind any open sheet. Pin and un-pin follow the store itself, not a flush:
  // the un-pin arms the restore window (afterScrollRestore) at the moment the last sheet closes, so
  // whatever the same tap changes on the page (rating a set ticks it and scrolls to the partner's
  // row) already waits for the page to be put back.
  onSettled(() => {
    let unpin = useUI.getState().sheets.length ? pinPage(stillOpen) : null
    const stop = useUI.subscribe((state) => {
      if (state.sheets.length && !unpin) unpin = pinPage(stillOpen)
      else if (!state.sheets.length && unpin) {
        const u = unpin
        unpin = null
        u()
      }
    })
    return () => {
      stop()
      unpin?.()
    }
  })

  return (
    <Show when={open()}>
      <div id="modal-root" class="open">
        <For each={sheets()} keyed={(s) => s.id}>
          {(s) => <Sheet entry={s()} />}
        </For>
      </div>
    </Show>
  )
}
