import { useCallback, useEffect } from 'react'
import type { KeyboardEvent, MouseEvent, RefObject } from 'react'
import { sheetKeyboardInsets, syncSheetKeyboard, watchSheetKeyboard } from './sheet-keyboard.ts'
import { revealChip } from './reveal-chip.ts'

// revealChip is lib/reveal-chip.ts (shared with Solid code); re-exported for its callers.
export { revealChip }

export { sheetKeyboardInsets }

/* Keyboard-aware sheets. An on-screen keyboard can shrink the visual viewport while the
   layout viewport stays the same size. index.css reads two custom properties on the sheet
   (--picker-keyboard-bottom / --picker-visual-height) to lift and cap it. SelectSheet in
   components/ui.tsx does the same sync inline; the exercise picker, the custom-exercise
   form and the note sheets need it too, hence this hook. Both measure with
   sheetKeyboardInsets (lib/sheet-keyboard.ts, shared with primitives/create-sheet-keyboard.ts).

   `inputRef` points at the text input (or textarea) whose closest `.sheet` gets the vars.
   `enabled` lets a caller switch the sync off (e.g. a picker without a search box).
   `reveal`: also scroll the sheet itself so the focused field inside it sits above the keyboard,
   for a sheet that stands on the keyboard (a `.kb-lift` inside it, see index.css) and holds more
   than one field, so the sheet scrolls to the focused field. */
export function useSheetKeyboard(inputRef: RefObject<Element | null>, enabled = true, { reveal = false } = {}) {
  const sync = useCallback(() => syncSheetKeyboard(inputRef.current, reveal), [inputRef, reveal])

  // The stop clears the insets: the sheet element outlives this input when the sheet swaps
  // content, so it is left the way we found it rather than pinned with a stale keyboard inset.
  useEffect(() => {
    if (!enabled) return
    return watchSheetKeyboard(sync, () => inputRef.current)
  }, [enabled, sync, inputRef])

  // Hand back as onFocus so the first measurement happens as the keyboard opens, before
  // the browser dispatches visualViewport events.
  return sync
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
