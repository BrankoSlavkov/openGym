// Timed sets: a set is held, not typed, and holds can run themselves one after another
// (lib/auto-holds.ts). Shared by React's useTimedHolds and the Solid createTimedHolds. `ctx` hands
// in the screen as it is now: the session, the profile, whether a past workout is being edited, and
// the screen's edits (workout-edits.ts mutEntry, set-toggle.ts toggle).
import type { ActiveSession } from '../../lib/domain-types.ts'
import type { FocusProgress, LiveEntry } from '../workout-block-types.ts'
import { useStore } from '../../store/useStore.ts'
import { useUI, type HoldOwner, type WorkDone } from '../../store/useUI.ts'
import { autoHoldsFor, forecastHolds, nextAutoHold } from '../../lib/auto-holds.ts'
import { exOr } from '../../lib/exercises.ts'
import { exerciseNameText } from '../../lib/format.ts'
import { unlock } from '../../lib/sound.ts'
import { hold, type HoldRow } from './set-ops.ts'
import type { setToggles } from './set-toggle.ts'
import { timedAt } from './timed-at.ts'
import type { Update, ProfileState } from './store-types.ts'
import { SWITCH_SIDES_SEC } from './constants.ts'

export interface TimedHoldsCtx {
  A: ActiveSession
  S: ProfileState
  editing: boolean
  update: Update
  mutEntry: (idx: number, fn: (e: LiveEntry) => void) => void
  toggle: ReturnType<typeof setToggles>['toggle']
}

/** Starts the hold of set `i` of entry `idx` (its play button, a key, or the chain). */
export type StartTimed = (
  idx: number,
  i: number,
  onFocusProgress?: FocusProgress,
  opts?: { startedAt?: number | null },
) => void

export interface TimedHolds {
  startTimed: StartTimed
  /** What a hold hands back to its row (exported for tests). */
  holdDone: (owner: HoldRow, plan: number, onFocusProgress?: FocusProgress) => WorkDone
  /** Hands the rest store the chain's hooks; returns what takes them back. Once, as the screen opens. */
  bindAuto: () => (() => void) | undefined
  /** Gives a hold restored after a reload this screen's hand-back. Once, as the screen opens. */
  bindWork: () => void
}

