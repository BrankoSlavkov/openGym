import { useEffect, useRef } from 'react'
import type { ActiveSession } from '../../lib/domain-types.ts'
import { useStore } from '../../store/useStore.ts'
import { workoutControls } from '../../lib/workout-controls.ts'
import { useUI } from '../../store/useUI.ts'
import { supersetUnits, unitOf } from '../../lib/history.ts'
import { setUI } from './set-ops.ts'
import type { Update, ProfileState } from './store-types.ts'
import { HINT_DELAY_MS, HINT_QUIET_MS, lastTouchAt } from './swipe-hint.ts'

export function useSwipeHint({
  S,
  A,
  wc,
  cur,
  listMode,
  update,
}: {
  S: ProfileState
  A: ActiveSession
  wc: ReturnType<typeof workoutControls>
  cur: number
  listMode: boolean
  update: Update
}) {
  // The one-time swipe hint (v1.3.11): the first time the screen shows an unticked set with swiping
  // on, that row nudges toward delete and toward copy, with a chip under it saying so. Seen once
  // per person (S.hints, synced), not per device. In Cards only the exercise on screen qualifies.
  // It waits for a quiet moment: the nudge moves the row, and a tick tapped while it moves lands
  // where the circle was a moment ago, so the tap is lost (iOS UI test, CI 10-13: the first set
  // ticked a second after the workout opened never ticked). HINT_QUIET_MS without a touch first.
  const hintSeen = !!(S.hints && S.hints.swipeSets)
  const hintTm = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => {
    if (!wc.swipeSets || hintSeen || !A.entries.length) return
    const startedAt = Date.now()
    let tm: ReturnType<typeof setTimeout> | undefined
    const quietIn = () => Math.max(HINT_DELAY_MS - (Date.now() - startedAt), lastTouchAt + HINT_QUIET_MS - Date.now())
    const later = () => {
      const wait = quietIn()
      if (wait > 0) {
        tm = setTimeout(later, wait)
        return
      }
      show()
    }
    const show = () => {
      const A2 = useStore.getState().S.active
      if (!A2 || useStore.getState().S.hints?.swipeSets) return
      const c = Math.min(Math.max(A2.cur || 0, 0), A2.entries.length - 1)
      const shownUnit = unitOf(supersetUnits(A2.entries), c)
      const order = listMode ? [c, ...A2.entries.keys()] : shownUnit
      let at: { idx: number; i: number } | null = null
      for (const k of order) {
        const j = A2.entries[k]?.sets?.findIndex((x) => !x.done) ?? -1
        if (j >= 0) {
          at = { idx: k, i: j }
          break
        }
      }
      if (!at) return
      update((s) => {
        s.hints = { ...(s.hints || {}), swipeSets: true }
      })
      const id = Date.now()
      setUI({ swipeHint: { ...at, id } })
      clearTimeout(hintTm.current)
      hintTm.current = setTimeout(() => {
        if (useUI.getState().swipeHint?.id === id) setUI({ swipeHint: null })
      }, 6000)
    }
    later()
    return () => clearTimeout(tm)
  }, [wc.swipeSets, hintSeen, A.entries.length, cur, listMode])
  useEffect(
    () => () => {
      clearTimeout(hintTm.current)
      setUI({ swipeHint: null, setFlash: null })
    },
    [],
  )
}
