// The swipe hint's quiet moment (see the hint in the screen below): the last touch anywhere.
export const HINT_DELAY_MS = 600
export const HINT_QUIET_MS = 2500
export let lastTouchAt = 0
if (typeof document !== 'undefined')
  document.addEventListener(
    'pointerdown',
    () => {
      lastTouchAt = Date.now()
    },
    true,
  )
// Test seam: a fresh launch, nobody has touched anything yet.
export function _resetHintQuiet() {
  lastTouchAt = 0
}
