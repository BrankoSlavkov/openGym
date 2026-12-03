// The one-time swipe hint (v1.3.11): the first time the screen shows an unticked set with swiping
// on, that row nudges toward delete and toward copy, with a chip under it saying so. Seen once per
// person (S.hints, synced), not per device. In Cards only the exercise on screen qualifies. It
// waits for a quiet moment: the nudge moves the row, and a tick tapped while it moves lands where
// the circle was a moment ago, so the tap is lost (iOS UI test, CI 10-13: the first set ticked a
// second after the workout opened never ticked). HINT_QUIET_MS without a touch first.
// Shared by React's useSwipeHint and the Solid createSwipeHint.
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { supersetUnits, unitOf } from '../../lib/history.ts'
import type { Box } from './box.ts'
import { setUI } from './set-ops.ts'
import type { Update } from './store-types.ts'
import { HINT_DELAY_MS, HINT_QUIET_MS, lastTouchAt } from './swipe-hint.ts'

/** How long the hint stays on its row. */
export const HINT_SHOWN_MS = 6000

export type HintTimer = Box<ReturnType<typeof setTimeout> | undefined>

/** Whether the screen should wait for its moment to show the hint at all. */
export const hintWanted = (swipeSets: boolean, hintSeen: boolean, entryCount: number) =>
  swipeSets && !hintSeen && entryCount > 0

/** The row the hint goes on: the first open set of what is on screen. */
export function hintRow(listMode: boolean): { idx: number; i: number } | null {
  const A2 = useStore.getState().S.active
  if (!A2) return null
  const c = Math.min(Math.max(A2.cur || 0, 0), A2.entries.length - 1)
  const order = listMode ? [c, ...A2.entries.keys()] : unitOf(supersetUnits(A2.entries), c)
  for (const k of order) {
    const j = A2.entries[k]?.sets?.findIndex((x) => !x.done) ?? -1
    if (j >= 0) return { idx: k, i: j }
  }
  return null
}

/**
 * Waits for the quiet moment, then shows the hint once (marking it seen) and takes it down after
 * HINT_SHOWN_MS through `hintTm`. Returns what stops the wait; the shown hint's own timer outlives
 * it, so `clearSwipeHint` takes it down when the screen goes.
 */
export function scheduleSwipeHint(listMode: boolean, update: Update, hintTm: HintTimer): () => void {
  const startedAt = Date.now()
  let tm: ReturnType<typeof setTimeout> | undefined
  const quietIn = () => Math.max(HINT_DELAY_MS - (Date.now() - startedAt), lastTouchAt + HINT_QUIET_MS - Date.now())
  const show = () => {
    if (!useStore.getState().S.active || useStore.getState().S.hints?.swipeSets) return
    const at = hintRow(listMode)
    if (!at) return
    update((s) => {
      s.hints = { ...(s.hints || {}), swipeSets: true }
    })
    const id = Date.now()
    setUI({ swipeHint: { ...at, id } })
    clearTimeout(hintTm.current)
    hintTm.current = setTimeout(() => {
      if (useUI.getState().swipeHint?.id === id) setUI({ swipeHint: null })
    }, HINT_SHOWN_MS)
  }
  const later = () => {
    const wait = quietIn()
    if (wait > 0) {
      tm = setTimeout(later, wait)
      return
    }
    show()
  }
  later()
  return () => clearTimeout(tm)
}

/** The screen going away: the hint and a set's flash go with it. */
export function clearSwipeHint(hintTm: HintTimer): void {
  clearTimeout(hintTm.current)
  setUI({ swipeHint: null, setFlash: null })
}
