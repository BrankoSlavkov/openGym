import { useCallback, useEffect } from 'react'
import type { KeyboardEvent, MouseEvent, RefObject } from 'react'
import { revealAboveKeyboard } from './keyboard-viewport.ts'

/* How far the keyboard reaches up the layout viewport, and the height left above it. */
export function sheetKeyboardInsets(win: Pick<Window, 'innerHeight' | 'visualViewport'>) {
  const viewport = win.visualViewport
  const vh = Math.max(0, viewport?.height || win.innerHeight)
  const visualBottom = (viewport?.offsetTop || 0) + vh
  const bottomInset = Math.max(0, win.innerHeight - visualBottom)
  const visualHeight = Math.max(0, Math.min(vh, win.innerHeight))
  return { bottomInset, visualHeight }
}

/* Keyboard-aware sheets. An on-screen keyboard can shrink the visual viewport while the
   layout viewport stays the same size. index.css reads two custom properties on the sheet
   (--picker-keyboard-bottom / --picker-visual-height) to lift and cap it. SelectSheet in
   components/ui.tsx does the same sync inline; the exercise picker, the custom-exercise
   form and the note sheets need it too, hence this hook. Both measure with
   sheetKeyboardInsets below.

   `inputRef` points at the text input (or textarea) whose closest `.sheet` gets the vars.
   `enabled` lets a caller switch the sync off (e.g. a picker without a search box).
   `reveal`: also scroll the sheet itself so the focused field inside it sits above the keyboard,
   for a sheet that stands on the keyboard (a `.kb-lift` inside it, see index.css) and holds more
   than one field, so the sheet scrolls to the focused field. */
export function useSheetKeyboard(inputRef: RefObject<Element | null>, enabled = true, { reveal = false } = {}) {
  const sync = useCallback(() => {
    const input = inputRef.current
    const sheet = input?.closest<HTMLElement>('.sheet')
    const viewport = typeof window !== 'undefined' ? window.visualViewport : null
    if (!sheet || !viewport) return
    const { bottomInset, visualHeight } = sheetKeyboardInsets(window)
    sheet.style.setProperty('--picker-keyboard-bottom', `${bottomInset}px`)
    sheet.style.setProperty('--picker-visual-height', `${visualHeight}px`)
    if (!reveal) return
    const active = typeof document !== 'undefined' ? document.activeElement : null
    if (active && active !== sheet && sheet.contains(active)) {
      // After the sheet has taken its new bottom and height.
      const raf =
        window.requestAnimationFrame?.bind(window) ??
        ((f: FrameRequestCallback) => window.setTimeout(() => f(performance.now()), 16))
      raf(() => {
        if (document.activeElement === active) revealAboveKeyboard(active, window)
      })
    }
  }, [inputRef, reveal])

  useEffect(() => {
    if (!enabled) return
    const viewport = typeof window !== 'undefined' ? window.visualViewport : null
    if (!viewport) return
    sync()
    viewport.addEventListener('resize', sync)
    viewport.addEventListener('scroll', sync)
    return () => {
      viewport.removeEventListener('resize', sync)
      viewport.removeEventListener('scroll', sync)
      // The sheet element outlives this input when the sheet swaps content, so leave it
      // the way we found it rather than pinning a stale keyboard inset on it.
      const sheet = inputRef.current?.closest<HTMLElement>('.sheet')
      sheet?.style.removeProperty('--picker-keyboard-bottom')
      sheet?.style.removeProperty('--picker-visual-height')
    }
  }, [enabled, sync, inputRef])

  // Hand back as onFocus so the first measurement happens as the keyboard opens, before
  // the browser dispatches visualViewport events.
  return sync
}

/* Chip strips scroll sideways, and a filter set from code ("★ Chosen", a reset) can land the
   active chip off-screen. Pull it into view along the strip only. This used to be
   scrollIntoView({block:'nearest'}), which also walks every scrollable ancestor: with the
   strip scrolled above the fold (Library, halfway down the list) a tap on a chip made the
   whole page jump up to show the row — the "swiping the chips scrolls the page" bug. Setting
   the strip's own scrollLeft cannot move anything but the strip.

   `pad` mirrors scroll-padding-inline in index.css so a revealed chip is not glued to the edge. */
export function revealChip(
  strip?: Pick<Element, 'scrollLeft' | 'clientWidth' | 'getBoundingClientRect'> | null,
  chip?: Pick<Element, 'getBoundingClientRect'> | null, pad = 16) {
  if (
    !strip ||
    !chip ||
    typeof strip.getBoundingClientRect !== 'function' ||
    typeof chip.getBoundingClientRect !== 'function'
  )
    return false
  const s = strip.getBoundingClientRect(),
    c = chip.getBoundingClientRect()
  const width = strip.clientWidth || s.width || 0
  if (!width) return false
  const left = c.left - s.left + (strip.scrollLeft || 0) // chip's offset inside the strip's content
  const right = left + c.width
  let next = strip.scrollLeft || 0
  if (left - pad < next) next = Math.max(0, left - pad)
  else if (right + pad > next + width) next = right + pad - width
  if (next === (strip.scrollLeft || 0)) return false
  strip.scrollLeft = next
  return true
}

export function useRevealActiveChip(stripRef: RefObject<Element | null>, active: unknown) {
  useEffect(() => {
    const strip = stripRef.current
    const chip = strip?.querySelector?.('.chip.on')
    if (chip) revealChip(strip, chip)
  }, [stripRef, active])
}

/* Props that make a clickable <div> behave like a button for keyboard and screen-reader
   users. Kept as a div because some rows nest a real <Button> (Library), and a button inside
   a button is invalid HTML. Space is swallowed so the page does not scroll under the row. */
export function tappable(onClick?: ((e: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>) => void) | null) {
  if (!onClick) return {}
  return {
    role: 'button',
    tabIndex: 0,
    onClick,
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.target !== e.currentTarget) return // a nested control handles its own keys
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onClick(e)
      }
    },
  }
}
