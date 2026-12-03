// Hardware keys (issue #133, lib/workout-keys.ts): Space or Enter ticks the next set, ← and →
// switch exercise. The listeners are added once and read the screen as it is now through `ctx`, so
// toggle() and navigateUnit() always see the session of the moment. Shared by React's
// useWorkoutKeys and the Solid createWorkoutKeys.
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import type { modeOf } from '../../lib/history.ts'
import { nextOpenSet, workoutKeyAction } from '../../lib/workout-keys.ts'
import type { Box } from './box.ts'
import { nextFrame } from './list-scroll.ts'
import type { unitScroller } from './scroll-to-unit.ts'
import type { setToggles } from './set-toggle.ts'
import type { StartTimed } from './timed-holds.ts'

// How long after a key starts a hold the same key is not yet its "Done" (#133). A USB button
// that bounces, or a double press, sends two presses a moment apart: the first starts the hold,
// and the second logged it at one second.
export const HOLD_KEY_GRACE_MS = 1500

export interface WorkoutKeysCtx {
  listMode: boolean
  listRef: Box<HTMLElement | null>
  scrollToUnit: ReturnType<typeof unitScroller>
  focusUnit: (firstIdx: number) => void
  modeAt: (idx: number) => ReturnType<typeof modeOf>
  startTimed: StartTimed
  checkedToggle: ReturnType<typeof setToggles>['checkedToggle']
  navigateUnit: (direction: number) => void
}

/** What a key press does on the workout screen; true when the screen took it. */
export function workoutKeyHandler(ctx: () => WorkoutKeysCtx, tabbed: Box<boolean>) {
  // In the list the "current" exercise can be off screen. A key that moves it brings it into
  // view the way opening the list does; ticking and tapping never scroll it.
  const showCurrent = () => {
    const { listMode, listRef, scrollToUnit } = ctx()
    if (!listMode) return
    // After the render that moves the marker, as the list's own scroll waits for its frame.
    nextFrame(() => scrollToUnit(listRef.current?.querySelector('.wl-unit.cur')))
  }
  const tickNext = () => {
    // A hold being timed: the key is its "Done", which logs what was actually held, once the
    // hold has run past its first moments (HOLD_KEY_GRACE_MS).
    const work = useUI.getState().work
    if (work) {
      if (Date.now() - (work.endsAt - work.total * 1000) >= HOLD_KEY_GRACE_MS) useUI.getState().finishWorkEarly()
      return true
    }
    const fresh = useStore.getState().S.active
    const next = nextOpenSet(fresh?.entries, fresh?.cur)
    if (!next) return true
    const { focusUnit, modeAt, startTimed, checkedToggle } = ctx()
    // The exercise on screen is finished: this press brings up the next one, and the one after
    // ticks its set. A key never logs a set for an exercise that was not in front of you.
    if (!next.current) {
      focusUnit(next.idx)
      showCurrent()
      return true
    }
    // A timed set is started rather than ticked, as its play button does; the timer ticks it.
    if (!next.side && modeAt(next.idx) === 'time') startTimed(next.idx, next.i)
    else checkedToggle(next.idx, next.i, next.side, {})
    return true
  }
  return (event: KeyboardEvent): boolean => {
    // A sheet on top owns the keyboard (Escape closes it, Enter confirms in it).
    if (useUI.getState().sheets.length) return false
    const action = workoutKeyAction(event, { tabbed: tabbed.current, rtl: document.documentElement.dir === 'rtl' })
    if (!action) return false
    event.preventDefault()
    if (action !== 'tick') {
      ctx().navigateUnit(action === 'next' ? 1 : -1)
      showCurrent()
      return true
    }
    return tickNext()
  }
}

/** Adds the key listeners for the screen; returns what removes them. */
export function attachWorkoutKeys(ctx: () => WorkoutKeysCtx): () => void {
  const tabbed: Box<boolean> = { current: false }
  const onKey = workoutKeyHandler(ctx, tabbed)
  // A Space that ticked must not also press the button a click left focus on. Preventing the
  // keydown is enough for Chrome; Firefox presses a button on the keyup, so that goes too.
  let spaceTaken = false
  const down = (event: KeyboardEvent) => {
    if (event.key === 'Tab') {
      tabbed.current = true
      return
    }
    const taken = onKey(event) === true
    if (event.key === ' ') spaceTaken = taken
  }
  const up = (event: KeyboardEvent) => {
    if (event.key === ' ' && spaceTaken) {
      spaceTaken = false
      event.preventDefault()
    }
  }
  const pointer = () => {
    tabbed.current = false
  }
  document.addEventListener('keydown', down)
  document.addEventListener('keyup', up)
  document.addEventListener('pointerdown', pointer, true)
  return () => {
    document.removeEventListener('keydown', down)
    document.removeEventListener('keyup', up)
    document.removeEventListener('pointerdown', pointer, true)
  }
}
