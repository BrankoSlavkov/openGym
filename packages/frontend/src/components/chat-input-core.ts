// How tall the Coach's message box is (ChatInput.solid.tsx; was in ChatInput.tsx): worked out from
// the space above the keyboard (lib/keyboard-viewport.ts visibleBottom: the visual viewport), so it
// never grows under the keyboard.
export const MIN_HEIGHT = 44
const GROW_SHARE = 0.4
const TALL_SHARE = 0.7
// The toggle shows once the text no longer fits in about three lines, or while expanded.
export const TOGGLE_FROM = 3 * 21 + 22

/**
 * The box's height in px: what the text needs, between one line and 40% of the free screen; or
 * 70% of it when expanded. `visible` is the height left above the keyboard.
 */
export function composerHeight({
  scrollHeight = 0,
  visible = 0,
  expanded = false,
}: {
  scrollHeight?: number
  visible?: number
  expanded?: boolean
}) {
  const room = Math.max(MIN_HEIGHT, Math.round(visible || 0))
  if (expanded) return Math.max(MIN_HEIGHT, Math.round(room * TALL_SHARE))
  return Math.max(MIN_HEIGHT, Math.min(Math.ceil(scrollHeight || 0), Math.round(room * GROW_SHARE)))
}
