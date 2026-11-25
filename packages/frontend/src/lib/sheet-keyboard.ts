// Keyboard-aware sheets, without a framework: the measuring and the writing behind
// lib/use-sheet-keyboard.ts (React) and primitives/create-sheet-keyboard.ts (Solid). An on-screen
// keyboard can shrink the visual viewport while the layout viewport stays the same size.
// index.css reads two custom properties on the sheet (--picker-keyboard-bottom /
// --picker-visual-height) to lift and cap it.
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

/* Writes the keyboard's insets on the `.sheet` around `input`. `reveal`: also scroll the sheet so
   the focused field inside it sits above the keyboard (a sheet that stands on the keyboard and
   holds more than one field). */
export function syncSheetKeyboard(input: Element | null | undefined, reveal = false) {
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
}

/* The sheet element outlives the input when the sheet swaps content, so leave it the way we
   found it rather than pinning a stale keyboard inset on it. */
export function clearSheetKeyboard(input: Element | null | undefined) {
  const sheet = input?.closest<HTMLElement>('.sheet')
  sheet?.style.removeProperty('--picker-keyboard-bottom')
  sheet?.style.removeProperty('--picker-visual-height')
}

/* Keeps the insets in step with the visual viewport while it lasts: measures now, then on every
   resize and scroll of it. Returns the stop, which also clears the insets. Nothing to do (and a
   no-op stop) without a visual viewport. */
export function watchSheetKeyboard(sync: () => void, input: () => Element | null | undefined) {
  const viewport = typeof window !== 'undefined' ? window.visualViewport : null
  if (!viewport) return () => {}
  sync()
  viewport.addEventListener('resize', sync)
  viewport.addEventListener('scroll', sync)
  return () => {
    viewport.removeEventListener('resize', sync)
    viewport.removeEventListener('scroll', sync)
    clearSheetKeyboard(input())
  }
}