export function timedHolds(ctx: () => TimedHoldsCtx): TimedHolds {
  // A timed set is held, not typed. The work timer records what was actually held — an early
  // finish logs 0:38 of a 0:45 target rather than crediting the full prescription — and then
  // checks the set off through the normal path, so rest, supersets and the finish prompt all
  // behave exactly as they do for a reps set.
  // `startedAt`/`auto`: a hold the chain started by itself when its count-in ended (lib/auto-holds.js).
  const startTimed: StartTimed = (
    idx: number,
    i: number,
    onFocusProgress?: FocusProgress,
    { startedAt = null }: { startedAt?: number | null } = {},
  ) => {
    const { A, S, editing } = ctx()
    if (editing) return
    const e = A.entries[idx]
    const row = e?.sets?.[i]
    if (!e || !row) return
    // This tap may be the only one before the hold's countdown beeps (a timed first exercise):
    // get the audio context running while it still counts as a gesture (iOS, #152).
    unlock(S.sound)
    // How long to hold: the row's own seconds, unless it is carrying a plan from a hold that was
    // displaced before it finished. `sec` on a timed row is both the plan and the log, so writing
    // what a part-held set managed would otherwise become the next hold's target — 3 seconds of a
    // 30 second plank, and every hold after it is 3 seconds. planSec keeps the plan aside until
    // the row is held to the end, ticked, or given a duration you typed yourself, and it never
    // reaches S.workouts (lib/finish-workout.js).
    const plan = (!row.done && row.planSec) || row.sec || 45
    const owner: HoldRow = { idx, i }
    // A hold of an exercise whose holds run themselves gets the chain's controls on its bar, also
    // when it was started by hand: after it the chain carries on by itself.
    const auto = autoHoldsFor(useStore.getState().S, e.target)
    useUI
      .getState()
      .startWork(
        plan,
        exerciseNameText(exOr(e.id ?? '')),
        holdDone(owner, plan, onFocusProgress),
        { idx, i, id: e.id ?? '' },
        { startedAt, auto },
      )
    // After startWork: a hold it displaced has already written its seconds to its own row.
    hold.at = { owner, idx, i }
  }
  // What a hold hands back to its row: on its end, its Done, or a rest displacing it. Also bound
  // again to a hold restored after a reload (useUI.bindWork, below).
  const holdDone = (owner: HoldRow, plan: number, onFocusProgress?: FocusProgress): WorkDone => {
    // The screen's edits as they were when the hold started (React: that render's closures).
    const { mutEntry, toggle } = ctx()
    return (elapsed, { abandoned = false, chimed = false, endedAt }: Parameters<WorkDone>[1] = {}) => {
      const { idx } = owner
      // The row may have moved while the hold ran (a set copied or removed above it): write to
      // where it is now. hold.at is that place (deleteActiveSet, copyActiveSet).
      const mine = hold.at?.owner === owner
      const i = mine && hold.at ? hold.at.i : owner.i
      if (mine) hold.at = null
      // A hold a rest displaced (useUI.abandonWork: a set ticked on another row, or another
      // exercise) keeps its seconds and nothing else. It is not a finish: the row stays unticked
      // and starts no rest, because the rest that displaced the hold is already counting down —
      // and the plan it was held against is put aside so the row still knows what it is asking for.
      if (abandoned) {
        // A row ticked by hand while its hold ran comes through here too — toggle starts the rest
        // that displaces the hold, so the hand-back lands on a row that is already ticked. It
        // still wants the seconds (that is what was held, not the target), but a finished row has
        // no use for a plan set aside.
        mutEntry(idx, (en) => {
          const r = en.sets[i]
          if (!r) return
          if (r.planSec == null && !r.done) r.planSec = plan
          r.sec = elapsed
        })
        return
      }
      mutEntry(idx, (en) => {
        const r = en.sets[i]
        if (!r) return
        r.sec = elapsed
        delete r.planSec
      })
      const restBefore = useUI.getState().timer
      if (!useStore.getState().S.active?.entries[idx]?.sets?.[i]?.done)
        toggle(idx, i, undefined, { quiet: chimed, onFocusProgress })
      // Holds that run themselves (lib/auto-holds.js). A hold that ran out while the phone was locked
      // is heard of late: its set is logged at the time it ended and its rest started then, so the
      // rest is as far along as it would have been. With no rest after it, the next hold counts in.
      const late = endedAt && Date.now() - endedAt > 1000 ? endedAt : null
      if (late)
        mutEntry(idx, (en) => {
          const r = en.sets[i]
          if (r?.done) r.at = late
        })
      const rest = useUI.getState().timer
      if (rest && rest !== restBefore && !rest.ready && !rest.paused) {
        if (late) useUI.getState().backdateRest?.(late)
        return
      }
      useUI.getState().autoAfterHold?.(late || Date.now())
    }
  }
  const autoStart = (owner: HoldOwner, startedAt: number) => {
    const live = useStore.getState().S.active
    const en = live?.entries?.[owner.idx]
    // Only the set it counted in for, while it is still that one and still open.
    if (!en || en.id !== owner.id || !en.sets?.[owner.i] || en.sets[owner.i]?.done || useUI.getState().work) return
    startTimed(owner.idx, owner.i, undefined, { startedAt })
  }
  const bindAuto = () =>
    useUI.getState().bindAuto?.({
      peek: () => {
        const live = useStore.getState().S
        const next = nextAutoHold(live, timedAt)
        return next && { ...next, id: next.id ?? '', label: exerciseNameText(exOr(next.id ?? '')) }
      },
      focus: (owner) => {
        if (!owner.current)
          ctx().update((s) => {
            if (s.active && s.active.entries?.[owner.idx]?.id === owner.id) s.active.cur = owner.idx
          })
      },
      startHold: autoStart,
      forecast: (owner) =>
        forecastHolds(useStore.getState().S, owner, { isTimed: timedAt, switchSec: SWITCH_SIDES_SEC }),
      stop: () =>
        ctx().update((s) => {
          if (s.active) s.active.autoHoldsOff = true
        }),
    })
  // A hold that came back from a reload has no handler yet: this screen gives it its own.
  const bindWork = () =>
    useUI.getState().bindWork?.((wk) => {
      // From here on it is tracked like a hold started on this screen (hold.at), so a set copied or
      // removed above it moves it along.
      if (!wk.owner) return () => {} // bindWork only calls this for a hold with an owner
      const owner: HoldRow = { idx: wk.owner.idx, i: wk.owner.i }
      hold.at = { owner, idx: owner.idx, i: owner.i }
      return (...a) => holdDone(owner, wk.total)(...a)
    })
  return { startTimed, holdDone, bindAuto, bindWork }
}
