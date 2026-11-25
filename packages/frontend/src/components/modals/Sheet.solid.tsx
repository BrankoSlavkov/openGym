/** @jsxImportSource @solidjs/web */
// One bottom sheet, centred dialog or full-screen viewer of the sheet host (Modals.solid.tsx), with
// swipe-to-dismiss (sheet-drag.ts). Solid content (`view`) is drawn directly; React content goes
// into an island until F1.
import { onSettled, untrack, type Element as SolidElement } from 'solid-js'
import { useUI, type SheetEntry } from '../../store/useUI.ts'
import { canTakeFocusBack } from '../../lib/focus-trap.ts'
import { ReactNodeIsland } from '../../solid/ReactIsland.solid.tsx'
import { createSheetDrag } from './sheet-drag.ts'

export default function Sheet(props: { entry: SheetEntry }) {
  const id = untrack(() => props.entry.id)
  const close = () => useUI.getState().closeSheet(id)
  const unlocked = () => !props.entry.locked
  let box: HTMLDivElement | undefined

  // The content, made once: a lock() from inside it gives the entry a new object, not a new sheet.
  const content = untrack((): SolidElement => {
    const { view, render } = props.entry
    return view ? view(close) : <ReactNodeIsland node={render(close)} />
  })

  // A sheet is a dialog (1.4.5 QA): it says so, takes its heading as its name, and takes the focus
  // when it opens, so Tab and a screen reader start inside it. The focus goes to the sheet itself,
  // never its first field (that would bring the keyboard up); a sheet that focused a field of its
  // own keeps it. Closing hands the focus back to the button that opened the sheet.
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
  onSettled(() => {
    const el = box
    if (!el) return
    // React content arrives a little later than the sheet: name it once its heading is there.
    const name = () => {
      const title = el.querySelector('h1, h2, h3')?.textContent?.trim()
      if (title) el.setAttribute('aria-label', title)
      return !!title
    }
    let watch: MutationObserver | null = null
    if (!name()) {
      watch = new MutationObserver(() => name() && watch?.disconnect())
      watch.observe(el, { childList: true, subtree: true })
    }
    if (!el.contains(document.activeElement)) {
      try {
        el.focus({ preventScroll: true })
      } catch {
        /* no focus here */
      }
    }
    return () => {
      watch?.disconnect()
      const a = document.activeElement
      if (a && a !== document.body && !el.contains(a)) return // something else took it meanwhile
      if (opener && canTakeFocusBack(opener)) {
        try {
          opener.focus({ preventScroll: true })
        } catch {
          /* gone */
        }
      }
    }
  })

  const backdrop = () => <div class="mback" onClick={() => unlocked() && close()} />
  const dialog = { role: 'dialog', 'aria-modal': 'true', tabindex: -1 } as const
  const kind = untrack(() => props.entry.kind)

  // Full screen, on black: a photo or video opened from a workout. No backdrop, no drag; the
  // viewer has its own close button, and back closes it like any sheet.
  if (kind === 'viewer') return <div>{content}</div>
  if (kind === 'center')
    return (
      <div>
        {backdrop()}
        <div ref={(n) => (box = n)} class={{ center: true, wide: !!props.entry.wide }} {...dialog}>
          {content}
        </div>
      </div>
    )

  const drag = createSheetDrag(() => box, unlocked, close)
  // Non-passive touchmove so preventDefault works; mouseup anywhere ends a mouse drag.
  const touchMove = (e: TouchEvent) => {
    const t = e.touches[0]
    if (t) drag.move(e, t.clientX, t.clientY)
  }
  onSettled(() => {
    const el = box
    if (!el) return
    el.addEventListener('touchmove', touchMove, { passive: false })
    window.addEventListener('mouseup', drag.end)
    return () => {
      el.removeEventListener('touchmove', touchMove)
      window.removeEventListener('mouseup', drag.end)
    }
  })
  return (
    <div>
      {backdrop()}
      <div
        ref={(n) => (box = n)}
        class="sheet"
        {...dialog}
        onTouchStart={(e) => {
          const t = e.touches[0]
          if (t) drag.begin(e.target, t.clientX, t.clientY)
        }}
        onTouchEnd={drag.end}
        onMouseDown={(e) => e.button === 0 && drag.begin(e.target, e.clientX, e.clientY)}
        onMouseMove={(e) => drag.move(e, e.clientX, e.clientY)}
        onMouseUp={drag.end}
        onMouseLeave={drag.end}
      >
        <div class="grab" />
        {content}
      </div>
    </div>
  )
}
