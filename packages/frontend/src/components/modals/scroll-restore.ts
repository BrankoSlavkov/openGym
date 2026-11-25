// Pinning the page behind an open sheet and putting it back afterwards (the sheet host,
// components/Modals.solid.tsx). Framework-free; moved from Modals.tsx in A2.
//
// Putting the page back after a sheet closes takes up to three goes: now, next frame, and once the
// keyboard's dismiss animation is over. Anything else that wants to scroll in that same commit is
// overwritten. Rating a set closes the effort picker AND ticks the set in one tap, and the superset
// card's "bring the partner's row into view" was undone about 3 ms after it was asked for, every
// time. afterScrollRestore runs fn once the sequence is done, or straight away when none is
// running, and returns a canceller for the caller's effect cleanup.
//
// It does not get a timer of its own. Two ~350 ms timers armed a few milliseconds apart run in
// whichever order the browser likes, and on a phone the re-assert can come second and undo the
// scroll. So the last re-assert runs these itself, in its own timer callback, right after its own
// scrollTo: there is no ordering left to get wrong.
import { keyboardOpen } from '../../lib/viewport-guard.ts'

export const RESTORE_MS = 350
let restoreUntil = 0
// Real closes, counted, so the last re-assert can tell whether it belongs to the latest one. That,
// not the clock, ends the sequence: with Date.now() coarsened (privacy.resistFingerprinting rounds
// it to 100 ms) a deadline read in that callback can still look a few ms away, and a waiter would
// then sit in the queue with nothing left to run it.
let closes = 0
let waiting: (() => void)[] = []

export function afterScrollRestore(fn: () => void): () => void {
  if (!(restoreUntil - Date.now() > 0)) {
    fn()
    return () => {}
  }
  waiting.push(fn)
  return () => {
    waiting = waiting.filter((x) => x !== fn)
  }
}

// Whether that sequence is still running, for a scroll that would rather not happen at all than
// come after it (the superset card's scroll when the marker did not move).
export const scrollRestorePending = () => restoreUntil - Date.now() > 0

// Called by the last re-assert of close number `close`. Two reasons to leave the queue alone and
// let a later re-assert take it: a second sheet closed inside this window (its own last re-assert
// drains it), or the page is pinned again behind a newly opened sheet.
const drainScrollRestore = (close: number) => {
  if (!close || close !== closes || document.body.style.position === 'fixed') return
  restoreUntil = 0
  const queue = waiting
  waiting = []
  for (const fn of queue) {
    try {
      fn()
    } catch {
      /* one caller must not keep the others waiting */
    }
  }
}

/**
 * Pins the page behind a sheet (iOS-safe: the body fixed at minus the scroll) and returns the
 * un-pin, which puts the scroll back. `stillOpen()` at un-pin time: whether a sheet is still up
 * (then no restore window is armed). Must run in the same frame as the sheet's mount and unmount:
 * after paint, iOS showed a frame with the body un-pinned at scroll 0.
 */
export function pinPage(stillOpen: () => boolean): () => void {
  // A text field on the page behind keeps focus when a button opens a sheet (WebKit does not blur
  // on button taps), and its keyboard then stays up under the sheet. The sheet owns the screen
  // now; a field inside the sheet (the picker search) is left alone.
  const a = document.activeElement
  if (
    a instanceof HTMLElement &&
    (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable) &&
    !a.closest('#modal-root')
  )
    a.blur()
  const y = window.scrollY || 0
  const b = document.body.style
  b.position = 'fixed'
  b.top = -y + 'px'
  b.left = '0'
  b.right = '0'
  b.width = '100%'
  return () => {
    // A workout layout change can move the anchor while the sheet is open.
    const restoreY = -(parseFloat(b.top) || 0)
    b.position = b.top = b.left = b.right = b.width = ''
    // Tell anything that scrolls for its own reasons how long this will go on (afterScrollRestore),
    // but only when a sheet really did close.
    const close = stillOpen() ? 0 : ++closes
    if (close) restoreUntil = Date.now() + RESTORE_MS
    window.scrollTo(0, restoreY)
    // iOS scrolls asynchronously; say it once more on the next frame.
    if (typeof window.requestAnimationFrame === 'function')
      window.requestAnimationFrame(() => {
        if (document.body.style.position !== 'fixed') window.scrollTo(0, restoreY)
      })
    // If the sheet closed with the keyboard still up, iOS scrolls the page again while the keyboard
    // dismisses: ask once more when that is over. That last one also hands the page over to whoever
    // waits for the sequence (afterScrollRestore), in this same callback. The re-assert itself is
    // for the keyboard case only: a late restore would overwrite a scroll the page behind made on
    // purpose (issue #224). A workout list that put its own anchor back says so and it stands down.
    const hadKeyboard = keyboardOpen()
    let anchored = false
    const onAnchor = () => {
      anchored = true
    }
    window.addEventListener('workout-scroll-anchor', onAnchor, { once: true })
    window.setTimeout(() => {
      window.removeEventListener('workout-scroll-anchor', onAnchor)
      if (hadKeyboard && !anchored && document.body.style.position !== 'fixed') window.scrollTo(0, restoreY)
      drainScrollRestore(close)
    }, RESTORE_MS)
  }
}
