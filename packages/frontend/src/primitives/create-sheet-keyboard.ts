// Keyboard-aware sheets, the Solid side of lib/use-sheet-keyboard.ts. An on-screen keyboard can
// shrink the visual viewport while the layout viewport stays the same size; index.css reads
// --picker-keyboard-bottom / --picker-visual-height on the sheet to lift and cap it, and
// lib/sheet-keyboard.ts measures and writes them.
//
// `input()` is the text input (or textarea) whose closest `.sheet` gets the vars, read whenever
// it is measured. `enabled()` lets a caller switch the sync off (e.g. a picker without a search
// box). `reveal`: also scroll the sheet itself so the focused field inside it sits above the
// keyboard, for a sheet that stands on the keyboard (a `.kb-lift` inside it, see index.css) and
// holds more than one field.
//
//   let field!: HTMLInputElement
//   const sync = createSheetKeyboard(() => field)
//   <input ref={field} onFocus={sync} />
import { createEffect } from 'solid-js'
import { syncSheetKeyboard, watchSheetKeyboard } from '../lib/sheet-keyboard.ts'

export function createSheetKeyboard(
  input: () => Element | null | undefined,
  enabled: () => boolean = () => true,
  { reveal = false }: { reveal?: boolean } = {},
) {
  const sync = () => syncSheetKeyboard(input(), reveal)

  // The stop clears the insets: the sheet element outlives this input when the sheet swaps
  // content, so it is left the way we found it rather than pinned with a stale keyboard inset.
  createEffect(enabled, (on) => (on ? watchSheetKeyboard(sync, input) : undefined))

  // Hand back as onFocus so the first measurement happens as the keyboard opens, before
  // the browser dispatches visualViewport events.
  return sync
}
